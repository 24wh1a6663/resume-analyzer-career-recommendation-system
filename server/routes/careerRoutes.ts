import path from 'path';
import { Router, type Request, type Response } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { getDb } from '../db/database.ts';
import { recordServerError, requireAuth } from '../middleware/auth.ts';
import { createNotification, logAudit } from '../services/authService.ts';
import { generateCareerExplanationWithGemini, isGeminiConfigured } from '../services/geminiService.ts';
import {
  compareResumeWithJobDescription,
  computeCareerRecommendations,
  getCuratedResourcesForSkill,
} from '../services/nlpEngine.ts';
import { extractTextFromFile, validateUploadedFileSignature } from '../services/resumeParser.ts';

const router = Router();

const jdUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (ext !== '.pdf' && ext !== '.docx' && ext !== '.txt') {
      cb(new Error('Only .pdf, .docx, or .txt job description files are supported.'));
      return;
    }
    cb(null, true);
  },
});

router.get('/career/roles', requireAuth, (_req: Request, res: Response) => {
  const db = getDb();
  const roles = db.prepare('SELECT * FROM career_roles ORDER BY title ASC').all() as Record<string, unknown>[];
  const enriched = roles.map((r) => {
    const skills = db
      .prepare('SELECT skill_name, importance, weight, target_level FROM role_required_skills WHERE role_id = ?')
      .all(Number(r.id));
    const certifications = db.prepare('SELECT * FROM certifications WHERE role_id = ?').all(Number(r.id));
    return {
      id: r.id,
      slug: r.slug,
      title: r.title,
      category: r.category,
      description: r.description,
      avgSalaryRange: r.avg_salary_range,
      experienceExpectations: r.experience_expectations,
      qualifications: JSON.parse(String(r.qualifications_json || '[]')),
      growthOutlook: r.growth_outlook,
      sampleProjects: JSON.parse(String(r.sample_projects_json || '[]')),
      skills,
      certifications,
    };
  });
  res.json({ roles: enriched });
});

router.get('/career/roles/:id', requireAuth, (req: Request, res: Response) => {
  const db = getDb();
  const roleId = Number(req.params.id);
  const role = db.prepare('SELECT * FROM career_roles WHERE id = ?').get(roleId) as Record<string, unknown> | undefined;
  if (!role) {
    res.status(404).json({ error: 'Career role not found.' });
    return;
  }
  const skills = db
    .prepare('SELECT skill_name, importance, weight, target_level FROM role_required_skills WHERE role_id = ?')
    .all(roleId);
  const certifications = db.prepare('SELECT * FROM certifications WHERE role_id = ?').all(roleId);

  res.json({
    role: {
      id: role.id,
      slug: role.slug,
      title: role.title,
      category: role.category,
      description: role.description,
      avgSalaryRange: role.avg_salary_range,
      experienceExpectations: role.experience_expectations,
      qualifications: JSON.parse(String(role.qualifications_json || '[]')),
      growthOutlook: role.growth_outlook,
      sampleProjects: JSON.parse(String(role.sample_projects_json || '[]')),
      skills,
      certifications,
    },
  });
});

router.get('/career/recommendations', requireAuth, async (req: Request, res: Response) => {
  try {
    const db = getDb();
    const requestedResumeId = req.query.resumeId ? Number(req.query.resumeId) : null;
    const resume = requestedResumeId
      ? (db.prepare('SELECT id, title, raw_text FROM resumes WHERE id = ? AND user_id = ?').get(
          requestedResumeId,
          req.user!.id
        ) as { id: number; title: string; raw_text: string } | undefined)
      : (db.prepare('SELECT id, title, raw_text FROM resumes WHERE user_id = ? ORDER BY id DESC LIMIT 1').get(
          req.user!.id
        ) as { id: number; title: string; raw_text: string } | undefined);

    if (!resume) {
      res.json({ resumeId: null, recommendations: [] });
      return;
    }

    const skills = db
      .prepare('SELECT skill_name FROM resume_skills WHERE resume_id = ?')
      .all(resume.id) as { skill_name: string }[];
    const profile = db
      .prepare('SELECT target_roles_json, interests_json FROM user_profiles WHERE user_id = ?')
      .get(req.user!.id) as { target_roles_json: string; interests_json: string } | undefined;

    const extracted = db
      .prepare('SELECT summary, education_json, experience_json, projects_json FROM extracted_resume_data WHERE resume_id = ?')
      .get(resume.id) as { summary: string; education_json: string; experience_json: string; projects_json: string } | undefined;

    const educationList: { institution?: string; degree?: string; field?: string }[] = extracted
      ? JSON.parse(extracted.education_json || '[]')
      : [];
    const expList: unknown[] = extracted ? JSON.parse(extracted.experience_json || '[]') : [];
    const projList: unknown[] = extracted ? JSON.parse(extracted.projects_json || '[]') : [];

    const computed = computeCareerRecommendations(
      resume.raw_text,
      skills.map((s) => s.skill_name),
      JSON.parse(profile?.interests_json ?? '[]'),
      JSON.parse(profile?.target_roles_json ?? '[]'),
      {
        educationText: educationList.map((e) => `${e.degree ?? ''} ${e.field ?? ''} ${e.institution ?? ''}`).join(' '),
        experienceCount: expList.length,
        projectCount: projList.length,
      }
    );

    if (req.user!.aiConsent && isGeminiConfigured() && computed.length > 0) {
      try {
        const aiText = await generateCareerExplanationWithGemini({
          roleTitle: computed[0].title,
          matchPercentage: computed[0].matchPercentage,
          matchingSkills: computed[0].matchingSkills,
          missingSkills: computed[0].missingSkills,
          candidateSummary: extracted?.summary || resume.raw_text.slice(0, 400),
        });
        if (aiText) {
          computed[0].explanation = aiText;
        }
      } catch {
        // Keep deterministic explanation cleanly
      }
    }

    const withCerts = computed.map((rec) => {
      const certifications = db.prepare('SELECT * FROM certifications WHERE role_id = ?').all(rec.roleId);
      return { ...rec, certifications };
    });

    res.json({ resumeId: resume.id, resumeTitle: resume.title, recommendations: withCerts });
  } catch (err) {
    recordServerError('/api/career/recommendations', 'GET', err, req.user?.id);
    res.status(500).json({ error: 'Failed to compute career recommendations.' });
  }
});

