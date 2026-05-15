/**
 * External Candidate Source Adapter
 *
 * Provides a standard interface for pulling candidate profiles from external
 * systems before the SEARCH_TALENT_POOL step runs. The mock implementation
 * below simulates a third-party API (LinkedIn Recruiter, CV-Library, Reed, etc.)
 * and upserts results into the local Candidate table.
 *
 * To swap in a real API:
 *   1. Implement ExternalSourceAdapter with your chosen provider
 *   2. Replace `new MockExternalSource()` in getExternalSource() below
 *   3. Map the provider's response shape to ExternalCandidate
 */

import { PrismaClient, CandidateSource } from '@prisma/client';

const prisma = new PrismaClient();

// ── Shared types ──────────────────────────────────────────────────────────────

export interface ExternalSourceQuery {
  jobTitle: string;
  requiredSkills: string[];
  location?: string;
  maxResults?: number;
  tenantId: string;
}

export interface ExternalCandidate {
  externalId: string;       // stable identifier from the external system
  firstName: string;
  lastName: string;
  email: string;
  skills: string[];
  yearsOfExp: number;
  currentTitle?: string | null;
  currentCompany?: string | null;
  location?: string | null;
  expectedSalary?: number | null;
  linkedinUrl?: string | null;
  source: CandidateSource;
}

export interface FetchResult {
  fetched: number;           // candidates returned by the external source
  upserted: number;          // new records written to the DB
  skipped: number;           // already existed (email match)
}

export interface ExternalSourceAdapter {
  readonly name: string;
  fetchAndSync(query: ExternalSourceQuery): Promise<FetchResult>;
}

// ── Mock implementation ───────────────────────────────────────────────────────
// Simulates an external talent API. Filters its pool by skills overlap with the
// job requirements and upserts matching candidates into the local DB.

