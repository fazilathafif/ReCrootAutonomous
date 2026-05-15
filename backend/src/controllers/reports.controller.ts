import { Response } from 'express';
import { prisma } from '../app';
import { AuthRequest } from '../middleware/auth.middleware';
import Anthropic from '@anthropic-ai/sdk';

export async function generateReport(req: AuthRequest, res: Response): Promise<void> {
  const { id } = req.params;

  const application = await prisma.application.findUnique({
    where: { id },
    include: {
      candidate: {
        select: {
          id: true, email: true, firstName: true, lastName: true,
          currentTitle: true, currentCompany: true, yearsOfExp: true,
          skills: true, location: true,
        },
      },
      job: {
        include: {
          requisition: { select: { title: true, description: true, requirements: true, location: true, remote: true } },
        },
      },
    },
  });

  if (!application) {
    res.status(404).json({ error: 'Application not found.' });
    return;
  }

  // Only the owning candidate or HR/recruiter may generate
  if (req.user?.role === 'CANDIDATE' && application.candidate.email !== req.user.email) {
    res.status(403).json({ error: 'Forbidden.' });
    return;
  }

  // Fetch other published jobs for internal fit suggestions (exclude this one)
  const otherJobs = await prisma.job.findMany({
    where: { status: 'PUBLISHED', id: { not: application.jobId } },
    include: {
      requisition: { select: { title: true, description: true, requirements: true, location: true, remote: true, department: { select: { name: true } } } },
    },
    take: 15,
  });

  const jobList = otherJobs.map((j, i) =>
    `${i + 1}. ID:${j.id} | ${j.title} | Dept: ${j.requisition?.department?.name ?? 'N/A'} | ${j.requisition?.location ?? 'Remote'}\n   Requirements: ${(j.requisition?.requirements ?? '').slice(0, 200)}`
  ).join('\n');

  const candidate = application.candidate;
  const req_data = application.job.requisition;

  const prompt = `You are a world-class career advisor and coach. Generate a comprehensive, compassionate career guidance report for a candidate.

CANDIDATE:
- Name: ${candidate.firstName} ${candidate.lastName}
- Current role: ${candidate.currentTitle ?? 'Not specified'}
- Company: ${candidate.currentCompany ?? 'Not specified'}
- Experience: ${candidate.yearsOfExp ?? 0} years
- Skills: ${candidate.skills.join(', ') || 'Not specified'}
- Location: ${candidate.location ?? 'Not specified'}

JOB APPLIED FOR: ${application.job.title}
Requirements: ${req_data?.requirements ?? 'Not specified'}
Description: ${(req_data?.description ?? '').slice(0, 400)}
AI Match Score: ${application.aiScore != null ? `${application.aiScore}/100` : 'Not scored'}
Application Status: ${application.status}

OTHER OPEN POSITIONS AT THIS COMPANY:
${jobList || 'None available'}

Generate a detailed JSON report with EXACTLY these four sections. Be specific, warm, and actionable — this will be read directly by the candidate.

{
  "gapAnalysis": "A thorough 3–4 paragraph narrative explaining: what matched well, which specific skills or experience gaps were identified versus the role requirements, why these gaps matter for this role, and a clear honest summary of where the candidate stands. Be transparent but constructive — never harsh.",

  "internalFits": [
    {
      "jobId": "<exact ID from the list above>",
      "title": "<job title>",
      "matchScore": <0-100>,
      "matchReason": "<2 sentence explanation of why this candidate fits this role better>",
      "keyRequirements": ["<2-3 requirements the candidate already meets>"]
    }
  ],

  "externalLeads": [
    {
      "roleTitle": "<specific job title to search for>",
      "whyFit": "<1-2 sentences on why this role suits their profile>",
      "targetCompanyTypes": ["<type of company, e.g. Series B startup, enterprise SaaS>"],
      "platforms": ["<job board or platform to search on>"],
      "searchKeywords": ["<keyword 1>", "<keyword 2>"]
    }
  ],

  "motivation": "A 2–3 paragraph personalised motivational message that: acknowledges any disappointment honestly, highlights the genuine strengths and value this candidate brings, reframes the situation as an opportunity, and ends with specific confident next steps. Sound like a mentor, not a template."
}

Rules:
- internalFits: include only jobs where matchScore >= 55, max 3 results, empty array if none qualify
- externalLeads: exactly 3 external role suggestions grounded in their actual skills and market demand
- All text must be personalised to THIS candidate — no generic filler
- Respond with ONLY the JSON object, no markdown, no explanation`;

  try {
    const client = new Anthropic();
    const response = await client.messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 2000,
      messages: [{ role: 'user', content: prompt }],
    });

    const raw = (response.content[0] as any).text.trim();
    const jsonStart = raw.indexOf('{');
    const jsonEnd = raw.lastIndexOf('}');
    const parsed = JSON.parse(raw.slice(jsonStart, jsonEnd + 1));

    const report = await prisma.candidateReport.upsert({
      where: { applicationId: id },
      create: {
        applicationId: id,
        gapAnalysis: parsed.gapAnalysis ?? '',
        internalFits: parsed.internalFits ?? [],
        externalLeads: parsed.externalLeads ?? [],
        motivation: parsed.motivation ?? '',
        generatedAt: new Date(),
      },
      update: {
        gapAnalysis: parsed.gapAnalysis ?? '',
        internalFits: parsed.internalFits ?? [],
        externalLeads: parsed.externalLeads ?? [],
        motivation: parsed.motivation ?? '',
        generatedAt: new Date(),
      },
    });

    res.json({ report });
  } catch {
    res.status(500).json({ error: 'Report generation temporarily unavailable.' });
  }
}

export async function getReport(req: AuthRequest, res: Response): Promise<void> {
  const { id } = req.params;

  const report = await prisma.candidateReport.findUnique({
    where: { applicationId: id },
  });

  if (!report) {
    res.status(404).json({ error: 'No report generated yet.' });
    return;
  }

  // Verify access
  if (req.user?.role === 'CANDIDATE') {
    const application = await prisma.application.findUnique({
      where: { id },
      include: { candidate: { select: { email: true } } },
    });
    if (!application || application.candidate.email !== req.user.email) {
      res.status(403).json({ error: 'Forbidden.' });
      return;
    }
  }

  res.json({ report });
}
