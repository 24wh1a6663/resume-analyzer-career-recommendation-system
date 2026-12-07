import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertTriangle, Check, Info, RefreshCw, X } from 'lucide-react';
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
    readabilityMetrics: {
      wordCount: number;
      bulletCount: number;
      quantifiedMetricsCount: number;
      strongVerbCount: number;
      weakVerbCount: number;
      detectedSections: string[];
    };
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

export default function ResumeAnalysisPage() {
  const { id } = useParams();
  const { accessToken, refreshSession } = useAuth();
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
  };

  if (loading) {
    return <div className="h-96 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl animate-pulse" />;
  }

  if (error || !data || !data.analysis) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-red-200 dark:border-red-900 rounded-xl p-6 text-sm text-red-700">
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

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">{data.resume.title}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 font-mono">
            {data.resume.file_name} · Version {data.resume.version} · {data.analysis.aiPowered ? 'NLP + Gemini Verified' : 'Deterministic NLP Pipeline'}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={rerun}
            disabled={rerunning}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${rerunning ? 'animate-spin' : ''}`} />
            <span>Re-run Analysis</span>
          </button>
          <Link
            to={`/resume-builder?resumeId=${data.resume.id}`}
            className="px-4 py-2 text-xs font-medium text-white bg-blue-800 hover:bg-blue-900 rounded-lg"
          >
            Improve & Export Resume
          </Link>
        </div>
      </div>

      {/* Scores & Readability Summary */}
      <div className="grid md:grid-cols-3 gap-6">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Overall Resume Quality Score</p>
          <p className="font-mono text-4xl font-bold text-slate-900 dark:text-white mt-2 tabular-nums">
            {data.analysis.qualityScore}
            <span className="text-base font-normal text-slate-400"> / 100</span>
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-3">
            Weighted across 10 structural, contact, impact, and readability criteria.
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">ATS Compatibility Indicator</p>
          <p className="font-mono text-4xl font-bold text-slate-900 dark:text-white mt-2 tabular-nums">
            {data.analysis.atsScore}
            <span className="text-base font-normal text-slate-400"> / 100</span>
          </p>
          <p className="text-xs text-amber-700 dark:text-amber-400 mt-3 flex items-start gap-1.5">
            <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <span>{data.analysis.atsDisclaimer}</span>
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-2.5 text-xs">
          <p className="font-medium text-slate-900 dark:text-white">Readability & Content Signals</p>
          <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
            <span className="text-slate-500">Word Count</span>
            <span className="font-mono tabular-nums">{data.analysis.readabilityMetrics.wordCount}</span>
          </div>
          <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
            <span className="text-slate-500">Quantified Metrics</span>
            <span className="font-mono tabular-nums">{data.analysis.readabilityMetrics.quantifiedMetricsCount}</span>
          </div>
          <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
            <span className="text-slate-500">Strong Action Verbs</span>
            <span className="font-mono tabular-nums">{data.analysis.readabilityMetrics.strongVerbCount}</span>
          </div>
          <div className="flex justify-between py-1">
            <span className="text-slate-500">Detected Sections</span>
            <span className="font-mono tabular-nums">{data.analysis.readabilityMetrics.detectedSections.length}</span>
          </div>
        </div>
      </div>

      {/* 10-Dimension Chart & Categorized Skills */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white mb-4">
            10-Dimension Quality Breakdown
          </h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} layout="vertical" margin={{ left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 11 }} />
                <YAxis type="category" dataKey="metric" width={130} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="score" fill="#1E40AF" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white mb-4">
            Normalized Skill Extraction ({data.skills.length})
          </h2>
          {Object.keys(groupedSkills).length === 0 ? (
            <p className="text-sm text-slate-500">No standardized skills detected in this document.</p>
          ) : (
            <div className="space-y-4">
              {Object.entries(groupedSkills).map(([cat, list]) => (
                <div key={cat} className="pb-3 border-b border-slate-100 dark:border-slate-800 last:border-0 last:pb-0">
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">{cat}</p>
                  <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">{list.join(' · ')}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Weakness Diagnostics & Actionable Improvements */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
        <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white mb-4">
          Detected Weaknesses & Improvement Recommendations ({data.suggestions.length})
        </h2>
        {data.suggestions.length === 0 ? (
          <p className="text-sm text-emerald-700 dark:text-emerald-400">
            No major structural or keyword weaknesses detected.
          </p>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {data.suggestions.map((sug) => (
              <div key={sug.id} className="py-5 first:pt-0 last:pb-0">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-medium">
                    <AlertTriangle
                      className={`w-4 h-4 ${
                        sug.priority === 'high'
                          ? 'text-red-600'
                          : sug.priority === 'medium'
                          ? 'text-amber-600'
                          : 'text-slate-500'
                      }`}
                    />
                    <span className="text-slate-900 dark:text-white">{sug.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="uppercase font-mono text-slate-500">{sug.priority} priority</span>
                    <span aria-hidden="true">·</span>
                    <span className="capitalize text-slate-500">Status: {sug.status}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => updateSuggestion(sug.id, sug.status === 'applied' ? 'open' : 'applied')}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium border border-slate-200 dark:border-slate-700 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      <span>{sug.status === 'applied' ? 'Marked Applied' : 'Mark Applied'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => updateSuggestion(sug.id, 'dismissed')}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-500 border border-slate-200 dark:border-slate-700 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>Dismiss</span>
                    </button>
                  </div>
                </div>
                <p className="text-sm font-medium text-slate-900 dark:text-white mt-2">{sug.problem}</p>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                  <strong>Why it matters:</strong> {sug.why_it_matters}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                  <strong>Suggested improvement:</strong> {sug.suggested_improvement}
                </p>
                <p className="text-xs font-mono text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg p-3 mt-2.5">
                  Example: {sug.example_wording}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Extracted Structured Profile Fields */}
      {data.extracted && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Extracted Resume Structure
          </h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs border-b border-slate-100 dark:border-slate-800 pb-4">
            <div>
              <span className="text-slate-500 block">Full Name</span>
              <span className="font-medium text-slate-900 dark:text-white">{data.extracted.fullName || 'Not detected'}</span>
            </div>
            <div>
              <span className="text-slate-500 block">Email</span>
              <span className="font-medium text-slate-900 dark:text-white">{data.extracted.email || 'Not detected'}</span>
            </div>
            <div>
              <span className="text-slate-500 block">Phone</span>
              <span className="font-medium text-slate-900 dark:text-white">{data.extracted.phone || 'Not detected'}</span>
            </div>
            <div>
              <span className="text-slate-500 block">Location</span>
              <span className="font-medium text-slate-900 dark:text-white">{data.extracted.location || 'Not detected'}</span>
            </div>
          </div>

          {data.extracted.summary && (
            <div>
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">Summary</p>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">{data.extracted.summary}</p>
            </div>
          )}

          <div className="grid md:grid-cols-2 gap-6 pt-2">
            <div>
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">Experience</p>
              {data.extracted.experience.length === 0 ? (
                <p className="text-xs text-slate-500">No structured work experience detected.</p>
              ) : (
                <div className="space-y-3">
                  {data.extracted.experience.map((exp, idx) => (
                    <div key={idx} className="text-xs">
                      <p className="font-medium text-slate-900 dark:text-white">
                        {exp.title} {exp.company ? `· ${exp.company}` : ''} {exp.period ? `(${exp.period})` : ''}
                      </p>
                      <ul className="list-disc pl-4 mt-1 space-y-0.5 text-slate-600 dark:text-slate-400">
                        {exp.highlights?.map((h, hi) => <li key={hi}>{h}</li>)}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">Projects & Education</p>
              <div className="space-y-3 text-xs">
                {data.extracted.projects.map((p, idx) => (
                  <div key={idx}>
                    <p className="font-medium text-slate-900 dark:text-white">{p.name}</p>
                    <p className="text-slate-600 dark:text-slate-400">{p.description}</p>
                  </div>
                ))}
                {data.extracted.education.map((e, idx) => (
                  <div key={idx}>
                    <p className="font-medium text-slate-900 dark:text-white">{e.institution}</p>
                    <p className="text-slate-500">{[e.degree, e.field, e.period].filter(Boolean).join(' · ')}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
