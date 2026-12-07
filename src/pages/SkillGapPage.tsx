import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, Info } from 'lucide-react';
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

interface RoleOption {
  id: number;
  title: string;
  category: string;
}

interface GapReport {
  roleId: number;
  roleTitle: string;
  resumeTitle: string;
  availableSkills: { name: string; importance: string; weight: number; evidenceNote: string }[];
  partialSkills: { name: string; importance: string; weight: number; reason: string }[];
  missingSkills: { name: string; importance: string; weight: number; targetLevel: string; estimatedHours: number }[];
  developmentPlan: { priority: number; skill: string; importance: string; targetLevel: string; estimatedHours: number; recommendedAction: string }[];
  suggestedProjects: string[];
  evidenceNote: string;
}

export default function SkillGapPage() {
  const { accessToken, refreshSession } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const [roles, setRoles] = useState<RoleOption[]>([]);
  const [selectedRoleId, setSelectedRoleId] = useState<number>(Number(searchParams.get('roleId')) || 1);
  const [report, setReport] = useState<GapReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [creatingRoadmap, setCreatingRoadmap] = useState(false);

  useEffect(() => {
    if (!accessToken) return;
    apiRequest<{ roles: RoleOption[] }>('/api/career/roles', {
      token: accessToken,
      onTokenRefresh: refreshSession,
    }).then((d) => {
      setRoles(d.roles);
      if (!searchParams.get('roleId') && d.roles[0]) {
        setSelectedRoleId(d.roles[0].id);
      }
    });
  }, [accessToken]);

  useEffect(() => {
    if (!accessToken || !selectedRoleId) return;
    setLoading(true);
    apiRequest<GapReport>(`/api/skills/gap-analysis/${selectedRoleId}`, {
      token: accessToken,
      onTokenRefresh: refreshSession,
    })
      .then(setReport)
      .finally(() => setLoading(false));
  }, [accessToken, selectedRoleId]);

  const handleGenerateRoadmap = async () => {
    if (!accessToken || !report) return;
    setCreatingRoadmap(true);
    try {
      await apiRequest('/api/learning/roadmaps', {
        method: 'POST',
        body: { roleId: report.roleId },
        token: accessToken,
        onTokenRefresh: refreshSession,
      });
      navigate('/learning-roadmap');
    } finally {
      setCreatingRoadmap(false);
    }
  };

  const chartData = report
    ? [
        { status: 'Available', count: report.availableSkills.length },
        { status: 'Partial / Adjacent', count: report.partialSkills.length },
        { status: 'Missing', count: report.missingSkills.length },
      ]
    : [];

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">Skill Gap Analysis</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Compare your extracted resume skills against benchmark requirements for any target career role.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <select
            value={selectedRoleId}
            onChange={(e) => {
              const id = Number(e.target.value);
              setSelectedRoleId(id);
              setSearchParams({ roleId: String(id) });
            }}
            className="px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg"
          >
            {roles.map((r) => (
              <option key={r.id} value={r.id}>
                {r.title}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleGenerateRoadmap}
            disabled={creatingRoadmap || !report}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-800 hover:bg-blue-900 disabled:opacity-50 rounded-lg whitespace-nowrap shrink-0"
          >
            <span>{creatingRoadmap ? 'Generating...' : 'Build Learning Roadmap'}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {loading || !report ? (
        <div className="h-80 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl animate-pulse" />
      ) : (
        <>
          <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-400">
            <Info className="w-4 h-4 text-blue-800 dark:text-blue-400 shrink-0 mt-0.5" />
            <span>
              Evaluating <strong>{report.resumeTitle}</strong> against <strong>{report.roleTitle}</strong>. {report.evidenceNote}
            </span>
          </div>

          <div className="grid lg:grid-cols-3 gap-6">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white mb-4">
                Coverage Breakdown
              </h2>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="status" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="count" name="Skills" fill="#1E40AF" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
              <div>
                <h3 className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 mb-2">
                  Currently Available Skills ({report.availableSkills.length})
                </h3>
                {report.availableSkills.length === 0 ? (
                  <p className="text-xs text-slate-500">None detected yet for this role.</p>
                ) : (
                  <div className="grid sm:grid-cols-2 gap-2">
                    {report.availableSkills.map((s) => (
                      <div key={s.name} className="text-xs p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                        <p className="font-medium text-slate-900 dark:text-white">
                          {s.name} · <span className="capitalize text-slate-500">{s.importance}</span>
                        </p>
                        <p className="text-slate-500 mt-0.5">{s.evidenceNote}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {report.partialSkills.length > 0 && (
                <div>
                  <h3 className="text-xs font-semibold text-blue-800 dark:text-blue-400 mb-2">
                    Partially Matching / Adjacent Skills ({report.partialSkills.length})
                  </h3>
                  <div className="space-y-2">
                    {report.partialSkills.map((s) => (
                      <div key={s.name} className="text-xs p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                        <span className="font-medium text-slate-900 dark:text-white">{s.name}:</span>{' '}
                        <span className="text-slate-600 dark:text-slate-400">{s.reason}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Prioritized Development Plan */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white mb-4">
              Prioritized Missing Skills & Learning Effort
            </h2>
            {report.developmentPlan.length === 0 ? (
              <p className="text-sm text-emerald-700 dark:text-emerald-400">
                All core benchmark skills for {report.roleTitle} are present in your resume.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
                      <th className="py-2.5 font-medium">Priority</th>
                      <th className="py-2.5 font-medium">Skill</th>
                      <th className="py-2.5 font-medium">Importance</th>
                      <th className="py-2.5 font-medium">Target Depth</th>
                      <th className="py-2.5 font-medium text-right">Est. Effort</th>
                      <th className="py-2.5 font-medium pl-4">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                    {report.developmentPlan.map((item) => (
                      <tr key={item.skill}>
                        <td className="py-3 font-mono text-xs tabular-nums">#{item.priority}</td>
                        <td className="py-3 font-medium text-slate-900 dark:text-white">{item.skill}</td>
                        <td className="py-3 text-xs capitalize text-slate-600 dark:text-slate-400">{item.importance}</td>
                        <td className="py-3 text-xs capitalize text-slate-600 dark:text-slate-400">{item.targetLevel}</td>
                        <td className="py-3 text-right font-mono text-xs tabular-nums">{item.estimatedHours} hrs</td>
                        <td className="py-3 pl-4 text-xs text-slate-600 dark:text-slate-400">{item.recommendedAction}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {report.suggestedProjects.length > 0 && (
              <div className="mt-6 pt-5 border-t border-slate-200 dark:border-slate-800">
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                  Recommended Practical Portfolio Projects
                </p>
                <ul className="list-disc pl-5 text-xs text-slate-600 dark:text-slate-400 space-y-1">
                  {report.suggestedProjects.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
