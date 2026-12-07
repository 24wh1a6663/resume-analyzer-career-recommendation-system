import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Bookmark, BookmarkCheck, Info, Search } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';
import { PageTransition } from '../components/AnimatedPrimitives';
import { useToast } from '../components/ToastProvider';

interface JobListing {
  id: number;
  title: string;
  company: string;
  category: string;
  location: string;
  workMode: 'remote' | 'hybrid' | 'onsite';
  experienceLevel: 'entry' | 'mid' | 'senior';
  salaryRange: string;
  requiredSkills: string[];
  description: string;
  isSampleData: boolean;
  isSaved: boolean;
}

export default function JobDiscoveryPage() {
  const { accessToken, refreshSession } = useAuth();
  const { showToast } = useToast();
  const [jobs, setJobs] = useState<JobListing[]>([]);
  const [notice, setNotice] = useState('');
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('all');
  const [experience, setExperience] = useState('all');
  const [workMode, setWorkMode] = useState('all');
  const [location, setLocation] = useState('');
  const [savedOnly, setSavedOnly] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadJobs = async () => {
    if (!accessToken) return;
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q) params.set('q', q);
      if (category !== 'all') params.set('category', category);
      if (experience !== 'all') params.set('experience', experience);
      if (workMode !== 'all') params.set('workMode', workMode);
      if (location) params.set('location', location);

      const res = await apiRequest<{ datasetNotice: string; jobs: JobListing[] }>(
        `/api/jobs/discover?${params.toString()}`,
        { token: accessToken, onTokenRefresh: refreshSession }
      );
      setNotice(res.datasetNotice);
      setJobs(res.jobs);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadJobs();
  }, [accessToken, category, experience, workMode]);

  const toggleSave = async (job: JobListing) => {
    if (!accessToken) return;
    if (job.isSaved) {
      await apiRequest(`/api/jobs/save/${job.id}`, {
        method: 'DELETE',
        token: accessToken,
        onTokenRefresh: refreshSession,
      });
      showToast('Removed Bookmark', `${job.title} removed from saved roles.`, 'info');
    } else {
      await apiRequest(`/api/jobs/save/${job.id}`, {
        method: 'POST',
        token: accessToken,
        onTokenRefresh: refreshSession,
      });
      showToast('Job Saved', `${job.title} bookmarked for later comparison.`, 'success');
    }
    setJobs((prev) => prev.map((j) => (j.id === job.id ? { ...j, isSaved: !j.isSaved } : j)));
  };

  const visibleJobs = savedOnly ? jobs.filter((j) => j.isSaved) : jobs;

  return (
    <PageTransition className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#171B2D] dark:text-white">
          Job Role & Opportunity Discovery
        </h1>
        <p className="text-sm text-[#747B91] dark:text-slate-400 mt-1">
          Explore benchmark job templates by category, required skills, experience level, and work mode.
        </p>
      </div>

      {notice && (
        <div className="p-3.5 rounded-2xl bg-[#F59E0B]/[0.08] border border-[#F59E0B]/25 text-xs text-[#B45309] dark:text-[#F59E0B] flex items-center gap-2">
          <Info className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Search & Filters */}
      <div className="saas-card rounded-2xl p-4 grid sm:grid-cols-2 lg:grid-cols-6 gap-3">
        <div className="lg:col-span-2 relative">
          <Search className="w-4 h-4 text-[#747B91] absolute left-3 top-3" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && loadJobs()}
            placeholder="Search title or skill (e.g., React, Python)"
            className="w-full pl-9 pr-3 py-2 text-sm bg-[#F7F8FC] dark:bg-[#0B0E17] border border-[#171B2D]/[0.12] dark:border-white/[0.12] rounded-xl text-[#171B2D] dark:text-white"
          />
        </div>
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="px-3 py-2 text-sm bg-[#F7F8FC] dark:bg-[#0B0E17] border border-[#171B2D]/[0.12] dark:border-white/[0.12] rounded-xl text-[#171B2D] dark:text-white"
        >
          <option value="all">All Categories</option>
          <option value="Software Engineering">Software Engineering</option>
          <option value="AI & Machine Learning">AI & Machine Learning</option>
          <option value="Data & Analytics">Data & Analytics</option>
          <option value="Cloud & Infrastructure">Cloud & Infrastructure</option>
          <option value="Quality & Testing">Quality & Testing</option>
          <option value="Security">Security</option>
        </select>
        <select
          value={experience}
          onChange={(e) => setExperience(e.target.value)}
          className="px-3 py-2 text-sm bg-[#F7F8FC] dark:bg-[#0B0E17] border border-[#171B2D]/[0.12] dark:border-white/[0.12] rounded-xl text-[#171B2D] dark:text-white"
        >
          <option value="all">All Levels</option>
          <option value="entry">Entry Level</option>
          <option value="mid">Mid Level</option>
          <option value="senior">Senior Level</option>
        </select>
        <select
          value={workMode}
          onChange={(e) => setWorkMode(e.target.value)}
          className="px-3 py-2 text-sm bg-[#F7F8FC] dark:bg-[#0B0E17] border border-[#171B2D]/[0.12] dark:border-white/[0.12] rounded-xl text-[#171B2D] dark:text-white"
        >
          <option value="all">All Work Modes</option>
          <option value="remote">Remote</option>
          <option value="hybrid">Hybrid</option>
          <option value="onsite">Onsite</option>
        </select>
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="Location"
            className="w-full px-3 py-2 text-sm bg-[#F7F8FC] dark:bg-[#0B0E17] border border-[#171B2D]/[0.12] dark:border-white/[0.12] rounded-xl text-[#171B2D] dark:text-white"
          />
          <button
            type="button"
            onClick={loadJobs}
            className="px-3.5 py-2 text-xs font-semibold text-white bg-gradient-to-r from-[#635BFF] to-[#2563EB] hover:opacity-95 rounded-xl shrink-0"
          >
            Search
          </button>
        </div>
      </div>

      <div className="flex items-center justify-between">
        <p className="text-xs text-[#747B91]">Showing {visibleJobs.length} sample listings</p>
        <button
          type="button"
          onClick={() => setSavedOnly((s) => !s)}
          className={`px-3.5 py-1.5 text-xs font-semibold rounded-xl border transition-colors ${
            savedOnly
              ? 'bg-[#635BFF]/10 text-[#635BFF] border-[#635BFF]/30'
              : 'bg-white dark:bg-[#121726] text-[#747B91] dark:text-slate-300 border-[#171B2D]/[0.1] dark:border-white/[0.1]'
          }`}
        >
          {savedOnly ? 'Showing Saved Only' : 'Show Saved Only'}
        </button>
      </div>

      {loading ? (
        <div className="h-64 bg-white dark:bg-[#121726] border border-[#171B2D]/[0.06] rounded-2xl animate-pulse" />
      ) : visibleJobs.length === 0 ? (
        <div className="saas-card rounded-2xl p-10 text-center text-sm text-[#747B91]">
          No sample opportunities matched those filters.
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {visibleJobs.map((job) => (
            <motion.div
              key={job.id}
              whileHover={{ y: -2 }}
              className="saas-card rounded-2xl p-6 flex flex-col justify-between transition-all hover:border-[#635BFF]/35"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs text-[#747B91]">
                      {job.company} · {job.location} · <span className="capitalize">{job.workMode}</span>
                    </p>
                    <h2 className="font-display text-base font-bold text-[#171B2D] dark:text-white mt-1">
                      {job.title}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleSave(job)}
                    className="p-2 rounded-xl border border-[#171B2D]/[0.1] dark:border-white/[0.1] hover:border-[#635BFF]/40 text-[#747B91] dark:text-slate-300 shrink-0 transition-colors"
                    aria-label={job.isSaved ? 'Unsave job' : 'Save job'}
                  >
                    {job.isSaved ? (
                      <BookmarkCheck className="w-4 h-4 text-[#635BFF]" />
                    ) : (
                      <Bookmark className="w-4 h-4" />
                    )}
                  </button>
                </div>
                <p className="text-xs text-[#747B91] dark:text-slate-400 mt-3 leading-relaxed">{job.description}</p>
              </div>

              <div className="mt-4 pt-3 border-t border-[#171B2D]/[0.06] dark:border-white/[0.06] text-xs space-y-1">
                <p className="text-[#171B2D] dark:text-slate-300">
                  <strong>Skills:</strong> {job.requiredSkills.join(' · ')}
                </p>
                <p className="text-[#747B91] font-mono">
                  <span className="capitalize">{job.experienceLevel}</span> · {job.salaryRange} · Sample Dataset
                </p>
              </div>
            </motion.div>
          ))}
        </div>
      )}
    </PageTransition>
  );
}
