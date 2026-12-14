import { beforeEach, describe, expect, it } from 'vitest';
import { resetDbForTests, getDb } from '../server/db/database.ts';
import { seedInitialData } from '../server/db/seed.ts';
import {
  analyzeResumeStructure,
  buildAtsReport,
  compareResumeWithJobDescription,
  computeCareerRecommendations,
  normalizeAndExtractSkills,
} from '../server/services/nlpEngine.ts';

describe('NLP & Recommendation Engine', () => {
  beforeEach(() => {
    process.env.TEST_DB = 'memory';
    resetDbForTests();
    getDb();
    seedInitialData();
  });

  it('normalizes skill aliases and deduplicates extracted skills', () => {
    const text = 'Built apps using react.js, js, TS, postgres, and k8s with Python3 and Spring Boot.';
    const skills = normalizeAndExtractSkills(text);
    const names = skills.map((s) => s.skillName);

    expect(names).toContain('React');
    expect(names).toContain('JavaScript');
    expect(names).toContain('TypeScript');
    expect(names).toContain('PostgreSQL');
    expect(names).toContain('Kubernetes');
    expect(names).toContain('Python');
    expect(names).toContain('Spring Boot');
    expect(new Set(names).size).toBe(names.length);
  });

  it('calculates quality score, ATS indicator, scoring methodology, and weak descriptions', () => {
    const rawText = 'Alex Mercer\nalex@example.com\nWorked on web tasks and helped with pages.';
    const skills = normalizeAndExtractSkills(rawText);
    const analysis = analyzeResumeStructure(
      {
        rawText,
        isScanned: false,
        fullName: 'Alex Mercer',
        email: 'alex@example.com',
        phone: '',
        location: '',
        summary: '',
        education: [],
        experience: [{ company: 'WebCo', title: 'Intern', period: '2024', highlights: ['Worked on web tasks and helped with customer pages'] }],
        projects: [],
        certifications: [],
        achievements: [],
        languages: [],
        internships: [],
        aiExtractedSkills: [],
      },
      skills
    );

    expect(analysis.qualityScore).toBeGreaterThanOrEqual(15);
    expect(analysis.qualityScore).toBeLessThan(70);
    expect(analysis.atsDisclaimer).toContain('Transparent compatibility indicator');
    expect(analysis.scoringMethodology.dimensions.length).toBe(10);
    expect(analysis.readabilityMetrics.missingSections).toContain('Summary');
    expect(analysis.recommendedKeywords.length).toBeGreaterThan(0);
    expect(analysis.weakDescriptions.length).toBeGreaterThan(0);
    expect(analysis.weaknesses.some((w) => w.category === 'Professional Summary')).toBe(true);
    expect(analysis.weaknesses.some((w) => w.category === 'Impact & Metrics')).toBe(true);
  });

  it('ranks Full Stack Developer highest for TypeScript/React/Node/PostgreSQL profile and includes Java/Python tracks', () => {
    const skills = ['HTML', 'CSS', 'JavaScript', 'TypeScript', 'React', 'Node.js', 'PostgreSQL', 'REST APIs', 'Git'];
    const recs = computeCareerRecommendations(
      'Built full stack TypeScript React Node.js PostgreSQL REST APIs.',
      skills,
      ['Web Applications'],
      ['Full Stack Developer'],
      { educationText: 'B.S. in Computer Science', experienceCount: 2, projectCount: 2 }
    );

    expect(recs.length).toBeGreaterThanOrEqual(13);
    expect(recs[0].title).toBe('Full Stack Developer');
    expect(recs[0].matchPercentage).toBeGreaterThan(75);
    expect(recs[0].scoreBreakdown.profileEvidenceBoost).toBe(5);
    expect(recs[0].learningResources.length).toBeGreaterThan(0);

    const javaRecs = computeCareerRecommendations(
      'Java developer experienced with Spring Boot, Hibernate, Maven, JUnit, SQL, REST APIs, and OOP.',
      ['Java', 'Spring Boot', 'Hibernate', 'Maven', 'JUnit', 'SQL', 'REST APIs', 'Object-Oriented Programming']
    );
    expect(javaRecs[0].title).toBe('Java Developer');
  });

  it('separates required vs preferred skills, missing qualifications, and formatting issues in JD matching', () => {
    const jd = `
      3+ years of experience building cloud services. Bachelor's degree in Computer Science required.
      Required Qualifications: TypeScript, React, PostgreSQL, Docker.
      Preferred Qualifications: GraphQL, AWS.
    `;
    const match = compareResumeWithJobDescription(
      'Experienced TypeScript and React engineer.',
      ['TypeScript', 'React'],
      jd
    );

    expect(match.matchedSkills).toContain('TypeScript');
    expect(match.matchedSkills).toContain('React');
    expect(match.missingRequired).toContain('PostgreSQL');
    expect(match.missingRequired).toContain('Docker');
    expect(match.missingPreferred).toContain('GraphQL');
    expect(match.missingPreferred).toContain('AWS');
    expect(match.missingQualifications.length).toBeGreaterThanOrEqual(1);
    expect(match.formattingIssues.length).toBeGreaterThanOrEqual(1);
    expect(match.experienceRelevanceScore).toBeGreaterThan(0);
  });

  it('builds 4-pillar ATS report both standalone and with a target job description', () => {
    const rawText = `Priya Nair
priya@example.com | (555) 111-2222 | Austin, TX
Summary: Software developer building Python, Django, FastAPI, PostgreSQL, and Docker backend services.
Experience:
• Engineered FastAPI endpoints serving 12,000 requests/min and reduced latency by 34%.
• Automated pytest regression tests in CI/CD pipelines.
Projects:
• Billing Engine — Built PostgreSQL and Python reconciliation service.
Education: B.S. in Computer Science`;
    const skills = normalizeAndExtractSkills(rawText);
    const parsed = {
      rawText,
      isScanned: false,
      fullName: 'Priya Nair',
      email: 'priya@example.com',
      phone: '(555) 111-2222',
      location: 'Austin, TX',
      summary: 'Software developer building Python, Django, FastAPI, PostgreSQL, and Docker backend services.',
      education: [{ institution: 'State University', degree: 'B.S.', field: 'Computer Science', period: '2022' }],
      experience: [{ company: 'CloudApps', title: 'Backend Developer', period: '2022–2025', highlights: ['Engineered FastAPI endpoints serving 12,000 requests/min and reduced latency by 34%.'] }],
      projects: [{ name: 'Billing Engine', description: 'Built PostgreSQL and Python reconciliation service.', technologies: ['PostgreSQL', 'Python'] }],
      certifications: [],
      achievements: [],
      languages: [],
      internships: [],
      aiExtractedSkills: [],
    };

    const standalone = buildAtsReport(parsed, skills);
    expect(standalone.pillars.length).toBe(4);
    expect(standalone.overallScore).toBeGreaterThan(50);

    const withJd = buildAtsReport(
      parsed,
      skills,
      'Looking for a Python Developer with FastAPI, PostgreSQL, Redis, and AWS experience. 5+ years of experience required.'
    );
    expect(withJd.matchedKeywords).toContain('Python');
    expect(withJd.missingKeywords).toContain('AWS');
    expect(withJd.missingQualifications.length).toBeGreaterThanOrEqual(1);
  });
});
