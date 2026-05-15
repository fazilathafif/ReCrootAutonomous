'use client';

import { useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';

// ── Screen Mockup Components ────────────────────────────────────────────────

function MockSidebar({ items, active }: { items: string[]; active: string }) {
  return (
    <div style={{ width: 160, background: '#f8fafc', borderRight: '1px solid #e2e8f0', padding: '12px 8px', fontSize: 11, color: '#64748b' }}>
      <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 12, paddingLeft: 8 }}>
        <span style={{ color: '#1a5272' }}>Rec</span><span style={{ color: '#5aab35' }}>Root</span>
      </div>
      {items.map((item) => (
        <div key={item} style={{
          padding: '6px 8px', borderRadius: 8, marginBottom: 2,
          background: item === active ? '#d9eef6' : 'transparent',
          color: item === active ? '#1a5272' : '#475569',
          fontWeight: item === active ? 600 : 400,
        }}>{item}</div>
      ))}
    </div>
  );
}

function MockScreen({ title, sidebar, active, children }: {
  title: string; sidebar: string[]; active: string; children: React.ReactNode;
}) {
  return (
    <div style={{ border: '1px solid #e2e8f0', borderRadius: 12, overflow: 'hidden', margin: '16px 0', boxShadow: '0 1px 3px rgba(0,0,0,0.06)' }}>
      {/* Browser chrome */}
      <div style={{ background: '#f1f5f9', borderBottom: '1px solid #e2e8f0', padding: '6px 12px', display: 'flex', alignItems: 'center', gap: 8 }}>
        <div style={{ display: 'flex', gap: 5 }}>
          {['#ff5f57', '#febc2e', '#28c840'].map((c) => (
            <div key={c} style={{ width: 10, height: 10, borderRadius: '50%', background: c }} />
          ))}
        </div>
        <div style={{ flex: 1, background: 'white', borderRadius: 6, padding: '3px 10px', fontSize: 11, color: '#94a3b8', border: '1px solid #e2e8f0' }}>
          talentos.app/{title.toLowerCase().replace(/\s/g, '-')}
        </div>
      </div>
      <div style={{ display: 'flex', minHeight: 240 }}>
        <MockSidebar items={sidebar} active={active} />
        <div style={{ flex: 1, padding: 20, background: 'white', fontSize: 12, color: '#334155', overflow: 'auto' }}>
          {children}
        </div>
      </div>
    </div>
  );
}

function Chip({ label, color = '#1a5272' }: { label: string; color?: string }) {
  return (
    <span style={{ display: 'inline-block', padding: '2px 8px', borderRadius: 20, fontSize: 10, fontWeight: 600, background: color + '15', color, border: `1px solid ${color}30`, marginRight: 4 }}>
      {label}
    </span>
  );
}

function KpiCard({ label, value, color = '#1a5272' }: { label: string; value: string | number; color?: string }) {
  return (
    <div style={{ background: 'white', border: '1px solid #e2e8f0', borderRadius: 10, padding: '12px 16px', minWidth: 100 }}>
      <div style={{ fontSize: 10, color: '#94a3b8', marginBottom: 4 }}>{label}</div>
      <div style={{ fontSize: 20, fontWeight: 700, color }}>{value}</div>
    </div>
  );
}

function TableRow({ cells }: { cells: string[] }) {
  return (
    <tr>
      {cells.map((c, i) => (
        <td key={i} style={{ padding: '6px 10px', borderBottom: '1px solid #f1f5f9', fontSize: 11, color: '#475569' }}>{c}</td>
      ))}
    </tr>
  );
}

function MockTable({ headers, rows }: { headers: string[]; rows: string[][] }) {
  return (
    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11 }}>
      <thead>
        <tr style={{ background: '#f8fafc' }}>
          {headers.map((h) => (
            <th key={h} style={{ padding: '6px 10px', textAlign: 'left', fontSize: 10, fontWeight: 600, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: '1px solid #e2e8f0' }}>{h}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, i) => <TableRow key={i} cells={row} />)}
      </tbody>
    </table>
  );
}

function StepFlow({ steps }: { steps: { n: number; title: string; desc: string }[] }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, margin: '12px 0' }}>
      {steps.map((s) => (
        <div key={s.n} style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
          <div style={{ width: 24, height: 24, borderRadius: '50%', background: '#1a5272', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 700, flexShrink: 0, marginTop: 1 }}>{s.n}</div>
          <div>
            <div style={{ fontSize: 13, fontWeight: 600, color: '#1e293b' }}>{s.title}</div>
            <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>{s.desc}</div>
          </div>
        </div>
      ))}
    </div>
  );
}

function SectionHeader({ n, title, subtitle, color = '#1a5272' }: { n: string; title: string; subtitle: string; color?: string }) {
  return (
    <div style={{ borderLeft: `4px solid ${color}`, paddingLeft: 16, margin: '32px 0 16px' }}>
      <div style={{ fontSize: 11, color, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.1em' }}>Section {n}</div>
      <h2 style={{ margin: '4px 0 0', fontSize: 22, fontWeight: 800, color: '#0f172a' }}>{title}</h2>
      <p style={{ margin: '4px 0 0', fontSize: 13, color: '#64748b' }}>{subtitle}</p>
    </div>
  );
}

function SubSection({ title }: { title: string }) {
  return <h3 style={{ fontSize: 16, fontWeight: 700, color: '#1e293b', margin: '24px 0 8px', paddingBottom: 6, borderBottom: '1px solid #f1f5f9' }}>{title}</h3>;
}

function Note({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 8, padding: '10px 14px', margin: '12px 0', fontSize: 12, color: '#166534' }}>
      <strong>💡 Tip:</strong> {children}
    </div>
  );
}

function Warning({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 8, padding: '10px 14px', margin: '12px 0', fontSize: 12, color: '#92400e' }}>
      <strong>⚠️ Note:</strong> {children}
    </div>
  );
}

function AiBadge({ label }: { label: string }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '2px 8px', borderRadius: 20, fontSize: 10, fontWeight: 700, background: 'linear-gradient(135deg, #1a527215, #5aab3515)', color: '#1a5272', border: '1px solid #1a527230', marginLeft: 8 }}>
      ✦ AI {label}
    </span>
  );
}

// ── Print trigger ────────────────────────────────────────────────────────────

function PrintTrigger() {
  const params = useSearchParams();
  useEffect(() => {
    if (params.get('print') === '1') {
      setTimeout(() => window.print(), 800);
    }
  }, [params]);
  return null;
}

