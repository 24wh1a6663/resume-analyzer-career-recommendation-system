import { beforeEach, describe, expect, it } from 'vitest';
import { resetDbForTests, getDb } from '../server/db/database.ts';
import { seedInitialData } from '../server/db/seed.ts';
import {
  analyzeResumeStructure,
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
    const text = 'Built apps using react.js, js, TS, postgres, and k8s with Python3.';
    const skills = normalizeAndExtractSkills(text);
    const names = skills.map((s) => s.skillName);

    expect(names).toContain('React');
    expect(names).toContain('JavaScript');
    expect(names).toContain('TypeScript');
    expect(names).toContain('PostgreSQL');
    expect(names).toContain('Kubernetes');
    expect(names).toContain('Python');
    expect(new Set(names).size).toBe(names.length);
  });

  it('calculates quality score, ATS indicator, and detects weaknesses', () => {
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
        experience: [],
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
    expect(analysis.atsDisclaimer).toContain('Estimated compatibility indicator');
    expect(analysis.weaknesses.some((w) => w.category === 'Professional Summary')).toBe(true);
    expect(analysis.weaknesses.some((w) => w.category === 'Impact & Metrics')).toBe(true);
  });

  it('ranks Full Stack Developer highest for TypeScript/React/Node/PostgreSQL profile', () => {
    const skills = ['HTML', 'CSS', 'JavaScript', 'TypeScript', 'React', 'Node.js', 'PostgreSQL', 'REST APIs', 'Git'];
    const recs = computeCareerRecommendations(
      'Built full stack TypeScript React Node.js PostgreSQL REST APIs.',
      skills,
      ['Web Applications'],
      ['Full Stack Developer']
    );

    expect(recs.length).toBeGreaterThanOrEqual(10);
    expect(recs[0].title).toBe('Full Stack Developer');
    expect(recs[0].matchPercentage).toBeGreaterThan(75);
  });

  it('separates required vs preferred skills in job description matching', () => {
    const jd = `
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
  });
});
