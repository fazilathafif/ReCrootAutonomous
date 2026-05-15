import { Request, Response } from 'express';
import { z } from 'zod';
import path from 'path';
import { prisma } from '../app';
import { AuthRequest } from '../middleware/auth.middleware';
import { uploadFile } from '../services/storage.service';
import Anthropic from '@anthropic-ai/sdk';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const pdfParse = require('pdf-parse') as (buf: Buffer) => Promise<{ text: string }>;

const CreateCandidateSchema = z.object({
  email: z.string().email(),
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  phone: z.string().optional(),
  skills: z.array(z.string()).default([]),
  source: z.enum(['DIRECT', 'LINKEDIN', 'REFERRAL', 'JOB_BOARD', 'SOURCED', 'AGENCY']).default('DIRECT'),
});

export async function listCandidates(req: Request, res: Response): Promise<void> {
  const { search, source, limit = '20', offset = '0' } = req.query;
  const candidates = await prisma.candidate.findMany({
    where: {
      ...(source ? { source: source as any } : {}),
      ...(search
        ? {
            OR: [
              { firstName: { contains: search as string, mode: 'insensitive' } },
              { lastName: { contains: search as string, mode: 'insensitive' } },
              { email: { contains: search as string, mode: 'insensitive' } },
            ],
          }
        : {}),
    },
    include: { _count: { select: { applications: true } } },
    take: parseInt(limit as string),
    skip: parseInt(offset as string),
    orderBy: { createdAt: 'desc' },
  });
  const total = await prisma.candidate.count();
  res.json({ candidates, total });
}

export async function getCandidate(req: Request, res: Response): Promise<void> {
  const candidate = await prisma.candidate.findUnique({
    where: { id: req.params.id },
    include: {
      applications: { include: { job: true } },
      notes: { include: { author: { select: { firstName: true, lastName: true } } } },
    },
  });
  if (!candidate) {
    res.status(404).json({ error: 'Candidate not found' });
    return;
  }
  res.json({ candidate });
}

export async function getMyProfile(req: AuthRequest, res: Response): Promise<void> {
  const candidate = await prisma.candidate.findFirst({
    where: { email: req.user!.email, tenantId: req.user!.tenantId },
  });
  if (!candidate) {
    res.status(404).json({ error: 'Candidate profile not found' });
    return;
  }
  res.json({ candidate });
}

export async function createCandidate(req: AuthRequest, res: Response): Promise<void> {
  const parsed = CreateCandidateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }
  const candidate = await prisma.candidate.create({ data: { ...parsed.data, tenantId: req.user!.tenantId } });
  res.status(201).json({ candidate });
}

export async function updateCandidate(req: Request, res: Response): Promise<void> {
  const candidate = await prisma.candidate.update({
    where: { id: req.params.id },
    data: req.body,
  });
  res.json({ candidate });
}

export async function updateMyProfile(req: AuthRequest, res: Response): Promise<void> {
  const existing = await prisma.candidate.findFirst({ where: { email: req.user!.email, tenantId: req.user!.tenantId } });
  if (!existing) { res.status(404).json({ error: 'Candidate profile not found' }); return; }
  const candidate = await prisma.candidate.update({ where: { id: existing.id }, data: req.body });
  res.json({ candidate });
}

