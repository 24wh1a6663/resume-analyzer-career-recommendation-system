import React, { useEffect, useState } from 'react';
import { GitCompare, UploadCloud } from 'lucide-react';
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
import { AnimatedProgressBar, PageTransition } from '../components/AnimatedPrimitives';
import { useToast } from '../components/ToastProvider';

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
  experienceRelevanceScore?: number;
  requiredSkills: string[];
  preferredSkills: string[];
  matchedSkills: string[];
  missingRequired: string[];
  missingPreferred: string[];
  importantKeywords: string[];
  missingKeywords?: string[];
  missingQualifications?: string[];
  formattingIssues?: string[];
  experienceAlignment: string;
  recommendations: string[];
  explanation: string;
  createdAt?: string;
}

export default function JobMatchingPage() {
  const { accessToken, refreshSession } = useAuth();
  const { showToast } = useToast();
  const [resumes, setResumes] = useState<ResumeOption[]>([]);
  const [selectedResumeId, setSelectedResumeId] = useState<number>(0);
  const [jobTitle, setJobTitle] = useState('');
  const [company, setCompany] = useState('');
  const [jobDescription, setJobDescription] = useState('');
  const [matches, setMatches] = useState<JobMatchResult[]>([]);
  const [activeMatch, setActiveMatch] = useState<JobMatchResult | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [uploadingJd, setUploadingJd] = useState(false);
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

  const handleJdFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !accessToken) return;
    setUploadingJd(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch('/api/jobs/extract-jd', {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
        body: formData,
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not extract job description.');
      setJobDescription(json.text);
      if (!jobTitle) {
        setJobTitle(file.name.replace(/\.(pdf|docx|txt)$/i, ''));
      }
      showToast('JD Extracted', `Loaded text from ${json.fileName}.`, 'success');
    } catch (err) {
      showToast('Upload Failed', err instanceof Error ? err.message : 'Unable to parse file.', 'error');
    } finally {
      setUploadingJd(false);
      e.target.value = '';
    }
  };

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
      showToast(
        'Comparison Complete',
        `${created.jobTitle} scored ${created.compatibilityScore}% compatibility.`,
        'success'
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to run job description comparison.';
      setError(message);
      showToast('Comparison Failed', message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const chartData = matches.slice(0, 6).map((m) => ({
    label: m.jobTitle.slice(0, 18),
    score: m.compatibilityScore,
  }));

  return (
    <PageTransition className="space-y-7">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#171B2D] dark:text-white">
          Job Description Matcher
        </h1>
        <p className="text-sm text-[#747B91] dark:text-slate-400 mt-1">
          Paste or upload a job description (.pdf, .docx, .txt) to inspect skill coverage, missing keywords, qualification gaps, and role alignment.
        </p>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Form */}
        <form onSubmit={runComparison} className="lg:col-span-5 saas-card rounded-2xl p-6 space-y-4 self-start">
          <div className="flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-[#635BFF]/10 text-[#635BFF] flex items-center justify-center">
                <GitCompare className="w-4 h-4" />
              </div>
              <h2 className="font-display text-base font-bold text-[#171B2D] dark:text-white">
                Compare Against Posting
              </h2>
            </div>

            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#171B2D] dark:text-white bg-[#F7F8FC] dark:bg-white/[0.05] border border-[#171B2D]/[0.12] dark:border-white/[0.12] rounded-xl hover:border-[#635BFF]/40 cursor-pointer whitespace-nowrap shrink-0">
              <UploadCloud className="w-3.5 h-3.5 text-[#635BFF]" />
              <span>{uploadingJd ? 'Reading...' : 'Upload JD File'}</span>
              <input type="file" accept=".pdf,.docx,.txt" onChange={handleJdFileUpload} className="hidden" />
            </label>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#171B2D] dark:text-slate-300 mb-1.5">
              Select Resume
            </label>
            <select
              value={selectedResumeId}
              onChange={(e) => setSelectedResumeId(Number(e.target.value))}
              className="w-full px-3.5 py-2.5 text-sm bg-[#F7F8FC] dark:bg-[#0B0E17] border border-[#171B2D]/[0.12] dark:border-white/[0.12] rounded-xl text-[#171B2D] dark:text-white"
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
              <label className="block text-xs font-semibold text-[#171B2D] dark:text-slate-300 mb-1.5">
                Job Title
              </label>
              <input
                type="text"
                required
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                placeholder="e.g., Java Developer"
                className="w-full px-3.5 py-2.5 text-sm bg-[#F7F8FC] dark:bg-[#0B0E17] border border-[#171B2D]/[0.12] dark:border-white/[0.12] rounded-xl text-[#171B2D] dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#171B2D] dark:text-slate-300 mb-1.5">
                Company (optional)
              </label>
              <input
                type="text"
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                placeholder="e.g., Acme Corp"
                className="w-full px-3.5 py-2.5 text-sm bg-[#F7F8FC] dark:bg-[#0B0E17] border border-[#171B2D]/[0.12] dark:border-white/[0.12] rounded-xl text-[#171B2D] dark:text-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#171B2D] dark:text-slate-300 mb-1.5">
              Job Description Text
            </label>
            <textarea
              required
              minLength={30}
              rows={7}
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
              placeholder="Paste required skills, responsibilities, qualifications, or upload a .pdf / .docx / .txt file above..."
              className="w-full px-3.5 py-2.5 text-sm bg-[#F7F8FC] dark:bg-[#0B0E17] border border-[#171B2D]/[0.12] dark:border-white/[0.12] rounded-xl text-[#171B2D] dark:text-white"
            />
          </div>

          <button
            type="submit"
            disabled={submitting || resumes.length === 0}
            className="w-full py-2.5 px-4 text-xs font-semibold text-white bg-gradient-to-r from-[#635BFF] to-[#2563EB] hover:opacity-95 disabled:opacity-50 rounded-xl shadow-sm transition-all"
          >
            {submitting ? 'Evaluating Compatibility...' : 'Run Job Comparison'}
          </button>
        </form>

        {/* Active Match Details */}
        <div className="lg:col-span-7 space-y-6">
          {activeMatch ? (
            <div className="saas-card rounded-2xl p-6 space-y-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs text-[#747B91]">
                    {activeMatch.company || 'Target Posting'} · {activeMatch.resumeTitle || 'Active Resume'}
                  </p>
                  <h2 className="font-display text-xl font-bold text-[#171B2D] dark:text-white mt-0.5">
                    {activeMatch.jobTitle}
                  </h2>
                </div>
                <div className="flex items-center gap-5 shrink-0 text-right">
                  {activeMatch.experienceRelevanceScore !== undefined && (
                    <div>
                      <p className="font-mono text-2xl font-bold text-[#2563EB] tabular-nums">
                        {activeMatch.experienceRelevanceScore}%
                      </p>
                      <p className="text-[11px] text-[#747B91]">Experience Fit</p>
                    </div>
                  )}
                  <div>
                    <p className="font-mono text-3xl font-bold text-[#635BFF] tabular-nums">
                      {activeMatch.compatibilityScore}%
                    </p>
                    <p className="text-[11px] text-[#747B91]">Overall Match</p>
                  </div>
                </div>
              </div>

              <AnimatedProgressBar value={activeMatch.compatibilityScore} color="#635BFF" height="h-2" />

              <p className="text-xs text-[#171B2D] dark:text-slate-300 bg-[#F7F8FC] dark:bg-white/[0.03] border border-[#171B2D]/[0.06] dark:border-white/[0.06] rounded-xl p-3.5 leading-relaxed">
                {activeMatch.explanation}
              </p>

              <div className="grid sm:grid-cols-3 gap-4 text-xs">
                <div className="p-3 rounded-xl bg-[#16A36A]/[0.06] border border-[#16A36A]/20">
                  <p className="font-semibold text-[#16A36A] mb-1.5">
                    Matched Skills ({activeMatch.matchedSkills.length})
                  </p>
                  <p className="text-[#171B2D] dark:text-slate-300 leading-relaxed">
                    {activeMatch.matchedSkills.join(' · ') || 'None'}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-red-50/70 dark:bg-red-950/20 border border-red-200 dark:border-red-900">
                  <p className="font-semibold text-red-700 dark:text-red-400 mb-1.5">
                    Missing Required ({activeMatch.missingRequired.length})
                  </p>
                  <p className="text-[#171B2D] dark:text-slate-300 leading-relaxed">
                    {activeMatch.missingRequired.join(' · ') || 'None'}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-[#F59E0B]/[0.08] border border-[#F59E0B]/25">
                  <p className="font-semibold text-[#B45309] dark:text-[#F59E0B] mb-1.5">
                    Missing Preferred ({activeMatch.missingPreferred.length})
                  </p>
                  <p className="text-[#171B2D] dark:text-slate-300 leading-relaxed">
                    {activeMatch.missingPreferred.join(' · ') || 'None'}
                  </p>
                </div>
              </div>

              <div className="pt-4 border-t border-[#171B2D]/[0.06] dark:border-white/[0.06] text-xs space-y-2.5">
                <p className="text-[#171B2D] dark:text-slate-300">
                  <strong>Experience Alignment:</strong> {activeMatch.experienceAlignment}
                </p>
                {activeMatch.missingKeywords && activeMatch.missingKeywords.length > 0 && (
                  <p className="text-[#747B91] dark:text-slate-400">
                    <strong>Missing Posting Keywords:</strong> {activeMatch.missingKeywords.join(' · ')}
                  </p>
                )}
                <p className="text-[#747B91] dark:text-slate-400">
                  <strong>Top JD Keywords:</strong> {activeMatch.importantKeywords.join(' · ')}
                </p>
                {activeMatch.missingQualifications && activeMatch.missingQualifications.length > 0 && (
                  <div>
                    <p className="font-semibold text-[#B45309] dark:text-[#F59E0B] mb-1">Qualification & Credential Notes:</p>
                    <ul className="list-disc pl-4 text-[#747B91] dark:text-slate-400 space-y-1">
                      {activeMatch.missingQualifications.map((q) => (
                        <li key={q}>{q}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {activeMatch.formattingIssues && activeMatch.formattingIssues.length > 0 && (
                  <div>
                    <p className="font-semibold text-[#171B2D] dark:text-slate-200 mb-1">Formatting Notes:</p>
                    <ul className="list-disc pl-4 text-[#747B91] dark:text-slate-400 space-y-1">
                      {activeMatch.formattingIssues.map((f) => (
                        <li key={f}>{f}</li>
                      ))}
                    </ul>
                  </div>
                )}
                <div>
                  <p className="font-semibold text-[#171B2D] dark:text-slate-200 mb-1">
                    Actionable Suggestions:
                  </p>
                  <ul className="list-disc pl-4 text-[#747B91] dark:text-slate-400 space-y-1">
                    {activeMatch.recommendations.map((rec) => (
                      <li key={rec}>{rec}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          ) : (
            <div className="saas-card rounded-2xl p-10 text-center text-sm text-[#747B91]">
              Paste or upload a job description on the left to inspect compatibility, missing keywords, qualification notes, and tailored suggestions.
            </div>
          )}

          {matches.length > 0 && (
            <div className="saas-card rounded-2xl p-6 space-y-4">
              <h3 className="font-display text-base font-bold text-[#171B2D] dark:text-white">
                Multi-Role Comparison History ({matches.length})
              </h3>
              <div className="h-44">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#747B91' }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#747B91' }} />
                    <Tooltip />
                    <Bar dataKey="score" name="Compatibility %" fill="#635BFF" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="divide-y divide-[#171B2D]/[0.06] dark:divide-white/[0.06] text-xs">
                {matches.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setActiveMatch(m)}
                    className={`w-full py-2.5 px-3 flex items-center justify-between text-left hover:bg-[#F7F8FC] dark:hover:bg-white/[0.03] rounded-xl transition-colors ${
                      activeMatch?.id === m.id ? 'bg-[#635BFF]/[0.08] font-semibold text-[#635BFF]' : 'text-[#171B2D] dark:text-slate-200'
                    }`}
                  >
                    <span>
                      {m.jobTitle} {m.company ? `· ${m.company}` : ''}
                    </span>
                    <span className="font-mono tabular-nums text-[#635BFF]">
                      {m.compatibilityScore}%
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </PageTransition>
  );
}
