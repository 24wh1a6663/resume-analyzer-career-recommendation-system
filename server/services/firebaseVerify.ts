import fs from 'fs';
import path from 'path';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

export interface VerifiedFirebaseUser {
  uid: string;
  email: string;
  emailVerified: boolean;
  fullName: string;
  picture: string;
  signInProvider: string;
  hasAdminClaim: boolean;
}

function resolveProjectId(): string {
  const fromEnv =
    process.env.FIREBASE_PROJECT_ID?.trim() ||
    process.env.VITE_FIREBASE_PROJECT_ID?.trim() ||
    '';
  if (fromEnv && fromEnv !== 'remixed-project-id') {
    return fromEnv;
  }

  try {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(configPath)) {
      const parsed = JSON.parse(fs.readFileSync(configPath, 'utf8')) as { projectId?: string };
      if (parsed.projectId && parsed.projectId !== 'remixed-project-id') {
        return parsed.projectId;
      }
    }
  } catch {
    // ignore malformed config read
  }

  return '';
}

function getFirebaseAdminAuth() {
  const projectId = resolveProjectId();
  if (!projectId) {
    throw new Error('Firebase project ID is not configured on the server.');
  }
  const app = getApps().length > 0 ? getApp() : initializeApp({ projectId });
  return getAuth(app);
}

export async function verifyFirebaseIdToken(idToken: string): Promise<VerifiedFirebaseUser> {
  const auth = getFirebaseAdminAuth();
  const decoded = await auth.verifyIdToken(idToken);

  const email = (decoded.email || '').trim().toLowerCase();
  if (!email) {
    throw new Error('Verified Google or Firebase account does not include an email address.');
  }

  const rawPicture = typeof decoded.picture === 'string' ? decoded.picture.trim() : '';
  const safePicture = rawPicture.startsWith('https://') ? rawPicture : '';

  const fallbackName = email.split('@')[0] || 'CareerLens User';
  const fullName =
    typeof decoded.name === 'string' && decoded.name.trim().length >= 2
      ? decoded.name.trim().slice(0, 100)
      : fallbackName;

  const signInProvider = decoded.firebase?.sign_in_provider || 'firebase';
  const hasAdminClaim = decoded.admin === true || decoded.role === 'admin';

  return {
    uid: decoded.uid,
    email,
    emailVerified: decoded.email_verified === true,
    fullName,
    picture: safePicture,
    signInProvider,
    hasAdminClaim,
  };
}
