import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { Router, type Request, type Response } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { getDb } from '../db/database.ts';
import { recordServerError, requireAuth } from '../middleware/auth.ts';
import { createNotification, logAudit } from '../services/authService.ts';
import { generateResumeImprovementsWithGemini, isGeminiConfigured } from '../services/geminiService.ts';
import {
  analyzeResumeStructure,
  buildAtsReport,
  computeCareerRecommendations,
  normalizeAndExtractSkills,
} from '../services/nlpEngine.ts';
import { generateDocxBuffer, generatePdfBuffer } from '../services/resumeExport.ts';
import {
  extractTextFromFile,
  parseResumeDocument,
  validateUploadedFileSignature,
} from '../services/resumeParser.ts';

const router = Router();

const UPLOAD_DIR = path.resolve(process.cwd(), 'uploads', 'resumes');
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB max
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const allowedExt = ext === '.pdf' || ext === '.docx';
    if (!allowedExt) {
      cb(new Error('Only .pdf and .docx files are permitted.'));
      return;
    }
    cb(null, true);
  },
});

async function processAndPersistResume(params: {
  userId: number;
  title: string;
  originalName: string;
  ext: string;
  buffer: Buffer;
  aiConsent: boolean;
  ipAddress: string;
}) {
  const db = getDb();
  const safeFileName = `${params.userId}-${Date.now()}-${crypto.randomUUID()}${params.ext}`;
  const targetPath = path.resolve(UPLOAD_DIR, safeFileName);
  if (!targetPath.startsWith(UPLOAD_DIR + path.sep)) {
    throw new Error('Invalid storage path.');
  }

  fs.writeFileSync(targetPath, params.buffer);

  const versionRow = db.prepare('SELECT COALESCE(MAX(version), 0) as maxV FROM resumes WHERE user_id = ?').get(
    params.userId
  ) as { maxV: number };
  const nextVersion = versionRow.maxV + 1;

  const { rawText, isScanned } = await extractTextFromFile(params.buffer, params.ext, params.aiConsent);

  const insertResume = db
    .prepare(
      `INSERT INTO resumes (user_id, title, file_name, file_type, file_size, file_path, version, status, raw_text, is_scanned)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'processed', ?, ?)`
    )
    .run(
      params.userId,
      params.title,
      params.originalName,
      params.ext.replace('.', ''),
      params.buffer.length,
      safeFileName,
      nextVersion,
      rawText,
      isScanned ? 1 : 0
    );

  const resumeId = Number(insertResume.lastInsertRowid);

  const parsed = await parseResumeDocument(rawText, isScanned, params.aiConsent);
  db.prepare(
    `INSERT INTO extracted_resume_data (
       resume_id, full_name, email, phone, location, summary,
       education_json, experience_json, projects_json, certifications_json,
       achievements_json, languages_json, internships_json
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    resumeId,
    parsed.fullName,
    parsed.email,
    parsed.phone,
    parsed.location,
    parsed.summary,
    JSON.stringify(parsed.education),
    JSON.stringify(parsed.experience),
    JSON.stringify(parsed.projects),
    JSON.stringify(parsed.certifications),
    JSON.stringify(parsed.achievements),
    JSON.stringify(parsed.languages),
    JSON.stringify(parsed.internships)
  );

  const skills = normalizeAndExtractSkills(rawText, parsed.aiExtractedSkills);
  const insertSkill = db.prepare(
    'INSERT INTO resume_skills (resume_id, skill_name, normalized_name, category, proficiency_hint, source_section) VALUES (?, ?, ?, ?, ?, ?)'
  );
  for (const sk of skills) {
    insertSkill.run(resumeId, sk.skillName, sk.normalizedName, sk.category, sk.proficiencyHint, sk.sourceSection);
  }

  const analysis = analyzeResumeStructure(parsed, skills);
  const insertAnalysis = db
    .prepare(
      `INSERT INTO resume_analysis (
         resume_id, quality_score, ats_score, ats_disclaimer, breakdown_json, weaknesses_json,
         readability_metrics_json, recommended_keywords_json, weak_descriptions_json, ai_powered
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      resumeId,
      analysis.qualityScore,
      analysis.atsScore,
      analysis.atsDisclaimer,
      JSON.stringify(analysis.breakdown),
      JSON.stringify(analysis.weaknesses),
      JSON.stringify(analysis.readabilityMetrics),
      JSON.stringify(analysis.recommendedKeywords),
      JSON.stringify(analysis.weakDescriptions),
      params.aiConsent && isGeminiConfigured() ? 1 : 0
    );

  const analysisId = Number(insertAnalysis.lastInsertRowid);
  const insertSuggestion = db.prepare(
    `INSERT INTO resume_suggestions (resume_id, analysis_id, category, problem, why_it_matters, suggested_improvement, example_wording, priority)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  );
  for (const w of analysis.weaknesses) {
    insertSuggestion.run(
      resumeId,
      analysisId,
      w.category,
      w.problem,
      w.whyItMatters,
      w.suggestedImprovement,
      w.exampleWording,
      w.priority
    );
  }

  // Calculate & store Career Recommendations
  const profile = db
    .prepare('SELECT target_roles_json, interests_json FROM user_profiles WHERE user_id = ?')
    .get(params.userId) as { target_roles_json: string; interests_json: string } | undefined;

  const recs = computeCareerRecommendations(
    rawText,
    skills.map((s) => s.skillName),
    JSON.parse(profile?.interests_json ?? '[]'),
    JSON.parse(profile?.target_roles_json ?? '[]'),
    {
      educationText: parsed.education.map((e) => `${e.degree} ${e.field} ${e.institution}`).join(' '),
      experienceCount: parsed.experience.length,
      projectCount: parsed.projects.length,
    }
  );

  const insertRec = db.prepare(
    `INSERT INTO career_recommendations (user_id, resume_id, role_id, match_percentage, matching_skills_json, missing_skills_json, explanation, score_breakdown_json)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  );
  for (const r of recs) {
    insertRec.run(
      params.userId,
      resumeId,
      r.roleId,
      r.matchPercentage,
      JSON.stringify(r.matchingSkills),
      JSON.stringify(r.missingSkills),
      r.explanation,
      JSON.stringify(r.scoreBreakdown)
    );
  }

  createNotification(
    params.userId,
    `Resume Analyzed: ${params.title}`,
    `Quality score ${analysis.qualityScore}/100 · ATS indicator ${analysis.atsScore}/100 · ${skills.length} skills extracted.`,
    'success'
  );
  logAudit(params.userId, 'resume.upload_and_analyze', 'resume', resumeId, { version: nextVersion }, params.ipAddress);

  return {
    resumeId,
    version: nextVersion,
    qualityScore: analysis.qualityScore,
    atsScore: analysis.atsScore,
    skillsCount: skills.length,
  };
}

router.post('/resumes/upload', requireAuth, upload.single('file'), async (req: Request, res: Response) => {
  try {
    if (!req.file) {
      res.status(400).json({ error: 'Please select a PDF or DOCX resume file.' });
      return;
    }

    const ext = path.extname(req.file.originalname).toLowerCase();
    if (!validateUploadedFileSignature(req.file.buffer, ext)) {
      res.status(400).json({ error: 'File contents do not match a valid PDF or DOCX document signature.' });
      return;
    }

    const rawTitle = typeof req.body?.title === 'string' && req.body.title.trim() ? req.body.title.trim() : req.file.originalname.replace(/\.(pdf|docx)$/i, '');
    const aiConsentBody = req.body?.aiConsent === 'true' || req.body?.aiConsent === true;
    const aiConsent = req.body?.aiConsent !== undefined ? aiConsentBody : req.user!.aiConsent;

    const summary = await processAndPersistResume({
      userId: req.user!.id,
      title: rawTitle.slice(0, 120),
      originalName: req.file.originalname.slice(0, 160),
      ext,
      buffer: req.file.buffer,
      aiConsent,
      ipAddress: req.ip || '',
    });

    res.status(201).json(summary);
  } catch (err) {
    recordServerError('/api/resumes/upload', 'POST', err, req.user?.id);
    const msg = err instanceof Error ? err.message : 'Resume upload processing failed.';
    res.status(400).json({ error: msg });
  }
});

// Synthetic Sample Resume loader for effortless testing
router.post('/resumes/sample', requireAuth, async (req: Request, res: Response) => {
  try {
    const profileType = req.body?.profile === 'data' ? 'data' : 'fullstack';
    const sampleDoc =
      profileType === 'data'
        ? {
            fullName: 'Priya Nair (Synthetic Sample)',
            email: 'priya.nair.sample@example.com',
            phone: '(555) 234-8910',
            location: 'Austin, TX',
            summary:
              'Analytical Data & ML practitioner experienced in Python, SQL, Pandas, Scikit-learn, and Tableau dashboards. Built predictive customer churn pipelines and automated reporting workflows.',
            skills: ['Python', 'SQL', 'PostgreSQL', 'Pandas', 'NumPy', 'Scikit-learn', 'Data Analysis', 'Data Visualization', 'Tableau', 'Statistical Analysis', 'Git', 'Docker'],
            experience: [
              'Analyzed 1.2M e-commerce session rows using SQL and Pandas to identify checkout drop-off drivers, lifting conversion by 11%.',
              'Built supervised churn classification models in Scikit-learn with cross-validation and precision/recall reporting.',
              'Created executive KPI dashboards in Tableau for weekly product retention reviews.',
            ],
            projects: [
              'Customer Cohort Retention Engine — Built an automated PostgreSQL + Python cohort pipeline tracking 90-day retention.',
              'NLP Support Ticket Classifier — Trained TF-IDF + Logistic Regression classifier categorizing 8,000+ tickets.',
            ],
            education: ['B.S. in Data Science & Statistics — State University (2022)'],
            certifications: ['Google Data Analytics Professional Certificate'],
          }
        : {
            fullName: 'Alex Mercer (Synthetic Sample)',
            email: 'alex.mercer.sample@example.com',
            phone: '(555) 891-4420',
            location: 'Seattle, WA',
            summary:
              'Full Stack Software Engineer with 3 years of experience building TypeScript, React, Node.js, and PostgreSQL web applications. Focused on clean REST API design, automated testing, and reliable cloud deployments.',
            skills: ['TypeScript', 'JavaScript', 'React', 'HTML', 'CSS', 'Tailwind CSS', 'Node.js', 'Express.js', 'PostgreSQL', 'SQL', 'REST APIs', 'Git', 'Docker', 'Automated Testing'],
            experience: [
              'Architected a multi-tenant workflow dashboard in React and TypeScript serving 14,000 monthly active users.',
              'Reduced PostgreSQL reporting query latency by 42% through composite indexing and query refactoring.',
              'Implemented automated CI/CD checks and integration test suites using GitHub Actions.',
            ],
            projects: [
              'DocuTrace API Gateway — Designed a rate-limited Node.js and PostgreSQL document ingestion API with JWT authentication.',
              'Design System Tokens — Built 28 accessible React UI primitives with keyboard navigation and zero-runtime CSS.',
            ],
            education: ['B.S. in Computer Science — Pacific Institute of Technology (2021)'],
            certifications: ['AWS Certified Developer - Associate'],
          };

    const buffer = await generateDocxBuffer(sampleDoc);
    const summary = await processAndPersistResume({
      userId: req.user!.id,
      title: sampleDoc.fullName.replace(' (Synthetic Sample)', '') + ' — Sample Resume',
      originalName: `${profileType}_sample_resume.docx`,
      ext: '.docx',
      buffer,
      aiConsent: req.user!.aiConsent,
      ipAddress: req.ip || '',
    });

    res.status(201).json(summary);
  } catch (err) {
    recordServerError('/api/resumes/sample', 'POST', err, req.user?.id);
    res.status(500).json({ error: 'Failed to process synthetic sample resume.' });
  }
});

router.get('/resumes', requireAuth, (req: Request, res: Response) => {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT r.id, r.title, r.file_name, r.file_type, r.file_size, r.version, r.status, r.is_scanned, r.created_at,
              ra.quality_score, ra.ats_score,
              (SELECT COUNT(*) FROM resume_skills rs WHERE rs.resume_id = r.id) as skill_count
       FROM resumes r
       LEFT JOIN resume_analysis ra ON ra.resume_id = r.id
       WHERE r.user_id = ?
       ORDER BY r.id DESC`
    )
    .all(req.user!.id);

  res.json({ resumes: rows });
});

router.get('/resumes/:id', requireAuth, (req: Request, res: Response) => {
  const db = getDb();
  const resumeId = Number(req.params.id);
  const resume = db.prepare('SELECT * FROM resumes WHERE id = ? AND user_id = ?').get(resumeId, req.user!.id) as
    | Record<string, unknown>
    | undefined;

  if (!resume) {
    res.status(404).json({ error: 'Resume not found.' });
    return;
  }

  const extracted = db.prepare('SELECT * FROM extracted_resume_data WHERE resume_id = ?').get(resumeId) as
    | Record<string, string>
    | undefined;
  const skills = db.prepare('SELECT * FROM resume_skills WHERE resume_id = ? ORDER BY category, skill_name').all(resumeId);

  res.json({
    resume: {
      id: resume.id,
      title: resume.title,
      fileName: resume.file_name,
      fileType: resume.file_type,
      fileSize: resume.file_size,
      version: resume.version,
      status: resume.status,
      isScanned: resume.is_scanned === 1,
      rawText: resume.raw_text,
      createdAt: resume.created_at,
    },
    extracted: extracted
      ? {
          fullName: extracted.full_name,
          email: extracted.email,
          phone: extracted.phone,
          location: extracted.location,
          summary: extracted.summary,
          education: JSON.parse(extracted.education_json || '[]'),
          experience: JSON.parse(extracted.experience_json || '[]'),
          projects: JSON.parse(extracted.projects_json || '[]'),
          certifications: JSON.parse(extracted.certifications_json || '[]'),
          achievements: JSON.parse(extracted.achievements_json || '[]'),
          languages: JSON.parse(extracted.languages_json || '[]'),
          internships: JSON.parse(extracted.internships_json || '[]'),
        }
      : null,
    skills,
  });
});

router.delete('/resumes/:id', requireAuth, (req: Request, res: Response) => {
  const db = getDb();
  const resumeId = Number(req.params.id);
  const resume = db.prepare('SELECT id, file_path FROM resumes WHERE id = ? AND user_id = ?').get(
    resumeId,
    req.user!.id
  ) as { id: number; file_path: string } | undefined;

  if (!resume) {
    res.status(404).json({ error: 'Resume not found.' });
    return;
  }

  const resolved = path.resolve(UPLOAD_DIR, resume.file_path);
  if (resolved.startsWith(UPLOAD_DIR + path.sep) && fs.existsSync(resolved)) {
    fs.unlinkSync(resolved);
  }

  db.prepare('DELETE FROM resumes WHERE id = ? AND user_id = ?').run(resumeId, req.user!.id);
  logAudit(req.user!.id, 'resume.deleted', 'resume', resumeId, {}, req.ip || '');
  res.json({ success: true });
});

router.get('/resumes/:id/download', requireAuth, (req: Request, res: Response) => {
  const db = getDb();
  const resumeId = Number(req.params.id);
  const resume = db.prepare('SELECT file_name, file_path FROM resumes WHERE id = ? AND user_id = ?').get(
    resumeId,
    req.user!.id
  ) as { file_name: string; file_path: string } | undefined;

  if (!resume) {
    res.status(404).json({ error: 'Resume not found.' });
    return;
  }

  const resolved = path.resolve(UPLOAD_DIR, resume.file_path);
  if (!resolved.startsWith(UPLOAD_DIR + path.sep) || !fs.existsSync(resolved)) {
    res.status(404).json({ error: 'Original file missing from storage.' });
    return;
  }

  res.download(resolved, resume.file_name);
});

router.post('/analysis/:resumeId', requireAuth, async (req: Request, res: Response) => {
  try {
    const db = getDb();
    const resumeId = Number(req.params.resumeId);
    const resume = db.prepare('SELECT id, raw_text, is_scanned FROM resumes WHERE id = ? AND user_id = ?').get(
      resumeId,
      req.user!.id
    ) as { id: number; raw_text: string; is_scanned: number } | undefined;

    if (!resume) {
      res.status(404).json({ error: 'Resume not found.' });
      return;
    }

    const parsed = await parseResumeDocument(resume.raw_text, resume.is_scanned === 1, req.user!.aiConsent);
    const skills = normalizeAndExtractSkills(resume.raw_text, parsed.aiExtractedSkills);
    const analysis = analyzeResumeStructure(parsed, skills);

    db.prepare('DELETE FROM resume_skills WHERE resume_id = ?').run(resumeId);
    const insertSkill = db.prepare(
      'INSERT INTO resume_skills (resume_id, skill_name, normalized_name, category, proficiency_hint, source_section) VALUES (?, ?, ?, ?, ?, ?)'
    );
    for (const sk of skills) {
      insertSkill.run(resumeId, sk.skillName, sk.normalizedName, sk.category, sk.proficiencyHint, sk.sourceSection);
    }

    db.prepare('DELETE FROM resume_analysis WHERE resume_id = ?').run(resumeId);
    const insertAnalysis = db
      .prepare(
        `INSERT INTO resume_analysis (
           resume_id, quality_score, ats_score, ats_disclaimer, breakdown_json, weaknesses_json,
           readability_metrics_json, recommended_keywords_json, weak_descriptions_json, ai_powered
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        resumeId,
        analysis.qualityScore,
        analysis.atsScore,
        analysis.atsDisclaimer,
        JSON.stringify(analysis.breakdown),
        JSON.stringify(analysis.weaknesses),
        JSON.stringify(analysis.readabilityMetrics),
        JSON.stringify(analysis.recommendedKeywords),
        JSON.stringify(analysis.weakDescriptions),
        req.user!.aiConsent && isGeminiConfigured() ? 1 : 0
      );

    const analysisId = Number(insertAnalysis.lastInsertRowid);
    const insertSuggestion = db.prepare(
      `INSERT INTO resume_suggestions (resume_id, analysis_id, category, problem, why_it_matters, suggested_improvement, example_wording, priority)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const w of analysis.weaknesses) {
      insertSuggestion.run(
        resumeId,
        analysisId,
        w.category,
        w.problem,
        w.whyItMatters,
        w.suggestedImprovement,
        w.exampleWording,
        w.priority
      );
    }

    res.json({ success: true, qualityScore: analysis.qualityScore, atsScore: analysis.atsScore });
  } catch (err) {
    recordServerError('/api/analysis/:resumeId', 'POST', err, req.user?.id);
    res.status(500).json({ error: 'Failed to re-analyze resume.' });
  }
});

router.get('/analysis/:resumeId', requireAuth, (req: Request, res: Response) => {
  const db = getDb();
  const resumeId = Number(req.params.resumeId);
  const resume = db.prepare('SELECT id, title, file_name, version, is_scanned, raw_text, created_at FROM resumes WHERE id = ? AND user_id = ?').get(
    resumeId,
    req.user!.id
  ) as Record<string, unknown> | undefined;

  if (!resume) {
    res.status(404).json({ error: 'Resume not found.' });
    return;
  }

  const analysis = db.prepare('SELECT * FROM resume_analysis WHERE resume_id = ?').get(resumeId) as
    | {
        id: number;
        quality_score: number;
        ats_score: number;
        ats_disclaimer: string;
        breakdown_json: string;
        weaknesses_json: string;
        readability_metrics_json: string;
        recommended_keywords_json?: string;
        weak_descriptions_json?: string;
        ai_powered: number;
        created_at: string;
      }
    | undefined;

  const suggestions = db.prepare('SELECT * FROM resume_suggestions WHERE resume_id = ? ORDER BY id ASC').all(resumeId);
  const skills = db.prepare('SELECT * FROM resume_skills WHERE resume_id = ? ORDER BY category, skill_name').all(resumeId) as {
    skill_name: string;
    normalized_name: string;
    category: string;
    proficiency_hint: string;
    source_section: string;
  }[];
  const extracted = db.prepare('SELECT * FROM extracted_resume_data WHERE resume_id = ?').get(resumeId) as
    | Record<string, string>
    | undefined;

  const extractedParsed = extracted
    ? {
        fullName: extracted.full_name,
        email: extracted.email,
        phone: extracted.phone,
        location: extracted.location,
        summary: extracted.summary,
        education: JSON.parse(extracted.education_json || '[]'),
        experience: JSON.parse(extracted.experience_json || '[]'),
        projects: JSON.parse(extracted.projects_json || '[]'),
        certifications: JSON.parse(extracted.certifications_json || '[]'),
        achievements: JSON.parse(extracted.achievements_json || '[]'),
        languages: JSON.parse(extracted.languages_json || '[]'),
        internships: JSON.parse(extracted.internships_json || '[]'),
      }
    : null;

  const liveStructure = extractedParsed
    ? analyzeResumeStructure(
        {
          rawText: String(resume.raw_text || ''),
          isScanned: resume.is_scanned === 1,
          ...extractedParsed,
          aiExtractedSkills: [],
        },
        skills.map((s) => ({
          skillName: s.skill_name,
          normalizedName: s.normalized_name,
          category: s.category,
          proficiencyHint: s.proficiency_hint,
          sourceSection: s.source_section,
        }))
      )
    : null;

  const savedKeywords = analysis?.recommended_keywords_json ? JSON.parse(analysis.recommended_keywords_json) : [];
  const savedWeakDescs = analysis?.weak_descriptions_json ? JSON.parse(analysis.weak_descriptions_json) : [];

  res.json({
    resume: {
      id: resume.id,
      title: resume.title,
      file_name: resume.file_name,
      version: resume.version,
      is_scanned: resume.is_scanned,
      created_at: resume.created_at,
    },
    analysis: analysis
      ? {
          id: analysis.id,
          qualityScore: analysis.quality_score,
          atsScore: analysis.ats_score,
          atsDisclaimer: analysis.ats_disclaimer,
          breakdown: JSON.parse(analysis.breakdown_json),
          scoringMethodology: liveStructure?.scoringMethodology ?? null,
          readabilityMetrics: {
            ...JSON.parse(analysis.readability_metrics_json),
            missingSections: liveStructure?.readabilityMetrics.missingSections ?? [],
          },
          recommendedKeywords: savedKeywords.length ? savedKeywords : (liveStructure?.recommendedKeywords ?? []),
          weakDescriptions: savedWeakDescs.length ? savedWeakDescs : (liveStructure?.weakDescriptions ?? []),
          aiPowered: analysis.ai_powered === 1,
          createdAt: analysis.created_at,
        }
      : null,
    suggestions,
    skills,
    extracted: extractedParsed,
  });
});

function computeAtsPayloadForResume(userId: number, resumeId: number, jdText?: string) {
  const db = getDb();
  const resume = db
    .prepare('SELECT id, title, file_name, version, is_scanned, raw_text, created_at FROM resumes WHERE id = ? AND user_id = ?')
    .get(resumeId, userId) as Record<string, unknown> | undefined;

  if (!resume) return null;

  const extracted = db.prepare('SELECT * FROM extracted_resume_data WHERE resume_id = ?').get(resumeId) as
    | Record<string, string>
    | undefined;
  const skills = db
    .prepare('SELECT skill_name, normalized_name, category, proficiency_hint, source_section FROM resume_skills WHERE resume_id = ?')
    .all(resumeId) as {
    skill_name: string;
    normalized_name: string;
    category: string;
    proficiency_hint: string;
    source_section: string;
  }[];

  const parsed = {
    rawText: String(resume.raw_text || ''),
    isScanned: resume.is_scanned === 1,
    fullName: extracted?.full_name ?? '',
    email: extracted?.email ?? '',
    phone: extracted?.phone ?? '',
    location: extracted?.location ?? '',
    summary: extracted?.summary ?? '',
    education: JSON.parse(extracted?.education_json || '[]'),
    experience: JSON.parse(extracted?.experience_json || '[]'),
    projects: JSON.parse(extracted?.projects_json || '[]'),
    certifications: JSON.parse(extracted?.certifications_json || '[]'),
    achievements: JSON.parse(extracted?.achievements_json || '[]'),
    languages: JSON.parse(extracted?.languages_json || '[]'),
    internships: JSON.parse(extracted?.internships_json || '[]'),
    aiExtractedSkills: [],
  };

  const report = buildAtsReport(
    parsed,
    skills.map((s) => ({
      skillName: s.skill_name,
      normalizedName: s.normalized_name,
      category: s.category,
      proficiencyHint: s.proficiency_hint,
      sourceSection: s.source_section,
    })),
    jdText
  );

  return {
    resume: {
      id: resume.id,
      title: resume.title,
      fileName: resume.file_name,
      version: resume.version,
      isScanned: resume.is_scanned === 1,
      createdAt: resume.created_at,
    },
    report,
  };
}

router.get('/ats/report/:resumeId', requireAuth, (req: Request, res: Response) => {
  const payload = computeAtsPayloadForResume(req.user!.id, Number(req.params.resumeId));
  if (!payload) {
    res.status(404).json({ error: 'Resume not found.' });
    return;
  }
  res.json(payload);
});

router.post('/ats/report', requireAuth, (req: Request, res: Response) => {
  const schema = z.object({
    resumeId: z.number().int().positive(),
    jobDescription: z.string().trim().max(20000).optional().default(''),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid ATS report request.' });
    return;
  }
  const payload = computeAtsPayloadForResume(req.user!.id, parsed.data.resumeId, parsed.data.jobDescription);
  if (!payload) {
    res.status(404).json({ error: 'Resume not found.' });
    return;
  }
  res.json(payload);
});

router.get('/analysis/:resumeId/suggestions', requireAuth, (req: Request, res: Response) => {
  const db = getDb();
  const resumeId = Number(req.params.resumeId);
  const owns = db.prepare('SELECT id FROM resumes WHERE id = ? AND user_id = ?').get(resumeId, req.user!.id);
  if (!owns) {
    res.status(404).json({ error: 'Resume not found.' });
    return;
  }
  const suggestions = db.prepare('SELECT * FROM resume_suggestions WHERE resume_id = ?').all(resumeId);
  res.json({ suggestions });
});

router.patch('/analysis/suggestions/:suggestionId', requireAuth, (req: Request, res: Response) => {
  const schema = z.object({ status: z.enum(['open', 'applied', 'dismissed']) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid status.' });
    return;
  }
  const db = getDb();
  const row = db
    .prepare(
      `SELECT rs.id FROM resume_suggestions rs
       JOIN resumes r ON r.id = rs.resume_id
       WHERE rs.id = ? AND r.user_id = ?`
    )
    .get(Number(req.params.suggestionId), req.user!.id);
  if (!row) {
    res.status(404).json({ error: 'Suggestion not found.' });
    return;
  }
  db.prepare('UPDATE resume_suggestions SET status = ? WHERE id = ?').run(parsed.data.status, Number(req.params.suggestionId));
  res.json({ success: true });
});

router.post('/resumes/:id/improve', requireAuth, async (req: Request, res: Response) => {
  try {
    const db = getDb();
    const resumeId = Number(req.params.id);
    const resume = db.prepare('SELECT id FROM resumes WHERE id = ? AND user_id = ?').get(resumeId, req.user!.id);
    if (!resume) {
      res.status(404).json({ error: 'Resume not found.' });
      return;
    }

    const extracted = db.prepare('SELECT * FROM extracted_resume_data WHERE resume_id = ?').get(resumeId) as
      | Record<string, string>
      | undefined;

    const summary = typeof req.body?.summary === 'string' ? req.body.summary : extracted?.summary ?? '';
    const expList: { highlights?: string[]; title?: string }[] = JSON.parse(extracted?.experience_json ?? '[]');
    const projList: { name?: string; description?: string }[] = JSON.parse(extracted?.projects_json ?? '[]');
    const achList: string[] = JSON.parse(extracted?.achievements_json ?? '[]');

    const experienceHighlights = Array.isArray(req.body?.experienceHighlights)
      ? req.body.experienceHighlights
      : expList.flatMap((e) => (e.highlights?.length ? e.highlights : e.title ? [e.title] : []));
    const projectDescriptions = Array.isArray(req.body?.projectDescriptions)
      ? req.body.projectDescriptions
      : projList.map((p) => `${p.name ? p.name + ': ' : ''}${p.description ?? ''}`.trim()).filter(Boolean);
    const achievementDescriptions = Array.isArray(req.body?.achievementDescriptions)
      ? req.body.achievementDescriptions
      : achList.filter(Boolean);

    const targetRole = typeof req.body?.targetRole === 'string' ? req.body.targetRole : '';
    const jobDescription = typeof req.body?.jobDescription === 'string' ? req.body.jobDescription : '';

    if (req.user!.aiConsent && isGeminiConfigured()) {
      const aiResult = await generateResumeImprovementsWithGemini({
        summary,
        experienceHighlights,
        projectDescriptions,
        achievementDescriptions,
        targetRole,
        jobDescription,
      });
      if (aiResult) {
        res.json({ aiPowered: true, ...aiResult });
        return;
      }
    }

    // Deterministic active-verb & clarity refinement fallback when AI consent is off or key is unavailable
    const strengthenLine = (line: string) => {
      let cleaned = line.trim().replace(/^responsible for\s+/i, 'Owned and delivered ');
      cleaned = cleaned.replace(/^worked on\s+/i, 'Built and maintained ');
      cleaned = cleaned.replace(/^helped with\s+/i, 'Collaborated on ');
      cleaned = cleaned.replace(/^assisted in\s+/i, 'Contributed directly to ');
      return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
    };

    const jdSkills = jobDescription ? normalizeAndExtractSkills(jobDescription).map((s) => s.skillName) : [];

    res.json({
      aiPowered: false,
      improvedSummary: summary
        ? strengthenLine(summary)
        : `Results-oriented ${targetRole || 'Technology'} professional experienced in delivering well-tested, maintainable solutions.`,
      improvedExperience: experienceHighlights.map((orig: string) => ({
        original: orig,
        improved: strengthenLine(orig),
        rationale: 'Replaces passive lead-ins with direct ownership verbs while preserving original factual scope.',
      })),
      improvedProjects: projectDescriptions.map((orig: string) => ({
        original: orig,
        improved: strengthenLine(orig),
        rationale: 'Highlights architectural contribution and technical clarity.',
      })),
      improvedAchievements: achievementDescriptions.map((orig: string) => ({
        original: orig,
        improved: strengthenLine(orig),
        rationale: 'Sharpens impact phrasing without introducing unsupported claims.',
      })),
      suggestedKeywords: jdSkills.slice(0, 8),
      naturalKeywordTips:
        jdSkills.length > 0
          ? jdSkills.slice(0, 4).map((kw) => `Reference "${kw}" inside the specific project or role bullet where you applied it.`)
          : ['Group core technologies cleanly inside a dedicated Skills line and weave verified tools into project outcomes.'],
      actionVerbs: ['Architected', 'Automated', 'Engineered', 'Optimized', 'Delivered', 'Validated'],
    });
  } catch (err) {
    recordServerError('/api/resumes/:id/improve', 'POST', err, req.user?.id);
    const msg = err instanceof Error ? err.message : 'Unable to generate resume improvements.';
    res.status(500).json({ error: msg });
  }
});

router.post('/resumes/:id/export', requireAuth, async (req: Request, res: Response) => {
  const schema = z.object({
    format: z.enum(['pdf', 'docx']),
    template: z.enum(['classic', 'modern', 'compact']).optional().default('classic'),
    fullName: z.string().trim().min(1).max(120),
    email: z.string().trim().max(160).optional().default(''),
    phone: z.string().trim().max(60).optional().default(''),
    location: z.string().trim().max(120).optional().default(''),
    targetRole: z.string().trim().max(120).optional().default(''),
    summary: z.string().trim().max(3000).optional().default(''),
    skills: z.array(z.string().trim().max(80)).max(60).optional().default([]),
    experience: z.array(z.string().trim().max(1000)).max(30).optional().default([]),
    projects: z.array(z.string().trim().max(1000)).max(20).optional().default([]),
    achievements: z.array(z.string().trim().max(500)).max(20).optional().default([]),
    education: z.array(z.string().trim().max(400)).max(10).optional().default([]),
    certifications: z.array(z.string().trim().max(400)).max(20).optional().default([]),
  });

  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid resume export payload.' });
    return;
  }

  const db = getDb();
  const resumeId = Number(req.params.id);
  if (resumeId > 0) {
    const owns = db.prepare('SELECT id FROM resumes WHERE id = ? AND user_id = ?').get(resumeId, req.user!.id);
    if (!owns) {
      res.status(404).json({ error: 'Resume not found.' });
      return;
    }
  }

  try {
    const safeSlug = parsed.data.fullName.toLowerCase().replace(/[^a-z0-9]+/g, '_') || 'resume';
    if (parsed.data.format === 'pdf') {
      const pdfBuf = await generatePdfBuffer(parsed.data);
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${safeSlug}_${parsed.data.template}.pdf"`);
      res.send(pdfBuf);
      return;
    }

    const docxBuf = await generateDocxBuffer(parsed.data);
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    );
    res.setHeader('Content-Disposition', `attachment; filename="${safeSlug}_${parsed.data.template}.docx"`);
    res.send(docxBuf);
  } catch (err) {
    recordServerError('/api/resumes/:id/export', 'POST', err, req.user?.id);
    res.status(500).json({ error: 'Failed to generate export file.' });
  }
});

export default router;
