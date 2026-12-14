import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { ArrowRight, Bookmark, BookmarkCheck, Info, Search } from 'lucide-react';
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
  employmentType: 'full-time' | 'part-time' | 'contract' | 'internship';
  experienceLevel: 'entry' | 'mid' | 'senior';
  salaryRange: string;
  requiredSkills: string[];
  matchedSkills: string[];
  missingSkills: string[];
  matchPercentage: number | null;
  description: string;
  isSampleData: boolean;
  isSaved: boolean;
  trackerStatus: string | null;
}

export default function JobDiscoveryPage() {
  const { accessToken, refreshSession } = useAuth();
  const { showToast } = useToast();
  const [jobs, setJobs] = useState<JobListing[]>([]);
  const [notice, setNotice] = useState('');
  const [hasResumeBaseline, setHasResumeBaseline] = useState(false);
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('all');
  const [experience, setExperience] = useState('all');
  const [workMode, setWorkMode] = useState('all');
  const [employmentType, setEmploymentType] = useState('all');
  const [skill, setSkill] = useState('');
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
      if (employmentType !== 'all') params.set('employmentType', employmentType);
      if (skill) params.set('skill', skill);
      if (location) params.set('location', location);

      const res = await apiRequest<{ datasetNotice: string; hasResumeBaseline: boolean; jobs: JobListing[] }>(
        `/api/jobs/discover?${params.toString()}`,
        { token: accessToken, onTokenRefresh: refreshSession }
      );
      setNotice(res.datasetNotice);
      setHasResumeBaseline(Boolean(res.hasResumeBaseline));
      setJobs(res.jobs);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadJobs();
  }, [accessToken, category, experience, workMode, employmentType]);

  const toggleSave = async (job: JobListing) => {
    if (!accessToken) return;
    if (job.isSaved) {
      await apiRequest(`/api/jobs/save/${job.id}`, {
        method: 'DELETE',
        token: accessToken,
        onTokenRefresh: refreshSession,
      });
      showToast('Removed Bookmark', `${job.title} removed from Job Tracker.`, 'info');
    } else {
      await apiRequest(`/api/jobs/save/${job.id}`, {
        method: 'POST',
        token: accessToken,
        onTokenRefresh: refreshSession,
      });
      showToast('Saved to Job Tracker', `${job.title} added to your application tracker.`, 'success');
    }
    setJobs((prev) =>
      prev.map((j) =>
        j.id === job.id ? { ...j, isSaved: !j.isSaved, trackerStatus: !j.isSaved ? 'saved' : null } : j
      )
    );
  };

  const visibleJobs = savedOnly ? jobs.filter((j) => j.isSaved) : jobs;

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#171B2D] dark:text-white">
            Recommended Jobs & Role Discovery
          </h1>
          <p className="text-sm text-[#747B91] dark:text-slate-400 mt-1">
            Ranked by resume skill overlap with filters for domain, employment type, experience level, work mode, and skill.
          </p>
        </div>
        <Link
          to="/job-tracker"
          className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-[#171B2D] dark:text-slate-200 bg-white dark:bg-[#121726] border border-[#171B2D]/[0.12] dark:border-white/[0.12] hover:border-[#635BFF]/40 rounded-xl whitespace-nowrap shrink-0"
        >
          <span>Open Job Tracker</span>
          <ArrowRight className="w-3.5 h-3.5 text-[#635BFF]" />
        </Link>
      </div>

      {notice && (
        <div className="p-3.5 rounded-2xl bg-[#F59E0B]/[0.08] border border-[#F59E0B]/25 text-xs text-[#B45309] dark:text-[#F59E0B] flex items-center gap-2">
          <Info className="w-4 h-4 shrink-0" />
          <span>
            {notice}
            {!hasResumeBaseline ? ' Upload a resume to unlock personalized match percentages.' : ''}
          </span>
        </div>
      )}

      {/* Search & Filters */}
      <div className="saas-card rounded-2xl p-4 grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[#747B91] absolute left-3 top-3" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && loadJobs()}
            placeholder="Search role or company"
            className="w-full pl-9 pr-3 py-2 text-sm bg-[#F7F8FC] dark:bg-[#0B0E17] border border-[#171B2D]/[0.12] dark:border-white/[0.12] rounded-xl text-[#171B2D] dark:text-white"
          />
        </div>
        <select
          aria-label="Filter by category"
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
          aria-label="Filter by experience level"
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
          aria-label="Filter by work mode"
          value={workMode}
          onChange={(e) => setWorkMode(e.target.value)}
          className="px-3 py-2 text-sm bg-[#F7F8FC] dark:bg-[#0B0E17] border border-[#171B2D]/[0.12] dark:border-white/[0.12] rounded-xl text-[#171B2D] dark:text-white"
        >
          <option value="all">All Work Modes</option>
          <option value="remote">Remote</option>
          <option value="hybrid">Hybrid</option>
          <option value="onsite">Onsite</option>
        </select>
        <select
          aria-label="Filter by employment type"
          value={employmentType}
          onChange={(e) => setEmploymentType(e.target.value)}
          className="px-3 py-2 text-sm bg-[#F7F8FC] dark:bg-[#0B0E17] border border-[#171B2D]/[0.12] dark:border-white/[0.12] rounded-xl text-[#171B2D] dark:text-white"
        >
          <option value="all">All Employment Types</option>
          <option value="full-time">Full-time</option>
          <option value="part-time">Part-time</option>
          <option value="contract">Contract</option>
          <option value="internship">Internship</option>
        </select>
        <input
          type="text"
          value={skill}
          onChange={(e) => setSkill(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && loadJobs()}
          placeholder="Filter by skill (e.g., Java, Python)"
          className="px-3 py-2 text-sm bg-[#F7F8FC] dark:bg-[#0B0E17] border border-[#171B2D]/[0.12] dark:border-white/[0.12] rounded-xl text-[#171B2D] dark:text-white"
        />
        <input
          type="text"
          value={location}
          onChange={(e) => setLocation(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && loadJobs()}
          placeholder="Location (e.g., Austin, Remote)"
          className="px-3 py-2 text-sm bg-[#F7F8FC] dark:bg-[#0B0E17] border border-[#171B2D]/[0.12] dark:border-white/[0.12] rounded-xl text-[#171B2D] dark:text-white"
        />
        <button
          type="button"
          onClick={loadJobs}
          className="px-4 py-2 text-xs font-semibold text-white bg-gradient-to-r from-[#635BFF] to-[#2563EB] hover:opacity-95 rounded-xl shrink-0"
        >
          Apply Filters
        </button>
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
                      {job.company} · {job.location} · <span className="capitalize">{job.workMode}</span> ·{' '}
                      <span className="capitalize">{job.employmentType}</span>
                    </p>
                    <h2 className="font-display text-base font-bold text-[#171B2D] dark:text-white mt-1">
                      {job.title}
                    </h2>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {job.matchPercentage !== null && (
                      <div className="text-right">
                        <p className="font-mono text-sm font-bold tabular-nums text-[#635BFF]">
                          {job.matchPercentage}% Match
                        </p>
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => toggleSave(job)}
                      className="p-2 rounded-xl border border-[#171B2D]/[0.1] dark:border-white/[0.1] hover:border-[#635BFF]/40 text-[#747B91] dark:text-slate-300 shrink-0 transition-colors"
                      aria-label={job.isSaved ? 'Remove from tracker' : 'Save to job tracker'}
                    >
                      {job.isSaved ? (
                        <BookmarkCheck className="w-4 h-4 text-[#635BFF]" />
                      ) : (
                        <Bookmark className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>
                <p className="text-xs text-[#747B91] dark:text-slate-400 mt-3 leading-relaxed">{job.description}</p>
              </div>

              <div className="mt-4 pt-3 border-t border-[#171B2D]/[0.06] dark:border-white/[0.06] text-xs space-y-1.5">
                {job.matchedSkills.length > 0 && (
                  <p className="text-[#16A36A]">
                    <strong>Matched:</strong> {job.matchedSkills.join(' · ')}
                  </p>
                )}
                {job.missingSkills.length > 0 ? (
                  <p className="text-[#747B91] dark:text-slate-400">
                    <strong>Missing:</strong> {job.missingSkills.join(' · ')}
                  </p>
                ) : (
                  <p className="text-[#171B2D] dark:text-slate-300">
                    <strong>Skills:</strong> {job.requiredSkills.join(' · ')}
                  </p>
                )}
                <div className="flex items-center justify-between gap-2 text-[#747B91] font-mono pt-1">
                  <span>
                    <span className="capitalize">{job.experienceLevel}</span> · {job.salaryRange} · Sample Dataset
                  </span>
                  {job.trackerStatus && (
                    <Link to="/job-tracker" className="text-[#635BFF] hover:underline capitalize font-sans font-semibold">
                      Tracker: {job.trackerStatus}
                    </Link>
                  )}
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      )}
    </PageTransition>
  );
}