export async function uploadResume(req: AuthRequest, res: Response): Promise<void> {
  if (!req.file) {
    res.status(400).json({ error: 'No file uploaded.' });
    return;
  }

  // Extract text from PDF or treat as plain text
  let cvText = '';
  try {
    if (req.file.mimetype === 'application/pdf') {
      const pdfData = await pdfParse(req.file.buffer);
      cvText = pdfData.text;
    } else {
      cvText = req.file.buffer.toString('utf-8');
    }
  } catch {
    res.status(422).json({ error: 'Could not read file. Please upload a valid PDF or text file.' });
    return;
  }

  if (!cvText.trim()) {
    res.status(422).json({ error: 'The uploaded file appears to be empty or unreadable.' });
    return;
  }

  if (!process.env.ANTHROPIC_API_KEY) {
    res.status(503).json({ error: 'AI parsing is not configured. Please set ANTHROPIC_API_KEY.' });
    return;
  }

  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

  const message = await client.messages.create({
    model: 'claude-haiku-4-5-20251001',
    max_tokens: 1024,
    messages: [{
      role: 'user',
      content: `Extract structured data from this CV/resume. Return ONLY a valid JSON object with these exact fields:
{
  "firstName": string or null,
  "lastName": string or null,
  "phone": string or null,
  "location": string or null,
  "currentTitle": string or null,
  "currentCompany": string or null,
  "yearsOfExp": number or null,
  "skills": string[],
  "linkedinUrl": string or null,
  "portfolioUrl": string or null,
  "summary": string
}

Rules:
- skills: only technical skills (programming languages, frameworks, tools, cloud platforms)
- yearsOfExp: total years in the field as a number, estimate from dates if not stated
- summary: 2-3 sentence professional summary based on their experience
- Return null for any field not found in the CV

CV text:
${cvText.substring(0, 6000)}

Return ONLY the JSON object, no markdown, no explanation.`,
    }],
  });

  let extracted: any = {};
  try {
    const rawText = (message.content[0] as any).text.trim();
    const jsonStart = rawText.indexOf('{');
    const jsonEnd = rawText.lastIndexOf('}');
    extracted = JSON.parse(rawText.slice(jsonStart, jsonEnd + 1));
  } catch {
    res.status(500).json({ error: 'AI could not parse the CV. Please try again.' });
    return;
  }

  // Update the candidate record with extracted data
  const updateData: any = {};
  if (extracted.phone) updateData.phone = extracted.phone;
  if (extracted.location) updateData.location = extracted.location;
  if (extracted.currentTitle) updateData.currentTitle = extracted.currentTitle;
  if (extracted.currentCompany) updateData.currentCompany = extracted.currentCompany;
  if (extracted.yearsOfExp != null) updateData.yearsOfExp = extracted.yearsOfExp;
  if (Array.isArray(extracted.skills) && extracted.skills.length) updateData.skills = extracted.skills;
  if (extracted.linkedinUrl) updateData.linkedinUrl = extracted.linkedinUrl;
  if (extracted.portfolioUrl) updateData.portfolioUrl = extracted.portfolioUrl;

  const candidateRecord = await prisma.candidate.findFirst({ where: { email: req.user!.email, tenantId: req.user!.tenantId } });
  if (!candidateRecord) { res.status(404).json({ error: 'Candidate profile not found' }); return; }

  // Upload resume to R2 (if configured) and record URL
  if (req.file && process.env.R2_ENDPOINT) {
    try {
      const ext = path.extname(req.file.originalname) || '.pdf';
      const key = `resumes/${candidateRecord.id}-${Date.now()}${ext}`;
      updateData.resumeUrl = await uploadFile(req.file.buffer, key, req.file.mimetype);
    } catch {
      // Non-fatal: R2 upload failure doesn't block AI extraction
    }
  }

  const candidate = await prisma.candidate.update({
    where: { id: candidateRecord.id },
    data: updateData,
  });

  res.json({ candidate, summary: extracted.summary ?? '' });
}

// ── Candidate: AI learning path suggestions ───────────────────────────────────

export async function getLearningPath(req: AuthRequest, res: Response): Promise<void> {
  const candidate = await prisma.candidate.findFirst({
    where: { email: req.user!.email, tenantId: req.user!.tenantId },
    include: { applications: { include: { job: { select: { title: true } } }, take: 5, orderBy: { createdAt: 'desc' } } },
  });

  if (!candidate) { res.status(404).json({ error: 'Candidate profile not found.' }); return; }

  const skillStr = candidate.skills?.join(', ') || 'No skills listed';
  const appliedJobs = (candidate.applications ?? []).map((a: any) => a.job?.title).filter(Boolean).join(', ') || 'None';

  const prompt = `You are a career development advisor. Generate a personalized learning path for this candidate.

Profile:
- Role: ${candidate.currentTitle ?? 'Unknown'}
- Experience: ${candidate.yearsOfExp ?? 0} years
- Skills: ${skillStr}
- Recently applied to: ${appliedJobs}

Generate exactly 3 skill areas to focus on, each with 2–3 specific resource recommendations.

Respond ONLY with valid JSON:
{
  "skillAreas": [
    {
      "name": "...",
      "reason": "...",
      "level": "beginner|intermediate|advanced",
      "resources": [
        {"title": "...", "type": "course|book|tutorial|project", "duration": "..."}
      ]
    }
  ]
}`;

  try {
    const client = new Anthropic();
    const response = await client.messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 800,
      messages: [{ role: 'user', content: prompt }],
    });

    const raw = (response.content[0] as any).text.trim();
    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    const parsed = jsonMatch ? JSON.parse(jsonMatch[0]) : { skillAreas: [] };
    res.json(parsed);
  } catch {
    res.status(500).json({ error: 'Learning path temporarily unavailable.' });
  }
}

