import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, Eye, FilePlus2, Trash2, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiDownloadBlob, apiRequest } from '../services/api';

interface ResumeRow {
  id: number;
  title: string;
  file_name: string;
  file_type: string;
  file_size: number;
  version: number;
  status: string;
  quality_score: number | null;
  ats_score: number | null;
  skill_count: number;
  created_at: string;
}

export default function ResumeHistoryPage() {
  const { accessToken, refreshSession } = useAuth();
  const [resumes, setResumes] = useState<ResumeRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [preview, setPreview] = useState<{ title: string; rawText: string } | null>(null);

  const load = async () => {
    if (!accessToken) return;
    setLoading(true);
    try {
      const data = await apiRequest<{ resumes: ResumeRow[] }>('/api/resumes', {
        token: accessToken,
        onTokenRefresh: refreshSession,
      });
      setResumes(data.resumes);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [accessToken]);

  const handleDelete = async (id: number) => {
    if (!accessToken) return;
    await apiRequest(`/api/resumes/${id}`, {
      method: 'DELETE',
      token: accessToken,
      onTokenRefresh: refreshSession,
    });
    setResumes((prev) => prev.filter((r) => r.id !== id));
  };

  const handleDownload = async (id: number) => {
    if (!accessToken) return;
    const { blob, filename } = await apiDownloadBlob(`/api/resumes/${id}/download`, {
      token: accessToken,
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const openPreview = async (id: number) => {
    if (!accessToken) return;
    const detail = await apiRequest<{ resume: { title: string; rawText: string } }>(`/api/resumes/${id}`, {
      token: accessToken,
      onTokenRefresh: refreshSession,
    });
    setPreview({ title: detail.resume.title, rawText: detail.resume.rawText });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">Resume History & Versions</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Manage uploaded documents, preview extracted text, download originals, or remove outdated versions.
          </p>
        </div>
        <Link
          to="/resumes/upload"
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-800 hover:bg-blue-900 rounded-lg whitespace-nowrap shrink-0"
        >
          <FilePlus2 className="w-4 h-4" />
          <span>Upload Version</span>
        </Link>
      </div>

      {loading ? (
        <div className="h-64 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl animate-pulse" />
      ) : resumes.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center">
          <p className="text-sm text-slate-500">No resumes uploaded yet.</p>
          <Link
            to="/resumes/upload"
            className="mt-4 inline-block px-4 py-2 text-xs font-medium text-white bg-blue-800 rounded-lg"
          >
            Upload Resume
          </Link>
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-950/40">
                  <th className="py-3 px-4 font-medium">Title</th>
                  <th className="py-3 px-4 font-medium">File</th>
                  <th className="py-3 px-4 font-medium text-right">Ver</th>
                  <th className="py-3 px-4 font-medium text-right">Quality</th>
                  <th className="py-3 px-4 font-medium text-right">ATS Est.</th>
                  <th className="py-3 px-4 font-medium text-right">Skills</th>
                  <th className="py-3 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                {resumes.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-4 font-medium text-slate-900 dark:text-white">
                      <Link to={`/resumes/${r.id}/analysis`} className="hover:text-blue-800 dark:hover:text-blue-400">
                        {r.title}
                      </Link>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-500 font-mono">
                      {r.file_name} · {(r.file_size / 1024).toFixed(0)} KB
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-xs">v{r.version}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">{r.quality_score ?? '—'}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">{r.ats_score ?? '—'}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">{r.skill_count}</td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openPreview(r.id)}
                          className="p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-white rounded"
                          title="Preview extracted text"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDownload(r.id)}
                          className="p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-white rounded"
                          title="Download original file"
                        >
                          <Download className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(r.id)}
                          className="p-1.5 text-slate-500 hover:text-red-600 rounded"
                          title="Delete resume"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {preview && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-2xl w-full max-h-[80vh] flex flex-col">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">{preview.title}</h2>
              <button type="button" onClick={() => setPreview(null)} className="p-1 text-slate-500 hover:text-slate-900">
                <X className="w-4 h-4" />
              </button>
            </div>
            <pre className="p-6 text-xs font-mono text-slate-700 dark:text-slate-300 whitespace-pre-wrap overflow-y-auto">
              {preview.rawText}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}
