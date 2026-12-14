import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { getDb } from '../db/database.ts';
import { requireAdmin, requireAuth } from '../middleware/auth.ts';
import { getPlatformSetting, logAudit, setPlatformSetting } from '../services/authService.ts';

const router = Router();

router.use('/admin', requireAuth, requireAdmin);

router.get('/admin/dashboard', (_req: Request, res: Response) => {
  const db = getDb();

  const totalUsers = (db.prepare('SELECT COUNT(*) as c FROM users').get() as { c: number }).c;
  const activeUsers = (db.prepare('SELECT COUNT(*) as c FROM users WHERE is_active = 1').get() as { c: number }).c;
  const totalResumes = (db.prepare('SELECT COUNT(*) as c FROM resumes').get() as { c: number }).c;
  const totalRoadmaps = (db.prepare('SELECT COUNT(*) as c FROM learning_roadmaps').get() as { c: number }).c;
  const totalJobMatches = (db.prepare('SELECT COUNT(*) as c FROM job_matches').get() as { c: number }).c;
  const avgScores = db
    .prepare('SELECT COALESCE(AVG(quality_score), 0) as avgQuality, COALESCE(AVG(ats_score), 0) as avgAts FROM resume_analysis')
    .get() as { avgQuality: number; avgAts: number };
  const errorCount = (db.prepare('SELECT COUNT(*) as c FROM error_logs').get() as { c: number }).c;
  const roleCount = (db.prepare('SELECT COUNT(*) as c FROM career_roles').get() as { c: number }).c;
  const taxonomyCount = (db.prepare('SELECT COUNT(*) as c FROM skill_taxonomy').get() as { c: number }).c;

  const processingJobs = db
    .prepare(
      `SELECT r.id, r.file_type, r.file_size, r.status, r.is_scanned, r.created_at, u.role as user_role
       FROM resumes r
       JOIN users u ON u.id = r.user_id
       ORDER BY r.id DESC
       LIMIT 15`
    )
    .all();

  res.json({
    privacyNotice: 'Private user resume contents are isolated and excluded from administrative views by policy.',
    metrics: {
      totalUsers,
      activeUsers,
      totalResumes,
      totalRoadmaps,
      totalJobMatches,
      avgQualityScore: Math.round(avgScores.avgQuality),
      avgAtsScore: Math.round(avgScores.avgAts),
      errorCount,
      roleCount,
      taxonomyCount,
    },
    recentProcessingJobs: processingJobs,
  });
});

router.get('/admin/users', (req: Request, res: Response) => {
  const db = getDb();
  const q = String(req.query.q || '').trim().toLowerCase();
  const rows = db
    .prepare(
      `SELECT u.id, u.email, u.full_name, u.role, u.is_active, u.ai_consent, u.auth_provider, u.created_at,
              (SELECT COUNT(*) FROM resumes r WHERE r.user_id = u.id) as resume_count,
              (SELECT COUNT(*) FROM learning_roadmaps lr WHERE lr.user_id = u.id) as roadmap_count
       FROM users u
       ORDER BY u.id DESC`
    )
    .all() as Record<string, unknown>[];

  const filtered = q
    ? rows.filter(
        (u) =>
          String(u.email).toLowerCase().includes(q) || String(u.full_name).toLowerCase().includes(q)
      )
    : rows;

  res.json({ users: filtered });
});

router.patch('/admin/users/:id/status', (req: Request, res: Response) => {
  const schema = z.object({ isActive: z.boolean() });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid status payload.' });
    return;
  }

  const targetId = Number(req.params.id);
  if (targetId === req.user!.id) {
    res.status(400).json({ error: 'Administrators cannot deactivate their own active account.' });
    return;
  }

  const db = getDb();
  db.prepare("UPDATE users SET is_active = ?, updated_at = datetime('now') WHERE id = ?").run(
    parsed.data.isActive ? 1 : 0,
    targetId
  );
  logAudit(req.user!.id, 'admin.user_status_changed', 'user', targetId, { isActive: parsed.data.isActive }, req.ip || '');
  res.json({ success: true });
});

router.get('/admin/analytics', (_req: Request, res: Response) => {
  const db = getDb();

  const topSkills = db
    .prepare(
      `SELECT skill_name as skill, category, COUNT(*) as count
       FROM resume_skills
       GROUP BY normalized_name
       ORDER BY count DESC
       LIMIT 12`
    )
    .all();

  const topRoles = db
    .prepare(
      `SELECT cr_role.title as role, AVG(cr.match_percentage) as avgMatch, COUNT(*) as recommendations
       FROM career_recommendations cr
       JOIN career_roles cr_role ON cr_role.id = cr.role_id
       GROUP BY cr.role_id
       ORDER BY recommendations DESC, avgMatch DESC
       LIMIT 10`
    )
    .all();

  const scoreDistribution = [
    {
      bucket: '0–49',
      count: (db.prepare('SELECT COUNT(*) as c FROM resume_analysis WHERE quality_score < 50').get() as { c: number }).c,
    },
    {
      bucket: '50–69',
      count: (
        db.prepare('SELECT COUNT(*) as c FROM resume_analysis WHERE quality_score >= 50 AND quality_score < 70').get() as {
          c: number;
        }
      ).c,
    },
    {
      bucket: '70–84',
      count: (
        db.prepare('SELECT COUNT(*) as c FROM resume_analysis WHERE quality_score >= 70 AND quality_score < 85').get() as {
          c: number;
        }
      ).c,
    },
    {
      bucket: '85–100',
      count: (db.prepare('SELECT COUNT(*) as c FROM resume_analysis WHERE quality_score >= 85').get() as { c: number }).c,
    },
  ];

  const taxonomy = db.prepare('SELECT * FROM skill_taxonomy ORDER BY category, canonical_name').all();
  const auditLogs = db.prepare('SELECT * FROM audit_logs ORDER BY id DESC LIMIT 30').all();
  const errorLogs = db.prepare('SELECT * FROM error_logs ORDER BY id DESC LIMIT 20').all();

  res.json({
    topSkills,
    topRoles,
    scoreDistribution,
    taxonomy,
    auditLogs,
    errorLogs,
  });
});

