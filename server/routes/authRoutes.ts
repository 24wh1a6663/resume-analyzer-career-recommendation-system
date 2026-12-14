import crypto from 'crypto';
import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { getDb } from '../db/database.ts';
import { requireAuth } from '../middleware/auth.ts';
import {
  createNotification,
  getPlatformSetting,
  hashPassword,
  hashToken,
  isAllowlistedAdminEmail,
  issueRefreshToken,
  logAudit,
  revokeRefreshToken,
  rotateRefreshToken,
  signAccessToken,
  verifyEnvAdminCredentials,
  verifyPassword,
} from '../services/authService.ts';
import { verifyFirebaseIdToken } from '../services/firebaseVerify.ts';

const router = Router();

const registerSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(160),
  password: z.string().min(8).max(128),
  aiConsent: z.boolean().optional().default(true),
});

const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
});

function setRefreshCookie(req: Request, res: Response, token: string): void {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  res.cookie('cl_refresh', token, {
    httpOnly: true,
    secure: isHttps,
    sameSite: isHttps ? 'none' : 'lax',
    partitioned: isHttps,
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/api/auth',
  });
}

function clearRefreshCookie(req: Request, res: Response): void {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  res.clearCookie('cl_refresh', {
    httpOnly: true,
    secure: isHttps,
    sameSite: isHttps ? 'none' : 'lax',
    partitioned: isHttps,
    path: '/api/auth',
  });
}

function parseCookies(req: Request): Record<string, string> {
  const raw = req.headers.cookie;
  if (!raw) return {};
  const result: Record<string, string> = {};
  for (const part of raw.split(';')) {
    const idx = part.indexOf('=');
    if (idx > 0) {
      const k = part.slice(0, idx).trim();
      const v = decodeURIComponent(part.slice(idx + 1).trim());
      result[k] = v;
    }
  }
  return result;
}

router.post('/auth/register', (req: Request, res: Response) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid registration fields.', details: parsed.error.flatten() });
    return;
  }

  if (getPlatformSetting('allow_public_registration', 'true') === 'false') {
    res.status(403).json({ error: 'Public registration is currently disabled by an administrator.' });
    return;
  }

  const db = getDb();
  const email = parsed.data.email.toLowerCase();
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (existing) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  const passwordHash = hashPassword(parsed.data.password);
  const result = db
    .prepare('INSERT INTO users (email, password_hash, full_name, role, ai_consent) VALUES (?, ?, ?, ?, ?)')
    .run(email, passwordHash, parsed.data.fullName, 'job_seeker', parsed.data.aiConsent ? 1 : 0);

  const userId = Number(result.lastInsertRowid);
  db.prepare('INSERT INTO user_profiles (user_id) VALUES (?)').run(userId);
  createNotification(
    userId,
    'Welcome to CareerLens',
    'Upload your PDF or DOCX resume to receive an ATS compatibility estimate, skill extraction, and tailored career recommendations.',
    'info'
  );
  logAudit(userId, 'user.register', 'user', userId, { role: 'job_seeker' }, req.ip || '');

  const accessToken = signAccessToken({ id: userId, email, role: 'job_seeker' });
  const refreshToken = issueRefreshToken(userId);
  setRefreshCookie(req, res, refreshToken);

  res.status(201).json({
    accessToken,
    refreshToken,
    user: {
      id: userId,
      email,
      fullName: parsed.data.fullName,
      role: 'job_seeker',
      aiConsent: parsed.data.aiConsent,
      avatarUrl: '/src/assets/images/avatar_default_candidate_1796634378876.jpg',
      authProvider: 'password',
    },
  });
});

