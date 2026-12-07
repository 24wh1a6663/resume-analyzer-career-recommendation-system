import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, FilePlus2 } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';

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

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-8 w-64 bg-slate-200 dark:bg-slate-800 rounded" />
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl" />
          ))}
        </div>
        <div className="h-72 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-red-200 dark:border-red-900 rounded-xl p-6 text-sm text-red-700 dark:text-red-300">
        {error || 'Failed to load dashboard metrics.'}
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Welcome back, {user?.fullName}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Resume quality metrics, extracted skills, and career readiness computed from your uploaded documents.
          </p>
        </div>
        <Link
          to="/resumes/upload"
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-800 hover:bg-blue-900 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <FilePlus2 className="w-4 h-4" />
          <span>Upload New Resume</span>
        </Link>
      </div>

      {/* KPI Strip */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Resumes Uploaded</p>
          <p className="font-mono text-2xl font-semibold text-slate-900 dark:text-white mt-2 tabular-nums">
            {data.stats.totalResumes}
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Latest Quality Score</p>
          <p className="font-mono text-2xl font-semibold text-slate-900 dark:text-white mt-2 tabular-nums">
            {data.stats.latestQualityScore !== null ? `${data.stats.latestQualityScore}/100` : '—'}
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">ATS Compatibility Est.</p>
          <p className="font-mono text-2xl font-semibold text-slate-900 dark:text-white mt-2 tabular-nums">
            {data.stats.latestAtsScore !== null ? `${data.stats.latestAtsScore}/100` : '—'}
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Identified Skills</p>
          <p className="font-mono text-2xl font-semibold text-slate-900 dark:text-white mt-2 tabular-nums">
            {data.stats.totalIdentifiedSkills}
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Roadmap Progress</p>
          <p className="font-mono text-2xl font-semibold text-slate-900 dark:text-white mt-2 tabular-nums">
            {data.stats.roadmapCompletion}%
          </p>
        </div>
      </div>

      {data.stats.totalResumes === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center">
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            No resumes analyzed yet
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-2 max-w-md mx-auto">
            Upload a PDF or DOCX resume (or load one of our synthetic sample resumes) to view score breakdowns, skill taxonomy charts, and career recommendations.
          </p>
          <Link
            to="/resumes/upload"
            className="mt-5 inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-800 hover:bg-blue-900 rounded-lg"
          >
            <span>Upload First Resume</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      ) : (
        <>
          {/* Charts Row */}
          <div className="grid lg:grid-cols-2 gap-6">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white mb-1">
                Resume Score Progression
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-5">
                Quality and ATS indicator trends across uploaded versions
              </p>
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={data.scoreHistory}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Line type="monotone" dataKey="qualityScore" name="Quality Score" stroke="#1E40AF" strokeWidth={2} />
                    <Line type="monotone" dataKey="atsScore" name="ATS Est." stroke="#16A34A" strokeWidth={2} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white mb-1">
                Extracted Skill Taxonomy
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-5">
                Normalized skill counts grouped by discipline
              </p>
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.skillCategories} layout="vertical" margin={{ left: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                    <YAxis type="category" dataKey="category" width={140} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="count" name="Skills" fill="#1E40AF" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Recommendations & Next Actions */}
          <div className="grid lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  Top Career Recommendations & Skill Gaps
                </h2>
                <Link to="/career-recommendations" className="text-xs font-medium text-blue-800 dark:text-blue-400 hover:underline">
                  View all paths
                </Link>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                      <th className="py-2.5 font-medium">Role</th>
                      <th className="py-2.5 font-medium">Category</th>
                      <th className="py-2.5 font-medium text-right">Match</th>
                      <th className="py-2.5 font-medium pl-4">Priority Gaps</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                    {data.topRecommendations.map((rec) => (
                      <tr key={rec.roleId} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="py-3 font-medium text-slate-900 dark:text-white">
                          <Link to={`/skill-gaps?roleId=${rec.roleId}`} className="hover:text-blue-800 dark:hover:text-blue-400">
                            {rec.roleTitle}
                          </Link>
                        </td>
                        <td className="py-3 text-xs text-slate-500 dark:text-slate-400">{rec.category}</td>
                        <td className="py-3 text-right font-mono font-medium tabular-nums text-slate-900 dark:text-white">
                          {rec.matchPercentage}%
                        </td>
                        <td className="py-3 pl-4 text-xs text-slate-600 dark:text-slate-400">
                          {rec.missingSkills.length > 0 ? rec.missingSkills.join(' · ') : 'Core skills covered'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white mb-4">
                Recommended Next Actions
              </h2>
              {data.nextActions.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Your resume, career paths, and job match benchmarks are up to date. Continue tracking your Learning Roadmap modules.
                </p>
              ) : (
                <div className="space-y-4">
                  {data.nextActions.map((act) => (
                    <div key={act.title} className="pb-4 border-b border-slate-100 dark:border-slate-800 last:border-0 last:pb-0">
                      <p className="text-sm font-medium text-slate-900 dark:text-white">{act.title}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{act.description}</p>
                      <Link
                        to={act.route}
                        className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-blue-800 dark:text-blue-400 hover:underline"
                      >
                        <span>Continue</span>
                        <ArrowRight className="w-3 h-3" />
                      </Link>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Recent Analysis History */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Recent Resume Analyses
              </h2>
              <Link to="/resumes" className="text-xs font-medium text-blue-800 dark:text-blue-400 hover:underline">
                Manage versions
              </Link>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 font-medium">Document</th>
                    <th className="py-2.5 font-medium">Format</th>
                    <th className="py-2.5 font-medium text-right">Version</th>
                    <th className="py-2.5 font-medium text-right">Quality</th>
                    <th className="py-2.5 font-medium text-right">ATS Est.</th>
                    <th className="py-2.5 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                  {data.recentResumes.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="py-3 font-medium text-slate-900 dark:text-white">{r.title}</td>
                      <td className="py-3 text-xs font-mono text-slate-500 uppercase">{r.file_type}</td>
                      <td className="py-3 text-right font-mono tabular-nums text-xs">v{r.version}</td>
                      <td className="py-3 text-right font-mono tabular-nums">{r.quality_score ?? '—'}/100</td>
                      <td className="py-3 text-right font-mono tabular-nums">{r.ats_score ?? '—'}/100</td>
                      <td className="py-3 text-right">
                        <Link
                          to={`/resumes/${r.id}/analysis`}
                          className="text-xs font-medium text-blue-800 dark:text-blue-400 hover:underline"
                        >
                          View Report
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
    </div>
  );
}
