import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import type { AddressInfo } from 'net';
import http from 'http';
import { createApp } from '../server/app.ts';
import { resetDbForTests } from '../server/db/database.ts';
import { generateDocxBuffer } from '../server/services/resumeExport.ts';

let server: http.Server;
let baseUrl = '';

async function startTestServer() {
  process.env.TEST_DB = 'memory';
  resetDbForTests();
  const app = createApp();
  server = app.listen(0);
  const addr = server.address() as AddressInfo;
  baseUrl = `http://127.0.0.1:${addr.port}`;
}

describe('End-to-End API Integration Flow', () => {
  beforeEach(async () => {
    if (server) server.close();
    await startTestServer();
  });

  afterAll(() => {
    if (server) server.close();
  });

  it('executes register, sample resume upload, analysis, gap check, roadmap creation, and progress tracking', async () => {
    // 1. Register user
    const regRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Test Candidate',
        email: 'candidate@example.com',
        password: 'StrongPassword123',
        aiConsent: false,
      }),
    });
    expect(regRes.status).toBe(201);
    const regData = await regRes.json();
    const token = regData.accessToken as string;
    expect(token).toBeTruthy();

    // 2. Upload real generated DOCX via multipart form
    const docxBuffer = await generateDocxBuffer({
      fullName: 'Test Candidate',
      email: 'candidate@example.com',
      phone: '555-0100',
      location: 'Austin, TX',
      summary: 'Software engineer experienced in TypeScript, React, Node.js, and PostgreSQL.',
      skills: ['TypeScript', 'React', 'Node.js', 'PostgreSQL', 'Git'],
      experience: ['Built REST APIs serving 5,000 users and improved latency by 25%.'],
      projects: ['TaskFlow — TypeScript + React workspace app.'],
      education: ['B.S. Computer Science'],
      certifications: [],
    });

    const form = new FormData();
    form.append('title', 'Integration Test Resume');
    form.append(
      'file',
      new Blob([new Uint8Array(docxBuffer)], {
        type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      }),
      'test_resume.docx'
    );

    const upRes = await fetch(`${baseUrl}/api/resumes/upload`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: form,
    });
    expect(upRes.status).toBe(201);
    const upData = await upRes.json();
    expect(upData.resumeId).toBeGreaterThan(0);
    expect(upData.qualityScore).toBeGreaterThan(40);

    // 3. Verify analysis endpoint
    const anaRes = await fetch(`${baseUrl}/api/analysis/${upData.resumeId}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(anaRes.status).toBe(200);
    const anaData = await anaRes.json();
    expect(anaData.skills.length).toBeGreaterThanOrEqual(4);

    // 4. Verify career recommendations
    const recRes = await fetch(`${baseUrl}/api/career/recommendations`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(recRes.status).toBe(200);
    const recData = await recRes.json();
    expect(recData.recommendations.length).toBeGreaterThan(0);
    const topRoleId = recData.recommendations[0].roleId;

    // 5. Generate learning roadmap & update progress
    const rmRes = await fetch(`${baseUrl}/api/learning/roadmaps`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ roleId: topRoleId }),
    });
    expect(rmRes.status).toBe(201);

    const listRm = await fetch(`${baseUrl}/api/learning/roadmaps`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const listData = await listRm.json();
    expect(listData.roadmaps.length).toBe(1);
    const firstMod = listData.roadmaps[0].modules[0];

    const patchRes = await fetch(`${baseUrl}/api/learning/modules/${firstMod.id}/progress`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ topicIndex: 0, completed: true }),
    });
    expect(patchRes.status).toBe(200);
    const patchData = await patchRes.json();
    expect(patchData.completionPercentage).toBeGreaterThan(0);

    // 6. Verify ATS report endpoints (GET & POST with target JD)
    const atsGetRes = await fetch(`${baseUrl}/api/ats/report/${upData.resumeId}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(atsGetRes.status).toBe(200);
    const atsGetData = await atsGetRes.json();
    expect(atsGetData.report.pillars.length).toBe(4);
    expect(atsGetData.report.overallScore).toBeGreaterThan(20);

    const atsPostRes = await fetch(`${baseUrl}/api/ats/report`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        resumeId: upData.resumeId,
        jobDescription: 'Required: TypeScript, React, PostgreSQL, Docker, Kubernetes. 3+ years of experience.',
      }),
    });
    expect(atsPostRes.status).toBe(200);
    const atsPostData = await atsPostRes.json();
    expect(atsPostData.report.matchedKeywords).toContain('TypeScript');
    expect(atsPostData.report.missingKeywords).toContain('Docker');

    // 7. Verify JD extraction from uploaded .txt file
    const jdForm = new FormData();
    jdForm.append(
      'file',
      new Blob(['Seeking Backend Engineer proficient in TypeScript, PostgreSQL, and Docker.'], {
        type: 'text/plain',
      }),
      'backend_jd.txt'
    );
    const jdExtractRes = await fetch(`${baseUrl}/api/jobs/extract-jd`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: jdForm,
    });
    expect(jdExtractRes.status).toBe(200);
    const jdExtractData = await jdExtractRes.json();
    expect(jdExtractData.text).toContain('PostgreSQL');

    // 8. Verify skill gap weekly targets & skill completion persistence
    const gapRes = await fetch(`${baseUrl}/api/skills/gap-analysis/${topRoleId}?resumeId=${upData.resumeId}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(gapRes.status).toBe(200);
    const gapData = await gapRes.json();
    expect(Array.isArray(gapData.weeklyTargets)).toBe(true);

    const skillProgRes = await fetch(`${baseUrl}/api/skills/progress`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ skillName: 'Docker', completed: true }),
    });
    expect(skillProgRes.status).toBe(200);
    const skillListRes = await fetch(`${baseUrl}/api/skills/progress`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const skillListData = await skillListRes.json();
    expect(skillListData.completedSkills).toContain('docker');

    // 9. Verify resume improvement with achievements & modern PDF export
    const impRes = await fetch(`${baseUrl}/api/resumes/${upData.resumeId}/improve`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        summary: 'Software engineer',
        experienceHighlights: ['Worked on REST API endpoints'],
        projectDescriptions: ['Built task tracker'],
        achievementDescriptions: ['Helped with hackathon winner app'],
        targetRole: 'Full Stack Developer',
      }),
    });
    expect(impRes.status).toBe(200);
    const impData = await impRes.json();
    expect(impData.improvedAchievements.length).toBe(1);
    expect(Array.isArray(impData.naturalKeywordTips)).toBe(true);

    const exportRes = await fetch(`${baseUrl}/api/resumes/${upData.resumeId}/export`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        format: 'pdf',
        template: 'modern',
        fullName: 'Test Candidate',
        email: 'candidate@example.com',
        skills: ['TypeScript', 'React'],
        experience: ['Built REST APIs'],
        projects: ['TaskFlow'],
        achievements: ['First place university hackathon'],
      }),
    });
    expect(exportRes.status).toBe(200);
    expect(exportRes.headers.get('content-type')).toContain('application/pdf');

    // 10. Verify smart job discovery filters & persistent job tracker CRUD
    const discRes = await fetch(`${baseUrl}/api/jobs/discover?skill=Java&employmentType=full-time`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(discRes.status).toBe(200);
    const discData = await discRes.json();
    expect(discData.jobs.length).toBeGreaterThan(0);
    expect(discData.jobs[0].matchPercentage).not.toBeNull();

    const trackerAdd = await fetch(`${baseUrl}/api/jobs/tracker`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'Backend Software Engineer',
        company: 'Acme Systems',
        location: 'Remote',
        status: 'applied',
        notes: 'Referred by alumni',
      }),
    });
    expect(trackerAdd.status).toBe(201);
    const trackerAdded = await trackerAdd.json();

    const trackerPatch = await fetch(`${baseUrl}/api/jobs/tracker/${trackerAdded.id}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'interviewing' }),
    });
    expect(trackerPatch.status).toBe(200);

    const trackerList = await fetch(`${baseUrl}/api/jobs/tracker`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const trackerListData = await trackerList.json();
    expect(trackerListData.trackedJobs.some((j: { id: number; status: string }) => j.id === trackerAdded.id && j.status === 'interviewing')).toBe(true);

    // 11. Verify non-admin cannot access admin dashboard
    const adminForbidden = await fetch(`${baseUrl}/api/admin/dashboard`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(adminForbidden.status).toBe(403);
  });

  it('rejects missing or invalid Firebase ID tokens on /api/auth/firebase', async () => {
    const missingRes = await fetch(`${baseUrl}/api/auth/firebase`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    expect(missingRes.status).toBe(400);

    const invalidRes = await fetch(`${baseUrl}/api/auth/firebase`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken: 'invalid.jwt.token.payload.signature' }),
    });
    expect(invalidRes.status).toBe(401);
  });

  it('enforces role-based admin login, blocks role injection, and secures platform settings', async () => {
    // 1. Public registration ignores client-supplied role tampering
    const regRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Regular Seeker',
        email: 'seeker@example.com',
        password: 'StrongPassword123',
        role: 'admin',
      }),
    });
    expect(regRes.status).toBe(201);
    const regData = await regRes.json();
    expect(regData.user.role).toBe('job_seeker');

    // 2. Job seeker cannot sign in via /api/auth/admin/login or access /api/admin/settings
    const deniedLogin = await fetch(`${baseUrl}/api/auth/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'seeker@example.com', password: 'StrongPassword123' }),
    });
    expect(deniedLogin.status).toBe(403);

    const deniedSettings = await fetch(`${baseUrl}/api/admin/settings`, {
      headers: { Authorization: `Bearer ${regData.accessToken}` },
    });
    expect(deniedSettings.status).toBe(403);

    // 3. Configured server-side admin credentials succeed
    process.env.ADMIN_EMAIL = 'platform-admin@example.com';
    process.env.ADMIN_PASSWORD = 'AdminSecretPassword!99';

    const adminLogin = await fetch(`${baseUrl}/api/auth/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'platform-admin@example.com',
        password: 'AdminSecretPassword!99',
      }),
    });
    expect(adminLogin.status).toBe(200);
    const adminData = await adminLogin.json();
    expect(adminData.user.role).toBe('admin');

    // 4. Admin can update platform settings and block new public registrations
    const patchSettings = await fetch(`${baseUrl}/api/admin/settings`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${adminData.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ allowPublicRegistration: false }),
    });
    expect(patchSettings.status).toBe(200);
    const settingsBody = await patchSettings.json();
    expect(settingsBody.allowPublicRegistration).toBe(false);

    const blockedReg = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Blocked Seeker',
        email: 'blocked@example.com',
        password: 'StrongPassword123',
      }),
    });
    expect(blockedReg.status).toBe(403);

    delete process.env.ADMIN_EMAIL;
    delete process.env.ADMIN_PASSWORD;
  });

  it('sets same-origin-allow-popups COOP header and allows localhost and Vercel CORS origins', async () => {
    const healthRes = await fetch(`${baseUrl}/api/health`, {
      headers: { Origin: 'https://careerlens-demo.vercel.app' },
    });
    expect(healthRes.status).toBe(200);
    expect(healthRes.headers.get('cross-origin-opener-policy')).toBe('same-origin-allow-popups');
    expect(healthRes.headers.get('access-control-allow-origin')).toBe('https://careerlens-demo.vercel.app');

    const localRes = await fetch(`${baseUrl}/api/health`, {
      headers: { Origin: 'http://localhost:5173' },
    });
    expect(localRes.headers.get('access-control-allow-origin')).toBe('http://localhost:5173');

    const untrustedRes = await fetch(`${baseUrl}/api/health`, {
      headers: { Origin: 'https://localhost.attacker.example' },
    });
    expect(untrustedRes.headers.get('access-control-allow-origin')).toBeNull();
  });
});
