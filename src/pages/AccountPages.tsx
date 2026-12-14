import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, Loader2, Mail, ShieldAlert, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { auth } from '../lib/firebase';
import { apiRequest } from '../services/api';
import { PageTransition } from '../components/AnimatedPrimitives';
import { useToast } from '../components/ToastProvider';

const DEFAULT_AVATAR = '/src/assets/images/avatar_default_candidate_1796634378876.jpg';

export function ProfilePage() {
  const { user, accessToken, refreshSession, setSession } = useAuth();
  const { showToast } = useToast();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [avatarUrl, setAvatarUrl] = useState(DEFAULT_AVATAR);
  const [authProvider, setAuthProvider] = useState('password');
  const [headline, setHeadline] = useState('');
  const [location, setLocation] = useState('');
  const [experienceLevel, setExperienceLevel] = useState<'entry' | 'mid' | 'senior' | 'lead'>('mid');
  const [targetRoles, setTargetRoles] = useState('');
  const [interests, setInterests] = useState('');
  const [bio, setBio] = useState('');
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!accessToken) return;
    apiRequest<{
      email: string;
      fullName: string;
      avatarUrl?: string;
      authProvider?: string;
      headline: string;
      location: string;
      experienceLevel: 'entry' | 'mid' | 'senior' | 'lead';
      targetRoles: string[];
      interests: string[];
      bio: string;
    }>('/api/user/profile', { token: accessToken, onTokenRefresh: refreshSession })
      .then((p) => {
        setFullName(p.fullName);
        setEmail(p.email || user?.email || '');
        setAvatarUrl(p.avatarUrl || user?.avatarUrl || DEFAULT_AVATAR);
        setAuthProvider(p.authProvider || user?.authProvider || 'password');
        setHeadline(p.headline);
        setLocation(p.location);
        setExperienceLevel(p.experienceLevel);
        setTargetRoles(p.targetRoles.join(', '));
        setInterests(p.interests.join(', '));
        setBio(p.bio);
      })
      .finally(() => setLoading(false));
  }, [accessToken, refreshSession, user?.authProvider, user?.avatarUrl, user?.email]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessToken) return;
    setSaved(false);
    try {
      await apiRequest('/api/user/profile', {
        method: 'PATCH',
        body: {
          fullName,
          headline,
          location,
          experienceLevel,
          targetRoles: targetRoles.split(',').map((s) => s.trim()).filter(Boolean),
          interests: interests.split(',').map((s) => s.trim()).filter(Boolean),
          bio,
        },
        token: accessToken,
        onTokenRefresh: refreshSession,
      });
      if (user) {
        setSession({ ...user, fullName: fullName.trim() || user.fullName }, accessToken);
      }
      setSaved(true);
      showToast('Profile Saved', 'Your professional profile has been updated.', 'success');
    } catch (err) {
      showToast('Save Failed', err instanceof Error ? err.message : 'Unable to update profile.', 'error');
    }
  };

  if (loading) {
    return (
      <div className="h-80 bg-white dark:bg-[#121726] border border-[#171B2D]/[0.06] rounded-2xl animate-pulse" />
    );
  }

  const inputClass =
    'w-full px-3.5 py-2.5 text-sm bg-[#F7F8FC] dark:bg-[#0B0E17] border border-[#171B2D]/[0.12] dark:border-white/[0.12] rounded-xl text-[#171B2D] dark:text-white focus:bg-white dark:focus:bg-[#121726]';

  return (
    <PageTransition className="max-w-3xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#171B2D] dark:text-white">User Profile</h1>
        <p className="text-sm text-[#747B91] dark:text-slate-400 mt-1">
          Manage your professional identity, experience tier, and career preferences.
        </p>
      </div>

      {saved && (
        <div className="p-3.5 rounded-xl bg-[#16A36A]/[0.08] border border-[#16A36A]/25 text-xs text-[#16A36A] flex items-center gap-2 font-medium">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>Profile updated successfully.</span>
        </div>
      )}

      <form onSubmit={handleSave} className="saas-card rounded-2xl p-6 space-y-5">
        <div className="flex items-center gap-4 pb-5 border-b border-[#171B2D]/[0.08] dark:border-white/[0.08]">
          <img
            src={avatarUrl || DEFAULT_AVATAR}
            alt={fullName}
            referrerPolicy="no-referrer"
            onError={(e) => {
              e.currentTarget.src = DEFAULT_AVATAR;
            }}
            className="w-16 h-16 rounded-2xl object-cover border border-[#635BFF]/20 shadow-sm shrink-0"
          />
          <div className="min-w-0">
            <p className="text-sm font-bold text-[#171B2D] dark:text-white truncate">{fullName}</p>
            <p className="text-xs text-[#747B91] dark:text-slate-400 truncate">{email}</p>
            <p className="text-[11px] font-medium text-[#635BFF] mt-1">
              {authProvider === 'google.com' ? 'Signed in with Google' : 'Email & Password Account'}
              {headline ? ` · ${headline}` : ''}
            </p>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#171B2D] dark:text-slate-300 mb-1.5">Full Name</label>
            <input type="text" required value={fullName} onChange={(e) => setFullName(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#171B2D] dark:text-slate-300 mb-1.5">
              Professional Headline
            </label>
            <input
              type="text"
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              placeholder="e.g., Full Stack Software Engineer"
              className={inputClass}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#171B2D] dark:text-slate-300 mb-1.5">Location</label>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="e.g., Seattle, WA"
              className={inputClass}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#171B2D] dark:text-slate-300 mb-1.5">
              Experience Level
            </label>
            <select
              value={experienceLevel}
              onChange={(e) => setExperienceLevel(e.target.value as 'entry' | 'mid' | 'senior' | 'lead')}
              className={inputClass}
            >
              <option value="entry">Entry / Junior (0–2 yrs)</option>
              <option value="mid">Mid-Level (2–5 yrs)</option>
              <option value="senior">Senior (5+ yrs)</option>
              <option value="lead">Staff / Lead</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#171B2D] dark:text-slate-300 mb-1.5">
            Target Roles (comma-separated)
          </label>
          <input type="text" value={targetRoles} onChange={(e) => setTargetRoles(e.target.value)} className={inputClass} />
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#171B2D] dark:text-slate-300 mb-1.5">
            Technical Interests (comma-separated)
          </label>
          <input type="text" value={interests} onChange={(e) => setInterests(e.target.value)} className={inputClass} />
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#171B2D] dark:text-slate-300 mb-1.5">Bio</label>
          <textarea rows={3} value={bio} onChange={(e) => setBio(e.target.value)} className={inputClass} />
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            className="px-5 py-2.5 text-xs font-semibold text-white bg-gradient-to-r from-[#635BFF] to-[#2563EB] hover:opacity-95 rounded-xl shadow-sm transition-all"
          >
            Save Profile
          </button>
        </div>
      </form>
    </PageTransition>
  );
}

export function SettingsPage() {
  const {
    user,
    accessToken,
    refreshSession,
    setSession,
    logout,
    sendResetPasswordEmail,
    authProcessing,
    darkMode,
    toggleDarkMode,
  } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [aiConsent, setAiConsent] = useState(user?.aiConsent ?? false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (typeof user?.aiConsent === 'boolean') {
      setAiConsent(user.aiConsent);
    }
  }, [user?.aiConsent]);

  const isGoogleManaged = user?.authProvider === 'google.com';
  const isFirebasePasswordManaged = !isGoogleManaged && Boolean(auth.currentUser);

  const savePrivacy = async (nextConsent: boolean) => {
    if (!accessToken || !user) return;
    setErrorMsg('');
    setStatusMsg('');
    await apiRequest('/api/user/settings', {
      method: 'PATCH',
      body: { aiConsent: nextConsent },
      token: accessToken,
      onTokenRefresh: refreshSession,
    });
    setAiConsent(nextConsent);
    setSession({ ...user, aiConsent: nextConsent }, accessToken);
    setStatusMsg('AI processing consent preference saved.');
    showToast('Consent Updated', nextConsent ? 'External AI analysis enabled.' : 'Local NLP-only mode enabled.', 'success');
  };

  const handleSendFirebaseReset = async () => {
    if (!user?.email) return;
    setErrorMsg('');
    setStatusMsg('');
    try {
      await sendResetPasswordEmail(user.email);
      setStatusMsg(`Password reset email sent to ${user.email}.`);
      showToast('Reset Email Sent', `Check ${user.email} for password reset instructions.`, 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to send password reset email.';
      setErrorMsg(msg);
      showToast('Request Failed', msg, 'error');
    }
  };

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessToken) return;
    setErrorMsg('');
    setStatusMsg('');
    try {
      await apiRequest('/api/user/settings', {
        method: 'PATCH',
        body: { currentPassword, newPassword },
        token: accessToken,
        onTokenRefresh: refreshSession,
      });
      setCurrentPassword('');
      setNewPassword('');
      setStatusMsg('Password updated successfully.');
      showToast('Password Updated', 'Your credentials have been updated.', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to update password.';
      setErrorMsg(msg);
      showToast('Update Failed', msg, 'error');
    }
  };

  const deleteAccount = async () => {
    if (!accessToken) return;
    await apiRequest('/api/user/account', {
      method: 'DELETE',
      token: accessToken,
      onTokenRefresh: refreshSession,
    });
    await logout();
    navigate('/');
  };

  const inputClass =
    'w-full px-3.5 py-2.5 text-sm bg-[#F7F8FC] dark:bg-[#0B0E17] border border-[#171B2D]/[0.12] dark:border-white/[0.12] rounded-xl text-[#171B2D] dark:text-white';

  return (
    <PageTransition className="max-w-3xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#171B2D] dark:text-white">
          Account & Privacy Settings
        </h1>
        <p className="text-sm text-[#747B91] dark:text-slate-400 mt-1">
          Control external AI processing consent, appearance, credentials, and account data retention.
        </p>
      </div>

      {statusMsg && (
        <div className="p-3.5 rounded-xl bg-[#16A36A]/[0.08] border border-[#16A36A]/25 text-xs text-[#16A36A] font-medium">
          {statusMsg}
        </div>
      )}
      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
          {errorMsg}
        </div>
      )}

      {/* Privacy & Appearance */}
      <div className="saas-card rounded-2xl p-6 space-y-5">
        <h2 className="font-display text-base font-bold text-[#171B2D] dark:text-white">Privacy & Theme</h2>

        <label className="flex items-start justify-between gap-4 cursor-pointer pb-4 border-b border-[#171B2D]/[0.08] dark:border-white/[0.08]">
          <div>
            <p className="text-sm font-semibold text-[#171B2D] dark:text-white">
              External AI Semantic Analysis (Gemini)
            </p>
            <p className="text-xs text-[#747B91] dark:text-slate-400 mt-0.5 leading-relaxed">
              When enabled, extracted resume text may be sent to Gemini for structured parsing, OCR, and phrasing rewrites. When disabled, only on-server deterministic NLP runs.
            </p>
          </div>
          <input
            type="checkbox"
            checked={aiConsent}
            onChange={(e) => savePrivacy(e.target.checked)}
            className="mt-1 rounded border-slate-300 accent-[#635BFF]"
          />
        </label>

        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-semibold text-[#171B2D] dark:text-white">Interface Theme</p>
            <p className="text-xs text-[#747B91] dark:text-slate-400">
              Toggle between light SaaS workspace and dark slate modes.
            </p>
          </div>
          <button
            type="button"
            onClick={toggleDarkMode}
            className="px-4 py-2 text-xs font-semibold border border-[#171B2D]/[0.12] dark:border-white/[0.12] rounded-xl hover:border-[#635BFF]/40 text-[#171B2D] dark:text-white transition-colors"
          >
            {darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          </button>
        </div>
      </div>

      {/* Security / Password */}
      {isGoogleManaged ? (
        <div className="saas-card rounded-2xl p-6 space-y-2">
          <h2 className="font-display text-base font-bold text-[#171B2D] dark:text-white flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#16A36A]" />
            <span>Google Account Security</span>
          </h2>
          <p className="text-xs text-[#747B91] dark:text-slate-400 leading-relaxed">
            Your CareerLens session is authenticated via Google (<span className="font-medium text-[#171B2D] dark:text-slate-200">{user?.email}</span>). Password and two-factor settings are managed directly through your Google Account.
          </p>
        </div>
      ) : isFirebasePasswordManaged ? (
        <div className="saas-card rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-bold text-[#171B2D] dark:text-white">Password Management</h2>
            <p className="text-xs text-[#747B91] dark:text-slate-400 mt-1">
              Send a secure Firebase password reset link to{' '}
              <span className="font-medium text-[#171B2D] dark:text-slate-200">{user?.email}</span>.
            </p>
          </div>
          <button
            type="button"
            disabled={authProcessing}
            onClick={handleSendFirebaseReset}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-gradient-to-r from-[#635BFF] to-[#2563EB] hover:opacity-95 disabled:opacity-60 rounded-xl shadow-sm shrink-0"
          >
            {authProcessing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Mail className="w-3.5 h-3.5" />}
            <span>{authProcessing ? 'Sending...' : 'Send Password Reset Email'}</span>
          </button>
        </div>
      ) : (
        <form onSubmit={changePassword} className="saas-card rounded-2xl p-6 space-y-4">
          <h2 className="font-display text-base font-bold text-[#171B2D] dark:text-white">Update Password</h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#171B2D] dark:text-slate-300 mb-1.5">
                Current Password
              </label>
              <input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#171B2D] dark:text-slate-300 mb-1.5">
                New Password (min 8 chars)
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className={inputClass}
              />
            </div>
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              className="px-4 py-2.5 text-xs font-semibold text-white bg-gradient-to-r from-[#635BFF] to-[#2563EB] hover:opacity-95 rounded-xl shadow-sm"
            >
              Update Password
            </button>
          </div>
        </form>
      )}

      {/* Data Retention & Account Deletion */}
      <div className="saas-card rounded-2xl border-red-200 dark:border-red-900/60 p-6 space-y-3">
        <h2 className="font-display text-base font-bold text-red-700 dark:text-red-400 flex items-center gap-2">
          <ShieldAlert className="w-4 h-4" />
          <span>Delete Account & All Resume Data</span>
        </h2>
        <p className="text-xs text-[#747B91] dark:text-slate-400">
          Permanently removes your account, uploaded resumes, analysis reports, job matches, and learning progress.
        </p>
        {!confirmDelete ? (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="px-4 py-2 text-xs font-semibold text-red-700 border border-red-300 dark:border-red-800 rounded-xl hover:bg-red-50 dark:hover:bg-red-950/40"
          >
            Request Account Deletion
          </button>
        ) : (
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={deleteAccount}
              className="px-4 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-xl"
            >
              Confirm Permanent Deletion
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete(false)}
              className="px-4 py-2 text-xs font-semibold text-[#747B91] border border-[#171B2D]/[0.12] rounded-xl"
            >
              Cancel
            </button>
          </div>
        )}
      </div>
    </PageTransition>
  );
}
