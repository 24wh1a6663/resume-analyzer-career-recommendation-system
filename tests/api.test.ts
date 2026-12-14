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

    // 6. Verify non-admin cannot access admin dashboard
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