router.post('/auth/login', (req: Request, res: Response) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please provide a valid email and password.' });
    return;
  }

  const db = getDb();
  const email = parsed.data.email.toLowerCase();
  const user = db
    .prepare(
      'SELECT id, email, password_hash, full_name, role, is_active, ai_consent, avatar_url, auth_provider FROM users WHERE email = ?'
    )
    .get(email) as
    | {
        id: number;
        email: string;
        password_hash: string;
        full_name: string;
        role: 'job_seeker' | 'admin';
        is_active: number;
        ai_consent: number;
        avatar_url: string;
        auth_provider: string;
      }
    | undefined;

  if (!user || !verifyPassword(parsed.data.password, user.password_hash)) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  if (user.is_active !== 1) {
    res.status(403).json({ error: 'This account has been deactivated by an administrator.' });
    return;
  }

  const accessToken = signAccessToken({ id: user.id, email: user.email, role: user.role });
  const refreshToken = issueRefreshToken(user.id);
  setRefreshCookie(req, res, refreshToken);
  logAudit(user.id, 'user.login', 'user', user.id, {}, req.ip || '');

  res.json({
    accessToken,
    refreshToken,
    user: {
      id: user.id,
      email: user.email,
      fullName: user.full_name,
      role: user.role,
      aiConsent: user.ai_consent === 1,
      avatarUrl: user.avatar_url || '/src/assets/images/avatar_default_candidate_1796634378876.jpg',
      authProvider: user.auth_provider || 'password',
    },
  });
});

const firebaseAuthSchema = z.object({
  idToken: z.string().min(20),
  fullName: z.string().trim().min(2).max(100).optional(),
  aiConsent: z.boolean().optional(),
});

