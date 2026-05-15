import { Response } from 'express';
import { prisma } from '../app';
import { AuthRequest } from '../middleware/auth.middleware';
import Anthropic from '@anthropic-ai/sdk';

const ai = new Anthropic();
const MODEL = 'claude-haiku-4-5-20251001';

export async function listInternalMatches(_req: AuthRequest, res: Response): Promise<void> {
  const jobs = await prisma.job.findMany({
    where: { status: 'PUBLISHED' },
    include: { requisition: { select: { requirements: true, title: true } } },
    take: 10,
  });

  const users = await prisma.user.findMany({
    where: { role: { notIn: ['CANDIDATE'] }, skills: { isEmpty: false } },
    select: { id: true, firstName: true, lastName: true, skills: true, currentRole: true, yearsAtCompany: true, openToMove: true },
  });

  if (users.length === 0) {
    res.json({ matches: [] });
    return;
  }

  const matches = [];
  for (const job of jobs.slice(0, 5)) {
    const requirements = job.requisition?.requirements ?? '';
    const candidatesSnippet = users.slice(0, 15).map((u) => ({
      id: u.id,
      name: `${u.firstName} ${u.lastName}`,
      skills: u.skills,
      openToMove: u.openToMove,
    }));

    try {
      const response = await ai.messages.create({
        model: MODEL, max_tokens: 800,
        messages: [{
          role: 'user',
          content: `Rank internal employees for this role based on skill overlap.
Job: ${job.title}
Requirements: ${requirements.slice(0, 400)}
Employees: ${JSON.stringify(candidatesSnippet)}
Respond ONLY with valid JSON:
{"ranked":[{"userId":"...","name":"...","overlapScore":85,"rationale":"...","reskillingNeeded":["..."]}]}
Return top 5 employees. overlapScore 0–100.`,
        }],
      });
      const raw = (response.content[0] as { text: string }).text.trim();
      const m = raw.match(/\{[\s\S]*\}/);
      if (m) {
        const parsed = JSON.parse(m[0]) as { ranked: object[] };
        matches.push({ jobId: job.id, jobTitle: job.title, candidates: parsed.ranked });
      }
    } catch {
      matches.push({ jobId: job.id, jobTitle: job.title, candidates: [] });
    }
  }

  res.json({ matches });
}

export async function getUserMobilityReport(req: AuthRequest, res: Response): Promise<void> {
  const { id } = req.params;

  const user = await prisma.user.findUnique({
    where: { id },
    select: { firstName: true, lastName: true, skills: true, currentRole: true, yearsAtCompany: true },
  });
  if (!user) { res.status(404).json({ error: 'User not found' }); return; }

  const openJobs = await prisma.job.findMany({
    where: { status: 'PUBLISHED' },
    include: { requisition: { select: { requirements: true } } },
    take: 10,
  });

  const prompt = `You are an internal mobility advisor. Analyse this employee's skills against open roles.

Employee: ${user.firstName} ${user.lastName}
Current Role: ${user.currentRole ?? 'N/A'}
Years at Company: ${user.yearsAtCompany ?? 'N/A'}
Skills: ${user.skills.join(', ') || 'N/A'}

Open Roles: ${JSON.stringify(openJobs.slice(0, 5).map((j) => ({ title: j.title, requirements: (j.requisition?.requirements ?? '').slice(0, 200) })))}

Respond ONLY with valid JSON:
{
  "topTransitions": [{"role":"...","fitScore":80,"reskillingPath":["..."],"timeEstimate":"3 months"}],
  "summary": "...",
  "recommendedSkills": ["..."]
}
Return top 3 transitions.`;

  try {
    const response = await ai.messages.create({
      model: MODEL, max_tokens: 1000,
      messages: [{ role: 'user', content: prompt }],
    });
    const raw = (response.content[0] as { text: string }).text.trim();
    const m = raw.match(/\{[\s\S]*\}/);
    if (!m) { res.status(500).json({ error: 'AI response malformed.' }); return; }
    res.json({ user, report: JSON.parse(m[0]) });
  } catch {
    res.status(500).json({ error: 'Mobility report temporarily unavailable.' });
  }
}

export async function updateUserMobilityProfile(req: AuthRequest, res: Response): Promise<void> {
  const { id } = req.params;
  const { skills, currentRole, yearsAtCompany, openToMove } = req.body as {
    skills?: string[]; currentRole?: string; yearsAtCompany?: number; openToMove?: boolean;
  };
  const user = await prisma.user.update({
    where: { id },
    data: {
      ...(skills !== undefined ? { skills } : {}),
      ...(currentRole !== undefined ? { currentRole } : {}),
      ...(yearsAtCompany !== undefined ? { yearsAtCompany } : {}),
      ...(openToMove !== undefined ? { openToMove } : {}),
    },
    select: { id: true, firstName: true, lastName: true, skills: true, currentRole: true, yearsAtCompany: true, openToMove: true },
  });
  res.json(user);
}
