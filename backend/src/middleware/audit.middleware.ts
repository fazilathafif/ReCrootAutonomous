import { prisma } from '../app';
import { AuditAction } from '@prisma/client';

interface AuditExtras {
  performedById?: string;
  performedByRole?: string;
  aiModel?: string;
  explanation?: string;
  inputSnapshot?: object;
  outputSnapshot?: object;
}

export async function auditLog(
  action: AuditAction,
  entityType: string,
  entityId: string,
  extras: AuditExtras = {}
): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        action,
        entityType,
        entityId,
        performedById: extras.performedById,
        performedByRole: extras.performedByRole,
        aiModel: extras.aiModel,
        explanation: extras.explanation,
        inputSnapshot: extras.inputSnapshot as object,
        outputSnapshot: extras.outputSnapshot as object,
      },
    });
  } catch {
    // audit failures must never break main flows
  }
}