router.post('/auth/firebase', async (req: Request, res: Response) => {
  const parsed = firebaseAuthSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Valid Firebase ID token is required.' });
    return;
  }

  try {
    const decoded = await verifyFirebaseIdToken(parsed.data.idToken);
    const db = getDb();

    type DbUserRow = {
      id: number;
      email: string;
      full_name: string;
      role: 'job_seeker' | 'admin';
      is_active: number;
      ai_consent: number;
      firebase_uid: string | null;
      auth_provider: string;
      avatar_url: string;
    };

    let user = db
      .prepare(
        'SELECT id, email, full_name, role, is_active, ai_consent, firebase_uid, auth_provider, avatar_url FROM users WHERE firebase_uid = ?'
      )
      .get(decoded.uid) as DbUserRow | undefined;

    if (!user) {
      const byEmail = db
        .prepare(
          'SELECT id, email, full_name, role, is_active, ai_consent, firebase_uid, auth_provider, avatar_url FROM users WHERE email = ?'
        )
        .get(decoded.email) as DbUserRow | undefined;

      if (byEmail) {
        if (byEmail.firebase_uid && byEmail.firebase_uid !== decoded.uid) {
          res.status(409).json({ error: 'This email is already linked to a different authentication identity.' });
          return;
        }
        if (!byEmail.firebase_uid && !decoded.emailVerified) {
          res.status(403).json({
            error: 'Please verify your email address before linking this sign-in method.',
          });
          return;
        }
        user = byEmail;
      }
    }

    const chosenName = parsed.data.fullName || decoded.fullName;
    const defaultAvatar = '/src/assets/images/avatar_default_candidate_1796634378876.jpg';
    const nextAvatar = decoded.picture || user?.avatar_url || defaultAvatar;
    const serverAdminAuthorized =
      decoded.hasAdminClaim ||
      user?.role === 'admin' ||
      (decoded.emailVerified && isAllowlistedAdminEmail(decoded.email));
    const resolvedRole: 'job_seeker' | 'admin' = serverAdminAuthorized ? 'admin' : 'job_seeker';

    if (!user) {
      if (resolvedRole !== 'admin' && getPlatformSetting('allow_public_registration', 'true') === 'false') {
        res.status(403).json({ error: 'New account registration is currently disabled by an administrator.' });
        return;
      }

      const defaultAiConsent = getPlatformSetting('default_ai_consent', 'true') === 'true';
      const aiConsentVal = parsed.data.aiConsent ?? defaultAiConsent;
      const insert = db
        .prepare(
          `INSERT INTO users (email, password_hash, full_name, role, ai_consent, firebase_uid, auth_provider, avatar_url)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          decoded.email,
          'firebase-managed',
          chosenName,
          resolvedRole,
          aiConsentVal ? 1 : 0,
          decoded.uid,
          decoded.signInProvider,
          nextAvatar
        );
      const userId = Number(insert.lastInsertRowid);
      db.prepare('INSERT INTO user_profiles (user_id, avatar_url) VALUES (?, ?)').run(userId, nextAvatar);
      createNotification(
        userId,
        'Welcome to CareerLens',
        'Upload your PDF or DOCX resume to receive an ATS compatibility estimate, skill extraction, and tailored career recommendations.',
        'info'
      );
      logAudit(
        userId,
        'user.firebase_register',
        'user',
        userId,
        { provider: decoded.signInProvider, role: resolvedRole },
        req.ip || ''
      );

      user = {
        id: userId,
        email: decoded.email,
        full_name: chosenName,
        role: resolvedRole,
        is_active: 1,
        ai_consent: aiConsentVal ? 1 : 0,
        firebase_uid: decoded.uid,
        auth_provider: decoded.signInProvider,
        avatar_url: nextAvatar,
      };
    } else {
      if (user.is_active !== 1) {
        res.status(403).json({ error: 'This account has been deactivated by an administrator.' });
        return;
      }
      const updatedAvatar = decoded.picture || user.avatar_url || defaultAvatar;
      const updatedName = user.full_name || chosenName;
      db.prepare(
        `UPDATE users
         SET firebase_uid = ?, auth_provider = ?, avatar_url = ?, full_name = ?, role = ?, updated_at = datetime('now')
         WHERE id = ?`
      ).run(decoded.uid, decoded.signInProvider, updatedAvatar, updatedName, resolvedRole, user.id);

      const profileExists = db.prepare('SELECT id FROM user_profiles WHERE user_id = ?').get(user.id);
      if (!profileExists) {
        db.prepare('INSERT INTO user_profiles (user_id, avatar_url) VALUES (?, ?)').run(user.id, updatedAvatar);
      } else if (decoded.picture) {
        db.prepare("UPDATE user_profiles SET avatar_url = ?, updated_at = datetime('now') WHERE user_id = ?").run(
          updatedAvatar,
          user.id
        );
      }

      user = {
        ...user,
        role: resolvedRole,
        firebase_uid: decoded.uid,
        auth_provider: decoded.signInProvider,
        avatar_url: updatedAvatar,
        full_name: updatedName,
      };
      logAudit(user.id, 'user.firebase_login', 'user', user.id, { provider: decoded.signInProvider }, req.ip || '');
    }

    const accessToken = signAccessToken({ id: user.id, email: user.email, role: user.role });
    const refreshToken = issueRefreshToken(user.id);
    setRefreshCookie(req, res, refreshToken);

    res.json({
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.full_name,
        role: user.role,
        aiConsent: user.ai_consent === 1,
        avatarUrl: user.avatar_url || defaultAvatar,
        authProvider: user.auth_provider,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Firebase authentication verification failed.';
    res.status(401).json({ error: message });
  }
});

router.post('/auth/refresh', (req: Request, res: Response) => {
  const cookies = parseCookies(req);
  const rawToken = cookies.cl_refresh || (typeof req.body?.refreshToken === 'string' ? req.body.refreshToken : '');
  if (!rawToken) {
    res.status(401).json({ error: 'No refresh token provided.' });
    return;
  }

  const rotated = rotateRefreshToken(rawToken);
  if (!rotated) {
    clearRefreshCookie(req, res);
    res.status(401).json({ error: 'Refresh token expired or revoked.' });
    return;
  }

  const db = getDb();
  const user = db
    .prepare(
      'SELECT id, email, full_name, role, is_active, ai_consent, avatar_url, auth_provider FROM users WHERE id = ?'
    )
    .get(rotated.userId) as
    | {
        id: number;
        email: string;
        full_name: string;
        role: 'job_seeker' | 'admin';
        is_active: number;
        ai_consent: number;
        avatar_url: string;
        auth_provider: string;
      }
    | undefined;

  if (!user || user.is_active !== 1) {
    clearRefreshCookie(req, res);
    res.status(401).json({ error: 'Account unavailable.' });
    return;
  }

  const accessToken = signAccessToken({ id: user.id, email: user.email, role: user.role });
  setRefreshCookie(req, res, rotated.newRefreshToken);

  res.json({
    accessToken,
    refreshToken: rotated.newRefreshToken,
    user: {
      id: user.id,
      email: user.email,
      fullName: user.full_name,
      role: user.role,
      aiConsent: user.ai_consent === 1,
      avatarUrl: user.avatar_url || '/src/assets/images/avatar_default_candidate_1796634378876.jpg',
      authProvider: user.auth_provider || 'password',
    },
  });
});

router.post('/auth/logout', (req: Request, res: Response) => {
  const cookies = parseCookies(req);
  const rawToken = cookies.cl_refresh || (typeof req.body?.refreshToken === 'string' ? req.body.refreshToken : '');
  if (rawToken) {
    revokeRefreshToken(rawToken);
  }
  clearRefreshCookie(req, res);
  res.json({ success: true });
});

router.post('/auth/forgot-password', (req: Request, res: Response) => {
  const emailSchema = z.object({ email: z.string().trim().email() });
  const parsed = emailSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Valid email address is required.' });
    return;
  }

  const db = getDb();
  const user = db.prepare('SELECT id, email FROM users WHERE email = ?').get(parsed.data.email.toLowerCase()) as
    | { id: number; email: string }
    | undefined;

  let previewResetToken: string | undefined;
  if (user) {
    const rawReset = crypto.randomBytes(24).toString('hex');
    const tokenHash = hashToken(rawReset);
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();
    db.prepare('INSERT INTO password_reset_tokens (user_id, token_hash, expires_at) VALUES (?, ?, ?)').run(
      user.id,
      tokenHash,
      expiresAt
    );
    logAudit(user.id, 'user.password_reset_requested', 'user', user.id, {}, req.ip || '');
    if (process.env.NODE_ENV !== 'production') {
      previewResetToken = rawReset;
    }
  }

  res.json({
    message: 'If an account matches that email, password reset instructions have been generated.',
    ...(previewResetToken ? { previewResetToken } : {}),
  });
});

router.post('/auth/reset-password', (req: Request, res: Response) => {
  const schema = z.object({
    token: z.string().min(10),
    newPassword: z.string().min(8).max(128),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Valid reset token and password (min 8 characters) required.' });
    return;
  }

  const db = getDb();
  const tokenHash = hashToken(parsed.data.token);
  const row = db
    .prepare('SELECT id, user_id, expires_at, used FROM password_reset_tokens WHERE token_hash = ?')
    .get(tokenHash) as { id: number; user_id: number; expires_at: string; used: number } | undefined;

  if (!row || row.used === 1 || new Date(row.expires_at).getTime() < Date.now()) {
    res.status(400).json({ error: 'Reset token is invalid or expired.' });
    return;
  }

  const newHash = hashPassword(parsed.data.newPassword);
  db.prepare("UPDATE users SET password_hash = ?, updated_at = datetime('now') WHERE id = ?").run(newHash, row.user_id);
  db.prepare('UPDATE password_reset_tokens SET used = 1 WHERE id = ?').run(row.id);
  db.prepare('UPDATE refresh_tokens SET revoked = 1 WHERE user_id = ?').run(row.user_id);
  logAudit(row.user_id, 'user.password_reset_completed', 'user', row.user_id, {}, req.ip || '');

  res.json({ message: 'Password updated successfully. You may now sign in.' });
});

const adminLoginSchema = z.union([
  z.object({ idToken: z.string().min(20) }),
  z.object({
    email: z.string().trim().email(),
    password: z.string().min(1).max(128),
  }),
]);

router.post('/auth/admin/login', async (req: Request, res: Response) => {
  const parsed = adminLoginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Valid administrator credentials are required.' });
    return;
  }

  const db = getDb();
  const defaultAvatar = '/src/assets/images/avatar_default_candidate_1796634378876.jpg';

  type AdminUserRow = {
    id: number;
    email: string;
    password_hash: string;
    full_name: string;
    role: 'job_seeker' | 'admin';
    is_active: number;
    ai_consent: number;
    firebase_uid: string | null;
    auth_provider: string;
    avatar_url: string;
  };

  if ('idToken' in parsed.data) {
    try {
      const decoded = await verifyFirebaseIdToken(parsed.data.idToken);

      let user = db
        .prepare(
          'SELECT id, email, password_hash, full_name, role, is_active, ai_consent, firebase_uid, auth_provider, avatar_url FROM users WHERE firebase_uid = ?'
        )
        .get(decoded.uid) as AdminUserRow | undefined;

      if (!user) {
        const byEmail = db
          .prepare(
            'SELECT id, email, password_hash, full_name, role, is_active, ai_consent, firebase_uid, auth_provider, avatar_url FROM users WHERE email = ?'
          )
          .get(decoded.email) as AdminUserRow | undefined;

        if (byEmail) {
          if (byEmail.firebase_uid && byEmail.firebase_uid !== decoded.uid) {
            res.status(409).json({ error: 'Account identity conflict.' });
            return;
          }
          user = byEmail;
        }
      }

      const isAuthorizedAdmin =
        decoded.hasAdminClaim ||
        user?.role === 'admin' ||
        (decoded.emailVerified && isAllowlistedAdminEmail(decoded.email));

      if (!isAuthorizedAdmin) {
        logAudit(
          user?.id ?? null,
          'admin.unauthorized_login_attempt',
          'auth',
          decoded.email,
          { provider: decoded.signInProvider },
          req.ip || ''
        );
        res.status(403).json({ error: 'Access denied. This account does not have administrator privileges.' });
        return;
      }

      if (user && user.is_active !== 1) {
        res.status(403).json({ error: 'This administrator account has been deactivated.' });
        return;
      }

      const avatar = decoded.picture || user?.avatar_url || defaultAvatar;
      if (!user) {
        const ins = db
          .prepare(
            `INSERT INTO users (email, password_hash, full_name, role, ai_consent, firebase_uid, auth_provider, avatar_url)
             VALUES (?, 'firebase-managed', ?, 'admin', 1, ?, ?, ?)`
          )
          .run(decoded.email, decoded.fullName || 'Administrator', decoded.uid, decoded.signInProvider, avatar);
        const adminId = Number(ins.lastInsertRowid);
        db.prepare('INSERT INTO user_profiles (user_id, headline, avatar_url) VALUES (?, ?, ?)').run(
          adminId,
          'Platform Administrator',
          avatar
        );
        user = {
          id: adminId,
          email: decoded.email,
          password_hash: 'firebase-managed',
          full_name: decoded.fullName || 'Administrator',
          role: 'admin',
          is_active: 1,
          ai_consent: 1,
          firebase_uid: decoded.uid,
          auth_provider: decoded.signInProvider,
          avatar_url: avatar,
        };
      } else {
        db.prepare(
          `UPDATE users
           SET role = 'admin', firebase_uid = ?, auth_provider = ?, avatar_url = ?, updated_at = datetime('now')
           WHERE id = ?`
        ).run(decoded.uid, decoded.signInProvider, avatar, user.id);
      }

      logAudit(user.id, 'admin.login', 'user', user.id, { method: 'firebase' }, req.ip || '');
      const accessToken = signAccessToken({ id: user.id, email: user.email, role: 'admin' });
      const refreshToken = issueRefreshToken(user.id);
      setRefreshCookie(req, res, refreshToken);

      res.json({
        accessToken,
        refreshToken,
        user: {
          id: user.id,
          email: user.email,
          fullName: user.full_name,
          role: 'admin',
          aiConsent: user.ai_consent === 1,
          avatarUrl: avatar,
          authProvider: decoded.signInProvider,
        },
      });
      return;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Firebase token verification failed.';
      res.status(401).json({ error: message });
      return;
    }
  }

  // Server-verified email + password admin login (database admin account or server env ADMIN_EMAIL + ADMIN_PASSWORD)
  const email = parsed.data.email.toLowerCase();
  const password = parsed.data.password;

  let adminUser = db
    .prepare(
      'SELECT id, email, password_hash, full_name, role, is_active, ai_consent, firebase_uid, auth_provider, avatar_url FROM users WHERE email = ?'
    )
    .get(email) as AdminUserRow | undefined;

  const envMatch = verifyEnvAdminCredentials(email, password);
  const dbMatch =
    Boolean(adminUser) &&
    adminUser!.role === 'admin' &&
    adminUser!.password_hash !== 'firebase-managed' &&
    verifyPassword(password, adminUser!.password_hash);

  if (!envMatch && !dbMatch) {
    logAudit(
      adminUser?.id ?? null,
      'admin.failed_login',
      'auth',
      email,
      { reason: adminUser && adminUser.role !== 'admin' ? 'insufficient_role' : 'invalid_credentials' },
      req.ip || ''
    );
    res.status(adminUser && adminUser.role !== 'admin' ? 403 : 401).json({
      error: 'Invalid administrator credentials or insufficient privileges.',
    });
    return;
  }

  if (adminUser && adminUser.is_active !== 1) {
    res.status(403).json({ error: 'This administrator account has been deactivated.' });
    return;
  }

  if (!adminUser && envMatch) {
    const ins = db
      .prepare(
        `INSERT INTO users (email, password_hash, full_name, role, ai_consent, auth_provider, avatar_url)
         VALUES (?, ?, 'Platform Administrator', 'admin', 1, 'password', ?)`
      )
      .run(email, hashPassword(password), defaultAvatar);
    const id = Number(ins.lastInsertRowid);
    db.prepare('INSERT INTO user_profiles (user_id, headline, avatar_url) VALUES (?, ?, ?)').run(
      id,
      'Platform Administrator',
      defaultAvatar
    );
    adminUser = {
      id,
      email,
      password_hash: '',
      full_name: 'Platform Administrator',
      role: 'admin',
      is_active: 1,
      ai_consent: 1,
      firebase_uid: null,
      auth_provider: 'password',
      avatar_url: defaultAvatar,
    };
  } else if (adminUser && envMatch && adminUser.role !== 'admin') {
    db.prepare("UPDATE users SET role = 'admin', updated_at = datetime('now') WHERE id = ?").run(adminUser.id);
    adminUser.role = 'admin';
  }

  logAudit(adminUser!.id, 'admin.login', 'user', adminUser!.id, { method: 'credentials' }, req.ip || '');
  const accessToken = signAccessToken({ id: adminUser!.id, email: adminUser!.email, role: 'admin' });
  const refreshToken = issueRefreshToken(adminUser!.id);
  setRefreshCookie(req, res, refreshToken);

  res.json({
    accessToken,
    refreshToken,
    user: {
      id: adminUser!.id,
      email: adminUser!.email,
      fullName: adminUser!.full_name,
      role: 'admin',
      aiConsent: adminUser!.ai_consent === 1,
      avatarUrl: adminUser!.avatar_url || defaultAvatar,
      authProvider: adminUser!.auth_provider || 'password',
    },
  });
});

// User Profile & Dashboard Endpoints
router.get('/user/profile', requireAuth, (req: Request, res: Response) => {
  const db = getDb();
  const user = db
    .prepare('SELECT id, email, full_name, role, ai_consent, avatar_url, auth_provider, created_at FROM users WHERE id = ?')
    .get(req.user!.id) as {
    id: number;
    email: string;
    full_name: string;
    role: string;
    ai_consent: number;
    avatar_url: string;
    auth_provider: string;
    created_at: string;
  };

  const profile = db.prepare('SELECT * FROM user_profiles WHERE user_id = ?').get(req.user!.id) as
    | {
        headline: string;
        location: string;
        experience_level: string;
        target_roles_json: string;
        interests_json: string;
        bio: string;
        avatar_url: string;
        updated_at: string;
      }
    | undefined;

  res.json({
    id: user.id,
    email: user.email,
    fullName: user.full_name,
    role: user.role,
    aiConsent: user.ai_consent === 1,
    authProvider: user.auth_provider || 'password',
    createdAt: user.created_at,
    headline: profile?.headline ?? '',
    location: profile?.location ?? '',
    experienceLevel: profile?.experience_level ?? 'mid',
    targetRoles: JSON.parse(profile?.target_roles_json ?? '[]'),
    interests: JSON.parse(profile?.interests_json ?? '[]'),
    bio: profile?.bio ?? '',
    avatarUrl:
      user.avatar_url || profile?.avatar_url || '/src/assets/images/avatar_default_candidate_1796634378876.jpg',
  });
});

router.patch('/user/profile', requireAuth, (req: Request, res: Response) => {
  const schema = z.object({
    fullName: z.string().trim().min(2).max(100).optional(),
    headline: z.string().trim().max(150).optional(),
    location: z.string().trim().max(120).optional(),
    experienceLevel: z.enum(['entry', 'mid', 'senior', 'lead']).optional(),
    targetRoles: z.array(z.string().trim().max(80)).max(8).optional(),
    interests: z.array(z.string().trim().max(60)).max(15).optional(),
    bio: z.string().trim().max(1000).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid profile update payload.' });
    return;
  }

  const db = getDb();
  if (parsed.data.fullName) {
    db.prepare("UPDATE users SET full_name = ?, updated_at = datetime('now') WHERE id = ?").run(
      parsed.data.fullName,
      req.user!.id
    );
  }

  const current = db.prepare('SELECT * FROM user_profiles WHERE user_id = ?').get(req.user!.id) as
    | {
        headline: string;
        location: string;
        experience_level: string;
        target_roles_json: string;
        interests_json: string;
        bio: string;
      }
    | undefined;

  if (!current) {
    db.prepare('INSERT INTO user_profiles (user_id) VALUES (?)').run(req.user!.id);
  }

  db.prepare(
    `UPDATE user_profiles
     SET headline = ?, location = ?, experience_level = ?, target_roles_json = ?, interests_json = ?, bio = ?, updated_at = datetime('now')
     WHERE user_id = ?`
  ).run(
    parsed.data.headline ?? current?.headline ?? '',
    parsed.data.location ?? current?.location ?? '',
    parsed.data.experienceLevel ?? current?.experience_level ?? 'mid',
    JSON.stringify(parsed.data.targetRoles ?? JSON.parse(current?.target_roles_json ?? '[]')),
    JSON.stringify(parsed.data.interests ?? JSON.parse(current?.interests_json ?? '[]')),
    parsed.data.bio ?? current?.bio ?? '',
    req.user!.id
  );

  logAudit(req.user!.id, 'user.profile_updated', 'user_profile', req.user!.id, {}, req.ip || '');
  res.json({ success: true });
});

router.patch('/user/settings', requireAuth, (req: Request, res: Response) => {
  const schema = z.object({
    aiConsent: z.boolean().optional(),
    currentPassword: z.string().optional(),
    newPassword: z.string().min(8).max(128).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid settings input.' });
    return;
  }

  const db = getDb();
  if (typeof parsed.data.aiConsent === 'boolean') {
    db.prepare("UPDATE users SET ai_consent = ?, updated_at = datetime('now') WHERE id = ?").run(
      parsed.data.aiConsent ? 1 : 0,
      req.user!.id
    );
  }

  if (parsed.data.newPassword) {
    const user = db.prepare('SELECT password_hash, auth_provider FROM users WHERE id = ?').get(req.user!.id) as {
      password_hash: string;
      auth_provider: string;
    };
    if (user.password_hash === 'firebase-managed') {
      res.status(400).json({
        error:
          user.auth_provider === 'google.com'
            ? 'Password is managed by your Google account.'
            : 'Use Forgot Password to update your Firebase account password.',
      });
      return;
    }
    if (!parsed.data.currentPassword || !verifyPassword(parsed.data.currentPassword, user.password_hash)) {
      res.status(400).json({ error: 'Current password is incorrect.' });
      return;
    }
    db.prepare("UPDATE users SET password_hash = ?, updated_at = datetime('now') WHERE id = ?").run(
      hashPassword(parsed.data.newPassword),
      req.user!.id
    );
  }

  logAudit(req.user!.id, 'user.settings_updated', 'user', req.user!.id, {}, req.ip || '');
  res.json({ success: true });
});

router.delete('/user/account', requireAuth, (req: Request, res: Response) => {
  const db = getDb();
  logAudit(req.user!.id, 'user.account_deleted', 'user', req.user!.id, {}, req.ip || '');
  db.prepare('DELETE FROM users WHERE id = ?').run(req.user!.id);
  clearRefreshCookie(req, res);
  res.json({ success: true });
});

router.get('/user/notifications', requireAuth, (req: Request, res: Response) => {
  const db = getDb();
  const rows = db
    .prepare('SELECT id, title, message, type, is_read, created_at FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT 20')
    .all(req.user!.id);
  res.json({ notifications: rows });
});

router.patch('/user/notifications/:id/read', requireAuth, (req: Request, res: Response) => {
  const db = getDb();
  db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?').run(
    Number(req.params.id),
    req.user!.id
  );
  res.json({ success: true });
});

router.get('/user/dashboard', requireAuth, (req: Request, res: Response) => {
  const db = getDb();
  const userId = req.user!.id;

  const resumes = db
    .prepare(
      `SELECT r.id, r.title, r.file_name, r.file_type, r.version, r.created_at,
              ra.quality_score, ra.ats_score
       FROM resumes r
       LEFT JOIN resume_analysis ra ON ra.resume_id = r.id
       WHERE r.user_id = ?
       ORDER BY r.id DESC`
    )
    .all(userId) as {
    id: number;
    title: string;
    file_name: string;
    file_type: string;
    version: number;
    created_at: string;
    quality_score: number | null;
    ats_score: number | null;
  }[];

  const latestResume = resumes[0] ?? null;

  const totalSkills = latestResume
    ? (db.prepare('SELECT COUNT(DISTINCT normalized_name) as c FROM resume_skills WHERE resume_id = ?').get(latestResume.id) as {
        c: number;
      }).c
    : 0;

  const skillCategories = latestResume
    ? (db
        .prepare('SELECT category, COUNT(*) as count FROM resume_skills WHERE resume_id = ? GROUP BY category ORDER BY count DESC')
        .all(latestResume.id) as { category: string; count: number }[])
    : [];

  const recommendations = db
    .prepare(
      `SELECT cr.role_id, r.title as role_title, r.category, cr.match_percentage, cr.matching_skills_json, cr.missing_skills_json
       FROM career_recommendations cr
       JOIN career_roles r ON r.id = cr.role_id
       WHERE cr.user_id = ? ${latestResume ? 'AND cr.resume_id = ?' : ''}
       ORDER BY cr.match_percentage DESC
       LIMIT 5`
    )
    .all(...(latestResume ? [userId, latestResume.id] : [userId])) as {
    role_id: number;
    role_title: string;
    category: string;
    match_percentage: number;
    matching_skills_json: string;
    missing_skills_json: string;
  }[];

  const roadmaps = db
    .prepare('SELECT id, target_role_title, completion_percentage, updated_at FROM learning_roadmaps WHERE user_id = ? ORDER BY id DESC')
    .all(userId) as { id: number; target_role_title: string; completion_percentage: number; updated_at: string }[];

  const savedJobsCount = (db.prepare('SELECT COUNT(*) as c FROM saved_jobs WHERE user_id = ?').get(userId) as { c: number }).c;
  const jobMatchesCount = (db.prepare('SELECT COUNT(*) as c FROM job_matches WHERE user_id = ?').get(userId) as { c: number }).c;

  const nextActions: { title: string; description: string; route: string }[] = [];
  if (resumes.length === 0) {
    nextActions.push({
      title: 'Upload Your First Resume',
      description: 'Upload a PDF or DOCX resume to unlock quality scoring, skill extraction, and career recommendations.',
      route: '/resumes/upload',
    });
  } else {
    if ((latestResume?.quality_score ?? 0) < 80) {
      nextActions.push({
        title: 'Review Improvement Diagnostics',
        description: `Your latest resume scored ${latestResume?.quality_score}/100. Apply prioritized suggestions in Resume Builder.`,
        route: `/resumes/${latestResume?.id}/analysis`,
      });
    }
    if (roadmaps.length === 0 && recommendations[0]) {
      nextActions.push({
        title: `Generate ${recommendations[0].role_title} Roadmap`,
        description: 'Build a phased learning schedule tailored to your missing role skills.',
        route: '/learning-roadmap',
      });
    }
    if (jobMatchesCount === 0) {
      nextActions.push({
        title: 'Compare Against a Job Description',
        description: 'Paste a target job posting to inspect required vs preferred keyword gaps.',
        route: '/job-matching',
      });
    }
  }

  res.json({
    stats: {
      totalResumes: resumes.length,
      latestQualityScore: latestResume?.quality_score ?? null,
      latestAtsScore: latestResume?.ats_score ?? null,
      totalIdentifiedSkills: totalSkills,
      savedJobsCount,
      jobMatchesCount,
      roadmapCompletion: roadmaps[0]?.completion_percentage ?? 0,
    },
    recentResumes: resumes.slice(0, 6),
    scoreHistory: [...resumes]
      .reverse()
      .map((r) => ({
        label: `v${r.version} (${r.title.slice(0, 14)})`,
        qualityScore: r.quality_score ?? 0,
        atsScore: r.ats_score ?? 0,
      })),
    skillCategories,
    topRecommendations: recommendations.map((rec) => ({
      roleId: rec.role_id,
      roleTitle: rec.role_title,
      category: rec.category,
      matchPercentage: rec.match_percentage,
      matchingCount: JSON.parse(rec.matching_skills_json).length,
      missingCount: JSON.parse(rec.missing_skills_json).length,
      missingSkills: JSON.parse(rec.missing_skills_json).slice(0, 4),
    })),
    roadmaps,
    nextActions,
  });
});

export default router;
