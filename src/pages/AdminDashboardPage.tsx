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

export default function AdminDashboardPage() {
  const { accessToken, refreshSession } = useAuth();
  const [dashboard, setDashboard] = useState<AdminDashboardData | null>(null);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [analytics, setAnalytics] = useState<AdminAnalytics | null>(null);
  const [tab, setTab] = useState<'overview' | 'users' | 'taxonomy' | 'logs'>('overview');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Taxonomy add state
  const [newSkillName, setNewSkillName] = useState('');
  const [newSkillCategory, setNewSkillCategory] = useState('Programming Languages');
  const [newSkillAliases, setNewSkillAliases] = useState('');

  const loadAll = async () => {
    if (!accessToken) return;
    setLoading(true);
    try {
      const [d, u, a] = await Promise.all([
        apiRequest<AdminDashboardData>('/api/admin/dashboard', { token: accessToken, onTokenRefresh: refreshSession }),
        apiRequest<{ users: AdminUser[] }>('/api/admin/users', { token: accessToken, onTokenRefresh: refreshSession }),
        apiRequest<AdminAnalytics>('/api/admin/analytics', { token: accessToken, onTokenRefresh: refreshSession }),
      ]);
      setDashboard(d);
      setUsers(u.users);
      setAnalytics(a);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load admin console.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [accessToken]);

  const toggleUserActive = async (u: AdminUser) => {
    if (!accessToken) return;
    try {
      await apiRequest(`/api/admin/users/${u.id}/status`, {
        method: 'PATCH',
        body: { isActive: u.is_active !== 1 },
        token: accessToken,
        onTokenRefresh: refreshSession,
      });
      setUsers((prev) => prev.map((x) => (x.id === u.id ? { ...x, is_active: u.is_active === 1 ? 0 : 1 } : x)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update user status.');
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
      setNewSkillName('');
      setNewSkillAliases('');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add taxonomy skill.');
    }
  };

  const deleteTaxonomy = async (id: number) => {
    if (!accessToken) return;
    await apiRequest(`/api/admin/taxonomy/${id}`, {
      method: 'DELETE',
      token: accessToken,
      onTokenRefresh: refreshSession,
    });
    await loadAll();
  };

  if (loading) {
    return <div className="h-96 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl animate-pulse" />;
  }

  if (error || !dashboard || !analytics) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-red-200 dark:border-red-900 rounded-xl p-6 text-sm text-red-700">
        {error || 'Administrator privileges required.'}
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">Administrator Console</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5 text-emerald-600" />
            <span>{dashboard.privacyNotice}</span>
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg self-start">
          {(['overview', 'users', 'taxonomy', 'logs'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize transition-colors ${
                tab === t
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Summary */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs text-slate-500">Registered Users</p>
          <p className="font-mono text-2xl font-semibold mt-1 tabular-nums">{dashboard.metrics.totalUsers}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs text-slate-500">Resumes Processed</p>
          <p className="font-mono text-2xl font-semibold mt-1 tabular-nums">{dashboard.metrics.totalResumes}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs text-slate-500">Avg Quality / ATS</p>
          <p className="font-mono text-2xl font-semibold mt-1 tabular-nums">
            {dashboard.metrics.avgQualityScore} / {dashboard.metrics.avgAtsScore}
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs text-slate-500">Roles / Taxonomy</p>
          <p className="font-mono text-2xl font-semibold mt-1 tabular-nums">
            {dashboard.metrics.roleCount} / {dashboard.metrics.taxonomyCount}
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs text-slate-500">Recorded Errors</p>
          <p className="font-mono text-2xl font-semibold mt-1 tabular-nums">{dashboard.metrics.errorCount}</p>
        </div>
      </div>

      {tab === 'overview' && (
        <div className="grid lg:grid-cols-2 gap-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
            <h2 className="font-display text-base font-semibold mb-4">Quality Score Distribution</h2>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.scoreDistribution}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="bucket" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="count" name="Resumes" fill="#1E40AF" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
            <h2 className="font-display text-base font-semibold mb-4">Recent Processing Jobs (Metadata Only)</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                    <th className="py-2">Job ID</th>
                    <th className="py-2">Format</th>
                    <th className="py-2 text-right">Size</th>
                    <th className="py-2 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {dashboard.recentProcessingJobs.map((j) => (
                    <tr key={j.id}>
                      <td className="py-2 font-mono">#{j.id}</td>
                      <td className="py-2 uppercase font-mono">{j.file_type}</td>
                      <td className="py-2 text-right font-mono tabular-nums">{(j.file_size / 1024).toFixed(0)} KB</td>
                      <td className="py-2 text-right capitalize">{j.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'users' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 bg-slate-50 dark:bg-slate-950/40">
                <th className="py-3 px-4">User</th>
                <th className="py-3 px-4">Role</th>
                <th className="py-3 px-4 text-right">Resumes</th>
                <th className="py-3 px-4 text-right">Roadmaps</th>
                <th className="py-3 px-4 text-right">Status</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="py-3 px-4">
                    <p className="font-medium text-slate-900 dark:text-white">{u.full_name}</p>
                    <p className="text-xs text-slate-500">{u.email}</p>
                  </td>
                  <td className="py-3 px-4 text-xs capitalize">{u.role.replace('_', ' ')}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">{u.resume_count}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">{u.roadmap_count}</td>
                  <td className="py-3 px-4 text-right text-xs">
                    {u.is_active === 1 ? 'Active' : 'Disabled'}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => toggleUserActive(u)}
                      className="px-3 py-1 text-xs border border-slate-200 dark:border-slate-700 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      {u.is_active === 1 ? 'Disable' : 'Enable'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'taxonomy' && (
        <div className="space-y-6">
          <form
            onSubmit={addSkillTaxonomy}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 grid sm:grid-cols-4 gap-3 items-end"
          >
            <div>
              <label className="block text-xs font-medium mb-1">Canonical Skill Name</label>
              <input
                type="text"
                required
                value={newSkillName}
                onChange={(e) => setNewSkillName(e.target.value)}
                placeholder="e.g., Rust"
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Category</label>
              <select
                value={newSkillCategory}
                onChange={(e) => setNewSkillCategory(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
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
              <label className="block text-xs font-medium mb-1">Aliases (comma-separated)</label>
              <input
                type="text"
                value={newSkillAliases}
                onChange={(e) => setNewSkillAliases(e.target.value)}
                placeholder="rust-lang, cargo"
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              />
            </div>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-800 hover:bg-blue-900 rounded-lg"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Skill</span>
            </button>
          </form>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 bg-slate-50 dark:bg-slate-950/40">
                  <th className="py-2.5 px-4">Skill</th>
                  <th className="py-2.5 px-4">Category</th>
                  <th className="py-2.5 px-4">Aliases</th>
                  <th className="py-2.5 px-4 text-right">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {analytics.taxonomy.map((sk) => (
                  <tr key={sk.id}>
                    <td className="py-2.5 px-4 font-medium text-slate-900 dark:text-white">{sk.canonical_name}</td>
                    <td className="py-2.5 px-4 text-slate-500">{sk.category}</td>
                    <td className="py-2.5 px-4 font-mono text-slate-500">
                      {(JSON.parse(sk.aliases_json || '[]') as string[]).join(', ') || '—'}
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => deleteTaxonomy(sk.id)}
                        className="p-1 text-slate-400 hover:text-red-600"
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

      {tab === 'logs' && (
        <div className="grid lg:grid-cols-2 gap-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
            <h2 className="font-display text-base font-semibold mb-4">Recent Audit Logs</h2>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs max-h-96 overflow-y-auto">
              {analytics.auditLogs.map((log) => (
                <div key={log.id} className="py-2 flex justify-between gap-2">
                  <span className="font-mono text-slate-800 dark:text-slate-200">
                    {log.action} ({log.resource_type})
                  </span>
                  <span className="font-mono text-slate-400 shrink-0">{log.created_at}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
            <h2 className="font-display text-base font-semibold mb-4">Application Error Logs</h2>
            {analytics.errorLogs.length === 0 ? (
              <p className="text-xs text-slate-500">No server errors recorded.</p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs max-h-96 overflow-y-auto">
                {analytics.errorLogs.map((err) => (
                  <div key={err.id} className="py-2">
                    <p className="font-mono text-red-700 dark:text-red-400">
                      {err.method} {err.route}
                    </p>
                    <p className="text-slate-600 dark:text-slate-400">{err.message}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
