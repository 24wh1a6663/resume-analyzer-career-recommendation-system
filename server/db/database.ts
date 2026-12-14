import { DatabaseSync } from 'node:sqlite';
import fs from 'fs';
import path from 'path';

let dbInstance: DatabaseSync | null = null;

export function getDb(): DatabaseSync {
  if (dbInstance) return dbInstance;

  const isMemory = process.env.TEST_DB === 'memory';
  if (!isMemory) {
    const dataDir = path.resolve(process.cwd(), 'data');
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
    const dbPath = path.join(dataDir, 'career_platform.db');
    dbInstance = new DatabaseSync(dbPath);
  } else {
    dbInstance = new DatabaseSync(':memory:');
  }

  dbInstance.exec('PRAGMA journal_mode = WAL;');
  dbInstance.exec('PRAGMA foreign_keys = ON;');
  initializeSchema(dbInstance);
  return dbInstance;
}

export function resetDbForTests(): void {
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
  }
}

function initializeSchema(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      full_name TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'job_seeker' CHECK (role IN ('job_seeker', 'admin')),
      is_active INTEGER NOT NULL DEFAULT 1,
      ai_consent INTEGER NOT NULL DEFAULT 1,
      firebase_uid TEXT,
      auth_provider TEXT NOT NULL DEFAULT 'password',
      avatar_url TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS user_profiles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
      headline TEXT DEFAULT '',
      location TEXT DEFAULT '',
      experience_level TEXT DEFAULT 'mid',
      target_roles_json TEXT NOT NULL DEFAULT '[]',
      interests_json TEXT NOT NULL DEFAULT '[]',
      bio TEXT DEFAULT '',
      avatar_url TEXT DEFAULT '/src/assets/images/avatar_default_candidate_1796634378876.jpg',
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS refresh_tokens (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token_hash TEXT NOT NULL UNIQUE,
      expires_at TEXT NOT NULL,
      revoked INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS password_reset_tokens (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token_hash TEXT NOT NULL UNIQUE,
      expires_at TEXT NOT NULL,
      used INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS resumes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      file_name TEXT NOT NULL,
      file_type TEXT NOT NULL,
      file_size INTEGER NOT NULL,
      file_path TEXT NOT NULL,
      version INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'processed',
      raw_text TEXT NOT NULL DEFAULT '',
      is_scanned INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS extracted_resume_data (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      resume_id INTEGER NOT NULL UNIQUE REFERENCES resumes(id) ON DELETE CASCADE,
      full_name TEXT DEFAULT '',
      email TEXT DEFAULT '',
      phone TEXT DEFAULT '',
      location TEXT DEFAULT '',
      summary TEXT DEFAULT '',
      education_json TEXT NOT NULL DEFAULT '[]',
      experience_json TEXT NOT NULL DEFAULT '[]',
      projects_json TEXT NOT NULL DEFAULT '[]',
      certifications_json TEXT NOT NULL DEFAULT '[]',
      achievements_json TEXT NOT NULL DEFAULT '[]',
      languages_json TEXT NOT NULL DEFAULT '[]',
      internships_json TEXT NOT NULL DEFAULT '[]',
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS resume_skills (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      resume_id INTEGER NOT NULL REFERENCES resumes(id) ON DELETE CASCADE,
      skill_name TEXT NOT NULL,
      normalized_name TEXT NOT NULL,
      category TEXT NOT NULL,
      proficiency_hint TEXT DEFAULT 'mentioned',
      source_section TEXT DEFAULT 'skills'
    );

    CREATE TABLE IF NOT EXISTS resume_analysis (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      resume_id INTEGER NOT NULL UNIQUE REFERENCES resumes(id) ON DELETE CASCADE,
      quality_score INTEGER NOT NULL,
      ats_score INTEGER NOT NULL,
      ats_disclaimer TEXT NOT NULL,
      breakdown_json TEXT NOT NULL DEFAULT '{}',
      weaknesses_json TEXT NOT NULL DEFAULT '[]',
      readability_metrics_json TEXT NOT NULL DEFAULT '{}',
      ai_powered INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS resume_suggestions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      resume_id INTEGER NOT NULL REFERENCES resumes(id) ON DELETE CASCADE,
      analysis_id INTEGER NOT NULL REFERENCES resume_analysis(id) ON DELETE CASCADE,
      category TEXT NOT NULL,
      problem TEXT NOT NULL,
      why_it_matters TEXT NOT NULL,
      suggested_improvement TEXT NOT NULL,
      example_wording TEXT NOT NULL,
      priority TEXT NOT NULL CHECK (priority IN ('high', 'medium', 'low')),
      status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'applied', 'dismissed'))
    );

    CREATE TABLE IF NOT EXISTS career_roles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      description TEXT NOT NULL,
      avg_salary_range TEXT NOT NULL,
      experience_expectations TEXT NOT NULL,
      qualifications_json TEXT NOT NULL DEFAULT '[]',
      growth_outlook TEXT NOT NULL,
      sample_projects_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS role_required_skills (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      role_id INTEGER NOT NULL REFERENCES career_roles(id) ON DELETE CASCADE,
      skill_name TEXT NOT NULL,
      normalized_name TEXT NOT NULL,
      importance TEXT NOT NULL CHECK (importance IN ('required', 'preferred')),
      weight INTEGER NOT NULL DEFAULT 10,
      target_level TEXT NOT NULL DEFAULT 'intermediate'
    );

    CREATE TABLE IF NOT EXISTS career_recommendations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      resume_id INTEGER NOT NULL REFERENCES resumes(id) ON DELETE CASCADE,
      role_id INTEGER NOT NULL REFERENCES career_roles(id) ON DELETE CASCADE,
      match_percentage INTEGER NOT NULL,
      matching_skills_json TEXT NOT NULL DEFAULT '[]',
      missing_skills_json TEXT NOT NULL DEFAULT '[]',
      explanation TEXT NOT NULL,
      score_breakdown_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS job_descriptions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      company TEXT DEFAULT '',
      raw_text TEXT NOT NULL,
      required_skills_json TEXT NOT NULL DEFAULT '[]',
      preferred_skills_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS job_matches (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      resume_id INTEGER NOT NULL REFERENCES resumes(id) ON DELETE CASCADE,
      job_description_id INTEGER NOT NULL REFERENCES job_descriptions(id) ON DELETE CASCADE,
      compatibility_score INTEGER NOT NULL,
      matched_skills_json TEXT NOT NULL DEFAULT '[]',
      missing_required_json TEXT NOT NULL DEFAULT '[]',
      missing_preferred_json TEXT NOT NULL DEFAULT '[]',
      important_keywords_json TEXT NOT NULL DEFAULT '[]',
      experience_alignment TEXT NOT NULL,
      recommendations_json TEXT NOT NULL DEFAULT '[]',
      explanation TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS skill_gaps (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      resume_id INTEGER NOT NULL REFERENCES resumes(id) ON DELETE CASCADE,
      role_id INTEGER NOT NULL REFERENCES career_roles(id) ON DELETE CASCADE,
      available_skills_json TEXT NOT NULL DEFAULT '[]',
      partial_skills_json TEXT NOT NULL DEFAULT '[]',
      missing_skills_json TEXT NOT NULL DEFAULT '[]',
      development_plan_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS learning_roadmaps (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      role_id INTEGER NOT NULL REFERENCES career_roles(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      target_role_title TEXT NOT NULL,
      completion_percentage INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS learning_modules (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      roadmap_id INTEGER NOT NULL REFERENCES learning_roadmaps(id) ON DELETE CASCADE,
      phase_number INTEGER NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      difficulty TEXT NOT NULL,
      estimated_hours INTEGER NOT NULL DEFAULT 12,
      topics_json TEXT NOT NULL DEFAULT '[]',
      exercises_json TEXT NOT NULL DEFAULT '[]',
      portfolio_project TEXT NOT NULL,
      resources_json TEXT NOT NULL DEFAULT '[]',
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS user_learning_progress (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      module_id INTEGER NOT NULL REFERENCES learning_modules(id) ON DELETE CASCADE,
      topic_index INTEGER NOT NULL,
      completed INTEGER NOT NULL DEFAULT 0,
      completed_at TEXT,
      UNIQUE(user_id, module_id, topic_index)
    );

    CREATE TABLE IF NOT EXISTS certifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      role_id INTEGER NOT NULL REFERENCES career_roles(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      provider TEXT NOT NULL,
      level TEXT NOT NULL,
      url TEXT NOT NULL,
      description TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS job_listings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      company TEXT NOT NULL,
      category TEXT NOT NULL,
      location TEXT NOT NULL,
      work_mode TEXT NOT NULL CHECK (work_mode IN ('remote', 'hybrid', 'onsite')),
      experience_level TEXT NOT NULL CHECK (experience_level IN ('entry', 'mid', 'senior')),
      salary_range TEXT NOT NULL,
      required_skills_json TEXT NOT NULL DEFAULT '[]',
      description TEXT NOT NULL,
      is_sample_data INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS saved_jobs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      job_listing_id INTEGER NOT NULL REFERENCES job_listings(id) ON DELETE CASCADE,
      notes TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(user_id, job_listing_id)
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      type TEXT NOT NULL DEFAULT 'info',
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      action TEXT NOT NULL,
      resource_type TEXT NOT NULL,
      resource_id TEXT DEFAULT '',
      metadata_json TEXT NOT NULL DEFAULT '{}',
      ip_address TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS system_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS skill_taxonomy (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      canonical_name TEXT NOT NULL UNIQUE,
      category TEXT NOT NULL,
      aliases_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS error_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      route TEXT NOT NULL,
      method TEXT NOT NULL,
      message TEXT NOT NULL,
      stack_summary TEXT DEFAULT '',
      user_id INTEGER,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS user_skill_completions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      normalized_skill TEXT NOT NULL,
      completed INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(user_id, normalized_skill)
    );

    CREATE TABLE IF NOT EXISTS tracked_jobs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      job_listing_id INTEGER REFERENCES job_listings(id) ON DELETE SET NULL,
      title TEXT NOT NULL,
      company TEXT NOT NULL,
      location TEXT DEFAULT '',
      work_mode TEXT DEFAULT 'remote',
      employment_type TEXT NOT NULL DEFAULT 'full-time',
      salary_range TEXT DEFAULT '',
      job_url TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'saved' CHECK (status IN ('saved', 'applied', 'interviewing', 'offer', 'rejected')),
      notes TEXT DEFAULT '',
      applied_date TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_resumes_user ON resumes(user_id);
    CREATE INDEX IF NOT EXISTS idx_resume_skills_resume ON resume_skills(resume_id);
    CREATE INDEX IF NOT EXISTS idx_career_recs_user ON career_recommendations(user_id);
    CREATE INDEX IF NOT EXISTS idx_job_matches_user ON job_matches(user_id);
    CREATE INDEX IF NOT EXISTS idx_roadmaps_user ON learning_roadmaps(user_id);
    CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id);
    CREATE INDEX IF NOT EXISTS idx_audit_logs_actor ON audit_logs(actor_user_id);
    CREATE INDEX IF NOT EXISTS idx_tracked_jobs_user ON tracked_jobs(user_id);
  `);

  const userCols = db.prepare('PRAGMA table_info(users)').all() as { name: string }[];
  const colNames = new Set(userCols.map((c) => c.name));
  if (!colNames.has('firebase_uid')) {
    db.exec('ALTER TABLE users ADD COLUMN firebase_uid TEXT');
  }
  if (!colNames.has('auth_provider')) {
    db.exec("ALTER TABLE users ADD COLUMN auth_provider TEXT NOT NULL DEFAULT 'password'");
  }
  if (!colNames.has('avatar_url')) {
    db.exec("ALTER TABLE users ADD COLUMN avatar_url TEXT NOT NULL DEFAULT ''");
  }
  db.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_users_firebase_uid ON users(firebase_uid) WHERE firebase_uid IS NOT NULL');

  const jobCols = new Set(
    (db.prepare('PRAGMA table_info(job_listings)').all() as { name: string }[]).map((c) => c.name)
  );
  if (!jobCols.has('employment_type')) {
    db.exec("ALTER TABLE job_listings ADD COLUMN employment_type TEXT NOT NULL DEFAULT 'full-time'");
  }

  const savedCols = new Set(
    (db.prepare('PRAGMA table_info(saved_jobs)').all() as { name: string }[]).map((c) => c.name)
  );
  if (!savedCols.has('status')) {
    db.exec("ALTER TABLE saved_jobs ADD COLUMN status TEXT NOT NULL DEFAULT 'saved'");
  }
  if (!savedCols.has('updated_at')) {
    db.exec("ALTER TABLE saved_jobs ADD COLUMN updated_at TEXT NOT NULL DEFAULT ''");
  }

  const analysisCols = new Set(
    (db.prepare('PRAGMA table_info(resume_analysis)').all() as { name: string }[]).map((c) => c.name)
  );
  if (!analysisCols.has('recommended_keywords_json')) {
    db.exec("ALTER TABLE resume_analysis ADD COLUMN recommended_keywords_json TEXT NOT NULL DEFAULT '[]'");
  }
  if (!analysisCols.has('weak_descriptions_json')) {
    db.exec("ALTER TABLE resume_analysis ADD COLUMN weak_descriptions_json TEXT NOT NULL DEFAULT '[]'");
  }
}
