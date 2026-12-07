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

export interface ResumeAnalysisOutput {
  qualityScore: number;
  atsScore: number;
  atsDisclaimer: string;
  breakdown: Record<string, number>;
  readabilityMetrics: {
    wordCount: number;
    bulletCount: number;
    quantifiedMetricsCount: number;
    strongVerbCount: number;
    weakVerbCount: number;
    detectedSections: string[];
  };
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
  if (parsed.summary) detectedSections.push('Summary');
  if (parsed.experience.length) detectedSections.push('Experience');
  if (parsed.education.length) detectedSections.push('Education');
  if (skills.length) detectedSections.push('Skills');
  if (parsed.projects.length) detectedSections.push('Projects');
  if (parsed.certifications.length) detectedSections.push('Certifications');
  if (parsed.achievements.length) detectedSections.push('Achievements');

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
      'Estimated compatibility indicator based on structural, readability, and keyword heuristics — not an official score from a third-party ATS vendor.',
    breakdown,
    readabilityMetrics: {
      wordCount,
      bulletCount,
      quantifiedMetricsCount,
      strongVerbCount,
      weakVerbCount,
      detectedSections,
    },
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
  matchPercentage: number;
  matchingSkills: string[];
  missingSkills: string[];
  scoreBreakdown: {
    weightedSkillScore: number;
    semanticSimilarityScore: number;
    preferenceBoost: number;
  };
  explanation: string;
}

export function computeCareerRecommendations(
  resumeText: string,
  resumeSkills: string[],
  userInterests: string[] = [],
  targetRoles: string[] = []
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
    const weightedSkillScore = Math.round(weightedSkillRatio * 75);
    const semanticSimilarityScore = Math.round(Math.min(1, semSim * 2.2) * 25);
    const matchPercentage = Math.min(99, Math.max(8, weightedSkillScore + semanticSimilarityScore + preferenceBoost));

    const explanation =
      matchingSkills.length > 0
        ? `Matched ${matchingSkills.length} of ${reqSkills.length} benchmark skills (${matchingSkills.slice(0, 4).join(', ')})${
            preferenceHit ? ' and aligned with your stated career preferences' : ''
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
      matchPercentage,
      matchingSkills,
      missingSkills,
      scoreBreakdown: {
        weightedSkillScore,
        semanticSimilarityScore,
        preferenceBoost,
      },
      explanation,
    });
  }

  return results.sort((a, b) => b.matchPercentage - a.matchPercentage);
}

export function compareResumeWithJobDescription(
  resumeText: string,
  resumeSkills: string[],
  jdText: string
) {
  const jdLower = jdText.toLowerCase();
  const jdSkills = normalizeAndExtractSkills(jdText);

  // Split JD into required vs preferred sections if headers exist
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

  // Important keywords from JD
  const jdFreq = tokenizeText(jdText);
  const importantKeywords = Array.from(jdFreq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12)
    .map(([word]) => word);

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
  recommendations.push('Mirror exact terminology from the job posting where you have genuine hands-on experience.');

  const explanation = `Matched ${matchedSkills.length} of ${jdSkills.length} identified technical/domain requirements (${Math.round(
    reqRatio * 100
  )}% required-skill coverage and ${Math.round(semantic * 100)}% textual semantic overlap).`;

  return {
    compatibilityScore,
    requiredSkills,
    preferredSkills,
    matchedSkills,
    missingRequired,
    missingPreferred,
    importantKeywords,
    experienceAlignment,
    recommendations,
    explanation,
  };
}
