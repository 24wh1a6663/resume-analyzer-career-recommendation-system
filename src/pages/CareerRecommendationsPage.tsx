import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  Award,
  Briefcase,
  CheckCircle2,
  ChevronRight,
  Compass,
  DollarSign,
  ExternalLink,
  GraduationCap,
  Layers,
  SlidersHorizontal,
  Sparkles,
  TrendingUp,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';
import { AnimatedProgressBar, PageTransition } from '../components/AnimatedPrimitives';
import { useToast } from '../components/ToastProvider';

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
  learningResources?: { label: string; url: string }[];
  matchPercentage: number;
  matchingSkills: string[];
  missingSkills: string[];
  scoreBreakdown: {
    weightedSkillScore: number;
    semanticSimilarityScore: number;
    preferenceBoost: number;
    profileEvidenceBoost?: number;
  };
  explanation: string;
  certifications: { id: number; title: string; provider: string; level: string; url: string }[];
}

const TOP_ACCENTS = [
  {
    color: '#635BFF',
    wash: 'from-[#635BFF]/[0.08] to-transparent',
    iconBg: 'bg-[#635BFF]/12 text-[#635BFF]',
    badgeBg: 'bg-[#635BFF]/10 text-[#635BFF]',
    hoverBorder: 'hover:border-[#635BFF]/45',
  },
  {
    color: '#2563EB',
    wash: 'from-[#2563EB]/[0.08] to-transparent',
    iconBg: 'bg-[#2563EB]/12 text-[#2563EB]',
    badgeBg: 'bg-[#2563EB]/10 text-[#2563EB]',
    hoverBorder: 'hover:border-[#2563EB]/45',
  },
  {
    color: '#0EA5E9',
    wash: 'from-[#0EA5E9]/[0.08] to-transparent',
    iconBg: 'bg-[#0EA5E9]/12 text-[#0EA5E9]',
    badgeBg: 'bg-[#0EA5E9]/10 text-[#0EA5E9]',
    hoverBorder: 'hover:border-[#0EA5E9]/45',
  },
  {
    color: '#16A36A',
    wash: 'from-[#16A36A]/[0.08] to-transparent',
    iconBg: 'bg-[#16A36A]/12 text-[#16A36A]',
    badgeBg: 'bg-[#16A36A]/10 text-[#16A36A]',
    hoverBorder: 'hover:border-[#16A36A]/45',
  },
  {
    color: '#8B5CF6',
    wash: 'from-[#8B5CF6]/[0.08] to-transparent',
    iconBg: 'bg-[#8B5CF6]/12 text-[#8B5CF6]',
    badgeBg: 'bg-[#8B5CF6]/10 text-[#8B5CF6]',
    hoverBorder: 'hover:border-[#8B5CF6]/45',
  },
];

