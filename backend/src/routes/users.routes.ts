import { Router } from 'express';
import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { prisma } from '../app';
import { authenticate, AuthRequest } from '../middleware/auth.middleware';
import { authorize } from '../middleware/rbac.middleware';
import { asyncHandler } from '../middleware/asyncHandler';

const router = Router();

function generatePassword(): string {
  const chars = 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789!@#$';
  return Array.from({ length: 12 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
}

async function listUsers(_req: Request, res: Response): Promise<void> {
  const users = await prisma.user.findMany({
    select: {
      id: true,
      email: true,
      firstName: true,
      lastName: true,
      role: true,
      department: { select: { name: true } },
      createdAt: true,
    },
    orderBy: { createdAt: 'desc' },
  });
  res.json({ users });
}

async function createUser(req: AuthRequest, res: Response): Promise<void> {
  const { firstName, lastName, email, role, password, departmentId } = req.body;

  if (!firstName?.trim() || !lastName?.trim() || !email?.trim() || !role || !password?.trim()) {
    res.status(400).json({ error: 'firstName, lastName, email, role and password are required.' });
    return;
  }

  const existing = await prisma.user.findFirst({ where: { email, tenantId: req.user!.tenantId } });
  if (existing) {
    res.status(409).json({ error: 'A user with this email already exists.' });
    return;
  }

  const hashed = await bcrypt.hash(password, 12);
  const user = await prisma.user.create({
    data: {
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      email: email.trim().toLowerCase(),
      role,
      password: hashed,
      tenantId: req.user!.tenantId,
      ...(departmentId ? { departmentId } : {}),
    },
    select: {
      id: true,
      email: true,
      firstName: true,
      lastName: true,
      role: true,
      department: { select: { name: true } },
      createdAt: true,
    },
  });
  res.status(201).json({ user });
}

async function listDepartments(_req: Request, res: Response): Promise<void> {
  const departments = await prisma.department.findMany({ orderBy: { name: 'asc' } });
  res.json({ departments });
}

async function resetPassword(req: Request, res: Response): Promise<void> {
  const { id } = req.params;
  const plaintext = req.body.password?.trim() || generatePassword();

  const user = await prisma.user.findUnique({ where: { id }, select: { id: true, firstName: true, lastName: true, email: true } });
  if (!user) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }

  const hashed = await bcrypt.hash(plaintext, 12);
  await prisma.user.update({ where: { id }, data: { password: hashed } });

  res.json({ password: plaintext, user: { id: user.id, firstName: user.firstName, lastName: user.lastName, email: user.email } });
}

async function listUnprovisionedCandidates(_req: Request, res: Response): Promise<void> {
  // All candidates whose email has no matching User account
  const allCandidates = await prisma.candidate.findMany({
    select: { id: true, firstName: true, lastName: true, email: true, currentTitle: true, createdAt: true },
    orderBy: { createdAt: 'desc' },
  });
  const existingEmails = new Set(
    (await prisma.user.findMany({ where: { role: 'CANDIDATE' }, select: { email: true } }))
      .map((u) => u.email)
  );
  const unprovisioned = allCandidates.filter((c) => !existingEmails.has(c.email));
  res.json({ candidates: unprovisioned });
}

async function provisionCandidate(req: AuthRequest, res: Response): Promise<void> {
  const { candidateId } = req.body as { candidateId?: string };
  if (!candidateId) { res.status(400).json({ error: 'candidateId is required' }); return; }

  const candidate = await prisma.candidate.findUnique({ where: { id: candidateId } });
  if (!candidate) { res.status(404).json({ error: 'Candidate not found' }); return; }

  const existing = await prisma.user.findFirst({ where: { email: candidate.email, tenantId: req.user!.tenantId } });
  if (existing) { res.status(409).json({ error: 'A login already exists for this email' }); return; }

  const plaintext = generatePassword();
  const hashed = await bcrypt.hash(plaintext, 12);

  const user = await prisma.user.create({
    data: {
      firstName: candidate.firstName,
      lastName: candidate.lastName,
      email: candidate.email,
      role: 'CANDIDATE',
      password: hashed,
      tenantId: req.user!.tenantId,
    },
    select: { id: true, email: true, firstName: true, lastName: true, role: true, createdAt: true },
  });

  res.status(201).json({ user, password: plaintext });
}

router.get('/', authenticate, authorize('HR_ADMIN', 'EXECUTIVE'), asyncHandler(listUsers));
router.post('/', authenticate, authorize('HR_ADMIN'), asyncHandler(createUser));
router.get('/departments', authenticate, authorize('HR_ADMIN', 'RECRUITER', 'HIRING_MANAGER', 'EXECUTIVE'), asyncHandler(listDepartments));
router.patch('/:id/reset-password', authenticate, authorize('HR_ADMIN'), asyncHandler(resetPassword));
router.get('/unprovisioned-candidates', authenticate, authorize('HR_ADMIN'), asyncHandler(listUnprovisionedCandidates));
router.post('/provision-candidate', authenticate, authorize('HR_ADMIN'), asyncHandler(provisionCandidate));

export default router;
