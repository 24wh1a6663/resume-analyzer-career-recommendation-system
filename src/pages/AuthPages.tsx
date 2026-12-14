import React, { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { motion } from 'motion/react';
import { AlertCircle, CheckCircle2, Loader2, Mail, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';
import { CareerLensLogo } from '../components/AnimatedPrimitives';
import { useToast } from '../components/ToastProvider';

function GoogleLogo({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-8.97z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.09.73-2.48 1.16-4.22 1.16-3.24 0-5.99-2.19-6.97-5.13H1.03v3.14C3.04 21.14 7.21 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.03 14.02A7.22 7.22 0 0 1 4.65 12c0-.7.13-1.38.38-2.02V6.84H1.03A11.98 11.98 0 0 0 0 12c0 1.94.46 3.77 1.03 5.16l4-3.14z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.8 0 3.41.62 4.68 1.84l3.51-3.51C18.07 1.19 15.3 0 12 0 7.21 0 3.04 2.86 1.03 6.84l4 3.14c.98-2.94 3.73-5.23 6.97-5.23z"
      />
    </svg>
  );
}

function GoogleAuthButton({
  loading,
  disabled,
  onClick,
  label = 'Continue with Google',
}: {
  loading: boolean;
  disabled?: boolean;
  onClick: () => void;
  label?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || loading}
      className="w-full py-2.5 px-4 text-sm font-semibold text-[#171B2D] dark:text-white bg-white dark:bg-[#161C2E] hover:bg-[#F7F8FC] dark:hover:bg-white/[0.06] border border-[#171B2D]/[0.14] dark:border-white/[0.14] rounded-xl shadow-xs flex items-center justify-center gap-2.5 transition-all disabled:opacity-60 cursor-pointer"
    >
      {loading ? (
        <>
          <Loader2 className="w-4 h-4 text-[#635BFF] animate-spin" />
          <span>Connecting to Google...</span>
        </>
      ) : (
        <>
          <GoogleLogo className="w-[18px] h-[18px] shrink-0" />
          <span>{label}</span>
        </>
      )}
    </button>
  );
}

const registerSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name must be at least 2 characters'),
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  aiConsent: z.boolean(),
});

type RegisterValues = z.infer<typeof registerSchema>;

