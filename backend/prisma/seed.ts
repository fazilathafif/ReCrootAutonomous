import { PrismaClient, UserRole, CandidateSource, JobStatus, RequisitionStatus, ApplicationStatus, PipelineStage, AssessmentStatus } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database...');

  // Tenant
  const tenant = await prisma.tenant.upsert({
    where: { slug: 'tenant-default' },
    update: {},
    create: {
      name: 'ReCroot Demo',
      slug: 'tenant-default',
      plan: 'PROFESSIONAL',
      status: 'ACTIVE',
      billingEmail: 'admin@recrootdemo.com',
      aiEnabled: true,
    },
  });
  const T = tenant.id;

  // Departments
  const [engineering, product, design, sales] = await Promise.all([
    prisma.department.upsert({ where: { id: 'dept_eng' }, update: {}, create: { id: 'dept_eng', name: 'Engineering', tenantId: T } }),
    prisma.department.upsert({ where: { id: 'dept_prod' }, update: {}, create: { id: 'dept_prod', name: 'Product', tenantId: T } }),
    prisma.department.upsert({ where: { id: 'dept_des' }, update: {}, create: { id: 'dept_des', name: 'Design', tenantId: T } }),
    prisma.department.upsert({ where: { id: 'dept_sales' }, update: {}, create: { id: 'dept_sales', name: 'Sales', tenantId: T } }),
  ]);

  // Users
  const password = await bcrypt.hash('Password123!', 12);
  const users = await Promise.all([
    prisma.user.upsert({
      where: { tenantId_email: { tenantId: T, email: 'recruiter@rms.dev' } }, update: {},
      create: { email: 'recruiter@rms.dev', password, firstName: 'Sarah', lastName: 'Chen', role: UserRole.RECRUITER, departmentId: engineering.id, tenantId: T },
    }),
    prisma.user.upsert({
      where: { tenantId_email: { tenantId: T, email: 'manager@rms.dev' } }, update: {},
      create: { email: 'manager@rms.dev', password, firstName: 'James', lastName: 'Rivera', role: UserRole.HIRING_MANAGER, departmentId: engineering.id, tenantId: T },
    }),
    prisma.user.upsert({
      where: { tenantId_email: { tenantId: T, email: 'interviewer@rms.dev' } }, update: {},
      create: { email: 'interviewer@rms.dev', password, firstName: 'Priya', lastName: 'Sharma', role: UserRole.INTERVIEWER, departmentId: engineering.id, tenantId: T },
    }),
    prisma.user.upsert({
      where: { tenantId_email: { tenantId: T, email: 'hr@rms.dev' } }, update: {},
      create: { email: 'hr@rms.dev', password, firstName: 'Alex', lastName: 'Morgan', role: UserRole.HR_ADMIN, tenantId: T },
    }),
    prisma.user.upsert({
      where: { tenantId_email: { tenantId: T, email: 'executive@rms.dev' } }, update: {},
      create: { email: 'executive@rms.dev', password, firstName: 'Diana', lastName: 'Walsh', role: UserRole.EXECUTIVE, tenantId: T },
    }),
    prisma.user.upsert({
      where: { tenantId_email: { tenantId: T, email: 'candidate@rms.dev' } }, update: {},
      create: { email: 'candidate@rms.dev', password, firstName: 'Jordan', lastName: 'Lee', role: UserRole.CANDIDATE, tenantId: T },
    }),
  ]);

  const [recruiter, manager] = users;

  // Requisition
  const req1 = await prisma.requisition.upsert({
    where: { id: 'req_1' }, update: {},
    create: {
      id: 'req_1', title: 'Senior Full-Stack Engineer', departmentId: engineering.id,
      createdById: recruiter.id, approvedById: manager.id,
      status: RequisitionStatus.ACTIVE, openings: 2, priority: 'HIGH',
      description: 'Build and scale our core platform.',
      requirements: '5+ years experience, React, Node.js, PostgreSQL',
      minSalary: 120000, maxSalary: 160000,
      tenantId: T,
    },
  });

  // Jobs — use fixed IDs so the Browse Jobs page can reference them
  const jobDefs = [
    { id: 'job_1', slug: 'senior-full-stack-engineer',   title: 'Senior Full-Stack Engineer',   requisitionId: req1.id },
    { id: 'job_2', slug: 'frontend-engineer',            title: 'Frontend Engineer',            requisitionId: null },
    { id: 'job_3', slug: 'react-developer-contract',     title: 'React Developer – Contract',   requisitionId: null },
    { id: 'job_4', slug: 'backend-engineer',             title: 'Backend Engineer',             requisitionId: null },
    { id: 'job_5', slug: 'ml-engineer',                  title: 'ML Engineer',                  requisitionId: null },
    { id: 'job_6', slug: 'devops-engineer',              title: 'DevOps Engineer',              requisitionId: null },
    { id: 'job_7', slug: 'product-designer',             title: 'Product Designer',             requisitionId: null },
  ];

  const seededJobs: Record<string, { id: string }> = {};
  for (const jd of jobDefs) {
    const job = await prisma.job.upsert({
      where: { tenantId_slug: { tenantId: T, slug: jd.slug } }, update: {},
      create: {
        id: jd.id, slug: jd.slug, title: jd.title,
        status: JobStatus.PUBLISHED, postedAt: new Date(),
        tenantId: T,
        ...(jd.requisitionId ? { requisitionId: jd.requisitionId } : {}),
      },
    });
    seededJobs[jd.id] = job;
  }

  const job1 = seededJobs['job_1'];

  // Candidates
  const candidateData = [
    { email: 'alice@example.com', firstName: 'Alice', lastName: 'Johnson', skills: ['React', 'TypeScript', 'Node.js'], yearsOfExp: 6, aiScore: 92, source: CandidateSource.LINKEDIN },
    { email: 'bob@example.com', firstName: 'Bob', lastName: 'Martinez', skills: ['Vue', 'Python', 'PostgreSQL'], yearsOfExp: 4, aiScore: 78, source: CandidateSource.JOB_BOARD },
    { email: 'carol@example.com', firstName: 'Carol', lastName: 'Smith', skills: ['React', 'Go', 'Kubernetes'], yearsOfExp: 7, aiScore: 88, source: CandidateSource.REFERRAL },
  ];

  const candidates = await Promise.all(
    candidateData.map((c) => prisma.candidate.upsert({
      where: { tenantId_email: { tenantId: T, email: c.email } },
      update: {},
      create: { ...c, tenantId: T },
    }))
  );

  // Applications for non-Jordan candidates
  const appStages: PipelineStage[] = ['APPLIED', 'PHONE_SCREEN', 'TECHNICAL_SCREEN'];
  const appStatuses: ApplicationStatus[] = ['APPLIED', 'SCREENING', 'INTERVIEWING'];

  const applications = await Promise.all(
    candidates.map((candidate, i) =>
      prisma.application.upsert({
        where: { candidateId_jobId: { candidateId: candidate.id, jobId: job1.id } },
        update: {},
        create: {
          candidateId: candidate.id, jobId: job1.id,
          stage: appStages[i], status: appStatuses[i],
          aiScore: (candidateData[i] as { aiScore: number }).aiScore,
          tenantId: T,
        },
      })
    )
  );

  // Assessment template — linked to the Senior Full-Stack Engineer job
  const template = await prisma.assessmentTemplate.upsert({
    where: { id: 'tmpl_js_fundamentals' },
    update: {},
    create: {
      id: 'tmpl_js_fundamentals',
      title: 'JavaScript & TypeScript Fundamentals',
      description: 'Core JS/TS knowledge required for senior full-stack roles.',
      jobId: job1.id,
      duration: 20,
      passingScore: 70,
      status: AssessmentStatus.PUBLISHED,
      createdById: recruiter.id,
    },
  });

  const questionData = [
    { q: 'Which keyword creates a block-scoped variable in JavaScript?', opts: ['var', 'let', 'function', 'hoisted'], correct: 1, exp: '`let` and `const` are block-scoped; `var` is function-scoped.' },
    { q: 'What does `typeof null` return in JavaScript?', opts: ['"null"', '"undefined"', '"object"', '"boolean"'], correct: 2, exp: 'A known JS quirk: typeof null === "object" for legacy reasons.' },
    { q: 'Which Array method returns a new array without mutating the original?', opts: ['push()', 'splice()', 'pop()', 'map()'], correct: 3, exp: '`map()` returns a new array; push/pop/splice all mutate the original.' },
    { q: 'What is the output of `0 == false` in JavaScript?', opts: ['true', 'false', 'undefined', 'TypeError'], correct: 0, exp: 'Loose equality coerces both to numbers: 0 == 0 → true.' },
    { q: 'Which TypeScript utility type makes all properties optional?', opts: ['Required<T>', 'Partial<T>', 'Readonly<T>', 'Pick<T,K>'], correct: 1, exp: 'Partial<T> makes every property of T optional.' },
    { q: 'What does the `async` keyword do to a function\'s return value?', opts: ['Returns it synchronously', 'Wraps it in a Promise', 'Throws if not awaited', 'Converts it to a generator'], correct: 1, exp: 'async functions always return a Promise, even if you return a plain value.' },
    { q: 'Which method is used to chain Promises?', opts: ['.catch()', '.then()', '.resolve()', '.await()'], correct: 1, exp: '.then() registers a callback that runs when the Promise resolves.' },
    { q: 'In TypeScript, what is the difference between `interface` and `type`?', opts: ['No difference', 'Interfaces can be extended/merged; types cannot be merged', 'Types support generics; interfaces do not', 'Interfaces are faster at runtime'], correct: 1, exp: 'Interfaces support declaration merging; both support extension otherwise.' },
    { q: 'What does the spread operator (...) do when used in a function call?', opts: ['Creates a copy of the function', 'Expands an iterable as arguments', 'Defines rest parameters', 'Merges two objects'], correct: 1, exp: '`fn(...arr)` expands arr elements as individual arguments to fn.' },
    { q: 'Which event fires when the DOM is fully loaded (before images)?', opts: ['window.onload', 'DOMContentLoaded', 'document.ready', 'onparse'], correct: 1, exp: 'DOMContentLoaded fires when HTML is parsed; window.onload waits for all resources.' },
  ];

  for (const [i, qd] of questionData.entries()) {
    await prisma.assessmentQuestion.upsert({
      where: { id: `q_${i + 1}` },
      update: {},
      create: {
        id: `q_${i + 1}`,
        templateId: template.id,
        question: qd.q,
        options: qd.opts,
        correctIndex: qd.correct,
        explanation: qd.exp,
        points: 1,
        order: i,
      },
    });
  }

  // Assign assessment to Alice's application
  const aliceApp = applications[0];
  await prisma.candidateAssessment.upsert({
    where: { applicationId: aliceApp.id },
    update: {},
    create: {
      id: 'ca_alice',
      templateId: template.id,
      applicationId: aliceApp.id,
      status: 'PENDING',
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    },
  });

  // Jordan Lee — demo candidate user
  const jordanCandidate = await prisma.candidate.upsert({
    where: { tenantId_email: { tenantId: T, email: 'candidate@rms.dev' } },
    update: {},
    create: { email: 'candidate@rms.dev', firstName: 'Jordan', lastName: 'Lee', skills: ['React', 'TypeScript'], source: 'DIRECT', tenantId: T },
  });

  const jordanApp = await prisma.application.upsert({
    where: { candidateId_jobId: { candidateId: jordanCandidate.id, jobId: job1.id } },
    update: {},
    create: { candidateId: jordanCandidate.id, jobId: job1.id, stage: 'APPLIED', status: 'APPLIED', aiScore: 75, tenantId: T },
  });

  await prisma.candidateAssessment.upsert({
    where: { applicationId: jordanApp.id },
    update: {},
    create: {
      id: 'ca_jordan',
      templateId: template.id,
      applicationId: jordanApp.id,
      status: 'PENDING',
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    },
  });

  // Offer for Jordan — SENT so the candidate can act on it
  await prisma.offer.upsert({
    where: { applicationId: jordanApp.id },
    update: {},
    create: {
      id: 'offer_jordan',
      applicationId: jordanApp.id,
      createdById: recruiter.id,
      tenantId: T,
      baseSalary: 105000,
      bonus: 10000,
      equity: 0.05,
      startDate: new Date('2026-06-01'),
      expiresAt: new Date('2026-05-18'),
      status: 'SENT',
      notes: '12-month contract-to-hire arrangement. Performance review at 6 months with path to full-time employment.',
    },
  });

  // ── Tenant 2: Acme Corp ────────────────────────────────────────────────────
  const acme = await prisma.tenant.upsert({
    where: { slug: 'acme-corp' },
    update: {},
    create: {
      name: 'Acme Corp',
      slug: 'acme-corp',
      plan: 'STARTER',
      status: 'ACTIVE',
      billingEmail: 'admin@acme.dev',
      aiEnabled: true,
    },
  });
  const A = acme.id;

  await Promise.all([
    prisma.user.upsert({
      where: { tenantId_email: { tenantId: A, email: 'recruiter@acme.dev' } }, update: {},
      create: { email: 'recruiter@acme.dev', password, firstName: 'Marcus', lastName: 'Bell', role: UserRole.RECRUITER, tenantId: A },
    }),
    prisma.user.upsert({
      where: { tenantId_email: { tenantId: A, email: 'candidate@acme.dev' } }, update: {},
      create: { email: 'candidate@acme.dev', password, firstName: 'Nina', lastName: 'Patel', role: UserRole.CANDIDATE, tenantId: A },
    }),
  ]);

  // Acme Corp candidate profile
  await prisma.candidate.upsert({
    where: { tenantId_email: { tenantId: A, email: 'candidate@acme.dev' } },
    update: {},
    create: { email: 'candidate@acme.dev', firstName: 'Nina', lastName: 'Patel', skills: ['Python', 'Data Analysis'], source: CandidateSource.DIRECT, tenantId: A },
  });

  console.log('✅ Seed complete!');
  console.log('\n📋 Demo Credentials (password: Password123!)');
  console.log('  [Tenant: tenant-default — ReCroot Demo]');
  console.log('  recruiter@rms.dev     → Recruiter');
  console.log('  manager@rms.dev       → Hiring Manager');
  console.log('  interviewer@rms.dev   → Interviewer');
  console.log('  hr@rms.dev            → HR Admin');
  console.log('  executive@rms.dev     → Executive');
  console.log('  candidate@rms.dev     → Candidate');
  console.log('\n  [Tenant: acme-corp — Acme Corp]');
  console.log('  recruiter@acme.dev    → Recruiter');
  console.log('  candidate@acme.dev    → Candidate');
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
