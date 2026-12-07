import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, ShieldAlert } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';
import { PageTransition } from '../components/AnimatedPrimitives';
import { useToast } from '../components/ToastProvider';

export function ProfilePage() {
  const { accessToken, refreshSession } = useAuth();
  const { showToast } = useToast();
  const [fullName, setFullName] = useState('');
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
      fullName: string;
      headline: string;
      location: string;
      experienceLevel: 'entry' | 'mid' | 'senior' | 'lead';
      targetRoles: string[];
      interests: string[];
      bio: string;
    }>('/api/user/profile', { token: accessToken, onTokenRefresh: refreshSession })
      .then((p) => {
        setFullName(p.fullName);
        setHeadline(p.headline);
        setLocation(p.location);
        setExperienceLevel(p.experienceLevel);
        setTargetRoles(p.targetRoles.join(', '));
        setInterests(p.interests.join(', '));
        setBio(p.bio);
      })
      .finally(() => setLoading(false));
  }, [accessToken]);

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
            src="/src/assets/images/avatar_default_candidate_1796634378876.jpg"
            alt={fullName}
            referrerPolicy="no-referrer"
            className="w-16 h-16 rounded-2xl object-cover border border-[#635BFF]/20 shadow-sm"
          />
          <div>
            <p className="text-sm font-bold text-[#171B2D] dark:text-white">{fullName}</p>
            <p className="text-xs text-[#747B91]">{headline || 'CareerLens Member'}</p>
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
  const { user, accessToken, refreshSession, setSession, clearSession, darkMode, toggleDarkMode } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [aiConsent, setAiConsent] = useState(user?.aiConsent ?? true);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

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
    clearSession();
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
