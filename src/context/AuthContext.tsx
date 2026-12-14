import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  deleteUser,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  auth,
  authPersistenceReady,
  formatFirebaseAuthError,
  googleProvider,
  isFirebaseConfigured,
} from '../lib/firebase';
import { apiRequest, resolveApiUrl } from '../services/api';

export interface AuthUser {
  id: number;
  email: string;
  fullName: string;
  role: 'job_seeker' | 'admin';
  aiConsent: boolean;
  avatarUrl?: string;
  authProvider?: string;
}

interface AuthContextValue {
  user: AuthUser | null;
  accessToken: string | null;
  loading: boolean;
  authProcessing: boolean;
  emailVerified: boolean;
  darkMode: boolean;
  toggleDarkMode: () => void;
  setSession: (user: AuthUser, token: string) => void;
  clearSession: () => void;
  logout: () => Promise<void>;
  refreshSession: () => Promise<string | null>;
  signInWithGoogle: (aiConsent?: boolean) => Promise<AuthUser>;
  signInWithEmail: (email: string, password: string) => Promise<AuthUser>;
  signInAsAdmin: (email: string, password: string) => Promise<AuthUser>;
  registerWithEmail: (
    fullName: string,
    email: string,
    password: string,
    aiConsent: boolean
  ) => Promise<{ user: AuthUser; verificationEmailSent: boolean }>;
  sendResetPasswordEmail: (email: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  refreshEmailVerification: () => Promise<boolean>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [authProcessing, setAuthProcessing] = useState(false);
  const [emailVerified, setEmailVerified] = useState(true);
  const [darkMode, setDarkMode] = useState(false);

  const manualAuthInFlight = useRef(false);
  const userRef = useRef<AuthUser | null>(null);
  userRef.current = user;

  const toggleDarkMode = useCallback(() => {
    setDarkMode((prev) => {
      const next = !prev;
      if (next) {
        document.documentElement.classList.add('dark');
      } else {
        document.documentElement.classList.remove('dark');
      }
      return next;
    });
  }, []);

  const setSession = useCallback((u: AuthUser, token: string) => {
    setUser(u);
    setAccessToken(token);
  }, []);

  const clearSession = useCallback(() => {
    setUser(null);
    setAccessToken(null);
    setEmailVerified(true);
  }, []);

  const exchangeFirebaseToken = useCallback(
    async (
      fbUser: FirebaseUser,
      options?: { fullName?: string; aiConsent?: boolean }
    ): Promise<{ user: AuthUser; accessToken: string }> => {
      const idToken = await fbUser.getIdToken();
      const data = await apiRequest<{ user: AuthUser; accessToken: string }>('/api/auth/firebase', {
        method: 'POST',
        body: {
          idToken,
          ...(options?.fullName ? { fullName: options.fullName } : {}),
          ...(typeof options?.aiConsent === 'boolean' ? { aiConsent: options.aiConsent } : {}),
        },
      });
      setEmailVerified(fbUser.emailVerified);
      setSession(data.user, data.accessToken);
      return data;
    },
    [setSession]
  );

  const refreshSession = useCallback(async (): Promise<string | null> => {
    try {
      const currentFbUser = auth.currentUser;
      if (currentFbUser) {
        const res = await exchangeFirebaseToken(currentFbUser);
        return res.accessToken;
      }

      const res = await fetch(resolveApiUrl('/api/auth/refresh'), {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
      });
      if (!res.ok) {
        clearSession();
        return null;
      }
      const data = await res.json();
      setSession(data.user, data.accessToken);
      return data.accessToken as string;
    } catch {
      clearSession();
      return null;
    }
  }, [clearSession, exchangeFirebaseToken, setSession]);

  const signInWithGoogle = useCallback(
    async (aiConsent = true): Promise<AuthUser> => {
      if (!isFirebaseConfigured) {
        throw new Error('Firebase configuration is missing. Check environment variables.');
      }
      setAuthProcessing(true);
      manualAuthInFlight.current = true;
      try {
        await authPersistenceReady;
        const credential = await signInWithPopup(auth, googleProvider);
        const res = await exchangeFirebaseToken(credential.user, { aiConsent });
        return res.user;
      } catch (err) {
        throw new Error(formatFirebaseAuthError(err));
      } finally {
        manualAuthInFlight.current = false;
        setAuthProcessing(false);
      }
    },
    [exchangeFirebaseToken]
  );

  const signInWithEmail = useCallback(
    async (email: string, password: string): Promise<AuthUser> => {
      if (!isFirebaseConfigured) {
        throw new Error('Firebase configuration is missing. Check environment variables.');
      }
      setAuthProcessing(true);
      manualAuthInFlight.current = true;
      try {
        await authPersistenceReady;
        const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
        const res = await exchangeFirebaseToken(credential.user);
        return res.user;
      } catch (err) {
        throw new Error(formatFirebaseAuthError(err));
      } finally {
        manualAuthInFlight.current = false;
        setAuthProcessing(false);
      }
    },
    [exchangeFirebaseToken]
  );

  const signInAsAdmin = useCallback(
    async (email: string, password: string): Promise<AuthUser> => {
      const normalizedEmail = email.trim();
      setAuthProcessing(true);
      manualAuthInFlight.current = true;
      try {
        if (isFirebaseConfigured) {
          try {
            await authPersistenceReady;
            const credential = await signInWithEmailAndPassword(auth, normalizedEmail, password);
            const idToken = await credential.user.getIdToken();
            try {
              const data = await apiRequest<{ user: AuthUser; accessToken: string }>('/api/auth/admin/login', {
                method: 'POST',
                body: { idToken },
              });
              setSession(data.user, data.accessToken);
              return data.user;
            } catch (backendErr) {
              // Ensure unauthorized Firebase sessions are immediately cleared
              await signOut(auth).catch(() => {});
              throw backendErr;
            }
          } catch (fbErr) {
            const code = (fbErr as { code?: string })?.code || '';
            const shouldTryServerCredentials =
              code === 'auth/user-not-found' ||
              code === 'auth/invalid-credential' ||
              code === 'auth/operation-not-allowed' ||
              code === 'auth/invalid-login-credentials';

            if (!shouldTryServerCredentials) {
              if (code.startsWith('auth/')) {
                throw new Error(formatFirebaseAuthError(fbErr));
              }
              throw fbErr;
            }
          }
        }

        const data = await apiRequest<{ user: AuthUser; accessToken: string }>('/api/auth/admin/login', {
          method: 'POST',
          body: { email: normalizedEmail, password },
        });
        setSession(data.user, data.accessToken);
        return data.user;
      } finally {
        manualAuthInFlight.current = false;
        setAuthProcessing(false);
      }
    },
    [setSession]
  );

  const registerWithEmail = useCallback(
    async (
      fullName: string,
      email: string,
      password: string,
      aiConsent: boolean
    ): Promise<{ user: AuthUser; verificationEmailSent: boolean }> => {
      if (!isFirebaseConfigured) {
        throw new Error('Firebase configuration is missing. Check environment variables.');
      }
      setAuthProcessing(true);
      manualAuthInFlight.current = true;
      try {
        await authPersistenceReady;
        const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
        await updateProfile(credential.user, { displayName: fullName.trim() });
        // Force token refresh so displayName claim is included in ID token
        await credential.user.getIdToken(true);

        let res: { user: AuthUser; accessToken: string };
        try {
          res = await exchangeFirebaseToken(credential.user, {
            fullName: fullName.trim(),
            aiConsent,
          });
        } catch (backendErr) {
          // Avoid leaving an unlinked Firebase user if server-side checks reject registration
          await deleteUser(credential.user).catch(() => signOut(auth).catch(() => {}));
          throw backendErr;
        }

        let verificationEmailSent = false;
        try {
          await sendEmailVerification(credential.user);
          verificationEmailSent = true;
        } catch {
          verificationEmailSent = false;
        }

        return { user: res.user, verificationEmailSent };
      } catch (err) {
        if (typeof err === 'object' && err !== null && 'code' in err) {
          throw new Error(formatFirebaseAuthError(err));
        }
        throw err instanceof Error ? err : new Error('Registration failed. Please try again.');
      } finally {
        manualAuthInFlight.current = false;
        setAuthProcessing(false);
      }
    },
    [exchangeFirebaseToken]
  );

  const sendResetPasswordEmail = useCallback(async (email: string): Promise<void> => {
    if (!isFirebaseConfigured) {
      throw new Error('Firebase configuration is missing. Check environment variables.');
    }
    setAuthProcessing(true);
    try {
      await sendPasswordResetEmail(auth, email.trim());
    } catch (err) {
      throw new Error(formatFirebaseAuthError(err));
    } finally {
      setAuthProcessing(false);
    }
  }, []);

  const resendVerificationEmail = useCallback(async (): Promise<void> => {
    const current = auth.currentUser;
    if (!current) {
      throw new Error('Please sign in first to resend your verification email.');
    }
    try {
      await sendEmailVerification(current);
    } catch (err) {
      throw new Error(formatFirebaseAuthError(err));
    }
  }, []);

  const refreshEmailVerification = useCallback(async (): Promise<boolean> => {
    const current = auth.currentUser;
    if (!current) return false;
    await current.reload();
    const verified = current.emailVerified;
    setEmailVerified(verified);
    if (verified) {
      await current.getIdToken(true).catch(() => {});
    }
    return verified;
  }, []);

  const logout = useCallback(async () => {
    try {
      await signOut(auth).catch(() => {});
      await fetch(resolveApiUrl('/api/auth/logout'), {
        method: 'POST',
        credentials: 'include',
      });
    } finally {
      clearSession();
    }
  }, [clearSession]);

  useEffect(() => {
    let mounted = true;
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (!mounted) return;
      if (manualAuthInFlight.current) {
        return;
      }

      if (fbUser) {
        try {
          if (!userRef.current || userRef.current.email !== (fbUser.email || '').toLowerCase()) {
            await exchangeFirebaseToken(fbUser);
          }
        } catch {
          if (mounted) clearSession();
        } finally {
          if (mounted) setLoading(false);
        }
        return;
      }

      // No Firebase user: check existing cookie session (e.g., administrator console session)
      try {
        const res = await fetch(resolveApiUrl('/api/auth/refresh'), {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
        });
        if (res.ok) {
          const data = await res.json();
          if (mounted) setSession(data.user, data.accessToken);
        } else if (mounted) {
          clearSession();
        }
      } catch {
        if (mounted) clearSession();
      } finally {
        if (mounted) setLoading(false);
      }
    });

    return () => {
      mounted = false;
      unsubscribe();
    };
  }, [clearSession, exchangeFirebaseToken, setSession]);

  return (
    <AuthContext.Provider
      value={{
        user,
        accessToken,
        loading,
        authProcessing,
        emailVerified,
        darkMode,
        toggleDarkMode,
        setSession,
        clearSession,
        logout,
        refreshSession,
        signInWithGoogle,
        signInWithEmail,
        signInAsAdmin,
        registerWithEmail,
        sendResetPasswordEmail,
        resendVerificationEmail,
        refreshEmailVerification,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
