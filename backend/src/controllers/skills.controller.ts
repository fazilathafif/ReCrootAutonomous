import { Response } from 'express';
import { prisma } from '../app';
import { AuthRequest } from '../middleware/auth.middleware';
import { auditLog } from '../middleware/audit.middleware';
import Anthropic from '@anthropic-ai/sdk';

const ai = new Anthropic();
const MODEL = 'claude-haiku-4-5-20251001';
const CACHE_DAYS = 7;

export async function getSkillIntelligence(req: AuthRequest, res: Response): Promise<void> {
  const rawSkills = req.query.skills;
  const skills: string[] = Array.isArray(rawSkills)
    ? (rawSkills as string[])
    : typeof rawSkills === 'string'
    ? rawSkills.split(',').map((s) => s.trim()).filter(Boolean)
    : [];

  if (skills.length === 0) {
    res.status(400).json({ error: 'skills query param required (comma-separated or repeated)' });
    return;
  }

  const sortedSkills = [...skills].sort();
  const skillsKey = JSON.stringify(sortedSkills);

  const cached = await prisma.skillsGraphCache.findUnique({ where: { skillsKey } });
  if (cached) {
    const ageMs = Date.now() - cached.generatedAt.getTime();
    if (ageMs < CACHE_DAYS * 86400000) {
      res.json({ ...cached, cached: true });
      return;
    }
  }

  const prompt = `You are a skills intelligence engine. Analyse this skills set and return structured insights.

Skills: ${sortedSkills.join(', ')}

Respond ONLY with valid JSON:
{
  "adjacentSkills": [{"skill":"...","confidence":0.9,"rationale":"..."}],
  "transferableRoles": [{"role":"...","fitScore":85}],
  "clusters": [{"clusterName":"...","skills":["..."]}]
}
- adjacentSkills: top 8 skills this person likely knows or can learn quickly (confidence 0–1)
- transferableRoles: top 5 roles this skillset can transition to (fitScore 0–100)
- clusters: group input skills into named clusters`;

  try {
    const response = await ai.messages.create({
      model: MODEL, max_tokens: 1000,
      messages: [{ role: 'user', content: prompt }],
    });
    const raw = (response.content[0] as { text: string }).text.trim();
    const m = raw.match(/\{[\s\S]*\}/);
    if (!m) { res.status(500).json({ error: 'AI response malformed.' }); return; }

    const parsed = JSON.parse(m[0]) as {
      adjacentSkills: object[];
      transferableRoles: object[];
      clusters: object[];
    };

    const result = await prisma.skillsGraphCache.upsert({
      where: { skillsKey },
      create: {
        skillsKey,
        adjacentSkills: parsed.adjacentSkills,
        transferableRoles: parsed.transferableRoles,
        clusters: parsed.clusters,
        generatedAt: new Date(),
      },
      update: {
        adjacentSkills: parsed.adjacentSkills,
        transferableRoles: parsed.transferableRoles,
        clusters: parsed.clusters,
        generatedAt: new Date(),
      },
    });

    await auditLog('SKILLS_ANALYSED', 'SkillsGraphCache', result.id, {
      performedById: req.user!.sub,
      performedByRole: req.user!.role,
      aiModel: MODEL,
      inputSnapshot: { skills: sortedSkills },
    });

    res.json({ ...result, cached: false });
  } catch {
    if (cached) { res.json({ ...cached, cached: true, stale: true }); return; }
    res.status(500).json({ error: 'Skills intelligence temporarily unavailable.' });
  }
}

export async function getCandidateSkillFit(req: AuthRequest, res: Response): Promise<void> {
  const { id } = req.params;
  const { jobId } = req.query as { jobId?: string };

  if (!jobId) { res.status(400).json({ error: 'jobId query param required' }); return; }

  const [candidate, job] = await Promise.all([
    prisma.candidate.findUnique({ where: { id }, select: { skills: true, yearsOfExp: true, currentTitle: true } }),
    prisma.job.findUnique({ where: { id: jobId }, include: { requisition: { select: { requirements: true } } } }),
  ]);

  if (!candidate) { res.status(404).json({ error: 'Candidate not found' }); return; }
  if (!job) { res.status(404).json({ error: 'Job not found' }); return; }

  const requirements = job.requisition?.requirements ?? '';

  const prompt = `You are a skills gap analyst. Analyse how well this candidate's skills fit this job.

Candidate Skills: ${candidate.skills.join(', ') || 'N/A'}
Years of Experience: ${candidate.yearsOfExp ?? 'N/A'}
Current Title: ${candidate.currentTitle ?? 'N/A'}
Job Requirements: ${requirements.slice(0, 600)}

Respond ONLY with valid JSON:
{
  "matchedSkills": ["..."],
  "criticalGaps": [{"skill":"...","learningTime":"2 weeks"}],
  "niceToHaveGaps": [{"skill":"...","learningTime":"1 month"}],
  "overallFitScore": 78,
  "summary": "..."
}`;

  try {
    const response = await ai.messages.create({
      model: MODEL, max_tokens: 800,
      messages: [{ role: 'user', content: prompt }],
    });
    const raw = (response.content[0] as { text: string }).text.trim();
    const m = raw.match(/\{[\s\S]*\}/);
    if (!m) { res.status(500).json({ error: 'AI response malformed.' }); return; }
    res.json(JSON.parse(m[0]));
  } catch {
    res.status(500).json({ error: 'Skill fit analysis temporarily unavailable.' });
  }
}
