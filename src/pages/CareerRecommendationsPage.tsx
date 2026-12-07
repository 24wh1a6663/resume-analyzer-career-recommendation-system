import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Compass, SlidersHorizontal } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';

interface Recommendation {
  roleId: number;
  slug: string;
  title: string;
  category: string;
  description: string;
  avgSalaryRange: string;
  experienceExpectations: string;
  qualifications: string[];
  growthOutlook: string;
  sampleProjects: string[];
  matchPercentage: number;
  matchingSkills: string[];
  missingSkills: string[];
  scoreBreakdown: {
    weightedSkillScore: number;
    semanticSimilarityScore: number;
    preferenceBoost: number;
  };
  explanation: string;
  certifications: { id: number; title: string; provider: string; level: string; url: string }[];
}

export default function CareerRecommendationsPage() {
  const { accessToken, refreshSession } = useAuth();
  const [recs, setRecs] = useState<Recommendation[]>([]);
  const [resumeTitle, setResumeTitle] = useState('');
  const [loading, setLoading] = useState(true);
  const [interestsInput, setInterestsInput] = useState('');
  const [targetRolesInput, setTargetRolesInput] = useState('');
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [prefSaved, setPrefSaved] = useState(false);

  const loadRecommendations = async () => {
    if (!accessToken) return;
    setLoading(true);
    try {
      const [recData, profile] = await Promise.all([
        apiRequest<{ resumeId: number | null; resumeTitle?: string; recommendations: Recommendation[] }>(
          '/api/career/recommendations',
          { token: accessToken, onTokenRefresh: refreshSession }
        ),
        apiRequest<{ targetRoles: string[]; interests: string[] }>('/api/user/profile', {
          token: accessToken,
          onTokenRefresh: refreshSession,
        }),
      ]);
      setRecs(recData.recommendations);
      setResumeTitle(recData.resumeTitle || '');
      setInterestsInput(profile.interests.join(', '));
      setTargetRolesInput(profile.targetRoles.join(', '));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRecommendations();
  }, [accessToken]);

  const updatePreferences = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessToken) return;
    setSavingPrefs(true);
    setPrefSaved(false);
    try {
      await apiRequest('/api/career/preferences', {
        method: 'POST',
        body: {
          interests: interestsInput
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          targetRoles: targetRolesInput
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
        },
        token: accessToken,
        onTokenRefresh: refreshSession,
      });
      setPrefSaved(true);
      await loadRecommendations();
    } finally {
      setSavingPrefs(false);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">Career Path Recommendations</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Ranked using weighted skill benchmarks, TF-IDF semantic similarity, and your stated interests
          {resumeTitle ? ` · Active resume: ${resumeTitle}` : ''}.
        </p>
      </div>

      {/* Career Preferences Form */}
      <form
        onSubmit={updatePreferences}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6"
      >
        <div className="flex items-center gap-2 mb-4">
          <SlidersHorizontal className="w-4 h-4 text-blue-800 dark:text-blue-400" />
          <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
            Tune Career Preferences & Interests
          </h2>
        </div>
        <div className="grid md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Target Roles (comma-separated)
            </label>
            <input
              type="text"
              value={targetRolesInput}
              onChange={(e) => setTargetRolesInput(e.target.value)}
              placeholder="e.g., Full Stack Developer, AI Engineer"
              className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Technical Interests / Domains (comma-separated)
            </label>
            <input
              type="text"
              value={interestsInput}
              onChange={(e) => setInterestsInput(e.target.value)}
              placeholder="e.g., Cloud, Distributed Systems, NLP"
              className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
            />
          </div>
        </div>
        <div className="mt-4 flex items-center justify-between gap-4">
          {prefSaved ? (
            <span className="text-xs text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" /> Preferences updated and rankings recalculated.
            </span>
          ) : (
            <span className="text-xs text-slate-500">Preferences adjust recommendation weighting transparently.</span>
          )}
          <button
            type="submit"
            disabled={savingPrefs}
            className="px-4 py-2 text-xs font-medium text-white bg-blue-800 hover:bg-blue-900 rounded-lg whitespace-nowrap shrink-0"
          >
            {savingPrefs ? 'Recalculating...' : 'Update & Recalculate'}
          </button>
        </div>
      </form>

      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-44 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : recs.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center">
          <Compass className="w-8 h-8 text-slate-400 mx-auto mb-3" />
          <p className="text-sm font-medium text-slate-900 dark:text-white">Upload a resume to generate career recommendations</p>
          <Link to="/resumes/upload" className="mt-4 inline-block px-4 py-2 text-xs font-medium text-white bg-blue-800 rounded-lg">
            Upload Resume
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {recs.map((rec) => (
            <div
              key={rec.roleId}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6"
            >
              <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {rec.category} · {rec.avgSalaryRange}
                  </p>
                  <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white mt-0.5">{rec.title}</h2>
                  <p className="text-sm text-slate-600 dark:text-slate-300 mt-1.5 max-w-3xl">{rec.description}</p>
                </div>
                <div className="shrink-0 text-left md:text-right">
                  <p className="font-mono text-3xl font-bold text-blue-800 dark:text-blue-400 tabular-nums">
                    {rec.matchPercentage}%
                  </p>
                  <p className="text-[11px] font-mono text-slate-500">
                    Skill {rec.scoreBreakdown.weightedSkillScore}/75 · Semantic {rec.scoreBreakdown.semanticSimilarityScore}/25
                    {rec.scoreBreakdown.preferenceBoost > 0 ? ` · Pref +${rec.scoreBreakdown.preferenceBoost}` : ''}
                  </p>
                </div>
              </div>

              <p className="mt-4 text-xs text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg p-3">
                <strong>Why recommended:</strong> {rec.explanation}
              </p>

              <div className="mt-5 grid md:grid-cols-2 gap-4 text-xs">
                <div>
                  <p className="font-semibold text-emerald-700 dark:text-emerald-400 mb-1">
                    Matching Skills ({rec.matchingSkills.length})
                  </p>
                  <p className="text-slate-600 dark:text-slate-400">
                    {rec.matchingSkills.length > 0 ? rec.matchingSkills.join(' · ') : 'None matched yet'}
                  </p>
                </div>
                <div>
                  <p className="font-semibold text-amber-700 dark:text-amber-400 mb-1">
                    Missing Benchmark Skills ({rec.missingSkills.length})
                  </p>
                  <p className="text-slate-600 dark:text-slate-400">
                    {rec.missingSkills.length > 0 ? rec.missingSkills.join(' · ') : 'All benchmark skills present'}
                  </p>
                </div>
              </div>

              <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
                <div className="text-slate-500 dark:text-slate-400 space-y-1">
                  <p>
                    <strong>Experience:</strong> {rec.experienceExpectations}
                  </p>
                  <p>
                    <strong>Outlook:</strong> {rec.growthOutlook}
                  </p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <Link
                    to={`/skill-gaps?roleId=${rec.roleId}`}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
                  >
                    <span>Analyze Skill Gaps</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
