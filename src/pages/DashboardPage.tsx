import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Compass,
  Cpu,
  FileUp,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import {
  Area,
  AreaChart,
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

interface DashboardData {
  stats: {
    totalResumes: number;
    latestQualityScore: number | null;
    latestAtsScore: number | null;
    totalIdentifiedSkills: number;
    savedJobsCount: number;
    jobMatchesCount: number;
    roadmapCompletion: number;
  };
  recentResumes: {
    id: number;
    title: string;
    file_name: string;
    file_type: string;
    version: number;
    created_at: string;
    quality_score: number | null;
    ats_score: number | null;
  }[];
  scoreHistory: { label: string; qualityScore: number; atsScore: number }[];
  skillCategories: { category: string; count: number }[];
  topRecommendations: {
    roleId: number;
    roleTitle: string;
    category: string;
    matchPercentage: number;
    matchingCount: number;
    missingCount: number;
    missingSkills: string[];
  }[];
  roadmaps: { id: number; target_role_title: string; completion_percentage: number; updated_at: string }[];
  nextActions: { title: string; description: string; route: string }[];
}

export default function DashboardPage() {
  const { user, accessToken, refreshSession } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!accessToken) return;
    setLoading(true);
    apiRequest<DashboardData>('/api/user/dashboard', {
      token: accessToken,
      onTokenRefresh: refreshSession,
    })
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load dashboard'))
      .finally(() => setLoading(false));
  }, [accessToken, refreshSession]);

  const formattedDate = new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date());

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-24 bg-white dark:bg-[#121726] rounded-2xl border border-[#171B2D]/[0.06]" />
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-32 bg-white dark:bg-[#121726] rounded-2xl border border-[#171B2D]/[0.06]" />
          ))}
        </div>
        <div className="grid lg:grid-cols-2 gap-6">
          <div className="h-72 bg-white dark:bg-[#121726] rounded-2xl border border-[#171B2D]/[0.06]" />
          <div className="h-72 bg-white dark:bg-[#121726] rounded-2xl border border-[#171B2D]/[0.06]" />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="saas-card rounded-2xl p-6 text-sm text-red-600 dark:text-red-400">
        {error || 'Failed to load dashboard metrics.'}
      </div>
    );
  }

  const statCards = [
    {
      label: 'Resume Score',
      value: data.stats.latestQualityScore !== null ? `${data.stats.latestQualityScore}` : '—',
      suffix: data.stats.latestQualityScore !== null ? '/ 100' : '',
      caption: data.stats.totalResumes > 0 ? `Across ${data.stats.totalResumes} uploaded version(s)` : 'Upload a resume to score',
      icon: Award,
      iconBg: 'bg-[#635BFF]/12 text-[#635BFF]',
      wash: 'from-[#635BFF]/[0.07] to-transparent',
    },
    {
      label: 'ATS Compatibility',
      value: data.stats.latestAtsScore !== null ? `${data.stats.latestAtsScore}%` : '—',
      suffix: '',
      caption: 'Estimated structural & keyword fit',
      icon: ShieldCheck,
      iconBg: 'bg-[#2563EB]/12 text-[#2563EB]',
      wash: 'from-[#2563EB]/[0.07] to-transparent',
    },
    {
      label: 'Skills Identified',
      value: `${data.stats.totalIdentifiedSkills}`,
      suffix: '',
      caption: 'Normalized technical & soft skills',
      icon: Cpu,
      iconBg: 'bg-[#16A36A]/12 text-[#16A36A]',
      wash: 'from-[#16A36A]/[0.07] to-transparent',
    },
    {
      label: 'Career Matches',
      value: `${data.topRecommendations.length}`,
      suffix: data.topRecommendations[0] ? `Top: ${data.topRecommendations[0].matchPercentage}%` : '',
      caption: data.topRecommendations[0]?.roleTitle || 'Awaiting resume analysis',
      icon: Compass,
      iconBg: 'bg-[#F59E0B]/12 text-[#F59E0B]',
      wash: 'from-[#F59E0B]/[0.07] to-transparent',
    },
  ];

  return (
    <PageTransition className="space-y-7">
      {/* Top Welcome Banner */}
      <div className="saas-card rounded-2xl p-6 relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 w-1/2 bg-[radial-gradient(ellipse_at_top_right,rgba(99,91,255,0.10),rgba(37,99,235,0.04)_55%,transparent_100%)]"
        />
        <div className="relative flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="flex items-center gap-4 min-w-0">
            <img
              src={user?.avatarUrl || '/src/assets/images/avatar_default_candidate_1796634378876.jpg'}
              alt={user?.fullName || 'User profile'}
              referrerPolicy="no-referrer"
              onError={(e) => {
                e.currentTarget.src = '/src/assets/images/avatar_default_candidate_1796634378876.jpg';
              }}
              className="w-12 h-12 rounded-2xl object-cover border border-[#635BFF]/20 shadow-sm shrink-0"
            />
            <div className="min-w-0">
              <p className="text-xs font-medium text-[#747B91] dark:text-slate-400 truncate">
                {formattedDate}
                {user?.email ? ` · ${user.email}` : ''}
              </p>
              <h1 className="font-display text-2xl font-bold text-[#171B2D] dark:text-white truncate mt-0.5">
                Welcome back, {user?.fullName}
              </h1>
              <p className="text-sm text-[#747B91] dark:text-slate-400 mt-0.5">
                Monitor resume quality trends, extracted skill coverage, and career role alignment.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              to="/ats-report"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-[#171B2D] dark:text-slate-200 bg-white dark:bg-[#121726] border border-[#171B2D]/[0.12] dark:border-white/[0.12] hover:border-[#635BFF]/40 rounded-xl transition-colors whitespace-nowrap shrink-0"
            >
              <ShieldCheck className="w-4 h-4 text-[#2563EB]" />
              <span>ATS Report</span>
            </Link>
            <Link
              to="/resumes/upload"
              className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-gradient-to-r from-[#635BFF] to-[#2563EB] hover:opacity-95 rounded-xl shadow-md shadow-[#635BFF]/20 transition-all whitespace-nowrap shrink-0"
            >
              <FileUp className="w-4 h-4" />
              <span>Upload Resume</span>
            </Link>
          </div>
        </div>
      </div>

      {/* 4 Statistics Cards */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((card, idx) => {
          const Icon = card.icon;
          return (
            <motion.div
              key={card.label}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.22, delay: idx * 0.04 }}
              whileHover={{ y: -2 }}
              className="saas-card rounded-2xl p-5 relative overflow-hidden transition-shadow"
            >
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${card.wash}`}
              />
              <div className="relative">
                <div className="flex items-center justify-between mb-4">
                  <span className="text-xs font-semibold text-[#747B91] dark:text-slate-400">{card.label}</span>
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${card.iconBg}`}>
                    <Icon className="w-4 h-4" />
                  </div>
                </div>
                <div className="flex items-baseline gap-1.5">
                  <span className="font-mono text-3xl font-bold text-[#171B2D] dark:text-white tabular-nums">
                    {card.value}
                  </span>
                  {card.suffix && (
                    <span className="text-xs font-mono text-[#747B91] dark:text-slate-400">{card.suffix}</span>
                  )}
                </div>
                <p className="text-xs text-[#747B91] dark:text-slate-400 mt-1.5 truncate">{card.caption}</p>
              </div>
            </motion.div>
          );
        })}
      </div>

      {data.stats.totalResumes === 0 ? (
        <div className="saas-card rounded-2xl p-12 text-center">
          <div className="w-12 h-12 rounded-2xl bg-[#635BFF]/10 text-[#635BFF] flex items-center justify-center mx-auto mb-4">
            <Sparkles className="w-6 h-6" />
          </div>
          <h2 className="font-display text-lg font-bold text-[#171B2D] dark:text-white">
            Ready to evaluate your first resume
          </h2>
          <p className="text-sm text-[#747B91] dark:text-slate-400 mt-2 max-w-md mx-auto">
            Upload a PDF or DOCX resume (or test with a synthetic sample) to populate your score progression, skill charts, and matched career paths.
          </p>
          <Link
            to="/resumes/upload"
            className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-gradient-to-r from-[#635BFF] to-[#2563EB] rounded-xl shadow-sm"
          >
            <span>Open Resume Analyzer</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      ) : (
        <>
          {/* Interactive Recharts Row */}
          <div className="grid lg:grid-cols-2 gap-6">
            <div className="saas-card rounded-2xl p-6">
              <div className="flex items-center justify-between mb-5">
                <div>
                  <h2 className="font-display text-base font-bold text-[#171B2D] dark:text-white">
                    Resume Score Visualization
                  </h2>
                  <p className="text-xs text-[#747B91] dark:text-slate-400 mt-0.5">
                    Quality & ATS compatibility progression across versions
                  </p>
                </div>
              </div>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.scoreHistory}>
                    <defs>
                      <linearGradient id="qualityGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#635BFF" stopOpacity={0.25} />
                        <stop offset="95%" stopColor="#635BFF" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="atsGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#2563EB" stopOpacity={0.2} />
                        <stop offset="95%" stopColor="#2563EB" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#747B91' }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#747B91' }} />
                    <Tooltip />
                    <Area
                      type="monotone"
                      dataKey="qualityScore"
                      name="Quality Score"
                      stroke="#635BFF"
                      strokeWidth={2.5}
                      fillOpacity={1}
                      fill="url(#qualityGrad)"
                    />
                    <Area
                      type="monotone"
                      dataKey="atsScore"
                      name="ATS Compatibility"
                      stroke="#2563EB"
                      strokeWidth={2}
                      fillOpacity={1}
                      fill="url(#atsGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="saas-card rounded-2xl p-6">
              <div className="mb-5">
                <h2 className="font-display text-base font-bold text-[#171B2D] dark:text-white">
                  Skills Distribution
                </h2>
                <p className="text-xs text-[#747B91] dark:text-slate-400 mt-0.5">
                  Extracted competencies grouped by taxonomy discipline
                </p>
              </div>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.skillCategories} layout="vertical" margin={{ left: 16 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#747B91' }} />
                    <YAxis type="category" dataKey="category" width={145} tick={{ fontSize: 11, fill: '#171B2D' }} />
                    <Tooltip />
                    <Bar dataKey="count" name="Skills" fill="#635BFF" radius={[0, 6, 6, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Top Career Recommendations & Improvement Suggestions */}
          <div className="grid lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 saas-card rounded-2xl p-6">
              <div className="flex items-center justify-between mb-5">
                <div>
                  <h2 className="font-display text-base font-bold text-[#171B2D] dark:text-white">
                    Top Career Recommendations
                  </h2>
                  <p className="text-xs text-[#747B91] dark:text-slate-400 mt-0.5">
                    Ranked by weighted skill overlap and semantic profile similarity
                  </p>
                </div>
                <Link to="/career-recommendations" className="text-xs font-semibold text-[#635BFF] hover:underline">
                  Explore all
                </Link>
              </div>

              <div className="space-y-4">
                {data.topRecommendations.map((rec, i) => {
                  const barColor = i === 0 ? '#635BFF' : i === 1 ? '#2563EB' : '#16A36A';
                  return (
                    <Link
                      key={rec.roleId}
                      to={`/skill-gaps?roleId=${rec.roleId}`}
                      className="block p-3.5 rounded-xl border border-[#171B2D]/[0.07] dark:border-white/[0.07] hover:border-[#635BFF]/40 hover:bg-[#F7F8FC] dark:hover:bg-white/[0.03] transition-all"
                    >
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <div>
                          <p className="text-sm font-semibold text-[#171B2D] dark:text-white">{rec.roleTitle}</p>
                          <p className="text-xs text-[#747B91] dark:text-slate-400">
                            {rec.category} · {rec.matchingCount} matched · {rec.missingCount} gaps
                          </p>
                        </div>
                        <span className="font-mono text-sm font-bold text-[#171B2D] dark:text-white tabular-nums">
                          {rec.matchPercentage}%
                        </span>
                      </div>
                      <AnimatedProgressBar value={rec.matchPercentage} color={barColor} height="h-1.5" />
                    </Link>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-5 saas-card rounded-2xl p-6 flex flex-col justify-between">
              <div>
                <h2 className="font-display text-base font-bold text-[#171B2D] dark:text-white mb-1">
                  Resume Improvement Suggestions
                </h2>
                <p className="text-xs text-[#747B91] dark:text-slate-400 mb-5">
                  Prioritized next steps based on your current records
                </p>

                {data.nextActions.length === 0 ? (
                  <div className="p-4 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-900 flex items-start gap-3">
                    <CheckCircle2 className="w-4 h-4 text-[#16A36A] shrink-0 mt-0.5" />
                    <p className="text-xs text-[#171B2D] dark:text-slate-200 leading-relaxed">
                      Your latest resume, job comparisons, and learning roadmap are active. Continue completing modules in your Learning Roadmap.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {data.nextActions.map((act) => (
                      <div
                        key={act.title}
                        className="p-3.5 rounded-xl bg-[#F7F8FC] dark:bg-white/[0.03] border border-[#171B2D]/[0.06] dark:border-white/[0.06]"
                      >
                        <p className="text-xs font-semibold text-[#171B2D] dark:text-white">{act.title}</p>
                        <p className="text-xs text-[#747B91] dark:text-slate-400 mt-1">{act.description}</p>
                        <Link
                          to={act.route}
                          className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[#635BFF] hover:underline"
                        >
                          <span>Take action</span>
                          <ArrowRight className="w-3 h-3" />
                        </Link>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Recent Resume Analysis Table */}
          <div className="saas-card rounded-2xl p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="font-display text-base font-bold text-[#171B2D] dark:text-white">
                  Recent Resume Analysis
                </h2>
                <p className="text-xs text-[#747B91] dark:text-slate-400">Click any document to open its detailed diagnostics report</p>
              </div>
              <Link to="/resumes" className="text-xs font-semibold text-[#635BFF] hover:underline">
                View all versions
              </Link>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#171B2D]/[0.08] dark:border-white/[0.08] text-xs text-[#747B91] dark:text-slate-400">
                    <th className="py-2.5 font-medium">Document</th>
                    <th className="py-2.5 font-medium">Format</th>
                    <th className="py-2.5 font-medium text-right">Version</th>
                    <th className="py-2.5 font-medium text-right">Quality</th>
                    <th className="py-2.5 font-medium text-right">ATS Est.</th>
                    <th className="py-2.5 font-medium text-right">Report</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#171B2D]/[0.05] dark:divide-white/[0.05] text-sm">
                  {data.recentResumes.map((r) => (
                    <tr key={r.id} className="hover:bg-[#F7F8FC] dark:hover:bg-white/[0.02] transition-colors">
                      <td className="py-3 font-medium text-[#171B2D] dark:text-white">{r.title}</td>
                      <td className="py-3 text-xs font-mono uppercase text-[#747B91]">{r.file_type}</td>
                      <td className="py-3 text-right font-mono tabular-nums text-xs text-[#747B91]">v{r.version}</td>
                      <td className="py-3 text-right font-mono tabular-nums font-semibold text-[#171B2D] dark:text-white">
                        {r.quality_score ?? '—'}/100
                      </td>
                      <td className="py-3 text-right font-mono tabular-nums text-[#2563EB]">
                        {r.ats_score ?? '—'}/100
                      </td>
                      <td className="py-3 text-right space-x-3 whitespace-nowrap">
                        <Link
                          to={`/ats-report?resumeId=${r.id}`}
                          className="text-xs font-semibold text-[#2563EB] hover:underline"
                        >
                          ATS Report
                        </Link>
                        <Link
                          to={`/resumes/${r.id}/analysis`}
                          className="text-xs font-semibold text-[#635BFF] hover:underline"
                        >
                          Open Analysis
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </PageTransition>
  );
}