router.post('/career/preferences', requireAuth, (req: Request, res: Response) => {
  const schema = z.object({
    targetRoles: z.array(z.string().trim().max(80)).max(8),
    interests: z.array(z.string().trim().max(60)).max(15),
    experienceLevel: z.enum(['entry', 'mid', 'senior', 'lead']).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid preferences payload.' });
    return;
  }

  const db = getDb();
  const exists = db.prepare('SELECT id FROM user_profiles WHERE user_id = ?').get(req.user!.id);
  if (!exists) {
    db.prepare('INSERT INTO user_profiles (user_id) VALUES (?)').run(req.user!.id);
  }

  db.prepare(
    `UPDATE user_profiles
     SET target_roles_json = ?, interests_json = ?, experience_level = COALESCE(?, experience_level), updated_at = datetime('now')
     WHERE user_id = ?`
  ).run(
    JSON.stringify(parsed.data.targetRoles),
    JSON.stringify(parsed.data.interests),
    parsed.data.experienceLevel ?? null,
    req.user!.id
  );

  res.json({ success: true });
});

// Extract Job Description text from uploaded PDF/DOCX/TXT file
router.post('/jobs/extract-jd', requireAuth, jdUpload.single('file'), async (req: Request, res: Response) => {
  try {
    if (!req.file) {
      res.status(400).json({ error: 'Please upload a .pdf, .docx, or .txt job description file.' });
      return;
    }
    const ext = path.extname(req.file.originalname).toLowerCase();
    if (!validateUploadedFileSignature(req.file.buffer, ext)) {
      res.status(400).json({ error: 'File contents do not match a valid PDF, DOCX, or plain-text document.' });
      return;
    }
    const { rawText } = await extractTextFromFile(req.file.buffer, ext, req.user!.aiConsent);
    res.json({ fileName: req.file.originalname, text: rawText });
  } catch (err) {
    recordServerError('/api/jobs/extract-jd', 'POST', err, req.user?.id);
    res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to extract job description.' });
  }
});

// Job Description Matching
router.post('/jobs/match', requireAuth, (req: Request, res: Response) => {
  const schema = z.object({
    resumeId: z.number().int().positive(),
    jobTitle: z.string().trim().min(2).max(140),
    company: z.string().trim().max(120).optional().default(''),
    jobDescription: z.string().trim().min(30).max(20000),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please provide a resume, job title, and job description (min 30 characters).' });
    return;
  }

  const db = getDb();
  const resume = db
    .prepare('SELECT id, raw_text FROM resumes WHERE id = ? AND user_id = ?')
    .get(parsed.data.resumeId, req.user!.id) as { id: number; raw_text: string } | undefined;

  if (!resume) {
    res.status(404).json({ error: 'Resume not found.' });
    return;
  }

  const resumeSkills = (
    db.prepare('SELECT skill_name FROM resume_skills WHERE resume_id = ?').all(resume.id) as { skill_name: string }[]
  ).map((s) => s.skill_name);

  const matchResult = compareResumeWithJobDescription(resume.raw_text, resumeSkills, parsed.data.jobDescription);

  const jdInsert = db
    .prepare(
      'INSERT INTO job_descriptions (user_id, title, company, raw_text, required_skills_json, preferred_skills_json) VALUES (?, ?, ?, ?, ?, ?)'
    )
    .run(
      req.user!.id,
      parsed.data.jobTitle,
      parsed.data.company,
      parsed.data.jobDescription,
      JSON.stringify(matchResult.requiredSkills),
      JSON.stringify(matchResult.preferredSkills)
    );
  const jdId = Number(jdInsert.lastInsertRowid);

  const matchInsert = db
    .prepare(
      `INSERT INTO job_matches (
         user_id, resume_id, job_description_id, compatibility_score,
         matched_skills_json, missing_required_json, missing_preferred_json,
         important_keywords_json, experience_alignment, recommendations_json, explanation
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      req.user!.id,
      resume.id,
      jdId,
      matchResult.compatibilityScore,
      JSON.stringify(matchResult.matchedSkills),
      JSON.stringify(matchResult.missingRequired),
      JSON.stringify(matchResult.missingPreferred),
      JSON.stringify(matchResult.importantKeywords),
      matchResult.experienceAlignment,
      JSON.stringify(matchResult.recommendations),
      matchResult.explanation
    );

  logAudit(req.user!.id, 'job.match_created', 'job_match', Number(matchInsert.lastInsertRowid), {}, req.ip || '');

  res.status(201).json({
    id: Number(matchInsert.lastInsertRowid),
    jobTitle: parsed.data.jobTitle,
    company: parsed.data.company,
    ...matchResult,
  });
});

router.get('/jobs/matches', requireAuth, (req: Request, res: Response) => {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT jm.*, jd.title as job_title, jd.company, jd.raw_text as jd_raw_text, jd.required_skills_json, jd.preferred_skills_json, r.title as resume_title, r.raw_text as resume_raw_text
       FROM job_matches jm
       JOIN job_descriptions jd ON jd.id = jm.job_description_id
       JOIN resumes r ON r.id = jm.resume_id
       WHERE jm.user_id = ?
       ORDER BY jm.id DESC`
    )
    .all(req.user!.id) as Record<string, unknown>[];

  res.json({
    matches: rows.map((m) => {
      const resumeSkills = (
        db.prepare('SELECT skill_name FROM resume_skills WHERE resume_id = ?').all(Number(m.resume_id)) as { skill_name: string }[]
      ).map((s) => s.skill_name);
      const dynamic = compareResumeWithJobDescription(
        String(m.resume_raw_text || ''),
        resumeSkills,
        String(m.jd_raw_text || '')
      );
      return {
        id: m.id,
        resumeId: m.resume_id,
        resumeTitle: m.resume_title,
        jobTitle: m.job_title,
        company: m.company,
        compatibilityScore: m.compatibility_score,
        experienceRelevanceScore: dynamic.experienceRelevanceScore,
        requiredSkills: JSON.parse(String(m.required_skills_json || '[]')),
        preferredSkills: JSON.parse(String(m.preferred_skills_json || '[]')),
        matchedSkills: JSON.parse(String(m.matched_skills_json || '[]')),
        missingRequired: JSON.parse(String(m.missing_required_json || '[]')),
        missingPreferred: JSON.parse(String(m.missing_preferred_json || '[]')),
        importantKeywords: JSON.parse(String(m.important_keywords_json || '[]')),
        missingKeywords: dynamic.missingKeywords,
        missingQualifications: dynamic.missingQualifications,
        formattingIssues: dynamic.formattingIssues,
        experienceAlignment: m.experience_alignment,
        recommendations: JSON.parse(String(m.recommendations_json || '[]')),
        explanation: m.explanation,
        createdAt: m.created_at,
      };
    }),
  });
});

// Smart Resume-Matched Job Discovery Dataset
router.get('/jobs/discover', requireAuth, (req: Request, res: Response) => {
  const db = getDb();
  const q = String(req.query.q || '').trim().toLowerCase();
  const category = String(req.query.category || '').trim();
  const experience = String(req.query.experience || '').trim();
  const workMode = String(req.query.workMode || '').trim();
  const employmentType = String(req.query.employmentType || '').trim();
  const skillFilter = String(req.query.skill || '').trim().toLowerCase();
  const location = String(req.query.location || '').trim().toLowerCase();

  const latestResume = db
    .prepare('SELECT id FROM resumes WHERE user_id = ? ORDER BY id DESC LIMIT 1')
    .get(req.user!.id) as { id: number } | undefined;

  const userSkillsSet = latestResume
    ? new Set(
        (
          db.prepare('SELECT normalized_name FROM resume_skills WHERE resume_id = ?').all(latestResume.id) as {
            normalized_name: string;
          }[]
        ).map((s) => s.normalized_name)
      )
    : new Set<string>();

  const listings = db.prepare('SELECT * FROM job_listings ORDER BY id ASC').all() as Record<string, unknown>[];
  const savedRows = db.prepare('SELECT job_listing_id FROM saved_jobs WHERE user_id = ?').all(req.user!.id) as {
    job_listing_id: number;
  }[];
  const savedSet = new Set(savedRows.map((s) => s.job_listing_id));

  const trackerRows = db
    .prepare('SELECT id, job_listing_id, status FROM tracked_jobs WHERE user_id = ? AND job_listing_id IS NOT NULL')
    .all(req.user!.id) as { id: number; job_listing_id: number; status: string }[];
  const trackerMap = new Map(trackerRows.map((t) => [t.job_listing_id, t]));

  const filtered = listings
    .map((j) => {
      const reqSkills = JSON.parse(String(j.required_skills_json || '[]')) as string[];
      const matchedSkills = reqSkills.filter((sk) => userSkillsSet.has(sk.toLowerCase()));
      const missingSkills = reqSkills.filter((sk) => !userSkillsSet.has(sk.toLowerCase()));
      const matchPercentage =
        userSkillsSet.size > 0 && reqSkills.length > 0
          ? Math.round((matchedSkills.length / reqSkills.length) * 100)
          : null;

      return {
        id: Number(j.id),
        title: String(j.title),
        company: String(j.company),
        category: String(j.category),
        location: String(j.location),
        workMode: String(j.work_mode),
        employmentType: String(j.employment_type || 'full-time'),
        experienceLevel: String(j.experience_level),
        salaryRange: String(j.salary_range),
        requiredSkills: reqSkills,
        matchedSkills,
        missingSkills,
        matchPercentage,
        description: String(j.description),
        isSampleData: j.is_sample_data === 1,
        isSaved: savedSet.has(Number(j.id)),
        trackerStatus: trackerMap.get(Number(j.id))?.status ?? null,
        trackerId: trackerMap.get(Number(j.id))?.id ?? null,
      };
    })
    .filter((j) => {
      if (category && category !== 'all' && j.category !== category) return false;
      if (experience && experience !== 'all' && j.experienceLevel !== experience) return false;
      if (workMode && workMode !== 'all' && j.workMode !== workMode) return false;
      if (employmentType && employmentType !== 'all' && j.employmentType !== employmentType) return false;
      if (location && !j.location.toLowerCase().includes(location)) return false;
      if (skillFilter && !j.requiredSkills.some((sk) => sk.toLowerCase().includes(skillFilter))) return false;
      if (q) {
        const hay = `${j.title} ${j.company} ${j.requiredSkills.join(' ')} ${j.description}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => (b.matchPercentage ?? -1) - (a.matchPercentage ?? -1));

  res.json({
    datasetNotice: 'Curated Sample Role Dataset aligned against your latest analyzed resume skills.',
    hasResumeBaseline: Boolean(latestResume),
    jobs: filtered,
  });
});

router.post('/jobs/save/:listingId', requireAuth, (req: Request, res: Response) => {
  const db = getDb();
  const listingId = Number(req.params.listingId);
  const listing = db.prepare('SELECT * FROM job_listings WHERE id = ?').get(listingId) as Record<string, unknown> | undefined;
  if (!listing) {
    res.status(404).json({ error: 'Job listing not found.' });
    return;
  }
  db.prepare('INSERT OR IGNORE INTO saved_jobs (user_id, job_listing_id) VALUES (?, ?)').run(req.user!.id, listingId);

  const existingTracked = db
    .prepare('SELECT id FROM tracked_jobs WHERE user_id = ? AND job_listing_id = ?')
    .get(req.user!.id, listingId);
  if (!existingTracked) {
    db.prepare(
      `INSERT INTO tracked_jobs (user_id, job_listing_id, title, company, location, work_mode, employment_type, salary_range, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'saved')`
    ).run(
      req.user!.id,
      listingId,
      String(listing.title),
      String(listing.company),
      String(listing.location),
      String(listing.work_mode),
      String(listing.employment_type || 'full-time'),
      String(listing.salary_range)
    );
  }
  res.json({ success: true });
});

router.delete('/jobs/save/:listingId', requireAuth, (req: Request, res: Response) => {
  const db = getDb();
  const listingId = Number(req.params.listingId);
  db.prepare('DELETE FROM saved_jobs WHERE user_id = ? AND job_listing_id = ?').run(req.user!.id, listingId);
  db.prepare('DELETE FROM tracked_jobs WHERE user_id = ? AND job_listing_id = ?').run(req.user!.id, listingId);
  res.json({ success: true });
});

// Persistent Job Application Tracker
router.get('/jobs/tracker', requireAuth, (req: Request, res: Response) => {
  const db = getDb();
  const rows = db
    .prepare('SELECT * FROM tracked_jobs WHERE user_id = ? ORDER BY updated_at DESC, id DESC')
    .all(req.user!.id) as Record<string, unknown>[];

  res.json({
    trackedJobs: rows.map((r) => ({
      id: Number(r.id),
      jobListingId: r.job_listing_id ? Number(r.job_listing_id) : null,
      title: String(r.title),
      company: String(r.company),
      location: String(r.location || ''),
      workMode: String(r.work_mode || 'remote'),
      employmentType: String(r.employment_type || 'full-time'),
      salaryRange: String(r.salary_range || ''),
      jobUrl: String(r.job_url || ''),
      status: String(r.status || 'saved'),
      notes: String(r.notes || ''),
      appliedDate: String(r.applied_date || ''),
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
    })),
  });
});

router.post('/jobs/tracker', requireAuth, (req: Request, res: Response) => {
  const schema = z.object({
    jobListingId: z.number().int().positive().optional(),
    title: z.string().trim().min(2).max(160),
    company: z.string().trim().min(1).max(140),
    location: z.string().trim().max(120).optional().default(''),
    workMode: z.enum(['remote', 'hybrid', 'onsite']).optional().default('remote'),
    employmentType: z.enum(['full-time', 'part-time', 'contract', 'internship']).optional().default('full-time'),
    salaryRange: z.string().trim().max(80).optional().default(''),
    jobUrl: z.string().trim().max(400).optional().default(''),
    status: z.enum(['saved', 'applied', 'interviewing', 'offer', 'rejected']).optional().default('saved'),
    notes: z.string().trim().max(2000).optional().default(''),
    appliedDate: z.string().trim().max(32).optional().default(''),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please provide a valid job title and company.' });
    return;
  }

  const db = getDb();
  const data = parsed.data;
  const result = db
    .prepare(
      `INSERT INTO tracked_jobs (
         user_id, job_listing_id, title, company, location, work_mode, employment_type,
         salary_range, job_url, status, notes, applied_date
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      req.user!.id,
      data.jobListingId ?? null,
      data.title,
      data.company,
      data.location,
      data.workMode,
      data.employmentType,
      data.salaryRange,
      data.jobUrl,
      data.status,
      data.notes,
      data.appliedDate
    );

  if (data.jobListingId) {
    db.prepare('INSERT OR IGNORE INTO saved_jobs (user_id, job_listing_id, status) VALUES (?, ?, ?)').run(
      req.user!.id,
      data.jobListingId,
      data.status
    );
  }

  logAudit(req.user!.id, 'job.tracker_added', 'tracked_job', Number(result.lastInsertRowid), { status: data.status }, req.ip || '');
  res.status(201).json({ id: Number(result.lastInsertRowid) });
});

router.patch('/jobs/tracker/:id', requireAuth, (req: Request, res: Response) => {
  const schema = z.object({
    status: z.enum(['saved', 'applied', 'interviewing', 'offer', 'rejected']).optional(),
    notes: z.string().trim().max(2000).optional(),
    appliedDate: z.string().trim().max(32).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid tracker update payload.' });
    return;
  }

  const db = getDb();
  const trackerId = Number(req.params.id);
  const existing = db
    .prepare('SELECT id, job_listing_id FROM tracked_jobs WHERE id = ? AND user_id = ?')
    .get(trackerId, req.user!.id) as { id: number; job_listing_id: number | null } | undefined;

  if (!existing) {
    res.status(404).json({ error: 'Tracked job entry not found.' });
    return;
  }

  db.prepare(
    `UPDATE tracked_jobs
     SET status = COALESCE(?, status),
         notes = COALESCE(?, notes),
         applied_date = COALESCE(?, applied_date),
         updated_at = datetime('now')
     WHERE id = ? AND user_id = ?`
  ).run(parsed.data.status ?? null, parsed.data.notes ?? null, parsed.data.appliedDate ?? null, trackerId, req.user!.id);

  if (existing.job_listing_id && parsed.data.status) {
    db.prepare("UPDATE saved_jobs SET status = ?, updated_at = datetime('now') WHERE user_id = ? AND job_listing_id = ?").run(
      parsed.data.status,
      req.user!.id,
      existing.job_listing_id
    );
  }

  res.json({ success: true });
});

router.delete('/jobs/tracker/:id', requireAuth, (req: Request, res: Response) => {
  const db = getDb();
  const trackerId = Number(req.params.id);
  const existing = db
    .prepare('SELECT id, job_listing_id FROM tracked_jobs WHERE id = ? AND user_id = ?')
    .get(trackerId, req.user!.id) as { id: number; job_listing_id: number | null } | undefined;

  if (!existing) {
    res.status(404).json({ error: 'Tracked job entry not found.' });
    return;
  }

  db.prepare('DELETE FROM tracked_jobs WHERE id = ? AND user_id = ?').run(trackerId, req.user!.id);
  if (existing.job_listing_id) {
    db.prepare('DELETE FROM saved_jobs WHERE user_id = ? AND job_listing_id = ?').run(req.user!.id, existing.job_listing_id);
  }
  res.json({ success: true });
});

router.get('/jobs/:id', requireAuth, (req: Request, res: Response) => {
  const db = getDb();
  const match = db
    .prepare(
      `SELECT jm.*, jd.title as job_title, jd.company, jd.raw_text
       FROM job_matches jm
       JOIN job_descriptions jd ON jd.id = jm.job_description_id
       WHERE jm.id = ? AND jm.user_id = ?`
    )
    .get(Number(req.params.id), req.user!.id);

  if (!match) {
    res.status(404).json({ error: 'Job match record not found.' });
    return;
  }
  res.json({ match });
});

// Skill Progress Persistence & Gap Analysis
router.get('/skills/progress', requireAuth, (req: Request, res: Response) => {
  const db = getDb();
  const rows = db
    .prepare('SELECT normalized_skill, completed, updated_at FROM user_skill_completions WHERE user_id = ?')
    .all(req.user!.id) as { normalized_skill: string; completed: number; updated_at: string }[];
  res.json({
    completedSkills: rows.filter((r) => r.completed === 1).map((r) => r.normalized_skill),
  });
});

router.patch('/skills/progress', requireAuth, (req: Request, res: Response) => {
  const schema = z.object({
    skillName: z.string().trim().min(1).max(80),
    completed: z.boolean(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid skill completion payload.' });
    return;
  }

  const db = getDb();
  const normalized = parsed.data.skillName.toLowerCase();
  db.prepare(
    `INSERT INTO user_skill_completions (user_id, normalized_skill, completed, updated_at)
     VALUES (?, ?, ?, datetime('now'))
     ON CONFLICT(user_id, normalized_skill)
     DO UPDATE SET completed = excluded.completed, updated_at = datetime('now')`
  ).run(req.user!.id, normalized, parsed.data.completed ? 1 : 0);

  res.json({ success: true, skillName: parsed.data.skillName, normalizedSkill: normalized, completed: parsed.data.completed });
});

router.get('/skills/gap-analysis/:roleId', requireAuth, (req: Request, res: Response) => {
  const db = getDb();
  const roleId = Number(req.params.roleId);
  const role = db.prepare('SELECT * FROM career_roles WHERE id = ?').get(roleId) as
    | { id: number; title: string; category: string; sample_projects_json: string }
    | undefined;
  if (!role) {
    res.status(404).json({ error: 'Career role not found.' });
    return;
  }

  const resumeIdQuery = req.query.resumeId ? Number(req.query.resumeId) : null;
  const resume = resumeIdQuery
    ? (db.prepare('SELECT id, title, raw_text FROM resumes WHERE id = ? AND user_id = ?').get(resumeIdQuery, req.user!.id) as
        | { id: number; title: string; raw_text: string }
        | undefined)
    : (db.prepare('SELECT id, title, raw_text FROM resumes WHERE user_id = ? ORDER BY id DESC LIMIT 1').get(req.user!.id) as
        | { id: number; title: string; raw_text: string }
        | undefined);

  const resumeSkills = resume
    ? (db.prepare('SELECT skill_name, normalized_name, category FROM resume_skills WHERE resume_id = ?').all(resume.id) as {
        skill_name: string;
        normalized_name: string;
        category: string;
      }[])
    : [];

  const completedRows = db
    .prepare('SELECT normalized_skill FROM user_skill_completions WHERE user_id = ? AND completed = 1')
    .all(req.user!.id) as { normalized_skill: string }[];
  const completedSet = new Set(completedRows.map((c) => c.normalized_skill));

  const roleSkills = db
    .prepare('SELECT skill_name, normalized_name, importance, weight, target_level FROM role_required_skills WHERE role_id = ?')
    .all(roleId) as {
    skill_name: string;
    normalized_name: string;
    importance: 'required' | 'preferred';
    weight: number;
    target_level: string;
  }[];

  const resumeSkillMap = new Map(resumeSkills.map((s) => [s.normalized_name, s]));
  const rawLower = (resume?.raw_text ?? '').toLowerCase();

  const availableSkills: { name: string; importance: string; weight: number; evidenceNote: string; completed: boolean }[] = [];
  const partialSkills: { name: string; importance: string; weight: number; reason: string; completed: boolean }[] = [];
  const missingSkills: {
    name: string;
    importance: string;
    weight: number;
    priorityLevel: 'High' | 'Medium' | 'Low';
    targetLevel: string;
    estimatedHours: number;
    completed: boolean;
    resources: { label: string; url: string }[];
  }[] = [];

  for (const rs of roleSkills) {
    const isCompleted = completedSet.has(rs.normalized_name);
    if (resumeSkillMap.has(rs.normalized_name)) {
      const occurrences = rawLower.split(rs.normalized_name).length - 1;
      const evidenceNote =
        occurrences >= 3
          ? 'Referenced across multiple resume contexts (proficiency cannot be guaranteed from keyword frequency alone).'
          : 'Present in resume text (validate hands-on depth against target expectations).';
      availableSkills.push({
        name: rs.skill_name,
        importance: rs.importance,
        weight: rs.weight,
        evidenceNote,
        completed: isCompleted,
      });
    } else if (
      (rs.normalized_name === 'typescript' && resumeSkillMap.has('javascript')) ||
      (rs.normalized_name === 'postgresql' && resumeSkillMap.has('sql')) ||
      (rs.normalized_name === 'next.js' && resumeSkillMap.has('react')) ||
      (rs.normalized_name === 'fastapi' && resumeSkillMap.has('python')) ||
      (rs.normalized_name === 'express.js' && resumeSkillMap.has('node.js')) ||
      (rs.normalized_name === 'spring boot' && resumeSkillMap.has('java'))
    ) {
      partialSkills.push({
        name: rs.skill_name,
        importance: rs.importance,
        weight: rs.weight,
        reason: 'Adjacent foundational skill present — faster ramp-up expected.',
        completed: isCompleted,
      });
    } else {
      const priorityLevel: 'High' | 'Medium' | 'Low' =
        rs.importance === 'required' && rs.weight >= 12 ? 'High' : rs.importance === 'required' ? 'Medium' : 'Low';
      missingSkills.push({
        name: rs.skill_name,
        importance: rs.importance,
        weight: rs.weight,
        priorityLevel,
        targetLevel: rs.target_level,
        estimatedHours: rs.importance === 'required' ? 16 : 8,
        completed: isCompleted,
        resources: getCuratedResourcesForSkill(rs.skill_name),
      });
    }
  }

  missingSkills.sort((a, b) => b.weight - a.weight);

  const developmentPlan = missingSkills.map((m, idx) => ({
    priority: idx + 1,
    priorityLevel: m.priorityLevel,
    skill: m.name,
    importance: m.importance,
    targetLevel: m.targetLevel,
    estimatedHours: m.estimatedHours,
    completed: m.completed,
    resources: m.resources,
    recommendedAction: `Complete structured drills in ${m.name} (${m.targetLevel}) and apply it inside a portfolio project.`,
  }));

  // Build practical Week-by-Week learning targets (~10-12 hrs/week)
  const weeklyTargets: { week: number; focusSkills: string[]; targetHours: number; milestone: string }[] = [];
  let currentWeek = 1;
  let currentHours = 0;
  let currentSkills: string[] = [];

  for (const item of missingSkills) {
    if (currentHours + item.estimatedHours > 18 && currentSkills.length > 0) {
      weeklyTargets.push({
        week: currentWeek,
        focusSkills: currentSkills,
        targetHours: currentHours,
        milestone: `Build and test a focused mini-project applying ${currentSkills.join(' & ')}.`,
      });
      currentWeek += 1;
      currentHours = 0;
      currentSkills = [];
    }
    currentSkills.push(item.name);
    currentHours += item.estimatedHours;
  }
  if (currentSkills.length > 0) {
    weeklyTargets.push({
      week: currentWeek,
      focusSkills: currentSkills,
      targetHours: currentHours,
      milestone: `Integrate ${currentSkills.join(' & ')} into a capstone deliverable for your ${role.title} portfolio.`,
    });
  }

  if (resume) {
    db.prepare(
      `INSERT INTO skill_gaps (user_id, resume_id, role_id, available_skills_json, partial_skills_json, missing_skills_json, development_plan_json)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(
      req.user!.id,
      resume.id,
      roleId,
      JSON.stringify(availableSkills),
      JSON.stringify(partialSkills),
      JSON.stringify(missingSkills),
      JSON.stringify(developmentPlan)
    );
  }

  res.json({
    roleId: role.id,
    roleTitle: role.title,
    resumeId: resume?.id ?? null,
    resumeTitle: resume?.title ?? 'No resume uploaded yet',
    availableSkills,
    partialSkills,
    missingSkills,
    developmentPlan,
    weeklyTargets,
    suggestedProjects: JSON.parse(role.sample_projects_json || '[]'),
    evidenceNote: 'Skill presence is extracted from resume text; check off skills as you complete targeted practice or projects.',
  });
});

router.post('/learning/roadmaps', requireAuth, (req: Request, res: Response) => {
  const schema = z.object({ roleId: z.number().int().positive() });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Valid roleId is required.' });
    return;
  }

  const db = getDb();
  const role = db.prepare('SELECT * FROM career_roles WHERE id = ?').get(parsed.data.roleId) as
    | { id: number; title: string; sample_projects_json: string }
    | undefined;
  if (!role) {
    res.status(404).json({ error: 'Career role not found.' });
    return;
  }

  const latestResume = db
    .prepare('SELECT id FROM resumes WHERE user_id = ? ORDER BY id DESC LIMIT 1')
    .get(req.user!.id) as { id: number } | undefined;

  const existingSkills = latestResume
    ? new Set(
        (
          db.prepare('SELECT normalized_name FROM resume_skills WHERE resume_id = ?').all(latestResume.id) as {
            normalized_name: string;
          }[]
        ).map((s) => s.normalized_name)
      )
    : new Set<string>();

  const roleSkills = db
    .prepare('SELECT skill_name, normalized_name, importance, target_level FROM role_required_skills WHERE role_id = ? ORDER BY weight DESC')
    .all(role.id) as {
    skill_name: string;
    normalized_name: string;
    importance: 'required' | 'preferred';
    target_level: string;
  }[];

  const missingOrUpgrade = roleSkills.filter((s) => !existingSkills.has(s.normalized_name));
  const focusSkills = missingOrUpgrade.length > 0 ? missingOrUpgrade : roleSkills.slice(0, 6);

  const roadmapInsert = db
    .prepare('INSERT INTO learning_roadmaps (user_id, role_id, title, target_role_title, completion_percentage) VALUES (?, ?, ?, ?, 0)')
    .run(req.user!.id, role.id, `${role.title} Career Roadmap`, role.title);
  const roadmapId = Number(roadmapInsert.lastInsertRowid);

  // Organize into 3-4 structured phases
  const chunkSize = Math.max(2, Math.ceil(focusSkills.length / 3));
  const phases = [
    { name: 'Phase 1: Core Foundations', difficulty: 'Beginner – Intermediate', skills: focusSkills.slice(0, chunkSize) },
    { name: 'Phase 2: Applied Architecture & Tooling', difficulty: 'Intermediate', skills: focusSkills.slice(chunkSize, chunkSize * 2) },
    { name: 'Phase 3: Production Deployment & Capstone', difficulty: 'Intermediate – Advanced', skills: focusSkills.slice(chunkSize * 2) },
  ].filter((p) => p.skills.length > 0);

  const sampleProjects: string[] = JSON.parse(role.sample_projects_json || '[]');
  const insertModule = db.prepare(
    `INSERT INTO learning_modules (
       roadmap_id, phase_number, title, description, difficulty, estimated_hours,
       topics_json, exercises_json, portfolio_project, resources_json, sort_order
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const insertProgress = db.prepare(
    'INSERT INTO user_learning_progress (user_id, module_id, topic_index, completed) VALUES (?, ?, ?, 0)'
  );

  phases.forEach((phase, idx) => {
    const topics = phase.skills.map((s) => `${s.skill_name} (${s.importance}, target: ${s.target_level})`);
    const exercises = phase.skills.map((s) => `Build a small isolated lab demonstrating ${s.skill_name} fundamentals.`);
    const resources = phase.skills.flatMap((s) => getCuratedResourcesForSkill(s.skill_name));
    const uniqueResources = Array.from(new Map(resources.map((r) => [r.url, r])).values());

    const modRes = insertModule.run(
      roadmapId,
      idx + 1,
      phase.name,
      `Focused skill progression covering ${phase.skills.map((s) => s.skill_name).join(', ')} for ${role.title}.`,
      phase.difficulty,
      phase.skills.length * 10,
      JSON.stringify(topics),
      JSON.stringify(exercises),
      sampleProjects[idx % Math.max(1, sampleProjects.length)] || `${role.title} Applied Portfolio Module ${idx + 1}`,
      JSON.stringify(uniqueResources),
      idx + 1
    );
    const modId = Number(modRes.lastInsertRowid);
    topics.forEach((_, tIdx) => {
      insertProgress.run(req.user!.id, modId, tIdx);
    });
  });

  createNotification(
    req.user!.id,
    `Learning Roadmap Created: ${role.title}`,
    `Generated a ${phases.length}-phase personalized roadmap based on your current skill gaps.`,
    'info'
  );
  logAudit(req.user!.id, 'learning.roadmap_created', 'learning_roadmap', roadmapId, { roleId: role.id }, req.ip || '');

  res.status(201).json({ id: roadmapId, title: `${role.title} Career Roadmap` });
});

router.get('/learning/roadmaps', requireAuth, (req: Request, res: Response) => {
  const db = getDb();
  const roadmaps = db
    .prepare('SELECT * FROM learning_roadmaps WHERE user_id = ? ORDER BY id DESC')
    .all(req.user!.id) as Record<string, unknown>[];

  const result = roadmaps.map((rm) => {
    const modules = db
      .prepare('SELECT * FROM learning_modules WHERE roadmap_id = ? ORDER BY sort_order ASC')
      .all(Number(rm.id)) as Record<string, unknown>[];
    const certifications = db.prepare('SELECT * FROM certifications WHERE role_id = ?').all(Number(rm.role_id));

    const enrichedModules = modules.map((mod) => {
      const topics: string[] = JSON.parse(String(mod.topics_json || '[]'));
      const prog = db
        .prepare('SELECT topic_index, completed, completed_at FROM user_learning_progress WHERE user_id = ? AND module_id = ?')
        .all(req.user!.id, Number(mod.id)) as { topic_index: number; completed: number; completed_at: string | null }[];
      const progMap = new Map(prog.map((p) => [p.topic_index, p]));

      return {
        id: mod.id,
        phaseNumber: mod.phase_number,
        title: mod.title,
        description: mod.description,
        difficulty: mod.difficulty,
        estimatedHours: mod.estimated_hours,
        portfolioProject: mod.portfolio_project,
        exercises: JSON.parse(String(mod.exercises_json || '[]')),
        resources: JSON.parse(String(mod.resources_json || '[]')),
        topics: topics.map((label, idx) => ({
          index: idx,
          label,
          completed: progMap.get(idx)?.completed === 1,
          completedAt: progMap.get(idx)?.completed_at ?? null,
        })),
      };
    });

    return {
      id: rm.id,
      roleId: rm.role_id,
      title: rm.title,
      targetRoleTitle: rm.target_role_title,
      completionPercentage: rm.completion_percentage,
      createdAt: rm.created_at,
      modules: enrichedModules,
      certifications,
    };
  });

  res.json({ roadmaps: result });
});

router.patch('/learning/modules/:id/progress', requireAuth, (req: Request, res: Response) => {
  const schema = z.object({
    topicIndex: z.number().int().min(0),
    completed: z.boolean(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid progress update.' });
    return;
  }

  const db = getDb();
  const moduleId = Number(req.params.id);
  const modRow = db
    .prepare(
      `SELECT lm.id, lm.roadmap_id FROM learning_modules lm
       JOIN learning_roadmaps lr ON lr.id = lm.roadmap_id
       WHERE lm.id = ? AND lr.user_id = ?`
    )
    .get(moduleId, req.user!.id) as { id: number; roadmap_id: number } | undefined;

  if (!modRow) {
    res.status(404).json({ error: 'Learning module not found.' });
    return;
  }

  db.prepare(
    `INSERT INTO user_learning_progress (user_id, module_id, topic_index, completed, completed_at)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(user_id, module_id, topic_index)
     DO UPDATE SET completed = excluded.completed, completed_at = excluded.completed_at`
  ).run(
    req.user!.id,
    moduleId,
    parsed.data.topicIndex,
    parsed.data.completed ? 1 : 0,
    parsed.data.completed ? new Date().toISOString() : null
  );

  // Recalculate overall roadmap completion percentage
  const totals = db
    .prepare(
      `SELECT COUNT(*) as total, COALESCE(SUM(ulp.completed), 0) as done
       FROM user_learning_progress ulp
       JOIN learning_modules lm ON lm.id = ulp.module_id
       WHERE lm.roadmap_id = ? AND ulp.user_id = ?`
    )
    .get(modRow.roadmap_id, req.user!.id) as { total: number; done: number };

  const pct = totals.total > 0 ? Math.round((totals.done / totals.total) * 100) : 0;
  db.prepare("UPDATE learning_roadmaps SET completion_percentage = ?, updated_at = datetime('now') WHERE id = ?").run(
    pct,
    modRow.roadmap_id
  );

  res.json({ success: true, completionPercentage: pct });
});

export default router;
