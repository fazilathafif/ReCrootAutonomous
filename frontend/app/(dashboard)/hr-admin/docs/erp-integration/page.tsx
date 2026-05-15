'use client';

import { Suspense, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';

function PrintTrigger() {
  const params = useSearchParams();
  useEffect(() => {
    if (params.get('print') === '1') window.print();
  }, [params]);
  return null;
}

/* ── Shared helpers ── */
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
  return (
    <code style={{ fontFamily: 'monospace', fontSize: '0.78rem', background: '#f1f5f9', padding: '0.1rem 0.35rem', borderRadius: '4px', color: '#1a5272' }}>
      {children}
    </code>
  );
}

function Badge({ color, children }: { color: string; children: React.ReactNode }) {
  const colors: Record<string, { bg: string; text: string }> = {
    teal:   { bg: '#d9eef6', text: '#1a5272' },
    green:  { bg: '#dcfce7', text: '#15803d' },
    blue:   { bg: '#dbeafe', text: '#1d4ed8' },
    amber:  { bg: '#fef3c7', text: '#92400e' },
    red:    { bg: '#fee2e2', text: '#b91c1c' },
    slate:  { bg: '#f1f5f9', text: '#475569' },
    orange: { bg: '#ffedd5', text: '#9a3412' },
    purple: { bg: '#f3e8ff', text: '#6b21a8' },
  };
  const c = colors[color] ?? colors.slate;
  return (
    <span style={{ fontSize: '0.7rem', fontWeight: 700, background: c.bg, color: c.text, padding: '0.15rem 0.5rem', borderRadius: '999px', whiteSpace: 'nowrap' }}>
      {children}
    </span>
  );
}

function Pre({ children }: { children: React.ReactNode }) {
  return (
    <pre style={{
      background: '#0f172a', color: '#e2e8f0', fontFamily: 'monospace', fontSize: '0.78rem',
      padding: '1rem 1.25rem', borderRadius: '8px', overflowX: 'auto', lineHeight: 1.65,
      margin: '0.75rem 0',
    }}>
      {children}
    </pre>
  );
}

function Note({ type = 'info', children }: { type?: 'info' | 'warn' | 'tip'; children: React.ReactNode }) {
  const s = {
    info: { bg: '#eff6ff', border: '#bfdbfe', icon: 'ℹ️', text: '#1e40af' },
    warn: { bg: '#fffbeb', border: '#fde68a', icon: '⚠️', text: '#92400e' },
    tip:  { bg: '#f0fdf4', border: '#bbf7d0', icon: '✅', text: '#15803d' },
  }[type];
  return (
    <div style={{ background: s.bg, border: `1px solid ${s.border}`, borderRadius: '8px', padding: '0.75rem 1rem', marginTop: '0.75rem', display: 'flex', gap: '0.625rem', alignItems: 'flex-start' }}>
      <span style={{ fontSize: '0.85rem' }}>{s.icon}</span>
      <p style={{ fontSize: '0.82rem', color: s.text, margin: 0, lineHeight: 1.55 }}>{children}</p>
    </div>
  );
}

