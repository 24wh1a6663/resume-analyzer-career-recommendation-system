import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Download, Eye, FilePlus2, FileText, Trash2, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiDownloadBlob, apiRequest } from '../services/api';
import { PageTransition } from '../components/AnimatedPrimitives';
import { useToast } from '../components/ToastProvider';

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
  const { showToast } = useToast();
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

  const handleDelete = async (id: number, title: string) => {
    if (!accessToken) return;
    try {
      await apiRequest(`/api/resumes/${id}`, {
        method: 'DELETE',
        token: accessToken,
        onTokenRefresh: refreshSession,
      });
      setResumes((prev) => prev.filter((r) => r.id !== id));
      showToast('Resume Deleted', `"${title}" has been removed.`, 'info');
    } catch (err) {
      showToast('Delete Failed', err instanceof Error ? err.message : 'Unable to delete resume.', 'error');
    }
  };

  const handleDownload = async (id: number) => {
    if (!accessToken) return;
    try {
      const { blob, filename } = await apiDownloadBlob(`/api/resumes/${id}/download`, {
        token: accessToken,
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
      showToast('Download Started', filename, 'success');
    } catch (err) {
      showToast('Download Failed', err instanceof Error ? err.message : 'Could not download file.', 'error');
    }
  };

  const openPreview = async (id: number) => {
    if (!accessToken) return;
    try {
      const detail = await apiRequest<{ resume: { title: string; rawText: string } }>(`/api/resumes/${id}`, {
        token: accessToken,
        onTokenRefresh: refreshSession,
      });
      setPreview({ title: detail.resume.title, rawText: detail.resume.rawText });
    } catch (err) {
      showToast('Preview Failed', err instanceof Error ? err.message : 'Could not fetch resume text.', 'error');
    }
  };

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#171B2D] dark:text-white">
            Resume History & Versions
          </h1>
          <p className="text-sm text-[#747B91] dark:text-slate-400 mt-1">
            Manage uploaded documents, preview extracted text, download originals, or open diagnostics reports.
          </p>
        </div>
        <Link
          to="/resumes/upload"
          className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-gradient-to-r from-[#635BFF] to-[#2563EB] hover:opacity-95 rounded-xl shadow-sm whitespace-nowrap shrink-0"
        >
          <FilePlus2 className="w-4 h-4" />
          <span>Upload Version</span>
        </Link>
      </div>

      {loading ? (
        <div className="h-64 bg-white dark:bg-[#121726] border border-[#171B2D]/[0.06] rounded-2xl animate-pulse" />
      ) : resumes.length === 0 ? (
        <div className="saas-card rounded-2xl p-12 text-center">
          <div className="w-12 h-12 rounded-2xl bg-[#635BFF]/10 text-[#635BFF] flex items-center justify-center mx-auto mb-3">
            <FileText className="w-6 h-6" />
          </div>
          <p className="text-sm font-semibold text-[#171B2D] dark:text-white">No resumes uploaded yet</p>
          <p className="text-xs text-[#747B91] mt-1">Upload your first PDF or DOCX resume to start tracking versions.</p>
          <Link
            to="/resumes/upload"
            className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-gradient-to-r from-[#635BFF] to-[#2563EB] rounded-xl"
          >
            Upload Resume
          </Link>
        </div>
      ) : (
        <div className="saas-card rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#171B2D]/[0.08] dark:border-white/[0.08] text-xs text-[#747B91] dark:text-slate-400 bg-[#F7F8FC] dark:bg-white/[0.02]">
                  <th className="py-3.5 px-5 font-semibold">Title</th>
                  <th className="py-3.5 px-4 font-semibold">File</th>
                  <th className="py-3.5 px-4 font-semibold text-right">Ver</th>
                  <th className="py-3.5 px-4 font-semibold text-right">Quality</th>
                  <th className="py-3.5 px-4 font-semibold text-right">ATS Est.</th>
                  <th className="py-3.5 px-4 font-semibold text-right">Skills</th>
                  <th className="py-3.5 px-5 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#171B2D]/[0.05] dark:divide-white/[0.05] text-sm">
                {resumes.map((r) => (
                  <tr key={r.id} className="hover:bg-[#F7F8FC] dark:hover:bg-white/[0.02] transition-colors">
                    <td className="py-3.5 px-5 font-semibold text-[#171B2D] dark:text-white">
                      <Link
                        to={`/resumes/${r.id}/analysis`}
                        className="hover:text-[#635BFF] transition-colors"
                      >
                        {r.title}
                      </Link>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#747B91] font-mono">
                      {r.file_name} · {(r.file_size / 1024).toFixed(0)} KB
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-xs text-[#747B91]">
                      v{r.version}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-[#171B2D] dark:text-white">
                      {r.quality_score ?? '—'}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#2563EB]">
                      {r.ats_score ?? '—'}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#171B2D] dark:text-slate-200">
                      {r.skill_count}
                    </td>
                    <td className="py-3.5 px-5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Link
                          to={`/resumes/${r.id}/analysis`}
                          className="px-2.5 py-1 text-xs font-semibold text-[#635BFF] hover:bg-[#635BFF]/10 rounded-lg transition-colors"
                        >
                          Report
                        </Link>
                        <button
                          type="button"
                          onClick={() => openPreview(r.id)}
                          className="p-1.5 text-[#747B91] hover:text-[#171B2D] dark:hover:text-white hover:bg-[#F7F8FC] dark:hover:bg-white/[0.06] rounded-lg transition-colors"
                          title="Preview extracted text"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDownload(r.id)}
                          className="p-1.5 text-[#747B91] hover:text-[#171B2D] dark:hover:text-white hover:bg-[#F7F8FC] dark:hover:bg-white/[0.06] rounded-lg transition-colors"
                          title="Download original file"
                        >
                          <Download className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(r.id, r.title)}
                          className="p-1.5 text-[#747B91] hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-lg transition-colors"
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

      <AnimatePresence>
        {preview && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setPreview(null)}
              className="fixed inset-0 bg-[#171B2D]/45 backdrop-blur-xs"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-10 bg-white dark:bg-[#121726] border border-[#171B2D]/[0.1] dark:border-white/[0.1] rounded-2xl max-w-2xl w-full max-h-[82vh] flex flex-col shadow-2xl"
            >
              <div className="px-6 py-4 border-b border-[#171B2D]/[0.08] dark:border-white/[0.08] flex items-center justify-between">
                <h2 className="font-display text-base font-bold text-[#171B2D] dark:text-white">
                  {preview.title}
                </h2>
                <button
                  type="button"
                  onClick={() => setPreview(null)}
                  aria-label="Close preview"
                  className="p-1.5 rounded-lg text-[#747B91] hover:text-[#171B2D] dark:hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <pre className="p-6 text-xs font-mono text-[#171B2D] dark:text-slate-300 whitespace-pre-wrap overflow-y-auto leading-relaxed">
                {preview.rawText}
              </pre>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </PageTransition>
  );
}
