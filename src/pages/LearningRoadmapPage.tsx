import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Award, CheckSquare, ExternalLink, Plus, Square } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';
import { AnimatedProgressBar, PageTransition } from '../components/AnimatedPrimitives';
import { useToast } from '../components/ToastProvider';

interface RoadmapModule {
  id: number;
  phaseNumber: number;
  title: string;
  description: string;
  difficulty: string;
  estimatedHours: number;
  portfolioProject: string;
  exercises: string[];
  resources: { label: string; url: string }[];
  topics: { index: number; label: string; completed: boolean; completedAt: string | null }[];
}

interface Roadmap {
  id: number;
  roleId: number;
  title: string;
  targetRoleTitle: string;
  completionPercentage: number;
  modules: RoadmapModule[];
  certifications: { id: number; title: string; provider: string; level: string; url: string; description: string }[];
}

interface RoleOption {
  id: number;
  title: string;
}

export default function LearningRoadmapPage() {
  const { accessToken, refreshSession } = useAuth();
  const { showToast } = useToast();
  const [searchParams] = useSearchParams();
  const requestedRoleId = Number(searchParams.get('roleId')) || 0;
  const [roadmaps, setRoadmaps] = useState<Roadmap[]>([]);
  const [roles, setRoles] = useState<RoleOption[]>([]);
  const [selectedRoleId, setSelectedRoleId] = useState<number>(requestedRoleId || 1);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);

  const loadAll = async () => {
    if (!accessToken) return;
    setLoading(true);
    try {
      const [rmData, rolesData] = await Promise.all([
        apiRequest<{ roadmaps: Roadmap[] }>('/api/learning/roadmaps', {
          token: accessToken,
          onTokenRefresh: refreshSession,
        }),
        apiRequest<{ roles: RoleOption[] }>('/api/career/roles', {
          token: accessToken,
          onTokenRefresh: refreshSession,
        }),
      ]);
      setRoadmaps(rmData.roadmaps);
      setRoles(rolesData.roles);
      if (requestedRoleId && rolesData.roles.some((r) => r.id === requestedRoleId)) {
        setSelectedRoleId(requestedRoleId);
      } else if (rolesData.roles[0]) {
        setSelectedRoleId(rolesData.roles[0].id);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [accessToken, requestedRoleId]);

  const createRoadmap = async () => {
    if (!accessToken || !selectedRoleId) return;
    setGenerating(true);
    try {
      await apiRequest('/api/learning/roadmaps', {
        method: 'POST',
        body: { roleId: selectedRoleId },
        token: accessToken,
        onTokenRefresh: refreshSession,
      });
      await loadAll();
      showToast('Roadmap Created', 'Tailored study modules and resources added.', 'success');
    } catch (err) {
      showToast('Creation Failed', err instanceof Error ? err.message : 'Unable to generate roadmap.', 'error');
    } finally {
      setGenerating(false);
    }
  };

  const toggleTopic = async (roadmapId: number, moduleId: number, topicIndex: number, nextCompleted: boolean) => {
    if (!accessToken) return;
    const res = await apiRequest<{ completionPercentage: number }>(`/api/learning/modules/${moduleId}/progress`, {
      method: 'PATCH',
      body: { topicIndex, completed: nextCompleted },
      token: accessToken,
      onTokenRefresh: refreshSession,
    });

    setRoadmaps((prev) =>
      prev.map((rm) =>
        rm.id === roadmapId
          ? {
              ...rm,
              completionPercentage: res.completionPercentage,
              modules: rm.modules.map((m) =>
                m.id === moduleId
                  ? {
                      ...m,
                      topics: m.topics.map((t) =>
                        t.index === topicIndex ? { ...t, completed: nextCompleted } : t
                      ),
                    }
                  : m
              ),
            }
          : rm
      )
    );
  };

  return (
    <PageTransition className="space-y-7">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#171B2D] dark:text-white">
            Personalized Learning Roadmaps
          </h1>
          <p className="text-sm text-[#747B91] dark:text-slate-400 mt-1">
            Structured phases tailored to your missing role skills with interactive topic tracking and official documentation links.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <select
            value={selectedRoleId}
            onChange={(e) => setSelectedRoleId(Number(e.target.value))}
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
            onClick={createRoadmap}
            disabled={generating}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white bg-gradient-to-r from-[#635BFF] to-[#2563EB] hover:opacity-95 disabled:opacity-60 rounded-xl shadow-sm whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{generating ? 'Building...' : 'Generate Roadmap'}</span>
          </button>
        </div>
      </div>

      {loading ? (
        <div className="h-72 bg-white dark:bg-[#121726] border border-[#171B2D]/[0.06] rounded-2xl animate-pulse" />
      ) : roadmaps.length === 0 ? (
        <div className="saas-card rounded-2xl p-12 text-center">
          <p className="text-sm font-semibold text-[#171B2D] dark:text-white">No learning roadmaps created yet</p>
          <p className="text-xs text-[#747B91] mt-1">
            Select a target role above and click Generate Roadmap to start tracking progress.
          </p>
        </div>
      ) : (
        <div className="space-y-7">
          {roadmaps.map((rm) => (
            <div key={rm.id} className="saas-card rounded-2xl p-6 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#171B2D]/[0.08] dark:border-white/[0.08] pb-5">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#171B2D] dark:text-white">{rm.title}</h2>
                  <p className="text-xs text-[#747B91] mt-0.5">
                    {rm.modules.length} sequential phases · Target role: {rm.targetRoleTitle}
                  </p>
                </div>
                <div className="w-full sm:w-56">
                  <div className="flex justify-between text-xs mb-1.5">
                    <span className="text-[#747B91]">Completion</span>
                    <span className="font-mono font-bold tabular-nums text-[#16A36A]">
                      {rm.completionPercentage}%
                    </span>
                  </div>
                  <AnimatedProgressBar value={rm.completionPercentage} color="#16A36A" height="h-2" />
                </div>
              </div>

              <div className="space-y-5">
                {rm.modules.map((mod) => (
                  <div
                    key={mod.id}
                    className="border border-[#171B2D]/[0.07] dark:border-white/[0.07] bg-[#F7F8FC]/60 dark:bg-white/[0.02] rounded-2xl p-5 space-y-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="font-display text-base font-bold text-[#171B2D] dark:text-white">
                          {mod.title}
                        </h3>
                        <p className="text-xs text-[#747B91] mt-0.5">
                          {mod.difficulty} · Est. {mod.estimatedHours} hours
                        </p>
                      </div>
                    </div>

                    <p className="text-xs text-[#747B91] dark:text-slate-300 leading-relaxed">{mod.description}</p>

                    <div className="space-y-1.5">
                      <p className="text-xs font-semibold text-[#171B2D] dark:text-slate-200">
                        Study Topics Checklist
                      </p>
                      {mod.topics.map((t) => (
                        <button
                          key={t.index}
                          type="button"
                          onClick={() => toggleTopic(rm.id, mod.id, t.index, !t.completed)}
                          className="w-full flex items-center gap-2.5 text-left py-2 px-2.5 rounded-xl hover:bg-white dark:hover:bg-white/[0.04] transition-colors"
                        >
                          {t.completed ? (
                            <CheckSquare className="w-4 h-4 text-[#16A36A] shrink-0" />
                          ) : (
                            <Square className="w-4 h-4 text-[#747B91] shrink-0" />
                          )}
                          <span
                            className={`text-sm ${
                              t.completed ? 'line-through text-[#747B91]' : 'text-[#171B2D] dark:text-slate-200'
                            }`}
                          >
                            {t.label}
                          </span>
                        </button>
                      ))}
                    </div>

                    <div className="grid md:grid-cols-2 gap-4 pt-3 border-t border-[#171B2D]/[0.06] dark:border-white/[0.06] text-xs">
                      <div>
                        <p className="font-semibold text-[#171B2D] dark:text-slate-200 mb-1">
                          Portfolio Capstone Project
                        </p>
                        <p className="text-[#747B91] dark:text-slate-400">{mod.portfolioProject}</p>
                      </div>
                      <div>
                        <p className="font-semibold text-[#171B2D] dark:text-slate-200 mb-1">
                          Curated Official Resources
                        </p>
                        <div className="flex flex-wrap gap-3">
                          {mod.resources.map((res) => (
                            <a
                              key={res.url}
                              href={res.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 font-medium text-[#635BFF] hover:underline"
                            >
                              <span>{res.label}</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {rm.certifications.length > 0 && (
                <div className="pt-4 border-t border-[#171B2D]/[0.08] dark:border-white/[0.08]">
                  <h3 className="text-xs font-semibold text-[#171B2D] dark:text-slate-200 mb-3 flex items-center gap-1.5">
                    <Award className="w-4 h-4 text-[#635BFF]" />
                    <span>Recommended Certifications for {rm.targetRoleTitle}</span>
                  </h3>
                  <div className="grid sm:grid-cols-2 gap-3">
                    {rm.certifications.map((c) => (
                      <a
                        key={c.id}
                        href={c.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-3.5 rounded-xl border border-[#171B2D]/[0.08] dark:border-white/[0.08] hover:border-[#635BFF]/40 hover:bg-[#F7F8FC] dark:hover:bg-white/[0.03] block transition-colors"
                      >
                        <p className="text-xs font-semibold text-[#171B2D] dark:text-white">{c.title}</p>
                        <p className="text-[11px] text-[#747B91] mt-0.5">
                          {c.provider} · {c.level}
                        </p>
                        <p className="text-xs text-[#747B91] dark:text-slate-400 mt-1">{c.description}</p>
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </PageTransition>
  );
}
