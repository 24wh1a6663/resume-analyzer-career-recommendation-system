import { describe, expect, it } from 'vitest';
import {
  buildFirebaseConfig,
  firebaseAuthDomain,
  firebaseProjectId,
  formatFirebaseAuthError,
  isFirebaseConfigured,
  normalizeAuthDomain,
  sanitizeConfigValue,
} from '../src/lib/firebase';

describe('Firebase configuration & error diagnostics', () => {
  it('loads valid configuration for existing project gen-lang-client-0888460648', () => {
    expect(isFirebaseConfigured).toBe(true);
    expect(firebaseProjectId).toBe('gen-lang-client-0888460648');
    expect(firebaseAuthDomain).toBe('gen-lang-client-0888460648.firebaseapp.com');
  });

  it('sanitizes quoted strings and placeholder env values', () => {
    expect(sanitizeConfigValue(' "gen-lang-client-0888460648" ')).toBe('gen-lang-client-0888460648');
    expect(sanitizeConfigValue("'MY_API_KEY'")).toBe('');
    expect(sanitizeConfigValue('remixed-project-id')).toBe('');
    expect(sanitizeConfigValue('undefined')).toBe('');
  });

  it('normalizes authDomain values containing protocols, quotes, or paths', () => {
    expect(normalizeAuthDomain(' "https://gen-lang-client-0888460648.firebaseapp.com/" ')).toBe(
      'gen-lang-client-0888460648.firebaseapp.com'
    );
    expect(normalizeAuthDomain('http://custom-auth.example.com/path/')).toBe('custom-auth.example.com');
  });

  it('falls back to firebase-applet-config values when Vercel env vars are blank or placeholders', () => {
    const built = buildFirebaseConfig(
      {
        VITE_FIREBASE_API_KEY: 'MY_GEMINI_API_KEY',
        VITE_FIREBASE_AUTH_DOMAIN: ' "https://gen-lang-client-0888460648.firebaseapp.com/" ',
        VITE_FIREBASE_PROJECT_ID: '',
      },
      {
        apiKey: 'file-api-key',
        authDomain: 'file-domain.firebaseapp.com',
        projectId: 'gen-lang-client-0888460648',
        appId: '1:123:web:abc',
      }
    );
    expect(built.options.apiKey).toBe('file-api-key');
    expect(built.options.projectId).toBe('gen-lang-client-0888460648');
    expect(built.options.authDomain).toBe('gen-lang-client-0888460648.firebaseapp.com');
  });

  it('formats auth/unauthorized-domain with the active hostname and Firebase project ID', () => {
    const msg = formatFirebaseAuthError(
      { code: 'auth/unauthorized-domain' },
      'careerlens-app.vercel.app'
    );
    expect(msg).toContain('careerlens-app.vercel.app');
    expect(msg).toContain('gen-lang-client-0888460648');
    expect(msg).toContain('Authorized domains');
  });
});