export function RegisterPage() {
  const { registerWithEmail, signInWithGoogle } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState('');
  const [googleLoading, setGoogleLoading] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { fullName: '', email: '', password: '', aiConsent: true },
  });

  const aiConsentValue = watch('aiConsent');
  const busy = isSubmitting || googleLoading;

  const handleGoogleSignup = async () => {
    setServerError('');
    setGoogleLoading(true);
    try {
      const signedIn = await signInWithGoogle(aiConsentValue);
      showToast('Welcome to CareerLens', `Signed in as ${signedIn.fullName}`, 'success');
      navigate(signedIn.role === 'admin' ? '/admin' : '/dashboard');
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setGoogleLoading(false);
    }
  };

  const onSubmit = async (values: RegisterValues) => {
    setServerError('');
    try {
      const created = await registerWithEmail(values.fullName, values.email, values.password, values.aiConsent);
      showToast('Account Created', `Welcome, ${created.fullName}!`, 'success');
      navigate('/dashboard');
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Registration failed.');
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F8FC] dark:bg-[#0B0E17] flex flex-col justify-center px-4 py-12 relative overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[440px] bg-[radial-gradient(ellipse_70%_60%_at_50%_-10%,rgba(99,91,255,0.16),rgba(37,99,235,0.06)_60%,transparent_100%)]"
      />
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
        className="relative max-w-md w-full mx-auto saas-card rounded-2xl p-6 sm:p-8"
      >
        <div className="mb-6">
          <Link to="/" className="inline-flex items-center gap-2.5">
            <CareerLensLogo size={28} />
            <span className="font-display text-lg font-bold text-[#171B2D] dark:text-white">CareerLens</span>
          </Link>
          <h1 className="font-display text-2xl font-bold text-[#171B2D] dark:text-white mt-5">
            Create your account
          </h1>
          <p className="text-sm text-[#747B91] dark:text-slate-400 mt-1">
            Start analyzing resumes and mapping personalized career paths.
          </p>
        </div>

        {serverError && (
          <div className="mb-4 p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{serverError}</span>
          </div>
        )}

        <GoogleAuthButton loading={googleLoading} disabled={isSubmitting} onClick={handleGoogleSignup} />

        <div className="my-5 flex items-center gap-3">
          <div className="h-px flex-1 bg-[#171B2D]/[0.08] dark:bg-white/[0.08]" />
          <span className="text-[11px] font-medium text-[#747B91] dark:text-slate-400">or sign up with email</span>
          <div className="h-px flex-1 bg-[#171B2D]/[0.08] dark:bg-white/[0.08]" />
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#171B2D] dark:text-slate-300 mb-1.5">Full Name</label>
            <input
              type="text"
              disabled={busy}
              {...register('fullName')}
              className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#0B0E17] border border-[#171B2D]/15 dark:border-white/15 rounded-xl text-[#171B2D] dark:text-white"
              placeholder="Alex Mercer"
            />
            {errors.fullName && <p className="text-xs text-red-600 mt-1">{errors.fullName.message}</p>}
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#171B2D] dark:text-slate-300 mb-1.5">
              Email Address
            </label>
            <input
              type="email"
              disabled={busy}
              {...register('email')}
              className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#0B0E17] border border-[#171B2D]/15 dark:border-white/15 rounded-xl text-[#171B2D] dark:text-white"
              placeholder="alex@example.com"
            />
            {errors.email && <p className="text-xs text-red-600 mt-1">{errors.email.message}</p>}
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#171B2D] dark:text-slate-300 mb-1.5">Password</label>
            <input
              type="password"
              disabled={busy}
              {...register('password')}
              className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#0B0E17] border border-[#171B2D]/15 dark:border-white/15 rounded-xl text-[#171B2D] dark:text-white"
              placeholder="At least 8 characters"
            />
            {errors.password && <p className="text-xs text-red-600 mt-1">{errors.password.message}</p>}
          </div>

          <label className="flex items-start gap-2.5 pt-1 cursor-pointer">
            <input
              type="checkbox"
              disabled={busy}
              {...register('aiConsent')}
              className="mt-0.5 rounded border-slate-300 accent-[#635BFF]"
            />
            <span className="text-xs text-[#747B91] dark:text-slate-400 leading-relaxed">
              Allow optional AI-assisted resume parsing and rewrite suggestions via Gemini (can be disabled anytime in Settings).
            </span>
          </label>

          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-gradient-to-r from-[#635BFF] to-[#2563EB] hover:opacity-95 disabled:opacity-55 rounded-xl shadow-sm transition-all flex items-center justify-center gap-2"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Creating account...</span>
              </>
            ) : (
              <span>Create Account</span>
            )}
          </button>
        </form>

        <p className="mt-6 text-xs text-center text-[#747B91] dark:text-slate-400">
          Already registered?{' '}
          <Link to="/login" className="font-semibold text-[#635BFF] hover:underline">
            Sign in
          </Link>
        </p>
      </motion.div>
    </div>
  );
}

const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

type LoginValues = z.infer<typeof loginSchema>;

