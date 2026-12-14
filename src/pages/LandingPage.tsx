import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { ArrowRight, CheckCircle2, Compass, FileSearch, Layers, Target } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { CareerLensLogo } from '../components/AnimatedPrimitives';

export default function LandingPage() {
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-[#F7F8FC] dark:bg-[#0B0E17] text-[#171B2D] dark:text-slate-100 relative overflow-hidden">
      {/* Subtle Ambient Light-Blue & Violet Top Radial Wash */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[560px] bg-[radial-gradient(ellipse_80%_60%_at_50%_-10%,rgba(99,91,255,0.12),rgba(37,99,235,0.06)_50%,transparent_100%)]"
      />

      {/* Strict 3-Zone Top Bar Contract */}
      <header className="relative border-b border-[#171B2D]/[0.07] dark:border-white/[0.07] bg-white/80 dark:bg-[#121726]/80 backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <Link to="/" className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
            <CareerLensLogo size={28} />
            <span className="font-display text-lg font-bold tracking-tight text-[#171B2D] dark:text-white">
              CareerLens
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#747B91] dark:text-slate-300">
            <a href="#capabilities" className="hover:text-[#171B2D] dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Capabilities
            </a>
            <a href="#methodology" className="hover:text-[#171B2D] dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Methodology
            </a>
            <a href="#career-tracks" className="hover:text-[#171B2D] dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Career Paths
            </a>
            <Link to="/login" className="hover:text-[#171B2D] dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Sign In
            </Link>
          </nav>

          <div className="flex items-center shrink-0">
            <Link
              to={user ? (user.role === 'admin' ? '/admin/dashboard' : '/dashboard') : '/register'}
              className="px-4 py-2 text-xs font-semibold text-white bg-gradient-to-r from-[#635BFF] to-[#2563EB] hover:opacity-95 rounded-xl shadow-sm transition-all whitespace-nowrap shrink-0"
            >
              {user ? 'Open Workspace' : 'Get Started'}
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative max-w-6xl mx-auto px-6 py-16 lg:py-24">
        <div className="grid lg:grid-cols-12 gap-12 items-stretch">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6 flex flex-col justify-center"
          >
            <p className="text-xs font-semibold text-[#635BFF] mb-3">
              Smart Resume Analyzer · Skill Taxonomy · Career Intelligence
            </p>
            <h1 className="font-display text-4xl lg:text-[48px] font-bold tracking-tight text-[#171B2D] dark:text-white leading-[1.1] [text-wrap:balance]">
              Explainable resume diagnostics and precision career mapping.
            </h1>
            <p className="mt-5 text-base text-[#747B91] dark:text-slate-300 leading-relaxed max-w-xl">
              Upload a PDF or DOCX resume to uncover normalized skill gaps, inspect ATS compatibility indicators, benchmark against job descriptions, and execute a personalized learning roadmap.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link
                to={user ? '/resumes/upload' : '/register'}
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-gradient-to-r from-[#635BFF] to-[#2563EB] hover:opacity-95 rounded-xl shadow-md shadow-[#635BFF]/20 transition-all whitespace-nowrap shrink-0"
              >
                <span>Analyze Your Resume</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/login"
                className="px-5 py-3 text-sm font-semibold text-[#171B2D] dark:text-white bg-white dark:bg-[#121726] border border-[#171B2D]/10 dark:border-white/10 hover:bg-slate-50 dark:hover:bg-white/5 rounded-xl transition-colors whitespace-nowrap shrink-0"
              >
                Sign In to Workspace
              </Link>
            </div>
            <p className="mt-5 text-xs text-[#747B91] dark:text-slate-400">
              Supports PDF & DOCX · Private data isolation · Explicit AI consent controls
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6"
          >
            <div className="h-full min-h-[320px] rounded-2xl overflow-hidden border border-[#171B2D]/10 dark:border-white/10 shadow-xl shadow-[#635BFF]/10 bg-white dark:bg-[#121726]">
              <img
                src="/src/assets/images/hero_career_workspace_1796634378580.jpg"
                alt="Editorial workspace with printed resume portfolio and laptop"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </motion.div>
        </div>

        {/* Full-Width Key Metrics Strip */}
        <div className="mt-14 grid sm:grid-cols-2 lg:grid-cols-4 gap-4 border-t border-[#171B2D]/[0.08] dark:border-white/[0.08] pt-10">
          {[
            { num: '10 Metrics', desc: 'Structured resume quality rubric' },
            { num: '15 Roles', desc: 'Weighted career benchmark tracks' },
            { num: '70+ Skills', desc: 'Normalized technical & soft taxonomy' },
            { num: 'PDF + DOCX', desc: 'Bi-directional parsing and clean export' },
          ].map((stat) => (
            <div key={stat.num} className="saas-card rounded-2xl p-5">
              <p className="font-mono text-2xl font-bold text-[#171B2D] dark:text-white tabular-nums">{stat.num}</p>
              <p className="text-xs text-[#747B91] dark:text-slate-400 mt-1">{stat.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Capabilities Asymmetric Bento Grid */}
      <section id="capabilities" className="max-w-6xl mx-auto px-6 py-16 border-t border-[#171B2D]/[0.07] dark:border-white/[0.07]">
        <div className="max-w-2xl mb-10">
          <h2 className="font-display text-2xl lg:text-3xl font-bold tracking-tight text-[#171B2D] dark:text-white">
            01. End-to-End Career Intelligence
          </h2>
          <p className="mt-3 text-[#747B91] dark:text-slate-400">
            Every recommendation traces directly back to extracted resume evidence, skill weights, and role benchmarks.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          <div className="md:col-span-2 saas-card rounded-2xl p-6 flex flex-col justify-between">
            <div>
              <div className="w-10 h-10 rounded-xl bg-[#635BFF]/10 text-[#635BFF] flex items-center justify-center mb-4">
                <FileSearch className="w-5 h-5" />
              </div>
              <h3 className="font-display text-lg font-semibold text-[#171B2D] dark:text-white">
                Multi-Layer Resume Parsing & Weakness Diagnostics
              </h3>
              <p className="mt-2 text-sm text-[#747B91] dark:text-slate-400 leading-relaxed">
                Extracts contact headers, experience bullets, projects, education, certifications, and normalized skills from PDF and DOCX files. Identifies missing quantified metrics, weak verbs, and structural gaps with side-by-side improved wording examples.
              </p>
            </div>
            <p className="mt-6 text-xs text-[#747B91] dark:text-slate-400">
              Quality Rubric · ATS Compatibility Indicator · Never Fabricates Credentials
            </p>
          </div>

          <div className="saas-card rounded-2xl p-6">
            <div className="w-10 h-10 rounded-xl bg-[#2563EB]/10 text-[#2563EB] flex items-center justify-center mb-4">
              <Compass className="w-5 h-5" />
            </div>
            <h3 className="font-display text-lg font-semibold text-[#171B2D] dark:text-white">
              Explainable Career Matching
            </h3>
            <p className="mt-2 text-sm text-[#747B91] dark:text-slate-400 leading-relaxed">
              Combines weighted required/preferred skill coverage with TF-IDF cosine similarity and your career preferences to rank fitting roles transparently.
            </p>
          </div>

          <div className="saas-card rounded-2xl p-6">
            <div className="w-10 h-10 rounded-xl bg-[#16A36A]/10 text-[#16A36A] flex items-center justify-center mb-4">
              <Target className="w-5 h-5" />
            </div>
            <h3 className="font-display text-lg font-semibold text-[#171B2D] dark:text-white">
              Job Description Alignment
            </h3>
            <p className="mt-2 text-sm text-[#747B91] dark:text-slate-400 leading-relaxed">
              Paste any job posting to distinguish required vs preferred skills, spot missing keywords, and compare compatibility across multiple roles.
            </p>
          </div>

          <div className="md:col-span-2 saas-card rounded-2xl p-6 grid sm:grid-cols-2 gap-6 items-center">
            <div>
              <div className="w-10 h-10 rounded-xl bg-[#635BFF]/10 text-[#635BFF] flex items-center justify-center mb-4">
                <Layers className="w-5 h-5" />
              </div>
              <h3 className="font-display text-lg font-semibold text-[#171B2D] dark:text-white">
                Skill Gap Analysis & Tracked Roadmaps
              </h3>
              <p className="mt-2 text-sm text-[#747B91] dark:text-slate-400 leading-relaxed">
                Separates verified skills, adjacent partial skills, and priority gaps into phased study modules with curated official documentation and interactive completion tracking.
              </p>
            </div>
            <div className="rounded-xl overflow-hidden border border-[#171B2D]/10 dark:border-white/10 h-44 bg-slate-100 dark:bg-slate-800">
              <img
                src="/src/assets/images/career_roadmap_editorial_1796634378349.jpg"
                alt="Structured career planning notebooks on architectural table"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Methodology */}
      <section id="methodology" className="max-w-6xl mx-auto px-6 py-16 border-t border-[#171B2D]/[0.07] dark:border-white/[0.07]">
        <div className="grid lg:grid-cols-2 gap-12">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-[#171B2D] dark:text-white">
              02. Built for Explainability & Privacy
            </h2>
            <p className="mt-3 text-sm text-[#747B91] dark:text-slate-400 leading-relaxed">
              Every score inside CareerLens shows its weighted breakdown, matched keywords, and missing prerequisites.
            </p>
          </div>
          <div className="space-y-4">
            {[
              'ATS scores are clearly disclosed as structural and keyword estimates rather than proprietary vendor verdicts.',
              'AI rewriting requires explicit user approval and never invents employment history, degrees, or metrics.',
              'External AI processing respects per-account consent toggles and stores no private resume content in admin logs.',
            ].map((point) => (
              <div key={point} className="flex items-start gap-3">
                <CheckCircle2 className="w-4 h-4 text-[#16A36A] shrink-0 mt-0.5" />
                <p className="text-sm text-[#171B2D] dark:text-slate-300">{point}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Supported Career Tracks */}
      <section id="career-tracks" className="max-w-6xl mx-auto px-6 py-16 border-t border-[#171B2D]/[0.07] dark:border-white/[0.07]">
        <h2 className="font-display text-2xl font-bold tracking-tight text-[#171B2D] dark:text-white mb-6">
          03. Supported Career Tracks
        </h2>
        <div className="grid sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
          {[
            'Full Stack Developer',
            'Frontend Developer',
            'Backend Developer',
            'Data Analyst',
            'Data Scientist',
            'Machine Learning Engineer',
            'AI Engineer',
            'Cloud Engineer',
            'DevOps Engineer',
            'Cybersecurity Analyst',
            'Software Engineer',
            'Business Analyst',
            'UI/UX Designer',
            'Database Administrator',
            'QA Engineer',
          ].map((role) => (
            <div
              key={role}
              className="saas-card rounded-xl px-4 py-3 text-sm font-medium text-[#171B2D] dark:text-slate-200"
            >
              {role}
            </div>
          ))}
        </div>
      </section>

      <footer className="border-t border-[#171B2D]/[0.07] dark:border-white/[0.07] bg-white dark:bg-[#121726]">
        <div className="max-w-6xl mx-auto px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#747B91] dark:text-slate-400">
          <span>CareerLens — Smart Resume Analyzer & Career Recommendation System</span>
          <div className="flex items-center gap-6">
            <Link to="/register" className="hover:text-[#171B2D] dark:hover:text-white">Register</Link>
            <Link to="/login" className="hover:text-[#171B2D] dark:hover:text-white">Sign In</Link>
            <Link to="/forgot-password" className="hover:text-[#171B2D] dark:hover:text-white">Reset Password</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
