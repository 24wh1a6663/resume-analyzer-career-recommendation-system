import React, { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';
import { CareerLensLogo } from '../components/AnimatedPrimitives';

const registerSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name must be at least 2 characters'),
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  aiConsent: z.boolean(),
});

type RegisterValues = z.infer<typeof registerSchema>;

export function RegisterPage() {
  const { setSession } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { fullName: '', email: '', password: '', aiConsent: true },
  });

  const onSubmit = async (values: RegisterValues) => {
    setServerError('');
    try {
      const res = await apiRequest<{
        user: { id: number; email: string; fullName: string; role: 'job_seeker' | 'admin'; aiConsent: boolean };
        accessToken: string;
      }>('/api/auth/register', { method: 'POST', body: values });
      setSession(res.user, res.accessToken);
      navigate('/dashboard');
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Registration failed.');
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F8FC] dark:bg-[#0B0E17] flex flex-col justify-center px-4 py-12 relative overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[420px] bg-[radial-gradient(ellipse_70%_60%_at_50%_-10%,rgba(99,91,255,0.14),rgba(37,99,235,0.05)_60%,transparent_100%)]"
      />
      <div className="relative max-w-md w-full mx-auto saas-card rounded-2xl p-8">
        <div className="mb-6">
          <Link to="/" className="inline-flex items-center gap-2.5">
            <CareerLensLogo size={28} />
            <span className="font-display text-lg font-bold text-[#171B2D] dark:text-white">CareerLens</span>
          </Link>
          <h1 className="font-display text-2xl font-bold text-[#171B2D] dark:text-white mt-5">Create your account</h1>
          <p className="text-sm text-[#747B91] dark:text-slate-400 mt-1">
            Start analyzing resumes and mapping personalized career paths.
          </p>
        </div>

        {serverError && (
          <div className="mb-4 p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#171B2D] dark:text-slate-300 mb-1.5">Full Name</label>
            <input
              type="text"
              {...register('fullName')}
              className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#0B0E17] border border-[#171B2D]/15 dark:border-white/15 rounded-xl"
              placeholder="Alex Mercer"
            />
            {errors.fullName && <p className="text-xs text-red-600 mt-1">{errors.fullName.message}</p>}
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#171B2D] dark:text-slate-300 mb-1.5">Email Address</label>
            <input
              type="email"
              {...register('email')}
              className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#0B0E17] border border-[#171B2D]/15 dark:border-white/15 rounded-xl"
              placeholder="alex@example.com"
            />
            {errors.email && <p className="text-xs text-red-600 mt-1">{errors.email.message}</p>}
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#171B2D] dark:text-slate-300 mb-1.5">Password</label>
            <input
              type="password"
              {...register('password')}
              className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#0B0E17] border border-[#171B2D]/15 dark:border-white/15 rounded-xl"
              placeholder="At least 8 characters"
            />
            {errors.password && <p className="text-xs text-red-600 mt-1">{errors.password.message}</p>}
          </div>

          <label className="flex items-start gap-2.5 pt-1 cursor-pointer">
            <input type="checkbox" {...register('aiConsent')} className="mt-0.5 rounded border-slate-300 text-[#635BFF]" />
            <span className="text-xs text-[#747B91] dark:text-slate-400 leading-relaxed">
              Allow optional AI-assisted resume parsing and rewrite suggestions via Gemini (can be disabled anytime in Settings).
            </span>
          </label>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-gradient-to-r from-[#635BFF] to-[#2563EB] hover:opacity-95 disabled:opacity-50 rounded-xl shadow-sm transition-all"
          >
            {isSubmitting ? 'Creating account...' : 'Create Account'}
          </button>
        </form>

        <p className="mt-6 text-xs text-center text-[#747B91] dark:text-slate-400">
          Already registered?{' '}
          <Link to="/login" className="font-semibold text-[#635BFF] hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}

const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

type LoginValues = z.infer<typeof loginSchema>;

export function LoginPage() {
  const { setSession } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState('');
  const [mode, setMode] = useState<'seeker' | 'admin'>('seeker');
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

  const onSubmit = async (values: LoginValues) => {
    setServerError('');
    try {
      const res = await apiRequest<{
        user: { id: number; email: string; fullName: string; role: 'job_seeker' | 'admin'; aiConsent: boolean };
        accessToken: string;
      }>('/api/auth/login', { method: 'POST', body: values });
      setSession(res.user, res.accessToken);
      navigate(res.user.role === 'admin' ? '/admin' : '/dashboard');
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
        user: { id: number; email: string; fullName: string; role: 'job_seeker' | 'admin'; aiConsent: boolean };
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
        className="pointer-events-none absolute inset-x-0 top-0 h-[420px] bg-[radial-gradient(ellipse_70%_60%_at_50%_-10%,rgba(99,91,255,0.14),rgba(37,99,235,0.05)_60%,transparent_100%)]"
      />
      <div className="relative max-w-md w-full mx-auto saas-card rounded-2xl p-8">
        <div className="mb-6">
          <Link to="/" className="inline-flex items-center gap-2.5">
            <CareerLensLogo size={28} />
            <span className="font-display text-lg font-bold text-[#171B2D] dark:text-white">CareerLens</span>
          </Link>
          <h1 className="font-display text-2xl font-bold text-[#171B2D] dark:text-white mt-5">Sign in to your account</h1>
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
          <div className="mb-4 p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
            {serverError}
          </div>
        )}

        {mode === 'seeker' ? (
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#171B2D] dark:text-slate-300 mb-1.5">Email Address</label>
              <input
                type="email"
                {...register('email')}
                className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#0B0E17] border border-[#171B2D]/15 dark:border-white/15 rounded-xl"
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
                {...register('password')}
                className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#0B0E17] border border-[#171B2D]/15 dark:border-white/15 rounded-xl"
                placeholder="••••••••"
              />
              {errors.password && <p className="text-xs text-red-600 mt-1">{errors.password.message}</p>}
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-gradient-to-r from-[#635BFF] to-[#2563EB] hover:opacity-95 disabled:opacity-50 rounded-xl shadow-sm transition-all"
            >
              {isSubmitting ? 'Signing in...' : 'Sign In'}
            </button>
          </form>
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
                <label className="block text-xs font-semibold text-[#171B2D] dark:text-slate-300 mb-1.5">Administrator Name</label>
                <input
                  type="text"
                  required
                  value={adminName}
                  onChange={(e) => setAdminName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#0B0E17] border border-[#171B2D]/15 dark:border-white/15 rounded-xl"
                  placeholder="Platform Admin"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-[#171B2D] dark:text-slate-300 mb-1.5">Administrator Email</label>
              <input
                type="email"
                required
                value={adminEmail}
                onChange={(e) => setAdminEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#0B0E17] border border-[#171B2D]/15 dark:border-white/15 rounded-xl"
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
                className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#0B0E17] border border-[#171B2D]/15 dark:border-white/15 rounded-xl"
                placeholder="••••••••"
              />
            </div>

            <button
              type="submit"
              disabled={adminLoading}
              className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-gradient-to-r from-[#635BFF] to-[#2563EB] hover:opacity-95 disabled:opacity-50 rounded-xl shadow-sm transition-all"
            >
              {adminLoading
                ? 'Verifying...'
                : isFirstRunClaim
                ? 'Claim & Open Admin Console'
                : 'Sign In as Administrator'}
            </button>
          </form>
        )}

        <p className="mt-6 text-xs text-center text-[#747B91] dark:text-slate-400">
          Need a Job Seeker account?{' '}
          <Link to="/register" className="font-semibold text-[#635BFF] hover:underline">
            Create account
          </Link>
        </p>
      </div>
    </div>
  );
}

export function ForgotPasswordPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [token, setToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [step, setStep] = useState<'request' | 'reset'>('request');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const requestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await apiRequest<{ message: string; previewResetToken?: string }>('/api/auth/forgot-password', {
        method: 'POST',
        body: { email },
      });
      setMessage(res.message);
      if (res.previewResetToken) {
        setToken(res.previewResetToken);
      }
      setStep('reset');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to initiate password reset.');
    } finally {
      setSubmitting(false);
    }
  };

  const confirmReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await apiRequest<{ message: string }>('/api/auth/reset-password', {
        method: 'POST',
        body: { token, newPassword },
      });
      setMessage(res.message);
      setTimeout(() => navigate('/login'), 1200);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reset password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F8FC] dark:bg-[#0B0E17] flex flex-col justify-center px-4 py-12">
      <div className="max-w-md w-full mx-auto saas-card rounded-2xl p-8">
        <Link to="/" className="inline-flex items-center gap-2.5">
          <CareerLensLogo size={28} />
          <span className="font-display text-lg font-bold text-[#171B2D] dark:text-white">CareerLens</span>
        </Link>
        <h1 className="font-display text-2xl font-bold text-[#171B2D] dark:text-white mt-5">
          {step === 'request' ? 'Reset your password' : 'Set a new password'}
        </h1>

        {error && (
          <div className="mt-4 p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
            {error}
          </div>
        )}
        {message && (
          <div className="mt-4 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 text-xs text-[#16A36A] dark:text-emerald-300">
            {message}
          </div>
        )}

        {step === 'request' ? (
          <form onSubmit={requestReset} className="mt-5 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#171B2D] dark:text-slate-300 mb-1.5">Account Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#0B0E17] border border-[#171B2D]/15 dark:border-white/15 rounded-xl"
                placeholder="you@example.com"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-gradient-to-r from-[#635BFF] to-[#2563EB] rounded-xl"
            >
              {submitting ? 'Generating token...' : 'Send Reset Token'}
            </button>
          </form>
        ) : (
          <form onSubmit={confirmReset} className="mt-5 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#171B2D] dark:text-slate-300 mb-1.5">Reset Token</label>
              <input
                type="text"
                required
                value={token}
                onChange={(e) => setToken(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm font-mono bg-white dark:bg-[#0B0E17] border border-[#171B2D]/15 dark:border-white/15 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#171B2D] dark:text-slate-300 mb-1.5">New Password (min 8 chars)</label>
              <input
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#0B0E17] border border-[#171B2D]/15 dark:border-white/15 rounded-xl"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-gradient-to-r from-[#635BFF] to-[#2563EB] rounded-xl"
            >
              {submitting ? 'Updating password...' : 'Confirm Password Reset'}
            </button>
          </form>
        )}

        <p className="mt-6 text-xs text-center text-[#747B91]">
          <Link to="/login" className="font-semibold text-[#635BFF] hover:underline">
            Back to Sign In
          </Link>
        </p>
      </div>
    </div>
  );
}
