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
  tenantSlug: z.string().optional(),
});

const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string(),
  tenantSlug: z.string().optional(),
});

export async function register(req: Request, res: Response): Promise<void> {
  const parsed = RegisterSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  const { email, password, firstName, lastName, role, tenantSlug } = parsed.data;

  const tenant = await prisma.tenant.findUnique({ where: { slug: tenantSlug ?? 'tenant-default' } });
  if (!tenant) {
    res.status(400).json({ error: 'Tenant not found' });
    return;
  }

  const existing = await prisma.user.findFirst({ where: { email, tenantId: tenant.id } });
  if (existing) {
    res.status(409).json({ error: 'Email already registered' });
    return;
  }

  const hashed = await bcrypt.hash(password, 12);
  const user = await prisma.user.create({
    data: { email, password: hashed, firstName, lastName, role, tenantId: tenant.id },
    select: { id: true, email: true, firstName: true, lastName: true, role: true, tenantId: true },
  });

  // Ensure a Candidate record exists for every CANDIDATE user so they can apply immediately
  if (role === 'CANDIDATE') {
    await prisma.candidate.upsert({
      where: { tenantId_email: { tenantId: tenant.id, email } },
      update: {},
      create: { email, firstName, lastName, tenantId: tenant.id },
    });
  }

  const payload = { sub: user.id, email: user.email, role: user.role, tenantId: user.tenantId };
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

  const { email, password, tenantSlug } = parsed.data;

  const tenant = await prisma.tenant.findUnique({ where: { slug: tenantSlug ?? 'tenant-default' } });
  if (!tenant) {
    res.status(400).json({ error: 'Tenant not found' });
    return;
  }

  const user = await prisma.user.findFirst({ where: { email, tenantId: tenant.id } });

  if (!user || !(await bcrypt.compare(password, user.password))) {
    res.status(401).json({ error: 'Invalid email or password' });
    return;
  }

  const payload = { sub: user.id, email: user.email, role: user.role, tenantId: user.tenantId };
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
    // Re-fetch user to get current tenantId (handles tokens issued before multi-tenancy)
    const user = await prisma.user.findUnique({ where: { id: payload.sub }, select: { id: true, email: true, role: true, tenantId: true } });
    if (!user) { res.status(401).json({ error: 'User not found' }); return; }
    const newPayload = { sub: user.id, email: user.email, role: user.role, tenantId: user.tenantId };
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
    select: { id: true, email: true, firstName: true, lastName: true, role: true, departmentId: true, avatarUrl: true, tenantId: true },
  });
  if (!user) {
    res.status(404).json({ error: 'User not found' });
    return;
  }
  res.json({ user });
}