const MOCK_POOL: ExternalCandidate[] = [
  // --- React / Frontend specialists ---
  { externalId: 'ext-001', firstName: 'Luca',      lastName: 'Ferrari',    email: 'luca.ferrari.ext@mock.com',     skills: ['React','TypeScript','Next.js','Tailwind CSS','Jest'],            yearsOfExp: 5,  currentTitle: 'Senior React Developer',      currentCompany: 'Treatwell',     location: 'London, UK',     expectedSalary: 82000,  linkedinUrl: 'https://linkedin.com/in/luca-ferrari',    source: CandidateSource.LINKEDIN },
  { externalId: 'ext-002', firstName: 'Chisom',    lastName: 'Eze',        email: 'chisom.eze.ext@mock.com',       skills: ['React','JavaScript','CSS','Webpack','Testing Library'],          yearsOfExp: 3,  currentTitle: 'Frontend Developer',          currentCompany: null,            location: 'London, UK',     expectedSalary: 58000,  linkedinUrl: null,                                       source: CandidateSource.JOB_BOARD },
  { externalId: 'ext-003', firstName: 'Petra',     lastName: 'Novak',      email: 'petra.novak.ext@mock.com',      skills: ['React','TypeScript','Redux Toolkit','Storybook','Cypress'],     yearsOfExp: 6,  currentTitle: 'Lead Frontend Engineer',      currentCompany: 'Mews',          location: 'Prague, CZ',     expectedSalary: 75000,  linkedinUrl: 'https://linkedin.com/in/petra-novak',     source: CandidateSource.SOURCED },
  { externalId: 'ext-004', firstName: 'Taiwo',     lastName: 'Adebayo',    email: 'taiwo.adebayo.ext@mock.com',    skills: ['React','TypeScript','GraphQL','Apollo Client','Vite'],          yearsOfExp: 4,  currentTitle: 'React Engineer',              currentCompany: 'Paystack',      location: 'London, UK',     expectedSalary: 72000,  linkedinUrl: 'https://linkedin.com/in/taiwo-adebayo',   source: CandidateSource.LINKEDIN },
  { externalId: 'ext-005', firstName: 'Soren',     lastName: 'Nielsen',    email: 'soren.nielsen.ext@mock.com',    skills: ['React','Next.js','TypeScript','Vercel','TanStack Query'],       yearsOfExp: 7,  currentTitle: 'Principal Frontend Engineer', currentCompany: 'Pleo',          location: 'Copenhagen, DK', expectedSalary: 98000,  linkedinUrl: 'https://linkedin.com/in/soren-nielsen',   source: CandidateSource.REFERRAL },
  { externalId: 'ext-006', firstName: 'Aditi',     lastName: 'Menon',      email: 'aditi.menon.ext@mock.com',      skills: ['React','Angular','TypeScript','RxJS','Material UI'],            yearsOfExp: 5,  currentTitle: 'Senior UI Developer',         currentCompany: 'Infosys',       location: 'London, UK',     expectedSalary: 78000,  linkedinUrl: 'https://linkedin.com/in/aditi-menon',     source: CandidateSource.AGENCY },
  { externalId: 'ext-007', firstName: 'Matteo',    lastName: 'Conti',      email: 'matteo.conti.ext@mock.com',     skills: ['React','TypeScript','Micro-frontends','NX','Node.js'],          yearsOfExp: 8,  currentTitle: 'Senior Software Engineer',    currentCompany: 'Bending Spoons',location: 'Milan, IT',      expectedSalary: 95000,  linkedinUrl: 'https://linkedin.com/in/matteo-conti',    source: CandidateSource.SOURCED },
  { externalId: 'ext-008', firstName: 'Ifeoma',    lastName: 'Nwachukwu',  email: 'ifeoma.nwachukwu.ext@mock.com', skills: ['React','TypeScript','CSS-in-JS','Design Tokens','a11y'],        yearsOfExp: 4,  currentTitle: 'Frontend Engineer',           currentCompany: null,            location: 'Lagos, NG',      expectedSalary: 55000,  linkedinUrl: null,                                       source: CandidateSource.JOB_BOARD },

  // --- Node.js / Backend ---
  { externalId: 'ext-009', firstName: 'Sven',      lastName: 'Larsson',    email: 'sven.larsson.ext@mock.com',     skills: ['Node.js','TypeScript','PostgreSQL','Fastify','Redis'],          yearsOfExp: 6,  currentTitle: 'Senior Node.js Engineer',     currentCompany: 'Klarna',        location: 'Stockholm, SE',  expectedSalary: 90000,  linkedinUrl: 'https://linkedin.com/in/sven-larsson',    source: CandidateSource.LINKEDIN },
  { externalId: 'ext-010', firstName: 'Nkechi',    lastName: 'Obi',        email: 'nkechi.obi.ext@mock.com',       skills: ['Python','Flask','PostgreSQL','Celery','Docker'],                yearsOfExp: 4,  currentTitle: 'Backend Developer',           currentCompany: 'Flutterwave',   location: 'London, UK',     expectedSalary: 70000,  linkedinUrl: 'https://linkedin.com/in/nkechi-obi',      source: CandidateSource.SOURCED },
  { externalId: 'ext-011', firstName: 'Dmitri',    lastName: 'Volkov',     email: 'dmitri.volkov.ext@mock.com',    skills: ['Go','gRPC','Kubernetes','PostgreSQL','NATS'],                   yearsOfExp: 7,  currentTitle: 'Systems Engineer',            currentCompany: 'Luxoft',        location: 'Warsaw, PL',     expectedSalary: 92000,  linkedinUrl: 'https://linkedin.com/in/dmitri-volkov',   source: CandidateSource.AGENCY },
  { externalId: 'ext-012', firstName: 'Awa',       lastName: 'Diop',       email: 'awa.diop.ext@mock.com',         skills: ['Node.js','TypeScript','Kafka','MongoDB','REST API'],            yearsOfExp: 5,  currentTitle: 'Backend Engineer',            currentCompany: 'Wave',          location: 'Dakar, SN',      expectedSalary: 65000,  linkedinUrl: 'https://linkedin.com/in/awa-diop',        source: CandidateSource.JOB_BOARD },
  { externalId: 'ext-013', firstName: 'Radu',      lastName: 'Popescu',    email: 'radu.popescu.ext@mock.com',     skills: ['Java','Spring Boot','AWS','RDS','SQS'],                        yearsOfExp: 8,  currentTitle: 'Senior Java Engineer',        currentCompany: 'UiPath',        location: 'Bucharest, RO',  expectedSalary: 88000,  linkedinUrl: 'https://linkedin.com/in/radu-popescu',    source: CandidateSource.LINKEDIN },

  // --- Full-Stack ---
  { externalId: 'ext-014', firstName: 'Zanele',    lastName: 'Mokoena',    email: 'zanele.mokoena.ext@mock.com',   skills: ['React','Node.js','TypeScript','PostgreSQL','Tailwind'],         yearsOfExp: 4,  currentTitle: 'Full-Stack Developer',        currentCompany: null,            location: 'Johannesburg, ZA',expectedSalary: 60000,  linkedinUrl: null,                                       source: CandidateSource.DIRECT },
  { externalId: 'ext-015', firstName: 'Aurelie',   lastName: 'Dupont',     email: 'aurelie.dupont.ext@mock.com',   skills: ['React','Python','FastAPI','PostgreSQL','Docker'],               yearsOfExp: 6,  currentTitle: 'Senior Full-Stack Engineer',  currentCompany: 'Doctolib',      location: 'Paris, FR',      expectedSalary: 85000,  linkedinUrl: 'https://linkedin.com/in/aurelie-dupont',  source: CandidateSource.SOURCED },
  { externalId: 'ext-016', firstName: 'Marek',     lastName: 'Novotny',    email: 'marek.novotny.ext@mock.com',    skills: ['Vue.js','Node.js','TypeScript','MySQL','Redis'],                yearsOfExp: 5,  currentTitle: 'Full-Stack Engineer',         currentCompany: 'Productboard',  location: 'Brno, CZ',       expectedSalary: 75000,  linkedinUrl: 'https://linkedin.com/in/marek-novotny',   source: CandidateSource.LINKEDIN },
  { externalId: 'ext-017', firstName: 'Aaliyah',   lastName: 'Hassan',     email: 'aaliyah.hassan.ext@mock.com',   skills: ['React','TypeScript','Node.js','GraphQL','Prisma'],              yearsOfExp: 3,  currentTitle: 'Junior Full-Stack Developer', currentCompany: null,            location: 'London, UK',     expectedSalary: 52000,  linkedinUrl: null,                                       source: CandidateSource.DIRECT },
  { externalId: 'ext-018', firstName: 'Giorgos',   lastName: 'Papadopoulos',email: 'giorgos.papadopoulos.ext@mock.com', skills: ['React','Next.js','TypeScript','Supabase','Edge Functions'], yearsOfExp: 5, currentTitle: 'Full-Stack Engineer',        currentCompany: 'Taxfix',        location: 'Berlin, DE',     expectedSalary: 82000,  linkedinUrl: 'https://linkedin.com/in/giorgos-papa',    source: CandidateSource.SOURCED },

  // --- DevOps / Cloud ---
  { externalId: 'ext-019', firstName: 'Kamila',    lastName: 'Wierzbicka', email: 'kamila.wierzbicka.ext@mock.com', skills: ['AWS','Terraform','Docker','Kubernetes','Python'],              yearsOfExp: 5,  currentTitle: 'DevOps Engineer',             currentCompany: 'Allegro',       location: 'Warsaw, PL',     expectedSalary: 80000,  linkedinUrl: 'https://linkedin.com/in/kamila-w',        source: CandidateSource.LINKEDIN },
  { externalId: 'ext-020', firstName: 'Sipho',     lastName: 'Ndlovu',     email: 'sipho.ndlovu.ext@mock.com',     skills: ['GCP','Terraform','Kubernetes','Helm','Go'],                    yearsOfExp: 6,  currentTitle: 'Platform Engineer',           currentCompany: 'Jumo',          location: 'Cape Town, ZA',  expectedSalary: 85000,  linkedinUrl: 'https://linkedin.com/in/sipho-ndlovu',    source: CandidateSource.AGENCY },

  // --- Data / ML ---
  { externalId: 'ext-021', firstName: 'Hana',      lastName: 'Kimura',     email: 'hana.kimura.ext@mock.com',      skills: ['Python','PyTorch','NLP','Hugging Face','MLflow'],               yearsOfExp: 4,  currentTitle: 'ML Engineer',                 currentCompany: 'Preferred Networks', location: 'Tokyo, JP',   expectedSalary: 90000,  linkedinUrl: 'https://linkedin.com/in/hana-kimura',     source: CandidateSource.SOURCED },
  { externalId: 'ext-022', firstName: 'Obi',       lastName: 'Nwosu',      email: 'obi.nwosu.ext@mock.com',        skills: ['Python','dbt','BigQuery','Airflow','SQL'],                     yearsOfExp: 5,  currentTitle: 'Senior Data Engineer',        currentCompany: 'Flutterwave',   location: 'London, UK',     expectedSalary: 85000,  linkedinUrl: 'https://linkedin.com/in/obi-nwosu',       source: CandidateSource.LINKEDIN },

  // --- AI Application / LLM ---
  { externalId: 'ext-023', firstName: 'Felipe',    lastName: 'Oliveira',   email: 'felipe.oliveira.ext@mock.com',  skills: ['React','LangChain','Anthropic API','TypeScript','Node.js'],    yearsOfExp: 4,  currentTitle: 'AI Product Engineer',         currentCompany: 'Lablab.ai',     location: 'Lisbon, PT',     expectedSalary: 80000,  linkedinUrl: 'https://linkedin.com/in/felipe-oliveira', source: CandidateSource.SOURCED },
  { externalId: 'ext-024', firstName: 'Jasmine',   lastName: 'Abara',      email: 'jasmine.abara.ext@mock.com',    skills: ['Python','OpenAI API','RAG','Pinecone','FastAPI'],               yearsOfExp: 3,  currentTitle: 'LLM Integration Developer',   currentCompany: null,            location: 'London, UK',     expectedSalary: 68000,  linkedinUrl: null,                                       source: CandidateSource.DIRECT },
];

