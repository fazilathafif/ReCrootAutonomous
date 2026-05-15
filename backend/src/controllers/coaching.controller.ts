import { Response } from 'express';
import { z } from 'zod';
import { prisma } from '../app';
import { AuthRequest } from '../middleware/auth.middleware';
import Anthropic from '@anthropic-ai/sdk';

const ChatSchema = z.object({
  message: z.string().min(1).max(2000),
  sessionId: z.string().optional(),
});

const SYSTEM_PROMPT = `You are an empathetic and expert AI career coach embedded in TalentOS, a recruitment platform. Your role is to help job candidates navigate their career journey, improve their applications, prepare for interviews, and grow professionally.

You have access to context about the candidate if provided. Be conversational, warm, specific, and action-oriented. Keep responses concise (3–6 sentences unless a detailed explanation is genuinely needed). Always end with a concrete next step or question to keep the conversation moving forward.

Topics you can help with:
- Interview preparation and practice
- Resume and cover letter advice
- Salary negotiation strategies
- Career transitions and growth paths
- Handling rejections and staying motivated
- Networking and personal branding
- Skill development priorities`;

export async function chatWithCoach(req: AuthRequest, res: Response): Promise<void> {
  const parsed = ChatSchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.flatten() }); return; }

  const { message, sessionId } = parsed.data;

  // Get or create session
  let session = sessionId
    ? await prisma.coachingSession.findFirst({ where: { id: sessionId, userId: req.user!.sub }, include: { messages: { orderBy: { createdAt: 'asc' } } } })
    : null;

  if (!session) {
    session = await prisma.coachingSession.create({
      data: { userId: req.user!.sub },
      include: { messages: true },
    });
  }

  // Save user message
  await prisma.coachingMessage.create({ data: { sessionId: session.id, role: 'user', content: message } });

  // Build message history for Claude (last 10 turns to stay within token limits)
  const history = (session.messages ?? []).slice(-10);
  const claudeMessages: { role: 'user' | 'assistant'; content: string }[] = [
    ...history.map(m => ({ role: m.role as 'user' | 'assistant', content: m.content })),
    { role: 'user', content: message },
  ];

  // Set up SSE
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Session-Id', session.id);
  res.flushHeaders();

  let fullText = '';

  try {
    const client = new Anthropic();
    const stream = await client.messages.stream({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 600,
      system: SYSTEM_PROMPT,
      messages: claudeMessages,
    });

    for await (const chunk of stream) {
      if (chunk.type === 'content_block_delta' && chunk.delta.type === 'text_delta') {
        const text = chunk.delta.text;
        fullText += text;
        res.write(`data: ${JSON.stringify({ text })}\n\n`);
      }
    }

    // Save assistant reply
    await prisma.coachingMessage.create({ data: { sessionId: session.id, role: 'assistant', content: fullText } });
    res.write(`data: ${JSON.stringify({ done: true, sessionId: session.id })}\n\n`);
  } catch (err) {
    res.write(`data: ${JSON.stringify({ error: 'AI coach temporarily unavailable.' })}\n\n`);
  } finally {
    res.end();
  }
}

export async function getCoachingHistory(req: AuthRequest, res: Response): Promise<void> {
  const sessions = await prisma.coachingSession.findMany({
    where: { userId: req.user!.sub },
    include: { messages: { orderBy: { createdAt: 'asc' }, take: 50 } },
    orderBy: { updatedAt: 'desc' },
    take: 10,
  });
  res.json({ sessions });
}