/* ── ERP integration card ── */
function ErpCard({
  logo, name, type, version, authMethod, protocol, effort, accentColor, children,
}: {
  logo: string; name: string; type: string; version: string;
  authMethod: string; protocol: string; effort: string; accentColor: string;
  children: React.ReactNode;
}) {
  return (
    <div style={{ border: `2px solid ${accentColor}22`, borderRadius: '12px', overflow: 'hidden', marginBottom: '2.5rem' }}>
      {/* Header strip */}
      <div style={{ background: `${accentColor}12`, borderBottom: `1px solid ${accentColor}33`, padding: '1rem 1.25rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <span style={{ fontSize: '1.75rem', lineHeight: 1 }}>{logo}</span>
          <div>
            <div style={{ fontWeight: 700, fontSize: '1.05rem', color: '#1e293b' }}>{name}</div>
            <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{type}</div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <Badge color="teal">{version}</Badge>
          <Badge color="blue">{authMethod}</Badge>
          <Badge color="amber">{protocol}</Badge>
          <Badge color="green">~{effort} effort</Badge>
        </div>
      </div>
      <div style={{ padding: '1.25rem' }}>{children}</div>
    </div>
  );
}

/* ── Field mapping row helper ── */
function MappingTable({ rows }: { rows: { rrField: string; erpField: string; notes: string }[] }) {
  return (
    <DocTable
      headers={['RecRoot Field', 'ERP Field', 'Notes']}
      rows={rows.map((r) => [
        <Code key="rr">{r.rrField}</Code>,
        <Code key="erp">{r.erpField}</Code>,
        r.notes,
      ])}
    />
  );
}

/* ═══════════════════════════════ PAGE ═══════════════════════════════ */
export default function ErpIntegrationPage() {
  return (
    <div style={{ fontFamily: 'Inter, system-ui, sans-serif', maxWidth: '900px' }}>
      <Suspense fallback={null}><PrintTrigger /></Suspense>

      <style>{`
        @media print {
          .no-print { display: none !important; }
          body { print-color-adjust: exact; -webkit-print-color-adjust: exact; }
        }
      `}</style>

      {/* ── Page header ── */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: '2rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.6rem', fontWeight: 800, color: '#1e293b', margin: 0 }}>
            ERP Integration Guide
          </h1>
          <p style={{ color: '#64748b', fontSize: '0.875rem', marginTop: '0.375rem' }}>
            RecRoot ↔ SuccessFactors · Oracle Fusion · PeopleSoft · Workday — Technical Reference
          </p>
        </div>
        <button
          className="no-print"
          onClick={() => window.print()}
          style={{ background: '#1a5272', color: '#fff', border: 'none', borderRadius: '8px', padding: '0.5rem 1.1rem', fontSize: '0.85rem', fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.5rem' }}
        >
          🖨 Print / PDF
        </button>
      </div>

      {/* ─────────────────────────────────────────── */}
      {/* 1. OVERVIEW */}
      {/* ─────────────────────────────────────────── */}
      <section style={{ marginBottom: '2.5rem' }}>
        <SectionHeader num="01" title="Overview" subtitle="Why integrate RecRoot with your ERP and what data flows in each direction" />
        <p style={{ fontSize: '0.875rem', color: '#475569', lineHeight: 1.7 }}>
          RecRoot acts as the <strong>AI-powered recruitment layer</strong> that sits in front of your HRIS/ERP.
          Candidates move through sourcing, screening, and interviewing inside RecRoot; once a hire decision is made,
          worker records, job requisitions, and onboarding data are synchronised back into the ERP as the system of record.
        </p>

        <SubSection title="Data Flow Summary">
          <DocTable
            headers={['Direction', 'Data', 'Trigger']}
            rows={[
              ['ERP → RecRoot', 'Job requisitions, org units, cost centres, approved headcount', 'Webhook / scheduled poll'],
              ['ERP → RecRoot', 'Employee master (for internal talent marketplace)', 'Nightly batch or event'],
              ['RecRoot → ERP', 'New hire record (name, role, start date, salary)', 'Offer accepted'],
              ['RecRoot → ERP', 'Stage/status updates (screened, shortlisted, interviewed)', 'Real-time event'],
              ['RecRoot → ERP', 'Onboarding checklist completion', 'HR Admin action'],
              ['RecRoot → ERP', 'Assessment scores (if ERP talent module enabled)', 'Assessment completed'],
            ]}
          />
        </SubSection>

        <SubSection title="Integration Architecture">
          <Pre>{`  ┌─────────────────────────────────────────────────────┐
  │                    RecRoot Platform                   │
  │   Next.js Frontend  ←→  Express API  ←→  PostgreSQL  │
  └──────────────┬───────────────────────┬───────────────┘
                 │  REST/Webhook          │  REST/Webhook
          ┌──────▼──────┐         ┌──────▼──────┐
          │  Integration │         │  Integration │
          │   Adapter    │         │   Adapter    │
          └──────┬──────┘         └──────┬──────┘
                 │                        │
    ┌────────────▼──────┐   ┌─────────────▼──────┐
    │  SAP SuccessFactors│   │ Oracle Fusion HCM  │
    │  (OData v4 API)    │   │ (HCM REST API)     │
    └───────────────────┘   └────────────────────┘

    ┌───────────────────┐   ┌────────────────────┐
    │ Oracle PeopleSoft │   │ Workday HCM        │
    │ (Integration Broker│  │ (Workday REST API) │
    │  REST Services)   │   └────────────────────┘
    └───────────────────┘`}</Pre>
        </SubSection>

        <SubSection title="Common RecRoot Adapter Contract">
          <p style={{ fontSize: '0.82rem', color: '#64748b', marginBottom: '0.75rem' }}>
            All ERP adapters implement the same internal interface so RecRoot core code stays ERP-agnostic.
          </p>
          <Pre>{`// backend/src/integrations/erp-adapter.interface.ts

interface ErpAdapter {
  // Pull open requisitions → creates/updates Job records in RecRoot
  syncRequisitions(): Promise<SyncResult>;

  // Push a hired candidate as a new worker record into the ERP
  createWorker(application: Application): Promise<ErpWorkerRef>;

  // Push stage/status change events
  pushStatusEvent(event: RecruitingEvent): Promise<void>;

  // Pull employee list for Internal Talent Marketplace
  syncEmployees(): Promise<SyncResult>;
}

interface SyncResult {
  created: number;
  updated: number;
  errors: { id: string; message: string }[];
}`}</Pre>
        </SubSection>
      </section>

      {/* ─────────────────────────────────────────── */}
      {/* 2. SAP SUCCESSFACTORS */}
      {/* ─────────────────────────────────────────── */}
      <section style={{ marginBottom: '2.5rem' }}>
        <SectionHeader num="02" title="SAP SuccessFactors" subtitle="OData v4 API · Intelligent Services · OAuth 2.0 SAML Bearer" />

        <ErpCard
          logo="🔷"
          name="SAP SuccessFactors"
          type="Cloud HCM — Recruiting Management (RCM) + Employee Central (EC)"
          version="OData v4"
          authMethod="OAuth 2.0 SAML"
          protocol="REST/OData"
          effort="3–4 weeks"
          accentColor="#0070d2"
        >
          <SubSection title="Authentication">
            <p style={{ fontSize: '0.82rem', color: '#64748b', marginBottom: '0.75rem' }}>
              SuccessFactors uses <strong>OAuth 2.0 SAML Bearer Assertion</strong> flow. You obtain a short-lived
              access token by signing a SAML2 assertion with your registered X.509 certificate.
            </p>
            <Pre>{`# 1. Generate SAML assertion (sign with your X.509 cert)
#    saml_assertion = base64(sign(saml_xml, private_key))

# 2. Exchange for OAuth token
POST https://{api_domain}/oauth/token
Content-Type: application/x-www-form-urlencoded

grant_type=urn:ietf:params:oauth:grant-type:saml2-bearer
&client_id={SF_CLIENT_ID}
&company_id={SF_COMPANY_ID}
&assertion={saml_assertion}

# Response
{
  "access_token": "eyJ...",
  "token_type": "Bearer",
  "expires_in": 86400
}`}</Pre>
            <DocTable
              headers={['Env Var', 'Value', 'Where to find']}
              rows={[
                ['SF_API_URL', 'https://api{dc}.successfactors.com', 'SF Admin → Company Settings → API Server'],
                ['SF_CLIENT_ID', 'Your OAuth app client ID', 'SF Admin → OAuth Applications'],
                ['SF_COMPANY_ID', 'Your SF company identifier', 'SF Admin → Company Info'],
                ['SF_CERT_PATH', 'Path to .pem private key', 'Your cert issued during OAuth app registration'],
              ]}
            />
          </SubSection>

          <SubSection title="Key API Endpoints">
            <DocTable
              headers={['Method', 'OData Path', 'RecRoot Use', 'SF Module']}
              rows={[
                ['GET', '/odata/v2/JobRequisition', 'Import open reqs as Jobs', 'RCM'],
                ['GET', '/odata/v2/Candidate', 'Sync existing candidate pool', 'RCM'],
                ['POST', '/odata/v2/Candidate', 'Push new RecRoot applicant', 'RCM'],
                ['POST', '/odata/v2/JobApplication', 'Link candidate to requisition', 'RCM'],
                ['PATCH', '/odata/v2/JobApplication({id})', 'Update application stage', 'RCM'],
                ['POST', '/odata/v2/EmpEmployment', 'Create new hire (worker record)', 'EC'],
                ['GET', '/odata/v2/PerPerson?$expand=employment', 'Sync employees for Talent Marketplace', 'EC'],
                ['POST', '/odata/v2/Offer', 'Push offer details into SF', 'RCM'],
              ]}
            />
          </SubSection>

          <SubSection title="Field Mapping">
            <MappingTable rows={[
              { rrField: 'job.title', erpField: 'JobRequisition.externalJobTitle', notes: 'String, max 100 chars' },
              { rrField: 'job.departmentId', erpField: 'JobRequisition.department', notes: 'SF department picklist value' },
              { rrField: 'candidate.email', erpField: 'Candidate.email', notes: 'Must be unique in SF' },
              { rrField: 'candidate.firstName', erpField: 'Candidate.firstName', notes: '' },
              { rrField: 'candidate.lastName', erpField: 'Candidate.lastName', notes: '' },
              { rrField: 'application.status', erpField: 'JobApplication.applicationStatus', notes: 'Map via STATUS_MAP below' },
              { rrField: 'offer.baseSalary', erpField: 'Offer.offerSalaryBase', notes: 'Numeric, ERP currency field' },
              { rrField: 'application.startDate', erpField: 'EmpEmployment.startDate', notes: 'ISO-8601 date' },
            ]} />
            <Pre>{`// backend/src/integrations/successfactors/status-map.ts
export const SF_STATUS_MAP: Record<ApplicationStatus, string> = {
  APPLIED:        'New',
  SCREENING:      'Phone Screen',
  TECHNICAL_SCREEN: 'Assessment',
  FIRST_ROUND:    'Interview 1',
  SECOND_ROUND:   'Interview 2',
  OFFER:          'Offer',
  HIRED:          'Hired',
  REJECTED:       'Declined',
  WITHDRAWN:      'Withdrawn',
};`}</Pre>
          </SubSection>

          <SubSection title="Intelligent Services (Webhooks)">
            <p style={{ fontSize: '0.82rem', color: '#64748b', marginBottom: '0.75rem' }}>
              SF pushes events via <strong>Intelligent Services</strong> (OData Notification or iFlow). Register a
              subscriber endpoint in <em>Admin → Intelligent Services Centre</em>.
            </p>
            <DocTable
              headers={['SF Event', 'RecRoot handler', 'Action']}
              rows={[
                ['RequisitionPosted', 'POST /api/webhooks/sf/requisition', 'Create or update Job'],
                ['RequisitionClosed', 'POST /api/webhooks/sf/requisition', 'Archive Job'],
                ['OfferApproved (EC)',  'POST /api/webhooks/sf/offer', 'Trigger onboarding checklist'],
              ]}
            />
            <Note type="warn">
              Intelligent Services subscriptions require <strong>SAP BTP Integration Suite (iFlow)</strong> or the
              legacy OData Notification Service. For simpler deployments, use a 5-minute poll on
              <Code>JobRequisition?$filter=lastModifiedDateTime gt &apos;{'{ts}'}&apos;</Code> instead.
            </Note>
          </SubSection>

          <SubSection title="Adapter Scaffold">
            <Pre>{`// backend/src/integrations/successfactors/sf.adapter.ts
import axios from 'axios';
import { getSFToken } from './sf.auth';

export class SuccessFactorsAdapter implements ErpAdapter {
  private baseUrl = process.env.SF_API_URL!;

  private async client() {
    const token = await getSFToken();
    return axios.create({
      baseURL: this.baseUrl,
      headers: { Authorization: \`Bearer \${token}\`, Accept: 'application/json' },
    });
  }

  async syncRequisitions(): Promise<SyncResult> {
    const http = await this.client();
    const { data } = await http.get('/odata/v2/JobRequisition', {
      params: { $filter: "status eq 'Open'", $select: 'requisitionId,externalJobTitle,department' },
    });
    // upsert into prisma Job model …
    return { created: 0, updated: 0, errors: [] };
  }

  async createWorker(application: Application): Promise<ErpWorkerRef> {
    const http = await this.client();
    const { data } = await http.post('/odata/v2/EmpEmployment', {
      personIdExternal: application.candidate.email,
      startDate: application.startDate,
      // … map remaining fields
    });
    return { erpId: data.d.userId, system: 'successfactors' };
  }
}`}</Pre>
          </SubSection>

          <Note type="tip">
            SF OData v2 is the stable production API. OData v4 support is available but inconsistent across modules —
            stay on v2 for RCM and EC until SF GA releases v4 parity.
          </Note>
        </ErpCard>
      </section>

      {/* ─────────────────────────────────────────── */}
      {/* 3. ORACLE FUSION HCM */}
      {/* ─────────────────────────────────────────── */}
      <section style={{ marginBottom: '2.5rem' }}>
        <SectionHeader num="03" title="Oracle Fusion HCM (Cloud)" subtitle="HCM REST API v11 · OTBI / BIP · Oracle Integration Cloud (OIC)" />

        <ErpCard
          logo="🔴"
          name="Oracle Fusion HCM"
          type="Cloud HCM — Recruiting, Global HR, Talent Management"
          version="HCM REST v11"
          authMethod="OAuth 2.0"
          protocol="REST + SOAP"
          effort="3–4 weeks"
          accentColor="#cc0000"
        >
          <SubSection title="Authentication">
            <p style={{ fontSize: '0.82rem', color: '#64748b', marginBottom: '0.75rem' }}>
              Oracle Fusion supports <strong>OAuth 2.0 Authorization Code</strong> (for user-delegated flows) and
              <strong> JWT Bearer</strong> (for server-to-server). For integration use JWT Bearer with a
              Confidential Application registered in IDCS/IAM.
            </p>
            <Pre>{`# 1. Register Confidential App in Oracle IDCS/IAM
#    Scopes: urn:opc:resource:consumer::all

# 2. Get token
POST https://{idcs-domain}/oauth2/v1/token
Content-Type: application/x-www-form-urlencoded
Authorization: Basic base64({client_id}:{client_secret})

grant_type=client_credentials
&scope=urn:opc:resource:consumer::all

# Response
{ "access_token": "eyJ...", "expires_in": 3600 }`}</Pre>
            <DocTable
              headers={['Env Var', 'Value', 'Where to find']}
              rows={[
                ['FUSION_BASE_URL', 'https://{pod}.oraclecloud.com', 'Oracle Cloud Console'],
                ['FUSION_IDCS_URL', 'https://idcs-{tenant}.identity.oraclecloud.com', 'Oracle Cloud Console → Identity'],
                ['FUSION_CLIENT_ID', 'Confidential App client ID', 'IDCS → Applications → Confidential App'],
                ['FUSION_CLIENT_SECRET', 'Confidential App client secret', 'IDCS → Applications'],
              ]}
            />
          </SubSection>

          <SubSection title="Key API Endpoints">
            <DocTable
              headers={['Method', 'Path', 'RecRoot Use', 'Module']}
              rows={[
                ['GET', '/hcmRestApi/resources/11.13.18.05/recruitingJobRequisitions', 'Import job reqs', 'Recruiting'],
                ['POST', '/hcmRestApi/resources/11.13.18.05/recruitingCandidates', 'Push candidate', 'Recruiting'],
                ['GET', '/hcmRestApi/resources/11.13.18.05/recruitingCandidates/{id}', 'Fetch candidate detail', 'Recruiting'],
                ['POST', '/hcmRestApi/resources/11.13.18.05/recruitingJobApplications', 'Create application', 'Recruiting'],
                ['PATCH', '/hcmRestApi/resources/11.13.18.05/recruitingJobApplications/{id}', 'Update phase/state', 'Recruiting'],
                ['POST', '/hcmRestApi/resources/11.13.18.05/workers', 'New hire record', 'Global HR'],
                ['GET', '/hcmRestApi/resources/11.13.18.05/workers?q=ActiveFlag=Y', 'Employee sync', 'Global HR'],
                ['POST', '/hcmRestApi/resources/11.13.18.05/jobOffers', 'Push offer', 'Recruiting'],
              ]}
            />
          </SubSection>

          <SubSection title="Field Mapping">
            <MappingTable rows={[
              { rrField: 'job.title', erpField: 'RequisitionTitle', notes: '' },
              { rrField: 'job.location', erpField: 'PrimaryLocation.LocationCode', notes: 'Must be valid Fusion location code' },
              { rrField: 'candidate.email', erpField: 'Email.EmailAddress', notes: 'Type = H1 (Home) or W1 (Work)' },
              { rrField: 'candidate.phone', erpField: 'Phone.PhoneNumber', notes: 'E.164 format' },
              { rrField: 'application.stage', erpField: 'Phase + State', notes: 'Fusion uses Phase (Interview) + State (Completed)' },
              { rrField: 'offer.baseSalary', erpField: 'ProposedSalary', notes: 'Requires SalaryBasisCode' },
              { rrField: 'offer.currency', erpField: 'CurrencyCode', notes: 'ISO-4217 3-letter code' },
            ]} />
          </SubSection>

          <SubSection title="Business Events (Webhooks)">
            <p style={{ fontSize: '0.82rem', color: '#64748b', marginBottom: '0.75rem' }}>
              Oracle Fusion delivers integration events via <strong>Oracle Integration Cloud (OIC)</strong>.
              Configure an HCM Adapter in OIC to subscribe to Business Events and forward to RecRoot.
            </p>
            <DocTable
              headers={['Fusion Event', 'Delivery via', 'RecRoot endpoint']}
              rows={[
                ['Requisition Opened', 'OIC HCM Adapter', 'POST /api/webhooks/fusion/requisition'],
                ['Offer Approved', 'OIC HCM Adapter', 'POST /api/webhooks/fusion/offer'],
                ['Worker Terminated', 'OIC HCM Adapter', 'POST /api/webhooks/fusion/employee'],
              ]}
            />
            <Note type="warn">
              Without OIC, you can use <strong>OTBI / BI Publisher scheduled reports</strong> exported as CSV and
              pulled by a nightly RecRoot cron job at <Code>GET /api/jobs/erp-sync?source=fusion</Code>. This is
              simpler but adds up to 24 h latency.
            </Note>
          </SubSection>

          <SubSection title="Adapter Scaffold">
            <Pre>{`// backend/src/integrations/fusion/fusion.adapter.ts
export class OracleFusionAdapter implements ErpAdapter {
  private baseUrl = process.env.FUSION_BASE_URL!;

  private async client() {
    const token = await getFusionToken();
    return axios.create({
      baseURL: \`\${this.baseUrl}/hcmRestApi/resources/11.13.18.05\`,
      headers: { Authorization: \`Bearer \${token}\` },
    });
  }

  async syncRequisitions(): Promise<SyncResult> {
    const http = await this.client();
    const { data } = await http.get('/recruitingJobRequisitions', {
      params: { q: 'PhaseCode=OPEN', fields: 'RequisitionId,RequisitionTitle,PrimaryLocation' },
    });
    // upsert …
    return { created: 0, updated: 0, errors: [] };
  }

  async createWorker(application: Application): Promise<ErpWorkerRef> {
    const http = await this.client();
    const { data } = await http.post('/workers', {
      EffectiveDate: application.startDate?.toISOString().split('T')[0],
      PersonTypeCode: 'EMP',
      LegislationCode: 'US',
      // names, phone, address …
    });
    return { erpId: data.PersonId, system: 'oracle-fusion' };
  }
}`}</Pre>
          </SubSection>

          <Note type="tip">
            The Fusion HCM REST API version string (<Code>11.13.18.05</Code>) changes with quarterly patches.
            Store it as env var <Code>FUSION_API_VERSION</Code> and redeploy rather than hardcoding.
          </Note>
        </ErpCard>
      </section>

      {/* ─────────────────────────────────────────── */}
      {/* 4. ORACLE PEOPLESOFT */}
      {/* ─────────────────────────────────────────── */}
      <section style={{ marginBottom: '2.5rem' }}>
        <SectionHeader num="04" title="Oracle PeopleSoft HCM" subtitle="Integration Broker · REST CI Services · On-Premise or PeopleSoft Cloud" />

        <ErpCard
          logo="🟠"
          name="Oracle PeopleSoft HCM"
          type="On-Premise / Cloud — Talent Acquisition Manager (TAM) + ePro + HR"
          version="PT 8.59+"
          authMethod="OAuth 2.0 / Basic"
          protocol="REST (IB)"
          effort="4–5 weeks"
          accentColor="#f97316"
        >
          <SubSection title="Authentication">
            <p style={{ fontSize: '0.82rem', color: '#64748b', marginBottom: '0.75rem' }}>
              PeopleSoft Integration Broker supports <strong>Basic Auth</strong> (simple, but avoid in production)
              and <strong>OAuth 2.0</strong> introduced in PeopleTools 8.56. For on-prem deployments behind a
              corporate firewall, a dedicated <em>Integration User</em> with minimal RBAC is common.
            </p>
            <Pre>{`# Basic Auth (dev/test only)
GET https://{ps_host}/PSIGW/RESTListeningConnector/{node}/HCM_JOBOPENING.v1.get.json
Authorization: Basic base64({user}:{pass})

# OAuth 2.0 (PT 8.56+)
POST https://{ps_host}/PSIGW/RESTListeningConnector/{node}/OAUTH_TOKEN.v1.post.json
{ "grant_type": "client_credentials",
  "client_id": "{client_id}",
  "client_secret": "{secret}" }

# Use token
Authorization: Bearer {access_token}`}</Pre>
            <DocTable
              headers={['Env Var', 'Value', 'Notes']}
              rows={[
                ['PS_HOST', 'https://psft.yourcompany.com', 'On-prem or PS Cloud hostname'],
                ['PS_NODE', 'HCMNA', 'Default Integration Broker node for HCM'],
                ['PS_CLIENT_ID', 'OAuth client ID', 'Created in PS Admin → Security → OAuth'],
                ['PS_CLIENT_SECRET', 'OAuth client secret', ''],
                ['PS_SERVICE_NAMESPACE', 'http://xmlns.oracle.com/Enterprise/HCM/services', 'Default WSDL namespace'],
              ]}
            />
          </SubSection>

          <SubSection title="Key Service Operations">
            <p style={{ fontSize: '0.82rem', color: '#64748b', marginBottom: '0.75rem' }}>
              PeopleSoft exposes REST via <strong>Component Interface (CI) REST services</strong> and
              <strong> Integration Broker service operations</strong>. CI REST is simpler; IB gives full event routing.
            </p>
            <DocTable
              headers={['Method', 'Service Operation', 'RecRoot Use', 'Module']}
              rows={[
                ['GET', 'HCM_JOBOPENING.v1.get', 'Import job openings', 'TAM'],
                ['POST', 'HCM_JOBOPENING.v1.post', 'Create requisition from RecRoot', 'TAM'],
                ['GET', 'HCM_APPLICANT.v1.get', 'Fetch applicant list', 'TAM'],
                ['POST', 'HCM_APPLICANT.v1.post', 'Push candidate from RecRoot', 'TAM'],
                ['POST', 'HCM_APP_DISP.v1.post', 'Update applicant disposition (stage)', 'TAM'],
                ['POST', 'EMPLOYEE_HIRE.v1.post', 'New hire transaction', 'HR Core'],
                ['GET', 'PERSONAL_DATA.v1.get', 'Employee sync for talent marketplace', 'HR Core'],
              ]}
            />
            <Note type="info">
              The exact service operation names depend on your PeopleSoft HCM version and what your admin has
              exposed. Run <Code>GET /PSIGW/RESTListeningConnector/{'{node}'}</Code> with no path to list all
              registered service operations.
            </Note>
          </SubSection>

          <SubSection title="Field Mapping">
            <MappingTable rows={[
              { rrField: 'job.title', erpField: 'POSITION_DATA.DESCR', notes: 'From Position Management or Job Code table' },
              { rrField: 'job.departmentId', erpField: 'JOB_DATA.DEPTID', notes: 'PS Department Table (DEPT_TBL) ID' },
              { rrField: 'candidate.email', erpField: 'EMAIL_ADDRESSES.EMAIL_ADDR', notes: 'EMAIL_TYPE = PRI (Primary)' },
              { rrField: 'candidate.firstName', erpField: 'NAMES.FIRST_NAME', notes: 'NAME_TYPE = PRI' },
              { rrField: 'candidate.lastName', erpField: 'NAMES.LAST_NAME', notes: '' },
              { rrField: 'application.status', erpField: 'HRS_APPLICANT.HRS_DISP_STATUS', notes: 'Map via DISPOSITION_MAP below' },
              { rrField: 'offer.baseSalary', erpField: 'COMPENSATION.COMPRATE', notes: 'COMP_FREQUENCY = A (Annual)' },
            ]} />
            <Pre>{`// backend/src/integrations/peoplesoft/disposition-map.ts
export const PS_DISPOSITION_MAP: Record<ApplicationStatus, string> = {
  APPLIED:          '010',  // Pending
  SCREENING:        '015',  // Phone Screen
  TECHNICAL_SCREEN: '020',  // Test / Assessment
  FIRST_ROUND:      '030',  // Interview
  SECOND_ROUND:     '035',  // 2nd Interview
  OFFER:            '040',  // Offer
  HIRED:            '090',  // Hired
  REJECTED:         '065',  // Reject
  WITHDRAWN:        '070',  // Withdrawn by Applicant
};`}</Pre>
          </SubSection>

          <SubSection title="Integration Broker Message Channels (Events)">
            <p style={{ fontSize: '0.82rem', color: '#64748b', marginBottom: '0.75rem' }}>
              PeopleSoft IB can publish asynchronous messages on channels. Subscribe RecRoot as an
              <strong> Outbound Routing</strong> target using a REST Connector or HTTP Target Connector.
            </p>
            <DocTable
              headers={['IB Message', 'Channel', 'RecRoot endpoint']}
              rows={[
                ['HCM_JOBOPENING_SYNC', 'HCM_RECRUITING', 'POST /api/webhooks/ps/requisition'],
                ['HCM_HIRE_EMPLOYEE', 'HCM_HIRE', 'POST /api/webhooks/ps/hire-confirm'],
                ['PERSONAL_DATA_SYNC', 'EMPLOYEE_DATA', 'POST /api/webhooks/ps/employee'],
              ]}
            />
          </SubSection>

          <SubSection title="Adapter Scaffold">
            <Pre>{`// backend/src/integrations/peoplesoft/ps.adapter.ts
export class PeopleSoftAdapter implements ErpAdapter {
  private host = process.env.PS_HOST!;
  private node = process.env.PS_NODE ?? 'HCMNA';

  private url(op: string) {
    return \`\${this.host}/PSIGW/RESTListeningConnector/\${this.node}/\${op}\`;
  }

  async syncRequisitions(): Promise<SyncResult> {
    const token = await getPSToken();
    const { data } = await axios.get(this.url('HCM_JOBOPENING.v1.get'), {
      headers: { Authorization: \`Bearer \${token}\` },
      params: { STATUS: 'A' }, // Active openings only
    });
    // map data.HRS_JOB_OPENING[] → prisma Job upsert …
    return { created: 0, updated: 0, errors: [] };
  }

  async createWorker(application: Application): Promise<ErpWorkerRef> {
    const token = await getPSToken();
    const { data } = await axios.post(this.url('EMPLOYEE_HIRE.v1.post'), {
      HIRE_DATE:    application.startDate?.toISOString().split('T')[0],
      EMPLID:       application.candidate.email, // or auto-generate
      // name, dept, job code …
    }, { headers: { Authorization: \`Bearer \${token}\` } });
    return { erpId: data.EMPLID, system: 'peoplesoft' };
  }
}`}</Pre>
          </SubSection>

          <Note type="warn">
            PeopleSoft on-prem is often behind a corporate firewall. You will need a <strong>DMZ proxy</strong> or
            <strong> VPN tunnel</strong> for RecRoot (cloud) to reach Integration Broker. Work with the customer's
            infrastructure team to whitelist RecRoot&apos;s static egress IPs early in the engagement.
          </Note>
        </ErpCard>
      </section>

      {/* ─────────────────────────────────────────── */}
      {/* 5. WORKDAY */}
      {/* ─────────────────────────────────────────── */}
      <section style={{ marginBottom: '2.5rem' }}>
        <SectionHeader num="05" title="Workday HCM" subtitle="Workday REST API · RAAS / RaaS Reports · OAuth 2.0 + ISU" />

        <ErpCard
          logo="🟢"
          name="Workday HCM"
          type="Cloud HCM — Recruiting, Human Capital Management, Talent & Performance"
          version="v40+ REST"
          authMethod="OAuth 2.0 + ISU"
          protocol="REST + RAAS"
          effort="3–4 weeks"
          accentColor="#0095d3"
        >
          <SubSection title="Authentication">
            <p style={{ fontSize: '0.82rem', color: '#64748b', marginBottom: '0.75rem' }}>
              Workday uses <strong>OAuth 2.0</strong> with an <strong>Integration System User (ISU)</strong>.
              Register an API Client in Workday with a <em>Non-Expiring Refresh Token</em> for server-to-server flows.
            </p>
            <Pre>{`# 1. Create Integration System User (ISU) in Workday tenant
#    Security → Integration System Users → Create ISU
#    Assign security group with recruiting + HCM permissions

# 2. Register API Client (OAuth)
#    Workday → API Clients → Register API Client for Integrations
#    Client type: Bearer token (non-expiring)

# 3. Get refresh token from Workday keychain
#    Workday → View API Clients → {client} → API Client Keychain → Refresh Tokens

# 4. Exchange refresh token for access token
POST https://{tenant}.workday.com/ccx/oauth2/{tenant}/token
Content-Type: application/x-www-form-urlencoded

grant_type=refresh_token
&client_id={WD_CLIENT_ID}
&client_secret={WD_CLIENT_SECRET}
&refresh_token={WD_REFRESH_TOKEN}

# Response
{ "access_token": "eyJ...", "expires_in": 3600 }`}</Pre>
            <DocTable
              headers={['Env Var', 'Value', 'Where to find']}
              rows={[
                ['WD_TENANT', 'yourcompany', 'Workday tenant subdomain'],
                ['WD_CLIENT_ID', 'OAuth API Client ID', 'Workday → API Clients → your client'],
                ['WD_CLIENT_SECRET', 'OAuth API Client secret', 'Workday → API Clients → client secret'],
                ['WD_REFRESH_TOKEN', 'Non-expiring refresh token', 'Workday → API Clients → Keychain → Refresh Tokens'],
                ['WD_RAAS_URL', 'https://{tenant}.workday.com/ccx/service/...', 'RAAS report URL from Workday report'],
              ]}
            />
          </SubSection>

          <SubSection title="Key REST Endpoints">
            <DocTable
              headers={['Method', 'Path', 'RecRoot Use', 'Domain']}
              rows={[
                ['GET', '/api/recruiting/v1/jobPostings', 'Import active job postings', 'Recruiting'],
                ['POST', '/api/recruiting/v1/candidates', 'Push candidate from RecRoot', 'Recruiting'],
                ['GET', '/api/recruiting/v1/candidates/{id}', 'Fetch candidate details', 'Recruiting'],
                ['POST', '/api/recruiting/v1/jobApplications', 'Create application', 'Recruiting'],
                ['PATCH', '/api/recruiting/v1/jobApplications/{id}/moveForward', 'Advance stage', 'Recruiting'],
                ['POST', '/api/recruiting/v1/offers', 'Create offer', 'Recruiting'],
                ['POST', '/api/hcm/v1/workers', 'Hire worker', 'HCM'],
                ['GET', '/api/hcm/v1/workers?includeTerminated=false', 'Employee sync', 'HCM'],
              ]}
            />
            <Note type="info">
              Workday REST endpoints follow the pattern <Code>https://{'{tenant}'}.workday.com/api/{'{domain}'}/v{'{n}'}/</Code>.
              The exact version number can be found in Workday Community Release Notes each release cycle.
              Pin the version in <Code>WD_API_VERSION</Code> env var.
            </Note>
          </SubSection>

          <SubSection title="RAAS (Report-as-a-Service)">
            <p style={{ fontSize: '0.82rem', color: '#64748b', marginBottom: '0.75rem' }}>
              For bulk data (employees, org hierarchy, cost centres) use <strong>RAAS</strong> — Workday custom
              reports exposed as REST endpoints returning JSON/XML. This avoids per-record REST calls and is the
              recommended approach for nightly sync.
            </p>
            <Pre>{`# Create a Custom Report in Workday:
#   Reports → Create Report → type: Advanced
#   Fields: Employee_ID, First_Name, Last_Name, Email, Department, Job_Title, Skills
#   Share with ISU security group → Enable as a Web Service

# RAAS endpoint format
GET https://{tenant}.workday.com/ccx/service/customreport2/{tenant}/{ISU}/{ReportName}
    ?format=json
Authorization: Bearer {access_token}

# RecRoot cron job (nightly)
# GET /api/jobs/erp-sync?source=workday
# → calls RAAS → upserts User.skills / currentRole for Talent Marketplace`}</Pre>
          </SubSection>

          <SubSection title="Field Mapping">
            <MappingTable rows={[
              { rrField: 'job.title', erpField: 'Job_Profile.Job_Profile_Name', notes: '' },
              { rrField: 'job.location', erpField: 'Location.Location_Name', notes: 'Must match Workday location value' },
              { rrField: 'candidate.email', erpField: 'Contact_Information.Email_Address', notes: 'Usage_Type = HOME' },
              { rrField: 'candidate.skills', erpField: 'Worker_Skills.Skill_Name[]', notes: 'Array; Workday Skills Cloud' },
              { rrField: 'application.stage', erpField: 'Candidate_Stage.Stage_ID', notes: 'Map via STAGE_MAP below' },
              { rrField: 'offer.baseSalary', erpField: 'Compensation_Grade.Amount', notes: 'Include Currency_Code' },
              { rrField: 'offer.startDate', erpField: 'Hire_Date', notes: 'ISO-8601 YYYY-MM-DD' },
            ]} />
            <Pre>{`// backend/src/integrations/workday/stage-map.ts
export const WD_STAGE_MAP: Record<ApplicationStatus, string> = {
  APPLIED:          '5b5c8f2...',  // Workday Stage ID for "Review"
  SCREENING:        '6a4d9e1...',  // "Phone Screen"
  TECHNICAL_SCREEN: '7c3b8f5...',  // "Assessment"
  FIRST_ROUND:      '8e2a7d4...',  // "Interview"
  SECOND_ROUND:     '9f1b6c3...',  // "Final Interview"
  OFFER:            'a0c5f2e...',  // "Offer"
  HIRED:            'b1d4e3f...',  // "Hired"
  REJECTED:         'c2e3d2a...',  // "Declined"
  WITHDRAWN:        'd3f2c1b...',  // "Withdrawn"
};
// Note: Stage IDs are tenant-specific WIDs — fetch from
// GET /api/recruiting/v1/stagesSetups to get your tenant's WIDs`}</Pre>
          </SubSection>

          <SubSection title="Event Notifications">
            <p style={{ fontSize: '0.82rem', color: '#64748b', marginBottom: '0.75rem' }}>
              Workday supports <strong>Event Notifications</strong> via the Workday Notification Framework
              and via <strong>Workday Studio</strong> integrations for push scenarios.
            </p>
            <DocTable
              headers={['Workday Event', 'Delivery', 'RecRoot endpoint']}
              rows={[
                ['Recruiting: Job Requisition Posted', 'Notification Service', 'POST /api/webhooks/workday/requisition'],
                ['Recruiting: Offer Approved', 'Notification Service', 'POST /api/webhooks/workday/offer'],
                ['HCM: Worker Terminated', 'Studio Integration', 'POST /api/webhooks/workday/employee'],
              ]}
            />
          </SubSection>

          <SubSection title="Adapter Scaffold">
            <Pre>{`// backend/src/integrations/workday/wd.adapter.ts
export class WorkdayAdapter implements ErpAdapter {
  private base = \`https://\${process.env.WD_TENANT}.workday.com/api\`;

  private async client(domain: string, version = 'v1') {
    const token = await getWDToken();
    return axios.create({
      baseURL: \`\${this.base}/\${domain}/\${version}\`,
      headers: { Authorization: \`Bearer \${token}\` },
    });
  }

  async syncRequisitions(): Promise<SyncResult> {
    const http = await this.client('recruiting');
    const { data } = await http.get('/jobPostings', {
      params: { status: 'Open', limit: 100 },
    });
    // map data.data[] → prisma Job upsert …
    return { created: 0, updated: 0, errors: [] };
  }

  async createWorker(application: Application): Promise<ErpWorkerRef> {
    const http = await this.client('hcm');
    const { data } = await http.post('/workers', {
      hireDate: application.startDate?.toISOString().split('T')[0],
      jobProfile: { id: application.job.erpRefId },
      // name, location, compensation …
    });
    return { erpId: data.id, system: 'workday' };
  }
}`}</Pre>
          </SubSection>

          <Note type="tip">
            Workday&apos;s <strong>Skills Cloud</strong> (skills ontology built into the platform) maps well to
            RecRoot&apos;s Skills Intelligence Graph. Syncing <Code>Worker_Skills</Code> via RAAS into
            <Code>User.skills[]</Code> powers the Internal Talent Marketplace with zero extra AI calls for
            existing Workday customers.
          </Note>
        </ErpCard>
      </section>

      {/* ─────────────────────────────────────────── */}
      {/* 6. RECROOT API — ERP-FACING ENDPOINTS */}
      {/* ─────────────────────────────────────────── */}
      <section style={{ marginBottom: '2.5rem' }}>
        <SectionHeader num="06" title="RecRoot ERP-Facing API" subtitle="Endpoints the ERP (or its middleware) calls on RecRoot" />
        <DocTable
          headers={['Method', 'Path', 'Auth', 'Description']}
          rows={[
            ['POST', '/api/webhooks/sf/requisition', 'Shared secret (X-Webhook-Token)', 'Receive SF requisition create/update event'],
            ['POST', '/api/webhooks/sf/offer', 'Shared secret', 'Receive SF offer approval → trigger onboarding'],
            ['POST', '/api/webhooks/fusion/requisition', 'Shared secret', 'Receive Oracle Fusion requisition event'],
            ['POST', '/api/webhooks/fusion/offer', 'Shared secret', 'Receive Fusion offer event'],
            ['POST', '/api/webhooks/ps/requisition', 'Shared secret', 'Receive PeopleSoft IB requisition message'],
            ['POST', '/api/webhooks/ps/hire-confirm', 'Shared secret', 'Receive PeopleSoft hire confirmation'],
            ['POST', '/api/webhooks/workday/requisition', 'Shared secret', 'Receive Workday requisition notification'],
            ['POST', '/api/webhooks/workday/offer', 'Shared secret', 'Receive Workday offer approval notification'],
            ['GET', '/api/jobs/erp-sync', 'JWT (HR_ADMIN)', 'Manually trigger inbound sync for ?source=sf|fusion|ps|workday'],
            ['GET', '/api/erp/status', 'JWT (HR_ADMIN)', 'Check last sync timestamp + error counts per ERP adapter'],
          ]}
        />
        <Note type="info">
          All inbound webhook endpoints verify a <Code>X-Webhook-Token</Code> header against
          <Code>ERP_WEBHOOK_SECRET</Code> env var (HMAC-SHA256 or static secret depending on ERP support).
          Set per-ERP secrets: <Code>SF_WEBHOOK_SECRET</Code>, <Code>FUSION_WEBHOOK_SECRET</Code>, etc.
        </Note>
      </section>

      {/* ─────────────────────────────────────────── */}
      {/* 7. SYNC STRATEGY & CONFLICT RESOLUTION */}
      {/* ─────────────────────────────────────────── */}
      <section style={{ marginBottom: '2.5rem' }}>
        <SectionHeader num="07" title="Sync Strategy & Conflict Resolution" />
        <SubSection title="Sync Modes">
          <DocTable
            headers={['Mode', 'Trigger', 'Use case', 'Latency']}
            rows={[
              ['Real-time webhook', 'ERP pushes event to RecRoot', 'Stage changes, offer approvals, new reqs', '<1 min'],
              ['Polling (short)', 'RecRoot polls ERP every 15 min', 'When webhooks are unavailable (on-prem PS)', '15 min'],
              ['Nightly batch (RAAS)', 'Scheduled cron 02:00 local', 'Employee master, org chart, cost centres', '~8 h'],
              ['Manual trigger', 'HR Admin → Settings → Sync Now', 'Initial setup, post-migration reconciliation', 'On demand'],
            ]}
          />
        </SubSection>

        <SubSection title="Conflict Resolution Rules">
          <DocTable
            headers={['Scenario', 'Winner', 'Reason']}
            rows={[
              ['Job title differs between RecRoot and ERP', 'ERP', 'ERP is system of record for approved headcount'],
              ['Candidate email updated in RecRoot', 'RecRoot', 'RecRoot owns the candidate relationship'],
              ['Application stage differs', 'Timestamp wins (latest)', 'Stage can advance in either system during transition'],
              ['Salary in offer differs', 'ERP', 'Compensation is HR-controlled in the ERP'],
              ['New hire record already exists in ERP', 'Skip + log warning', 'Idempotent check on ERP worker ID before POST'],
            ]}
          />
        </SubSection>

        <SubSection title="Error Handling">
          <Pre>{`// backend/src/integrations/sync-runner.ts

async function runSync(adapter: ErpAdapter, source: string) {
  const result = await adapter.syncRequisitions();

  if (result.errors.length > 0) {
    // Emit AuditLog entry for every error
    await prisma.auditLog.createMany({
      data: result.errors.map((e) => ({
        action: 'ERP_SYNC_ERROR' as AuditAction,
        entityType: 'Job',
        entityId:   e.id,
        explanation: e.message,
        aiModel:    null,
        inputSnapshot: { source },
      })),
    });
    // Alert HR Admin via Notification model if error count > threshold
    if (result.errors.length > 5) {
      await notifyHRAdmin(\`ERP sync from \${source} had \${result.errors.length} errors\`);
    }
  }
}`}</Pre>
        </SubSection>
      </section>

      {/* ─────────────────────────────────────────── */}
      {/* 8. ENVIRONMENT VARIABLES REFERENCE */}
      {/* ─────────────────────────────────────────── */}
      <section style={{ marginBottom: '2.5rem' }}>
        <SectionHeader num="08" title="Environment Variables Reference" />
        <DocTable
          headers={['Variable', 'ERP', 'Required', 'Description']}
          rows={[
            ['SF_API_URL', 'SuccessFactors', '✅', 'Base OData API URL'],
            ['SF_CLIENT_ID', 'SuccessFactors', '✅', 'OAuth client ID'],
            ['SF_COMPANY_ID', 'SuccessFactors', '✅', 'SF company identifier'],
            ['SF_CERT_PATH', 'SuccessFactors', '✅', 'Path to X.509 private key (.pem)'],
            ['SF_WEBHOOK_SECRET', 'SuccessFactors', '✅', 'Inbound webhook HMAC secret'],
            ['FUSION_BASE_URL', 'Oracle Fusion', '✅', 'Oracle Cloud pod base URL'],
            ['FUSION_IDCS_URL', 'Oracle Fusion', '✅', 'IDCS tenant URL for token exchange'],
            ['FUSION_CLIENT_ID', 'Oracle Fusion', '✅', 'Confidential App client ID'],
            ['FUSION_CLIENT_SECRET', 'Oracle Fusion', '✅', 'Confidential App secret'],
            ['FUSION_API_VERSION', 'Oracle Fusion', '', 'HCM REST version (default: 11.13.18.05)'],
            ['FUSION_WEBHOOK_SECRET', 'Oracle Fusion', '✅', 'Inbound webhook secret'],
            ['PS_HOST', 'PeopleSoft', '✅', 'PeopleSoft hostname'],
            ['PS_NODE', 'PeopleSoft', '', 'IB node name (default: HCMNA)'],
            ['PS_CLIENT_ID', 'PeopleSoft', '✅', 'OAuth client ID (PT 8.56+)'],
            ['PS_CLIENT_SECRET', 'PeopleSoft', '✅', 'OAuth client secret'],
            ['PS_WEBHOOK_SECRET', 'PeopleSoft', '✅', 'Inbound webhook secret'],
            ['WD_TENANT', 'Workday', '✅', 'Workday tenant subdomain'],
            ['WD_CLIENT_ID', 'Workday', '✅', 'API Client ID'],
            ['WD_CLIENT_SECRET', 'Workday', '✅', 'API Client secret'],
            ['WD_REFRESH_TOKEN', 'Workday', '✅', 'Non-expiring refresh token'],
            ['WD_RAAS_URL', 'Workday', '', 'RAAS report URL for employee sync'],
            ['WD_API_VERSION', 'Workday', '', 'REST API version (default: v1)'],
            ['WD_WEBHOOK_SECRET', 'Workday', '✅', 'Inbound webhook secret'],
            ['ERP_SYNC_CRON', 'All', '', 'Cron schedule for nightly batch (default: 0 2 * * *)'],
            ['ERP_ACTIVE', 'All', '', 'Comma-separated active adapters: sf,fusion,ps,workday'],
          ]}
        />
      </section>

      {/* ─────────────────────────────────────────── */}
      {/* 9. IMPLEMENTATION CHECKLIST */}
      {/* ─────────────────────────────────────────── */}
      <section style={{ marginBottom: '2.5rem' }}>
        <SectionHeader num="09" title="Implementation Checklist" />

        {[
          {
            phase: 'Phase 1 — Auth & Connectivity (Week 1)',
            color: '#1a5272',
            items: [
              'Register OAuth app / API Client in target ERP tenant',
              'Add all required env vars to .env (never commit secrets)',
              'Implement token exchange function + caching (cache for expires_in − 60 s)',
              'Write a health-check ping: GET /api/erp/status returns 200 with token validity',
              'Test connectivity from RecRoot host IP (firewall whitelist for on-prem PS)',
            ],
          },
          {
            phase: 'Phase 2 — Inbound Sync (Week 2)',
            color: '#5aab35',
            items: [
              'Implement syncRequisitions() — map ERP req fields to RecRoot Job model',
              'Add idempotency: upsert on erpRefId, do not duplicate existing jobs',
              'Register webhook endpoint (or configure polling cron)',
              'Test with a live requisition: create in ERP → verify Job appears in RecRoot',
              'Write AuditLog entries for every sync operation',
            ],
          },
          {
            phase: 'Phase 3 — Outbound Push (Week 3)',
            color: '#1e6e94',
            items: [
              'Implement createWorker() — map RecRoot Application → ERP new hire transaction',
              'Add pushStatusEvent() — call on every RecRoot stage/status change',
              'Handle ERP validation errors gracefully (bad dept code, missing mandatory field)',
              'Test end-to-end: RecRoot candidate accepted → worker record appears in ERP',
              'Verify offer fields (salary, currency, start date) round-trip correctly',
            ],
          },
          {
            phase: 'Phase 4 — Employee Sync & Talent Marketplace (Week 4)',
            color: '#448828',
            items: [
              'Configure RAAS report (Workday) or OData query for employee master pull',
              'Implement syncEmployees() → upsert User.skills / currentRole',
              'Schedule nightly batch cron (ERP_SYNC_CRON)',
              'Verify Internal Talent Marketplace surfaces correct internal matches',
              'UAT with HR Admin: manual sync, error review in audit log, status dashboard',
            ],
          },
        ].map((phase) => (
          <div key={phase.phase} style={{ marginBottom: '1.25rem' }}>
            <div style={{ fontWeight: 700, fontSize: '0.85rem', color: phase.color, marginBottom: '0.5rem' }}>
              {phase.phase}
            </div>
            <div style={{ paddingLeft: '0.75rem', borderLeft: `3px solid ${phase.color}33` }}>
              {phase.items.map((item) => (
                <div key={item} style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem', fontSize: '0.82rem', color: '#475569', marginBottom: '0.3rem' }}>
                  <span style={{ color: phase.color, marginTop: '0.1rem', flexShrink: 0 }}>☐</span>
                  {item}
                </div>
              ))}
            </div>
          </div>
        ))}

        <Note type="tip">
          The <Code>ERP_ACTIVE</Code> env var controls which adapters are instantiated at startup.
          Set <Code>ERP_ACTIVE=sf</Code> to activate only SuccessFactors during Phase 1, then add others
          progressively. Adapters not in <Code>ERP_ACTIVE</Code> are skipped in all sync runners and crons.
        </Note>
      </section>

      {/* footer */}
      <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: '1rem', fontSize: '0.75rem', color: '#94a3b8', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
        <span>RecRoot ERP Integration Guide · Internal Technical Reference · HR Admin only</span>
        <span>v1.0 · 2025</span>
      </div>
    </div>
  );
}
