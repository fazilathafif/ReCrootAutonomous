import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import path from 'path';
import rateLimit from 'express-rate-limit';
import { PrismaClient } from '@prisma/client';

import authRoutes from './routes/auth.routes';
import jobsRoutes from './routes/jobs.routes';
import candidatesRoutes from './routes/candidates.routes';
import applicationsRoutes from './routes/applications.routes';
import interviewsRoutes from './routes/interviews.routes';
import offersRoutes from './routes/offers.routes';
import analyticsRoutes from './routes/analytics.routes';
import assessmentsRoutes from './routes/assessments.routes';
import usersRoutes from './routes/users.routes';
import requisitionsRoutes from './routes/requisitions.routes';
import insightsRoutes from './routes/insights.routes';
import coachingRoutes from './routes/coaching.routes';
import reportsRoutes from './routes/reports.routes';
import skillsRoutes from './routes/skills.routes';
import complianceRoutes from './routes/compliance.routes';
import talentMarketplaceRoutes from './routes/talent-marketplace.routes';
import workforceRoutes from './routes/workforce.routes';
import externalRoutes from './routes/external.routes';
import billingRoutes from './routes/billing.routes';
import orchestrationRoutes from './routes/orchestration.routes';
import settingsRoutes from './routes/settings.routes';
import { errorHandler, notFound } from './middleware/error.middleware';

export const prisma = new PrismaClient();

const app = express();

app.use(helmet());
app.use(cors({ origin: process.env.CORS_ORIGIN || 'http://localhost:3000', credentials: true }));
app.use(morgan('dev'));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use('/uploads', express.static(path.join(process.cwd(), 'uploads')));

const limiter = rateLimit({ windowMs: 15 * 60 * 1000, max: process.env.NODE_ENV === 'production' ? 200 : 10000 });
app.use('/api/', limiter);

app.use('/api/auth', authRoutes);
app.use('/api/jobs', jobsRoutes);
app.use('/api/candidates', candidatesRoutes);
app.use('/api/applications', applicationsRoutes);
app.use('/api/interviews', interviewsRoutes);
app.use('/api/offers', offersRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/assessments', assessmentsRoutes);
app.use('/api/users', usersRoutes);
app.use('/api/requisitions', requisitionsRoutes);
app.use('/api/insights', insightsRoutes);
app.use('/api/coaching', coachingRoutes);
app.use('/api', reportsRoutes);
app.use('/api/orchestration', orchestrationRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/skills', skillsRoutes);
app.use('/api/compliance', complianceRoutes);
app.use('/api/talent-marketplace', talentMarketplaceRoutes);
app.use('/api/workforce', workforceRoutes);
app.use('/api/webhooks', externalRoutes);
app.use('/api/global', externalRoutes);
app.use('/api/billing', billingRoutes);

app.get('/api/health', (_req, res) => res.json({ status: 'ok', ts: new Date() }));

app.use(notFound);
app.use(errorHandler);

export default app;
