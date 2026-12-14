import React, { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { motion } from 'motion/react';
import { AlertCircle, Check, CheckCircle2, Eye, EyeOff, Loader2, Lock, Mail, ShieldCheck, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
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

const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Full name must be at least 2 characters').max(100, 'Full name is too long'),
    email: z.string().trim().email('Enter a valid email address'),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .regex(/[A-Z]/, 'Include at least one uppercase letter')
      .regex(/[a-z]/, 'Include at least one lowercase letter')
      .regex(/[0-9!@#$%^&*(),.?":{}|<>_\-]/, 'Include at least one number or special character'),
    confirmPassword: z.string().min(1, 'Please confirm your password'),
    acceptedTerms: z.boolean().refine((val) => val === true, {
      message: 'You must accept the Terms and Conditions and Privacy Policy to continue',
    }),
    aiConsent: z.boolean(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

type RegisterValues = z.infer<typeof registerSchema>;

function evaluatePasswordStrength(password: string) {
  const checks = [
    { label: 'At least 8 characters', met: password.length >= 8 },
    { label: 'Uppercase letter (A–Z)', met: /[A-Z]/.test(password) },
    { label: 'Lowercase letter (a–z)', met: /[a-z]/.test(password) },
    { label: 'Number or special character', met: /[0-9!@#$%^&*(),.?":{}|<>_\-]/.test(password) },
  ];
  const score = checks.filter((c) => c.met).length;
  const label = score <= 1 ? 'Weak' : score === 2 ? 'Fair' : score === 3 ? 'Good' : 'Strong';
  const color =
    score <= 1 ? 'bg-red-500' : score === 2 ? 'bg-[#F59E0B]' : score === 3 ? 'bg-[#2563EB]' : 'bg-[#16A36A]';
  return { checks, score, label, color };
}

export function RegisterPage() {
  const { registerWithEmail, signInWithGoogle } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [googleLoading, setGoogleLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [policyModal, setPolicyModal] = useState<'terms' | 'privacy' | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      fullName: '',
      email: '',
      password: '',
      confirmPassword: '',
      acceptedTerms: false,
      aiConsent: false,
    },
  });

  const aiConsentValue = watch('aiConsent');
  const passwordValue = watch('password') || '';
  const strength = useMemo(() => evaluatePasswordStrength(passwordValue), [passwordValue]);
  const busy = isSubmitting || googleLoading;

  const handleGoogleSignup = async () => {
    setServerError('');
    setSuccessMessage('');
    setGoogleLoading(true);
    try {
      const signedIn = await signInWithGoogle(aiConsentValue);
      setSuccessMessage(`Welcome, ${signedIn.fullName}! Redirecting to your dashboard...`);
      showToast('Welcome to CareerLens', `Signed in as ${signedIn.fullName}`, 'success');
      navigate(signedIn.role === 'admin' ? '/admin/dashboard' : '/dashboard');
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setGoogleLoading(false);
    }
  };

  const onSubmit = async (values: RegisterValues) => {
    setServerError('');
    setSuccessMessage('');
    try {
      const { user: created, verificationEmailSent } = await registerWithEmail(
        values.fullName,
        values.email,
        values.password,
        values.aiConsent
      );
      const toastMsg = verificationEmailSent
        ? `Welcome, ${created.fullName}! Verification email sent to ${created.email}.`
        : `Welcome, ${created.fullName}! Your account is ready.`;
      setSuccessMessage(toastMsg);
      showToast('Account Created', toastMsg, 'success');
      navigate(created.role === 'admin' ? '/admin/dashboard' : '/dashboard');
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Registration failed.');
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F8FC] dark:bg-[#0B0E17] flex flex-col justify-center px-4 py-10 sm:py-12 relative overflow-hidden">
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

        {successMessage && (
          <div className="mb-4 p-3 rounded-xl bg-[#16A36A]/[0.08] border border-[#16A36A]/25 text-xs text-[#16A36A] flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{successMessage}</span>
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
              autoComplete="name"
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
              autoComplete="email"
              disabled={busy}
              {...register('email')}
              className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#0B0E17] border border-[#171B2D]/15 dark:border-white/15 rounded-xl text-[#171B2D] dark:text-white"
              placeholder="alex@example.com"
            />
            {errors.email && <p className="text-xs text-red-600 mt-1">{errors.email.message}</p>}
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#171B2D] dark:text-slate-300 mb-1.5">Password</label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                disabled={busy}
                {...register('password')}
                className="w-full pl-3.5 pr-10 py-2.5 text-sm bg-white dark:bg-[#0B0E17] border border-[#171B2D]/15 dark:border-white/15 rounded-xl text-[#171B2D] dark:text-white"
                placeholder="At least 8 characters"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#747B91] hover:text-[#171B2D] dark:hover:text-white p-1"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {errors.password && <p className="text-xs text-red-600 mt-1">{errors.password.message}</p>}

            {passwordValue.length > 0 && (
              <div className="mt-2.5 space-y-2 p-3 rounded-xl bg-[#F7F8FC] dark:bg-white/[0.03] border border-[#171B2D]/[0.06] dark:border-white/[0.06]">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-[#747B91] dark:text-slate-400">Password strength</span>
                  <span className="font-semibold text-[#171B2D] dark:text-white">{strength.label}</span>
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {[0, 1, 2, 3].map((idx) => (
                    <div
                      key={idx}
                      className={`h-1.5 rounded-full transition-colors ${
                        idx < strength.score ? strength.color : 'bg-[#171B2D]/10 dark:bg-white/10'
                      }`}
                    />
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-x-2 gap-y-1 pt-0.5">
                  {strength.checks.map((item) => (
                    <div
                      key={item.label}
                      className={`flex items-center gap-1.5 text-[11px] ${
                        item.met ? 'text-[#16A36A]' : 'text-[#747B91] dark:text-slate-400'
                      }`}
                    >
                      <Check className={`w-3 h-3 shrink-0 ${item.met ? 'opacity-100' : 'opacity-30'}`} />
                      <span className="truncate">{item.label}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#171B2D] dark:text-slate-300 mb-1.5">
              Confirm Password
            </label>
            <div className="relative">
              <input
                type={showConfirmPassword ? 'text' : 'password'}
                autoComplete="new-password"
                disabled={busy}
                {...register('confirmPassword')}
                className="w-full pl-3.5 pr-10 py-2.5 text-sm bg-white dark:bg-[#0B0E17] border border-[#171B2D]/15 dark:border-white/15 rounded-xl text-[#171B2D] dark:text-white"
                placeholder="Re-enter your password"
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword((prev) => !prev)}
                aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#747B91] hover:text-[#171B2D] dark:hover:text-white p-1"
              >
                {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {errors.confirmPassword && (
              <p className="text-xs text-red-600 mt-1">{errors.confirmPassword.message}</p>
            )}
          </div>

          <div className="space-y-2.5 pt-1">
            <div>
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={busy}
                  {...register('acceptedTerms')}
                  className="mt-0.5 rounded border-slate-300 accent-[#635BFF]"
                />
                <span className="text-xs text-[#171B2D] dark:text-slate-300 leading-relaxed">
                  I agree to the{' '}
                  <button
                    type="button"
                    onClick={() => setPolicyModal('terms')}
                    className="font-semibold text-[#635BFF] hover:underline"
                  >
                    Terms and Conditions
                  </button>{' '}
                  and{' '}
                  <button
                    type="button"
                    onClick={() => setPolicyModal('privacy')}
                    className="font-semibold text-[#635BFF] hover:underline"
                  >
                    Privacy Policy
                  </button>
                  .
                </span>
              </label>
              {errors.acceptedTerms && <p className="text-xs text-red-600 mt-1">{errors.acceptedTerms.message}</p>}
            </div>

            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                disabled={busy}
                {...register('aiConsent')}
                className="mt-0.5 rounded border-slate-300 accent-[#635BFF]"
              />
              <span className="text-xs text-[#747B91] dark:text-slate-400 leading-relaxed">
                Optional: Allow AI-assisted resume parsing and Gemini rewrite suggestions (unchecked by default; can be changed anytime in Account Settings).
              </span>
            </label>
          </div>

          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-gradient-to-r from-[#635BFF] to-[#2563EB] hover:opacity-95 disabled:opacity-55 rounded-xl shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer"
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

      {policyModal && (
        <div
          className="fixed inset-0 z-50 bg-[#171B2D]/45 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="saas-card max-w-lg w-full rounded-2xl p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between gap-4 border-b border-[#171B2D]/[0.08] dark:border-white/[0.08] pb-3">
              <h2 className="font-display text-base font-bold text-[#171B2D] dark:text-white">
                {policyModal === 'terms' ? 'CareerLens Terms and Conditions' : 'CareerLens Privacy Policy'}
              </h2>
              <button
                type="button"
                onClick={() => setPolicyModal(null)}
                aria-label="Close modal"
                className="p-1.5 rounded-lg text-[#747B91] hover:text-[#171B2D] dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="text-xs text-[#747B91] dark:text-slate-300 space-y-2.5 leading-relaxed max-h-72 overflow-y-auto pr-1">
              {policyModal === 'terms' ? (
                <>
                  <p>
                    CareerLens provides resume quality scoring, ATS compatibility estimates, skill-gap diagnostics, and personalized career recommendations for informational career planning.
                  </p>
                  <p>
                    You retain ownership of every resume and document you upload. You agree to upload only accurate career materials that belong to you and to keep your login credentials secure.
                  </p>
                </>
              ) : (
                <>
                  <p>
                    CareerLens isolates your uploaded resumes, extracted text, and career analytics strictly to your authenticated user account. Resume contents are excluded from administrative views.
                  </p>
                  <p>
                    External AI processing via Gemini is strictly optional and disabled unless you explicitly enable consent during registration or in Account Settings. You may export or permanently delete your account data anytime in Settings.
                  </p>
                </>
              )}
            </div>
            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setPolicyModal(null)}
                className="px-4 py-2 text-xs font-semibold text-white bg-gradient-to-r from-[#635BFF] to-[#2563EB] rounded-xl"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

type LoginValues = z.infer<typeof loginSchema>;

export function LoginPage() {
  const { signInWithEmail, signInWithGoogle } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState('');
  const [googleLoading, setGoogleLoading] = useState(false);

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
      navigate(signedIn.role === 'admin' ? '/admin/dashboard' : '/dashboard');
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
      navigate(signedIn.role === 'admin' ? '/admin/dashboard' : '/dashboard');
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Sign in failed.');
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
            Welcome back
          </h1>
          <p className="text-sm text-[#747B91] dark:text-slate-400 mt-1">
            Sign in to analyze your resume, explore skill gaps, and map career matches.
          </p>
        </div>

        {serverError && (
          <div className="mb-4 p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{serverError}</span>
          </div>
        )}

        <div>
          <GoogleAuthButton loading={googleLoading} disabled={isSubmitting} onClick={handleGoogleLogin} />

          <div className="my-5 flex items-center gap-3">
            <div className="h-px flex-1 bg-[#171B2D]/[0.08] dark:bg-white/[0.08]" />
            <span className="text-[11px] font-medium text-[#747B91] dark:text-slate-400">or sign in with email</span>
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
              className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-gradient-to-r from-[#635BFF] to-[#2563EB] hover:opacity-95 disabled:opacity-55 rounded-xl shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer"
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

        <p className="mt-6 text-xs text-center text-[#747B91] dark:text-slate-400">
          Don&apos;t have an account?{' '}
          <Link to="/register" className="font-semibold text-[#635BFF] hover:underline">
            Create account
          </Link>
        </p>
      </motion.div>
    </div>
  );
}

export function AdminLoginPage() {
  const { signInAsAdmin } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState('');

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
      const admin = await signInAsAdmin(values.email, values.password);
      showToast('Administrator Verified', `Welcome back, ${admin.fullName}`, 'success');
      navigate('/admin/dashboard');
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Administrator authentication failed.');
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F8FC] dark:bg-[#0B0E17] flex flex-col justify-center px-4 py-12 relative overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[440px] bg-[radial-gradient(ellipse_70%_60%_at_50%_-10%,rgba(23,27,45,0.14),rgba(99,91,255,0.08)_60%,transparent_100%)]"
      />
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
        className="relative max-w-md w-full mx-auto saas-card rounded-2xl p-6 sm:p-8 border border-[#171B2D]/[0.10] dark:border-white/[0.10]"
      >
        <div className="mb-6">
          <div className="flex items-center justify-between gap-3">
            <Link to="/" className="inline-flex items-center gap-2.5">
              <CareerLensLogo size={28} />
              <span className="font-display text-lg font-bold text-[#171B2D] dark:text-white">CareerLens</span>
            </Link>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#171B2D]/[0.06] dark:bg-white/[0.08] text-[11px] font-semibold text-[#171B2D] dark:text-slate-200">
              <ShieldCheck className="w-3.5 h-3.5 text-[#635BFF]" />
              <span>Admin Portal</span>
            </span>
          </div>

          <h1 className="font-display text-2xl font-bold text-[#171B2D] dark:text-white mt-5">
            Administrator Sign In
          </h1>
          <p className="text-sm text-[#747B91] dark:text-slate-400 mt-1">
            Restricted governance console. Access is verified server-side for authorized administrators only.
          </p>
        </div>

        {serverError && (
          <div className="mb-4 p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{serverError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#171B2D] dark:text-slate-300 mb-1.5">
              Administrator Email
            </label>
            <input
              type="email"
              disabled={isSubmitting}
              {...register('email')}
              className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#0B0E17] border border-[#171B2D]/15 dark:border-white/15 rounded-xl text-[#171B2D] dark:text-white"
              placeholder="admin@careerlens.ai"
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
              disabled={isSubmitting}
              {...register('password')}
              className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#0B0E17] border border-[#171B2D]/15 dark:border-white/15 rounded-xl text-[#171B2D] dark:text-white"
              placeholder="••••••••"
            />
            {errors.password && <p className="text-xs text-red-600 mt-1">{errors.password.message}</p>}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#171B2D] hover:bg-[#232945] dark:bg-gradient-to-r dark:from-[#635BFF] dark:to-[#2563EB] disabled:opacity-55 rounded-xl shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Verifying credentials...</span>
              </>
            ) : (
              <>
                <Lock className="w-4 h-4" />
                <span>Sign In to Admin Console</span>
              </>
            )}
          </button>
        </form>

        <div className="mt-6 pt-4 border-t border-[#171B2D]/[0.07] dark:border-white/[0.07] flex items-center justify-between text-xs text-[#747B91] dark:text-slate-400">
          <span>Job Seeker?</span>
          <Link to="/login" className="font-semibold text-[#635BFF] hover:underline">
            Return to Job Seeker Sign In
          </Link>
        </div>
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
