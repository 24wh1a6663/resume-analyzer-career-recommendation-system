import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, FileText, UploadCloud } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';

const MAX_BYTES = 10 * 1024 * 1024;

export default function ResumeUploadPage() {
  const { user, accessToken, refreshSession } = useAuth();
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [title, setTitle] = useState('');
  const [aiConsent, setAiConsent] = useState(user?.aiConsent ?? true);
  const [dragActive, setDragActive] = useState(false);
  const [progress, setProgress] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  const validateAndSelect = (file: File) => {
    setError('');
    const lower = file.name.toLowerCase();
    if (!lower.endsWith('.pdf') && !lower.endsWith('.docx')) {
      setError('Unsupported file type. Please upload a .pdf or .docx resume.');
      return;
    }
    if (file.size > MAX_BYTES) {
      setError('File exceeds the 10 MB size limit.');
      return;
    }
    setSelectedFile(file);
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
    setProgress(25);

    try {
      const formData = new FormData();
      formData.append('file', selectedFile);
      formData.append('title', title.trim() || selectedFile.name);
      formData.append('aiConsent', String(aiConsent));

      setProgress(60);
      const res = await apiRequest<{ resumeId: number }>('/api/resumes/upload', {
        method: 'POST',
        body: formData,
        token: accessToken,
        isFormData: true,
        onTokenRefresh: refreshSession,
      });
      setProgress(100);
      navigate(`/resumes/${res.resumeId}/analysis`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
      setProgress(0);
    } finally {
      setUploading(false);
    }
  };

  const loadSampleResume = async (profile: 'fullstack' | 'data') => {
    if (!accessToken) return;
    setError('');
    setUploading(true);
    setProgress(45);
    try {
      const res = await apiRequest<{ resumeId: number }>('/api/resumes/sample', {
        method: 'POST',
        body: { profile },
        token: accessToken,
        onTokenRefresh: refreshSession,
      });
      setProgress(100);
      navigate(`/resumes/${res.resumeId}/analysis`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to process sample resume.');
      setProgress(0);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-8">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">Upload & Analyze Resume</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Supported formats: PDF and DOCX up to 10 MB. Extracted skills, quality diagnostics, and career matches generate automatically.
        </p>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-sm text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      <form onSubmit={handleUpload} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-6">
        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
            Resume Version Label
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Full Stack Resume — Autumn 2026"
            className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
          />
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          className={`border-2 border-dashed rounded-xl p-10 text-center cursor-pointer transition-colors ${
            dragActive
              ? 'border-blue-700 bg-blue-50/50 dark:bg-blue-950/30'
              : 'border-slate-300 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-600'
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
          <UploadCloud className="w-8 h-8 text-blue-800 dark:text-blue-400 mx-auto mb-3" />
          {selectedFile ? (
            <div className="space-y-1">
              <p className="text-sm font-medium text-slate-900 dark:text-white flex items-center justify-center gap-2">
                <FileText className="w-4 h-4 text-blue-800" />
                <span>{selectedFile.name}</span>
              </p>
              <p className="text-xs text-slate-500 font-mono tabular-nums">
                {(selectedFile.size / 1024).toFixed(1)} KB · Ready for processing
              </p>
            </div>
          ) : (
            <div className="space-y-1">
              <p className="text-sm font-medium text-slate-900 dark:text-white">
                Drag and drop your PDF or DOCX resume here
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Or click to browse local files (max 10 MB)
              </p>
            </div>
          )}
        </div>

        <label className="flex items-start gap-2.5 cursor-pointer">
          <input
            type="checkbox"
            checked={aiConsent}
            onChange={(e) => setAiConsent(e.target.checked)}
            className="mt-0.5 rounded border-slate-300 text-blue-800"
          />
          <span className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            Consent to optional Gemini AI semantic extraction and OCR for scanned PDFs. When unchecked, analysis runs strictly with our on-server deterministic NLP pipeline.
          </span>
        </label>

        {uploading && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
              <span>Extracting text, normalizing skills, and scoring...</span>
              <span className="font-mono tabular-nums">{progress}%</span>
            </div>
            <div className="h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
              <div className="h-full bg-blue-800 transition-all duration-200" style={{ width: `${progress}%` }} />
            </div>
          </div>
        )}

        <div className="flex items-center justify-end gap-3">
          <button
            type="submit"
            disabled={!selectedFile || uploading}
            className="px-5 py-2.5 text-sm font-medium text-white bg-blue-800 hover:bg-blue-900 disabled:opacity-50 rounded-lg transition-colors"
          >
            {uploading ? 'Processing Document...' : 'Upload & Run Analysis'}
          </button>
        </div>
      </form>

      {/* Synthetic Sample Test Resumes */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Test With a Synthetic Sample Resume
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Generates a real DOCX document with synthetic data and runs it through the full extraction and career recommendation pipeline.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              disabled={uploading}
              onClick={() => loadSampleResume('fullstack')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <CheckCircle2 className="w-3.5 h-3.5 text-blue-800" />
              <span>Full Stack Sample (.docx)</span>
            </button>
            <button
              type="button"
              disabled={uploading}
              onClick={() => loadSampleResume('data')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <CheckCircle2 className="w-3.5 h-3.5 text-blue-800" />
              <span>Data & ML Sample (.docx)</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
