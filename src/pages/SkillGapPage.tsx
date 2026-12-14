import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, Calendar, CheckSquare, ExternalLink, Info, Square } from 'lucide-react';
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
import { PageTransition } from '../components/AnimatedPrimitives';
import { useToast } from '../components/ToastProvider';

interface RoleOption {
  id: number;
  title: string;
  category: string;
}

interface GapReport {
  roleId: number;
  roleTitle: string;
  resumeTitle: string;
  availableSkills: { name: string; importance: string; weight: number; evidenceNote: string; completed?: boolean }[];
  partialSkills: { name: string; importance: string; weight: number; reason: string; completed?: boolean }[];
  missingSkills: {
    name: string;
    importance: string;
    weight: number;
    priorityLevel: 'High' | 'Medium' | 'Low';
    targetLevel: string;
    estimatedHours: number;
    completed: boolean;
    resources: { label: string; url: string }[];
  }[];
  developmentPlan: {
    priority: number;
    priorityLevel: 'High' | 'Medium' | 'Low';
    skill: string;
    importance: string;
    targetLevel: string;
    estimatedHours: number;
    completed: boolean;
    resources: { label: string; url: string }[];
    recommendedAction: string;
  }[];
  weeklyTargets: { week: number; focusSkills: string[]; targetHours: number; milestone: string }[];
  suggestedProjects: string[];
  evidenceNote: string;
}

