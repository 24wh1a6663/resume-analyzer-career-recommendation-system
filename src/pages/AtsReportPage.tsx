import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  FileSearch,
  Info,
  ShieldCheck,
  Sparkles,
  UploadCloud,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';
import { AnimatedProgressBar, CircularScoreGauge, PageTransition } from '../components/AnimatedPrimitives';
import { useToast } from '../components/ToastProvider';

interface ResumeOption {
  id: number;
  title: string;
  version: number;
}

interface AtsReportData {
  resume: {
    id: number;
    title: string;
    fileName: string;
    version: number;
    isScanned: boolean;
  };
  report: {
    overallScore: number;
    atsDisclaimer: string;
    pillars: { name: string; score: number; maxScore: number; explanation: string }[];
    matchedKeywords: string[];
    missingKeywords: string[];
    relevantSkills: string[];
    missingQualifications: string[];
    experienceRelevance: string;
    formattingIssues: { severity: 'high' | 'medium' | 'low'; issue: string; fix: string }[];
    actionableSuggestions: string[];
    readabilityMetrics: {
      wordCount: number;
      bulletCount: number;
      quantifiedMetricsCount: number;
      strongVerbCount: number;
      weakVerbCount: number;
      detectedSections: string[];
      missingSections: string[];
    };
  };
}

