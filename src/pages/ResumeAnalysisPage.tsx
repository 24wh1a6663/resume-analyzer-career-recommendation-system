import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  Award,
  Briefcase,
  Check,
  CheckCircle2,
  FolderGit2,
  GraduationCap,
  Info,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react';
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
import { useToast } from '../components/ToastProvider';
import { AnimatedProgressBar, CircularScoreGauge, PageTransition } from '../components/AnimatedPrimitives';

interface AnalysisDetail {
  resume: {
    id: number;
    title: string;
    file_name: string;
    version: number;
    is_scanned: number;
    created_at: string;
  };
  analysis: {
    id: number;
    qualityScore: number;
    atsScore: number;
    atsDisclaimer: string;
    breakdown: Record<string, number>;
    scoringMethodology?: {
      formulaSummary: string;
      dimensions: { dimension: string; score: number; maxScore: number; explanation: string }[];
    } | null;
    readabilityMetrics: {
      wordCount: number;
      bulletCount: number;
      quantifiedMetricsCount: number;
      strongVerbCount: number;
      weakVerbCount: number;
      detectedSections: string[];
      missingSections?: string[];
    };
    recommendedKeywords?: string[];
    weakDescriptions?: { source: string; original: string; issue: string; improvedExample: string }[];
    aiPowered: boolean;
  } | null;
  suggestions: {
    id: number;
    category: string;
    problem: string;
    why_it_matters: string;
    suggested_improvement: string;
    example_wording: string;
    priority: 'high' | 'medium' | 'low';
    status: 'open' | 'applied' | 'dismissed';
  }[];
  skills: { id: number; skill_name: string; category: string }[];
  extracted: {
    fullName: string;
    email: string;
    phone: string;
    location: string;
    summary: string;
    education: { institution: string; degree: string; field: string; period: string }[];
    experience: { company: string; title: string; period: string; highlights: string[] }[];
    projects: { name: string; description: string }[];
    certifications: string[];
    achievements: string[];
    languages: string[];
  } | null;
}

const SOFT_SKILL_CATEGORIES = new Set(['Communication Skills', 'Leadership Skills', 'Analytical Skills']);

