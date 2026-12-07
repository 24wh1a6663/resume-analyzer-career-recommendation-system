import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Compass, FileSearch, Layers, Target } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function LandingPage() {
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 backdrop-blur-sm sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <Link to="/" className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0">
            CareerLens
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
            <a href="#capabilities" className="hover:text-slate-900 dark:hover:text-white hover:underline underline-offset-4 whitespace-nowrap shrink-0">
              Capabilities
            </a>
            <a href="#methodology" className="hover:text-slate-900 dark:hover:text-white hover:underline underline-offset-4 whitespace-nowrap shrink-0">
              Methodology
            </a>
            <a href="#career-tracks" className="hover:text-slate-900 dark:hover:text-white hover:underline underline-offset-4 whitespace-nowrap shrink-0">
              Career Paths
            </a>
            <Link to="/login" className="hover:text-slate-900 dark:hover:text-white hover:underline underline-offset-4 whitespace-nowrap shrink-0">
              Sign In
            </Link>
          </nav>

          <div className="flex items-center shrink-0">
            <Link
              to={user ? '/dashboard' : '/register'}
              className="px-4 py-2 text-xs font-medium text-white bg-blue-800 hover:bg-blue-900 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              {user ? 'Open Workspace' : 'Create Account'}
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="max-w-6xl mx-auto px-6 py-16 lg:py-24">
        <div className="grid lg:grid-cols-12 gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-xs font-medium text-blue-800 dark:text-blue-400 mb-3">
              Resume Diagnostics · Skill Taxonomy · Career Mapping
            </p>
            <h1 className="font-display text-4xl lg:text-[48px] font-bold tracking-tight text-slate-900 dark:text-white leading-[1.1] [text-wrap:balance]">
              Explainable resume analysis and structured career planning.
            </h1>
            <p className="mt-5 text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
              Upload your PDF or DOCX resume to extract normalized skills, inspect ATS compatibility indicators, compare against live job descriptions, and build a tracked learning roadmap.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link
                to={user ? '/resumes/upload' : '/register'}
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium text-white bg-blue-800 hover:bg-blue-900 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <span>Analyze Your Resume</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/login"
                className="px-5 py-3 text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Sign In to Workspace
              </Link>
            </div>
            <p className="mt-5 text-xs text-slate-500 dark:text-slate-400">
              Supports PDF & DOCX · Private user data isolation · Transparent AI consent controls
            </p>
          </div>

          <div className="lg:col-span-6">
            <div className="h-full min-h-[320px] rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-200 dark:bg-slate-800">
              <img
                src="/src/assets/images/hero_career_workspace_1796634378580.jpg"
                alt="Editorial workspace with printed resume portfolio and laptop"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>

        {/* Full-Width Key Platform Capabilities Strip */}
        <div className="mt-12 grid sm:grid-cols-2 lg:grid-cols-4 gap-4 border-t border-slate-200 dark:border-slate-800 pt-10">
          <div>
            <p className="font-mono text-2xl font-semibold text-slate-900 dark:text-white tabular-nums">10 Metrics</p>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">Structured resume quality rubric</p>
          </div>
          <div>
            <p className="font-mono text-2xl font-semibold text-slate-900 dark:text-white tabular-nums">15 Roles</p>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">Weighted career benchmark tracks</p>
          </div>
          <div>
            <p className="font-mono text-2xl font-semibold text-slate-900 dark:text-white tabular-nums">70+ Skills</p>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">Normalized technical & soft taxonomy</p>
          </div>
          <div>
            <p className="font-mono text-2xl font-semibold text-slate-900 dark:text-white tabular-nums">PDF + DOCX</p>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">Bi-directional parsing and clean export</p>
          </div>
        </div>
      </section>

      {/* Capabilities Asymmetric Bento Grid */}
      <section id="capabilities" className="max-w-6xl mx-auto px-6 py-16 border-t border-slate-200 dark:border-slate-800">
        <div className="max-w-2xl mb-10">
          <h2 className="font-display text-2xl lg:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            01. End-to-End Career Intelligence
          </h2>
          <p className="mt-3 text-slate-600 dark:text-slate-400">
            Every recommendation traces directly back to extracted resume evidence, skill weights, and role benchmarks.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          <div className="md:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col justify-between">
            <div>
              <FileSearch className="w-5 h-5 text-blue-800 dark:text-blue-400 mb-4" />
              <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                Multi-Layer Resume Parsing & Weakness Diagnostics
              </h3>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Extracts contact headers, experience bullets, projects, education, certifications, and normalized skills from PDF and DOCX files. Identifies missing quantified metrics, weak verbs, and structural gaps with side-by-side improved wording examples.
              </p>
            </div>
            <p className="mt-6 text-xs text-slate-500 dark:text-slate-400">
              Quality Rubric · ATS Compatibility Indicator · Never Fabricates Credentials
            </p>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
            <Compass className="w-5 h-5 text-blue-800 dark:text-blue-400 mb-4" />
            <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              Explainable Career Matching
            </h3>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Combines weighted required/preferred skill coverage with TF-IDF cosine similarity and your career preferences to rank fitting roles transparently.
            </p>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
            <Target className="w-5 h-5 text-blue-800 dark:text-blue-400 mb-4" />
            <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              Job Description Alignment
            </h3>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Paste any job posting to distinguish required vs preferred skills, spot missing keywords, and compare compatibility across multiple roles.
            </p>
          </div>

          <div className="md:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 grid sm:grid-cols-2 gap-6 items-center">
            <div>
              <Layers className="w-5 h-5 text-blue-800 dark:text-blue-400 mb-4" />
              <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                Skill Gap Analysis & Tracked Roadmaps
              </h3>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Separates verified skills, adjacent partial skills, and priority gaps into phased study modules with curated official documentation and interactive completion tracking.
              </p>
            </div>
            <div className="rounded-lg overflow-hidden border border-slate-200 dark:border-slate-800 h-44 bg-slate-100 dark:bg-slate-800">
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

      {/* Methodology & Transparency */}
      <section id="methodology" className="max-w-6xl mx-auto px-6 py-16 border-t border-slate-200 dark:border-slate-800">
        <div className="grid lg:grid-cols-2 gap-12">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              02. Built for Explainability & Privacy
            </h2>
            <p className="mt-3 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Black-box percentages frustrate job seekers. Every score inside CareerLens shows its formula breakdown, matched keywords, and missing prerequisites.
            </p>
          </div>
          <div className="space-y-4">
            {[
              'ATS scores are clearly disclosed as structural & keyword estimates rather than proprietary vendor verdicts.',
              'AI rewriting requires explicit user approval and never invents employment history, degrees, or metrics.',
              'External AI processing respects per-account consent toggles and stores no resume content in admin logs.',
            ].map((point) => (
              <div key={point} className="flex items-start gap-3">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <p className="text-sm text-slate-700 dark:text-slate-300">{point}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Supported Career Tracks */}
      <section id="career-tracks" className="max-w-6xl mx-auto px-6 py-16 border-t border-slate-200 dark:border-slate-800">
        <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white mb-6">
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
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-4 py-3 text-sm font-medium text-slate-800 dark:text-slate-200"
            >
              {role}
            </div>
          ))}
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="max-w-6xl mx-auto px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <span>CareerLens — Smart Resume Analyzer & Career Recommendation System</span>
          <div className="flex items-center gap-6">
            <Link to="/register" className="hover:text-slate-900 dark:hover:text-white">Register</Link>
            <Link to="/login" className="hover:text-slate-900 dark:hover:text-white">Sign In</Link>
            <Link to="/forgot-password" className="hover:text-slate-900 dark:hover:text-white">Reset Password</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
