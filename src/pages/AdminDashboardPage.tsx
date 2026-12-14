import React, { useEffect, useState } from 'react';
import { Lock, Plus, Trash2 } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';
import { PageTransition } from '../components/AnimatedPrimitives';
import { useToast } from '../components/ToastProvider';

interface AdminDashboardData {
  privacyNotice: string;
  metrics: {
    totalUsers: number;
    activeUsers: number;
    totalResumes: number;
    totalRoadmaps: number;
    totalJobMatches: number;
    avgQualityScore: number;
    avgAtsScore: number;
    errorCount: number;
    roleCount: number;
    taxonomyCount: number;
  };
  recentProcessingJobs: {
    id: number;
    file_type: string;
    file_size: number;
    status: string;
    is_scanned: number;
    created_at: string;
  }[];
}

interface AdminUser {
  id: number;
  email: string;
  full_name: string;
  role: string;
  is_active: number;
  auth_provider?: string;
  resume_count: number;
  roadmap_count: number;
  created_at: string;
}

interface AdminAnalytics {
  topSkills: { skill: string; category: string; count: number }[];
  topRoles: { role: string; avgMatch: number; recommendations: number }[];
  scoreDistribution: { bucket: string; count: number }[];
  taxonomy: { id: number; canonical_name: string; category: string; aliases_json: string }[];
  auditLogs: { id: number; actor_user_id: number | null; action: string; resource_type: string; created_at: string }[];
  errorLogs: { id: number; route: string; method: string; message: string; created_at: string }[];
}

interface PlatformSettings {
  allowPublicRegistration: boolean;
  defaultAiConsent: boolean;
  maintenanceBanner: string;
}

