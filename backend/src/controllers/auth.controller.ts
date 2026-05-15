import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../app';
import { signAccessToken, signRefreshToken, verifyRefreshToken } from '../utils/jwt';
import { AuthRequest } from '../middleware/auth.middleware';

const RegisterSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  role: z.enum(['CANDIDATE', 'RECRUITER', 'HIRING_MANAGER', 'INTERVIEWER', 'HR_ADMIN', 'EXECUTIVE']),
});

const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string(),
});

export async function register(req: Request, res: Response): Promise<void> {
  const parsed = RegisterSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  const { email, password, firstName, lastName, role } = parsed.data;

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    res.status(409).json({ error: 'Email already registered' });
    return;
  }

  const hashed = await bcrypt.hash(password, 12);
  const user = await prisma.user.create({
    data: { email, password: hashed, firstName, lastName, role },
    select: { id: true, email: true, firstName: true, lastName: true, role: true },
  });

  // Ensure a Candidate record exists for every CANDIDATE user so they can apply immediately
  if (role === 'CANDIDATE') {
    await prisma.candidate.upsert({
      where: { email },
      update: {},
      create: { email, firstName, lastName },
    });
  }

  const payload = { sub: user.id, email: user.email, role: user.role };
  res.status(201).json({
    user,
    accessToken: signAccessToken(payload),
    refreshToken: signRefreshToken(payload),
  });
}

export async function login(req: Request, res: Response): Promise<void> {
  const parsed = LoginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  const { email, password } = parsed.data;
  const user = await prisma.user.findUnique({ where: { email } });

  if (!user || !(await bcrypt.compare(password, user.password))) {
    res.status(401).json({ error: 'Invalid email or password' });
    return;
  }

  const payload = { sub: user.id, email: user.email, role: user.role };
  const { password: _, ...safeUser } = user;
  res.json({
    user: safeUser,
    accessToken: signAccessToken(payload),
    refreshToken: signRefreshToken(payload),
  });
}

export async function refresh(req: Request, res: Response): Promise<void> {
  const { refreshToken } = req.body;
  if (!refreshToken) {
    res.status(400).json({ error: 'Missing refresh token' });
    return;
  }

  try {
    const payload = verifyRefreshToken(refreshToken);
    const newPayload = { sub: payload.sub, email: payload.email, role: payload.role };
    res.json({
      accessToken: signAccessToken(newPayload),
      refreshToken: signRefreshToken(newPayload),
    });
  } catch {
    res.status(401).json({ error: 'Invalid refresh token' });
  }
}

export async function me(req: AuthRequest, res: Response): Promise<void> {
  if (!req.user) {
    res.status(401).json({ error: 'Unauthenticated' });
    return;
  }
  const user = await prisma.user.findUnique({
    where: { id: req.user.sub },
    select: { id: true, email: true, firstName: true, lastName: true, role: true, departmentId: true, avatarUrl: true },
  });
  if (!user) {
    res.status(404).json({ error: 'User not found' });
    return;
  }
  res.json({ user });
}