export function LoginPage() {
  const { setSession, signInWithEmail, signInWithGoogle } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState('');
  const [mode, setMode] = useState<'seeker' | 'admin'>('seeker');
  const [googleLoading, setGoogleLoading] = useState(false);
  const [adminStatus, setAdminStatus] = useState<{ hasAdminAccount: boolean; hasEnvPasscode: boolean } | null>(null);
  const [adminEmail, setAdminEmail] = useState('');
  const [adminName, setAdminName] = useState('');
  const [adminPasscode, setAdminPasscode] = useState('');
  const [adminLoading, setAdminLoading] = useState(false);

  useEffect(() => {
    apiRequest<{ hasAdminAccount: boolean; hasEnvPasscode: boolean }>('/api/auth/admin-status')
      .then(setAdminStatus)
      .catch(() => {});
  }, []);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
  });

  const busy = isSubmitting || googleLoading;

  const handleGoogleLogin = async () => {
    setServerError('');
    setGoogleLoading(true);
    try {
      const signedIn = await signInWithGoogle(true);
      showToast('Signed In', `Welcome back, ${signedIn.fullName}!`, 'success');
      navigate(signedIn.role === 'admin' ? '/admin' : '/dashboard');
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Google authentication failed.');
    } finally {
      setGoogleLoading(false);
    }
  };

  const onSubmit = async (values: LoginValues) => {
    setServerError('');
    try {
      const signedIn = await signInWithEmail(values.email, values.password);
      showToast('Signed In', `Welcome back, ${signedIn.fullName}!`, 'success');
      navigate(signedIn.role === 'admin' ? '/admin' : '/dashboard');
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Sign in failed.');
    }
  };

  const handleAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError('');
    setAdminLoading(true);
    try {
      const res = await apiRequest<{
        user: {
          id: number;
          email: string;
          fullName: string;
          role: 'job_seeker' | 'admin';
          aiConsent: boolean;
          avatarUrl?: string;
          authProvider?: string;
        };
        accessToken: string;
      }>('/api/auth/admin-claim', {
        method: 'POST',
        body: {
          email: adminEmail,
          fullName: adminName || undefined,
          passcode: adminPasscode,
        },
      });
      setSession(res.user, res.accessToken);
      showToast('Administrator Verified', `Signed in as ${res.user.fullName}`, 'success');
      navigate('/admin');
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Administrator verification failed.');
    } finally {
      setAdminLoading(false);
    }
  };

  const isFirstRunClaim = adminStatus && !adminStatus.hasAdminAccount && !adminStatus.hasEnvPasscode;

  return (
    <div className="min-h-screen bg-[#F7F8FC] dark:bg-[#0B0E17] flex flex-col justify-center px-4 py-12 relative overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[440px] bg-[radial-gradient(ellipse_70%_60%_at_50%_-10%,rgba(99,91,255,0.16),rgba(37,99,235,0.06)_60%,transparent_100%)]"
      />
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
        className="relative max-w-md w-full mx-auto saas-card rounded-2xl p-6 sm:p-8"
      >
        <div className="mb-6">
          <Link to="/" className="inline-flex items-center gap-2.5">
            <CareerLensLogo size={28} />
            <span className="font-display text-lg font-bold text-[#171B2D] dark:text-white">CareerLens</span>
          </Link>
          <h1 className="font-display text-2xl font-bold text-[#171B2D] dark:text-white mt-5">
            Sign in to your account
          </h1>
          <p className="text-sm text-[#747B91] dark:text-slate-400 mt-1">
            Access your resume analytics, skill gaps, and career recommendations.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-1 p-1 bg-[#F7F8FC] dark:bg-white/5 rounded-xl mb-6 border border-[#171B2D]/[0.06] dark:border-white/[0.06]">
          <button
            type="button"
            onClick={() => {
              setMode('seeker');
              setServerError('');
            }}
            className={`py-2 text-xs font-semibold rounded-lg transition-all ${
              mode === 'seeker'
                ? 'bg-white dark:bg-[#182034] text-[#171B2D] dark:text-white shadow-sm'
                : 'text-[#747B91] dark:text-slate-400'
            }`}
          >
            Job Seeker
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('admin');
              setServerError('');
            }}
            className={`py-2 text-xs font-semibold rounded-lg transition-all ${
              mode === 'admin'
                ? 'bg-white dark:bg-[#182034] text-[#171B2D] dark:text-white shadow-sm'
                : 'text-[#747B91] dark:text-slate-400'
            }`}
          >
            Administrator
          </button>
        </div>

        {serverError && (
          <div className="mb-4 p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{serverError}</span>
          </div>
        )}

        {mode === 'seeker' ? (
          <div>
            <GoogleAuthButton loading={googleLoading} disabled={isSubmitting} onClick={handleGoogleLogin} />

            <div className="my-5 flex items-center gap-3">
              <div className="h-px flex-1 bg-[#171B2D]/[0.08] dark:bg-white/[0.08]" />
              <span className="text-[11px] font-medium text-[#747B91] dark:text-slate-400">or continue with email</span>
              <div className="h-px flex-1 bg-[#171B2D]/[0.08] dark:bg-white/[0.08]" />
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#171B2D] dark:text-slate-300 mb-1.5">
                  Email Address
                </label>
                <input
                  type="email"
                  disabled={busy}
                  {...register('email')}
                  className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#0B0E17] border border-[#171B2D]/15 dark:border-white/15 rounded-xl text-[#171B2D] dark:text-white"
                  placeholder="you@example.com"
                />
                {errors.email && <p className="text-xs text-red-600 mt-1">{errors.email.message}</p>}
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-[#171B2D] dark:text-slate-300">Password</label>
                  <Link to="/forgot-password" className="text-xs font-medium text-[#635BFF] hover:underline">
                    Forgot password?
                  </Link>
                </div>
                <input
                  type="password"
                  disabled={busy}
                  {...register('password')}
                  className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#0B0E17] border border-[#171B2D]/15 dark:border-white/15 rounded-xl text-[#171B2D] dark:text-white"
                  placeholder="••••••••"
                />
                {errors.password && <p className="text-xs text-red-600 mt-1">{errors.password.message}</p>}
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-gradient-to-r from-[#635BFF] to-[#2563EB] hover:opacity-95 disabled:opacity-55 rounded-xl shadow-sm transition-all flex items-center justify-center gap-2"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Signing in...</span>
                  </>
                ) : (
                  <span>Sign In</span>
                )}
              </button>
            </form>
          </div>
        ) : (
          <form onSubmit={handleAdminSubmit} className="space-y-4">
            <div className="p-3.5 rounded-xl bg-[#635BFF]/[0.06] border border-[#635BFF]/15 flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-[#635BFF] shrink-0 mt-0.5" />
              <p className="text-xs text-[#171B2D] dark:text-slate-300 leading-relaxed">
                {isFirstRunClaim
                  ? 'First-run administrator setup: claim the admin console by choosing your administrator email and passcode.'
                  : 'Enter your administrator email and configured admin passcode to access platform governance.'}
              </p>
            </div>

            {isFirstRunClaim && (
              <div>
                <label className="block text-xs font-semibold text-[#171B2D] dark:text-slate-300 mb-1.5">
                  Administrator Name
                </label>
                <input
                  type="text"
                  required
                  value={adminName}
                  onChange={(e) => setAdminName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#0B0E17] border border-[#171B2D]/15 dark:border-white/15 rounded-xl text-[#171B2D] dark:text-white"
                  placeholder="Platform Admin"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-[#171B2D] dark:text-slate-300 mb-1.5">
                Administrator Email
              </label>
              <input
                type="email"
                required
                value={adminEmail}
                onChange={(e) => setAdminEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#0B0E17] border border-[#171B2D]/15 dark:border-white/15 rounded-xl text-[#171B2D] dark:text-white"
                placeholder="admin@company.com"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#171B2D] dark:text-slate-300 mb-1.5">
                {isFirstRunClaim ? 'Choose Admin Passcode (min 6 chars)' : 'Admin Passcode'}
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={adminPasscode}
                onChange={(e) => setAdminPasscode(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#0B0E17] border border-[#171B2D]/15 dark:border-white/15 rounded-xl text-[#171B2D] dark:text-white"
                placeholder="••••••••"
              />
            </div>

            <button
              type="submit"
              disabled={adminLoading}
              className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-gradient-to-r from-[#635BFF] to-[#2563EB] hover:opacity-95 disabled:opacity-55 rounded-xl shadow-sm transition-all flex items-center justify-center gap-2"
            >
              {adminLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Verifying...</span>
                </>
              ) : isFirstRunClaim ? (
                <span>Claim & Open Admin Console</span>
              ) : (
                <span>Sign In as Administrator</span>
              )}
            </button>
          </form>
        )}

        <p className="mt-6 text-xs text-center text-[#747B91] dark:text-slate-400">
          Need a Job Seeker account?{' '}
          <Link to="/register" className="font-semibold text-[#635BFF] hover:underline">
            Create account
          </Link>
        </p>
      </motion.div>
    </div>
  );
}

export function ForgotPasswordPage() {
  const { sendResetPasswordEmail } = useAuth();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const requestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await sendResetPasswordEmail(email);
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send password reset email.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F8FC] dark:bg-[#0B0E17] flex flex-col justify-center px-4 py-12 relative overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[440px] bg-[radial-gradient(ellipse_70%_60%_at_50%_-10%,rgba(99,91,255,0.14),rgba(37,99,235,0.05)_60%,transparent_100%)]"
      />
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
        className="relative max-w-md w-full mx-auto saas-card rounded-2xl p-6 sm:p-8"
      >
        <Link to="/" className="inline-flex items-center gap-2.5">
          <CareerLensLogo size={28} />
          <span className="font-display text-lg font-bold text-[#171B2D] dark:text-white">CareerLens</span>
        </Link>
        <h1 className="font-display text-2xl font-bold text-[#171B2D] dark:text-white mt-5">
          Reset your password
        </h1>
        <p className="text-sm text-[#747B91] dark:text-slate-400 mt-1">
          Enter your email address and we will send you a password reset link via Firebase Authentication.
        </p>

        {error && (
          <div className="mt-4 p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {sent ? (
          <div className="mt-5 p-4 rounded-xl bg-[#16A36A]/[0.08] border border-[#16A36A]/25 space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#16A36A]">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Password reset email sent</span>
            </div>
            <p className="text-xs text-[#171B2D] dark:text-slate-300 leading-relaxed">
              Check <strong>{email}</strong> (including spam/promotions folders) for a password reset link. If you originally signed in with Google, use the <strong>Continue with Google</strong> button on the Sign In page.
            </p>
            <div className="pt-2">
              <Link
                to="/login"
                className="inline-flex items-center justify-center w-full py-2.5 px-4 text-xs font-semibold text-white bg-gradient-to-r from-[#635BFF] to-[#2563EB] rounded-xl"
              >
                Return to Sign In
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={requestReset} className="mt-5 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#171B2D] dark:text-slate-300 mb-1.5">
                Account Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#747B91] absolute left-3.5 top-3" />
                <input
                  type="email"
                  required
                  disabled={submitting}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-white dark:bg-[#0B0E17] border border-[#171B2D]/15 dark:border-white/15 rounded-xl text-[#171B2D] dark:text-white"
                  placeholder="you@example.com"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-gradient-to-r from-[#635BFF] to-[#2563EB] hover:opacity-95 disabled:opacity-55 rounded-xl shadow-sm flex items-center justify-center gap-2"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Sending reset link...</span>
                </>
              ) : (
                <span>Send Reset Link</span>
              )}
            </button>
          </form>
        )}

        <p className="mt-6 text-xs text-center text-[#747B91]">
          <Link to="/login" className="font-semibold text-[#635BFF] hover:underline">
            Back to Sign In
          </Link>
        </p>
      </motion.div>
    </div>
  );
}