export default function AdminDashboardPage() {
  const { accessToken, refreshSession } = useAuth();
  const { showToast } = useToast();
  const [dashboard, setDashboard] = useState<AdminDashboardData | null>(null);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [analytics, setAnalytics] = useState<AdminAnalytics | null>(null);
  const [platformSettings, setPlatformSettings] = useState<PlatformSettings>({
    allowPublicRegistration: true,
    defaultAiConsent: true,
    maintenanceBanner: '',
  });
  const [savingSettings, setSavingSettings] = useState(false);
  const [userFilter, setUserFilter] = useState('');
  const [tab, setTab] = useState<'overview' | 'users' | 'taxonomy' | 'settings' | 'logs'>('overview');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [newSkillName, setNewSkillName] = useState('');
  const [newSkillCategory, setNewSkillCategory] = useState('Programming Languages');
  const [newSkillAliases, setNewSkillAliases] = useState('');

  const loadAll = async () => {
    if (!accessToken) return;
    setLoading(true);
    try {
      const [d, u, a, s] = await Promise.all([
        apiRequest<AdminDashboardData>('/api/admin/dashboard', { token: accessToken, onTokenRefresh: refreshSession }),
        apiRequest<{ users: AdminUser[] }>('/api/admin/users', { token: accessToken, onTokenRefresh: refreshSession }),
        apiRequest<AdminAnalytics>('/api/admin/analytics', { token: accessToken, onTokenRefresh: refreshSession }),
        apiRequest<PlatformSettings>('/api/admin/settings', { token: accessToken, onTokenRefresh: refreshSession }),
      ]);
      setDashboard(d);
      setUsers(u.users);
      setAnalytics(a);
      setPlatformSettings(s);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load admin console.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [accessToken]);

  const savePlatformSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessToken) return;
    setSavingSettings(true);
    try {
      const updated = await apiRequest<PlatformSettings>('/api/admin/settings', {
        method: 'PATCH',
        body: platformSettings,
        token: accessToken,
        onTokenRefresh: refreshSession,
      });
      setPlatformSettings(updated);
      showToast('Settings Saved', 'Platform configuration has been updated.', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not update platform settings.';
      showToast('Update Failed', msg, 'error');
    } finally {
      setSavingSettings(false);
    }
  };

  const toggleUserActive = async (u: AdminUser) => {
    if (!accessToken) return;
    try {
      await apiRequest(`/api/admin/users/${u.id}/status`, {
        method: 'PATCH',
        body: { isActive: u.is_active !== 1 },
        token: accessToken,
        onTokenRefresh: refreshSession,
      });
      const next = u.is_active === 1 ? 0 : 1;
      setUsers((prev) => prev.map((x) => (x.id === u.id ? { ...x, is_active: next } : x)));
      showToast('User Updated', `${u.full_name} is now ${next === 1 ? 'Active' : 'Disabled'}.`, 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not update user status.';
      setError(msg);
      showToast('Update Failed', msg, 'error');
    }
  };

  const addSkillTaxonomy = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessToken || !newSkillName.trim()) return;
    try {
      await apiRequest('/api/admin/taxonomy', {
        method: 'POST',
        body: {
          canonicalName: newSkillName.trim(),
          category: newSkillCategory,
          aliases: newSkillAliases.split(',').map((s) => s.trim()).filter(Boolean),
        },
        token: accessToken,
        onTokenRefresh: refreshSession,
      });
      showToast('Taxonomy Updated', `Added "${newSkillName.trim()}" to skill catalog.`, 'success');
      setNewSkillName('');
      setNewSkillAliases('');
      await loadAll();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not add taxonomy skill.';
      setError(msg);
      showToast('Add Failed', msg, 'error');
    }
  };

  const deleteTaxonomy = async (id: number) => {
    if (!accessToken) return;
    await apiRequest(`/api/admin/taxonomy/${id}`, {
      method: 'DELETE',
      token: accessToken,
      onTokenRefresh: refreshSession,
    });
    showToast('Removed Skill', 'Taxonomy entry removed.', 'info');
    await loadAll();
  };

  if (loading) {
    return (
      <div className="h-96 bg-white dark:bg-[#121726] border border-[#171B2D]/[0.06] rounded-2xl animate-pulse" />
    );
  }

  if (error || !dashboard || !analytics) {
    return (
      <div className="saas-card rounded-2xl border-red-200 dark:border-red-900 p-6 text-sm text-red-600 dark:text-red-400">
        {error || 'Administrator privileges required.'}
      </div>
    );
  }

  return (
    <PageTransition className="space-y-7">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#171B2D] dark:text-white">
            Administrator Console
          </h1>
          <p className="text-xs text-[#747B91] dark:text-slate-400 mt-1 flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5 text-[#16A36A]" />
            <span>{dashboard.privacyNotice}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-white dark:bg-[#121726] border border-[#171B2D]/[0.08] dark:border-white/[0.08] rounded-xl self-start shadow-xs">
          {(['overview', 'users', 'taxonomy', 'settings', 'logs'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg capitalize transition-colors ${
                tab === t
                  ? 'bg-[#635BFF] text-white shadow-xs'
                  : 'text-[#747B91] hover:text-[#171B2D] dark:hover:text-white'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Summary */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="saas-card rounded-2xl p-5">
          <p className="text-xs font-medium text-[#747B91]">Registered Users</p>
          <p className="font-mono text-2xl font-bold mt-1 tabular-nums text-[#171B2D] dark:text-white">
            {dashboard.metrics.totalUsers}
          </p>
        </div>
        <div className="saas-card rounded-2xl p-5">
          <p className="text-xs font-medium text-[#747B91]">Resumes Processed</p>
          <p className="font-mono text-2xl font-bold mt-1 tabular-nums text-[#635BFF]">
            {dashboard.metrics.totalResumes}
          </p>
        </div>
        <div className="saas-card rounded-2xl p-5">
          <p className="text-xs font-medium text-[#747B91]">Avg Quality / ATS</p>
          <p className="font-mono text-2xl font-bold mt-1 tabular-nums text-[#2563EB]">
            {dashboard.metrics.avgQualityScore} / {dashboard.metrics.avgAtsScore}
          </p>
        </div>
        <div className="saas-card rounded-2xl p-5">
          <p className="text-xs font-medium text-[#747B91]">Roles / Taxonomy</p>
          <p className="font-mono text-2xl font-bold mt-1 tabular-nums text-[#16A36A]">
            {dashboard.metrics.roleCount} / {dashboard.metrics.taxonomyCount}
          </p>
        </div>
        <div className="saas-card rounded-2xl p-5">
          <p className="text-xs font-medium text-[#747B91]">Recorded Errors</p>
          <p className="font-mono text-2xl font-bold mt-1 tabular-nums text-[#171B2D] dark:text-white">
            {dashboard.metrics.errorCount}
          </p>
        </div>
      </div>

      {tab === 'overview' && (
        <div className="grid lg:grid-cols-2 gap-6">
          <div className="saas-card rounded-2xl p-6">
            <h2 className="font-display text-base font-bold text-[#171B2D] dark:text-white mb-4">
              Quality Score Distribution
            </h2>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.scoreDistribution}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="bucket" tick={{ fontSize: 11, fill: '#747B91' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#747B91' }} />
                  <Tooltip />
                  <Bar dataKey="count" name="Resumes" fill="#635BFF" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="saas-card rounded-2xl p-6">
            <h2 className="font-display text-base font-bold text-[#171B2D] dark:text-white mb-4">
              Recent Processing Jobs (Metadata Only)
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#171B2D]/[0.08] dark:border-white/[0.08] text-[#747B91]">
                    <th className="py-2 font-semibold">Job ID</th>
                    <th className="py-2 font-semibold">Format</th>
                    <th className="py-2 font-semibold text-right">Size</th>
                    <th className="py-2 font-semibold text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#171B2D]/[0.05] dark:divide-white/[0.05]">
                  {dashboard.recentProcessingJobs.map((j) => (
                    <tr key={j.id}>
                      <td className="py-2.5 font-mono text-[#171B2D] dark:text-white">#{j.id}</td>
                      <td className="py-2.5 uppercase font-mono text-[#747B91]">{j.file_type}</td>
                      <td className="py-2.5 text-right font-mono tabular-nums text-[#747B91]">
                        {(j.file_size / 1024).toFixed(0)} KB
                      </td>
                      <td className="py-2.5 text-right capitalize font-medium text-[#16A36A]">{j.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'users' && (
        <div className="space-y-4">
          <div className="flex justify-between items-center gap-4">
            <input
              type="search"
              value={userFilter}
              onChange={(e) => setUserFilter(e.target.value)}
              placeholder="Filter users by name or email..."
              className="w-full max-w-sm px-3.5 py-2 text-sm bg-white dark:bg-[#121726] border border-[#171B2D]/[0.12] dark:border-white/[0.12] rounded-xl text-[#171B2D] dark:text-white"
            />
          </div>
          <div className="saas-card rounded-2xl overflow-hidden">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#171B2D]/[0.08] dark:border-white/[0.08] text-xs text-[#747B91] bg-[#F7F8FC] dark:bg-white/[0.02]">
                  <th className="py-3.5 px-5 font-semibold">User</th>
                  <th className="py-3.5 px-4 font-semibold">Role</th>
                  <th className="py-3.5 px-4 font-semibold">Provider</th>
                  <th className="py-3.5 px-4 font-semibold text-right">Resumes</th>
                  <th className="py-3.5 px-4 font-semibold text-right">Roadmaps</th>
                  <th className="py-3.5 px-4 font-semibold text-right">Status</th>
                  <th className="py-3.5 px-5 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#171B2D]/[0.05] dark:divide-white/[0.05]">
                {users
                  .filter((u) => {
                    const q = userFilter.trim().toLowerCase();
                    if (!q) return true;
                    return u.full_name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q);
                  })
                  .map((u) => (
                    <tr key={u.id} className="hover:bg-[#F7F8FC] dark:hover:bg-white/[0.02]">
                      <td className="py-3.5 px-5">
                        <p className="font-semibold text-[#171B2D] dark:text-white">{u.full_name}</p>
                        <p className="text-xs text-[#747B91]">{u.email}</p>
                      </td>
                      <td className="py-3.5 px-4 text-xs capitalize text-[#747B91]">{u.role.replace('_', ' ')}</td>
                      <td className="py-3.5 px-4 text-xs font-mono text-[#747B91]">
                        {u.auth_provider === 'google.com' ? 'Google' : 'Password'}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#171B2D] dark:text-white">
                        {u.resume_count}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#171B2D] dark:text-white">
                        {u.roadmap_count}
                      </td>
                      <td className="py-3.5 px-4 text-right text-xs font-semibold">
                        <span className={u.is_active === 1 ? 'text-[#16A36A]' : 'text-[#747B91]'}>
                          {u.is_active === 1 ? 'Active' : 'Disabled'}
                        </span>
                      </td>
                      <td className="py-3.5 px-5 text-right">
                        <button
                          type="button"
                          onClick={() => toggleUserActive(u)}
                          className="px-3 py-1 text-xs font-semibold border border-[#171B2D]/[0.12] dark:border-white/[0.12] rounded-lg hover:border-[#635BFF]/40"
                        >
                          {u.is_active === 1 ? 'Disable' : 'Enable'}
                        </button>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'taxonomy' && (
        <div className="space-y-6">
          <form onSubmit={addSkillTaxonomy} className="saas-card rounded-2xl p-6 grid sm:grid-cols-4 gap-3 items-end">
            <div>
              <label className="block text-xs font-semibold text-[#171B2D] dark:text-slate-300 mb-1.5">
                Canonical Skill Name
              </label>
              <input
                type="text"
                required
                value={newSkillName}
                onChange={(e) => setNewSkillName(e.target.value)}
                placeholder="e.g., Rust"
                className="w-full px-3.5 py-2 text-sm bg-[#F7F8FC] dark:bg-[#0B0E17] border border-[#171B2D]/[0.12] dark:border-white/[0.12] rounded-xl text-[#171B2D] dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#171B2D] dark:text-slate-300 mb-1.5">Category</label>
              <select
                value={newSkillCategory}
                onChange={(e) => setNewSkillCategory(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-[#F7F8FC] dark:bg-[#0B0E17] border border-[#171B2D]/[0.12] dark:border-white/[0.12] rounded-xl text-[#171B2D] dark:text-white"
              >
                <option>Programming Languages</option>
                <option>Frameworks & Libraries</option>
                <option>Databases</option>
                <option>Cloud Platforms</option>
                <option>Developer Tools</option>
                <option>Analytical Skills</option>
                <option>Domain Skills</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#171B2D] dark:text-slate-300 mb-1.5">
                Aliases (comma-separated)
              </label>
              <input
                type="text"
                value={newSkillAliases}
                onChange={(e) => setNewSkillAliases(e.target.value)}
                placeholder="rust-lang, cargo"
                className="w-full px-3.5 py-2 text-sm bg-[#F7F8FC] dark:bg-[#0B0E17] border border-[#171B2D]/[0.12] dark:border-white/[0.12] rounded-xl text-[#171B2D] dark:text-white"
              />
            </div>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white bg-gradient-to-r from-[#635BFF] to-[#2563EB] hover:opacity-95 rounded-xl shadow-sm"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Skill</span>
            </button>
          </form>

          <div className="saas-card rounded-2xl overflow-hidden">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#171B2D]/[0.08] dark:border-white/[0.08] text-[#747B91] bg-[#F7F8FC] dark:bg-white/[0.02]">
                  <th className="py-3 px-5 font-semibold">Skill</th>
                  <th className="py-3 px-4 font-semibold">Category</th>
                  <th className="py-3 px-4 font-semibold">Aliases</th>
                  <th className="py-3 px-5 text-right font-semibold">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#171B2D]/[0.05] dark:divide-white/[0.05]">
                {analytics.taxonomy.map((sk) => (
                  <tr key={sk.id} className="hover:bg-[#F7F8FC] dark:hover:bg-white/[0.02]">
                    <td className="py-3 px-5 font-semibold text-[#171B2D] dark:text-white">{sk.canonical_name}</td>
                    <td className="py-3 px-4 text-[#747B91]">{sk.category}</td>
                    <td className="py-3 px-4 font-mono text-[#747B91]">
                      {(JSON.parse(sk.aliases_json || '[]') as string[]).join(', ') || '—'}
                    </td>
                    <td className="py-3 px-5 text-right">
                      <button
                        type="button"
                        onClick={() => deleteTaxonomy(sk.id)}
                        className="p-1 text-[#747B91] hover:text-red-600 rounded-lg"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'settings' && (
        <form onSubmit={savePlatformSettings} className="saas-card rounded-2xl p-6 max-w-2xl space-y-5">
          <div>
            <h2 className="font-display text-base font-bold text-[#171B2D] dark:text-white">Platform Settings</h2>
            <p className="text-xs text-[#747B91] dark:text-slate-400 mt-0.5">
              Control registration access, default AI analysis consent, and workspace notices.
            </p>
          </div>

          <label className="flex items-start justify-between gap-4 pb-4 border-b border-[#171B2D]/[0.07] dark:border-white/[0.07] cursor-pointer">
            <div>
              <p className="text-sm font-semibold text-[#171B2D] dark:text-white">Allow Public Job Seeker Registration</p>
              <p className="text-xs text-[#747B91] dark:text-slate-400 mt-0.5">
                When disabled, new self-service registrations via email or Google sign-up are blocked. Existing users can still sign in.
              </p>
            </div>
            <input
              type="checkbox"
              checked={platformSettings.allowPublicRegistration}
              onChange={(e) =>
                setPlatformSettings((prev) => ({ ...prev, allowPublicRegistration: e.target.checked }))
              }
              className="mt-1 rounded border-slate-300 accent-[#635BFF]"
            />
          </label>

          <label className="flex items-start justify-between gap-4 pb-4 border-b border-[#171B2D]/[0.07] dark:border-white/[0.07] cursor-pointer">
            <div>
              <p className="text-sm font-semibold text-[#171B2D] dark:text-white">Default AI Analysis Consent</p>
              <p className="text-xs text-[#747B91] dark:text-slate-400 mt-0.5">
                Sets the default Gemini AI processing preference for newly created job seeker accounts.
              </p>
            </div>
            <input
              type="checkbox"
              checked={platformSettings.defaultAiConsent}
              onChange={(e) => setPlatformSettings((prev) => ({ ...prev, defaultAiConsent: e.target.checked }))}
              className="mt-1 rounded border-slate-300 accent-[#635BFF]"
            />
          </label>

          <div>
            <label className="block text-xs font-semibold text-[#171B2D] dark:text-slate-300 mb-1.5">
              Workspace Notice Banner (optional)
            </label>
            <input
              type="text"
              maxLength={240}
              value={platformSettings.maintenanceBanner}
              onChange={(e) => setPlatformSettings((prev) => ({ ...prev, maintenanceBanner: e.target.value }))}
              placeholder="e.g., Scheduled maintenance Sunday 02:00 UTC"
              className="w-full px-3.5 py-2.5 text-sm bg-[#F7F8FC] dark:bg-[#0B0E17] border border-[#171B2D]/[0.12] dark:border-white/[0.12] rounded-xl text-[#171B2D] dark:text-white"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingSettings}
              className="px-5 py-2.5 text-xs font-semibold text-white bg-gradient-to-r from-[#635BFF] to-[#2563EB] hover:opacity-95 disabled:opacity-60 rounded-xl shadow-sm"
            >
              {savingSettings ? 'Saving...' : 'Save Platform Settings'}
            </button>
          </div>
        </form>
      )}

      {tab === 'logs' && (
        <div className="grid lg:grid-cols-2 gap-6">
          <div className="saas-card rounded-2xl p-6">
            <h2 className="font-display text-base font-bold text-[#171B2D] dark:text-white mb-4">
              Recent Audit Logs
            </h2>
            <div className="divide-y divide-[#171B2D]/[0.06] dark:divide-white/[0.06] text-xs max-h-96 overflow-y-auto">
              {analytics.auditLogs.map((log) => (
                <div key={log.id} className="py-2.5 flex justify-between gap-2">
                  <span className="font-mono text-[#171B2D] dark:text-slate-200">
                    {log.action} ({log.resource_type})
                  </span>
                  <span className="font-mono text-[#747B91] shrink-0">{log.created_at}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="saas-card rounded-2xl p-6">
            <h2 className="font-display text-base font-bold text-[#171B2D] dark:text-white mb-4">
              Application Error Logs
            </h2>
            {analytics.errorLogs.length === 0 ? (
              <p className="text-xs text-[#747B91]">No server errors recorded.</p>
            ) : (
              <div className="divide-y divide-[#171B2D]/[0.06] dark:divide-white/[0.06] text-xs max-h-96 overflow-y-auto">
                {analytics.errorLogs.map((err) => (
                  <div key={err.id} className="py-2.5">
                    <p className="font-mono text-red-700 dark:text-red-400">
                      {err.method} {err.route}
                    </p>
                    <p className="text-[#747B91] dark:text-slate-400">{err.message}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </PageTransition>
  );
}
