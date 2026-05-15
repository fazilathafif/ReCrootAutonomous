# TalentOS — AI-Powered Recruitment Management System

Full-stack, end-to-end Recruitment Management System with AI-driven insights, role-based dashboards, and a Kanban hiring pipeline.

## Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 14 (App Router), TypeScript, Tailwind CSS, Recharts, Zustand |
| Backend | Node.js, Express, TypeScript, Prisma ORM |
| Database | PostgreSQL 16 |
| Cache | Redis 7 |
| Infra | Docker Compose |

## Quick Start

### 1. Clone & configure environment

```bash
cp .env.example .env
```

### 2. Start with Docker Compose (recommended)

```bash
docker compose up -d
```

This starts Postgres, Redis, the API (port 4000), and the web app (port 3000).

### 3. Run database migrations & seed

```bash
docker compose exec api npx prisma migrate dev --name init
docker compose exec api npm run db:seed
```

### 4. Open the app

```
http://localhost:3000
```

---

## Local Development (without Docker)

### Backend

```bash
cd backend
npm install
cp ../.env.example .env        # edit DATABASE_URL to point to local Postgres
npx prisma generate
npx prisma migrate dev --name init
npm run db:seed
npm run dev                    # http://localhost:4000
```

### Frontend

```bash
cd frontend
npm install
cp ../.env.example .env.local  # set NEXT_PUBLIC_API_URL=http://localhost:4000/api
npm run dev                    # http://localhost:3000
```

---

## Demo Accounts

All accounts use password: `Password123!`

| Role | Email |
|---|---|
| Recruiter | recruiter@rms.dev |
| Hiring Manager | manager@rms.dev |
| Interviewer | interviewer@rms.dev |
| HR Admin | hr@rms.dev |
| Executive | executive@rms.dev |
| Candidate | candidate@rms.dev |

---

## Project Structure

```
Recruitment-App/
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma       # Full data model (16 models)
│   │   └── seed.ts             # Demo data seeder
│   └── src/
│       ├── controllers/        # Auth, Jobs, Candidates, Applications, Interviews, Offers, Analytics
│       ├── middleware/         # JWT auth, RBAC, error handling
│       ├── routes/             # REST API routes
│       └── utils/              # JWT signing/verification
├── frontend/
│   ├── app/
│   │   ├── (auth)/             # Login, Register
│   │   └── (dashboard)/
│   │       ├── recruiter/      # Dashboard, Pipeline (Kanban), Candidates, Jobs
│   │       ├── candidate/      # Dashboard, Job Browse, Applications
│   │       ├── hiring-manager/ # Dashboard, Approvals, Shortlisting
│   │       ├── interviewer/    # Dashboard, Interviews, Feedback modal
│   │       ├── hr-admin/       # Dashboard, User management, Compliance
│   │       └── executive/      # Dashboard, Charts (funnel, hires, source mix, diversity)
│   ├── components/layout/      # Sidebar (role-aware nav), Header (dark mode, search)
│   ├── lib/                    # API client (axios + refresh interceptor), Zustand auth store
│   └── types/                  # Shared TypeScript types
└── docker-compose.yml
```

## API Endpoints

| Resource | Endpoint | Auth Required |
|---|---|---|
| Auth | `POST /api/auth/login` | No |
| Auth | `POST /api/auth/register` | No |
| Auth | `GET /api/auth/me` | Yes |
| Jobs | `GET /api/jobs` | No |
| Jobs | `POST /api/jobs` | Recruiter+ |
| Candidates | `GET /api/candidates` | Recruiter+ |
| Applications | `GET /api/applications` | Any |
| Applications | `PATCH /api/applications/:id/stage` | Recruiter+ |
| Interviews | `GET /api/interviews` | Any |
| Interviews | `POST /api/interviews/:id/feedback` | Interviewer+ |
| Offers | `GET /api/offers` | Recruiter+ |
| Analytics | `GET /api/analytics/overview` | Recruiter+ |

## Key Features

- **6 role-based dashboards** — each with tailored navigation and data
- **Kanban pipeline** — drag-and-drop candidates between hiring stages
- **AI score badges** — every candidate card shows an AI fit score
- **Executive analytics** — hiring funnel, monthly trend, source mix (pie), diversity progress bars (Recharts)
- **Interview feedback modal** — star-rating scorecard with per-skill scoring
- **HR compliance panel** — GDPR, EEO, SOC2, CCPA status at a glance
- **JWT auth with refresh tokens** — auto-refresh on 401, stored in localStorage
- **Dark mode** — toggle in header, persisted via CSS class
- **RBAC middleware** — all sensitive routes enforce role requirements
