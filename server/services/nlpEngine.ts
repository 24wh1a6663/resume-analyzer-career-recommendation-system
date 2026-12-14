import { getDb } from '../db/database.ts';
import type { ParsedResumeStructure } from './resumeParser.ts';

export interface NormalizedSkill {
  skillName: string;
  normalizedName: string;
  category: string;
  proficiencyHint: string;
  sourceSection: string;
}

export interface WeaknessDiagnostic {
  category: string;
  problem: string;
  whyItMatters: string;
  suggestedImprovement: string;
  exampleWording: string;
  priority: 'high' | 'medium' | 'low';
}

export interface WeakDescriptionDiagnostic {
  source: string;
  original: string;
  issue: string;
  improvedExample: string;
}

export interface ScoringDimensionInfo {
  dimension: string;
  score: number;
  maxScore: number;
  explanation: string;
}

export interface ResumeAnalysisOutput {
  qualityScore: number;
  atsScore: number;
  atsDisclaimer: string;
  breakdown: Record<string, number>;
  scoringMethodology: {
    formulaSummary: string;
    dimensions: ScoringDimensionInfo[];
  };
  readabilityMetrics: {
    wordCount: number;
    bulletCount: number;
    quantifiedMetricsCount: number;
    strongVerbCount: number;
    weakVerbCount: number;
    detectedSections: string[];
    missingSections: string[];
  };
  recommendedKeywords: string[];
  weakDescriptions: WeakDescriptionDiagnostic[];
  weaknesses: WeaknessDiagnostic[];
  skills: NormalizedSkill[];
}

const STRONG_ACTION_VERBS = [
  'architected', 'automated', 'built', 'created', 'designed', 'developed', 'engineered',
  'executed', 'implemented', 'improved', 'launched', 'led', 'migrated', 'optimized',
  'orchestrated', 'reduced', 'refactored', 'resolved', 'scaled', 'shipped', 'spearheaded',
  'streamlined', 'tested', 'validated',
];

const WEAK_PHRASES = [
  'responsible for', 'helped with', 'worked on', 'assisted in', 'duties included',
  'tasked with', 'tried to', 'various tasks',
];

