import { getApp, getApps, initializeApp, type FirebaseOptions } from 'firebase/app';
import {
  browserLocalPersistence,
  getAuth,
  GoogleAuthProvider,
  setPersistence,
} from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import appletConfig from '../../firebase-applet-config.json';

export interface AppletFirebaseConfig {
  projectId?: string;
  appId?: string;
  apiKey?: string;
  authDomain?: string;
  firestoreDatabaseId?: string;
  storageBucket?: string;
  messagingSenderId?: string;
  measurementId?: string;
}

const rawAppletConfig = appletConfig as AppletFirebaseConfig;

export function sanitizeConfigValue(value: string | undefined): string {
  if (!value) return '';
  const stripped = value.trim().replace(/^['"]+|['"]+$/g, '').trim();
  if (
    !stripped ||
    stripped.startsWith('remixed-') ||
    stripped.startsWith('MY_') ||
    stripped.startsWith('YOUR_') ||
    stripped === 'undefined' ||
    stripped === 'null'
  ) {
    return '';
  }
  return stripped;
}

export function normalizeAuthDomain(value: string | undefined): string {
  const cleaned = sanitizeConfigValue(value);
  if (!cleaned) return '';
  return cleaned
    .replace(/^https?:\/\//i, '')
    .split('/')[0]
    .replace(/\.+$/, '')
    .trim();
}

function pickConfig(envVal: string | undefined, fileVal: string | undefined): string {
  return sanitizeConfigValue(envVal) || sanitizeConfigValue(fileVal);
}

export function buildFirebaseConfig(
  env: Record<string, string | undefined>,
  fileConfig: AppletFirebaseConfig
): { options: FirebaseOptions; firestoreDatabaseId: string } {
  const projectId = pickConfig(env.VITE_FIREBASE_PROJECT_ID, fileConfig.projectId);
  const rawAuthDomain =
    normalizeAuthDomain(env.VITE_FIREBASE_AUTH_DOMAIN) ||
    normalizeAuthDomain(fileConfig.authDomain) ||
    (projectId ? `${projectId}.firebaseapp.com` : '');

  return {
    options: {
      apiKey: pickConfig(env.VITE_FIREBASE_API_KEY, fileConfig.apiKey),
      authDomain: rawAuthDomain,
      projectId,
      storageBucket: pickConfig(env.VITE_FIREBASE_STORAGE_BUCKET, fileConfig.storageBucket),
      messagingSenderId: pickConfig(env.VITE_FIREBASE_MESSAGING_SENDER_ID, fileConfig.messagingSenderId),
      appId: pickConfig(env.VITE_FIREBASE_APP_ID, fileConfig.appId),
    },
    firestoreDatabaseId: pickConfig(env.VITE_FIREBASE_FIRESTORE_DATABASE_ID, fileConfig.firestoreDatabaseId),
  };
}

const { options: firebaseConfig, firestoreDatabaseId } = buildFirebaseConfig(
  (import.meta.env || {}) as Record<string, string | undefined>,
  rawAppletConfig
);

export const firebaseProjectId = firebaseConfig.projectId || '';
export const firebaseAuthDomain = firebaseConfig.authDomain || '';

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.authDomain && firebaseConfig.projectId && firebaseConfig.appId
);

export const firebaseApp = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(firebaseApp);
auth.useDeviceLanguage();

export const db = firestoreDatabaseId
  ? getFirestore(firebaseApp, firestoreDatabaseId)
  : getFirestore(firebaseApp);

export const googleProvider = new GoogleAuthProvider();
googleProvider.addScope('profile');
googleProvider.addScope('email');
googleProvider.setCustomParameters({ prompt: 'select_account' });

// Persist Firebase login session across page refreshes and await readiness before sign-in
export const authPersistenceReady: Promise<void> =
  typeof window !== 'undefined'
    ? setPersistence(auth, browserLocalPersistence).catch(() => {})
    : Promise.resolve();

// Startup connection check for Firestore readiness in browser context
async function testConnection() {
  if (typeof window === 'undefined' || !isFirebaseConfigured) return;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Firebase configuration check failed: client is offline.');
    }
  }
}
void testConnection();

export function formatFirebaseAuthError(error: unknown, hostnameOverride?: string): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code: unknown }).code)
      : '';

  const currentHost =
    hostnameOverride ?? (typeof window !== 'undefined' ? window.location.hostname : '');

  switch (code) {
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'Google sign-in was cancelled before completion. Please try again.';
    case 'auth/popup-blocked':
      return 'Pop-up window was blocked by your browser. Please allow pop-ups for this site and try again.';
    case 'auth/unauthorized-domain': {
      const hostLabel = currentHost ? `"${currentHost}"` : 'this domain';
      const projectHint = firebaseProjectId ? ` (Project: ${firebaseProjectId})` : '';
      return `Domain ${hostLabel} is not yet authorized in Firebase Authentication${projectHint}. Add ${hostLabel} under Firebase Console → Authentication → Settings → Authorized domains, then refresh and try again.`;
    }
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
    case 'auth/invalid-login-credentials':
      return 'Invalid email or password. Please check your credentials and try again.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Sign in or reset your password instead.';
    case 'auth/weak-password':
      return 'Password is too weak. Please choose at least 8 characters.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/user-disabled':
      return 'This account has been disabled. Contact an administrator for assistance.';
    case 'auth/too-many-requests':
      return 'Too many authentication attempts. Please wait a moment and try again.';
    case 'auth/operation-not-allowed':
      return 'This sign-in provider is not enabled yet in Firebase Console → Authentication → Sign-in method.';
    case 'auth/network-request-failed':
      return 'Network error during authentication. Please check your connection and try again.';
    default:
      return error instanceof Error ? error.message : 'Authentication failed. Please try again.';
  }
}