export default function CareerRecommendationsPage() {
  const { accessToken, refreshSession } = useAuth();
  const { showToast } = useToast();
  const [recs, setRecs] = useState<Recommendation[]>([]);
  const [resumeTitle, setResumeTitle] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [interestsInput, setInterestsInput] = useState('');
  const [targetRolesInput, setTargetRolesInput] = useState('');
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [selectedRole, setSelectedRole] = useState<Recommendation | null>(null);
  const [showAllRoles, setShowAllRoles] = useState(false);

  const loadRecommendations = async () => {
    if (!accessToken) return;
    setLoading(true);
    setError('');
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
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load career recommendations.');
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
      await loadRecommendations();
      showToast('Rankings Recalculated', 'Career recommendations updated using your preferences.', 'success');
    } catch (err) {
      showToast(
        'Update Failed',
        err instanceof Error ? err.message : 'Could not update career preferences.',
        'error'
      );
    } finally {
      setSavingPrefs(false);
    }
  };

  const topFive = recs.slice(0, 5);
  const remainingRoles = recs.slice(5);

  return (
    <PageTransition className="space-y-7">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#171B2D] dark:text-white">
            Career Path Recommendations
          </h1>
          <p className="text-sm text-[#747B91] dark:text-slate-400 mt-1">
            Ranked via weighted skill overlap, semantic TF-IDF alignment, and your target domain preferences
            {resumeTitle ? ` · Active resume: ${resumeTitle}` : ''}.
          </p>
        </div>
        {recs.length > 0 && (
          <Link
            to="/learning-roadmap"
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#171B2D] dark:text-white bg-white dark:bg-[#121726] border border-[#171B2D]/[0.1] dark:border-white/[0.1] rounded-xl hover:border-[#635BFF]/40 transition-colors whitespace-nowrap shrink-0"
          >
            <span>Open Learning Roadmaps</span>
            <ArrowRight className="w-3.5 h-3.5 text-[#635BFF]" />
          </Link>
        )}
      </div>

      {/* Preferences Tuning Form */}
      <form onSubmit={updatePreferences} className="saas-card rounded-2xl p-6">
        <div className="flex items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#635BFF]/10 text-[#635BFF] flex items-center justify-center">
              <SlidersHorizontal className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-display text-sm font-bold text-[#171B2D] dark:text-white">
                Tune Career Preferences & Domains
              </h2>
              <p className="text-xs text-[#747B91] dark:text-slate-400">
                Adjusting target roles or interests applies transparent weighting boosts across all matches.
              </p>
            </div>
          </div>
        </div>

        <div className="grid md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#171B2D] dark:text-slate-200 mb-1.5">
              Target Roles (comma-separated)
            </label>
            <input
              type="text"
              value={targetRolesInput}
              onChange={(e) => setTargetRolesInput(e.target.value)}
              placeholder="e.g., Full Stack Developer, AI Engineer"
              className="w-full px-3.5 py-2.5 text-sm bg-[#F7F8FC] dark:bg-[#0B0E17] border border-[#171B2D]/[0.12] dark:border-white/[0.12] rounded-xl text-[#171B2D] dark:text-white focus:bg-white dark:focus:bg-[#121726]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#171B2D] dark:text-slate-200 mb-1.5">
              Technical Interests & Domains (comma-separated)
            </label>
            <input
              type="text"
              value={interestsInput}
              onChange={(e) => setInterestsInput(e.target.value)}
              placeholder="e.g., Cloud, Distributed Systems, NLP"
              className="w-full px-3.5 py-2.5 text-sm bg-[#F7F8FC] dark:bg-[#0B0E17] border border-[#171B2D]/[0.12] dark:border-white/[0.12] rounded-xl text-[#171B2D] dark:text-white focus:bg-white dark:focus:bg-[#121726]"
            />
          </div>
        </div>

        <div className="mt-4 flex items-center justify-end">
          <button
            type="submit"
            disabled={savingPrefs}
            className="px-5 py-2.5 text-xs font-semibold text-white bg-gradient-to-r from-[#635BFF] to-[#2563EB] hover:opacity-95 disabled:opacity-60 rounded-xl shadow-sm transition-all whitespace-nowrap shrink-0"
          >
            {savingPrefs ? 'Recalculating Matches...' : 'Update & Recalculate'}
          </button>
        </div>
      </form>

      {error && (
        <div className="p-4 rounded-2xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid md:grid-cols-2 gap-5">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-60 bg-white dark:bg-[#121726] border border-[#171B2D]/[0.06] rounded-2xl animate-pulse"
            />
          ))}
        </div>
      ) : recs.length === 0 ? (
        <div className="saas-card rounded-2xl p-12 text-center">
          <div className="w-12 h-12 rounded-2xl bg-[#635BFF]/10 text-[#635BFF] flex items-center justify-center mx-auto mb-4">
            <Compass className="w-6 h-6" />
          </div>
          <h2 className="font-display text-lg font-bold text-[#171B2D] dark:text-white">
            Upload a resume to unlock career recommendations
          </h2>
          <p className="text-sm text-[#747B91] dark:text-slate-400 mt-1.5 max-w-md mx-auto">
            Once your resume is analyzed, we benchmark your skill inventory against 15 engineering, data, cloud, and security roles.
          </p>
          <Link
            to="/resumes/upload"
            className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-gradient-to-r from-[#635BFF] to-[#2563EB] rounded-xl shadow-sm"
          >
            <span>Upload Resume</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      ) : (
        <>
          {/* Top 5 Recommended Roles */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-base font-bold text-[#171B2D] dark:text-white">
                  Top 5 Recommended Career Roles
                </h2>
                <p className="text-xs text-[#747B91] dark:text-slate-400">
                  Select any role card to inspect detailed salary benchmarks, score breakdowns, certifications, and projects
                </p>
              </div>
            </div>

            <div className="grid md:grid-cols-2 gap-5">
              {topFive.map((rec, index) => {
                const accent = TOP_ACCENTS[index % TOP_ACCENTS.length];
                return (
                  <motion.div
                    key={rec.roleId}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.22, delay: index * 0.05 }}
                    whileHover={{ y: -3 }}
                    onClick={() => setSelectedRole(rec)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedRole(rec);
                      }
                    }}
                    role="button"
                    tabIndex={0}
                    className={`saas-card rounded-2xl p-6 relative overflow-hidden cursor-pointer transition-all text-left flex flex-col justify-between ${accent.hoverBorder} ${
                      index === 0 ? 'md:col-span-2' : ''
                    }`}
                  >
                    <div
                      aria-hidden="true"
                      className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${accent.wash}`}
                    />
                    <div className="relative space-y-4">
                      {/* Card Header */}
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex items-start gap-3.5 min-w-0">
                          <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${accent.iconBg}`}>
                            <Briefcase className="w-5 h-5" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={`text-[11px] font-semibold px-2 py-0.5 rounded-md ${accent.badgeBg}`}
                              >
                                #{index + 1} Match
                              </span>
                              <span className="text-xs text-[#747B91] dark:text-slate-400 truncate">
                                {rec.category} · {rec.avgSalaryRange}
                              </span>
                            </div>
                            <h3 className="font-display text-lg font-bold text-[#171B2D] dark:text-white mt-1">
                              {rec.title}
                            </h3>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <p
                            className="font-mono text-2xl sm:text-3xl font-bold tabular-nums"
                            style={{ color: accent.color }}
                          >
                            {rec.matchPercentage}%
                          </p>
                          <p className="text-[11px] text-[#747B91] dark:text-slate-400">Role Fit</p>
                        </div>
                      </div>

                      {/* Animated Progress Bar */}
                      <AnimatedProgressBar value={rec.matchPercentage} color={accent.color} height="h-2" />

                      {/* Short Description */}
                      <p className="text-xs sm:text-sm text-[#747B91] dark:text-slate-300 leading-relaxed line-clamp-2">
                        {rec.description}
                      </p>

                      {/* Matching & Missing Skills */}
                      <div className="grid sm:grid-cols-2 gap-4 pt-1 text-xs">
                        <div>
                          <p className="text-[11px] font-semibold text-[#16A36A] mb-1">
                            Owned Matching Skills ({rec.matchingSkills.length})
                          </p>
                          <p className="text-[#171B2D] dark:text-slate-200 leading-relaxed">
                            {rec.matchingSkills.length === 0
                              ? 'None matched yet'
                              : rec.matchingSkills.slice(0, 6).join(' · ') +
                                (rec.matchingSkills.length > 6 ? ` (+${rec.matchingSkills.length - 6} more)` : '')}
                          </p>
                        </div>

                        <div>
                          <p className="text-[11px] font-semibold text-[#B45309] dark:text-[#F59E0B] mb-1">
                            Missing Skills to Learn ({rec.missingSkills.length})
                          </p>
                          <p className="text-[#747B91] dark:text-slate-300 leading-relaxed">
                            {rec.missingSkills.length === 0
                              ? 'All benchmark skills covered'
                              : rec.missingSkills.slice(0, 6).join(' · ') +
                                (rec.missingSkills.length > 6 ? ` (+${rec.missingSkills.length - 6} more)` : '')}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="relative mt-5 pt-4 border-t border-[#171B2D]/[0.06] dark:border-white/[0.06] flex items-center justify-between text-xs">
                      <span className="text-[#747B91] dark:text-slate-400">
                        {rec.experienceExpectations}
                      </span>
                      <span
                        className="inline-flex items-center gap-1 font-semibold"
                        style={{ color: accent.color }}
                      >
                        <span>Inspect Role Details</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </div>

          {/* Remaining Roles (6–15) */}
          {remainingRoles.length > 0 && (
            <div className="saas-card rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-base font-bold text-[#171B2D] dark:text-white">
                    Additional Career Benchmarks ({remainingRoles.length})
                  </h2>
                  <p className="text-xs text-[#747B91] dark:text-slate-400">
                    Explore adjacent roles ranked #6 through #{recs.length}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAllRoles((s) => !s)}
                  className="px-3.5 py-2 text-xs font-semibold text-[#635BFF] bg-[#635BFF]/10 hover:bg-[#635BFF]/15 rounded-xl transition-colors"
                >
                  {showAllRoles ? 'Collapse List' : `Show All ${remainingRoles.length} Roles`}
                </button>
              </div>

              {showAllRoles && (
                <div className="divide-y divide-[#171B2D]/[0.06] dark:divide-white/[0.06]">
                  {remainingRoles.map((rec, idx) => (
                    <button
                      key={rec.roleId}
                      type="button"
                      onClick={() => setSelectedRole(rec)}
                      className="w-full py-3.5 px-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-left hover:bg-[#F7F8FC] dark:hover:bg-white/[0.02] rounded-xl transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs text-[#747B91]">#{idx + 6}</span>
                          <span className="text-sm font-semibold text-[#171B2D] dark:text-white">{rec.title}</span>
                          <span className="text-xs text-[#747B91]">· {rec.category}</span>
                        </div>
                        <p className="text-xs text-[#747B91] dark:text-slate-400 mt-0.5 truncate max-w-2xl">
                          {rec.matchingSkills.length} matching · {rec.missingSkills.length} to learn · {rec.avgSalaryRange}
                        </p>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className="font-mono text-sm font-bold text-[#171B2D] dark:text-white tabular-nums">
                          {rec.matchPercentage}%
                        </span>
                        <ChevronRight className="w-4 h-4 text-[#747B91]" />
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* Detailed Career Information Slide-Over Panel */}
      <AnimatePresence>
        {selectedRole && (
          <div className="fixed inset-0 z-50 flex justify-end">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedRole(null)}
              className="fixed inset-0 bg-[#171B2D]/40 backdrop-blur-xs"
            />
            <motion.aside
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 30, stiffness: 320 }}
              className="relative z-10 w-full max-w-xl bg-white dark:bg-[#121726] h-full overflow-y-auto shadow-2xl border-l border-[#171B2D]/[0.08] dark:border-white/[0.08] flex flex-col justify-between"
            >
              <div className="p-6 sm:p-8 space-y-6">
                {/* Drawer Header */}
                <div className="flex items-start justify-between gap-4 border-b border-[#171B2D]/[0.08] dark:border-white/[0.08] pb-5">
                  <div>
                    <span className="inline-block text-[11px] font-semibold px-2.5 py-0.5 rounded-md bg-[#635BFF]/10 text-[#635BFF] mb-2">
                      {selectedRole.category}
                    </span>
                    <h2 className="font-display text-2xl font-bold text-[#171B2D] dark:text-white">
                      {selectedRole.title}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedRole(null)}
                    aria-label="Close role details"
                    className="p-2 rounded-xl text-[#747B91] hover:text-[#171B2D] dark:hover:text-white hover:bg-[#F7F8FC] dark:hover:bg-white/[0.05]"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* Match Percentage & Transparent Score Breakdown */}
                <div className="p-5 rounded-2xl bg-[#F7F8FC] dark:bg-white/[0.03] border border-[#171B2D]/[0.07] dark:border-white/[0.07] space-y-3">
                  <div className="flex items-baseline justify-between">
                    <span className="text-xs font-semibold text-[#747B91] dark:text-slate-400">
                      Overall Role Compatibility
                    </span>
                    <span className="font-mono text-3xl font-bold text-[#635BFF] tabular-nums">
                      {selectedRole.matchPercentage}%
                    </span>
                  </div>
                  <AnimatedProgressBar value={selectedRole.matchPercentage} color="#635BFF" height="h-2.5" />
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 text-xs">
                    <div className="p-2.5 rounded-xl bg-white dark:bg-[#121726] border border-[#171B2D]/[0.06] dark:border-white/[0.06]">
                      <p className="text-[11px] text-[#747B91]">Skill Overlap</p>
                      <p className="font-mono font-bold text-[#171B2D] dark:text-white mt-0.5 tabular-nums">
                        {selectedRole.scoreBreakdown.weightedSkillScore} / 70
                      </p>
                    </div>
                    <div className="p-2.5 rounded-xl bg-white dark:bg-[#121726] border border-[#171B2D]/[0.06] dark:border-white/[0.06]">
                      <p className="text-[11px] text-[#747B91]">Semantic Fit</p>
                      <p className="font-mono font-bold text-[#171B2D] dark:text-white mt-0.5 tabular-nums">
                        {selectedRole.scoreBreakdown.semanticSimilarityScore} / 24
                      </p>
                    </div>
                    <div className="p-2.5 rounded-xl bg-white dark:bg-[#121726] border border-[#171B2D]/[0.06] dark:border-white/[0.06]">
                      <p className="text-[11px] text-[#747B91]">Edu & Projects</p>
                      <p className="font-mono font-bold text-[#2563EB] mt-0.5 tabular-nums">
                        +{selectedRole.scoreBreakdown.profileEvidenceBoost ?? 0}
                      </p>
                    </div>
                    <div className="p-2.5 rounded-xl bg-white dark:bg-[#121726] border border-[#171B2D]/[0.06] dark:border-white/[0.06]">
                      <p className="text-[11px] text-[#747B91]">Preferences</p>
                      <p className="font-mono font-bold text-[#16A36A] mt-0.5 tabular-nums">
                        +{selectedRole.scoreBreakdown.preferenceBoost}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Description & Why Recommended */}
                <div className="space-y-3">
                  <p className="text-sm text-[#171B2D] dark:text-slate-200 leading-relaxed">
                    {selectedRole.description}
                  </p>
                  <div className="p-4 rounded-xl bg-[#635BFF]/[0.05] border border-[#635BFF]/15 text-xs text-[#171B2D] dark:text-slate-200 leading-relaxed">
                    <div className="flex items-center gap-1.5 font-semibold text-[#635BFF] mb-1">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Why Recommended</span>
                    </div>
                    {selectedRole.explanation}
                  </div>
                </div>

                {/* Role Metadata Cards */}
                <div className="grid sm:grid-cols-2 gap-3 text-xs">
                  <div className="p-3.5 rounded-xl border border-[#171B2D]/[0.07] dark:border-white/[0.07]">
                    <div className="flex items-center gap-1.5 text-[#747B91] mb-1">
                      <DollarSign className="w-3.5 h-3.5 text-[#16A36A]" />
                      <span className="font-semibold">Compensation Range</span>
                    </div>
                    <p className="font-mono font-semibold text-[#171B2D] dark:text-white">
                      {selectedRole.avgSalaryRange}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-xl border border-[#171B2D]/[0.07] dark:border-white/[0.07]">
                    <div className="flex items-center gap-1.5 text-[#747B91] mb-1">
                      <TrendingUp className="w-3.5 h-3.5 text-[#2563EB]" />
                      <span className="font-semibold">Growth Outlook</span>
                    </div>
                    <p className="text-[#171B2D] dark:text-white">{selectedRole.growthOutlook}</p>
                  </div>
                </div>

                {/* Skills Breakdown */}
                <div className="space-y-4">
                  <div>
                    <h3 className="text-xs font-semibold text-[#16A36A] mb-2">
                      Verified Matching Skills ({selectedRole.matchingSkills.length})
                    </h3>
                    <div className="flex flex-wrap gap-1.5">
                      {selectedRole.matchingSkills.length > 0 ? (
                        selectedRole.matchingSkills.map((sk) => (
                          <span
                            key={sk}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-lg bg-[#16A36A]/10 text-[#16A36A]"
                          >
                            <CheckCircle2 className="w-3 h-3" />
                            <span>{sk}</span>
                          </span>
                        ))
                      ) : (
                        <span className="text-xs text-[#747B91]">No benchmark skills matched yet.</span>
                      )}
                    </div>
                  </div>

                  <div>
                    <h3 className="text-xs font-semibold text-[#B45309] dark:text-[#F59E0B] mb-2">
                      Missing Skills to Learn ({selectedRole.missingSkills.length})
                    </h3>
                    <div className="flex flex-wrap gap-1.5">
                      {selectedRole.missingSkills.length > 0 ? (
                        selectedRole.missingSkills.map((sk) => (
                          <span
                            key={sk}
                            className="px-2.5 py-1 text-xs font-medium rounded-lg bg-[#F59E0B]/10 text-[#B45309] dark:text-[#F59E0B] border border-[#F59E0B]/20"
                          >
                            {sk}
                          </span>
                        ))
                      ) : (
                        <span className="text-xs text-[#16A36A]">You satisfy all benchmark skills for this role.</span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Qualifications & Sample Projects */}
                {selectedRole.qualifications.length > 0 && (
                  <div>
                    <h3 className="text-xs font-semibold text-[#171B2D] dark:text-white mb-2 flex items-center gap-1.5">
                      <GraduationCap className="w-3.5 h-3.5 text-[#635BFF]" />
                      <span>Typical Qualifications & Experience</span>
                    </h3>
                    <p className="text-xs text-[#747B91] dark:text-slate-400 mb-2">
                      {selectedRole.experienceExpectations}
                    </p>
                    <ul className="space-y-1.5 text-xs text-[#747B91] dark:text-slate-300 list-disc pl-4">
                      {selectedRole.qualifications.map((q) => (
                        <li key={q}>{q}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {selectedRole.sampleProjects.length > 0 && (
                  <div>
                    <h3 className="text-xs font-semibold text-[#171B2D] dark:text-white mb-2 flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5 text-[#2563EB]" />
                      <span>Portfolio Projects That Stand Out</span>
                    </h3>
                    <ul className="space-y-1.5 text-xs text-[#747B91] dark:text-slate-300 list-disc pl-4">
                      {selectedRole.sampleProjects.map((p) => (
                        <li key={p}>{p}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {selectedRole.learningResources && selectedRole.learningResources.length > 0 && (
                  <div>
                    <h3 className="text-xs font-semibold text-[#171B2D] dark:text-white mb-2">
                      Recommended Learning Resources
                    </h3>
                    <div className="space-y-1.5">
                      {selectedRole.learningResources.map((res) => (
                        <a
                          key={res.url}
                          href={res.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center justify-between text-xs text-[#635BFF] hover:underline py-1"
                        >
                          <span>{res.label}</span>
                          <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                        </a>
                      ))}
                    </div>
                  </div>
                )}

                {selectedRole.certifications.length > 0 && (
                  <div>
                    <h3 className="text-xs font-semibold text-[#171B2D] dark:text-white mb-2 flex items-center gap-1.5">
                      <Award className="w-3.5 h-3.5 text-[#16A36A]" />
                      <span>Recommended Certifications</span>
                    </h3>
                    <div className="space-y-2">
                      {selectedRole.certifications.map((cert) => (
                        <a
                          key={cert.id}
                          href={cert.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-3 rounded-xl border border-[#171B2D]/[0.08] dark:border-white/[0.08] hover:border-[#635BFF]/40 flex items-center justify-between gap-3 transition-colors"
                        >
                          <div>
                            <p className="text-xs font-semibold text-[#171B2D] dark:text-white">{cert.title}</p>
                            <p className="text-[11px] text-[#747B91]">
                              {cert.provider} · {cert.level}
                            </p>
                          </div>
                          <ExternalLink className="w-3.5 h-3.5 text-[#635BFF] shrink-0" />
                        </a>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Sticky Drawer Footer */}
              <div className="sticky bottom-0 p-5 bg-white/95 dark:bg-[#121726]/95 backdrop-blur-md border-t border-[#171B2D]/[0.08] dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setSelectedRole(null)}
                  className="px-4 py-2.5 text-xs font-medium text-[#747B91] hover:text-[#171B2D] dark:hover:text-white"
                >
                  Close Panel
                </button>
                <div className="flex items-center gap-2.5">
                  <Link
                    to={`/skill-gaps?roleId=${selectedRole.roleId}`}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white bg-gradient-to-r from-[#635BFF] to-[#2563EB] rounded-xl shadow-sm hover:opacity-95"
                  >
                    <span>Analyze Skill Gaps</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </PageTransition>
  );
}