export default function SkillGapPage() {
  const { accessToken, refreshSession } = useAuth();
  const { showToast } = useToast();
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

  const toggleSkillCompletion = async (skillName: string, nextCompleted: boolean) => {
    if (!accessToken || !report) return;
    await apiRequest('/api/skills/progress', {
      method: 'PATCH',
      body: { skillName, completed: nextCompleted },
      token: accessToken,
      onTokenRefresh: refreshSession,
    });
    setReport((prev) =>
      prev
        ? {
            ...prev,
            developmentPlan: prev.developmentPlan.map((d) =>
              d.skill === skillName ? { ...d, completed: nextCompleted } : d
            ),
            missingSkills: prev.missingSkills.map((m) =>
              m.name === skillName ? { ...m, completed: nextCompleted } : m
            ),
          }
        : prev
    );
    showToast(
      nextCompleted ? 'Skill Marked Complete' : 'Skill Unchecked',
      `${skillName} completion saved.`,
      'success'
    );
  };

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
      showToast('Roadmap Generated', `Created learning plan for ${report.roleTitle}.`, 'success');
      navigate(`/learning-roadmap?roleId=${report.roleId}`);
    } catch (err) {
      showToast('Roadmap Error', err instanceof Error ? err.message : 'Unable to generate roadmap.', 'error');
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
    <PageTransition className="space-y-7">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#171B2D] dark:text-white">
            Skill Gap Analyzer & Weekly Plan
          </h1>
          <p className="text-sm text-[#747B91] dark:text-slate-400 mt-1">
            Compare your resume skills against any career role, set weekly study targets, and check off skills as you master them.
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
            aria-label="Target role"
            className="px-3.5 py-2.5 text-sm bg-white dark:bg-[#121726] border border-[#171B2D]/[0.12] dark:border-white/[0.12] rounded-xl text-[#171B2D] dark:text-white"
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
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-gradient-to-r from-[#635BFF] to-[#2563EB] hover:opacity-95 disabled:opacity-50 rounded-xl shadow-sm whitespace-nowrap shrink-0"
          >
            <span>{creatingRoadmap ? 'Generating...' : 'Build Learning Roadmap'}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {loading || !report ? (
        <div className="h-80 bg-white dark:bg-[#121726] border border-[#171B2D]/[0.06] rounded-2xl animate-pulse" />
      ) : (
        <>
          <div className="p-4 rounded-2xl saas-card flex items-start gap-2.5 text-xs text-[#747B91] dark:text-slate-300">
            <Info className="w-4 h-4 text-[#635BFF] shrink-0 mt-0.5" />
            <span>
              Evaluating <strong className="text-[#171B2D] dark:text-white">{report.resumeTitle}</strong> against{' '}
              <strong className="text-[#171B2D] dark:text-white">{report.roleTitle}</strong>. {report.evidenceNote}
            </span>
          </div>

          <div className="grid lg:grid-cols-3 gap-6">
            <div className="saas-card rounded-2xl p-6">
              <h2 className="font-display text-base font-bold text-[#171B2D] dark:text-white mb-4">
                Coverage Breakdown
              </h2>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="status" tick={{ fontSize: 11, fill: '#747B91' }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#747B91' }} />
                    <Tooltip />
                    <Bar dataKey="count" name="Skills" fill="#635BFF" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lg:col-span-2 saas-card rounded-2xl p-6 space-y-5">
              <div>
                <h3 className="text-xs font-semibold text-[#16A36A] mb-2.5">
                  Currently Available Skills ({report.availableSkills.length})
                </h3>
                {report.availableSkills.length === 0 ? (
                  <p className="text-xs text-[#747B91]">None detected yet for this role.</p>
                ) : (
                  <div className="grid sm:grid-cols-2 gap-2.5">
                    {report.availableSkills.map((s) => (
                      <div
                        key={s.name}
                        className="text-xs p-3 rounded-xl bg-[#F7F8FC] dark:bg-white/[0.03] border border-[#171B2D]/[0.06] dark:border-white/[0.06]"
                      >
                        <p className="font-semibold text-[#171B2D] dark:text-white">
                          {s.name} · <span className="capitalize font-normal text-[#747B91]">{s.importance}</span>
                        </p>
                        <p className="text-[#747B91] mt-0.5">{s.evidenceNote}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {report.partialSkills.length > 0 && (
                <div>
                  <h3 className="text-xs font-semibold text-[#2563EB] mb-2.5">
                    Partially Matching / Adjacent Skills ({report.partialSkills.length})
                  </h3>
                  <div className="space-y-2">
                    {report.partialSkills.map((s) => (
                      <div
                        key={s.name}
                        className="text-xs p-3 rounded-xl bg-[#F7F8FC] dark:bg-white/[0.03] border border-[#171B2D]/[0.06] dark:border-white/[0.06]"
                      >
                        <span className="font-semibold text-[#171B2D] dark:text-white">{s.name}:</span>{' '}
                        <span className="text-[#747B91] dark:text-slate-400">{s.reason}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Weekly Learning Targets */}
          {report.weeklyTargets && report.weeklyTargets.length > 0 && (
            <div className="saas-card rounded-2xl p-6 space-y-4">
              <h2 className="font-display text-base font-bold text-[#171B2D] dark:text-white flex items-center gap-2">
                <Calendar className="w-4 h-4 text-[#635BFF]" />
                <span>Weekly Learning Targets</span>
              </h2>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {report.weeklyTargets.map((wt) => (
                  <div
                    key={wt.week}
                    className="p-4 rounded-xl bg-[#F7F8FC] dark:bg-white/[0.03] border border-[#171B2D]/[0.07] dark:border-white/[0.07] text-xs space-y-1.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold text-[#635BFF]">Week {wt.week}</span>
                      <span className="font-mono text-[#747B91] tabular-nums">{wt.targetHours} hrs target</span>
                    </div>
                    <p className="font-semibold text-[#171B2D] dark:text-white">{wt.focusSkills.join(' · ')}</p>
                    <p className="text-[#747B91] dark:text-slate-400 leading-relaxed">{wt.milestone}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Prioritized Development Plan & Skill Completion Tracking */}
          <div className="saas-card rounded-2xl p-6">
            <h2 className="font-display text-base font-bold text-[#171B2D] dark:text-white mb-4">
              Prioritized Missing Skills & Progress Tracker
            </h2>
            {report.developmentPlan.length === 0 ? (
              <p className="text-sm font-medium text-[#16A36A]">
                All core benchmark skills for {report.roleTitle} are present in your resume.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#171B2D]/[0.08] dark:border-white/[0.08] text-xs text-[#747B91]">
                      <th className="py-2.5 font-semibold">Done</th>
                      <th className="py-2.5 font-semibold">Priority</th>
                      <th className="py-2.5 font-semibold">Skill</th>
                      <th className="py-2.5 font-semibold">Target Depth</th>
                      <th className="py-2.5 font-semibold text-right">Est. Effort</th>
                      <th className="py-2.5 font-semibold pl-4">Learning Resource & Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#171B2D]/[0.05] dark:divide-white/[0.05] text-sm">
                    {report.developmentPlan.map((item) => (
                      <tr key={item.skill} className="hover:bg-[#F7F8FC] dark:hover:bg-white/[0.02]">
                        <td className="py-3 pr-3">
                          <button
                            type="button"
                            onClick={() => toggleSkillCompletion(item.skill, !item.completed)}
                            aria-label={`Toggle completion for ${item.skill}`}
                            className="p-1 text-[#635BFF]"
                          >
                            {item.completed ? (
                              <CheckSquare className="w-4 h-4 text-[#16A36A]" />
                            ) : (
                              <Square className="w-4 h-4 text-[#747B91]" />
                            )}
                          </button>
                        </td>
                        <td className="py-3 text-xs font-semibold">
                          <span
                            className={
                              item.priorityLevel === 'High'
                                ? 'text-red-600'
                                : item.priorityLevel === 'Medium'
                                ? 'text-[#B45309] dark:text-[#F59E0B]'
                                : 'text-[#747B91]'
                            }
                          >
                            {item.priorityLevel}
                          </span>
                        </td>
                        <td
                          className={`py-3 font-semibold ${
                            item.completed ? 'line-through text-[#747B91]' : 'text-[#171B2D] dark:text-white'
                          }`}
                        >
                          {item.skill}
                        </td>
                        <td className="py-3 text-xs capitalize text-[#747B91]">{item.targetLevel}</td>
                        <td className="py-3 text-right font-mono text-xs tabular-nums text-[#171B2D] dark:text-slate-200">
                          {item.estimatedHours} hrs
                        </td>
                        <td className="py-3 pl-4 text-xs text-[#747B91] dark:text-slate-300 space-y-1">
                          <p>{item.recommendedAction}</p>
                          {item.resources?.[0] && (
                            <a
                              href={item.resources[0].url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[#635BFF] font-medium hover:underline"
                            >
                              <span>{item.resources[0].label}</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {report.suggestedProjects.length > 0 && (
              <div className="mt-6 pt-5 border-t border-[#171B2D]/[0.08] dark:border-white/[0.08]">
                <p className="text-xs font-semibold text-[#171B2D] dark:text-slate-200 mb-2">
                  Recommended Practical Portfolio Projects
                </p>
                <ul className="list-disc pl-5 text-xs text-[#747B91] dark:text-slate-400 space-y-1.5">
                  {report.suggestedProjects.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </>
      )}
    </PageTransition>
  );
}