export default function ResumeAnalysisPage() {
  const { id } = useParams();
  const { accessToken, refreshSession } = useAuth();
  const { showToast } = useToast();
  const [data, setData] = useState<AnalysisDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [rerunning, setRerunning] = useState(false);
  const [error, setError] = useState('');

  const loadAnalysis = async () => {
    if (!accessToken || !id) return;
    setLoading(true);
    try {
      const res = await apiRequest<AnalysisDetail>(`/api/analysis/${id}`, {
        token: accessToken,
        onTokenRefresh: refreshSession,
      });
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load analysis report');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAnalysis();
  }, [id, accessToken]);

  const rerun = async () => {
    if (!accessToken || !id) return;
    setRerunning(true);
    try {
      await apiRequest(`/api/analysis/${id}`, {
        method: 'POST',
        token: accessToken,
        onTokenRefresh: refreshSession,
      });
      await loadAnalysis();
      showToast('Analysis refreshed', 'Scores and extracted skills updated.', 'success');
    } catch (err) {
      showToast('Re-analysis failed', err instanceof Error ? err.message : 'Please try again.', 'error');
    } finally {
      setRerunning(false);
    }
  };

  const updateSuggestion = async (suggestionId: number, status: 'applied' | 'dismissed' | 'open') => {
    if (!accessToken) return;
    await apiRequest(`/api/analysis/suggestions/${suggestionId}`, {
      method: 'PATCH',
      body: { status },
      token: accessToken,
      onTokenRefresh: refreshSession,
    });
    setData((prev) =>
      prev
        ? {
            ...prev,
            suggestions: prev.suggestions.map((s) => (s.id === suggestionId ? { ...s, status } : s)),
          }
        : prev
    );
    showToast('Suggestion updated', `Marked as ${status}.`, 'success');
  };

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-14 bg-white dark:bg-[#121726] rounded-2xl" />
        <div className="grid md:grid-cols-2 gap-6">
          <div className="h-64 bg-white dark:bg-[#121726] rounded-2xl" />
          <div className="h-64 bg-white dark:bg-[#121726] rounded-2xl" />
        </div>
      </div>
    );
  }

  if (error || !data || !data.analysis) {
    return (
      <div className="saas-card rounded-2xl p-6 text-sm text-red-600">
        {error || 'Analysis data not found.'}
      </div>
    );
  }

  const chartData = Object.entries(data.analysis.breakdown).map(([metric, score]) => ({
    metric: metric.replace(/([A-Z])/g, ' $1').trim(),
    score,
  }));

  const groupedSkills = data.skills.reduce<Record<string, string[]>>((acc, sk) => {
    acc[sk.category] = acc[sk.category] || [];
    acc[sk.category].push(sk.skill_name);
    return acc;
  }, {});

  const technicalSkills = data.skills.filter((s) => !SOFT_SKILL_CATEGORIES.has(s.category));
  const softSkills = data.skills.filter((s) => SOFT_SKILL_CATEGORIES.has(s.category));

  // Derive Strengths & Missing Sections from actual metrics
  const strengths: string[] = [];
  if (data.analysis.readabilityMetrics.strongVerbCount >= 3) {
    strengths.push(`${data.analysis.readabilityMetrics.strongVerbCount} strong action verbs identified across descriptions.`);
  }
  if (data.analysis.readabilityMetrics.quantifiedMetricsCount >= 2) {
    strengths.push(`${data.analysis.readabilityMetrics.quantifiedMetricsCount} quantified achievements/metrics detected.`);
  }
  if (data.skills.length >= 6) {
    strengths.push(`${data.skills.length} normalized technical & domain skills extracted.`);
  }
  if (data.analysis.readabilityMetrics.detectedSections.length >= 4) {
    strengths.push(`Well-organized standard structure (${data.analysis.readabilityMetrics.detectedSections.join(', ')}).`);
  }

  const expectedSections = ['Summary', 'Experience', 'Education', 'Skills', 'Projects', 'Certifications'];
  const missingSections = expectedSections.filter(
    (sec) => !data.analysis!.readabilityMetrics.detectedSections.includes(sec)
  );

  return (
    <PageTransition className="space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#171B2D] dark:text-white">{data.resume.title}</h1>
          <p className="text-xs text-[#747B91] dark:text-slate-400 mt-1 font-mono">
            {data.resume.file_name} · Version {data.resume.version} ·{' '}
            {data.analysis.aiPowered ? 'NLP + Gemini Verified' : 'Deterministic NLP Engine'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={rerun}
            disabled={rerunning}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#171B2D] dark:text-white bg-white dark:bg-[#121726] border border-[#171B2D]/10 dark:border-white/10 rounded-xl hover:bg-slate-50 dark:hover:bg-white/5 whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${rerunning ? 'animate-spin' : ''}`} />
            <span>Re-run Analysis</span>
          </button>
          <Link
            to={`/ats-report?resumeId=${data.resume.id}`}
            className="px-3.5 py-2 text-xs font-semibold text-[#635BFF] bg-[#635BFF]/10 hover:bg-[#635BFF]/15 rounded-xl whitespace-nowrap shrink-0"
          >
            Open ATS Report
          </Link>
          <Link
            to={`/resume-builder?resumeId=${data.resume.id}`}
            className="px-4 py-2 text-xs font-semibold text-white bg-gradient-to-r from-[#635BFF] to-[#2563EB] rounded-xl shadow-sm whitespace-nowrap shrink-0"
          >
            Improve & Export Resume
          </Link>
        </div>
      </div>

      {/* A. Resume Score Card & B. ATS Compatibility Card */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 saas-card rounded-2xl p-6 flex flex-col items-center justify-center text-center">
          <p className="text-xs font-semibold text-[#747B91] dark:text-slate-400 mb-4">
            A. Resume Quality Score
          </p>
          <CircularScoreGauge score={data.analysis.qualityScore} />
          <p className="text-xs text-[#747B91] dark:text-slate-400 mt-3 max-w-xs">
            Evaluated across 10 structure, impact, keyword relevance, and readability metrics.
          </p>
        </div>

        <div className="lg:col-span-5 saas-card rounded-2xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <p className="text-xs font-semibold text-[#747B91] dark:text-slate-400">
                B. ATS Compatibility Indicator
              </p>
              <ShieldCheck className="w-4 h-4 text-[#2563EB]" />
            </div>
            <div className="flex items-baseline gap-2 mb-3">
              <span className="font-mono text-4xl font-bold text-[#171B2D] dark:text-white tabular-nums">
                {data.analysis.atsScore}%
              </span>
              <span className="text-xs font-medium text-[#2563EB]">Estimated ATS Readiness</span>
            </div>
            <AnimatedProgressBar value={data.analysis.atsScore} color="#2563EB" height="h-2.5" />
            <p className="mt-4 text-xs text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-900 rounded-xl p-3 flex items-start gap-2">
              <Info className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{data.analysis.atsDisclaimer}</span>
            </p>
          </div>
          <div className="mt-4 pt-4 border-t border-[#171B2D]/[0.06] dark:border-white/[0.06] text-xs text-[#747B91] dark:text-slate-400">
            <strong className="text-[#171B2D] dark:text-white">How to boost ATS fit:</strong> Use standard section headings, selectable PDF/DOCX text, and explicit canonical skill keywords.
          </div>
        </div>

        <div className="lg:col-span-3 saas-card rounded-2xl p-6 space-y-3 text-xs">
          <p className="font-display text-sm font-bold text-[#171B2D] dark:text-white">Content Signals</p>
          <div className="flex justify-between py-1.5 border-b border-[#171B2D]/[0.06] dark:border-white/[0.06]">
            <span className="text-[#747B91]">Word Count</span>
            <span className="font-mono font-semibold tabular-nums">{data.analysis.readabilityMetrics.wordCount}</span>
          </div>
          <div className="flex justify-between py-1.5 border-b border-[#171B2D]/[0.06] dark:border-white/[0.06]">
            <span className="text-[#747B91]">Quantified Metrics</span>
            <span className="font-mono font-semibold tabular-nums">{data.analysis.readabilityMetrics.quantifiedMetricsCount}</span>
          </div>
          <div className="flex justify-between py-1.5 border-b border-[#171B2D]/[0.06] dark:border-white/[0.06]">
            <span className="text-[#747B91]">Strong Action Verbs</span>
            <span className="font-mono font-semibold tabular-nums">{data.analysis.readabilityMetrics.strongVerbCount}</span>
          </div>
          <div className="flex justify-between py-1.5">
            <span className="text-[#747B91]">Sections Found</span>
            <span className="font-mono font-semibold tabular-nums">{data.analysis.readabilityMetrics.detectedSections.length} / 6</span>
          </div>
        </div>
      </div>

      {/* D. Skills Visualization: Skill Badges + Interactive Chart */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 saas-card rounded-2xl p-6">
          <h2 className="font-display text-base font-bold text-[#171B2D] dark:text-white mb-1">
            D. Skills Visualization & Categorized Groups
          </h2>
          <p className="text-xs text-[#747B91] dark:text-slate-400 mb-5">
            {technicalSkills.length} technical · {softSkills.length} analytical & leadership skills
          </p>

          {Object.keys(groupedSkills).length === 0 ? (
            <p className="text-sm text-[#747B91]">No standardized skills detected in this document.</p>
          ) : (
            <div className="space-y-3.5">
              {Object.entries(groupedSkills).map(([cat, list]) => (
                <div key={cat} className="pb-2.5 border-b border-[#171B2D]/[0.05] dark:border-white/[0.05] last:border-0 last:pb-0">
                  <p className="text-xs font-semibold text-[#171B2D] dark:text-slate-200 mb-1">{cat}</p>
                  <p className="text-xs text-[#635BFF] dark:text-[#A5A0FF] font-medium leading-relaxed">
                    {list.join(' · ')}
                  </p>
                </div>
              ))}
            </div>
          )}

          {data.analysis.recommendedKeywords && data.analysis.recommendedKeywords.length > 0 && (
            <div className="mt-5 pt-4 border-t border-[#171B2D]/[0.06] dark:border-white/[0.06]">
              <p className="text-xs font-semibold text-[#171B2D] dark:text-white mb-1">
                Recommended Keywords for Stronger Match Coverage
              </p>
              <p className="text-xs text-[#747B91] dark:text-slate-300 leading-relaxed">
                {data.analysis.recommendedKeywords.join(' · ')}
              </p>
            </div>
          )}
        </div>

        <div className="lg:col-span-6 saas-card rounded-2xl p-6">
          <h2 className="font-display text-base font-bold text-[#171B2D] dark:text-white mb-1">
            10-Dimension Quality Rubric
          </h2>
          <p className="text-xs text-[#747B91] dark:text-slate-400 mb-4">
            Interactive breakdown across each scoring criterion
          </p>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} layout="vertical" margin={{ left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 11, fill: '#747B91' }} />
                <YAxis type="category" dataKey="metric" width={130} tick={{ fontSize: 11, fill: '#171B2D' }} />
                <Tooltip />
                <Bar dataKey="score" name="Score" fill="#635BFF" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          {data.analysis.scoringMethodology && (
            <p className="text-[11px] text-[#747B91] dark:text-slate-400 mt-3 leading-relaxed">
              {data.analysis.scoringMethodology.formulaSummary}
            </p>
          )}
        </div>
      </div>

      {/* C. Extracted Information */}
      {data.extracted && (
        <div className="saas-card rounded-2xl p-6 space-y-6">
          <div>
            <h2 className="font-display text-base font-bold text-[#171B2D] dark:text-white">
              C. Extracted Resume Information
            </h2>
            <p className="text-xs text-[#747B91] dark:text-slate-400 mt-0.5">
              {data.extracted.fullName || 'Candidate'} · {data.extracted.email || 'No email'} · {data.extracted.phone || 'No phone'} · {data.extracted.location || 'No location'}
            </p>
          </div>

          {data.extracted.summary && (
            <div className="p-4 rounded-xl bg-[#F7F8FC] dark:bg-white/[0.03] border border-[#171B2D]/[0.06] dark:border-white/[0.06]">
              <p className="text-xs font-semibold text-[#171B2D] dark:text-white mb-1">Professional Summary</p>
              <p className="text-sm text-[#747B91] dark:text-slate-300 leading-relaxed">{data.extracted.summary}</p>
            </div>
          )}

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 rounded-xl border border-[#171B2D]/[0.07] dark:border-white/[0.07]">
              <p className="text-xs font-semibold text-[#171B2D] dark:text-white flex items-center gap-1.5 mb-2.5">
                <Briefcase className="w-3.5 h-3.5 text-[#635BFF]" />
                <span>Experience ({data.extracted.experience.length})</span>
              </p>
              {data.extracted.experience.length === 0 ? (
                <p className="text-xs text-[#747B91]">Not detected</p>
              ) : (
                <div className="space-y-2.5 text-xs">
                  {data.extracted.experience.map((exp, idx) => (
                    <div key={idx}>
                      <p className="font-semibold text-[#171B2D] dark:text-white">{exp.title || exp.company}</p>
                      <ul className="list-disc pl-4 mt-1 text-[#747B91] space-y-0.5">
                        {exp.highlights?.slice(0, 3).map((h, i) => <li key={i}>{h}</li>)}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="p-4 rounded-xl border border-[#171B2D]/[0.07] dark:border-white/[0.07]">
              <p className="text-xs font-semibold text-[#171B2D] dark:text-white flex items-center gap-1.5 mb-2.5">
                <GraduationCap className="w-3.5 h-3.5 text-[#2563EB]" />
                <span>Education ({data.extracted.education.length})</span>
              </p>
              {data.extracted.education.length === 0 ? (
                <p className="text-xs text-[#747B91]">Not detected</p>
              ) : (
                <div className="space-y-2 text-xs">
                  {data.extracted.education.map((edu, idx) => (
                    <div key={idx}>
                      <p className="font-semibold text-[#171B2D] dark:text-white">{edu.institution}</p>
                      <p className="text-[#747B91]">{[edu.degree, edu.field, edu.period].filter(Boolean).join(' · ')}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="p-4 rounded-xl border border-[#171B2D]/[0.07] dark:border-white/[0.07]">
              <p className="text-xs font-semibold text-[#171B2D] dark:text-white flex items-center gap-1.5 mb-2.5">
                <FolderGit2 className="w-3.5 h-3.5 text-[#16A36A]" />
                <span>Projects ({data.extracted.projects.length})</span>
              </p>
              {data.extracted.projects.length === 0 ? (
                <p className="text-xs text-[#747B91]">Not detected</p>
              ) : (
                <div className="space-y-2 text-xs">
                  {data.extracted.projects.map((p, idx) => (
                    <div key={idx}>
                      <p className="font-semibold text-[#171B2D] dark:text-white">{p.name}</p>
                      <p className="text-[#747B91] line-clamp-2">{p.description}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="p-4 rounded-xl border border-[#171B2D]/[0.07] dark:border-white/[0.07]">
              <p className="text-xs font-semibold text-[#171B2D] dark:text-white flex items-center gap-1.5 mb-2.5">
                <Award className="w-3.5 h-3.5 text-[#F59E0B]" />
                <span>Certifications ({data.extracted.certifications.length})</span>
              </p>
              {data.extracted.certifications.length === 0 ? (
                <p className="text-xs text-[#747B91]">None listed</p>
              ) : (
                <ul className="list-disc pl-4 text-xs text-[#747B91] space-y-1">
                  {data.extracted.certifications.map((c, idx) => <li key={idx}>{c}</li>)}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}

      {/* E. Resume Improvement Section: Strengths, Missing Sections, Weaknesses & Suggestions */}
      <div className="saas-card rounded-2xl p-6 space-y-6">
        <h2 className="font-display text-base font-bold text-[#171B2D] dark:text-white">
          E. Strengths, Missing Sections & Actionable Improvements
        </h2>

        <div className="grid md:grid-cols-2 gap-4">
          <div className="p-4 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-200/70 dark:border-emerald-900">
            <p className="text-xs font-semibold text-[#16A36A] mb-2 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" />
              <span>Detected Strengths</span>
            </p>
            {strengths.length === 0 ? (
              <p className="text-xs text-[#747B91]">Add structured sections and quantified metrics to build strengths.</p>
            ) : (
              <ul className="list-disc pl-4 text-xs text-[#171B2D] dark:text-slate-300 space-y-1">
                {strengths.map((s) => <li key={s}>{s}</li>)}
              </ul>
            )}
          </div>

          <div className="p-4 rounded-xl bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200/70 dark:border-amber-900">
            <p className="text-xs font-semibold text-[#F59E0B] mb-2 flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4" />
              <span>Missing Recommended Sections</span>
            </p>
            {missingSections.length === 0 ? (
              <p className="text-xs text-[#16A36A]">All standard resume sections are present.</p>
            ) : (
              <p className="text-xs text-[#171B2D] dark:text-slate-300">
                Consider adding: <strong>{missingSections.join(' · ')}</strong>
              </p>
            )}
          </div>
        </div>

        {data.analysis.weakDescriptions && data.analysis.weakDescriptions.length > 0 && (
          <div className="space-y-3 pt-2 border-t border-[#171B2D]/[0.06] dark:border-white/[0.06]">
            <h3 className="text-xs font-semibold text-[#171B2D] dark:text-white">
              Weak Bullet / Description Diagnostics ({data.analysis.weakDescriptions.length})
            </h3>
            <div className="grid md:grid-cols-2 gap-3">
              {data.analysis.weakDescriptions.map((wd, idx) => (
                <div
                  key={idx}
                  className="p-3.5 rounded-xl bg-[#F7F8FC] dark:bg-white/[0.03] border border-[#171B2D]/[0.07] dark:border-white/[0.07] text-xs space-y-1.5"
                >
                  <p className="font-semibold text-[#171B2D] dark:text-white">
                    {wd.source} · <span className="font-normal text-[#B45309] dark:text-[#F59E0B]">{wd.issue}</span>
                  </p>
                  <p className="text-[#747B91]">Original: {wd.original}</p>
                  <p className="text-[#16A36A] font-medium">Suggested: {wd.improvedExample}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="divide-y divide-[#171B2D]/[0.07] dark:divide-white/[0.07]">
          {data.suggestions.map((sug) => (
            <div key={sug.id} className="py-5 first:pt-0 last:pb-0">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-medium">
                  <AlertTriangle
                    className={`w-4 h-4 ${
                      sug.priority === 'high'
                        ? 'text-red-600'
                        : sug.priority === 'medium'
                        ? 'text-[#F59E0B]'
                        : 'text-[#747B91]'
                    }`}
                  />
                  <span className="font-semibold text-[#171B2D] dark:text-white">{sug.category}</span>
                  <span aria-hidden="true">·</span>
                  <span className="uppercase font-mono text-[#747B91]">{sug.priority} priority</span>
                  <span aria-hidden="true">·</span>
                  <span className="capitalize text-[#635BFF]">{sug.status}</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => updateSuggestion(sug.id, sug.status === 'applied' ? 'open' : 'applied')}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium border border-[#171B2D]/15 dark:border-white/15 rounded-lg hover:bg-[#F7F8FC] dark:hover:bg-white/5"
                  >
                    <Check className="w-3.5 h-3.5 text-[#16A36A]" />
                    <span>{sug.status === 'applied' ? 'Applied' : 'Mark Applied'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => updateSuggestion(sug.id, 'dismissed')}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#747B91] border border-[#171B2D]/15 dark:border-white/15 rounded-lg hover:bg-[#F7F8FC] dark:hover:bg-white/5"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Dismiss</span>
                  </button>
                </div>
              </div>
              <p className="text-sm font-semibold text-[#171B2D] dark:text-white mt-2">{sug.problem}</p>
              <p className="text-xs text-[#747B91] dark:text-slate-400 mt-1">
                <strong>Why it matters:</strong> {sug.why_it_matters}
              </p>
              <p className="text-xs text-[#747B91] dark:text-slate-400 mt-1">
                <strong>Suggested improvement:</strong> {sug.suggested_improvement}
              </p>
              <p className="text-xs font-mono text-[#171B2D] dark:text-slate-200 bg-[#F7F8FC] dark:bg-[#0B0E17] border border-[#171B2D]/[0.08] dark:border-white/[0.08] rounded-xl p-3 mt-2.5">
                Example: {sug.example_wording}
              </p>
            </div>
          ))}
        </div>
      </div>
    </PageTransition>
  );
}