router.post('/admin/taxonomy', (req: Request, res: Response) => {
  const schema = z.object({
    canonicalName: z.string().trim().min(1).max(60),
    category: z.string().trim().min(2).max(60),
    aliases: z.array(z.string().trim().max(60)).max(20).optional().default([]),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid skill taxonomy input.' });
    return;
  }

  const db = getDb();
  const existing = db
    .prepare('SELECT id FROM skill_taxonomy WHERE LOWER(canonical_name) = LOWER(?)')
    .get(parsed.data.canonicalName);
  if (existing) {
    res.status(409).json({ error: 'Skill already exists in taxonomy.' });
    return;
  }

  const ins = db
    .prepare('INSERT INTO skill_taxonomy (canonical_name, category, aliases_json) VALUES (?, ?, ?)')
    .run(parsed.data.canonicalName, parsed.data.category, JSON.stringify(parsed.data.aliases));

  logAudit(req.user!.id, 'admin.taxonomy_added', 'skill_taxonomy', Number(ins.lastInsertRowid), {
    skill: parsed.data.canonicalName,
  });
  res.status(201).json({ id: Number(ins.lastInsertRowid) });
});

router.delete('/admin/taxonomy/:id', (req: Request, res: Response) => {
  const db = getDb();
  const id = Number(req.params.id);
  db.prepare('DELETE FROM skill_taxonomy WHERE id = ?').run(id);
  logAudit(req.user!.id, 'admin.taxonomy_deleted', 'skill_taxonomy', id, {}, req.ip || '');
  res.json({ success: true });
});

router.post('/admin/roles', (req: Request, res: Response) => {
  const schema = z.object({
    title: z.string().trim().min(2).max(100),
    category: z.string().trim().min(2).max(80),
    description: z.string().trim().min(10).max(1000),
    avgSalaryRange: z.string().trim().min(2).max(80),
    experienceExpectations: z.string().trim().min(4).max(300),
    growthOutlook: z.string().trim().min(4).max(300),
    requiredSkills: z.array(z.string().trim().min(1).max(60)).min(1).max(20),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid career role payload.' });
    return;
  }

  const db = getDb();
  const slug = parsed.data.title.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const existing = db.prepare('SELECT id FROM career_roles WHERE slug = ?').get(slug);
  if (existing) {
    res.status(409).json({ error: 'A career role with this slug already exists.' });
    return;
  }

  const ins = db
    .prepare(
      `INSERT INTO career_roles (slug, title, category, description, avg_salary_range, experience_expectations, qualifications_json, growth_outlook, sample_projects_json)
       VALUES (?, ?, ?, ?, ?, ?, '[]', ?, '[]')`
    )
    .run(
      slug,
      parsed.data.title,
      parsed.data.category,
      parsed.data.description,
      parsed.data.avgSalaryRange,
      parsed.data.experienceExpectations,
      parsed.data.growthOutlook
    );
  const roleId = Number(ins.lastInsertRowid);

  const insSkill = db.prepare(
    "INSERT INTO role_required_skills (role_id, skill_name, normalized_name, importance, weight, target_level) VALUES (?, ?, ?, 'required', 12, 'intermediate')"
  );
  for (const sk of parsed.data.requiredSkills) {
    insSkill.run(roleId, sk, sk.toLowerCase());
  }

  logAudit(req.user!.id, 'admin.role_added', 'career_role', roleId, { title: parsed.data.title }, req.ip || '');
  res.status(201).json({ id: roleId, slug });
});

router.get('/admin/settings', (_req: Request, res: Response) => {
  res.json({
    allowPublicRegistration: getPlatformSetting('allow_public_registration', 'true') !== 'false',
    defaultAiConsent: getPlatformSetting('default_ai_consent', 'true') !== 'false',
    maintenanceBanner: getPlatformSetting('maintenance_banner', ''),
  });
});

router.patch('/admin/settings', (req: Request, res: Response) => {
  const schema = z.object({
    allowPublicRegistration: z.boolean().optional(),
    defaultAiConsent: z.boolean().optional(),
    maintenanceBanner: z.string().trim().max(240).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid platform settings payload.' });
    return;
  }

  if (typeof parsed.data.allowPublicRegistration === 'boolean') {
    setPlatformSetting('allow_public_registration', parsed.data.allowPublicRegistration ? 'true' : 'false');
  }
  if (typeof parsed.data.defaultAiConsent === 'boolean') {
    setPlatformSetting('default_ai_consent', parsed.data.defaultAiConsent ? 'true' : 'false');
  }
  if (typeof parsed.data.maintenanceBanner === 'string') {
    setPlatformSetting('maintenance_banner', parsed.data.maintenanceBanner);
  }

  logAudit(req.user!.id, 'admin.settings_updated', 'system_settings', 'platform', parsed.data, req.ip || '');
  res.json({
    allowPublicRegistration: getPlatformSetting('allow_public_registration', 'true') !== 'false',
    defaultAiConsent: getPlatformSetting('default_ai_consent', 'true') !== 'false',
    maintenanceBanner: getPlatformSetting('maintenance_banner', ''),
  });
});

export default router;
