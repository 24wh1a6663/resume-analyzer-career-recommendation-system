import React, { useEffect, useState } from 'react';
import { GitCompare } from 'lucide-react';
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

interface ResumeOption {
  id: number;
  title: string;
  version: number;
}

interface JobMatchResult {
  id: number;
  jobTitle: string;
  company: string;
  resumeTitle?: string;
  compatibilityScore: number;
  requiredSkills: string[];
  preferredSkills: string[];
  matchedSkills: string[];
  missingRequired: string[];
  missingPreferred: string[];
  importantKeywords: string[];
  experienceAlignment: string;
  recommendations: string[];
  explanation: string;
  createdAt?: string;
}

export default function JobMatchingPage() {
  const { accessToken, refreshSession } = useAuth();
  const [resumes, setResumes] = useState<ResumeOption[]>([]);
  const [selectedResumeId, setSelectedResumeId] = useState<number>(0);
  const [jobTitle, setJobTitle] = useState('');
  const [company, setCompany] = useState('');
  const [jobDescription, setJobDescription] = useState('');
  const [matches, setMatches] = useState<JobMatchResult[]>([]);
  const [activeMatch, setActiveMatch] = useState<JobMatchResult | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!accessToken) return;
    Promise.all([
      apiRequest<{ resumes: ResumeOption[] }>('/api/resumes', { token: accessToken, onTokenRefresh: refreshSession }),
      apiRequest<{ matches: JobMatchResult[] }>('/api/jobs/matches', { token: accessToken, onTokenRefresh: refreshSession }),
    ]).then(([rData, mData]) => {
      setResumes(rData.resumes);
      if (rData.resumes[0]) setSelectedResumeId(rData.resumes[0].id);
      setMatches(mData.matches);
      if (mData.matches[0]) setActiveMatch(mData.matches[0]);
    });
  }, [accessToken]);

  const runComparison = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessToken || !selectedResumeId) return;
    setError('');
    setSubmitting(true);
    try {
      const created = await apiRequest<JobMatchResult>('/api/jobs/match', {
        method: 'POST',
        body: {
          resumeId: selectedResumeId,
          jobTitle,
          company,
          jobDescription,
        },
        token: accessToken,
        onTokenRefresh: refreshSession,
      });
      setMatches((prev) => [created, ...prev]);
      setActiveMatch(created);
      setJobTitle('');
      setCompany('');
      setJobDescription('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to run job description comparison.');
    } finally {
      setSubmitting(false);
    }
  };

  const chartData = matches.slice(0, 6).map((m) => ({
    label: m.jobTitle.slice(0, 18),
    score: m.compatibilityScore,
  }));

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">Job Description Matching</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Compare your resume against target job postings, distinguish required vs preferred skills, and benchmark multiple roles side by side.
        </p>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Form */}
        <form
          onSubmit={runComparison}
          className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
        >
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <GitCompare className="w-4 h-4 text-blue-800 dark:text-blue-400" />
            <span>Compare Against Job Posting</span>
          </h2>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Select Resume</label>
            <select
              value={selectedResumeId}
              onChange={(e) => setSelectedResumeId(Number(e.target.value))}
              className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
            >
              {resumes.length === 0 && <option value={0}>No resumes uploaded yet</option>}
              {resumes.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.title} (v{r.version})
                </option>
              ))}
            </select>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Job Title</label>
              <input
                type="text"
                required
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                placeholder="e.g., Full Stack Engineer"
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Company (optional)</label>
              <input
                type="text"
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                placeholder="e.g., Acme Corp"
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Job Description Text
            </label>
            <textarea
              required
              minLength={30}
              rows={7}
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
              placeholder="Paste required skills, responsibilities, and preferred qualifications..."
              className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
            />
          </div>

          <button
            type="submit"
            disabled={submitting || resumes.length === 0}
            className="w-full py-2.5 px-4 text-sm font-medium text-white bg-blue-800 hover:bg-blue-900 disabled:opacity-50 rounded-lg"
          >
            {submitting ? 'Evaluating Compatibility...' : 'Run Job Comparison'}
          </button>
        </form>

        {/* Active Match Details */}
        <div className="lg:col-span-7 space-y-6">
          {activeMatch ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
              <div className="flex items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
                <div>
                  <p className="text-xs text-slate-500">
                    {activeMatch.company || 'Target Posting'} · {activeMatch.resumeTitle || 'Active Resume'}
                  </p>
                  <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white mt-0.5">
                    {activeMatch.jobTitle}
                  </h2>
                </div>
                <div className="text-right">
                  <p className="font-mono text-3xl font-bold text-blue-800 dark:text-blue-400 tabular-nums">
                    {activeMatch.compatibilityScore}%
                  </p>
                  <p className="text-xs text-slate-500">Compatibility</p>
                </div>
              </div>

              <p className="text-xs text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg p-3">
                {activeMatch.explanation}
              </p>

              <div className="grid sm:grid-cols-3 gap-4 text-xs">
                <div>
                  <p className="font-semibold text-emerald-700 dark:text-emerald-400 mb-1">
                    Matched Skills ({activeMatch.matchedSkills.length})
                  </p>
                  <p className="text-slate-600 dark:text-slate-400">
                    {activeMatch.matchedSkills.join(' · ') || 'None'}
                  </p>
                </div>
                <div>
                  <p className="font-semibold text-red-700 dark:text-red-400 mb-1">
                    Missing Required ({activeMatch.missingRequired.length})
                  </p>
                  <p className="text-slate-600 dark:text-slate-400">
                    {activeMatch.missingRequired.join(' · ') || 'None'}
                  </p>
                </div>
                <div>
                  <p className="font-semibold text-amber-700 dark:text-amber-400 mb-1">
                    Missing Preferred ({activeMatch.missingPreferred.length})
                  </p>
                  <p className="text-slate-600 dark:text-slate-400">
                    {activeMatch.missingPreferred.join(' · ') || 'None'}
                  </p>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 text-xs space-y-2">
                <p className="text-slate-700 dark:text-slate-300">
                  <strong>Experience Alignment:</strong> {activeMatch.experienceAlignment}
                </p>
                <p className="text-slate-600 dark:text-slate-400">
                  <strong>Important JD Keywords:</strong> {activeMatch.importantKeywords.join(' · ')}
                </p>
                <div>
                  <p className="font-semibold text-slate-700 dark:text-slate-300 mb-1">Role-Specific Recommendations:</p>
                  <ul className="list-disc pl-4 text-slate-600 dark:text-slate-400 space-y-1">
                    {activeMatch.recommendations.map((rec) => (
                      <li key={rec}>{rec}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center text-sm text-slate-500">
              Paste a job description on the left to inspect compatibility, required vs preferred skill gaps, and tailored recommendations.
            </div>
          )}

          {matches.length > 0 && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Multi-Role Comparison History ({matches.length})
              </h3>
              <div className="h-44">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="score" name="Compatibility %" fill="#1E40AF" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {matches.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setActiveMatch(m)}
                    className={`w-full py-2.5 px-2 flex items-center justify-between text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 rounded ${
                      activeMatch?.id === m.id ? 'bg-slate-50 dark:bg-slate-800/60 font-semibold' : ''
                    }`}
                  >
                    <span>
                      {m.jobTitle} {m.company ? `· ${m.company}` : ''}
                    </span>
                    <span className="font-mono tabular-nums text-blue-800 dark:text-blue-400">
                      {m.compatibilityScore}%
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
