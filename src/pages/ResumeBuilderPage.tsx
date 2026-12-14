import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CheckCircle2, Download, Eye, LayoutTemplate, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiDownloadBlob, apiRequest } from '../services/api';
import { PageTransition } from '../components/AnimatedPrimitives';
import { useToast } from '../components/ToastProvider';

type ResumeTemplateId = 'classic' | 'modern' | 'compact';

interface ResumeOption {
  id: number;
  title: string;
  version: number;
}

interface RewriteSuggestion {
  aiPowered: boolean;
  improvedSummary: string;
  improvedExperience: { original: string; improved: string; rationale: string }[];
  improvedProjects: { original: string; improved: string; rationale: string }[];
  improvedAchievements?: { original: string; improved: string; rationale: string }[];
  suggestedKeywords: string[];
  naturalKeywordTips?: string[];
  actionVerbs: string[];
}

const TEMPLATE_OPTIONS: { id: ResumeTemplateId; name: string; subtitle: string }[] = [
  { id: 'classic', name: 'Classic Executive', subtitle: 'Centered serif layout' },
  { id: 'modern', name: 'Modern Technical', subtitle: 'Indigo accent bar & sans' },
  { id: 'compact', name: 'Compact Minimal', subtitle: 'Dense single-page spacing' },
];

