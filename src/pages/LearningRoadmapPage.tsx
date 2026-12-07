import { useEffect, useState } from 'react';
import { Award, CheckSquare, ExternalLink, Plus, Square } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';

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
  const [roadmaps, setRoadmaps] = useState<Roadmap[]>([]);
  const [roles, setRoles] = useState<RoleOption[]>([]);
  const [selectedRoleId, setSelectedRoleId] = useState<number>(1);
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
      if (rolesData.roles[0]) setSelectedRoleId(rolesData.roles[0].id);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [accessToken]);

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
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">Personalized Learning Roadmaps</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Structured phases tailored to your missing role skills with interactive topic tracking and official documentation links.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <select
            value={selectedRoleId}
            onChange={(e) => setSelectedRoleId(Number(e.target.value))}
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
            onClick={createRoadmap}
            disabled={generating}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-800 hover:bg-blue-900 rounded-lg whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{generating ? 'Building...' : 'Generate Roadmap'}</span>
          </button>
        </div>
      </div>

      {loading ? (
        <div className="h-72 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl animate-pulse" />
      ) : roadmaps.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center">
          <p className="text-sm font-medium text-slate-900 dark:text-white">No learning roadmaps created yet</p>
          <p className="text-xs text-slate-500 mt-1">Select a target role above and click Generate Roadmap to start tracking progress.</p>
        </div>
      ) : (
        <div className="space-y-8">
          {roadmaps.map((rm) => (
            <div key={rm.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
                <div>
                  <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">{rm.title}</h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {rm.modules.length} sequential phases · Target role: {rm.targetRoleTitle}
                  </p>
                </div>
                <div className="w-full sm:w-56">
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-500">Completion</span>
                    <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                      {rm.completionPercentage}%
                    </span>
                  </div>
                  <div className="h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-emerald-600 transition-all duration-200"
                      style={{ width: `${rm.completionPercentage}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-6">
                {rm.modules.map((mod) => (
                  <div key={mod.id} className="border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">{mod.title}</h3>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {mod.difficulty} · Est. {mod.estimatedHours} hours
                        </p>
                      </div>
                    </div>

                    <p className="text-xs text-slate-600 dark:text-slate-400">{mod.description}</p>

                    <div className="space-y-2">
                      <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">Study Topics Checklist</p>
                      {mod.topics.map((t) => (
                        <button
                          key={t.index}
                          type="button"
                          onClick={() => toggleTopic(rm.id, mod.id, t.index, !t.completed)}
                          className="w-full flex items-center gap-2.5 text-left py-1.5 px-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                        >
                          {t.completed ? (
                            <CheckSquare className="w-4 h-4 text-emerald-600 shrink-0" />
                          ) : (
                            <Square className="w-4 h-4 text-slate-400 shrink-0" />
                          )}
                          <span
                            className={`text-sm ${
                              t.completed ? 'line-through text-slate-400' : 'text-slate-800 dark:text-slate-200'
                            }`}
                          >
                            {t.label}
                          </span>
                        </button>
                      ))}
                    </div>

                    <div className="grid md:grid-cols-2 gap-4 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
                      <div>
                        <p className="font-semibold text-slate-700 dark:text-slate-300 mb-1">Portfolio Capstone Project</p>
                        <p className="text-slate-600 dark:text-slate-400">{mod.portfolioProject}</p>
                      </div>
                      <div>
                        <p className="font-semibold text-slate-700 dark:text-slate-300 mb-1">Curated Official Resources</p>
                        <div className="flex flex-wrap gap-3">
                          {mod.resources.map((res) => (
                            <a
                              key={res.url}
                              href={res.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-blue-800 dark:text-blue-400 hover:underline"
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
                <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
                  <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-3 flex items-center gap-1.5">
                    <Award className="w-4 h-4 text-blue-800 dark:text-blue-400" />
                    <span>Recommended Certifications for {rm.targetRoleTitle}</span>
                  </h3>
                  <div className="grid sm:grid-cols-2 gap-3">
                    {rm.certifications.map((c) => (
                      <a
                        key={c.id}
                        href={c.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40 block"
                      >
                        <p className="text-xs font-semibold text-slate-900 dark:text-white">{c.title}</p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {c.provider} · {c.level}
                        </p>
                        <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">{c.description}</p>
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