export function getCuratedResourcesForSkill(skill: string): { label: string; url: string }[] {
  const s = skill.toLowerCase();
  const map: Record<string, { label: string; url: string }[]> = {
    html: [{ label: 'MDN Web Docs — HTML', url: 'https://developer.mozilla.org/en-US/docs/Web/HTML' }],
    css: [{ label: 'MDN Web Docs — CSS', url: 'https://developer.mozilla.org/en-US/docs/Web/CSS' }],
    javascript: [{ label: 'MDN JavaScript Guide', url: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide' }],
    typescript: [{ label: 'TypeScript Handbook', url: 'https://www.typescriptlang.org/docs/handbook/intro.html' }],
    react: [{ label: 'React Official Docs', url: 'https://react.dev/learn' }],
    'next.js': [{ label: 'Next.js Learn Course', url: 'https://nextjs.org/learn' }],
    'node.js': [{ label: 'Node.js Learn Guides', url: 'https://nodejs.org/en/learn' }],
    'express.js': [{ label: 'Express.js Guide', url: 'https://expressjs.com/en/guide/routing.html' }],
    python: [{ label: 'Python Official Tutorial', url: 'https://docs.python.org/3/tutorial/' }],
    fastapi: [{ label: 'FastAPI User Guide', url: 'https://fastapi.tiangolo.com/tutorial/' }],
    django: [{ label: 'Django Official Tutorial', url: 'https://docs.djangoproject.com/en/stable/intro/tutorial01/' }],
    flask: [{ label: 'Flask Documentation', url: 'https://flask.palletsprojects.com/' }],
    java: [{ label: 'Oracle Dev.java Learn', url: 'https://dev.java/learn/' }],
    'spring boot': [{ label: 'Spring Boot Quickstart Guides', url: 'https://spring.io/guides' }],
    hibernate: [{ label: 'Hibernate ORM Guide', url: 'https://hibernate.org/orm/documentation/' }],
    maven: [{ label: 'Apache Maven Getting Started', url: 'https://maven.apache.org/guides/getting-started/' }],
    junit: [{ label: 'JUnit 5 User Guide', url: 'https://junit.org/junit5/docs/current/user-guide/' }],
    postgresql: [{ label: 'PostgreSQL Documentation', url: 'https://www.postgresql.org/docs/current/tutorial.html' }],
    sql: [{ label: 'PostgreSQL SQL Tutorial', url: 'https://www.postgresql.org/docs/current/sql.html' }],
    docker: [{ label: 'Docker Get Started', url: 'https://docs.docker.com/get-started/' }],
    kubernetes: [{ label: 'Kubernetes Basics', url: 'https://kubernetes.io/docs/tutorials/kubernetes-basics/' }],
    aws: [{ label: 'AWS Skill Builder', url: 'https://skillbuilder.aws/' }],
    terraform: [{ label: 'HashiCorp Terraform Tutorials', url: 'https://developer.hashicorp.com/terraform/tutorials' }],
    git: [{ label: 'Pro Git Book', url: 'https://git-scm.com/book/en/v2' }],
    playwright: [{ label: 'Playwright Documentation', url: 'https://playwright.dev/docs/intro' }],
    pytest: [{ label: 'Pytest Documentation', url: 'https://docs.pytest.org/en/stable/getting-started.html' }],
    pytorch: [{ label: 'PyTorch Tutorials', url: 'https://pytorch.org/tutorials/' }],
    'scikit-learn': [{ label: 'Scikit-learn User Guide', url: 'https://scikit-learn.org/stable/user_guide.html' }],
    pandas: [{ label: 'Pandas Getting Started', url: 'https://pandas.pydata.org/docs/getting_started/intro_tutorials/' }],
    'rest apis': [{ label: 'MDN HTTP & REST Overview', url: 'https://developer.mozilla.org/en-US/docs/Web/HTTP' }],
    'automated testing': [{ label: 'Martin Fowler Testing Guide', url: 'https://martinfowler.com/testing/' }],
    'object-oriented programming': [{ label: 'Refactoring.Guru Design Patterns', url: 'https://refactoring.guru/design-patterns' }],
    'data structures & algorithms': [{ label: 'NeetCode & CS Algorithms', url: 'https://neetcode.io/roadmap' }],
    'system design': [{ label: 'System Design Primer', url: 'https://github.com/donnemartin/system-design-primer' }],
    'ci/cd': [{ label: 'GitHub Actions Quickstart', url: 'https://docs.github.com/en/actions/quickstart' }],
    'llm engineering': [{ label: 'Prompting & Eval Engineering Guide', url: 'https://ai.google.dev/gemini-api/docs' }],
  };
  return map[s] ?? [{ label: `freeCodeCamp — ${skill}`, url: 'https://www.freecodecamp.org/learn/' }];
}

export function normalizeAndExtractSkills(
  rawText: string,
  extraCandidateSkills: string[] = []
): NormalizedSkill[] {
  const db = getDb();
  const taxonomy = db.prepare('SELECT canonical_name, category, aliases_json FROM skill_taxonomy').all() as {
    canonical_name: string;
    category: string;
    aliases_json: string;
  }[];

  const lowerText = rawText.toLowerCase();
  const foundMap = new Map<string, NormalizedSkill>();

  const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  for (const row of taxonomy) {
    const aliases: string[] = JSON.parse(row.aliases_json || '[]');
    const candidates = [row.canonical_name, ...aliases];
    for (const cand of candidates) {
      const pattern = new RegExp(
        `(?:^|[^a-z0-9+#])${escapeRegex(cand.toLowerCase())}(?=$|[\\s,;:!?()\\[\\]/"'—–-]|\\.(?:\\s|$)|[^a-z0-9+#.])`,
        'i'
      );
      if (
        pattern.test(lowerText) ||
        extraCandidateSkills.some((s) => s.trim().toLowerCase() === cand.toLowerCase())
      ) {
        const key = row.canonical_name.toLowerCase();
        if (!foundMap.has(key)) {
          foundMap.set(key, {
            skillName: row.canonical_name,
            normalizedName: key,
            category: row.category,
            proficiencyHint: 'mentioned',
            sourceSection: 'resume',
          });
        }
        break;
      }
    }
  }

  return Array.from(foundMap.values());
}

function strengthenWeakSentence(line: string): string {
  let cleaned = line
    .trim()
    .replace(/^responsible for\s+/i, 'Owned and delivered ')
    .replace(/^worked on\s+/i, 'Engineered and maintained ')
    .replace(/^helped with\s+/i, 'Collaborated on delivering ')
    .replace(/^assisted in\s+/i, 'Contributed directly to ')
    .replace(/^duties included\s+/i, 'Executed ')
    .replace(/^tasked with\s+/i, 'Implemented ');
  if (cleaned === line.trim() && !STRONG_ACTION_VERBS.some((v) => cleaned.toLowerCase().startsWith(v))) {
    cleaned = `Delivered ${cleaned.charAt(0).toLowerCase()}${cleaned.slice(1)}`;
  }
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

export function extractWeakDescriptions(parsed: ParsedResumeStructure): WeakDescriptionDiagnostic[] {
  const candidates: { source: string; text: string }[] = [];
  for (const exp of parsed.experience) {
    for (const hl of exp.highlights ?? []) {
      candidates.push({ source: exp.title || 'Experience', text: hl });
    }
  }
  for (const proj of parsed.projects) {
    if (proj.description) {
      candidates.push({ source: proj.name || 'Project', text: proj.description });
    }
  }

  const diagnostics: WeakDescriptionDiagnostic[] = [];
  for (const item of candidates) {
    const trimmed = item.text.trim();
    if (trimmed.length < 15) continue;
    const lower = trimmed.toLowerCase();
    const matchedWeak = WEAK_PHRASES.find((p) => lower.includes(p));
    const hasNumbers = /\d+%|\$\d+|\b\d+\s*(?:ms|s|users|requests|hours|days|projects|clients)\b/i.test(trimmed);
    const startsStrong = STRONG_ACTION_VERBS.some((v) => lower.startsWith(v));

    if (matchedWeak || (!startsStrong && !hasNumbers)) {
      diagnostics.push({
        source: item.source,
        original: trimmed,
        issue: matchedWeak
          ? `Uses passive lead-in ("${matchedWeak}") instead of direct ownership.`
          : 'Lacks an active opening verb or measurable outcome.',
        improvedExample: strengthenWeakSentence(trimmed),
      });
    }
    if (diagnostics.length >= 6) break;
  }

  return diagnostics;
}

export function recommendKeywordsForResume(skills: NormalizedSkill[]): string[] {
  const owned = new Set(skills.map((s) => s.normalizedName));
  const db = getDb();
  const roles = db.prepare('SELECT id FROM career_roles').all() as { id: number }[];
  const scoreMap = new Map<string, number>();

  for (const r of roles) {
    const reqSkills = db
      .prepare('SELECT skill_name, normalized_name, importance, weight FROM role_required_skills WHERE role_id = ?')
      .all(r.id) as { skill_name: string; normalized_name: string; importance: string; weight: number }[];

    const overlapCount = reqSkills.filter((s) => owned.has(s.normalized_name)).length;
    if (overlapCount === 0 && owned.size > 0) continue;

    for (const s of reqSkills) {
      if (!owned.has(s.normalized_name)) {
        const boost = (overlapCount + 1) * (s.importance === 'required' ? s.weight : Math.round(s.weight * 0.6));
        scoreMap.set(s.skill_name, (scoreMap.get(s.skill_name) ?? 0) + boost);
      }
    }
  }

  if (scoreMap.size === 0) {
    return ['Git', 'SQL', 'REST APIs', 'Automated Testing', 'Docker', 'CI/CD', 'Python', 'TypeScript'].filter(
      (k) => !owned.has(k.toLowerCase())
    );
  }

  return Array.from(scoreMap.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([name]) => name);
}

export function analyzeResumeStructure(
  parsed: ParsedResumeStructure,
  skills: NormalizedSkill[]
): ResumeAnalysisOutput {
  const text = parsed.rawText;
  const words = text.split(/\s+/).filter(Boolean);
  const wordCount = words.length;
  const lines = text.split(/\n+/).map((l) => l.trim()).filter(Boolean);
  const bulletCount = lines.filter((l) => /^[•\-*]/.test(l)).length;
  const quantifiedMatches = text.match(/\b\d+(?:\.\d+)?%|\$\d[\d,]*|\b\d+\s*(?:ms|s|users|requests|hours|days|projects|clients)\b/gi) || [];
  const quantifiedMetricsCount = quantifiedMatches.length;

  const lower = text.toLowerCase();
  const strongVerbCount = STRONG_ACTION_VERBS.filter((v) => new RegExp(`\\b${v}\\b`, 'i').test(lower)).length;
  const weakVerbCount = WEAK_PHRASES.filter((p) => lower.includes(p)).length;

  const detectedSections: string[] = [];
  const missingSections: string[] = [];
  if (parsed.summary) detectedSections.push('Summary');
  else missingSections.push('Summary');
  if (parsed.experience.length) detectedSections.push('Experience');
  else missingSections.push('Experience');
  if (parsed.education.length) detectedSections.push('Education');
  else missingSections.push('Education');
  if (skills.length) detectedSections.push('Skills');
  else missingSections.push('Skills');
  if (parsed.projects.length) detectedSections.push('Projects');
  else missingSections.push('Projects');
  if (parsed.certifications.length) detectedSections.push('Certifications');
  else missingSections.push('Certifications');
  if (parsed.achievements.length) detectedSections.push('Achievements');
  else missingSections.push('Achievements');

  // 10 Quality dimensions (each 0-10, total 0-100)
  const structureScore = Math.min(10, detectedSections.length * 2 + (bulletCount >= 3 ? 2 : 0));
  const formattingScore = parsed.isScanned ? 3 : wordCount >= 180 && wordCount <= 1200 ? 9 : 6;
  const contactScore =
    (parsed.email ? 4 : 0) + (parsed.phone ? 3 : 0) + (parsed.fullName ? 2 : 0) + (parsed.location ? 1 : 0);
  const summaryScore = parsed.summary.length > 80 ? 9 : parsed.summary.length > 20 ? 6 : 2;
  const skillsRelevanceScore = Math.min(10, Math.round(skills.length * 0.8));
  const educationScore = parsed.education.length > 0 ? 9 : 3;
  const experienceScore = Math.min(
    10,
    (parsed.experience.length > 0 ? 4 : 0) + Math.min(3, strongVerbCount) + Math.min(3, quantifiedMetricsCount)
  );
  const projectsScore = parsed.projects.length >= 2 ? 9 : parsed.projects.length === 1 ? 6 : 3;
  const achievementsScore =
    parsed.achievements.length > 0 || quantifiedMetricsCount >= 3 ? 9 : quantifiedMetricsCount > 0 ? 6 : 3;
  const readabilityScore = Math.max(2, Math.min(10, 9 - weakVerbCount * 2 + (wordCount > 150 ? 1 : -2)));

  const breakdown = {
    Structure: structureScore * 10,
    Formatting: formattingScore * 10,
    ContactInfo: contactScore * 10,
    Summary: summaryScore * 10,
    SkillsRelevance: skillsRelevanceScore * 10,
    Education: educationScore * 10,
    ExperienceQuality: experienceScore * 10,
    Projects: projectsScore * 10,
    Achievements: achievementsScore * 10,
    Readability: readabilityScore * 10,
  };

  const scoringMethodology = {
    formulaSummary:
      'Overall Resume Score (0–100) is the sum of 10 deterministic criteria weighted at 10 points each: section completeness, formatting extractability, contact header, summary clarity, canonical skill breadth, education, experience impact, projects, measurable achievements, and active-voice readability.',
    dimensions: [
      { dimension: 'Structure', score: structureScore * 10, maxScore: 100, explanation: `Detected ${detectedSections.length} standard sections and ${bulletCount} formatted bullet lines.` },
      { dimension: 'Formatting', score: formattingScore * 10, maxScore: 100, explanation: parsed.isScanned ? 'Image-based PDF limits clean text extraction.' : `${wordCount} words extracted cleanly from selectable text.` },
      { dimension: 'ContactInfo', score: contactScore * 10, maxScore: 100, explanation: 'Evaluates presence of full name, email address, phone number, and location.' },
      { dimension: 'Summary', score: summaryScore * 10, maxScore: 100, explanation: parsed.summary ? `${parsed.summary.length} characters in summary section.` : 'No dedicated summary section detected.' },
      { dimension: 'SkillsRelevance', score: skillsRelevanceScore * 10, maxScore: 100, explanation: `${skills.length} standardized technical & professional skills identified.` },
      { dimension: 'Education', score: educationScore * 10, maxScore: 100, explanation: parsed.education.length ? `${parsed.education.length} education entries found.` : 'No formal education section detected.' },
      { dimension: 'ExperienceQuality', score: experienceScore * 10, maxScore: 100, explanation: `${strongVerbCount} strong action verbs and ${quantifiedMetricsCount} quantified results detected.` },
      { dimension: 'Projects', score: projectsScore * 10, maxScore: 100, explanation: `${parsed.projects.length} project entries parsed.` },
      { dimension: 'Achievements', score: achievementsScore * 10, maxScore: 100, explanation: `Measures dedicated awards plus quantified impact metrics (${quantifiedMetricsCount}).` },
      { dimension: 'Readability', score: readabilityScore * 10, maxScore: 100, explanation: `${weakVerbCount} passive phrases detected across resume lines.` },
    ],
  };

  const qualityScore = Math.min(
    100,
    Math.max(
      15,
      structureScore +
        formattingScore +
        contactScore +
        summaryScore +
        skillsRelevanceScore +
        educationScore +
        experienceScore +
        projectsScore +
        achievementsScore +
        readabilityScore
    )
  );

  // ATS Compatibility Indicator (0-100)
  const headingCompliance = Math.min(25, detectedSections.length * 5);
  const keywordDensity = Math.min(25, skills.length * 2);
  const textSelectable = parsed.isScanned ? 5 : 25;
  const concisenessAndClarity = wordCount >= 180 && wordCount <= 1100 ? 25 : 15;
  const atsScore = Math.min(100, headingCompliance + keywordDensity + textSelectable + concisenessAndClarity);

  const recommendedKeywords = recommendKeywordsForResume(skills);
  const weakDescriptions = extractWeakDescriptions(parsed);

  const weaknesses: WeaknessDiagnostic[] = [];

  if (!parsed.summary || parsed.summary.length < 40) {
    weaknesses.push({
      category: 'Professional Summary',
      problem: 'Missing or overly brief professional summary.',
      whyItMatters: 'Recruiters and hiring managers scan the top third of a resume in under 10 seconds to anchor your target role and core stack.',
      suggestedImprovement: 'Add a concise 2–3 sentence summary highlighting your primary discipline, core technologies, and domain focus.',
      exampleWording: 'Software Engineer with experience building TypeScript, React, and PostgreSQL web applications, focused on clean API architecture and automated testing.',
      priority: 'high',
    });
  }

  if (quantifiedMetricsCount < 2) {
    weaknesses.push({
      category: 'Impact & Metrics',
      problem: 'Few or no measurable achievements detected.',
      whyItMatters: 'Quantified outcomes (latency reductions, test coverage, delivery speed, user scale) differentiate real engineering impact from generic job duties.',
      suggestedImprovement: 'Pair your core experience or project bullets with measurable outcomes where factual data exists.',
      exampleWording: 'Reduced API p95 response latency by 35% by introducing composite PostgreSQL indexes and connection pooling.',
      priority: 'high',
    });
  }

  if (weakVerbCount > 0 || strongVerbCount < 3) {
    weaknesses.push({
      category: 'Action Verbs',
      problem: 'Passive or generic phrasing detected (e.g., "responsible for", "worked on").',
      whyItMatters: 'Strong active verbs clarify your direct ownership and technical contribution.',
      suggestedImprovement: 'Begin each bullet point with an explicit engineering action verb such as Architected, Automated, Built, or Optimized.',
      exampleWording: 'Automated end-to-end regression testing in CI/CD using Playwright, catching regressions prior to production deploys.',
      priority: 'medium',
    });
  }

  if (skills.length < 6) {
    weaknesses.push({
      category: 'Technical Keywords',
      problem: 'Limited standardized technical skill keywords identified.',
      whyItMatters: 'ATS keyword indexing relies on explicit canonical skill names rather than implied tools.',
      suggestedImprovement: 'Include a dedicated Technical Skills section listing languages, frameworks, databases, and cloud/DevOps tools you have genuinely used.',
      exampleWording: 'Languages: Python, TypeScript, SQL · Frameworks: React, FastAPI · Data & Infra: PostgreSQL, Docker, Git.',
      priority: 'high',
    });
  }

  if (parsed.projects.length === 0) {
    weaknesses.push({
      category: 'Projects',
      problem: 'No dedicated Projects section detected.',
      whyItMatters: 'Concrete project entries demonstrate applied architecture, tool selection, and end-to-end delivery.',
      suggestedImprovement: 'Add 1–3 relevant projects specifying the problem solved, tech stack used, and verified outcome.',
      exampleWording: 'Resume Intelligence Platform — Built a React + FastAPI document parser extracting skills and matching roles via cosine similarity.',
      priority: 'medium',
    });
  }

  if (parsed.certifications.length === 0) {
    weaknesses.push({
      category: 'Certifications',
      problem: 'No industry certifications or structured credentials listed.',
      whyItMatters: 'Recognized cloud, security, or data certifications reinforce baseline proficiency during screening.',
      suggestedImprovement: 'List any completed certifications (or add targeted certifications from your Learning Roadmap once earned).',
      exampleWording: 'AWS Certified Developer – Associate (2025) · PostgreSQL Associate Track.',
      priority: 'low',
    });
  }

  if (parsed.isScanned) {
    weaknesses.push({
      category: 'ATS Readability',
      problem: 'Document appears to be image-based or scanned with low selectable text.',
      whyItMatters: 'Many applicant tracking systems cannot reliably parse rasterized PDFs.',
      suggestedImprovement: 'Export your resume directly from Google Docs, Word, or LaTeX as a text-selectable PDF or DOCX.',
      exampleWording: 'Use standard single-column headings (Summary, Experience, Skills, Education, Projects) in a clean exported PDF/DOCX.',
      priority: 'high',
    });
  }

  return {
    qualityScore,
    atsScore,
    atsDisclaimer:
      'Transparent compatibility indicator based on structural extractability, standard headings, keyword coverage, and clarity heuristics — not a proprietary third-party ATS score.',
    breakdown,
    scoringMethodology,
    readabilityMetrics: {
      wordCount,
      bulletCount,
      quantifiedMetricsCount,
      strongVerbCount,
      weakVerbCount,
      detectedSections,
      missingSections,
    },
    recommendedKeywords,
    weakDescriptions,
    weaknesses,
    skills,
  };
}

export function tokenizeText(text: string): Map<string, number> {
  const stopWords = new Set([
    'the', 'and', 'for', 'with', 'that', 'this', 'from', 'are', 'was', 'were',
    'have', 'has', 'had', 'not', 'but', 'you', 'your', 'our', 'can', 'will',
    'into', 'using', 'used', 'work', 'experience', 'skills', 'team', 'years',
  ]);
  const freq = new Map<string, number>();
  const tokens = text
    .toLowerCase()
    .replace(/[^a-z0-9+#.\s-]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 1 && !stopWords.has(t));

  for (const t of tokens) {
    freq.set(t, (freq.get(t) ?? 0) + 1);
  }
  return freq;
}

export function cosineSimilarity(a: Map<string, number>, b: Map<string, number>): number {
  let dot = 0;
  let normA = 0;
  let normB = 0;

  for (const [k, v] of a.entries()) {
    normA += v * v;
    const bv = b.get(k);
    if (bv) dot += v * bv;
  }
  for (const v of b.values()) {
    normB += v * v;
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

export interface CareerMatchComputation {
  roleId: number;
  slug: string;
  title: string;
  category: string;
  description: string;
  avgSalaryRange: string;
  experienceExpectations: string;
  qualifications: string[];
  growthOutlook: string;
  sampleProjects: string[];
  learningResources: { label: string; url: string }[];
  matchPercentage: number;
  matchingSkills: string[];
  missingSkills: string[];
  scoreBreakdown: {
    weightedSkillScore: number;
    semanticSimilarityScore: number;
    preferenceBoost: number;
    profileEvidenceBoost: number;
  };
  explanation: string;
}

export function computeCareerRecommendations(
  resumeText: string,
  resumeSkills: string[],
  userInterests: string[] = [],
  targetRoles: string[] = [],
  structuredContext?: {
    educationText?: string;
    experienceCount?: number;
    projectCount?: number;
  }
): CareerMatchComputation[] {
  const db = getDb();
  const roles = db.prepare('SELECT * FROM career_roles').all() as {
    id: number;
    slug: string;
    title: string;
    category: string;
    description: string;
    avg_salary_range: string;
    experience_expectations: string;
    qualifications_json: string;
    growth_outlook: string;
    sample_projects_json: string;
  }[];

  const skillSet = new Set(resumeSkills.map((s) => s.toLowerCase()));
  const resumeTokens = tokenizeText(`${resumeText} ${resumeSkills.join(' ')}`);
  const interestText = `${userInterests.join(' ')} ${targetRoles.join(' ')}`.toLowerCase();
  const lowerResume = resumeText.toLowerCase();
  const eduText = (structuredContext?.educationText ?? '').toLowerCase();
  const hasQuantEducation = /\b(computer science|software|engineering|mathematics|statistics|data science|information technology|b\.s\.|b\.tech|m\.s\.)\b/i.test(
    `${eduText} ${lowerResume}`
  );
  const expBoostBase = (structuredContext?.experienceCount ?? 0) > 0 ? 2 : 0;
  const projBoostBase = (structuredContext?.projectCount ?? 0) > 0 ? 2 : 0;

  const results: CareerMatchComputation[] = [];

  for (const role of roles) {
    const reqSkills = db
      .prepare('SELECT skill_name, normalized_name, importance, weight FROM role_required_skills WHERE role_id = ?')
      .all(role.id) as {
      skill_name: string;
      normalized_name: string;
      importance: 'required' | 'preferred';
      weight: number;
    }[];

    let totalWeight = 0;
    let matchedWeight = 0;
    const matchingSkills: string[] = [];
    const missingSkills: string[] = [];

    for (const rs of reqSkills) {
      totalWeight += rs.weight;
      if (skillSet.has(rs.normalized_name)) {
        matchedWeight += rs.weight;
        matchingSkills.push(rs.skill_name);
      } else {
        missingSkills.push(rs.skill_name);
      }
    }

    const weightedSkillRatio = totalWeight > 0 ? matchedWeight / totalWeight : 0;
    const roleCorpus = `${role.title} ${role.category} ${role.description} ${reqSkills.map((s) => s.skill_name).join(' ')}`;
    const roleTokens = tokenizeText(roleCorpus);
    const semSim = cosineSimilarity(resumeTokens, roleTokens);

    const preferenceHit =
      interestText.includes(role.title.toLowerCase()) ||
      interestText.includes(role.category.toLowerCase()) ||
      userInterests.some((i) => roleCorpus.toLowerCase().includes(i.toLowerCase()));

    const preferenceBoost = preferenceHit ? 6 : 0;
    const profileEvidenceBoost = Math.min(5, (hasQuantEducation ? 1 : 0) + expBoostBase + projBoostBase);
    const weightedSkillScore = Math.round(weightedSkillRatio * 70);
    const semanticSimilarityScore = Math.round(Math.min(1, semSim * 2.2) * 24);
    const matchPercentage = Math.min(
      99,
      Math.max(8, weightedSkillScore + semanticSimilarityScore + preferenceBoost + profileEvidenceBoost)
    );

    const priorityLearning = [...missingSkills.slice(0, 3), ...matchingSkills.slice(0, 1)];
    const learningResources = Array.from(
      new Map(priorityLearning.flatMap((sk) => getCuratedResourcesForSkill(sk)).map((r) => [r.url, r])).values()
    ).slice(0, 4);

    const evidenceNotes: string[] = [];
    if (hasQuantEducation) evidenceNotes.push('relevant academic background');
    if (expBoostBase > 0) evidenceNotes.push('applied work experience');
    if (projBoostBase > 0) evidenceNotes.push('project portfolio evidence');
    if (preferenceHit) evidenceNotes.push('stated career preferences');

    const explanation =
      matchingSkills.length > 0
        ? `Matched ${matchingSkills.length} of ${reqSkills.length} benchmark skills (${matchingSkills.slice(0, 4).join(', ')})${
            evidenceNotes.length ? ` alongside ${evidenceNotes.join(', ')}` : ''
          }. Closing gaps in ${missingSkills.slice(0, 3).join(', ') || 'advanced domain depth'} will further strengthen readiness.`
        : `Low direct skill overlap currently detected. Building foundational skills in ${missingSkills.slice(0, 3).join(', ')} is recommended before targeting ${role.title}.`;

    results.push({
      roleId: role.id,
      slug: role.slug,
      title: role.title,
      category: role.category,
      description: role.description,
      avgSalaryRange: role.avg_salary_range,
      experienceExpectations: role.experience_expectations,
      qualifications: JSON.parse(role.qualifications_json || '[]'),
      growthOutlook: role.growth_outlook,
      sampleProjects: JSON.parse(role.sample_projects_json || '[]'),
      learningResources,
      matchPercentage,
      matchingSkills,
      missingSkills,
      scoreBreakdown: {
        weightedSkillScore,
        semanticSimilarityScore,
        preferenceBoost,
        profileEvidenceBoost,
      },
      explanation,
    });
  }

  return results.sort((a, b) => b.matchPercentage - a.matchPercentage);
}

function extractQualificationsFromJd(jdText: string, resumeText: string): string[] {
  const missing: string[] = [];
  const resumeLower = resumeText.toLowerCase();

  const yearMatch = jdText.match(/(\d+)\+?\s+years?\s+(?:of\s+)?experience/i);
  if (yearMatch) {
    const reqYears = Number(yearMatch[1]);
    const resumeYearsMatch = resumeText.match(/(\d+)\+?\s+years?\s+(?:of\s+)?experience/i);
    const hasYears = resumeYearsMatch ? Number(resumeYearsMatch[1]) >= reqYears : false;
    if (!hasYears) {
      missing.push(`Job specifies ${yearMatch[0]} — ensure your timeline clearly communicates equivalent years or hands-on project depth.`);
    }
  }

  if (/\bbachelor'?s|b\.s\.|master'?s|degree in computer science\b/i.test(jdText)) {
    if (!/\b(bachelor|b\.s\.|b\.tech|master|m\.s\.|computer science|engineering|university|college)\b/i.test(resumeLower)) {
      missing.push('Posting references a relevant degree (Bachelor’s/Master’s) — ensure your Education section is explicitly formatted.');
    }
  }

  const certHint = jdText.match(/\b(aws certified|cka|security\+|oracle certified|pmp|scrum master)\b/i);
  if (certHint && !resumeLower.includes(certHint[0].toLowerCase())) {
    missing.push(`Posting mentions "${certHint[0]}" credential/familiarity.`);
  }

  return missing;
}

export function compareResumeWithJobDescription(
  resumeText: string,
  resumeSkills: string[],
  jdText: string
) {
  const jdLower = jdText.toLowerCase();
  const jdSkills = normalizeAndExtractSkills(jdText);

  const preferredSplit = jdLower.split(/\b(?:preferred|nice to have|bonus|plus)\b/);
  const requiredPart = preferredSplit[0] ?? jdLower;
  const preferredPart = preferredSplit.slice(1).join(' ');

  const requiredSkills: string[] = [];
  const preferredSkills: string[] = [];

  for (const sk of jdSkills) {
    const nameLower = sk.skillName.toLowerCase();
    if (preferredPart && preferredPart.includes(nameLower) && !requiredPart.includes(nameLower)) {
      preferredSkills.push(sk.skillName);
    } else {
      requiredSkills.push(sk.skillName);
    }
  }

  const resumeSkillSet = new Set(resumeSkills.map((s) => s.toLowerCase()));
  const matchedSkills = jdSkills
    .filter((s) => resumeSkillSet.has(s.normalizedName))
    .map((s) => s.skillName);
  const missingRequired = requiredSkills.filter((s) => !resumeSkillSet.has(s.toLowerCase()));
  const missingPreferred = preferredSkills.filter((s) => !resumeSkillSet.has(s.toLowerCase()));

  const reqRatio = requiredSkills.length > 0 ? (requiredSkills.length - missingRequired.length) / requiredSkills.length : 0.5;
  const prefRatio = preferredSkills.length > 0 ? (preferredSkills.length - missingPreferred.length) / preferredSkills.length : 1;
  const semantic = cosineSimilarity(tokenizeText(resumeText), tokenizeText(jdText));

  const compatibilityScore = Math.min(
    99,
    Math.max(10, Math.round(reqRatio * 60 + prefRatio * 15 + Math.min(1, semantic * 2.2) * 25))
  );

  const jdFreq = tokenizeText(jdText);
  const importantKeywords = Array.from(jdFreq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 14)
    .map(([word]) => word);

  const resumeTokens = tokenizeText(resumeText);
  const missingKeywords = importantKeywords.filter((kw) => !resumeTokens.has(kw)).slice(0, 10);
  const missingQualifications = extractQualificationsFromJd(jdText, resumeText);

  const formattingIssues: string[] = [];
  const wordCount = resumeText.split(/\s+/).filter(Boolean).length;
  if (wordCount < 160) formattingIssues.push('Resume text appears brief (< 160 words); add concrete project/experience detail for stronger keyword density.');
  if (wordCount > 1200) formattingIssues.push('Resume exceeds ~1,200 words; concise 1–2 page formatting improves recruiter and parser scan speed.');
  if (!/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/.test(resumeText)) {
    formattingIssues.push('Standard email address was not clearly detected in the top contact header.');
  }

  const experienceRelevanceScore = Math.min(99, Math.max(15, Math.round(semantic * 140 + reqRatio * 45)));

  const experienceAlignment =
    compatibilityScore >= 75
      ? 'Strong alignment with core role requirements. Tailor your summary and top bullets to mirror the target keywords.'
      : compatibilityScore >= 50
      ? 'Moderate alignment. Your foundational stack overlaps, though key required technologies should be highlighted or learned.'
      : 'Early-stage alignment. Focus on closing missing required skills and building a relevant portfolio project before applying.';

  const recommendations: string[] = [];
  if (missingRequired.length > 0) {
    recommendations.push(`Prioritize demonstrating or learning required skills: ${missingRequired.slice(0, 4).join(', ')}.`);
  }
  if (missingPreferred.length > 0) {
    recommendations.push(`Consider adding experience with preferred tools: ${missingPreferred.slice(0, 3).join(', ')}.`);
  }
  if (missingKeywords.length > 0) {
    recommendations.push(`Incorporate verified domain terminology from the posting (e.g., ${missingKeywords.slice(0, 4).join(', ')}) where truthful.`);
  }
  recommendations.push('Mirror exact terminology from the job posting where you have genuine hands-on experience.');

  const explanation = `Matched ${matchedSkills.length} of ${jdSkills.length} identified technical/domain requirements (${Math.round(
    reqRatio * 100
  )}% required-skill coverage and ${Math.round(semantic * 100)}% textual semantic overlap).`;

  return {
    compatibilityScore,
    experienceRelevanceScore,
    requiredSkills,
    preferredSkills,
    matchedSkills,
    missingRequired,
    missingPreferred,
    importantKeywords,
    missingKeywords,
    missingQualifications,
    formattingIssues,
    experienceAlignment,
    recommendations,
    explanation,
  };
}

export function buildAtsReport(
  parsed: ParsedResumeStructure,
  skills: NormalizedSkill[],
  jdText?: string
) {
  const analysis = analyzeResumeStructure(parsed, skills);
  const wordCount = analysis.readabilityMetrics.wordCount;
  const bulletCount = analysis.readabilityMetrics.bulletCount;

  const pillars = [
    {
      name: 'Standard Section Headings',
      score: Math.min(25, analysis.readabilityMetrics.detectedSections.length * 5),
      maxScore: 25,
      explanation: `Detected ${analysis.readabilityMetrics.detectedSections.length} parser-friendly sections (${analysis.readabilityMetrics.detectedSections.join(', ') || 'none'}).`,
    },
    {
      name: 'Skill & Keyword Coverage',
      score: Math.min(25, skills.length * 2),
      maxScore: 25,
      explanation: `${skills.length} canonical skills matched against taxonomy.`,
    },
    {
      name: 'Selectable Text Integrity',
      score: parsed.isScanned ? 5 : 25,
      maxScore: 25,
      explanation: parsed.isScanned
        ? 'Low selectable text detected — PDF may be scanned/image-based.'
        : 'Clean machine-readable UTF-8 text extracted across document.',
    },
    {
      name: 'Length & Bullet Structure',
      score: wordCount >= 180 && wordCount <= 1100 && bulletCount >= 3 ? 25 : wordCount >= 140 ? 18 : 10,
      maxScore: 25,
      explanation: `${wordCount} words and ${bulletCount} structured bullet lines.`,
    },
  ];

  const formattingIssues: { severity: 'high' | 'medium' | 'low'; issue: string; fix: string }[] = [];
  if (parsed.isScanned) {
    formattingIssues.push({
      severity: 'high',
      issue: 'Scanned or image-based PDF detected with limited selectable text.',
      fix: 'Export a text-selectable PDF or DOCX directly from Google Docs, Word, or CareerLens Resume Builder.',
    });
  }
  if (!parsed.email || !parsed.phone) {
    formattingIssues.push({
      severity: 'high',
      issue: 'Missing email address or phone number in plain-text contact header.',
      fix: 'Place plain text Name, Email, Phone, and City/State on the first lines outside headers/footers.',
    });
  }
  if (wordCount < 180 || wordCount > 1150) {
    formattingIssues.push({
      severity: 'medium',
      issue: wordCount < 180 ? `Resume length (${wordCount} words) is light on technical detail.` : `Resume length (${wordCount} words) may feel dense for first-pass review.`,
      fix: wordCount < 180 ? 'Expand experience and project bullets with tools used and measurable results.' : 'Tighten older bullets to keep top 1–2 pages focused.',
    });
  }
  if (bulletCount < 3) {
    formattingIssues.push({
      severity: 'medium',
      issue: 'Few structured bullet points detected.',
      fix: 'Convert dense paragraphs inside Experience and Projects into crisp single-sentence bullet items.',
    });
  }
  if (analysis.readabilityMetrics.weakVerbCount > 0) {
    formattingIssues.push({
      severity: 'low',
      issue: `Detected ${analysis.readabilityMetrics.weakVerbCount} passive lead-in phrases ("responsible for", "worked on", etc.).`,
      fix: 'Replace passive lead-ins with direct engineering action verbs (Architected, Engineered, Automated, Reduced).',
    });
  }

  let matchedKeywords = skills.map((s) => s.skillName);
  let missingKeywords = analysis.recommendedKeywords;
  let relevantSkills = skills.map((s) => s.skillName);
  let missingQualifications: string[] = [];
  let experienceRelevance =
    parsed.experience.length > 0
      ? 'Experience section detected with structured entries; ensure top bullets directly reflect target role ownership and measurable outcomes.'
      : 'No formal Work Experience section detected; highlight internships, capstone engineering projects, and technical coursework prominently.';
  let overallScore = pillars.reduce((acc, p) => acc + p.score, 0);
  const actionableSuggestions: string[] = analysis.weaknesses.map((w) => w.suggestedImprovement);

  if (jdText && jdText.trim().length >= 30) {
    const jdMatch = compareResumeWithJobDescription(parsed.rawText, relevantSkills, jdText);
    matchedKeywords = jdMatch.matchedSkills;
    missingKeywords = Array.from(new Set([...jdMatch.missingRequired, ...jdMatch.missingPreferred, ...jdMatch.missingKeywords])).slice(0, 12);
    missingQualifications = jdMatch.missingQualifications;
    experienceRelevance = jdMatch.experienceAlignment;
    overallScore = Math.round(overallScore * 0.45 + jdMatch.compatibilityScore * 0.55);
    actionableSuggestions.unshift(...jdMatch.recommendations);
  } else if (analysis.readabilityMetrics.missingSections.length > 0) {
    missingQualifications = analysis.readabilityMetrics.missingSections.map(
      (sec) => `Missing "${sec}" section header — consider adding if applicable to your background.`
    );
  }

  return {
    overallScore: Math.min(100, Math.max(10, overallScore)),
    atsDisclaimer: analysis.atsDisclaimer,
    pillars,
    matchedKeywords,
    missingKeywords,
    relevantSkills,
    missingQualifications,
    experienceRelevance,
    formattingIssues,
    actionableSuggestions: Array.from(new Set(actionableSuggestions)).slice(0, 8),
    readabilityMetrics: analysis.readabilityMetrics,
    weakDescriptions: analysis.weakDescriptions,
  };
}