export default function ResumeBuilderPage() {
  const { accessToken, refreshSession } = useAuth();
  const { showToast } = useToast();
  const [searchParams] = useSearchParams();
  const [resumes, setResumes] = useState<ResumeOption[]>([]);
  const [selectedResumeId, setSelectedResumeId] = useState<number>(Number(searchParams.get('resumeId')) || 0);
  const [template, setTemplate] = useState<ResumeTemplateId>('classic');
  const [rightPanelMode, setRightPanelMode] = useState<'assistant' | 'preview'>('assistant');

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [location, setLocation] = useState('');
  const [targetRole, setTargetRole] = useState('');
  const [jobDescription, setJobDescription] = useState('');
  const [summary, setSummary] = useState('');
  const [skillsText, setSkillsText] = useState('');
  const [experienceText, setExperienceText] = useState('');
  const [projectsText, setProjectsText] = useState('');
  const [achievementsText, setAchievementsText] = useState('');
  const [educationText, setEducationText] = useState('');
  const [certificationsText, setCertificationsText] = useState('');

  const [suggestions, setSuggestions] = useState<RewriteSuggestion | null>(null);
  const [approvedNotice, setApprovedNotice] = useState('');
  const [improving, setImproving] = useState(false);
  const [exporting, setExporting] = useState<'pdf' | 'docx' | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!accessToken) return;
    apiRequest<{ resumes: ResumeOption[] }>('/api/resumes', {
      token: accessToken,
      onTokenRefresh: refreshSession,
    }).then((d) => {
      setResumes(d.resumes);
      if (!selectedResumeId && d.resumes[0]) {
        setSelectedResumeId(d.resumes[0].id);
      }
    });
  }, [accessToken]);

  useEffect(() => {
    if (!accessToken || !selectedResumeId) return;
    apiRequest<{
      extracted: {
        fullName: string;
        email: string;
        phone: string;
        location: string;
        summary: string;
        experience: { title: string; highlights: string[] }[];
        projects: { name: string; description: string }[];
        achievements?: string[];
        education: { institution: string; degree: string; period: string }[];
        certifications: string[];
      } | null;
      skills: { skill_name: string }[];
    }>(`/api/resumes/${selectedResumeId}`, {
      token: accessToken,
      onTokenRefresh: refreshSession,
    }).then((d) => {
      if (d.extracted) {
        setFullName(d.extracted.fullName);
        setEmail(d.extracted.email);
        setPhone(d.extracted.phone);
        setLocation(d.extracted.location);
        setSummary(d.extracted.summary);
        setExperienceText(
          d.extracted.experience
            .flatMap((e) => (e.highlights?.length ? e.highlights : e.title ? [e.title] : []))
            .join('\n')
        );
        setProjectsText(
          d.extracted.projects.map((p) => `${p.name ? p.name + ': ' : ''}${p.description}`).join('\n')
        );
        setAchievementsText((d.extracted.achievements ?? []).join('\n'));
        setEducationText(
          d.extracted.education.map((e) => [e.degree, e.institution, e.period].filter(Boolean).join(' · ')).join('\n')
        );
        setCertificationsText(d.extracted.certifications.join('\n'));
      }
      setSkillsText(d.skills.map((s) => s.skill_name).join(', '));
      setSuggestions(null);
    });
  }, [accessToken, selectedResumeId]);

  const generateSuggestions = async () => {
    if (!accessToken) return;
    setError('');
    setImproving(true);
    try {
      const res = await apiRequest<RewriteSuggestion>(`/api/resumes/${selectedResumeId || 0}/improve`, {
        method: 'POST',
        body: {
          summary,
          experienceHighlights: experienceText.split('\n').map((s) => s.trim()).filter(Boolean),
          projectDescriptions: projectsText.split('\n').map((s) => s.trim()).filter(Boolean),
          achievementDescriptions: achievementsText.split('\n').map((s) => s.trim()).filter(Boolean),
          targetRole,
          jobDescription,
        },
        token: accessToken,
        onTokenRefresh: refreshSession,
      });
      setSuggestions(res);
      setRightPanelMode('assistant');
      showToast('Rewrites Ready', 'Review before-and-after edits below.', 'success');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to generate improvement suggestions.';
      setError(message);
      showToast('Rewrite Failed', message, 'error');
    } finally {
      setImproving(false);
    }
  };

  const approveSummary = () => {
    if (!suggestions) return;
    setSummary(suggestions.improvedSummary);
    setApprovedNotice('Summary updated after your review.');
    showToast('Summary Applied', 'Updated summary in the document editor.', 'success');
  };

  const approveExperienceLine = (index: number) => {
    if (!suggestions) return;
    const lines = experienceText.split('\n').map((s) => s.trim()).filter(Boolean);
    if (suggestions.improvedExperience[index]) {
      lines[index] = suggestions.improvedExperience[index].improved;
      setExperienceText(lines.join('\n'));
      setApprovedNotice(`Experience bullet #${index + 1} approved and applied.`);
      showToast('Bullet Applied', `Experience bullet #${index + 1} updated.`, 'success');
    }
  };

  const approveProjectLine = (index: number) => {
    if (!suggestions) return;
    const lines = projectsText.split('\n').map((s) => s.trim()).filter(Boolean);
    if (suggestions.improvedProjects[index]) {
      lines[index] = suggestions.improvedProjects[index].improved;
      setProjectsText(lines.join('\n'));
      setApprovedNotice(`Project description #${index + 1} approved and applied.`);
      showToast('Project Applied', `Project description #${index + 1} updated.`, 'success');
    }
  };

  const approveAchievementLine = (index: number) => {
    if (!suggestions?.improvedAchievements?.[index]) return;
    const lines = achievementsText.split('\n').map((s) => s.trim()).filter(Boolean);
    lines[index] = suggestions.improvedAchievements[index].improved;
    setAchievementsText(lines.join('\n'));
    setApprovedNotice(`Achievement #${index + 1} approved and applied.`);
    showToast('Achievement Applied', `Achievement #${index + 1} updated.`, 'success');
  };

  const appendVerifiedKeyword = (keyword: string) => {
    const existing = skillsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (existing.some((s) => s.toLowerCase() === keyword.toLowerCase())) {
      showToast('Already Listed', `${keyword} is already included in your skills list.`, 'info');
      return;
    }
    setSkillsText([...existing, keyword].join(', '));
    setApprovedNotice(`Added verified skill "${keyword}" to your Skills field.`);
    showToast('Skill Added', `${keyword} appended to Skills.`, 'success');
  };

  const parsedSkills = skillsText.split(',').map((s) => s.trim()).filter(Boolean);
  const parsedExperience = experienceText.split('\n').map((s) => s.trim()).filter(Boolean);
  const parsedProjects = projectsText.split('\n').map((s) => s.trim()).filter(Boolean);
  const parsedAchievements = achievementsText.split('\n').map((s) => s.trim()).filter(Boolean);
  const parsedEducation = educationText.split('\n').map((s) => s.trim()).filter(Boolean);
  const parsedCertifications = certificationsText.split('\n').map((s) => s.trim()).filter(Boolean);

  const exportFile = async (format: 'pdf' | 'docx') => {
    if (!accessToken) return;
    setError('');
    setExporting(format);
    try {
      const { blob, filename } = await apiDownloadBlob(`/api/resumes/${selectedResumeId || 0}/export`, {
        method: 'POST',
        token: accessToken,
        body: {
          format,
          template,
          fullName: fullName || 'Candidate Resume',
          email,
          phone,
          location,
          targetRole,
          summary,
          skills: parsedSkills,
          experience: parsedExperience,
          projects: parsedProjects,
          achievements: parsedAchievements,
          education: parsedEducation,
          certifications: parsedCertifications,
        },
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
      showToast('Export Complete', `Downloaded ${filename}`, 'success');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Export failed.';
      setError(message);
      showToast('Export Failed', message, 'error');
    } finally {
      setExporting(null);
    }
  };

  const inputClass =
    'w-full px-3.5 py-2 text-sm bg-[#F7F8FC] dark:bg-[#0B0E17] border border-[#171B2D]/[0.12] dark:border-white/[0.12] rounded-xl text-[#171B2D] dark:text-white focus:bg-white dark:focus:bg-[#121726]';

  const contactLine = [email, phone, location].filter(Boolean).join(' · ');

  return (
    <PageTransition className="space-y-7">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#171B2D] dark:text-white">
            Resume Improvement & Export Builder
          </h1>
          <p className="text-sm text-[#747B91] dark:text-slate-400 mt-1">
            Refine phrasing with explicit approval, choose a clean layout template, inspect live formatting, and export PDF or DOCX.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {resumes.length > 0 && (
            <select
              aria-label="Select resume to edit"
              value={selectedResumeId}
              onChange={(e) => setSelectedResumeId(Number(e.target.value))}
              className="px-3.5 py-2.5 text-sm bg-white dark:bg-[#121726] border border-[#171B2D]/[0.12] dark:border-white/[0.12] rounded-xl text-[#171B2D] dark:text-white"
            >
              {resumes.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.title} (v{r.version})
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={() => exportFile('pdf')}
            disabled={exporting !== null}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold text-[#171B2D] dark:text-slate-200 bg-white dark:bg-[#121726] border border-[#171B2D]/[0.12] dark:border-white/[0.12] rounded-xl hover:border-[#635BFF]/40 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5 text-[#635BFF]" />
            <span>{exporting === 'pdf' ? 'Exporting...' : 'Download PDF'}</span>
          </button>
          <button
            type="button"
            onClick={() => exportFile('docx')}
            disabled={exporting !== null}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white bg-gradient-to-r from-[#635BFF] to-[#2563EB] hover:opacity-95 rounded-xl shadow-sm transition-all whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{exporting === 'docx' ? 'Exporting...' : 'Download DOCX'}</span>
          </button>
        </div>
      </div>

      {/* Template Selector */}
      <div className="saas-card rounded-2xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-[#635BFF]/10 text-[#635BFF] flex items-center justify-center shrink-0">
            <LayoutTemplate className="w-4 h-4" />
          </div>
          <div>
            <p className="text-xs font-semibold text-[#171B2D] dark:text-white">Export Template</p>
            <p className="text-[11px] text-[#747B91]">Applies to both Live Preview and PDF/DOCX exports</p>
          </div>
        </div>
        <div className="grid sm:grid-cols-3 gap-2.5 flex-1 max-w-2xl">
          {TEMPLATE_OPTIONS.map((opt) => {
            const active = template === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setTemplate(opt.id)}
                className={`text-left px-3.5 py-2.5 rounded-xl border transition-all ${
                  active
                    ? 'border-[#635BFF] bg-[#635BFF]/[0.08] text-[#171B2D] dark:text-white'
                    : 'border-[#171B2D]/[0.1] dark:border-white/[0.1] hover:border-[#635BFF]/40 text-[#747B91] dark:text-slate-300'
                }`}
              >
                <p className="text-xs font-semibold text-[#171B2D] dark:text-white">{opt.name}</p>
                <p className="text-[11px] text-[#747B91] mt-0.5">{opt.subtitle}</p>
              </button>
            );
          })}
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}
      {approvedNotice && (
        <div className="p-3.5 rounded-xl bg-[#16A36A]/[0.08] border border-[#16A36A]/25 text-xs text-[#16A36A] flex items-center gap-2 font-medium">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{approvedNotice}</span>
        </div>
      )}

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Editable Structured Resume */}
        <div className="lg:col-span-6 saas-card rounded-2xl p-6 space-y-4">
          <h2 className="font-display text-base font-bold text-[#171B2D] dark:text-white">
            Editable Resume Content
          </h2>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#747B91] dark:text-slate-400 mb-1">Full Name</label>
              <input type="text" value={fullName} onChange={(e) => setFullName(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#747B91] dark:text-slate-400 mb-1">
                Target Role Header
              </label>
              <input
                type="text"
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value)}
                placeholder="e.g., Full Stack Developer"
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#747B91] dark:text-slate-400 mb-1">Email</label>
              <input type="text" value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#747B91] dark:text-slate-400 mb-1">
                Phone & Location
              </label>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Phone"
                  className={inputClass}
                />
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="City"
                  className={inputClass}
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#747B91] dark:text-slate-400 mb-1">
              Professional Summary
            </label>
            <textarea rows={3} value={summary} onChange={(e) => setSummary(e.target.value)} className={inputClass} />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#747B91] dark:text-slate-400 mb-1">
              Skills (comma-separated)
            </label>
            <input type="text" value={skillsText} onChange={(e) => setSkillsText(e.target.value)} className={inputClass} />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#747B91] dark:text-slate-400 mb-1">
              Experience Bullets (one per line)
            </label>
            <textarea
              rows={4}
              value={experienceText}
              onChange={(e) => setExperienceText(e.target.value)}
              className={inputClass}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#747B91] dark:text-slate-400 mb-1">
              Projects (one per line)
            </label>
            <textarea
              rows={3}
              value={projectsText}
              onChange={(e) => setProjectsText(e.target.value)}
              className={inputClass}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#747B91] dark:text-slate-400 mb-1">
              Key Achievements (one per line)
            </label>
            <textarea
              rows={2}
              value={achievementsText}
              onChange={(e) => setAchievementsText(e.target.value)}
              placeholder="Optional awards, hackathon wins, or measurable milestones..."
              className={inputClass}
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#747B91] dark:text-slate-400 mb-1">
                Education (one per line)
              </label>
              <textarea
                rows={2}
                value={educationText}
                onChange={(e) => setEducationText(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#747B91] dark:text-slate-400 mb-1">
                Certifications (one per line)
              </label>
              <textarea
                rows={2}
                value={certificationsText}
                onChange={(e) => setCertificationsText(e.target.value)}
                className={inputClass}
              />
            </div>
          </div>
        </div>

        {/* Right Column: Switcher between Rewrite Assistant and Live Formatted Preview */}
        <div className="lg:col-span-6 space-y-5">
          <div className="inline-flex rounded-xl border border-[#171B2D]/[0.1] dark:border-white/[0.1] bg-white dark:bg-[#121726] p-1">
            <button
              type="button"
              onClick={() => setRightPanelMode('assistant')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                rightPanelMode === 'assistant'
                  ? 'bg-[#635BFF] text-white'
                  : 'text-[#747B91] hover:text-[#171B2D] dark:hover:text-white'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>AI Rewrite Assistant</span>
            </button>
            <button
              type="button"
              onClick={() => setRightPanelMode('preview')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                rightPanelMode === 'preview'
                  ? 'bg-[#635BFF] text-white'
                  : 'text-[#747B91] hover:text-[#171B2D] dark:hover:text-white'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Live Preview ({template})</span>
            </button>
          </div>

          {rightPanelMode === 'preview' ? (
            <div className="saas-card rounded-2xl p-5 bg-[#F7F8FC] dark:bg-[#0B0E17]">
              <div
                className={`bg-white text-[#0F172A] rounded-xl border border-[#171B2D]/10 shadow-sm overflow-hidden ${
                  template === 'compact' ? 'p-6 text-[12px] leading-snug' : 'p-8 text-[13px] leading-relaxed'
                } ${template === 'classic' ? 'font-serif' : 'font-sans'}`}
              >
                {template === 'modern' && <div className="h-2 -mx-8 -mt-8 mb-6 bg-[#4F46E5]" />}

                <header className={template === 'classic' ? 'text-center pb-3' : 'text-left pb-3'}>
                  <h3 className={`font-bold text-[#0F172A] ${template === 'compact' ? 'text-lg' : 'text-xl'}`}>
                    {fullName || 'Candidate Resume'}
                  </h3>
                  {targetRole && (
                    <p
                      className={`font-semibold mt-0.5 ${
                        template === 'modern' ? 'text-[#4F46E5]' : template === 'compact' ? 'text-[#0F172A]' : 'text-[#1E40AF]'
                      }`}
                    >
                      {targetRole}
                    </p>
                  )}
                  {contactLine && <p className="text-xs text-[#475569] mt-1">{contactLine}</p>}
                </header>

                {summary && (
                  <section className={template === 'compact' ? 'mt-3' : 'mt-4'}>
                    <h4
                      className={`text-[11px] font-bold uppercase tracking-wider pb-1 border-b ${
                        template === 'modern'
                          ? 'text-[#4F46E5] border-[#C7D2FE]'
                          : 'text-[#0F172A] border-[#CBD5E1]'
                      }`}
                    >
                      Professional Summary
                    </h4>
                    <p className="mt-1.5 text-[#1E293B]">{summary}</p>
                  </section>
                )}

                {parsedSkills.length > 0 && (
                  <section className={template === 'compact' ? 'mt-3' : 'mt-4'}>
                    <h4
                      className={`text-[11px] font-bold uppercase tracking-wider pb-1 border-b ${
                        template === 'modern'
                          ? 'text-[#4F46E5] border-[#C7D2FE]'
                          : 'text-[#0F172A] border-[#CBD5E1]'
                      }`}
                    >
                      Technical & Core Skills
                    </h4>
                    <p className="mt-1.5 text-[#1E293B]">{parsedSkills.join(' · ')}</p>
                  </section>
                )}

                {parsedExperience.length > 0 && (
                  <section className={template === 'compact' ? 'mt-3' : 'mt-4'}>
                    <h4
                      className={`text-[11px] font-bold uppercase tracking-wider pb-1 border-b ${
                        template === 'modern'
                          ? 'text-[#4F46E5] border-[#C7D2FE]'
                          : 'text-[#0F172A] border-[#CBD5E1]'
                      }`}
                    >
                      Experience
                    </h4>
                    <ul className="mt-1.5 space-y-1 list-disc pl-4 text-[#1E293B]">
                      {parsedExperience.map((item, i) => (
                        <li key={i}>{item}</li>
                      ))}
                    </ul>
                  </section>
                )}

                {parsedProjects.length > 0 && (
                  <section className={template === 'compact' ? 'mt-3' : 'mt-4'}>
                    <h4
                      className={`text-[11px] font-bold uppercase tracking-wider pb-1 border-b ${
                        template === 'modern'
                          ? 'text-[#4F46E5] border-[#C7D2FE]'
                          : 'text-[#0F172A] border-[#CBD5E1]'
                      }`}
                    >
                      Projects
                    </h4>
                    <ul className="mt-1.5 space-y-1 list-disc pl-4 text-[#1E293B]">
                      {parsedProjects.map((item, i) => (
                        <li key={i}>{item}</li>
                      ))}
                    </ul>
                  </section>
                )}

                {parsedAchievements.length > 0 && (
                  <section className={template === 'compact' ? 'mt-3' : 'mt-4'}>
                    <h4
                      className={`text-[11px] font-bold uppercase tracking-wider pb-1 border-b ${
                        template === 'modern'
                          ? 'text-[#4F46E5] border-[#C7D2FE]'
                          : 'text-[#0F172A] border-[#CBD5E1]'
                      }`}
                    >
                      Achievements
                    </h4>
                    <ul className="mt-1.5 space-y-1 list-disc pl-4 text-[#1E293B]">
                      {parsedAchievements.map((item, i) => (
                        <li key={i}>{item}</li>
                      ))}
                    </ul>
                  </section>
                )}

                {parsedEducation.length > 0 && (
                  <section className={template === 'compact' ? 'mt-3' : 'mt-4'}>
                    <h4
                      className={`text-[11px] font-bold uppercase tracking-wider pb-1 border-b ${
                        template === 'modern'
                          ? 'text-[#4F46E5] border-[#C7D2FE]'
                          : 'text-[#0F172A] border-[#CBD5E1]'
                      }`}
                    >
                      Education
                    </h4>
                    <ul className="mt-1.5 space-y-1 list-disc pl-4 text-[#1E293B]">
                      {parsedEducation.map((item, i) => (
                        <li key={i}>{item}</li>
                      ))}
                    </ul>
                  </section>
                )}

                {parsedCertifications.length > 0 && (
                  <section className={template === 'compact' ? 'mt-3' : 'mt-4'}>
                    <h4
                      className={`text-[11px] font-bold uppercase tracking-wider pb-1 border-b ${
                        template === 'modern'
                          ? 'text-[#4F46E5] border-[#C7D2FE]'
                          : 'text-[#0F172A] border-[#CBD5E1]'
                      }`}
                    >
                      Certifications
                    </h4>
                    <ul className="mt-1.5 space-y-1 list-disc pl-4 text-[#1E293B]">
                      {parsedCertifications.map((item, i) => (
                        <li key={i}>{item}</li>
                      ))}
                    </ul>
                  </section>
                )}
              </div>
            </div>
          ) : (
            <>
              <div className="saas-card rounded-2xl p-6 space-y-4">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-[#635BFF]/10 text-[#635BFF] flex items-center justify-center">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <h2 className="font-display text-base font-bold text-[#171B2D] dark:text-white">
                    Rewrite Assistant
                  </h2>
                </div>
                <p className="text-xs text-[#747B91] dark:text-slate-400 leading-relaxed">
                  Optionally paste a target job description to tailor wording. Suggested edits never invent experience or credentials and require your explicit approval.
                </p>
                <textarea
                  rows={3}
                  value={jobDescription}
                  onChange={(e) => setJobDescription(e.target.value)}
                  placeholder="Optional target job description for natural keyword alignment..."
                  className="w-full px-3.5 py-2.5 text-xs bg-[#F7F8FC] dark:bg-[#0B0E17] border border-[#171B2D]/[0.12] dark:border-white/[0.12] rounded-xl text-[#171B2D] dark:text-white"
                />
                <button
                  type="button"
                  onClick={generateSuggestions}
                  disabled={improving}
                  className="w-full py-2.5 px-4 text-xs font-semibold text-white bg-gradient-to-r from-[#635BFF] to-[#2563EB] hover:opacity-95 disabled:opacity-50 rounded-xl shadow-sm transition-all"
                >
                  {improving ? 'Generating Rewrites...' : 'Generate Before / After Suggestions'}
                </button>
              </div>

              {suggestions && (
                <div className="saas-card rounded-2xl p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-sm font-bold text-[#171B2D] dark:text-white">
                      Before & After Review
                    </h3>
                    <span className="text-[11px] font-mono text-[#635BFF] bg-[#635BFF]/10 px-2 py-0.5 rounded-md">
                      {suggestions.aiPowered ? 'Gemini-Assisted' : 'Deterministic Editor'}
                    </span>
                  </div>

                  <div className="border border-[#171B2D]/[0.08] dark:border-white/[0.08] rounded-xl p-3.5 space-y-2 text-xs bg-[#F7F8FC]/60 dark:bg-white/[0.02]">
                    <p className="font-semibold text-[#171B2D] dark:text-white">Summary Proposal</p>
                    <p className="text-[#747B91]">Before: {summary || '(Empty)'}</p>
                    <p className="text-[#171B2D] dark:text-slate-200 font-medium">After: {suggestions.improvedSummary}</p>
                    <button
                      type="button"
                      onClick={approveSummary}
                      className="px-3 py-1.5 text-xs font-semibold text-white bg-[#16A36A] hover:opacity-95 rounded-lg"
                    >
                      Approve & Apply Summary
                    </button>
                  </div>

                  {suggestions.improvedExperience.map((item, idx) => (
                    <div
                      key={idx}
                      className="border border-[#171B2D]/[0.08] dark:border-white/[0.08] rounded-xl p-3.5 space-y-1.5 text-xs bg-[#F7F8FC]/60 dark:bg-white/[0.02]"
                    >
                      <p className="font-semibold text-[#171B2D] dark:text-white">Experience #{idx + 1}</p>
                      <p className="text-[#747B91]">Before: {item.original}</p>
                      <p className="text-[#171B2D] dark:text-slate-200 font-medium">After: {item.improved}</p>
                      <p className="text-[#747B91] italic">{item.rationale}</p>
                      <button
                        type="button"
                        onClick={() => approveExperienceLine(idx)}
                        className="px-3 py-1.5 text-xs font-semibold text-white bg-[#16A36A] hover:opacity-95 rounded-lg"
                      >
                        Approve Bullet #{idx + 1}
                      </button>
                    </div>
                  ))}

                  {suggestions.improvedProjects.map((item, idx) => (
                    <div
                      key={idx}
                      className="border border-[#171B2D]/[0.08] dark:border-white/[0.08] rounded-xl p-3.5 space-y-1.5 text-xs bg-[#F7F8FC]/60 dark:bg-white/[0.02]"
                    >
                      <p className="font-semibold text-[#171B2D] dark:text-white">Project #{idx + 1}</p>
                      <p className="text-[#747B91]">Before: {item.original}</p>
                      <p className="text-[#171B2D] dark:text-slate-200 font-medium">After: {item.improved}</p>
                      <p className="text-[#747B91] italic">{item.rationale}</p>
                      <button
                        type="button"
                        onClick={() => approveProjectLine(idx)}
                        className="px-3 py-1.5 text-xs font-semibold text-white bg-[#16A36A] hover:opacity-95 rounded-lg"
                      >
                        Approve Project #{idx + 1}
                      </button>
                    </div>
                  ))}

                  {(suggestions.improvedAchievements ?? []).map((item, idx) => (
                    <div
                      key={idx}
                      className="border border-[#171B2D]/[0.08] dark:border-white/[0.08] rounded-xl p-3.5 space-y-1.5 text-xs bg-[#F7F8FC]/60 dark:bg-white/[0.02]"
                    >
                      <p className="font-semibold text-[#171B2D] dark:text-white">Achievement #{idx + 1}</p>
                      <p className="text-[#747B91]">Before: {item.original}</p>
                      <p className="text-[#171B2D] dark:text-slate-200 font-medium">After: {item.improved}</p>
                      <p className="text-[#747B91] italic">{item.rationale}</p>
                      <button
                        type="button"
                        onClick={() => approveAchievementLine(idx)}
                        className="px-3 py-1.5 text-xs font-semibold text-white bg-[#16A36A] hover:opacity-95 rounded-lg"
                      >
                        Approve Achievement #{idx + 1}
                      </button>
                    </div>
                  ))}

                  {suggestions.suggestedKeywords.length > 0 && (
                    <div className="text-xs pt-2 border-t border-[#171B2D]/[0.06] dark:border-white/[0.06] space-y-2">
                      <p className="font-semibold text-[#171B2D] dark:text-slate-200">
                        Keywords to Verify (click only skills you genuinely hold to append)
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {suggestions.suggestedKeywords.map((kw) => (
                          <button
                            key={kw}
                            type="button"
                            onClick={() => appendVerifiedKeyword(kw)}
                            className="px-2.5 py-1 rounded-lg border border-[#171B2D]/[0.12] dark:border-white/[0.12] hover:border-[#635BFF] text-[#171B2D] dark:text-slate-200 bg-[#F7F8FC] dark:bg-white/[0.04] transition-colors"
                          >
                            + {kw}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {suggestions.naturalKeywordTips && suggestions.naturalKeywordTips.length > 0 && (
                    <div className="text-xs pt-2 border-t border-[#171B2D]/[0.06] dark:border-white/[0.06] space-y-1">
                      <p className="font-semibold text-[#171B2D] dark:text-slate-200">Natural Keyword Placement</p>
                      <ul className="list-disc pl-4 text-[#747B91] dark:text-slate-400 space-y-1">
                        {suggestions.naturalKeywordTips.map((tip, i) => (
                          <li key={i}>{tip}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </PageTransition>
  );
}
