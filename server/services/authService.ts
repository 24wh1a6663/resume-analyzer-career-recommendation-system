import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { getDb } from '../db/database.ts';

// Runtime-ephemeral JWT signing secret fallback when env var is not explicitly configured
const JWT_SECRET = process.env.JWT_SECRET || crypto.randomBytes(32).toString('hex');
const ACCESS_TTL_SECONDS = 60 * 30; // 30 minutes
const REFRESH_TTL_DAYS = 7;

export interface AuthTokenPayload {
  sub: number;
  email: string;
  role: 'job_seeker' | 'admin';
  type: 'access' | 'refresh';
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(derived, expectedBuf);
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function signAccessToken(user: { id: number; email: string; role: 'job_seeker' | 'admin' }): string {
  return jwt.sign(
    { sub: user.id, email: user.email, role: user.role, type: 'access' },
    JWT_SECRET,
    { expiresIn: ACCESS_TTL_SECONDS }
  );
}

export function verifyAccessToken(token: string): AuthTokenPayload {
  const decoded = jwt.verify(token, JWT_SECRET) as unknown as AuthTokenPayload;
  if (!decoded || decoded.type !== 'access' || typeof decoded.sub !== 'number') {
    throw new Error('Invalid access token');
  }
  return decoded;
}

export function issueRefreshToken(userId: number): string {
  const db = getDb();
  const rawToken = crypto.randomBytes(40).toString('hex');
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + REFRESH_TTL_DAYS * 86400_000).toISOString();
  db.prepare(
    'INSERT INTO refresh_tokens (user_id, token_hash, expires_at) VALUES (?, ?, ?)'
  ).run(userId, tokenHash, expiresAt);
  return rawToken;
}

export function rotateRefreshToken(rawToken: string): { userId: number; newRefreshToken: string } | null {
  const db = getDb();
  const tokenHash = hashToken(rawToken);
  const row = db
    .prepare('SELECT id, user_id, expires_at, revoked FROM refresh_tokens WHERE token_hash = ?')
    .get(tokenHash) as { id: number; user_id: number; expires_at: string; revoked: number } | undefined;

  if (!row || row.revoked === 1 || new Date(row.expires_at).getTime() < Date.now()) {
    return null;
  }

  db.prepare('UPDATE refresh_tokens SET revoked = 1 WHERE id = ?').run(row.id);
  const newRefreshToken = issueRefreshToken(row.user_id);
  return { userId: row.user_id, newRefreshToken };
}

export function revokeRefreshToken(rawToken: string): void {
  const db = getDb();
  const tokenHash = hashToken(rawToken);
  db.prepare('UPDATE refresh_tokens SET revoked = 1 WHERE token_hash = ?').run(tokenHash);
}

function timingSafeEqualString(a: string, b: string): boolean {
  const aBuf = Buffer.from(a);
  const bBuf = Buffer.from(b);
  return aBuf.length === bBuf.length && crypto.timingSafeEqual(aBuf, bBuf);
}

export function isAllowlistedAdminEmail(email: string): boolean {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return false;
  const rawList = [process.env.ADMIN_EMAILS || '', process.env.ADMIN_EMAIL || '']
    .join(',')
    .split(',')
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);
  return rawList.includes(normalized);
}

export function verifyEnvAdminCredentials(email: string, password: string): boolean {
  const configuredEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const configuredPassword = (process.env.ADMIN_PASSWORD || process.env.ADMIN_PASSCODE || '').trim();
  if (!configuredEmail || !configuredPassword) return false;
  if (!timingSafeEqualString(email.trim().toLowerCase(), configuredEmail)) return false;
  return timingSafeEqualString(password, configuredPassword);
}

export function getPlatformSetting(key: string, defaultValue: string): string {
  const db = getDb();
  const row = db.prepare('SELECT value FROM system_settings WHERE key = ?').get(key) as
    | { value: string }
    | undefined;
  return row ? row.value : defaultValue;
}

export function setPlatformSetting(key: string, value: string): void {
  const db = getDb();
  db.prepare(
    "INSERT OR REPLACE INTO system_settings (key, value, updated_at) VALUES (?, ?, datetime('now'))"
  ).run(key, value);
}

export function logAudit(
  actorUserId: number | null,
  action: string,
  resourceType: string,
  resourceId: string | number = '',
  metadata: Record<string, unknown> = {},
  ipAddress = ''
): void {
  const db = getDb();
  db.prepare(
    'INSERT INTO audit_logs (actor_user_id, action, resource_type, resource_id, metadata_json, ip_address) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(actorUserId, action, resourceType, String(resourceId), JSON.stringify(metadata), ipAddress);
}

export function createNotification(
  userId: number,
  title: string,
  message: string,
  type: 'info' | 'success' | 'warning' = 'info'
): void {
  const db = getDb();
  db.prepare(
    'INSERT INTO notifications (user_id, title, message, type) VALUES (?, ?, ?, ?)'
  ).run(userId, title, message, type);
}