export default function AtsReportPage() {
  const { accessToken, refreshSession } = useAuth();
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [resumes, setResumes] = useState<ResumeOption[]>([]);
  const [selectedResumeId, setSelectedResumeId] = useState<number>(Number(searchParams.get('resumeId')) || 0);
  const [jobDescription, setJobDescription] = useState('');
  const [reportData, setReportData] = useState<AtsReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [evaluating, setEvaluating] = useState(false);
  const [uploadingJd, setUploadingJd] = useState(false);

  useEffect(() => {
    if (!accessToken) return;
    apiRequest<{ resumes: ResumeOption[] }>('/api/resumes', {
      token: accessToken,
      onTokenRefresh: refreshSession,
    })
      .then((d) => {
        setResumes(d.resumes);
        if (!selectedResumeId && d.resumes[0]) {
          setSelectedResumeId(d.resumes[0].id);
        } else if (d.resumes.length === 0) {
          setLoading(false);
        }
      })
      .catch(() => setLoading(false));
  }, [accessToken]);

  const fetchReport = async (resumeId: number, jd?: string) => {
    if (!accessToken || !resumeId) return;
    setEvaluating(true);
    try {
      const data = jd && jd.trim().length >= 30
        ? await apiRequest<AtsReportData>('/api/ats/report', {
            method: 'POST',
            body: { resumeId, jobDescription: jd },
            token: accessToken,
            onTokenRefresh: refreshSession,
          })
        : await apiRequest<AtsReportData>(`/api/ats/report/${resumeId}`, {
            token: accessToken,
            onTokenRefresh: refreshSession,
          });
      setReportData(data);
    } catch (err) {
      showToast('Report Unavailable', err instanceof Error ? err.message : 'Unable to compute ATS report.', 'error');
    } finally {
      setLoading(false);
      setEvaluating(false);
    }
  };

  useEffect(() => {
    if (accessToken && selectedResumeId) {
      fetchReport(selectedResumeId);
    }
  }, [accessToken, selectedResumeId]);

  const handleJdUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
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
      showToast('JD Loaded', `Extracted text from ${json.fileName}.`, 'success');
      if (selectedResumeId) {
        await fetchReport(selectedResumeId, json.text);
      }
    } catch (err) {
      showToast('JD Upload Failed', err instanceof Error ? err.message : 'Invalid file.', 'error');
    } finally {
      setUploadingJd(false);
      e.target.value = '';
    }
  };

  return (
    <PageTransition className="space-y-7">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#171B2D] dark:text-white">
            ATS Score & Formatting Report
          </h1>
          <p className="text-sm text-[#747B91] dark:text-slate-400 mt-1">
            Inspect parser readability, section compliance, keyword coverage, and formatting issues transparently.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {resumes.length > 0 && (
            <select
              value={selectedResumeId}
              onChange={(e) => {
                const nextId = Number(e.target.value);
                setSelectedResumeId(nextId);
                setSearchParams({ resumeId: String(nextId) });
              }}
              aria-label="Select resume for ATS report"
              className="px-3.5 py-2.5 text-sm bg-white dark:bg-[#121726] border border-[#171B2D]/[0.12] dark:border-white/[0.12] rounded-xl text-[#171B2D] dark:text-white"
            >
              {resumes.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.title} (v{r.version})
                </option>
              ))}
            </select>
          )}
          <Link
            to={selectedResumeId ? `/resume-builder?resumeId=${selectedResumeId}` : '/resume-builder'}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white bg-gradient-to-r from-[#635BFF] to-[#2563EB] hover:opacity-95 rounded-xl shadow-sm whitespace-nowrap shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Fix Issues in Builder</span>
          </Link>
        </div>
      </div>

      {loading ? (
        <div className="h-80 bg-white dark:bg-[#121726] border border-[#171B2D]/[0.06] rounded-2xl animate-pulse" />
      ) : resumes.length === 0 || !reportData ? (
        <div className="saas-card rounded-2xl p-12 text-center">
          <div className="w-12 h-12 rounded-2xl bg-[#635BFF]/10 text-[#635BFF] flex items-center justify-center mx-auto mb-4">
            <FileSearch className="w-6 h-6" />
          </div>
          <h2 className="font-display text-lg font-bold text-[#171B2D] dark:text-white">
            Upload a resume to run an ATS report
          </h2>
          <p className="text-sm text-[#747B91] mt-1.5 max-w-md mx-auto">
            Upload any PDF or DOCX resume to evaluate parseability, contact structure, section compliance, and keyword fit.
          </p>
          <Link
            to="/resumes/upload"
            className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-gradient-to-r from-[#635BFF] to-[#2563EB] rounded-xl shadow-sm"
          >
            Upload Resume
          </Link>
        </div>
      ) : (
        <>
          {/* Top Overview */}
          <div className="grid lg:grid-cols-12 gap-6">
            <div className="lg:col-span-4 saas-card rounded-2xl p-6 flex flex-col items-center justify-center text-center">
              <p className="text-xs font-semibold text-[#747B91] dark:text-slate-400 mb-4 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#2563EB]" />
                <span>Estimated ATS Readiness</span>
              </p>
              <CircularScoreGauge score={reportData.report.overallScore} />
              <p className="text-xs text-[#747B91] dark:text-slate-400 mt-4 leading-relaxed">
                {reportData.report.atsDisclaimer}
              </p>
            </div>

            <div className="lg:col-span-8 saas-card rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-base font-bold text-[#171B2D] dark:text-white">
                    4-Pillar ATS Scoring Methodology
                  </h2>
                  <p className="text-xs text-[#747B91] dark:text-slate-400">
                    Each pillar contributes up to 25 points (100 points total) based on transparent parsing rules.
                  </p>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                {reportData.report.pillars.map((pillar) => (
                  <div
                    key={pillar.name}
                    className="p-4 rounded-xl bg-[#F7F8FC] dark:bg-white/[0.03] border border-[#171B2D]/[0.06] dark:border-white/[0.06] space-y-2"
                  >
                    <div className="flex items-baseline justify-between">
                      <span className="text-xs font-semibold text-[#171B2D] dark:text-white">{pillar.name}</span>
                      <span className="font-mono text-xs font-bold tabular-nums text-[#635BFF]">
                        {pillar.score} / {pillar.maxScore}
                      </span>
                    </div>
                    <AnimatedProgressBar
                      value={(pillar.score / pillar.maxScore) * 100}
                      color={pillar.score >= 20 ? '#16A36A' : pillar.score >= 12 ? '#2563EB' : '#F59E0B'}
                      height="h-1.5"
                    />
                    <p className="text-[11px] text-[#747B91] dark:text-slate-400 leading-relaxed">{pillar.explanation}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Optional Target Job Description Check */}
          <div className="saas-card rounded-2xl p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-bold text-[#171B2D] dark:text-white">
                  Benchmark Against a Job Description (Optional)
                </h2>
                <p className="text-xs text-[#747B91] dark:text-slate-400">
                  Paste a target job posting or upload a .pdf / .docx / .txt JD file to score tailored keyword and qualification alignment.
                </p>
              </div>
              <label className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#171B2D] dark:text-white bg-[#F7F8FC] dark:bg-white/[0.05] border border-[#171B2D]/12 dark:border-white/12 rounded-xl hover:border-[#635BFF]/40 cursor-pointer whitespace-nowrap shrink-0">
                <UploadCloud className="w-3.5 h-3.5 text-[#635BFF]" />
                <span>{uploadingJd ? 'Extracting JD...' : 'Upload JD File'}</span>
                <input
                  type="file"
                  accept=".pdf,.docx,.txt"
                  onChange={handleJdUpload}
                  className="hidden"
                />
              </label>
            </div>

            <textarea
              rows={4}
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
              placeholder="Paste target job description requirements here (optional, min 30 chars)..."
              className="w-full px-3.5 py-2.5 text-sm bg-[#F7F8FC] dark:bg-[#0B0E17] border border-[#171B2D]/[0.12] dark:border-white/[0.12] rounded-xl text-[#171B2D] dark:text-white"
            />
            <div className="flex flex-wrap items-center justify-end gap-3">
              {jobDescription && (
                <button
                  type="button"
                  onClick={() => {
                    setJobDescription('');
                    fetchReport(selectedResumeId, '');
                  }}
                  className="px-3.5 py-2 text-xs font-medium text-[#747B91] hover:text-[#171B2D] dark:hover:text-white"
                >
                  Reset to Standalone ATS Check
                </button>
              )}
              <button
                type="button"
                disabled={evaluating}
                onClick={() => fetchReport(selectedResumeId, jobDescription)}
                className="px-4 py-2 text-xs font-semibold text-white bg-gradient-to-r from-[#635BFF] to-[#2563EB] hover:opacity-95 disabled:opacity-50 rounded-xl shadow-sm whitespace-nowrap shrink-0"
              >
                {evaluating ? 'Calculating ATS Report...' : 'Update ATS Report'}
              </button>
            </div>
          </div>

          {/* Keywords, Qualifications & Experience Relevance */}
          <div className="grid md:grid-cols-2 gap-6">
            <div className="saas-card rounded-2xl p-6 space-y-4">
              <h2 className="font-display text-base font-bold text-[#171B2D] dark:text-white">
                Keyword & Skill Match
              </h2>
              <div className="space-y-3 text-xs">
                <div className="p-3.5 rounded-xl bg-[#16A36A]/[0.06] border border-[#16A36A]/20">
                  <p className="font-semibold text-[#16A36A] mb-1">
                    Matched Keywords & Relevant Skills ({reportData.report.matchedKeywords.length})
                  </p>
                  <p className="text-[#171B2D] dark:text-slate-300 leading-relaxed">
                    {reportData.report.matchedKeywords.join(' · ') || 'None detected yet'}
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-[#F59E0B]/[0.08] border border-[#F59E0B]/25">
                  <p className="font-semibold text-[#B45309] dark:text-[#F59E0B] mb-1">
                    Missing / Recommended Keywords ({reportData.report.missingKeywords.length})
                  </p>
                  <p className="text-[#171B2D] dark:text-slate-300 leading-relaxed">
                    {reportData.report.missingKeywords.join(' · ') || 'All primary keywords covered'}
                  </p>
                </div>
              </div>

              <div className="pt-2 border-t border-[#171B2D]/[0.06] dark:border-white/[0.06] text-xs">
                <p className="font-semibold text-[#171B2D] dark:text-white mb-1">Experience Relevance</p>
                <p className="text-[#747B91] dark:text-slate-300 leading-relaxed">
                  {reportData.report.experienceRelevance}
                </p>
              </div>
            </div>

            <div className="saas-card rounded-2xl p-6 space-y-4">
              <h2 className="font-display text-base font-bold text-[#171B2D] dark:text-white">
                Formatting & Qualification Audit
              </h2>

              {reportData.report.formattingIssues.length === 0 ? (
                <div className="p-3.5 rounded-xl bg-[#16A36A]/[0.06] border border-[#16A36A]/20 text-xs text-[#16A36A] flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>No structural formatting blockers detected in document extractability.</span>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {reportData.report.formattingIssues.map((item, idx) => (
                    <div
                      key={idx}
                      className="p-3.5 rounded-xl bg-[#F7F8FC] dark:bg-white/[0.03] border border-[#171B2D]/[0.07] dark:border-white/[0.07] text-xs space-y-1"
                    >
                      <p className="font-semibold text-[#171B2D] dark:text-white flex items-center gap-1.5">
                        <AlertTriangle
                          className={`w-3.5 h-3.5 shrink-0 ${
                            item.severity === 'high' ? 'text-red-600' : 'text-[#F59E0B]'
                          }`}
                        />
                        <span>{item.issue}</span>
                      </p>
                      <p className="text-[#747B91] dark:text-slate-400">
                        <strong>Fix:</strong> {item.fix}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {reportData.report.missingQualifications.length > 0 && (
                <div className="pt-2 border-t border-[#171B2D]/[0.06] dark:border-white/[0.06] text-xs space-y-1.5">
                  <p className="font-semibold text-[#171B2D] dark:text-white">
                    Missing Qualifications / Sections
                  </p>
                  <ul className="list-disc pl-4 text-[#747B91] dark:text-slate-400 space-y-1">
                    {reportData.report.missingQualifications.map((q) => (
                      <li key={q}>{q}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>

          {/* Actionable Suggestions */}
          <div className="saas-card rounded-2xl p-6">
            <h2 className="font-display text-base font-bold text-[#171B2D] dark:text-white mb-3 flex items-center gap-2">
              <Info className="w-4 h-4 text-[#635BFF]" />
              <span>Prioritized Actionable Suggestions</span>
            </h2>
            {reportData.report.actionableSuggestions.length === 0 ? (
              <p className="text-xs text-[#16A36A]">Your resume satisfies all core ATS hygiene checks.</p>
            ) : (
              <ul className="list-disc pl-5 space-y-2 text-xs text-[#747B91] dark:text-slate-300">
                {reportData.report.actionableSuggestions.map((sug) => (
                  <li key={sug}>{sug}</li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </PageTransition>
  );
}