// ── Candidate: AI resume/bio enhancement ─────────────────────────────────────

export async function enhanceResume(req: AuthRequest, res: Response): Promise<void> {
  const candidate = await prisma.candidate.findFirst({
    where: { email: req.user!.email, tenantId: req.user!.tenantId },
    select: { firstName: true, lastName: true, currentTitle: true, currentCompany: true, yearsOfExp: true, skills: true, location: true },
  });

  if (!candidate) { res.status(404).json({ error: 'Candidate profile not found.' }); return; }

  const currentBio: string = (req.body?.currentBio ?? '').trim();

  const profileLines = [
    candidate.currentTitle && `Title: ${candidate.currentTitle}`,
    candidate.currentCompany && `Company: ${candidate.currentCompany}`,
    candidate.yearsOfExp != null && `Experience: ${candidate.yearsOfExp} years`,
    candidate.location && `Location: ${candidate.location}`,
    candidate.skills.length && `Skills: ${candidate.skills.join(', ')}`,
    currentBio && `Current summary: ${currentBio}`,
  ].filter(Boolean).join('\n');

  const prompt = `You are a professional resume writer. Write a compelling 3–4 sentence professional summary for this candidate that highlights their expertise, impact, and unique value.

Profile:
${profileLines || 'No profile data yet'}

Requirements:
- Use active, confident language
- Mention specific skills/technologies
- Sound authentic, not generic
- No bullet points, just a paragraph
- Do NOT start with "I" — use third-person or noun phrases

Respond with ONLY the summary text, no quotes, no labels.`;

  try {
    const client = new Anthropic();
    const response = await client.messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 300,
      messages: [{ role: 'user', content: prompt }],
    });

    const enhanced = (response.content[0] as any).text.trim();
    res.json({ enhanced });
  } catch {
    res.status(500).json({ error: 'Enhancement temporarily unavailable.' });
  }
}

// ── Candidate: AI job recommendations ─────────────────────────────────────────

export async function getRecommendations(req: AuthRequest, res: Response): Promise<void> {
  const candidate = await prisma.candidate.findFirst({
    where: { email: req.user!.email, tenantId: req.user!.tenantId },
    select: { firstName: true, currentTitle: true, currentCompany: true, skills: true, yearsOfExp: true },
  });

  if (!candidate) { res.status(404).json({ error: 'Candidate profile not found.' }); return; }

  const jobs = await prisma.job.findMany({
    where: { status: 'PUBLISHED' },
    include: { requisition: { select: { department: { select: { name: true } }, location: true } } },
    take: 20,
  });

  if (jobs.length === 0) { res.json({ recommendations: [] }); return; }

  const profileSummary = [
    candidate.currentTitle && `Current role: ${candidate.currentTitle}`,
    candidate.currentCompany && `Company: ${candidate.currentCompany}`,
    candidate.yearsOfExp != null && `Experience: ${candidate.yearsOfExp} years`,
    candidate.skills.length && `Skills: ${candidate.skills.join(', ')}`,
  ].filter(Boolean).join('\n');

  const jobList = jobs.map((j, i) =>
    `${i + 1}. ID:${j.id} | ${j.title} (${j.requisition?.department?.name ?? 'Unknown dept'}, ${j.requisition?.location ?? 'Remote'})`
  ).join('\n');

  const prompt = `You are a career advisor. Score each job's match with the candidate profile (0-100) and give a one-sentence reason.

Candidate:
${profileSummary || 'No profile data yet'}

Jobs:
${jobList}

Respond ONLY with a JSON array:
[{"jobId":"...","score":85,"reason":"..."},...]`;

  try {
    const client = new Anthropic();
    const response = await client.messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 800,
      messages: [{ role: 'user', content: prompt }],
    });

    const raw = (response.content[0] as any).text.trim();
    const arrMatch = raw.match(/\[[\s\S]*\]/);
    const recs = arrMatch ? JSON.parse(arrMatch[0]) : [];
    res.json({ recommendations: recs });
  } catch {
    res.status(500).json({ error: 'Recommendations temporarily unavailable.' });
  }
}
