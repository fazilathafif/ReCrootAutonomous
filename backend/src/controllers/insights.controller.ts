import { Response } from 'express';
import { prisma } from '../app';
import { AuthRequest } from '../middleware/auth.middleware';
import { auditLog } from '../middleware/audit.middleware';
import Anthropic from '@anthropic-ai/sdk';

const CACHE_DAYS = 30;

export async function getSalaryInsight(req: AuthRequest, res: Response): Promise<void> {
  const title = (req.query.title as string ?? '').trim();
  const location = (req.query.location as string ?? 'Remote').trim();

  if (!title) { res.status(400).json({ error: 'title query param required.' }); return; }

  // Return cached if fresh
  const existing = await prisma.salaryInsight.findUnique({ where: { title_location: { title, location } } });
  const stale = !existing || (Date.now() - existing.refreshedAt.getTime()) > CACHE_DAYS * 86400000;

  if (existing && !stale) {
    res.json({ insight: existing, cached: true });
    return;
  }

  const prompt = `You are a compensation expert. Provide realistic salary data for the following role in ${new Date().getFullYear()}.

Role: ${title}
Location: ${location}

Respond ONLY with valid JSON:
{"minSalary":90000,"maxSalary":140000,"median":115000,"currency":"USD","summary":"..."}

- Use numbers (not strings) for salary fields
- summary: 2 sentences about pay drivers for this role/location
- Salaries in USD/year, realistic for ${new Date().getFullYear()}`;

  try {
    const client = new Anthropic();
    const response = await client.messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 300,
      messages: [{ role: 'user', content: prompt }],
    });

    const raw = (response.content[0] as any).text.trim();
    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    if (!jsonMatch) { res.status(500).json({ error: 'AI response malformed.' }); return; }

    const parsed = JSON.parse(jsonMatch[0]);
    const insight = await prisma.salaryInsight.upsert({
      where: { title_location: { title, location } },
      create: { title, location, minSalary: parsed.minSalary, maxSalary: parsed.maxSalary, median: parsed.median, currency: parsed.currency ?? 'USD', summary: parsed.summary, refreshedAt: new Date() },
      update: { minSalary: parsed.minSalary, maxSalary: parsed.maxSalary, median: parsed.median, currency: parsed.currency ?? 'USD', summary: parsed.summary, refreshedAt: new Date() },
    });

    res.json({ insight, cached: false });
  } catch {
    if (existing) {
      res.json({ insight: existing, cached: true, stale: true });
    } else {
      res.status(500).json({ error: 'Salary insight temporarily unavailable.' });
    }
  }
}

// ── Feature 7: Market Intelligence ───────────────────────────────────────────

export async function getMarketIntelligence(req: AuthRequest, res: Response): Promise<void> {
  const role = (req.query.role as string ?? '').trim();
  const location = (req.query.location as string ?? 'Remote').trim();

  if (!role) { res.status(400).json({ error: 'role query param required' }); return; }

  const cached = await prisma.marketInsight.findUnique({ where: { role_location: { role, location } } });
  if (cached) {
    const ageMs = Date.now() - cached.generatedAt.getTime();
    if (ageMs < 7 * 86400000) { res.json({ insight: cached, cached: true }); return; }
  }

  const prompt = `You are a talent market analyst. Provide current hiring market intelligence for this role.

Role: ${role}
Location: ${location}
Year: ${new Date().getFullYear()}

Respond ONLY with valid JSON:
{
  "talentAvailability": "MEDIUM",
  "competingCompanies": ["Company A","Company B","Company C","Company D","Company E"],
  "avgTimeToFill": 35,
  "remotePossibility": 70,
  "trendDirection": "GROWING",
  "keyInsight": "..."
}
- talentAvailability: "LOW" | "MEDIUM" | "HIGH"
- competingCompanies: top 5 companies hiring for this role
- avgTimeToFill: average days to fill
- remotePossibility: % of these roles that are remote
- trendDirection: "GROWING" | "STABLE" | "DECLINING"
- keyInsight: 2 sentences about the market for this role`;

  try {
    const client = new Anthropic();
    const response = await client.messages.create({
      model: 'claude-haiku-4-5-20251001', max_tokens: 500,
      messages: [{ role: 'user', content: prompt }],
    });
    const raw = (response.content[0] as { text: string }).text.trim();
    const m = raw.match(/\{[\s\S]*\}/);
    if (!m) { res.status(500).json({ error: 'AI response malformed.' }); return; }

    const parsed = JSON.parse(m[0]) as {
      talentAvailability: string;
      competingCompanies: string[];
      avgTimeToFill: number;
      remotePossibility: number;
      trendDirection: string;
      keyInsight: string;
    };

    const insight = await prisma.marketInsight.upsert({
      where: { role_location: { role, location } },
      create: { role, location, ...parsed, generatedAt: new Date() },
      update: { ...parsed, generatedAt: new Date() },
    });

    await auditLog('MARKET_INTEL_GENERATED', 'MarketInsight', insight.id, {
      performedById: req.user!.sub,
      performedByRole: req.user!.role,
      aiModel: 'claude-haiku-4-5-20251001',
      inputSnapshot: { role, location },
    });

    res.json({ insight, cached: false });
  } catch {
    if (cached) { res.json({ insight: cached, cached: true, stale: true }); return; }
    res.status(500).json({ error: 'Market intelligence temporarily unavailable.' });
  }
}