// ── Helper: compute skill overlap score ──────────────────────────────────────

function skillOverlap(candidateSkills: string[], requiredSkills: string[]): number {
  if (requiredSkills.length === 0) return 1;
  const req = requiredSkills.map((s) => s.toLowerCase());
  const has = candidateSkills.map((s) => s.toLowerCase());
  const matches = req.filter((r) => has.some((h) => h.includes(r) || r.includes(h)));
  return matches.length / req.length;
}

// ── Mock adapter ──────────────────────────────────────────────────────────────

export class MockExternalSource implements ExternalSourceAdapter {
  readonly name = 'MockExternalSource';

  async fetchAndSync(query: ExternalSourceQuery): Promise<FetchResult> {
    const { requiredSkills, maxResults = 30 } = query;

    // Filter pool by skills overlap (>= 20% match) and sort by relevance
    const relevant = MOCK_POOL
      .map((c) => ({ candidate: c, score: skillOverlap(c.skills, requiredSkills) }))
      .filter(({ score }) => score >= 0.2)
      .sort((a, b) => b.score - a.score)
      .slice(0, maxResults)
      .map(({ candidate }) => candidate);

    let upserted = 0;
    let skipped = 0;

    for (const c of relevant) {
      const existing = await prisma.candidate.findFirst({ where: { email: c.email, tenantId: query.tenantId } });
      if (existing) {
        skipped++;
        continue;
      }

      await prisma.candidate.create({
        data: {
          firstName:      c.firstName,
          lastName:       c.lastName,
          email:          c.email,
          skills:         c.skills,
          yearsOfExp:     c.yearsOfExp,
          currentTitle:   c.currentTitle ?? null,
          currentCompany: c.currentCompany ?? null,
          location:       c.location ?? null,
          expectedSalary: c.expectedSalary ?? null,
          linkedinUrl:    c.linkedinUrl ?? null,
          source:         c.source,
          tenantId:       query.tenantId,
        },
      });
      upserted++;
    }

    return { fetched: relevant.length, upserted, skipped };
  }
}

// ── Factory — swap this for a real provider ───────────────────────────────────
// e.g. return new LinkedInRecruiterSource(process.env.LINKEDIN_API_KEY!);

export function getExternalSource(): ExternalSourceAdapter {
  return new MockExternalSource();
}
