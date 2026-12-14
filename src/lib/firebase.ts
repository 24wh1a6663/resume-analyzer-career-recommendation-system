import { getApp, getApps, initializeApp, type FirebaseOptions } from 'firebase/app';
import {
  browserLocalPersistence,
  getAuth,
  GoogleAuthProvider,
  setPersistence,
} from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import appletConfig from '../../firebase-applet-config.json';

interface AppletFirebaseConfig {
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

function pickConfig(envVal: string | undefined, fileVal: string | undefined): string {
  const fromEnv = envVal?.trim();
  if (fromEnv && !fromEnv.startsWith('remixed-')) return fromEnv;
  const fromFile = fileVal?.trim();
  if (fromFile && !fromFile.startsWith('remixed-')) return fromFile;
  return '';
}

const firebaseConfig: FirebaseOptions = {
  apiKey: pickConfig(import.meta.env.VITE_FIREBASE_API_KEY, rawAppletConfig.apiKey),
  authDomain: pickConfig(import.meta.env.VITE_FIREBASE_AUTH_DOMAIN, rawAppletConfig.authDomain),
  projectId: pickConfig(import.meta.env.VITE_FIREBASE_PROJECT_ID, rawAppletConfig.projectId),
  storageBucket: pickConfig(import.meta.env.VITE_FIREBASE_STORAGE_BUCKET, rawAppletConfig.storageBucket),
  messagingSenderId: pickConfig(
    import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    rawAppletConfig.messagingSenderId
  ),
  appId: pickConfig(import.meta.env.VITE_FIREBASE_APP_ID, rawAppletConfig.appId),
};

const firestoreDatabaseId = pickConfig(
  import.meta.env.VITE_FIREBASE_FIRESTORE_DATABASE_ID,
  rawAppletConfig.firestoreDatabaseId
);

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.authDomain && firebaseConfig.projectId && firebaseConfig.appId
);

export const firebaseApp = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(firebaseApp);
export const db = firestoreDatabaseId
  ? getFirestore(firebaseApp, firestoreDatabaseId)
  : getFirestore(firebaseApp);

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

// Persist Firebase login session across page refreshes
setPersistence(auth, browserLocalPersistence).catch(() => {});

// Startup connection check for Firestore readiness
async function testConnection() {
  if (!isFirebaseConfigured) return;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Firebase configuration check failed: client is offline.');
    }
  }
}
void testConnection();

export function formatFirebaseAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code: unknown }).code)
      : '';

  switch (code) {
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'Google sign-in was cancelled before completion. Please try again.';
    case 'auth/popup-blocked':
      return 'Pop-up window was blocked by your browser. Please allow pop-ups for this site and try again.';
    case 'auth/unauthorized-domain':
      return 'This domain is not yet authorized in Firebase Authentication. Add this domain under Firebase Console → Authentication → Settings → Authorized domains.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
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