// ── Main Document ────────────────────────────────────────────────────────────

export default function UserGuidePage() {
  const CANDIDATE_NAV = ['Dashboard', 'Browse Jobs', 'My Applications', 'Interviews', 'Assessments', 'Skills Map', 'Learning Path', 'AI Coach', 'Profile'];
  const RECRUITER_NAV = ['Dashboard', 'AI Recruiter', 'Requisitions', 'Pipeline', 'Candidates', 'Interviews', 'Offers', 'Analytics', 'Assessments'];
  const HM_NAV = ['Dashboard', 'Approvals', 'Candidates', 'Interviews', 'Analytics'];
  const IV_NAV = ['Dashboard', 'My Interviews', 'Feedback'];
  const HRADMIN_NAV = ['Dashboard', 'Users', 'Applications', 'Requisitions', 'Talent Marketplace', 'Onboarding', 'Compliance', 'Documentation', 'Settings'];
  const EXEC_NAV = ['Dashboard', 'Analytics', 'Workforce Plan', 'Market Intel'];

  return (
    <>
      <Suspense fallback={null}><PrintTrigger /></Suspense>
      <div style={{ fontFamily: 'system-ui, -apple-system, sans-serif', color: '#0f172a', maxWidth: 960, margin: '0 auto', padding: '0 24px 80px' }}>

        {/* Print stylesheet */}
        <style>{`
          @media print {
            body { margin: 0; font-size: 11pt; }
            .no-print { display: none !important; }
            h1, h2, h3 { page-break-after: avoid; }
            .page-break { page-break-before: always; }
          }
          @page { margin: 20mm 15mm; }
        `}</style>

        {/* Actions bar */}
        <div className="no-print" style={{ position: 'sticky', top: 0, background: 'white', borderBottom: '1px solid #e2e8f0', padding: '10px 0', marginBottom: 24, display: 'flex', gap: 8, zIndex: 10 }}>
          <button onClick={() => window.print()} style={{ padding: '6px 14px', background: '#1a5272', color: 'white', border: 'none', borderRadius: 8, fontSize: 12, fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6 }}>
            🖨️ Print / Save PDF
          </button>
          <button onClick={() => window.history.back()} style={{ padding: '6px 14px', background: '#f1f5f9', color: '#475569', border: 'none', borderRadius: 8, fontSize: 12, cursor: 'pointer' }}>
            ← Back
          </button>
          <span style={{ marginLeft: 'auto', fontSize: 11, color: '#94a3b8', alignSelf: 'center' }}>🔒 HR Admin only · RecRoot Internal Documentation</span>
        </div>

        {/* Cover */}
        <div style={{ textAlign: 'center', padding: '40px 0 32px', borderBottom: '1px solid #e2e8f0', marginBottom: 40 }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 64, height: 64, borderRadius: 20, background: 'linear-gradient(135deg, #1a5272, #1e6e94)', marginBottom: 16 }}>
            <span style={{ fontSize: 32 }}>🌱</span>
          </div>
          <h1 style={{ fontSize: 36, fontWeight: 900, margin: '0 0 8px', background: 'linear-gradient(135deg, #1a5272, #5aab35)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
            RecRoot User Guide
          </h1>
          <p style={{ fontSize: 15, color: '#64748b', margin: '0 0 4px' }}>Complete guide for all platform roles — Candidate · Recruiter · Hiring Manager · Interviewer · HR Admin · Executive</p>
          <p style={{ fontSize: 12, color: '#94a3b8' }}>Version 2.0 · May 2026 · Internal — HR Admin Access Only</p>
        </div>

        {/* Table of Contents */}
        <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 12, padding: '20px 24px', marginBottom: 40 }}>
          <h2 style={{ fontSize: 14, fontWeight: 700, color: '#475569', margin: '0 0 12px', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Contents</h2>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px 24px' }}>
            {[
              ['1', 'Getting Started — Login & Navigation'],
              ['2', 'Candidate — Job Search & Applications'],
              ['3', 'Recruiter — Full Hiring Workflow'],
              ['4', 'Hiring Manager — Approvals & Insights'],
              ['5', 'Interviewer — Scheduling & Feedback'],
              ['6', 'HR Admin — Platform Administration'],
              ['7', 'Executive — Analytics & Market Intel'],
              ['8', 'AI Features Reference'],
            ].map(([n, t]) => (
              <div key={n} style={{ fontSize: 13, color: '#334155', padding: '3px 0' }}>
                <span style={{ color: '#1a5272', fontWeight: 700, marginRight: 8 }}>{n}</span>{t}
              </div>
            ))}
          </div>
        </div>

        {/* ─── Section 1: Getting Started ─────────────────────────────────────────── */}
        <SectionHeader n="1" title="Getting Started" subtitle="Login, navigation, and role overview" color="#0ea5e9" />

        <SubSection title="1.1 Logging In" />
        <p style={{ fontSize: 13, color: '#475569', lineHeight: 1.7 }}>
          Navigate to <code style={{ background: '#f1f5f9', padding: '1px 6px', borderRadius: 4, fontSize: 12 }}>talentos.app/login</code> and enter your email and password.
          Upon successful authentication you are redirected to your role-specific dashboard automatically.
          The platform issues a short-lived JWT access token (15 min) with automatic silent refresh via a refresh token stored in localStorage.
        </p>
        <MockScreen title="Login" sidebar={['Login']} active="Login">
          <div style={{ maxWidth: 360, margin: '0 auto', paddingTop: 20 }}>
            <div style={{ textAlign: 'center', marginBottom: 20 }}>
              <div style={{ fontSize: 18, fontWeight: 800 }}>
                <span style={{ color: '#1a5272' }}>Rec</span><span style={{ color: '#5aab35' }}>Root</span>
              </div>
              <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>Sign in to your account</div>
            </div>
            {[['Email address', 'jane@company.com'], ['Password', '••••••••••']].map(([l, p]) => (
              <div key={l} style={{ marginBottom: 12 }}>
                <div style={{ fontSize: 11, fontWeight: 600, color: '#374151', marginBottom: 4 }}>{l}</div>
                <div style={{ border: '1px solid #d1d5db', borderRadius: 8, padding: '8px 12px', fontSize: 11, color: '#9ca3af' }}>{p}</div>
              </div>
            ))}
            <div style={{ background: '#1a5272', color: 'white', textAlign: 'center', padding: '9px', borderRadius: 8, fontSize: 12, fontWeight: 600, marginTop: 16 }}>Sign In</div>
          </div>
        </MockScreen>

        <SubSection title="1.2 Role-Based Navigation" />
        <p style={{ fontSize: 13, color: '#475569', lineHeight: 1.7, marginBottom: 12 }}>
          Every role has a dedicated sidebar with context-appropriate navigation. The sidebar is always visible on desktop
          and collapses on mobile. Your name and role appear at the top of the sidebar.
        </p>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12, margin: '12px 0' }}>
          {[
            { role: 'CANDIDATE', color: '#059669', items: 9 },
            { role: 'RECRUITER', color: '#1a5272', items: 9 },
            { role: 'HIRING_MANAGER', color: '#0284c7', items: 5 },
            { role: 'INTERVIEWER', color: '#d97706', items: 3 },
            { role: 'HR_ADMIN', color: '#dc2626', items: 9 },
            { role: 'EXECUTIVE', color: '#1a5272', items: 4 },
          ].map((r) => (
            <div key={r.role} style={{ border: '1px solid #e2e8f0', borderRadius: 8, padding: '10px 14px' }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: r.color, marginBottom: 4 }}>{r.role}</div>
              <div style={{ fontSize: 11, color: '#64748b' }}>{r.items} navigation items</div>
            </div>
          ))}
        </div>

        {/* ─── Section 2: Candidate ──────────────────────────────────────────────── */}
        <div className="page-break" />
        <SectionHeader n="2" title="Candidate" subtitle="Job discovery, applications, assessments, and AI career tools" color="#059669" />

        <SubSection title="2.1 Dashboard" />
        <p style={{ fontSize: 13, color: '#475569', lineHeight: 1.7 }}>
          The candidate dashboard shows a quick overview of active applications, upcoming interviews, pending assessments, and AI-powered job recommendations.
        </p>
        <MockScreen title="candidate/dashboard" sidebar={CANDIDATE_NAV} active="Dashboard">
          <div style={{ fontSize: 13, fontWeight: 700, color: '#0f172a', marginBottom: 12 }}>Welcome back, Sarah 👋</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8, marginBottom: 16 }}>
            {[['Applied', '3', '#1a5272'], ['Interviews', '1', '#0284c7'], ['Assessments', '2', '#d97706'], ['Offers', '0', '#059669']].map(([l, v, c]) => (
              <KpiCard key={l as string} label={l as string} value={v as string} color={c as string} />
            ))}
          </div>
          <div style={{ fontSize: 11, fontWeight: 600, color: '#94a3b8', marginBottom: 8, textTransform: 'uppercase' }}>Recommended Jobs</div>
          {[['Senior Frontend Engineer', 'Acme Corp · £85k–105k', '92%'], ['React Developer', 'StartupXYZ · £75k–95k', '87%']].map(([t, s, m]) => (
            <div key={t as string} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 10px', background: '#f8fafc', borderRadius: 8, marginBottom: 6 }}>
              <div>
                <div style={{ fontSize: 12, fontWeight: 600 }}>{t}</div>
                <div style={{ fontSize: 10, color: '#64748b' }}>{s}</div>
              </div>
              <div style={{ fontSize: 11, fontWeight: 700, color: '#059669' }}>{m} match</div>
            </div>
          ))}
        </MockScreen>

        <SubSection title="2.2 Browse & Apply for Jobs" />
        <StepFlow steps={[
          { n: 1, title: 'Navigate to Browse Jobs', desc: 'Click "Browse Jobs" in the sidebar. Jobs are listed with title, company, location, salary range, and AI match score.' },
          { n: 2, title: 'Filter & Search', desc: 'Use the search bar to filter by title or keyword. Filter chips allow narrowing by job type, remote status, or department.' },
          { n: 3, title: 'View Job Details', desc: 'Click a job card to expand full details: responsibilities, requirements, benefits, and an AI salary benchmark comparison.' },
          { n: 4, title: 'Apply', desc: 'Click "Apply Now". Add an optional cover letter. The system runs AI screening instantly — your match score appears within seconds.' },
        ]} />
        <Note>The AI match score (0–100) is calculated by comparing your profile skills, years of experience, and current title against the job requirements. Update your profile to improve your scores.</Note>

        <MockScreen title="candidate/jobs" sidebar={CANDIDATE_NAV} active="Browse Jobs">
          <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
            <div style={{ flex: 1, border: '1px solid #e2e8f0', borderRadius: 8, padding: '6px 10px', fontSize: 11, color: '#94a3b8' }}>🔍 Search jobs…</div>
            {['Full-time', 'Remote', 'Engineering'].map((f) => (
              <div key={f} style={{ padding: '4px 10px', background: '#d9eef6', borderRadius: 20, fontSize: 10, color: '#1a5272', fontWeight: 600 }}>{f}</div>
            ))}
          </div>
          <MockTable
            headers={['Job Title', 'Department', 'Location', 'Salary', 'AI Match']}
            rows={[
              ['Senior React Developer', 'Engineering', 'London / Remote', '£85k–£105k', '92%'],
              ['Product Designer', 'Design', 'Remote', '£70k–£90k', '78%'],
              ['Backend Engineer (Node)', 'Engineering', 'NYC', '$110k–$140k', '71%'],
            ]}
          />
        </MockScreen>

        <SubSection title="2.3 My Applications — Tracking Progress" />
        <p style={{ fontSize: 13, color: '#475569', lineHeight: 1.7 }}>
          "My Applications" lists every job you've applied for with current stage, status, and an AI-powered status insight button.
          Stages progress through: Applied → Phone Screen → Technical → First Round → Second Round → Final Round → Offer → Hired.
        </p>
        <MockScreen title="candidate/applications" sidebar={CANDIDATE_NAV} active="My Applications">
          <MockTable
            headers={['Job', 'Company', 'Stage', 'Status', 'Applied', 'Actions']}
            rows={[
              ['Sr React Dev', 'Acme Corp', 'FINAL_ROUND', 'Interviewing', 'May 1', '🔍 AI Insight'],
              ['Product Manager', 'BetaCo', 'PHONE_SCREEN', 'Screening', 'Apr 28', '🔍 AI Insight'],
              ['UX Lead', 'GammaTech', 'APPLIED', 'Applied', 'Apr 20', '↩ Withdraw'],
            ]}
          />
        </MockScreen>
        <Note>Click "AI Insight" on any application to get a personalised status update and 3 actionable tips for your current stage — powered by Claude AI.</Note>

        <SubSection title="2.4 Assessments" />
        <p style={{ fontSize: 13, color: '#475569', lineHeight: 1.7 }}>
          When you apply to a job that has an assessment configured, it is automatically assigned and appears in your "Assessments" tab.
          Assessments are timed MCQ/coding tests. You have 7 days to complete from assignment.
        </p>
        <StepFlow steps={[
          { n: 1, title: 'Navigate to Assessments', desc: 'Shows all assigned assessments with status: Pending, In Progress, Completed, Expired.' },
          { n: 2, title: 'Start Assessment', desc: 'Click "Start Assessment". Timer begins immediately. Read all instructions first.' },
          { n: 3, title: 'Answer Questions', desc: 'MCQ questions are single-choice. Coding questions have an in-browser editor. Navigate with prev/next.' },
          { n: 4, title: 'Submit', desc: 'Click Submit. Results are shown immediately with pass/fail and score percentage.' },
        ]} />

        <SubSection title="2.5 Skills Map" /><AiBadge label="Powered" />
        <p style={{ fontSize: 13, color: '#475569', lineHeight: 1.7, marginTop: 8 }}>
          The Skills Map analyses your skills from your profile using Claude AI and returns: skill clusters (how your skills group together),
          8 adjacent skills you could learn quickly, and top 5 roles your skillset can transition to — each with a fit score.
        </p>
        <MockScreen title="candidate/skills" sidebar={CANDIDATE_NAV} active="Skills Map">
          <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 12 }}>Your Skill Clusters</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 16 }}>
            {[['Frontend Stack', 'React, TypeScript, Next.js, CSS'], ['Testing & Quality', 'Jest, Cypress, TDD']].map(([n, s]) => (
              <div key={n as string} style={{ background: '#f8fafc', borderRadius: 8, padding: 10 }}>
                <div style={{ fontSize: 10, fontWeight: 700, color: '#64748b', marginBottom: 6, textTransform: 'uppercase' }}>{n}</div>
                <div style={{ fontSize: 11, color: '#475569' }}>{s}</div>
              </div>
            ))}
          </div>
          <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 8 }}>Adjacent Skills You Can Learn</div>
          {[['Vue.js', '91%', 'Similar component model to React'], ['Node.js', '85%', 'JS runtime — natural extension']].map(([s, c, r]) => (
            <div key={s as string} style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 6 }}>
              <Chip label={s as string} color="#1a5272" />
              <span style={{ fontSize: 11, color: '#64748b', flex: 1 }}>{r}</span>
              <span style={{ fontSize: 11, fontWeight: 700, color: '#059669' }}>{c}</span>
            </div>
          ))}
        </MockScreen>

        <SubSection title="2.6 Learning Path" /><AiBadge label="Powered" />
        <p style={{ fontSize: 13, color: '#475569', lineHeight: 1.7, marginTop: 8 }}>
          AI generates a personalised learning roadmap based on your current skills and career goals.
          Each path includes recommended courses, estimated time, and priority level.
        </p>

        <SubSection title="2.7 AI Career Coach" /><AiBadge label="Chat" />
        <p style={{ fontSize: 13, color: '#475569', lineHeight: 1.7, marginTop: 8 }}>
          A streaming chat interface powered by Claude. Ask anything: "How do I prepare for a technical interview?",
          "Review my cover letter", "What salary should I ask for?". Conversation history is preserved across sessions.
        </p>

        {/* ─── Section 3: Recruiter ──────────────────────────────────────────────── */}
        <div className="page-break" />
        <SectionHeader n="3" title="Recruiter" subtitle="End-to-end hiring: AI agent, pipeline, candidates, offers, and analytics" color="#1a5272" />

        <SubSection title="3.1 Dashboard" />
        <p style={{ fontSize: 13, color: '#475569', lineHeight: 1.7 }}>The recruiter dashboard surfaces live KPIs, a visual pipeline funnel, and recent application activity.</p>
        <MockScreen title="recruiter/dashboard" sidebar={RECRUITER_NAV} active="Dashboard">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8, marginBottom: 14 }}>
            {[['Open Jobs', '12', '#1a5272'], ['Active Candidates', '47', '#0284c7'], ['Interviews This Week', '8', '#d97706'], ['Pending Offers', '3', '#059669']].map(([l, v, c]) => (
              <KpiCard key={l as string} label={l as string} value={v as string} color={c as string} />
            ))}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div>
              <div style={{ fontSize: 11, fontWeight: 700, color: '#94a3b8', marginBottom: 8, textTransform: 'uppercase' }}>Pipeline Funnel</div>
              {[['Applied', 47, '#1a5272'], ['Screening', 23, '#818cf8'], ['Interviewing', 12, '#0284c7'], ['Offer', 4, '#059669']].map(([l, v, c]) => (
                <div key={l as string} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                  <div style={{ width: 60, fontSize: 10, color: '#64748b', textAlign: 'right' }}>{l}</div>
                  <div style={{ flex: 1, height: 14, background: '#f1f5f9', borderRadius: 4, overflow: 'hidden' }}>
                    <div style={{ width: `${(v as number / 47) * 100}%`, height: '100%', background: c as string }} />
                  </div>
                  <div style={{ width: 20, fontSize: 11, fontWeight: 700 }}>{v}</div>
                </div>
              ))}
            </div>
            <div>
              <div style={{ fontSize: 11, fontWeight: 700, color: '#94a3b8', marginBottom: 8, textTransform: 'uppercase' }}>Recent Applications</div>
              {[['Sarah K.', 'Sr React Dev', 'Final Round'], ['James L.', 'PM', 'Phone Screen'], ['Priya N.', 'Designer', 'Applied']].map(([n, j, s]) => (
                <div key={n as string} style={{ display: 'flex', justifyContent: 'space-between', padding: '5px 0', borderBottom: '1px solid #f1f5f9', fontSize: 11 }}>
                  <span style={{ fontWeight: 600 }}>{n}</span>
                  <span style={{ color: '#64748b' }}>{j}</span>
                  <Chip label={s as string} color="#1a5272" />
                </div>
              ))}
            </div>
          </div>
        </MockScreen>

        <SubSection title="3.2 AI Recruiter Agent" /><AiBadge label="Agentic" />
        <p style={{ fontSize: 13, color: '#475569', lineHeight: 1.7, marginTop: 8 }}>
          The AI Recruiter Agent is a multi-step autonomous workflow that takes a natural-language hiring intent and executes
          a full hiring workflow — generating a JD, scoring candidates, drafting outreach, benchmarking salaries, and suggesting interview slots.
          Every step requires your explicit approval before proceeding.
        </p>
        <MockScreen title="recruiter/agent" sidebar={RECRUITER_NAV} active="AI Recruiter">
          <div style={{ marginBottom: 12 }}>
            <div style={{ border: '2px dashed #c4b5fd', borderRadius: 10, padding: 12, background: '#faf5ff' }}>
              <div style={{ fontSize: 11, color: '#1a5272', marginBottom: 6, fontWeight: 600 }}>✦ Describe the role you want to hire for</div>
              <div style={{ fontSize: 12, color: '#64748b', fontStyle: 'italic' }}>"Hire a Senior React developer in London within 30 days, remote-friendly, mid-level startup budget"</div>
              <div style={{ marginTop: 8, background: '#1a5272', color: 'white', display: 'inline-block', padding: '6px 14px', borderRadius: 8, fontSize: 11, fontWeight: 600 }}>▶ Start AI Workflow</div>
            </div>
          </div>
          <div>
            {[['1', 'Job Description', 'COMPLETED', '✓'], ['2', 'Candidate Shortlist', 'AWAITING APPROVAL', '→'], ['3', 'Outreach Emails', 'PENDING', '…'], ['4', 'Salary Benchmark', 'PENDING', '…'], ['5', 'Interview Slots', 'PENDING', '…']].map(([n, t, s, i]) => (
              <div key={n as string} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '6px 10px', borderRadius: 8, marginBottom: 4, background: s === 'AWAITING APPROVAL' ? '#fffbeb' : '#f8fafc', border: s === 'AWAITING APPROVAL' ? '1px solid #fde68a' : '1px solid #f1f5f9' }}>
                <div style={{ width: 22, height: 22, borderRadius: '50%', background: s === 'COMPLETED' ? '#059669' : s === 'AWAITING APPROVAL' ? '#d97706' : '#e2e8f0', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 700 }}>{i}</div>
                <div style={{ flex: 1, fontSize: 12, fontWeight: 500 }}>{t}</div>
                <Chip label={s as string} color={s === 'COMPLETED' ? '#059669' : s === 'AWAITING APPROVAL' ? '#d97706' : '#94a3b8'} />
              </div>
            ))}
          </div>
        </MockScreen>
        <StepFlow steps={[
          { n: 1, title: 'Describe your hiring need', desc: 'Type a plain English description: role, location, timeline, budget. Be as specific as possible for better results.' },
          { n: 2, title: 'Review JD Generation', desc: 'The AI creates a full job description with title, responsibilities, requirements, nice-to-haves, and salary range. Expand to read, then Approve or Regenerate.' },
          { n: 3, title: 'Approve Candidate Shortlist', desc: 'Claude ranks all candidates in the database against the JD, returning a top-10 shortlist with scores and rationale per candidate.' },
          { n: 4, title: 'Review Outreach Drafts', desc: 'Personalised email drafts are generated for the top 5 shortlisted candidates. Review and approve before sending.' },
          { n: 5, title: 'Confirm Salary Benchmark', desc: 'Market salary range for the role and location is returned. Used to validate your JD salary range.' },
          { n: 6, title: 'Select Interview Slots', desc: '3 available interview time slots are suggested based on your calendar availability.' },
        ]} />

        <SubSection title="3.3 Pipeline Management" />
        <p style={{ fontSize: 13, color: '#475569', lineHeight: 1.7 }}>
          The Pipeline view shows all applications across stages in a Kanban-style board. Drag-and-drop to move
          candidates between stages, or use the stage dropdown. Each card shows the candidate name, AI match score,
          assessment result (if any), and interview count.
        </p>

        <SubSection title="3.4 Candidate Management + Authenticity Score" /><AiBadge label="Authenticity" />
        <p style={{ fontSize: 13, color: '#475569', lineHeight: 1.7, marginTop: 8 }}>
          The Candidates page lists all candidates with their profile summary. An Authenticity Score can be run
          on any application to detect AI-generated resumes, keyword stuffing, or inconsistencies.
        </p>
        <MockScreen title="recruiter/candidates" sidebar={RECRUITER_NAV} active="Candidates">
          <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
            <div style={{ flex: 1, border: '1px solid #e2e8f0', borderRadius: 8, padding: '5px 10px', fontSize: 11, color: '#94a3b8' }}>🔍 Search candidates…</div>
            <div style={{ padding: '5px 10px', background: '#f1f5f9', borderRadius: 8, fontSize: 11, color: '#475569' }}>Source ▾</div>
          </div>
          <MockTable
            headers={['Candidate', 'Title', 'Skills', 'AI Score', 'Authenticity', 'Source']}
            rows={[
              ['Sarah Kim', 'Sr Frontend Dev', 'React, TypeScript', '92%', '🟢 87/100', 'LinkedIn'],
              ['James Lee', 'Product Manager', 'Agile, SQL', '78%', '🔍 Run check', 'Referral'],
              ['Priya Nair', 'UX Designer', 'Figma, Research', '85%', '🟡 61/100', 'Direct'],
            ]}
          />
        </MockScreen>
        <Warning>Authenticity scores between 0–60 are flagged as HIGH_RISK. Review the specific flags (keyword stuffing, AI writing patterns, employment gap anomalies) before rejecting — use as one signal among many.</Warning>

        <SubSection title="3.5 Offers Management" />
        <p style={{ fontSize: 13, color: '#475569', lineHeight: 1.7 }}>
          Create, send, and track offers through the full lifecycle: Draft → Pending Approval → Sent → Accepted/Declined/Negotiation Requested.
          Offers include base salary, bonus, equity, start date, and expiry. Candidates can e-sign directly in the platform.
        </p>

        <SubSection title="3.6 Analytics" />
        <p style={{ fontSize: 13, color: '#475569', lineHeight: 1.7 }}>
          Five KPI charts: Total Hires, Avg Time to Fill, Open Positions, Pending Offers, Hires per Month (bar chart),
          Source Effectiveness (conversion rates per channel), and Department Breakdown (pipeline progress per dept).
        </p>

        {/* ─── Section 4: Hiring Manager ────────────────────────────────────────── */}
        <div className="page-break" />
        <SectionHeader n="4" title="Hiring Manager" subtitle="Requisition approvals, candidate oversight, and team analytics" color="#0284c7" />

        <SubSection title="4.1 Approvals" />
        <p style={{ fontSize: 13, color: '#475569', lineHeight: 1.7 }}>
          New requisitions created by recruiters appear here awaiting your approval. Review the job details, headcount requirement,
          budget range, and priority before approving or rejecting with a note.
        </p>
        <StepFlow steps={[
          { n: 1, title: 'Navigate to Approvals', desc: 'Pending requisitions are listed with status badge "PENDING_APPROVAL".' },
          { n: 2, title: 'Review Details', desc: 'Click a requisition to expand: title, department, type, salary range, openings, deadline, description, requirements.' },
          { n: 3, title: 'Approve or Reject', desc: 'Approve to activate the job posting. Reject with an optional note sent back to the recruiter.' },
        ]} />

        <SubSection title="4.2 Candidate Review + Success Prediction" /><AiBadge label="Success Prediction" />
        <p style={{ fontSize: 13, color: '#475569', lineHeight: 1.7, marginTop: 8 }}>
          The Candidates view shows applicants across all your team's open roles. For any application, run a Success Prediction
          to get an AI score (0–100) on whether the candidate will succeed long-term, including positive factors and risk factors.
        </p>
        <MockScreen title="hiring-manager/candidates" sidebar={HM_NAV} active="Candidates">
          <MockTable
            headers={['Candidate', 'Role', 'Stage', 'AI Score', 'Success Score', 'Actions']}
            rows={[
              ['Sarah Kim', 'Sr React Dev', 'Final Round', '92%', '🟢 88/100', 'Predict | View'],
              ['James Lee', 'PM', 'Second Round', '78%', '🔍 Run', 'Predict | View'],
            ]}
          />
          <div style={{ marginTop: 12, background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 8, padding: 10 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: '#166534', marginBottom: 6 }}>✦ Success Prediction: Sarah Kim</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, fontSize: 11 }}>
              <div>
                <div style={{ color: '#059669', fontWeight: 600, marginBottom: 4 }}>✓ Positive Factors</div>
                <div style={{ color: '#475569' }}>• 7 yrs relevant experience</div>
                <div style={{ color: '#475569' }}>• Strong assessment score (91%)</div>
                <div style={{ color: '#475569' }}>• Excellent interview feedback</div>
              </div>
              <div>
                <div style={{ color: '#d97706', fontWeight: 600, marginBottom: 4 }}>⚠ Risk Factors</div>
                <div style={{ color: '#475569' }}>• No previous fintech experience</div>
              </div>
            </div>
          </div>
        </MockScreen>

        <SubSection title="4.3 Analytics" />
        <p style={{ fontSize: 13, color: '#475569', lineHeight: 1.7 }}>
          Team-level analytics: open headcount, avg time to fill, pending offers, hiring funnel visualisation, and
          role progress bars showing applicant volume against target openings.
        </p>

        {/* ─── Section 5: Interviewer ───────────────────────────────────────────── */}
        <div className="page-break" />
        <SectionHeader n="5" title="Interviewer" subtitle="Schedule management, interview conduct, and feedback submission" color="#d97706" />

        <SubSection title="5.1 Dashboard — Today's Schedule" />
        <p style={{ fontSize: 13, color: '#475569', lineHeight: 1.7 }}>
          The interviewer dashboard shows interviews scheduled for today, with time, candidate name, role, interview type,
          and a "Join" button for video interviews. Pending feedback items are surfaced with an amber alert.
        </p>
        <MockScreen title="interviewer/dashboard" sidebar={IV_NAV} active="Dashboard">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginBottom: 12 }}>
            {[["Today's Interviews", '2', '#0284c7'], ["Pending Feedback", '1', '#d97706'], ["Completed (month)", '8', '#059669']].map(([l, v, c]) => (
              <KpiCard key={l as string} label={l as string} value={v as string} color={c as string} />
            ))}
          </div>
          <div style={{ fontSize: 11, fontWeight: 600, color: '#94a3b8', marginBottom: 8 }}>TODAY'S INTERVIEWS</div>
          {[['10:00 AM', 'Sarah Kim', 'Sr React Dev', 'TECHNICAL', '🎥 Join'], ['2:30 PM', 'James Lee', 'PM', 'BEHAVIORAL', '🎥 Join']].map(([t, n, j, type, a]) => (
            <div key={n as string} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '8px 10px', background: '#f8fafc', borderRadius: 8, marginBottom: 6 }}>
              <div style={{ textAlign: 'center', minWidth: 60 }}>
                <div style={{ fontSize: 13, fontWeight: 700 }}>{t}</div>
                <div style={{ fontSize: 10, color: '#94a3b8' }}>60m</div>
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 12, fontWeight: 600 }}>{n}</div>
                <div style={{ fontSize: 10, color: '#64748b' }}>{j}</div>
              </div>
              <Chip label={type as string} color="#1a5272" />
              <div style={{ background: '#1a5272', color: 'white', padding: '4px 10px', borderRadius: 6, fontSize: 10, fontWeight: 600 }}>{a}</div>
            </div>
          ))}
        </MockScreen>

        <SubSection title="5.2 Submitting Feedback" />
        <p style={{ fontSize: 13, color: '#475569', lineHeight: 1.7 }}>
          After an interview completes, its status changes to COMPLETED and a "Submit Feedback" button appears.
          Feedback is required before the application can advance to offer stage.
        </p>
        <StepFlow steps={[
          { n: 1, title: 'Click Submit Feedback', desc: 'Available on the dashboard or from My Interviews > Past tab for any COMPLETED interview.' },
          { n: 2, title: 'Score 4 competencies', desc: 'Rate Technical Skills, Communication, Problem Solving, and Culture Fit on a 1–5 scale with labels (Poor → Excellent).' },
          { n: 3, title: 'Overall Recommendation', desc: 'Select one: Strong Yes, Yes, Neutral, No, Strong No.' },
          { n: 4, title: 'Add Notes', desc: 'Free-text field for specific strengths, concerns, or observations. This is visible to recruiters and hiring managers.' },
          { n: 5, title: 'Submit', desc: 'Feedback is saved and the interview card shows "Feedback submitted ✓". The recruiter is notified.' },
        ]} />
        <Note>AI-generated feedback summaries are available — click "Generate AI Feedback" on a completed interview to get Claude's structured summary of the feedback already entered.</Note>

        {/* ─── Section 6: HR Admin ──────────────────────────────────────────────── */}
        <div className="page-break" />
        <SectionHeader n="6" title="HR Admin" subtitle="Platform administration — users, compliance, talent marketplace, onboarding" color="#dc2626" />

        <SubSection title="6.1 User Management" />
        <p style={{ fontSize: 13, color: '#475569', lineHeight: 1.7 }}>
          Create and manage all platform users across all roles. Reset passwords, update roles, assign departments.
          User creation requires: first name, last name, email, role, and initial password.
        </p>
        <MockScreen title="hr-admin/users" sidebar={HRADMIN_NAV} active="Users">
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10 }}>
            <div style={{ border: '1px solid #e2e8f0', borderRadius: 8, padding: '5px 10px', fontSize: 11, color: '#94a3b8', width: 200 }}>🔍 Search users…</div>
            <div style={{ background: '#1a5272', color: 'white', padding: '5px 12px', borderRadius: 8, fontSize: 11, fontWeight: 600 }}>+ Add User</div>
          </div>
          <MockTable
            headers={['Name', 'Email', 'Role', 'Department', 'Actions']}
            rows={[
              ['Jane Smith', 'jane@co.com', 'RECRUITER', 'HR', 'Edit | Reset PW'],
              ['Tom Chen', 'tom@co.com', 'HIRING_MANAGER', 'Engineering', 'Edit | Reset PW'],
              ['Priya R.', 'priya@co.com', 'HR_ADMIN', 'HR', 'Edit | Reset PW'],
            ]}
          />
        </MockScreen>

        <SubSection title="6.2 Talent Marketplace" /><AiBadge label="Internal Matching" />
        <p style={{ fontSize: 13, color: '#475569', lineHeight: 1.7, marginTop: 8 }}>
          The Internal Talent Marketplace uses Claude AI to match existing employees (Users with skills profiles) to open roles.
          This surfaces hidden internal talent and reduces external hiring costs.
        </p>
        <StepFlow steps={[
          { n: 1, title: 'Populate Employee Profiles', desc: 'Ensure employee users have skills[], currentRole, and openToMove fields populated. Use the user edit form or the PATCH /api/talent-marketplace/users/:id endpoint.' },
          { n: 2, title: 'View Internal Matches', desc: 'Navigate to Talent Marketplace. Claude ranks employees for each published job based on skill overlap.' },
          { n: 3, title: 'Expand a Role', desc: 'Click any job row to see ranked internal candidates with overlap score, rationale, and reskilling needs.' },
          { n: 4, title: 'Act on Matches', desc: 'Reach out internally, adjust requisition to target internal promotion, or flag for L&D reskilling.' },
        ]} />

        <SubSection title="6.3 Onboarding Tracker" />
        <p style={{ fontSize: 13, color: '#475569', lineHeight: 1.7 }}>
          Every HIRED application gets an onboarding checklist. Track completion of: offer letter, documents, system access,
          onboarding buddy assignment, orientation scheduling, and background check.
        </p>
        <MockScreen title="hr-admin/onboarding" sidebar={HRADMIN_NAV} active="Onboarding">
          {[['Sarah Kim', 'Sr React Dev', '83%'], ['James Lee', 'PM', '50%'], ['Priya Nair', 'UX Lead', '17%']].map(([n, j, p]) => (
            <div key={n as string} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '8px 10px', background: '#f8fafc', borderRadius: 8, marginBottom: 6 }}>
              <div style={{ width: 36, height: 36, borderRadius: 10, background: 'linear-gradient(135deg, #10b981, #059669)', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 700 }}>
                {(n as string).split(' ').map((x) => x[0]).join('')}
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 12, fontWeight: 600 }}>{n}</div>
                <div style={{ fontSize: 10, color: '#64748b' }}>{j}</div>
              </div>
              <div style={{ width: 80 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, marginBottom: 3 }}>
                  <span style={{ color: '#64748b' }}>Progress</span>
                  <span style={{ fontWeight: 700 }}>{p}</span>
                </div>
                <div style={{ height: 4, background: '#e2e8f0', borderRadius: 4, overflow: 'hidden' }}>
                  <div style={{ width: p as string, height: '100%', background: '#059669' }} />
                </div>
              </div>
            </div>
          ))}
        </MockScreen>

        <SubSection title="6.4 Compliance Dashboard" /><AiBadge label="Audit" />
        <p style={{ fontSize: 13, color: '#475569', lineHeight: 1.7, marginTop: 8 }}>
          The Compliance Dashboard provides full EU AI Act readiness reporting across four tabs:
        </p>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, margin: '12px 0' }}>
          {[
            ['AI Decisions', 'Every AI action (scoring, authenticity check, success prediction) logged with model, explanation, and timestamp.'],
            ['Bias Report', 'Conversion rates by candidate source channel — proxy for demographic fairness without storing PII.'],
            ['Audit Trail', 'All platform actions with role, entity, and timestamp. Filterable and CSV-exportable.'],
            ['EU AI Act Checklist', '8-item compliance checklist showing which requirements RecRoot meets and what remains pending.'],
          ].map(([t, d]) => (
            <div key={t as string} style={{ border: '1px solid #e2e8f0', borderRadius: 8, padding: '10px 14px' }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: '#1e293b', marginBottom: 4 }}>{t}</div>
              <div style={{ fontSize: 11, color: '#64748b' }}>{d}</div>
            </div>
          ))}
        </div>

        <SubSection title="6.5 Settings & Integrations" />
        <p style={{ fontSize: 13, color: '#475569', lineHeight: 1.7 }}>
          The Settings page includes an Integrations tab showing connection status for WhatsApp, SMS, Telegram, and EOR providers.
          All are currently in "Not connected" stub state — see Section 8 of the Technical Design Document for setup instructions.
        </p>

        {/* ─── Section 7: Executive ────────────────────────────────────────────── */}
        <div className="page-break" />
        <SectionHeader n="7" title="Executive" subtitle="Organisation-wide analytics, workforce planning, and market intelligence" color="#1a5272" />

        <SubSection title="7.1 Analytics Dashboard" />
        <p style={{ fontSize: 13, color: '#475569', lineHeight: 1.7 }}>
          Executive-level analytics spanning the entire organisation: total hires, average time to fill, open positions,
          pending offers, a 7-month hiring trend bar chart, source effectiveness breakdown, and department headcount progress.
        </p>
        <MockScreen title="executive/analytics" sidebar={EXEC_NAV} active="Analytics">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8, marginBottom: 14 }}>
            {[['Total Hires', '23', '#1a5272'], ['Avg Time to Fill', '34d', '#0284c7'], ['Open Positions', '12', '#d97706'], ['Pending Offers', '5', '#059669']].map(([l, v, c]) => (
              <KpiCard key={l as string} label={l as string} value={v as string} color={c as string} />
            ))}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div>
              <div style={{ fontSize: 10, fontWeight: 700, color: '#94a3b8', marginBottom: 8, textTransform: 'uppercase' }}>Hires per Month</div>
              <div style={{ display: 'flex', alignItems: 'flex-end', gap: 4, height: 60 }}>
                {[3, 5, 2, 7, 4, 8, 6].map((v, i) => (
                  <div key={i} style={{ flex: 1, background: '#1a5272', opacity: 0.7 + i * 0.04, borderRadius: '3px 3px 0 0', height: `${(v / 8) * 100}%` }} />
                ))}
              </div>
            </div>
            <div>
              <div style={{ fontSize: 10, fontWeight: 700, color: '#94a3b8', marginBottom: 8, textTransform: 'uppercase' }}>Department Pipeline</div>
              {[['Engineering', '8 hired', '80%'], ['Product', '4 hired', '60%'], ['Design', '2 hired', '40%']].map(([d, h, p]) => (
                <div key={d as string} style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                  <div style={{ width: 60, fontSize: 10, color: '#64748b' }}>{d}</div>
                  <div style={{ flex: 1, height: 6, background: '#f1f5f9', borderRadius: 4, overflow: 'hidden' }}>
                    <div style={{ width: p as string, height: '100%', background: '#1a5272' }} />
                  </div>
                  <div style={{ fontSize: 10, color: '#475569', width: 40, textAlign: 'right' }}>{h}</div>
                </div>
              ))}
            </div>
          </div>
        </MockScreen>

        <SubSection title="7.2 Market Intelligence" /><AiBadge label="Powered" />
        <p style={{ fontSize: 13, color: '#475569', lineHeight: 1.7, marginTop: 8 }}>
          Search any role + location to get AI-generated market intelligence: talent availability (Low/Medium/High),
          average time to fill, remote possibility %, top competing companies, trend direction (Growing/Stable/Declining),
          and a 2-sentence key insight. Results are cached for 7 days.
        </p>
        <MockScreen title="executive/market" sidebar={EXEC_NAV} active="Market Intel">
          <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
            <div style={{ flex: 1, border: '1px solid #e2e8f0', borderRadius: 8, padding: '6px 10px', fontSize: 11, color: '#94a3b8' }}>Senior React Developer</div>
            <div style={{ width: 120, border: '1px solid #e2e8f0', borderRadius: 8, padding: '6px 10px', fontSize: 11, color: '#94a3b8' }}>London</div>
            <div style={{ background: '#1a5272', color: 'white', padding: '6px 14px', borderRadius: 8, fontSize: 11, fontWeight: 600 }}>Analyse</div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
            {[['Talent Availability', 'MEDIUM', '#d97706'], ['Avg Time to Fill', '38 days', '#0284c7'], ['Remote Possible', '75%', '#059669'], ['Trend', 'GROWING ↗', '#1a5272']].map(([l, v, c]) => (
              <div key={l as string} style={{ border: '1px solid #e2e8f0', borderRadius: 8, padding: 10 }}>
                <div style={{ fontSize: 10, color: '#94a3b8', marginBottom: 4 }}>{l}</div>
                <div style={{ fontSize: 13, fontWeight: 700, color: c as string }}>{v}</div>
              </div>
            ))}
          </div>
          <div style={{ marginTop: 10, padding: 10, background: '#f8fafc', borderRadius: 8, fontSize: 11, color: '#475569' }}>
            <strong>Key Insight:</strong> Senior React developers are in high demand across London's fintech and SaaS sectors. Competition from scale-ups like Monzo, Revolut, and Checkout.com means a 38-day avg time to fill is realistic — consider a 30% remote premium to attract talent faster.
          </div>
        </MockScreen>

        {/* ─── Section 8: AI Features Reference ────────────────────────────────── */}
        <div className="page-break" />
        <SectionHeader n="8" title="AI Features Reference" subtitle="All Claude-powered features with description, availability, and expected output" color="#1a5272" />

        <div style={{ overflowX: 'auto' }}>
          <MockTable
            headers={['Feature', 'Where', 'Role Access', 'What it does', 'Cache']}
            rows={[
              ['AI Application Screening', 'Auto on apply', 'System', 'Scores candidate profile vs JD (0–100), returns strengths/gaps', 'Per application'],
              ['AI Status Insight', 'Applications tab', 'Candidate', '2-3 sentence status update + 3 tips for current stage', 'On demand'],
              ['Agentic AI Recruiter', 'Recruiter > AI Recruiter', 'Recruiter, HR Admin', '5-step autonomous hiring workflow with human approval per step', 'Per task'],
              ['Authenticity Score', 'Candidate cards', 'Recruiter, HR Admin, HM', 'Detects AI-generated content, keyword stuffing, inconsistencies', '7 days'],
              ['Skills Intelligence', 'Candidate > Skills Map', 'All roles', 'Adjacent skills, role transitions, skill clusters from profile', '7 days'],
              ['Success Prediction', 'Application detail', 'Recruiter, HR Admin, HM', 'Long-term success score with positive/risk factors, recommendation', '24 hours'],
              ['Salary Insight', 'Jobs pages', 'All staff', 'Market salary range for role + location', '30 days'],
              ['Market Intelligence', 'Executive > Market Intel', 'Recruiter, HR Admin, HM', 'Talent availability, competition, trend, time-to-fill by role+location', '7 days'],
              ['Internal Talent Matching', 'HR Admin > Marketplace', 'HR Admin, HM, Executive', 'Ranks employees for open roles by skill overlap', 'On demand'],
              ['AI Career Coach', 'Candidate > AI Coach', 'Candidate', 'Streaming chat with career coaching context', 'Session-based'],
              ['AI Learning Path', 'Candidate > Learning Path', 'Candidate', 'Personalised skill development plan', '7 days'],
              ['AI Career Report', 'Candidate > Applications', 'Candidate', 'Gap analysis, internal fit mapping, external market leads', 'Per generation'],
              ['AI Interview Intel', 'Interview detail', 'Recruiter, HM, Interviewer', 'Reasoning-based interview performance summary', 'Per interview'],
            ]}
          />
        </div>

        {/* Footer */}
        <div style={{ marginTop: 48, padding: '20px 0', borderTop: '1px solid #e2e8f0', textAlign: 'center', fontSize: 11, color: '#94a3b8' }}>
          RecRoot User Guide v2.0 · May 2026 · Confidential — HR Admin Only · AI features powered by Anthropic Claude
        </div>
      </div>
    </>
  );
}
