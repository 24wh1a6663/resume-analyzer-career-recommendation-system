import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Briefcase, ExternalLink, Plus, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';
import { PageTransition } from '../components/AnimatedPrimitives';
import { useToast } from '../components/ToastProvider';

type TrackerStatus = 'saved' | 'applied' | 'interviewing' | 'offer' | 'rejected';

interface TrackedJob {
  id: number;
  jobListingId: number | null;
  title: string;
  company: string;
  location: string;
  workMode: string;
  employmentType: string;
  salaryRange: string;
  jobUrl: string;
  status: TrackerStatus;
  notes: string;
  appliedDate: string;
  updatedAt: string;
}

const STATUS_OPTIONS: { value: TrackerStatus; label: string }[] = [
  { value: 'saved', label: 'Saved' },
  { value: 'applied', label: 'Applied' },
  { value: 'interviewing', label: 'Interviewing' },
  { value: 'offer', label: 'Offer' },
  { value: 'rejected', label: 'Rejected' },
];

export default function JobTrackerPage() {
  const { accessToken, refreshSession } = useAuth();
  const { showToast } = useToast();

  const [trackedJobs, setTrackedJobs] = useState<TrackedJob[]>([]);
  const [filterStatus, setFilterStatus] = useState<'all' | TrackerStatus>('all');
  const [loading, setLoading] = useState(true);
  const [showAddForm, setShowAddForm] = useState(false);

  const [title, setTitle] = useState('');
  const [company, setCompany] = useState('');
  const [location, setLocation] = useState('');
  const [employmentType, setEmploymentType] = useState<'full-time' | 'part-time' | 'contract' | 'internship'>('full-time');
  const [workMode, setWorkMode] = useState<'remote' | 'hybrid' | 'onsite'>('remote');
  const [status, setStatus] = useState<TrackerStatus>('applied');
  const [jobUrl, setJobUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadTracked = async () => {
    if (!accessToken) return;
    setLoading(true);
    try {
      const res = await apiRequest<{ trackedJobs: TrackedJob[] }>('/api/jobs/tracker', {
        token: accessToken,
        onTokenRefresh: refreshSession,
      });
      setTrackedJobs(res.trackedJobs);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTracked();
  }, [accessToken]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessToken) return;
    setSubmitting(true);
    try {
      await apiRequest('/api/jobs/tracker', {
        method: 'POST',
        body: {
          title,
          company,
          location,
          employmentType,
          workMode,
          status,
          jobUrl,
          notes,
          appliedDate: status === 'applied' ? new Date().toISOString().slice(0, 10) : '',
        },
        token: accessToken,
        onTokenRefresh: refreshSession,
      });
      setTitle('');
      setCompany('');
      setLocation('');
      setJobUrl('');
      setNotes('');
      setShowAddForm(false);
      await loadTracked();
      showToast('Application Added', 'Job entry saved to your tracker.', 'success');
    } catch (err) {
      showToast('Could Not Add', err instanceof Error ? err.message : 'Check required fields.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const updateJob = async (id: number, patch: Partial<Pick<TrackedJob, 'status' | 'notes' | 'appliedDate'>>) => {
    if (!accessToken) return;
    await apiRequest(`/api/jobs/tracker/${id}`, {
      method: 'PATCH',
      body: patch,
      token: accessToken,
      onTokenRefresh: refreshSession,
    });
    setTrackedJobs((prev) => prev.map((j) => (j.id === id ? { ...j, ...patch } : j)));
    showToast('Tracker Updated', 'Application status updated.', 'success');
  };

  const removeJob = async (id: number) => {
    if (!accessToken) return;
    await apiRequest(`/api/jobs/tracker/${id}`, {
      method: 'DELETE',
      token: accessToken,
      onTokenRefresh: refreshSession,
    });
    setTrackedJobs((prev) => prev.filter((j) => j.id !== id));
    showToast('Removed', 'Application removed from tracker.', 'info');
  };

  const counts = STATUS_OPTIONS.reduce<Record<string, number>>((acc, opt) => {
    acc[opt.value] = trackedJobs.filter((j) => j.status === opt.value).length;
    return acc;
  }, {});

  const visibleJobs = filterStatus === 'all' ? trackedJobs : trackedJobs.filter((j) => j.status === filterStatus);

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#171B2D] dark:text-white">
            Job Application Tracker
          </h1>
          <p className="text-sm text-[#747B91] dark:text-slate-400 mt-1">
            Track saved roles, active applications, interviews, and recruiter notes in one structured pipeline.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Link
            to="/jobs"
            className="px-3.5 py-2.5 text-xs font-semibold text-[#171B2D] dark:text-white bg-white dark:bg-[#121726] border border-[#171B2D]/[0.12] dark:border-white/[0.12] rounded-xl hover:border-[#635BFF]/40 whitespace-nowrap shrink-0"
          >
            Browse Recommended Jobs
          </Link>
          <button
            type="button"
            onClick={() => setShowAddForm((s) => !s)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white bg-gradient-to-r from-[#635BFF] to-[#2563EB] hover:opacity-95 rounded-xl shadow-sm whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{showAddForm ? 'Cancel' : 'Add Job Application'}</span>
          </button>
        </div>
      </div>

      {/* Pipeline Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-6 gap-3">
        <button
          type="button"
          onClick={() => setFilterStatus('all')}
          className={`saas-card rounded-2xl p-4 text-left transition-colors ${
            filterStatus === 'all' ? 'border-[#635BFF]/50 bg-[#635BFF]/[0.05]' : ''
          }`}
        >
          <p className="text-xs text-[#747B91]">All Tracked</p>
          <p className="font-mono text-2xl font-bold tabular-nums text-[#171B2D] dark:text-white mt-1">
            {trackedJobs.length}
          </p>
        </button>
        {STATUS_OPTIONS.map((opt) => (
          <button
            key={opt.value}
            type="button"
            onClick={() => setFilterStatus(opt.value)}
            className={`saas-card rounded-2xl p-4 text-left transition-colors ${
              filterStatus === opt.value ? 'border-[#635BFF]/50 bg-[#635BFF]/[0.05]' : ''
            }`}
          >
            <p className="text-xs text-[#747B91]">{opt.label}</p>
            <p className="font-mono text-2xl font-bold tabular-nums text-[#171B2D] dark:text-white mt-1">
              {counts[opt.value] ?? 0}
            </p>
          </button>
        ))}
      </div>

      {/* Add Application Form */}
      {showAddForm && (
        <form onSubmit={handleAdd} className="saas-card rounded-2xl p-6 space-y-4">
          <h2 className="font-display text-base font-bold text-[#171B2D] dark:text-white">
            Log New Job Application
          </h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#171B2D] dark:text-slate-300 mb-1">
                Role Title *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Java Backend Developer"
                className="w-full px-3.5 py-2 text-sm bg-[#F7F8FC] dark:bg-[#0B0E17] border border-[#171B2D]/[0.12] dark:border-white/[0.12] rounded-xl text-[#171B2D] dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#171B2D] dark:text-slate-300 mb-1">
                Company *
              </label>
              <input
                type="text"
                required
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                placeholder="e.g., Acme Financial"
                className="w-full px-3.5 py-2 text-sm bg-[#F7F8FC] dark:bg-[#0B0E17] border border-[#171B2D]/[0.12] dark:border-white/[0.12] rounded-xl text-[#171B2D] dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#171B2D] dark:text-slate-300 mb-1">
                Location
              </label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g., Remote / Austin, TX"
                className="w-full px-3.5 py-2 text-sm bg-[#F7F8FC] dark:bg-[#0B0E17] border border-[#171B2D]/[0.12] dark:border-white/[0.12] rounded-xl text-[#171B2D] dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#171B2D] dark:text-slate-300 mb-1">
                Employment Type
              </label>
              <select
                value={employmentType}
                onChange={(e) => setEmploymentType(e.target.value as typeof employmentType)}
                className="w-full px-3.5 py-2 text-sm bg-[#F7F8FC] dark:bg-[#0B0E17] border border-[#171B2D]/[0.12] dark:border-white/[0.12] rounded-xl text-[#171B2D] dark:text-white"
              >
                <option value="full-time">Full-time</option>
                <option value="part-time">Part-time</option>
                <option value="contract">Contract</option>
                <option value="internship">Internship</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#171B2D] dark:text-slate-300 mb-1">
                Work Mode
              </label>
              <select
                value={workMode}
                onChange={(e) => setWorkMode(e.target.value as typeof workMode)}
                className="w-full px-3.5 py-2 text-sm bg-[#F7F8FC] dark:bg-[#0B0E17] border border-[#171B2D]/[0.12] dark:border-white/[0.12] rounded-xl text-[#171B2D] dark:text-white"
              >
                <option value="remote">Remote</option>
                <option value="hybrid">Hybrid</option>
                <option value="onsite">Onsite</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#171B2D] dark:text-slate-300 mb-1">
                Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as TrackerStatus)}
                className="w-full px-3.5 py-2 text-sm bg-[#F7F8FC] dark:bg-[#0B0E17] border border-[#171B2D]/[0.12] dark:border-white/[0.12] rounded-xl text-[#171B2D] dark:text-white"
              >
                {STATUS_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#171B2D] dark:text-slate-300 mb-1">
                Posting URL (optional)
              </label>
              <input
                type="url"
                value={jobUrl}
                onChange={(e) => setJobUrl(e.target.value)}
                placeholder="https://..."
                className="w-full px-3.5 py-2 text-sm bg-[#F7F8FC] dark:bg-[#0B0E17] border border-[#171B2D]/[0.12] dark:border-white/[0.12] rounded-xl text-[#171B2D] dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#171B2D] dark:text-slate-300 mb-1">
                Notes (recruiter contact, interview date, tailored resume version)
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Tailored with Python + FastAPI keywords"
                className="w-full px-3.5 py-2 text-sm bg-[#F7F8FC] dark:bg-[#0B0E17] border border-[#171B2D]/[0.12] dark:border-white/[0.12] rounded-xl text-[#171B2D] dark:text-white"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 text-xs font-semibold text-white bg-gradient-to-r from-[#635BFF] to-[#2563EB] rounded-xl shadow-sm"
            >
              {submitting ? 'Saving...' : 'Save Application'}
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="h-64 bg-white dark:bg-[#121726] border border-[#171B2D]/[0.06] rounded-2xl animate-pulse" />
      ) : visibleJobs.length === 0 ? (
        <div className="saas-card rounded-2xl p-12 text-center">
          <div className="w-12 h-12 rounded-2xl bg-[#635BFF]/10 text-[#635BFF] flex items-center justify-center mx-auto mb-4">
            <Briefcase className="w-6 h-6" />
          </div>
          <h2 className="font-display text-lg font-bold text-[#171B2D] dark:text-white">
            No tracked job applications yet
          </h2>
          <p className="text-sm text-[#747B91] mt-1.5 max-w-md mx-auto">
            Bookmark jobs from Recommended Jobs or click Add Job Application above to manage your search pipeline.
          </p>
        </div>
      ) : (
        <div className="saas-card rounded-2xl divide-y divide-[#171B2D]/[0.07] dark:divide-white/[0.07]">
          {visibleJobs.map((job) => (
            <div key={job.id} className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#747B91]">
                  <span className="font-semibold text-[#171B2D] dark:text-slate-200">{job.company}</span>
                  {job.location && (
                    <>
                      <span>·</span>
                      <span>{job.location}</span>
                    </>
                  )}
                  <span>·</span>
                  <span className="capitalize">{job.employmentType}</span>
                  <span>·</span>
                  <span className="capitalize">{job.workMode}</span>
                  {job.salaryRange && (
                    <>
                      <span>·</span>
                      <span className="font-mono">{job.salaryRange}</span>
                    </>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <h3 className="font-display text-base font-bold text-[#171B2D] dark:text-white">{job.title}</h3>
                  {job.jobUrl && (
                    <a
                      href={job.jobUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#635BFF] hover:underline inline-flex items-center gap-1 text-xs"
                    >
                      <span>Posting</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>

                <input
                  type="text"
                  defaultValue={job.notes}
                  onBlur={(e) => {
                    if (e.target.value !== job.notes) {
                      updateJob(job.id, { notes: e.target.value });
                    }
                  }}
                  placeholder="Add notes (saved automatically on blur)..."
                  className="w-full max-w-xl px-3 py-1.5 text-xs bg-[#F7F8FC] dark:bg-[#0B0E17] border border-[#171B2D]/[0.08] dark:border-white/[0.08] rounded-lg text-[#171B2D] dark:text-slate-300"
                />
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                <select
                  value={job.status}
                  onChange={(e) => updateJob(job.id, { status: e.target.value as TrackerStatus })}
                  aria-label={`Status for ${job.title}`}
                  className="px-3 py-2 text-xs font-semibold bg-[#F7F8FC] dark:bg-[#0B0E17] border border-[#171B2D]/[0.12] dark:border-white/[0.12] rounded-xl text-[#171B2D] dark:text-white"
                >
                  {STATUS_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => removeJob(job.id)}
                  aria-label={`Delete ${job.title}`}
                  className="p-2 rounded-xl border border-[#171B2D]/[0.1] dark:border-white/[0.1] text-[#747B91] hover:text-red-600 hover:border-red-300 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </PageTransition>
  );
}
