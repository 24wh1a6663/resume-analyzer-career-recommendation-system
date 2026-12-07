import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  Loader2,
  Sparkles,
  UploadCloud,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';
import { useToast } from '../components/ToastProvider';
import { PageTransition } from '../components/AnimatedPrimitives';

const MAX_BYTES = 10 * 1024 * 1024;

const PROCESSING_STAGES = [
  'Extracting resume content (PDF / DOCX / OCR)',
  'Identifying technical and soft skills',
  'Evaluating resume quality & ATS compatibility',
  'Generating explainable career recommendations',
];

export default function ResumeUploadPage() {
  const { user, accessToken, refreshSession } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [title, setTitle] = useState('');
  const [aiConsent, setAiConsent] = useState(user?.aiConsent ?? true);
  const [dragActive, setDragActive] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [stageIndex, setStageIndex] = useState(0);
  const [uploadStatus, setUploadStatus] = useState<'idle' | 'ready' | 'processing' | 'failed'>('idle');
  const [error, setError] = useState('');

  // Advance visual processing stage indicator only while an active backend request is in flight
  useEffect(() => {
    if (!uploading) return;
    setStageIndex(0);
    const timer = setInterval(() => {
      setStageIndex((prev) => (prev < PROCESSING_STAGES.length - 1 ? prev + 1 : prev));
    }, 950);
    return () => clearInterval(timer);
  }, [uploading]);

  const validateAndSelect = (file: File) => {
    setError('');
    const lower = file.name.toLowerCase();
    if (!lower.endsWith('.pdf') && !lower.endsWith('.docx')) {
      setError('Unsupported file format. Please upload a PDF or DOCX resume.');
      setUploadStatus('failed');
      return;
    }
    if (file.size > MAX_BYTES) {
      setError('File exceeds the 10 MB maximum size limit.');
      setUploadStatus('failed');
      return;
    }
    setSelectedFile(file);
    setUploadStatus('ready');
    if (!title) {
      setTitle(file.name.replace(/\.(pdf|docx)$/i, ''));
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
    if (e.dataTransfer.files?.[0]) {
      validateAndSelect(e.dataTransfer.files[0]);
    }
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile || !accessToken) return;
    setError('');
    setUploading(true);
    setUploadStatus('processing');

    try {
      const formData = new FormData();
      formData.append('file', selectedFile);
      formData.append('title', title.trim() || selectedFile.name);
      formData.append('aiConsent', String(aiConsent));

      const res = await apiRequest<{ resumeId: number; qualityScore: number }>('/api/resumes/upload', {
        method: 'POST',
        body: formData,
        token: accessToken,
        isFormData: true,
        onTokenRefresh: refreshSession,
      });

      showToast('Resume analyzed', `Quality score ${res.qualityScore}/100 computed.`, 'success');
      navigate(`/resumes/${res.resumeId}/analysis`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Resume upload and analysis failed.';
      setError(msg);
      setUploadStatus('failed');
      showToast('Analysis failed', msg, 'error');
    } finally {
      setUploading(false);
    }
  };

  const loadSampleResume = async (profile: 'fullstack' | 'data') => {
    if (!accessToken) return;
    setError('');
    setUploading(true);
    setUploadStatus('processing');
    try {
      const res = await apiRequest<{ resumeId: number; qualityScore: number }>('/api/resumes/sample', {
        method: 'POST',
        body: { profile },
        token: accessToken,
        onTokenRefresh: refreshSession,
      });
      showToast('Sample resume analyzed', `Quality score ${res.qualityScore}/100 computed.`, 'success');
      navigate(`/resumes/${res.resumeId}/analysis`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to process sample resume.';
      setError(msg);
      setUploadStatus('failed');
      showToast('Sample processing failed', msg, 'error');
    } finally {
      setUploading(false);
    }
  };

  return (
    <PageTransition className="max-w-4xl mx-auto space-y-7">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#171B2D] dark:text-white">Resume Analyzer</h1>
        <p className="text-sm text-[#747B91] dark:text-slate-400 mt-1">
          Upload your PDF or DOCX resume to run structured extraction, ATS diagnostics, and role matching.
        </p>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 flex items-start gap-3 text-sm text-red-700 dark:text-red-300">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleUpload} className="saas-card rounded-2xl p-6 sm:p-8 space-y-6">
        <div>
          <label className="block text-xs font-semibold text-[#171B2D] dark:text-slate-300 mb-1.5">
            Resume Version Label
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Full Stack Resume — Autumn 2026"
            className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#0B0E17] border border-[#171B2D]/15 dark:border-white/15 rounded-xl"
          />
        </div>

        {/* Large Interactive Drag-and-Drop Dropzone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={handleDrop}
          className={`relative border-2 border-dashed rounded-2xl p-10 sm:p-12 text-center transition-all ${
            dragActive
              ? 'border-[#635BFF] bg-[#635BFF]/[0.05]'
              : 'border-[#171B2D]/15 dark:border-white/15 bg-gradient-to-b from-[#F7F8FC]/80 to-white dark:from-white/[0.02] dark:to-transparent hover:border-[#635BFF]/50'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            className="hidden"
            onChange={(e) => {
              if (e.target.files?.[0]) validateAndSelect(e.target.files[0]);
            }}
          />

          <motion.div
            animate={dragActive ? { y: -4, scale: 1.05 } : { y: [0, -4, 0] }}
            transition={dragActive ? { duration: 0.2 } : { duration: 3, repeat: Infinity, ease: 'easeInOut' }}
            className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-[#635BFF]/15 to-[#2563EB]/15 text-[#635BFF] flex items-center justify-center"
          >
            <UploadCloud className="w-7 h-7" />
          </motion.div>

          <h2 className="font-display text-base font-bold text-[#171B2D] dark:text-white">
            Upload PDF or DOCX resume
          </h2>
          <p className="text-xs text-[#747B91] dark:text-slate-400 mt-1.5">
            Drag and drop your file here, or browse from your device · Maximum file size: 10 MB
          </p>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-4 py-2 text-xs font-semibold text-[#171B2D] dark:text-white bg-white dark:bg-[#182034] border border-[#171B2D]/15 dark:border-white/15 rounded-xl hover:bg-slate-50 dark:hover:bg-white/10 shadow-sm transition-colors"
            >
              Browse Files
            </button>
          </div>

          {/* Supported File Format Indicators */}
          <div className="mt-5 flex items-center justify-center gap-4 text-[11px] font-mono text-[#747B91] dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-[#635BFF]" />
              PDF (.pdf)
            </span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-[#2563EB]" />
              Word (.docx)
            </span>
          </div>
        </div>

        {/* Selected File Metadata & Upload Status */}
        <AnimatePresence>
          {selectedFile && (
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="p-4 rounded-xl bg-[#F7F8FC] dark:bg-white/[0.03] border border-[#171B2D]/[0.08] dark:border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-[#635BFF]/10 text-[#635BFF] flex items-center justify-center shrink-0">
                  <FileText className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#171B2D] dark:text-white truncate">{selectedFile.name}</p>
                  <p className="text-xs text-[#747B91] font-mono tabular-nums">
                    {(selectedFile.size / 1024).toFixed(1)} KB
                  </p>
                </div>
              </div>
              <div className="text-xs font-semibold shrink-0">
                {uploadStatus === 'ready' && <span className="text-[#16A36A]">Status: Ready to analyze</span>}
                {uploadStatus === 'processing' && <span className="text-[#635BFF]">Status: Processing...</span>}
                {uploadStatus === 'failed' && <span className="text-red-600">Status: Failed</span>}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Real-Time Processing Stages */}
        <AnimatePresence>
          {uploading && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="p-5 rounded-xl bg-[#635BFF]/[0.05] border border-[#635BFF]/20 space-y-3"
            >
              <div className="flex items-center gap-2 text-xs font-semibold text-[#635BFF]">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Running resume analysis pipeline...</span>
              </div>
              <div className="space-y-2">
                {PROCESSING_STAGES.map((stage, idx) => {
                  const done = idx < stageIndex;
                  const active = idx === stageIndex;
                  return (
                    <div key={stage} className="flex items-center gap-2.5 text-xs">
                      {done ? (
                        <CheckCircle2 className="w-4 h-4 text-[#16A36A] shrink-0" />
                      ) : active ? (
                        <Loader2 className="w-4 h-4 text-[#635BFF] animate-spin shrink-0" />
                      ) : (
                        <div className="w-4 h-4 rounded-full border border-slate-300 dark:border-slate-700 shrink-0" />
                      )}
                      <span
                        className={
                          done
                            ? 'text-[#171B2D] dark:text-white font-medium'
                            : active
                            ? 'text-[#635BFF] font-semibold'
                            : 'text-[#747B91] dark:text-slate-500'
                        }
                      >
                        {stage}
                      </span>
                    </div>
                  );
                })}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <label className="flex items-start gap-2.5 cursor-pointer">
          <input
            type="checkbox"
            checked={aiConsent}
            onChange={(e) => setAiConsent(e.target.checked)}
            className="mt-0.5 rounded border-slate-300 text-[#635BFF]"
          />
          <span className="text-xs text-[#747B91] dark:text-slate-400 leading-relaxed">
            Consent to optional Gemini AI semantic extraction and OCR for scanned PDFs. When unchecked, analysis runs strictly with our on-server deterministic NLP pipeline.
          </span>
        </label>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={!selectedFile || uploading}
            className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-[#635BFF] to-[#2563EB] hover:opacity-95 disabled:opacity-50 rounded-xl shadow-sm transition-all"
          >
            <Sparkles className="w-4 h-4" />
            <span>{uploading ? 'Analyzing Resume...' : 'Upload & Analyze Resume'}</span>
          </button>
        </div>
      </form>

      {/* Synthetic Sample Test Resumes */}
      <div className="saas-card rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-sm font-bold text-[#171B2D] dark:text-white">
            Test With a Synthetic Sample Resume
          </h2>
          <p className="text-xs text-[#747B91] dark:text-slate-400 mt-1">
            Generates a real DOCX resume in memory and executes the complete backend analysis pipeline.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            disabled={uploading}
            onClick={() => loadSampleResume('fullstack')}
            className="px-3.5 py-2 text-xs font-semibold text-[#171B2D] dark:text-white bg-[#F7F8FC] dark:bg-white/5 border border-[#171B2D]/10 dark:border-white/10 rounded-xl hover:border-[#635BFF]/40 transition-colors"
          >
            Full Stack Sample (.docx)
          </button>
          <button
            type="button"
            disabled={uploading}
            onClick={() => loadSampleResume('data')}
            className="px-3.5 py-2 text-xs font-semibold text-[#171B2D] dark:text-white bg-[#F7F8FC] dark:bg-white/5 border border-[#171B2D]/10 dark:border-white/10 rounded-xl hover:border-[#635BFF]/40 transition-colors"
          >
            Data & ML Sample (.docx)
          </button>
        </div>
      </div>
    </PageTransition>
  );
}
