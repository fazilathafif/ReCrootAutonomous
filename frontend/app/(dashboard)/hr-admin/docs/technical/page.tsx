'use client';

import { Suspense, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';

/* ── Print trigger ── */
function PrintTrigger() {
  const params = useSearchParams();
  useEffect(() => {
    if (params.get('print') === '1') window.print();
  }, [params]);
  return null;
}

/* ── Reusable section helpers ── */
function SectionHeader({ num, title, subtitle }: { num: string; title: string; subtitle?: string }) {
  return (
    <div style={{ marginBottom: '1.5rem', paddingBottom: '0.75rem', borderBottom: '2px solid #e2e8f0' }}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.75rem' }}>
        <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#1a5272', background: '#d9eef6', padding: '0.25rem 0.6rem', borderRadius: '6px', fontFamily: 'monospace' }}>
          {num}
        </span>
        <h2 style={{ fontSize: '1.25rem', fontWeight: 700, color: '#1e293b', margin: 0 }}>{title}</h2>
      </div>
      {subtitle && <p style={{ fontSize: '0.85rem', color: '#64748b', marginTop: '0.375rem', marginLeft: '3.25rem' }}>{subtitle}</p>}
    </div>
  );
}

function SubSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div style={{ marginTop: '1.5rem' }}>
      <h3 style={{ fontSize: '0.95rem', fontWeight: 700, color: '#334155', marginBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
        <span style={{ width: '3px', height: '1rem', background: '#1a5272', borderRadius: '2px', display: 'inline-block' }} />
        {title}
      </h3>
      {children}
    </div>
  );
}

function DocTable({ headers, rows }: { headers: string[]; rows: (string | React.ReactNode)[][] }) {
  return (
    <div style={{ overflowX: 'auto', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' }}>
        <thead>
          <tr style={{ background: '#f8fafc' }}>
            {headers.map((h) => (
              <th key={h} style={{ padding: '0.6rem 0.875rem', textAlign: 'left', fontWeight: 700, color: '#475569', fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: '1px solid #e2e8f0', whiteSpace: 'nowrap' }}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i} style={{ borderBottom: '1px solid #f1f5f9', background: i % 2 === 0 ? '#fff' : '#fafafa' }}>
              {row.map((cell, j) => (
                <td key={j} style={{ padding: '0.5rem 0.875rem', color: '#334155', verticalAlign: 'top' }}>
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Code({ children }: { children: React.ReactNode }) {
  return <code style={{ fontFamily: 'monospace', fontSize: '0.78rem', background: '#f1f5f9', padding: '0.1rem 0.35rem', borderRadius: '4px', color: '#1a5272' }}>{children}</code>;
}

function Badge({ color, children }: { color: string; children: React.ReactNode }) {
  const colors: Record<string, { bg: string; text: string }> = {
    violet: { bg: '#cce6f4', text: '#1a5272' },
    blue:   { bg: '#dbeafe', text: '#1d4ed8' },
    green:  { bg: '#dcfce7', text: '#15803d' },
    amber:  { bg: '#fef3c7', text: '#92400e' },
    red:    { bg: '#fee2e2', text: '#b91c1c' },
    slate:  { bg: '#f1f5f9', text: '#475569' },
  };
  const c = colors[color] ?? colors.slate;
  return (
    <span style={{ fontSize: '0.7rem', fontWeight: 700, background: c.bg, color: c.text, padding: '0.15rem 0.5rem', borderRadius: '999px', whiteSpace: 'nowrap' }}>
      {children}
    </span>
  );
}

function AiFeatureCard({ num, name, endpoint, method, model, promptSummary, cache, audit }: {
  num: number; name: string; endpoint: string; method: string; model: string;
  promptSummary: string; cache: string; audit: string;
}) {
  return (
    <div style={{ border: '1px solid #e2e8f0', borderRadius: '10px', padding: '1rem', background: '#fafafa', marginBottom: '0.875rem' }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: '0.625rem', flexWrap: 'wrap', gap: '0.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <span style={{ fontSize: '0.7rem', fontWeight: 700, background: '#1a5272', color: '#fff', padding: '0.15rem 0.55rem', borderRadius: '999px', minWidth: '1.8rem', textAlign: 'center' }}>F{num}</span>
          <span style={{ fontSize: '0.9rem', fontWeight: 700, color: '#1e293b' }}>{name}</span>
        </div>
        <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
          <Badge color="blue">{model}</Badge>
          <Badge color="green">{cache}</Badge>
        </div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', fontSize: '0.78rem' }}>
        <div>
          <span style={{ color: '#94a3b8', fontSize: '0.7rem', textTransform: 'uppercase', fontWeight: 600 }}>Endpoint</span>
          <div style={{ marginTop: '0.25rem' }}>
            <span style={{ fontFamily: 'monospace', fontSize: '0.72rem', background: '#cce6f4', color: '#1e6e94', padding: '0.15rem 0.4rem', borderRadius: '4px' }}>
              <span style={{ color: '#1a5272', fontWeight: 700 }}>{method}</span> {endpoint}
            </span>
          </div>
        </div>
        <div>
          <span style={{ color: '#94a3b8', fontSize: '0.7rem', textTransform: 'uppercase', fontWeight: 600 }}>Audit Action</span>
          <div style={{ marginTop: '0.25rem' }}>
            <Code>{audit}</Code>
          </div>
        </div>
        <div style={{ gridColumn: '1 / -1' }}>
          <span style={{ color: '#94a3b8', fontSize: '0.7rem', textTransform: 'uppercase', fontWeight: 600 }}>Prompt Design</span>
          <p style={{ marginTop: '0.25rem', color: '#475569', lineHeight: 1.5 }}>{promptSummary}</p>
        </div>
      </div>
    </div>
  );
}

function StubCard({ num, name, endpoints, services, steps, effort }: {
  num: number; name: string; endpoints: string[]; services: { name: string; url?: string }[];
  steps: string[]; effort: string;
}) {
  return (
    <div style={{ border: '1px solid #fbbf24', borderRadius: '10px', padding: '1.25rem', background: '#fffbeb', marginBottom: '1rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.875rem', flexWrap: 'wrap', gap: '0.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <span style={{ fontSize: '0.7rem', fontWeight: 700, background: '#f59e0b', color: '#fff', padding: '0.15rem 0.55rem', borderRadius: '999px' }}>F{num}</span>
          <span style={{ fontSize: '0.95rem', fontWeight: 700, color: '#1e293b' }}>{name}</span>
        </div>
        <Badge color="amber">{effort} est.</Badge>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', fontSize: '0.8rem' }}>
        <div>
          <p style={{ color: '#92400e', fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase', marginBottom: '0.375rem' }}>Stub Endpoints</p>
          {endpoints.map((e) => (
            <div key={e} style={{ fontFamily: 'monospace', fontSize: '0.72rem', background: '#fef3c7', padding: '0.2rem 0.5rem', borderRadius: '4px', marginBottom: '0.25rem', color: '#78350f' }}>{e}</div>
          ))}
        </div>
        <div>
          <p style={{ color: '#92400e', fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase', marginBottom: '0.375rem' }}>Required External Services</p>
          {services.map((s) => (
            <div key={s.name} style={{ fontSize: '0.78rem', color: '#1e293b', marginBottom: '0.2rem' }}>
              <span style={{ width: '6px', height: '6px', background: '#f59e0b', borderRadius: '50%', display: 'inline-block', marginRight: '0.4rem', verticalAlign: 'middle' }} />
              {s.name}
            </div>
          ))}
        </div>
        <div style={{ gridColumn: '1 / -1' }}>
          <p style={{ color: '#92400e', fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase', marginBottom: '0.375rem' }}>Production Steps</p>
          <ol style={{ margin: 0, paddingLeft: '1.25rem' }}>
            {steps.map((s, i) => (
              <li key={i} style={{ color: '#475569', marginBottom: '0.25rem', lineHeight: 1.5 }}>{s}</li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  );
}

function Note({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '8px', padding: '0.75rem 1rem', fontSize: '0.8rem', color: '#1e40af', marginTop: '0.75rem', lineHeight: 1.6 }}>
      ℹ️ {children}
    </div>
  );
}

/* ══════════════════════════════════════════════════════
   MAIN PAGE
══════════════════════════════════════════════════════ */
export default function TechnicalDocPage() {
  return (
    <>
      <style>{`
        @media print {
          .no-print { display: none !important; }
          body { font-size: 11pt; }
          .page-break { page-break-before: always; }
        }
        @media screen {
          .doc-body { max-width: 900px; margin: 0 auto; }
        }
      `}</style>

      <Suspense fallback={null}>
        <PrintTrigger />
      </Suspense>

      <div className="doc-body" style={{ fontFamily: 'system-ui, -apple-system, sans-serif', color: '#1e293b', lineHeight: 1.6, padding: '0 1rem 4rem' }}>

        {/* ── Header ── */}
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: '2.5rem', paddingTop: '1rem', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.625rem', marginBottom: '0.5rem' }}>
              <span style={{ fontSize: '0.7rem', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#94a3b8' }}>RecRoot · Internal</span>
              <span style={{ width: '4px', height: '4px', borderRadius: '50%', background: '#cbd5e1', display: 'inline-block' }} />
              <span style={{ fontSize: '0.7rem', color: '#94a3b8' }}>HR Admin Only</span>
            </div>
            <h1 style={{ fontSize: '2rem', fontWeight: 800, color: '#0f172a', margin: 0, lineHeight: 1.2 }}>Technical Design Document</h1>
            <p style={{ color: '#64748b', marginTop: '0.5rem', fontSize: '0.9rem' }}>
              System architecture · Tech stack · Database schema · API reference · AI features · Stubs roadmap
            </p>
            <p style={{ color: '#94a3b8', fontSize: '0.78rem', marginTop: '0.25rem' }}>Version 1.0 · May 2025 · Confidential</p>
          </div>
          <button
            className="no-print"
            onClick={() => window.print()}
            style={{ background: '#1a5272', color: '#fff', border: 'none', borderRadius: '8px', padding: '0.625rem 1.25rem', fontSize: '0.85rem', fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap', flexShrink: 0 }}
          >
            ⬇ Print / PDF
          </button>
        </div>

        {/* ── TOC ── */}
        <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '1.25rem 1.5rem', marginBottom: '2.5rem' }}>
          <p style={{ fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#64748b', marginBottom: '0.875rem' }}>Contents</p>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.3rem 2rem' }}>
            {[
              ['1', 'System Architecture'],
              ['2', 'Tech Stack'],
              ['3', 'Database Schema'],
              ['4', 'API Endpoint Reference'],
              ['5', 'AI Features'],
              ['6', 'Stubs & Production Roadmap'],
              ['7', 'Security & Deployment'],
            ].map(([n, t]) => (
              <div key={n} style={{ fontSize: '0.83rem', color: '#475569', display: 'flex', gap: '0.5rem' }}>
                <span style={{ color: '#a5b4fc', fontWeight: 700, minWidth: '1.2rem' }}>{n}.</span>
                {t}
              </div>
            ))}
          </div>
        </div>

        {/* ═══════════════════════════════
            1. SYSTEM ARCHITECTURE
        ═══════════════════════════════ */}
        <SectionHeader num="01" title="System Architecture" subtitle="Monorepo structure, runtime topology, and component responsibilities" />

        <SubSection title="Repository Structure">
          <pre style={{ background: '#0f172a', color: '#94a3b8', borderRadius: '10px', padding: '1.25rem', fontSize: '0.78rem', lineHeight: 1.8, overflowX: 'auto', fontFamily: 'monospace' }}>{`Recruitment-App/
├── frontend/                    # Next.js 14 App Router
│   ├── app/
│   │   ├── (dashboard)/         # Protected role-based routes
│   │   │   ├── recruiter/       # Recruiter persona pages
│   │   │   ├── candidate/       # Candidate persona pages
│   │   │   ├── hiring-manager/  # Hiring Manager pages
│   │   │   ├── interviewer/     # Interviewer pages
│   │   │   ├── hr-admin/        # HR Admin pages (incl. docs/)
│   │   │   └── executive/       # Executive pages
│   │   └── login/               # Auth page (unprotected)
│   ├── components/
│   │   ├── layout/              # Sidebar, DashboardLayout
│   │   └── ui/                  # Logo, shared primitives
│   ├── lib/
│   │   ├── api.ts               # Axios instance + all API methods
│   │   ├── store.ts             # Zustand auth store
│   │   └── utils.ts             # cn(), getInitials(), formatters
│   └── types/                   # Shared TypeScript types
│
└── backend/                     # Express REST API
    ├── prisma/
    │   ├── schema.prisma        # 22 models, 5 enums
    │   └── seed.ts              # Demo data (6 users + assets)
    ├── src/
    │   ├── app.ts               # Express app, route mounts, CORS
    │   ├── controllers/         # 12 controller files
    │   ├── middleware/
    │   │   ├── auth.ts          # JWT verification + role guard
    │   │   └── audit.ts         # auditLog() helper
    │   └── routes/              # 14 route files
    └── .env                     # DATABASE_URL, JWT_SECRET, ANTHROPIC_API_KEY`}</pre>
        </SubSection>

        <SubSection title="Runtime Architecture Diagram">
          <pre style={{ background: '#0f172a', color: '#94a3b8', borderRadius: '10px', padding: '1.25rem', fontSize: '0.78rem', lineHeight: 2, overflowX: 'auto', fontFamily: 'monospace' }}>{`
  ┌──────────────────────────────────────────────────────────────────┐
  │  Browser                                                         │
  │  Next.js 14 (App Router, SSR off for dashboard, CSR)            │
  │  Zustand auth store · Axios API client · Tailwind CSS           │
  └────────────────────────────┬─────────────────────────────────────┘
                               │  HTTP/JSON  (Bearer JWT)
                               ▼
  ┌──────────────────────────────────────────────────────────────────┐
  │  Express 4 REST API  (Node.js + TypeScript)                      │
  │  auth middleware → RBAC role guard → controller → response       │
  │  Audit middleware writes to AuditLog on every AI action          │
  └───────────┬──────────────────────────────────────┬───────────────┘
              │  Prisma ORM (type-safe queries)       │  Anthropic SDK
              ▼                                       ▼
  ┌───────────────────────┐             ┌─────────────────────────────┐
  │  PostgreSQL 15         │             │  Claude API                 │
  │  22 models, 5 enums   │             │  Model: claude-haiku-4-5    │
  │  Full relational       │             │  13 AI endpoints            │
  └───────────────────────┘             └─────────────────────────────┘
`}</pre>
        </SubSection>

        <SubSection title="Component Responsibilities">
          <DocTable
            headers={['Component', 'Technology', 'Responsibility']}
            rows={[
              ['App Router', 'Next.js 14', 'File-based routing, layout nesting, RSC/CSR hybrid. Dashboard under (dashboard)/ layout applies sidebar + auth guard.'],
              ['Auth Guard', 'Middleware + Zustand', 'JWT stored in Zustand (memory only). Axios interceptor attaches Bearer token. 401 responses redirect to /login.'],
              ['Express API', 'Express 4 + TypeScript', 'Stateless REST API. All routes versioned under /api/. CORS locked to FRONTEND_URL env var.'],
              ['Prisma ORM', 'Prisma 5', 'Type-safe database client. Schema-first — all migrations via npx prisma db push. Seed script bootstraps demo data.'],
              ['AI Engine', 'Anthropic SDK', 'All Claude calls use claude-haiku-4-5-20251001. Structured JSON responses enforced via system prompt. 7-day caching for stable data.'],
              ['Audit Layer', 'audit.middleware.ts', 'auditLog() called from all AI controllers — never throws, so audit failures never break core flows.'],
            ]}
          />
        </SubSection>

        <div className="page-break" />

        {/* ═══════════════════════════════
            2. TECH STACK
        ═══════════════════════════════ */}
        <div style={{ marginTop: '2.5rem' }}>
          <SectionHeader num="02" title="Tech Stack" subtitle="All libraries, versions, and their roles in the platform" />

          <SubSection title="Frontend">
            <DocTable
              headers={['Technology', 'Version', 'Purpose']}
              rows={[
                ['Next.js', '14.x', 'React meta-framework. App Router for file-based routing. Pages use "use client" for interactivity.'],
                ['React', '18.x', 'UI library. Hooks-based state, Suspense for async components.'],
                ['TypeScript', '5.x', 'Full type safety across all components, hooks, and API calls.'],
                ['Tailwind CSS', '3.x', 'Utility-first CSS. Custom tokens in tailwind.config.ts (primary, slate palette). Dark mode via class strategy.'],
                ['Zustand', '4.x', 'Lightweight global state for auth (user object, token, clearAuth).'],
                ['Axios', '1.x', 'HTTP client. Pre-configured with baseURL from NEXT_PUBLIC_API_URL. Auth interceptor attaches JWT.'],
                ['Lucide React', 'latest', 'Icon library. All icons imported individually (tree-shakeable).'],
                ['clsx + tailwind-merge', 'latest', 'cn() utility for conditional class merging without conflicts.'],
              ]}
            />
          </SubSection>

          <SubSection title="Backend">
            <DocTable
              headers={['Technology', 'Version', 'Purpose']}
              rows={[
                ['Node.js', '20 LTS', 'Runtime. ESM-compatible TypeScript via ts-node / tsc build.'],
                ['Express', '4.x', 'HTTP server. Minimal, middleware-based. No framework magic — explicit route registration.'],
                ['TypeScript', '5.x', 'All controllers and routes strictly typed. Compile target: ES2020.'],
                ['Prisma ORM', '5.x', 'Schema-first ORM. schema.prisma is the single source of truth. Client auto-generated on push.'],
                ['jsonwebtoken', '9.x', 'JWT sign (login) + verify (middleware). HS256 algorithm, 24h expiry. Secret from JWT_SECRET env var.'],
                ['bcrypt', '5.x', 'Password hashing (10 salt rounds). Candidate passwords hashed on registration.'],
                ['cors', '2.x', 'CORS middleware. Allows only FRONTEND_URL origin. Credentials: true for auth cookies.'],
                ['express-rate-limit', '7.x', 'Auth route rate limiting: 100 requests per 15 minutes per IP.'],
              ]}
            />
          </SubSection>

          <SubSection title="AI Layer">
            <DocTable
              headers={['Technology', 'Detail', 'Usage']}
              rows={[
                ['Anthropic SDK', '@anthropic-ai/sdk', 'Official TypeScript SDK. anthropic.messages.create() for all LLM calls.'],
                ['Model', 'claude-haiku-4-5-20251001', 'Fast, cost-effective. Used for all 13 AI features. Max tokens: 2048 per request.'],
                ['Structured output', 'System prompt enforcement', 'System prompt instructs Claude to return only valid JSON. Controllers parse with JSON.parse() + try/catch fallback.'],
                ['Caching', 'Prisma models (7-day / 24h)', 'SkillsGraphCache, MarketInsight: 7-day TTL. successCheckedAt, authenticityCheckedAt: 24h TTL. Reduces API costs.'],
              ]}
            />
          </SubSection>

          <SubSection title="Infrastructure">
            <DocTable
              headers={['Layer', 'Technology', 'Notes']}
              rows={[
                ['Database', 'PostgreSQL 15', 'Relational. Array columns (String[]) for skills. Json columns for flexible AI output storage.'],
                ['Migrations', 'npx prisma db push', 'Dev/demo mode. For production use npx prisma migrate deploy with versioned migration files.'],
                ['Environment', '.env file', 'DATABASE_URL, JWT_SECRET, ANTHROPIC_API_KEY, FRONTEND_URL, PORT (default 3001).'],
                ['Package manager', 'npm', 'Root workspace. frontend/ and backend/ each have their own package.json.'],
              ]}
            />
          </SubSection>
        </div>

        <div className="page-break" />

        {/* ═══════════════════════════════
            3. DATABASE SCHEMA
        ═══════════════════════════════ */}
        <div style={{ marginTop: '2.5rem' }}>
          <SectionHeader num="03" title="Database Schema" subtitle="All 22 Prisma models and 5 enums — fields, types, and key relations" />

          <SubSection title="Enums">
            <DocTable
              headers={['Enum', 'Values']}
              rows={[
                ['UserRole', 'RECRUITER · CANDIDATE · HIRING_MANAGER · INTERVIEWER · HR_ADMIN · EXECUTIVE'],
                ['ApplicationStatus', 'APPLIED · SCREENING · INTERVIEW · ASSESSMENT · OFFER · HIRED · REJECTED · WITHDRAWN'],
                ['AgentTaskStatus', 'RUNNING · AWAITING_APPROVAL · COMPLETED · FAILED · CANCELLED'],
                ['AgentStepStatus', 'PENDING · RUNNING · APPROVED · REJECTED · COMPLETED'],
                ['AuditAction', 'AI_SCORE_GENERATED · AUTHENTICITY_CHECKED · SUCCESS_PREDICTED · STAGE_CHANGED · STATUS_CHANGED · OFFER_SENT · OFFER_ACCEPTED · APPLICATION_WITHDRAWN · USER_CREATED · INTERVIEW_SCHEDULED · AGENT_TASK_CREATED · AGENT_STEP_APPROVED · AGENT_STEP_REJECTED · MARKET_INTEL_GENERATED · SKILLS_INTELLIGENCE_GENERATED'],
              ]}
            />
          </SubSection>

          <SubSection title="Core Models">
            <DocTable
              headers={['Model', 'Key Fields', 'Relations']}
              rows={[
                ['User', 'id, email, passwordHash, role (UserRole), firstName, lastName, skills String[], currentRole?, yearsAtCompany?, openToMove', 'Applications (as recruiter), Candidate?, agentTasksCreated[], engagementsPerformed[]'],
                ['Candidate', 'id, userId, skills String[], yearsOfExperience, resumeText?, coverLetter?, currentTitle?, source', 'User, Applications[], engagements[]'],
                ['Job', 'id, title, department, location, salaryMin?, salaryMax?, description, requirements String[], status (DRAFT/PUBLISHED/CLOSED)', 'Applications[], Assessments[]'],
                ['Application', 'id, candidateId, jobId, status (ApplicationStatus), stage, aiScore?, authenticityScore?, authenticityFlags Json?, successScore?, successFactors Json?', 'Candidate, Job, Interviews[], Offer?, AssessmentResult?, onboarding?'],
                ['Interview', 'id, applicationId, scheduledAt, duration, type, status, feedback Json?', 'Application'],
                ['Offer', 'id, applicationId, salary, equity?, startDate, status', 'Application'],
                ['Assessment', 'id, jobId, title, questions Json[] (MCQ)', 'Job, AssessmentResults[]'],
                ['AssessmentResult', 'id, applicationId, assessmentId, score, answers Json', 'Application, Assessment'],
              ]}
            />
          </SubSection>

          <SubSection title="AI / Agent Models">
            <DocTable
              headers={['Model', 'Key Fields', 'Purpose']}
              rows={[
                ['AgentTask', 'id, createdById, intent String, status AgentTaskStatus, steps AgentStep[]', 'Tracks one end-to-end agentic hiring workflow. Each run of "Hire a X" creates one task.'],
                ['AgentStep', 'id, taskId, order Int, type String, status AgentStepStatus, input Json?, output Json?, humanNote?', 'Individual step within a task (JD_GENERATION → CANDIDATE_SCORING → OUTREACH_DRAFT → SALARY_BENCHMARK → SCHEDULE_SUGGESTION).'],
                ['AgentPersona', 'id, name, systemPrompt, domain, isDefault, createdById', 'Domain-specific Claude system prompts. Active persona injected into all agent Claude calls.'],
                ['AgentTemplate', 'id, name, description, intentTemplate, personaId?, stepConfig Json, isPublic, usageCount', 'Shareable agent workflow templates. Pre-fill intent input with placeholder substitution.'],
                ['SkillsGraphCache', 'id, skillsKey String @unique, adjacentSkills Json, transferableRoles Json, clusters Json, generatedAt', '7-day cached Claude analysis of any skills array.'],
                ['MarketInsight', 'id, role, location @@unique, talentAvailability, competingCompanies Json, avgTimeToFill, remotePossibility, trendDirection, keyInsight, generatedAt', '7-day cached labor market intelligence per role+location pair.'],
                ['AuditLog', 'id, action AuditAction, entityType, entityId, performedByRole?, aiModel?, explanation?, inputSnapshot Json?, outputSnapshot Json?, timestamp', 'Immutable audit trail for all AI decisions. Never deleted.'],
                ['UsageEvent', 'id, type String, entityId, metadata Json?, timestamp', 'Billing foundation. One record per chargeable action (HIRE_COMPLETED, AI_SCREEN, AGENT_TASK, etc.).'],
              ]}
            />
          </SubSection>

          <SubSection title="Workforce / CRM Models">
            <DocTable
              headers={['Model', 'Key Fields', 'Purpose']}
              rows={[
                ['CandidateEngagement', 'id, candidateId, type (EMAIL_SENT/NOTE_ADDED/CALL_LOGGED/SOURCED), content?, performedById', 'CRM timeline per candidate. Enables engagement history in recruiter view.'],
                ['OnboardingChecklist', 'id, applicationId @unique, items Json [{label, done, doneAt?}]', 'Onboarding progress tracker for HIRED candidates. Default 6-item checklist auto-created on first access.'],
                ['SalaryInsight', 'id, role, location, currency @@unique, minSalary, maxSalary, medianSalary, generatedAt', '30-day cached salary benchmarks.'],
                ['CareerReport', 'id, candidateId, content String, generatedAt', 'AI-generated career progression report for candidates.'],
                ['Message', 'id, fromId, toId, content, readAt?, createdAt', 'In-platform messaging between users.'],
                ['Notification', 'id, userId, type, message, read, relatedId?, createdAt', 'In-app notifications (interview scheduled, offer received, etc.).'],
              ]}
            />
          </SubSection>
        </div>

        <div className="page-break" />

        {/* ═══════════════════════════════
            4. API ENDPOINT REFERENCE
        ═══════════════════════════════ */}
        <div style={{ marginTop: '2.5rem' }}>
          <SectionHeader num="04" title="API Endpoint Reference" subtitle="All REST routes grouped by domain · Base URL: /api" />

          <SubSection title="Auth">
            <DocTable
              headers={['Method', 'Path', 'Roles', 'Description']}
              rows={[
                [<Badge color="green">POST</Badge>, '/auth/login', 'Public', 'Email + password → JWT token + user object'],
                [<Badge color="green">POST</Badge>, '/auth/register', 'Public', 'Register new user (role defaults to CANDIDATE)'],
                [<Badge color="blue">GET</Badge>, '/auth/me', 'Any auth', 'Returns current user from JWT'],
              ]}
            />
          </SubSection>

          <SubSection title="Jobs">
            <DocTable
              headers={['Method', 'Path', 'Roles', 'Description']}
              rows={[
                [<Badge color="blue">GET</Badge>, '/jobs', 'Any auth', 'List jobs (CANDIDATE sees PUBLISHED only; others see all)'],
                [<Badge color="blue">GET</Badge>, '/jobs/:id', 'Any auth', 'Single job detail with requirements'],
                [<Badge color="green">POST</Badge>, '/jobs', 'RECRUITER, HR_ADMIN', 'Create job requisition'],
                [<Badge color="amber">PATCH</Badge>, '/jobs/:id', 'RECRUITER, HR_ADMIN', 'Update job fields (title, status, salary, etc.)'],
                [<Badge color="red">DELETE</Badge>, '/jobs/:id', 'HR_ADMIN', 'Soft-delete job'],
              ]}
            />
          </SubSection>

          <SubSection title="Applications">
            <DocTable
              headers={['Method', 'Path', 'Roles', 'Description']}
              rows={[
                [<Badge color="blue">GET</Badge>, '/applications', 'RECRUITER, HR_ADMIN, HIRING_MANAGER', 'List all applications with filters (status, stage, jobId)'],
                [<Badge color="blue">GET</Badge>, '/applications/mine', 'CANDIDATE', 'Candidate\'s own applications'],
                [<Badge color="blue">GET</Badge>, '/applications/:id', 'Reviewers', 'Single application detail'],
                [<Badge color="green">POST</Badge>, '/applications', 'CANDIDATE', 'Submit application to a job'],
                [<Badge color="amber">PATCH</Badge>, '/applications/:id/stage', 'RECRUITER, HR_ADMIN', 'Move to new pipeline stage'],
                [<Badge color="amber">PATCH</Badge>, '/applications/:id/status', 'RECRUITER, HR_ADMIN', 'Change overall status'],
                [<Badge color="green">POST</Badge>, '/applications/:id/authenticity', 'Reviewers', '★ AI: Check resume authenticity (7-day cached)'],
                [<Badge color="green">POST</Badge>, '/applications/:id/success-prediction', 'Reviewers', '★ AI: Predict hire success score (24h cached)'],
                [<Badge color="green">POST</Badge>, '/applications/:id/onboarding', 'HR_ADMIN', 'Create onboarding checklist for hired candidate'],
                [<Badge color="amber">PATCH</Badge>, '/applications/:id/onboarding', 'HR_ADMIN', 'Update checklist items (toggle done/undone)'],
              ]}
            />
          </SubSection>

          <SubSection title="Candidates">
            <DocTable
              headers={['Method', 'Path', 'Roles', 'Description']}
              rows={[
                [<Badge color="blue">GET</Badge>, '/candidates', 'RECRUITER, HR_ADMIN', 'List all candidates with skills/experience'],
                [<Badge color="blue">GET</Badge>, '/candidates/me', 'CANDIDATE', 'Own candidate profile'],
                [<Badge color="blue">GET</Badge>, '/candidates/:id', 'RECRUITER, HR_ADMIN', 'Single candidate detail'],
                [<Badge color="amber">PATCH</Badge>, '/candidates/me', 'CANDIDATE', 'Update own profile (skills, resume, experience)'],
                [<Badge color="blue">GET</Badge>, '/candidates/:id/skill-fit', 'Reviewers', '★ AI: Gap analysis vs. a specific job'],
                [<Badge color="blue">GET</Badge>, '/candidates/:id/engagements', 'RECRUITER, HR_ADMIN', 'CRM engagement timeline'],
                [<Badge color="green">POST</Badge>, '/candidates/:id/engagements', 'RECRUITER, HR_ADMIN', 'Log engagement (email, note, call)'],
              ]}
            />
          </SubSection>

          <SubSection title="Agent (Agentic AI Recruiter)">
            <DocTable
              headers={['Method', 'Path', 'Roles', 'Description']}
              rows={[
                [<Badge color="green">POST</Badge>, '/agent/hire', 'RECRUITER, HR_ADMIN', '★ AI: Start a new agentic hire task from natural language intent'],
                [<Badge color="blue">GET</Badge>, '/agent/tasks', 'RECRUITER, HR_ADMIN', 'List all agent tasks (with steps)'],
                [<Badge color="blue">GET</Badge>, '/agent/tasks/:id', 'RECRUITER, HR_ADMIN', 'Single task with full step detail and outputs'],
                [<Badge color="green">POST</Badge>, '/agent/tasks/:taskId/steps/:stepId/approve', 'RECRUITER, HR_ADMIN', 'Approve step + auto-run next step'],
                [<Badge color="green">POST</Badge>, '/agent/tasks/:taskId/steps/:stepId/reject', 'RECRUITER, HR_ADMIN', 'Reject + regenerate step with optional feedback note'],
                [<Badge color="blue">GET</Badge>, '/agent/personas', 'HR_ADMIN', 'List domain personas (system prompt templates)'],
                [<Badge color="green">POST</Badge>, '/agent/personas', 'HR_ADMIN', 'Create new domain persona'],
                [<Badge color="amber">PATCH</Badge>, '/agent/personas/:id', 'HR_ADMIN', 'Update persona system prompt or set as default'],
                [<Badge color="blue">GET</Badge>, '/agent/templates', 'RECRUITER, HR_ADMIN', 'List agent workflow templates'],
                [<Badge color="green">POST</Badge>, '/agent/templates', 'RECRUITER, HR_ADMIN', 'Save current workflow as reusable template'],
              ]}
            />
          </SubSection>

          <SubSection title="Skills, Compliance, Talent Marketplace & Other">
            <DocTable
              headers={['Method', 'Path', 'Roles', 'Description']}
              rows={[
                [<Badge color="blue">GET</Badge>, '/skills/intelligence', 'Any auth', '★ AI: Adjacent skills, transferable roles, clusters for a skill set'],
                [<Badge color="blue">GET</Badge>, '/compliance/ai-decisions', 'HR_ADMIN, EXEC, RECRUITER', 'All AI decision logs with explanations'],
                [<Badge color="blue">GET</Badge>, '/compliance/bias-report', 'HR_ADMIN, EXECUTIVE', 'Conversion rates by candidate source (fairness proxy)'],
                [<Badge color="blue">GET</Badge>, '/compliance/audit-log', 'HR_ADMIN, EXECUTIVE', 'Full audit trail with filters (entityType, action, date)'],
                [<Badge color="blue">GET</Badge>, '/compliance/audit-log/export', 'HR_ADMIN', 'CSV download of full audit trail'],
                [<Badge color="blue">GET</Badge>, '/talent-marketplace', 'HR_ADMIN, HM, EXEC', '★ AI: Internal employees ranked for open roles'],
                [<Badge color="blue">GET</Badge>, '/talent-marketplace/users/:id', 'HR_ADMIN', '★ AI: Employee mobility report + reskilling plan'],
                [<Badge color="amber">PATCH</Badge>, '/talent-marketplace/users/:id', 'HR_ADMIN', 'Update employee skills/mobility profile'],
                [<Badge color="blue">GET</Badge>, '/insights/market', 'RECRUITER, HR_ADMIN', '★ AI: Labor market intelligence (availability, trend, competition)'],
                [<Badge color="blue">GET</Badge>, '/insights/salary', 'RECRUITER, HR_ADMIN, HM', '★ AI: Salary benchmarks for a role+location'],
                [<Badge color="blue">GET</Badge>, '/billing/usage', 'HR_ADMIN, EXECUTIVE', 'Usage event summary by type (billing foundation)'],
                [<Badge color="slate">501</Badge>, '/webhooks/whatsapp, /telegram, /sms', '—', 'Stub: Conversational recruiting (requires Twilio + Meta)'],
                [<Badge color="slate">501</Badge>, '/global/visa-check, /labor-law, /eor-quote', '—', 'Stub: Global hiring compliance (requires Deel / Brightmine)'],
              ]}
            />
            <Note>Routes marked ★ AI invoke the Anthropic Claude API and are subject to caching policies described in Section 5.</Note>
          </SubSection>
        </div>

        <div className="page-break" />

        {/* ═══════════════════════════════
            5. AI FEATURES
        ═══════════════════════════════ */}
        <div style={{ marginTop: '2.5rem' }}>
          <SectionHeader num="05" title="AI Features" subtitle="13 Claude-powered capabilities — endpoints, prompts, caching, and audit integration" />

          <Note>All AI calls use model <strong>claude-haiku-4-5-20251001</strong>. Structured JSON output is enforced via a system prompt instruction: "Respond only with valid JSON matching the schema below". Controllers parse with JSON.parse() wrapped in try/catch — on parse failure, a safe fallback is returned and the error logged.</Note>

          <div style={{ marginTop: '1.25rem' }}>
            <AiFeatureCard
              num={1}
              name="Agentic AI Recruiter"
              endpoint="/agent/hire"
              method="POST"
              model="claude-haiku-4-5"
              promptSummary="Intent parsing → extracts role, seniority, location, timeline. Then sequential steps: JD_GENERATION (full job description), CANDIDATE_SCORING (rank DB candidates against requirements), OUTREACH_DRAFT (personalised emails per shortlisted candidate), SALARY_BENCHMARK (market range for role+location), SCHEDULE_SUGGESTION (3 available interview slots from calendar)."
              cache="No cache — each task is unique. Agent task + steps persisted to DB."
              audit="AGENT_TASK_CREATED · AGENT_STEP_APPROVED · AGENT_STEP_REJECTED"
            />

            <AiFeatureCard
              num={2}
              name="AI Authenticity Score"
              endpoint="/applications/:id/authenticity"
              method="POST"
              model="claude-haiku-4-5"
              promptSummary="Analyses resume text + cover letter for: (1) keyword stuffing matching exact JD, (2) uniform AI-like sentence structure, (3) experience claims inconsistent with years, (4) unverifiable portfolio/GitHub mentions, (5) employment date gaps or overlaps. Returns score (0–100), flags[], verdict (LIKELY_AUTHENTIC | MIXED_SIGNALS | HIGH_RISK), summary."
              cache="7-day cache via authenticityCheckedAt on Application model."
              audit="AUTHENTICITY_CHECKED"
            />

            <AiFeatureCard
              num={3}
              name="Skills Intelligence Graph"
              endpoint="/skills/intelligence"
              method="GET"
              model="claude-haiku-4-5"
              promptSummary="Given a skills array, returns: adjacentSkills (top 8 skills the person likely knows or can learn quickly, with confidence 0–1 + rationale), transferableRoles (top 5 roles this skillset can transition to, with fitScore 0–100), clusters (named skill groupings e.g. 'Frontend Stack', 'DevOps Tools')."
              cache="7-day cache via SkillsGraphCache model keyed on sorted skills JSON."
              audit="SKILLS_INTELLIGENCE_GENERATED"
            />

            <AiFeatureCard
              num={4}
              name="Predictive Hiring Success Engine"
              endpoint="/applications/:id/success-prediction"
              method="POST"
              model="claude-haiku-4-5"
              promptSummary="Given candidate profile, job requirements, assessment score, interview feedback, and historical HIRED applications from the same department, predicts: successScore (0–100), positive factors (what strongly aligns), risk factors (what might cause failure), recommendation (STRONG_HIRE | HIRE | CONDITIONAL | PASS)."
              cache="24h cache via successCheckedAt on Application model."
              audit="SUCCESS_PREDICTED"
            />

            <AiFeatureCard
              num={5}
              name="AI Match Score"
              endpoint="Computed on application create"
              method="POST"
              model="claude-haiku-4-5"
              promptSummary="On application submission, Claude scores the candidate's skills + experience against the job's requirements. Returns aiScore (0–100) stored directly on the Application. Used in pipeline ranking and shortlisting."
              cache="Computed once on submission. Re-scored if job requirements change."
              audit="AI_SCORE_GENERATED"
            />

            <AiFeatureCard
              num={6}
              name="Labor Market Intelligence"
              endpoint="/insights/market"
              method="GET"
              model="claude-haiku-4-5"
              promptSummary="For a given role + location, Claude returns: talentAvailability (HIGH/MEDIUM/LOW), competingCompanies (top 5 names hiring for this role), avgTimeToFill (days), remotePossibility (%), trendDirection (GROWING/STABLE/DECLINING), keyInsight (2-sentence executive summary)."
              cache="7-day cache via MarketInsight model @@unique([role, location])."
              audit="MARKET_INTEL_GENERATED"
            />

            <AiFeatureCard
              num={7}
              name="Salary Benchmarking"
              endpoint="/insights/salary"
              method="GET"
              model="claude-haiku-4-5"
              promptSummary="For a role + location + currency, Claude returns: minSalary, maxSalary, medianSalary, currency, benchmarkNotes (market context). Used in JD creation and offer letter generation."
              cache="30-day cache via SalaryInsight model @@unique([role, location, currency])."
              audit="Not audited separately (included in agent step output when run via agent)."
            />

            <AiFeatureCard
              num={8}
              name="AI Career Coach"
              endpoint="/candidates/me/coach"
              method="POST"
              model="claude-haiku-4-5"
              promptSummary="Candidate sends a message to the AI coach. Claude responds as a career mentor with context of the candidate's profile (skills, experience, applications). Conversational — each message includes the last 5 exchanges as context window."
              cache="No cache — conversational. Messages stored in Message model."
              audit="Not separately audited (candidate-facing, non-hiring-decision)."
            />

            <AiFeatureCard
              num={9}
              name="Resume Enhancement"
              endpoint="/candidates/me/resume-enhance"
              method="POST"
              model="claude-haiku-4-5"
              promptSummary="Given candidate's current resume text + a target job description, Claude rewrites/enhances the resume to better match the role while preserving accuracy. Returns enhanced text + a list of specific improvements made."
              cache="No cache — on-demand."
              audit="Not separately audited."
            />

            <AiFeatureCard
              num={10}
              name="Learning Path Generator"
              endpoint="/candidates/me/learning-path"
              method="GET"
              model="claude-haiku-4-5"
              promptSummary="Analyses candidate's current skills vs. their stated target role. Returns a structured 3-phase learning path: Phase 1 (quick wins, 1–4 weeks), Phase 2 (core skills, 1–3 months), Phase 3 (advanced/specialisation, 3–6 months). Each phase has specific resources."
              cache="7-day cache keyed on skills + targetRole."
              audit="Not separately audited."
            />

            <AiFeatureCard
              num={11}
              name="Internal Talent Marketplace"
              endpoint="/talent-marketplace"
              method="GET"
              model="claude-haiku-4-5"
              promptSummary="For each PUBLISHED job, Claude ranks internal employees (Users with skills data) by skill overlap and growth potential. Returns ranked list with: overlapScore, rationale, reskillingGap (skills to acquire), estimatedRampTime. Also generates per-employee mobility reports with top 3 transition paths."
              cache="No cache — depends on current job postings and employee profiles."
              audit="Not separately audited (HR Admin operational tool, not a hiring decision)."
            />

            <AiFeatureCard
              num={12}
              name="Interview Intelligence"
              endpoint="/interviews/:id/feedback-analysis"
              method="POST"
              model="claude-haiku-4-5"
              promptSummary="Analyses structured interview feedback across multiple interviewers. Scores candidate on: technical depth, communication, behavioural competencies, confidence, and cultural fit. Detects consistency vs. divergence between interviewer opinions. Returns aggregate recommendation."
              cache="Computed on demand per interview."
              audit="AI_SCORE_GENERATED (via interview feedback action)."
            />

            <AiFeatureCard
              num={13}
              name="AI Career Report"
              endpoint="/candidates/me/career-report"
              method="POST"
              model="claude-haiku-4-5"
              promptSummary="Generates a comprehensive career progression report for the candidate: current strengths, skill trajectory, market positioning, 6/12/24-month growth roadmap, and top 3 recommended next roles. Stored in CareerReport model."
              cache="Stored per candidate. Regenerated on request."
              audit="Not separately audited."
            />
          </div>
        </div>

        <div className="page-break" />

        {/* ═══════════════════════════════
            6. STUBS & PRODUCTION ROADMAP
        ═══════════════════════════════ */}
        <div style={{ marginTop: '2.5rem' }}>
          <SectionHeader num="06" title="Stubs & Production Roadmap" subtitle="Features that are architecturally defined but require external service integration to go live" />

          <div style={{ background: '#fffbeb', border: '1px solid #fcd34d', borderRadius: '10px', padding: '1rem 1.25rem', marginBottom: '1.5rem', fontSize: '0.83rem', color: '#92400e' }}>
            <strong>⚠ Stub Behaviour:</strong> All stub routes return <Code>HTTP 501 Not Implemented</Code> with a JSON body containing <Code>stub: true</Code>, <Code>requiredIntegrations[]</Code>, and a <Code>documentation</Code> URL. The frontend displays "Not connected" tiles for these features in the Settings → Integrations tab. No external API keys are needed to run the platform — stubs fail gracefully.
          </div>

          <StubCard
            num={6}
            name="Conversational Recruiting (WhatsApp / SMS / Telegram)"
            endpoints={['POST /api/webhooks/whatsapp', 'POST /api/webhooks/telegram', 'POST /api/webhooks/sms']}
            services={[
              { name: 'Meta WhatsApp Business API (WABA)' },
              { name: 'Twilio Programmable Messaging (SMS + WhatsApp fallback)' },
              { name: 'Telegram Bot API (@BotFather token)' },
            ]}
            steps={[
              'Apply for and get approved for a Meta WhatsApp Business Account (WABA) — approval takes 1–5 business days.',
              'Create a Twilio account, purchase a phone number, configure the messaging webhook URL to point to POST /api/webhooks/sms.',
              'For WhatsApp: configure Twilio WhatsApp Sandbox or use Meta WABA direct — set webhook URL to POST /api/webhooks/whatsapp.',
              'Add TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_PHONE, META_WABA_TOKEN to .env.',
              'Replace stub handler with message parsing logic: extract candidateId from incoming number, route message to AI coach context, reply via Twilio SDK.',
              'For Telegram: register bot with @BotFather → get token → set webhook URL to POST /api/webhooks/telegram. Install telegraf npm package.',
              'Add conversation state management (Redis or DB table) to maintain multi-turn context per phone number.',
              'Test with Twilio sandbox numbers before going live. Add rate limiting (1 msg/sec per candidate).',
            ]}
            effort="2–3 weeks"
          />

          <StubCard
            num={12}
            name="Global Hiring & Compliance Stack"
            endpoints={['POST /api/global/visa-check', 'POST /api/global/labor-law', 'POST /api/global/eor-quote', 'GET /api/global/currency-salary']}
            services={[
              { name: 'Deel API — Employer of Record (EOR) quotes and contracts' },
              { name: 'Brightmine / XpertHR API — labor law and HR compliance data' },
              { name: 'ImmigrationDirect or Fragomen API — visa eligibility checks' },
              { name: 'Open Exchange Rates API — currency conversion (free tier available)' },
            ]}
            steps={[
              'Create Deel developer account → generate API key → store as DEEL_API_KEY in .env. Implement eor-quote endpoint using Deel\'s /eor/quotes endpoint.',
              'Subscribe to Brightmine XpertHR API → get subscription key → implement labor-law endpoint returning jurisdiction-specific HR rules.',
              'Contact ImmigrationDirect or Fragomen for API access (enterprise contract) → implement visa-check endpoint returning eligibility + required documents.',
              'Register at openexchangerates.org for free API key → implement currency-salary using /latest.json endpoint for real-time FX rates.',
              'Add all keys to .env: DEEL_API_KEY, BRIGHTMINE_KEY, IMMIGRATION_API_KEY, OPEN_EXCHANGE_KEY.',
              'Replace each stub handler with actual API client call, add error handling for API downtime (return cached last-known values).',
              'For visa-check: add passport nationality + destination country to the request body schema.',
              'Run end-to-end test for each integration using sandbox/test credentials before enabling in production.',
            ]}
            effort="1–2 weeks per integration"
          />

          <StubCard
            num={13}
            name="Vertical AI Domain Models"
            endpoints={['GET /api/agent/personas', 'POST /api/agent/personas', 'PATCH /api/agent/personas/:id']}
            services={[
              { name: 'No external services needed — domain prompts are self-contained' },
              { name: 'Optional: Anthropic Workbench for prompt testing and evaluation' },
            ]}
            steps={[
              'The AgentPersona model is already in the database. Default personas seeded: Generic, Healthcare, SAP/ERP, Cybersecurity, Engineering/Tech, Blue Collar.',
              'To productionise: Write domain-specific system prompts for each vertical (e.g. Healthcare: "You are a medical recruiter. Prioritise clinical licensure, specialisation, and hospital system experience...").',
              'Test each persona\'s JD output and candidate scoring against 10–20 real examples from that domain. Iterate on the system prompt until quality is consistent.',
              'Build an evaluation harness: submit 5 test intents per domain, compare output with known-good JDs, score on completeness + accuracy.',
              'Add "persona selector" UI in the AI Recruiter page — allow recruiters to pick a domain before starting a task.',
              'Consider fine-tuning a Claude model variant via Anthropic\'s fine-tuning API (when available) with domain-specific training data for highest quality.',
              'Track persona usage via AgentTemplate.usageCount to identify which domains are most used.',
            ]}
            effort="1 week per domain vertical"
          />

          <StubCard
            num={14}
            name="Outcome-Based Pricing (Stripe Billing)"
            endpoints={['GET /api/billing/usage']}
            services={[
              { name: 'Stripe — Billing, Metered Usage, and Webhook processing' },
              { name: 'Stripe Dashboard — product and pricing configuration' },
            ]}
            steps={[
              'UsageEvent records are already being emitted from all controllers (HIRE_COMPLETED, INTERVIEW_CONDUCTED, AI_SCREEN, AGENT_TASK, ASSESSMENT_TAKEN). The data foundation is ready.',
              'Create a Stripe account → create Products and Prices for each UsageEvent type (e.g. $50 per HIRE_COMPLETED, $5 per AGENT_TASK).',
              'Add STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET to .env. Install stripe npm package.',
              'Implement a billing sync job (cron or webhook-triggered): group UsageEvents by customer → submit usage records to Stripe Metered Billing API.',
              'Create Stripe Customer records for each tenant/organisation on signup. Store stripeCustomerId on the User/Organisation model.',
              'Add a Stripe webhook handler at POST /api/billing/webhook to process: invoice.payment_succeeded, customer.subscription.deleted (for dunning), invoice.payment_failed.',
              'Build billing UI: GET /api/billing/usage already returns summary. Add a Billing page in HR Admin showing current month usage + projected invoice.',
              'Add payment method collection flow (Stripe.js Elements or Payment Link) during onboarding.',
            ]}
            effort="3–4 weeks"
          />

          <StubCard
            num={15}
            name="Embedded AI Recruiter Agent Marketplace"
            endpoints={['GET /api/agent/templates', 'POST /api/agent/templates']}
            services={[
              { name: 'No external services needed — all in-stack' },
            ]}
            steps={[
              'AgentTemplate model already exists. Basic create/list endpoints are live.',
              'Add template versioning: version Int field on AgentTemplate. On update, create a new record rather than overwrite — preserve history.',
              'Add visibility controls: isPublic Boolean (already on model) — public templates appear in the global gallery; private templates are org-only.',
              'Build the template gallery UI in recruiter/agent/page.tsx: grid of template cards with name, description, domain badge, usageCount, "Use Template" button.',
              '"Use Template" pre-fills the intent textarea using intentTemplate with {role}, {location}, {days} placeholder substitution.',
              'Add template rating system: AgentTemplateRating model (userId, templateId, rating 1–5, comment).',
              'Add usage analytics endpoint: GET /api/agent/templates/:id/analytics — returns usage over time, approval rates, avg steps completed.',
              'For marketplace tier: allow third-party recruiters to publish templates (gated by HR_ADMIN approval). Add approved Boolean field.',
            ]}
            effort="1–2 weeks"
          />
        </div>

        {/* ═══════════════════════════════
            7. SECURITY & DEPLOYMENT
        ═══════════════════════════════ */}
        <div style={{ marginTop: '2.5rem' }}>
          <SectionHeader num="07" title="Security & Deployment" subtitle="Auth model, RBAC, env vars, and deployment checklist" />

          <SubSection title="Authentication & Authorisation">
            <DocTable
              headers={['Concern', 'Implementation']}
              rows={[
                ['Token type', 'JWT (HS256). Signed with JWT_SECRET. Payload: { userId, role, email }. Expiry: 24 hours.'],
                ['Token storage', 'Zustand in-memory store (frontend). Not persisted to localStorage — clears on page refresh (intentional for security).'],
                ['API auth', 'Authorization: Bearer <token> header. auth.middleware.ts verifies signature and extracts user. 401 on invalid/expired token.'],
                ['RBAC', 'requireRole(...roles) middleware applied per-route. Roles: RECRUITER, CANDIDATE, HIRING_MANAGER, INTERVIEWER, HR_ADMIN, EXECUTIVE.'],
                ['Password hashing', 'bcrypt with 10 salt rounds. Plaintext passwords never stored or logged.'],
                ['Rate limiting', 'express-rate-limit on /auth/login and /auth/register: 100 requests per 15 minutes per IP. Returns 429 with Retry-After header.'],
              ]}
            />
          </SubSection>

          <SubSection title="Environment Variables">
            <DocTable
              headers={['Variable', 'Required', 'Description']}
              rows={[
                ['DATABASE_URL', 'Yes', 'PostgreSQL connection string. Format: postgresql://user:pass@host:5432/dbname'],
                ['JWT_SECRET', 'Yes', 'At least 32 random characters. Used to sign and verify all JWTs. Rotate to invalidate all sessions.'],
                ['ANTHROPIC_API_KEY', 'Yes', 'Anthropic API key from console.anthropic.com. Prefix: sk-ant-...'],
                ['FRONTEND_URL', 'Yes', 'CORS allowed origin. E.g. http://localhost:3000 (dev) or https://talentos.yourco.com (prod).'],
                ['PORT', 'No', 'Express server port. Defaults to 3001 if not set.'],
                ['NEXT_PUBLIC_API_URL', 'Yes (frontend)', 'Backend API base URL. E.g. http://localhost:3001/api. Must be accessible from the browser.'],
              ]}
            />
          </SubSection>

          <SubSection title="Deployment Checklist">
            <div style={{ border: '1px solid #e2e8f0', borderRadius: '10px', overflow: 'hidden' }}>
              {[
                { step: '1', label: 'Install dependencies', cmd: 'cd backend && npm install && cd ../frontend && npm install' },
                { step: '2', label: 'Set environment variables', cmd: 'Copy .env.example to .env, fill all required values' },
                { step: '3', label: 'Run database migrations', cmd: 'cd backend && npx prisma db push' },
                { step: '4', label: 'Seed demo data (optional)', cmd: 'cd backend && npx ts-node prisma/seed.ts' },
                { step: '5', label: 'TypeScript compile check', cmd: 'cd backend && npx tsc --noEmit' },
                { step: '6', label: 'Start backend', cmd: 'cd backend && npm run dev  (or npm run build && npm start)' },
                { step: '7', label: 'Start frontend', cmd: 'cd frontend && npm run dev  (or npm run build && npm start)' },
                { step: '8', label: 'Health check', cmd: 'curl http://localhost:3001/api/health → should return { status: "ok" }' },
                { step: '9', label: 'Verify AI feature', cmd: 'Log in as recruiter → AI Recruiter → type a hire intent → confirm agent creates task' },
              ].map((item, i) => (
                <div key={item.step} style={{ display: 'flex', alignItems: 'center', gap: '1rem', padding: '0.75rem 1rem', borderBottom: i < 8 ? '1px solid #f1f5f9' : 'none', background: i % 2 === 0 ? '#fff' : '#fafafa' }}>
                  <span style={{ width: '1.5rem', height: '1.5rem', background: '#1a5272', color: '#fff', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.7rem', fontWeight: 700, flexShrink: 0 }}>{item.step}</span>
                  <span style={{ fontSize: '0.83rem', fontWeight: 600, color: '#334155', minWidth: '12rem' }}>{item.label}</span>
                  <code style={{ fontSize: '0.75rem', fontFamily: 'monospace', color: '#1a5272', background: '#d9eef6', padding: '0.15rem 0.5rem', borderRadius: '4px' }}>{item.cmd}</code>
                </div>
              ))}
            </div>
          </SubSection>

          <SubSection title="Production Hardening (Pre-Launch)">
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.875rem', marginTop: '0.5rem' }}>
              {[
                { title: 'Switch to prisma migrate', desc: 'Replace npx prisma db push with npx prisma migrate deploy for versioned, reversible migrations in production.' },
                { title: 'Add HTTPS', desc: 'Terminate TLS at load balancer or use a reverse proxy (nginx/Caddy). Never expose Express directly on port 80.' },
                { title: 'JWT RS256', desc: 'Upgrade from HS256 to RS256 for production — private key signs tokens, public key verifies. Rotate private key on compromise without redeploying.' },
                { title: 'Secrets management', desc: 'Move secrets from .env to a vault (AWS Secrets Manager, Doppler, or Infisical). Never commit .env to version control.' },
                { title: 'Logging & monitoring', desc: 'Add structured logging (pino / winston) with request IDs. Ship to Datadog or Grafana Loki. Alert on 5xx rates and Claude API timeouts.' },
                { title: 'GDPR erasure endpoint', desc: 'Implement DELETE /api/candidates/me that hard-deletes all PII. Required by EU AI Act checklist item currently marked PENDING.' },
              ].map((item) => (
                <div key={item.title} style={{ border: '1px solid #e2e8f0', borderRadius: '8px', padding: '0.875rem', background: '#fff' }}>
                  <p style={{ fontSize: '0.83rem', fontWeight: 700, color: '#1e293b', marginBottom: '0.375rem' }}>{item.title}</p>
                  <p style={{ fontSize: '0.78rem', color: '#64748b', lineHeight: 1.5 }}>{item.desc}</p>
                </div>
              ))}
            </div>
          </SubSection>
        </div>

        {/* Footer */}
        <div style={{ marginTop: '3rem', paddingTop: '1.5rem', borderTop: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
          <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>RecRoot Technical Design Document · Internal · HR Admin Only · v1.0 · May 2025</span>
          <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>Do not distribute externally</span>
        </div>

      </div>
    </>
  );
}
