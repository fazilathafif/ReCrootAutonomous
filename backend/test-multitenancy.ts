/**
 * Multi-tenancy smoke test.
 * Requires the backend running on localhost:4001 and a live DB.
 *
 * What it tests:
 *  1. Login as seeded tenant-default recruiter → JWT contains tenantId
 *  2. Create a second tenant + user directly via Prisma
 *  3. Login as tenant-B user → create a job
 *  4. Login as tenant-A recruiter → list jobs → tenant-B job is NOT visible
 *  5. Login as tenant-B user → list jobs → their job IS visible
 */

import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import * as jwt from 'jsonwebtoken';

const API = 'http://localhost:4001/api';
const prisma = new PrismaClient();

async function post(path: string, body: unknown, token?: string) {
  const res = await fetch(`${API}${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
}

async function get(path: string, token: string) {
  const res = await fetch(`${API}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return { status: res.status, body: await res.json() };
}

function decodeJwt(token: string) {
  return jwt.decode(token) as Record<string, unknown>;
}

function assert(condition: boolean, message: string) {
  if (!condition) throw new Error(`FAIL: ${message}`);
  console.log(`  PASS: ${message}`);
}

async function run() {
  console.log('\n=== Multi-Tenancy Smoke Test ===\n');

  // ── 1. Login as seeded tenant-default recruiter ──────────────────────────
  console.log('1. Login as seeded recruiter (tenant-default)');
  const loginA = await post('/auth/login', { email: 'recruiter@rms.dev', password: 'Password123!' });
  assert(loginA.status === 200, `login status 200 (got ${loginA.status})`);
  const tokenA: string = loginA.body.accessToken;
  assert(typeof tokenA === 'string', 'accessToken returned');
  const payloadA = decodeJwt(tokenA);
  assert(typeof payloadA.tenantId === 'string' && (payloadA.tenantId as string).length > 0, 'JWT payload contains tenantId');
  console.log(`     tenantId in JWT: ${payloadA.tenantId}`);
  const tenantAId = payloadA.tenantId as string;

  // ── 2. Create second tenant + user via Prisma ────────────────────────────
  console.log('\n2. Create tenant-B and a recruiter in it via Prisma');
  const tenantB = await prisma.tenant.upsert({
    where: { slug: 'tenant-b-test' },
    update: {},
    create: {
      name: 'Tenant B Corp',
      slug: 'tenant-b-test',
      plan: 'FREE',
      status: 'ACTIVE',
    },
  });
  const hashedPw = await bcrypt.hash('Password123!', 10);
  await prisma.user.upsert({
    where: { tenantId_email: { tenantId: tenantB.id, email: 'recruiter@tenantb.dev' } },
    update: {},
    create: {
      email: 'recruiter@tenantb.dev',
      password: hashedPw,
      firstName: 'Bob',
      lastName: 'Tenant',
      role: 'RECRUITER',
      tenantId: tenantB.id,
    },
  });
  console.log(`     Created tenant ${tenantB.id} (slug: tenant-b-test)`);
  assert(tenantB.id !== tenantAId, 'tenant-B has a different id than tenant-A');

  // ── 3. Login as tenant-B user ─────────────────────────────────────────────
  console.log('\n3. Login as tenant-B recruiter');
  const loginB = await post('/auth/login', { email: 'recruiter@tenantb.dev', password: 'Password123!', tenantSlug: 'tenant-b-test' });
  assert(loginB.status === 200, `login status 200 (got ${loginB.status}: ${JSON.stringify(loginB.body)})`);
  const tokenB: string = loginB.body.accessToken;
  const payloadB = decodeJwt(tokenB);
  assert(payloadB.tenantId === tenantB.id, `JWT tenantId matches tenant-B (got ${payloadB.tenantId})`);

  // ── 4. Tenant-B creates a job ─────────────────────────────────────────────
  console.log('\n4. Tenant-B creates a job');
  const createJob = await post('/jobs', {
    title: 'Tenant B Exclusive Role',
    slug: `tenant-b-exclusive-${Date.now()}`,
    status: 'PUBLISHED',
  }, tokenB);
  assert(createJob.status === 201, `job creation status 201 (got ${createJob.status}: ${JSON.stringify(createJob.body)})`);
  const tenantBJobId: string = createJob.body.job?.id ?? createJob.body.id;
  assert(typeof tenantBJobId === 'string', 'job id returned');
  console.log(`     Created job ${tenantBJobId}`);

  // ── 5. Tenant-A lists jobs → must NOT see tenant-B's job ─────────────────
  console.log('\n5. Tenant-A lists jobs — should NOT see tenant-B job');
  const jobsA = await get('/jobs', tokenA);
  assert(jobsA.status === 200, `jobs list status 200 (got ${jobsA.status})`);
  const jobListA: Array<{ id: string }> = Array.isArray(jobsA.body) ? jobsA.body : (jobsA.body.jobs ?? jobsA.body.data ?? []);
  const tenantBJobInA = jobListA.find((j) => j.id === tenantBJobId);
  assert(!tenantBJobInA, `tenant-A cannot see tenant-B's job (list has ${jobListA.length} jobs)`);

  // ── 6. Tenant-B lists jobs → must see their job ───────────────────────────
  console.log('\n6. Tenant-B lists jobs — should see their own job');
  const jobsB = await get('/jobs', tokenB);
  assert(jobsB.status === 200, `jobs list status 200 (got ${jobsB.status})`);
  const jobListB: Array<{ id: string }> = Array.isArray(jobsB.body) ? jobsB.body : (jobsB.body.jobs ?? jobsB.body.data ?? []);
  const tenantBJobInB = jobListB.find((j) => j.id === tenantBJobId);
  assert(!!tenantBJobInB, `tenant-B can see their own job (list has ${jobListB.length} jobs)`);

  // ── 7. Cleanup ─────────────────────────────────────────────────────────────
  console.log('\n7. Cleanup: removing tenant-B test data');
  await prisma.application.deleteMany({ where: { tenantId: tenantB.id } });
  await prisma.job.deleteMany({ where: { tenantId: tenantB.id } });
  await prisma.user.deleteMany({ where: { tenantId: tenantB.id } });
  await prisma.tenant.delete({ where: { id: tenantB.id } });
  console.log('     Cleaned up.');

  console.log('\n=== All tests passed ✓ ===\n');
}

run()
  .catch((err) => {
    console.error('\nERROR:', err.message ?? err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
