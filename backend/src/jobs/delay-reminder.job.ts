import { prisma } from '../app';
import {
  sendGateReminderEmail,
  sendInterviewFeedbackReminder,
  sendInterviewDelayAlert,
} from '../services/email.service';

// Hours elapsed before each reminder fires per gate type
const GATE_REMINDER_HOURS: Record<string, number[]> = {
  HIRING_DECISION: [24, 48],
  OFFER_SIGNOFF:   [24, 48],
  COMPLIANCE_FLAG: [24, 48],
};

// Roles notified for each gate type (HR_ADMIN always included)
const GATE_ROLES: Record<string, string[]> = {
  HIRING_DECISION: ['HR_ADMIN', 'HIRING_MANAGER'],
  OFFER_SIGNOFF:   ['HR_ADMIN', 'HIRING_MANAGER'],
  COMPLIANCE_FLAG: ['HR_ADMIN'],
};

export async function runDelayReminderScan(): Promise<void> {
  await Promise.all([checkOpenGates(), checkAwaitingInterviews()]);
}

// ── Open human gates ──────────────────────────────────────────────────────────

async function checkOpenGates(): Promise<void> {
  const openGates = await prisma.humanGate.findMany({
    where: { status: 'OPEN' },
    include: {
      orchestrationRun: { select: { id: true, intent: true, createdById: true } },
    },
  });
  if (openGates.length === 0) return;

  // Fetch all potential recipients in one query
  const allRecipients = await prisma.user.findMany({
    where: { role: { in: ['HR_ADMIN', 'HIRING_MANAGER'] } },
    select: { id: true, firstName: true, lastName: true, email: true, role: true },
  });

  for (const gate of openGates) {
    const ageHours = (Date.now() - gate.openedAt.getTime()) / 3600000;
    const thresholds = GATE_REMINDER_HOURS[gate.gateType] ?? [24];
    const preData = gate.prePopulatedData as Record<string, unknown>;
    const remindersSent = (preData._remindersSent as number[] | undefined) ?? [];
    let dirty = false;

    for (const threshold of thresholds) {
      if (ageHours < threshold || remindersSent.includes(threshold)) continue;

      const roles = GATE_ROLES[gate.gateType] ?? ['HR_ADMIN'];
      const recipients = allRecipients
        .filter((u) => roles.includes(u.role))
        .map((u) => ({ name: `${u.firstName} ${u.lastName}`, email: u.email, role: u.role }));

      await sendGateReminderEmail({
        gateType:     gate.gateType,
        runIntent:    gate.orchestrationRun.intent,
        runId:        gate.orchestrationRun.id,
        ageHours:     Math.round(ageHours),
        isEscalation: threshold >= 48,
        recipients,
      }).catch((e) => console.error('[DelayReminder] Gate email failed:', e));

      remindersSent.push(threshold);
      dirty = true;
      break; // One level per scan cycle — next threshold fires next scan after another interval
    }

    if (dirty) {
      await prisma.humanGate.update({
        where: { id: gate.id },
        data: { prePopulatedData: { ...preData, _remindersSent: remindersSent } },
      }).catch((e) => console.error('[DelayReminder] Gate update failed:', e));
    }
  }
}

// ── Awaiting interview completion ─────────────────────────────────────────────

async function checkAwaitingInterviews(): Promise<void> {
  const awaitingSteps = await prisma.agentStep.findMany({
    where: { type: 'AWAIT_INTERVIEW_COMPLETION', status: 'RUNNING' },
    include: {
      task: {
        select: {
          applicationId: true,
          orchestrationRunId: true,
          orchestrationRun: { select: { createdById: true, createdBy: { select: { firstName: true, lastName: true, email: true, role: true } } } },
        },
      },
    },
  });
  if (awaitingSteps.length === 0) return;

  const hrAdmins = await prisma.user.findMany({
    where: { role: { in: ['HR_ADMIN', 'RECRUITER'] } },
    select: { id: true, firstName: true, lastName: true, email: true },
  });

  for (const step of awaitingSteps) {
    const output = (step.output ?? {}) as Record<string, unknown>;
    const scheduledAtRaw = output.scheduledAt as string | undefined;
    if (!scheduledAtRaw) continue;

    const scheduledAt = new Date(scheduledAtRaw);
    const hoursOverSchedule = (Date.now() - scheduledAt.getTime()) / 3600000;
    if (hoursOverSchedule <= 0) continue; // Interview hasn't happened yet

    const remindersSent = (output._remindersSent as string[] | undefined) ?? [];
    const updatedReminders = [...remindersSent];
    let dirty = false;

    const interviewers = (output.interviewers as Array<{ id: string; name: string }> | undefined) ?? [];
    const candidateName = (output.candidateName as string | undefined) ?? 'the candidate';

    // Get job title from the application
    const application = step.task.applicationId
      ? await prisma.application.findUnique({
          where: { id: step.task.applicationId },
          select: { job: { select: { title: true } } },
        })
      : null;
    const jobTitle = application?.job.title ?? 'the role';

    // ── 2h after scheduled: remind assigned interviewer(s) ───────────────────
    if (hoursOverSchedule >= 2 && !remindersSent.includes('interviewer-2h') && interviewers.length > 0) {
      const interviewerUsers = await prisma.user.findMany({
        where: { id: { in: interviewers.map((i) => i.id) } },
        select: { firstName: true, lastName: true, email: true },
      });

      for (const u of interviewerUsers) {
        await sendInterviewFeedbackReminder({
          interviewerName: `${u.firstName} ${u.lastName}`,
          interviewerEmail: u.email,
          candidateName,
          jobTitle,
          scheduledAt,
          hoursOverdue: hoursOverSchedule,
        }).catch((e) => console.error('[DelayReminder] Interviewer feedback email failed:', e));
      }
      updatedReminders.push('interviewer-2h');
      dirty = true;
    }

    // ── 24h after scheduled: alert HR Admin / Recruiter / run creator ─────────
    if (hoursOverSchedule >= 24 && !remindersSent.includes('hr-24h')) {
      const createdBy = step.task.orchestrationRun?.createdBy;
      const alertRecipients = [...hrAdmins.map((u) => ({ name: `${u.firstName} ${u.lastName}`, email: u.email }))];

      // Add run creator if not already in the list (recruiter who started the run)
      if (createdBy && !alertRecipients.some((r) => r.email === createdBy.email)) {
        alertRecipients.push({ name: `${createdBy.firstName} ${createdBy.lastName}`, email: createdBy.email });
      }

      await sendInterviewDelayAlert({
        recipients:     alertRecipients,
        candidateName,
        jobTitle,
        scheduledAt,
        hoursOverdue:   hoursOverSchedule,
        interviewerName: interviewers[0]?.name,
      }).catch((e) => console.error('[DelayReminder] HR alert email failed:', e));

      updatedReminders.push('hr-24h');
      dirty = true;
    }

    if (dirty) {
      await prisma.agentStep.update({
        where: { id: step.id },
        data: { output: { ...output, _remindersSent: updatedReminders } },
      }).catch((e) => console.error('[DelayReminder] Step update failed:', e));
    }
  }
}
