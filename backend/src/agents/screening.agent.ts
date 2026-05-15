import { prisma } from '../app';
import { BaseAgent } from './base.agent';
import { ApplicationsCreatedPayload } from '../events/event.types';
import { sendRejectionEmail } from '../services/email.service';

export class ScreeningAgent extends BaseAgent {
  constructor() {
    super('SCREENING');
  }

  async run(payload: ApplicationsCreatedPayload & { _agentEventId?: string }): Promise<void> {
    const { orchestrationRunId, jobId, applicationIds, salaryBenchmark } = payload;

    const run = await prisma.orchestrationRun.findUnique({
      where: { id: orchestrationRunId },
      include: { createdBy: { select: { tenantId: true } } },
    });
    if (!run) return;

    const task = await prisma.agentTask.create({
      data: {
        createdById: run.createdById,
        tenantId: run.createdBy.tenantId,
        intent: `Screen ${applicationIds.length} candidates for job ${jobId}`,
        status: 'RUNNING',
        taskType: 'SCREENING',
        agentType: 'SCREENING',
        orchestrationRunId,
        steps: {
          create: [
            { order: 1, type: 'AI_SCREEN',              status: 'PENDING' },
            { order: 2, type: 'AUTHENTICITY_CHECK',     status: 'PENDING' },
            { order: 3, type: 'ASSIGN_ASSESSMENT',      status: 'PENDING' },
            { order: 4, type: 'COMPUTE_SHORTLIST_RANK', status: 'PENDING' },
          ],
        },
      },
      include: { steps: { orderBy: { order: 'asc' } } },
    });

    const [screenStep, authStep, assessStep, rankStep] = task.steps;

    try {
      const job = await prisma.job.findUnique({
        where: { id: jobId },
        include: { requisition: true },
      });
      const requirements = job?.requisition?.requirements ?? '';

      // ── Step 1: AI_SCREEN ─────────────────────────────────────────────────
      await this.emitStep(orchestrationRunId, screenStep.id, 'RUNNING');

      const applications = await prisma.application.findMany({
        where: { id: { in: applicationIds } },
        include: {
          candidate: {
            select: {
              firstName: true, lastName: true, skills: true,
              yearsOfExp: true, currentTitle: true, currentCompany: true,
              expectedSalary: true,
            },
          },
        },
      });

      const screenResults: Record<string, { aiScore: number; rationale: string }> = {};

      for (const app of applications) {
        const c = app.candidate;
        const raw = await this.callClaude(
          `Screen this candidate against the job requirements. Respond ONLY with valid JSON:
{"aiScore":0,"rationale":"...","recommendation":"ADVANCE"}
- aiScore: 0-100
- recommendation: ADVANCE | HOLD | REJECT

Candidate: ${c.firstName} ${c.lastName}, ${c.currentTitle ?? 'N/A'} at ${c.currentCompany ?? 'N/A'}
Skills: ${c.skills.join(', ')}
Years exp: ${c.yearsOfExp ?? 'N/A'}
Expected salary: ${c.expectedSalary ?? 'N/A'}
Requirements: ${requirements.slice(0, 600)}`,
          400,
        );

        const result = this.parseJson(raw) as { aiScore: number; rationale: string };
        screenResults[app.id] = result;

        await prisma.application.update({
          where: { id: app.id },
          data: { aiScore: result.aiScore, stage: 'PHONE_SCREEN' },
        });
      }

      await this.emitStep(orchestrationRunId, screenStep.id, 'COMPLETED', {
        screened: Object.keys(screenResults).length,
      });

      // ── Step 2: AUTHENTICITY_CHECK ────────────────────────────────────────
      await this.emitStep(orchestrationRunId, authStep.id, 'RUNNING');

      const highRiskIds: string[] = [];

      for (const app of applications) {
        const c = app.candidate;
        const raw = await this.callClaude(
          `Analyse this application for authenticity. Respond ONLY with valid JSON:
{"score":85,"flags":[],"verdict":"LIKELY_AUTHENTIC","summary":"..."}
- score: 0–100 (higher = more authentic)
- verdict: LIKELY_AUTHENTIC | MIXED_SIGNALS | HIGH_RISK

Candidate: ${c.firstName} ${c.lastName}
Title: ${c.currentTitle ?? 'N/A'}, Company: ${c.currentCompany ?? 'N/A'}
Years exp: ${c.yearsOfExp ?? 'N/A'}
Skills: ${c.skills.join(', ')}
Requirements: ${requirements.slice(0, 400)}`,
          500,
        );

        const auth = this.parseJson(raw) as {
          score: number; flags: string[]; verdict: string; summary: string;
        };

        await prisma.application.update({
          where: { id: app.id },
          data: {
            authenticityScore: auth.score,
            authenticityFlags: auth.flags,
            authenticityCheckedAt: new Date(),
          },
        });

        if (auth.verdict === 'HIGH_RISK') {
          highRiskIds.push(app.id);
        }
      }

      await this.emitStep(orchestrationRunId, authStep.id, 'COMPLETED', {
        highRiskCount: highRiskIds.length,
      });

      // ── Step 3: ASSIGN_ASSESSMENT ─────────────────────────────────────────
      await this.emitStep(orchestrationRunId, assessStep.id, 'RUNNING');

      const template = await prisma.assessmentTemplate.findUnique({ where: { jobId } });
      let assessmentCount = 0;

      if (template && template.status === 'PUBLISHED') {
        for (const app of applications) {
          const existing = await prisma.candidateAssessment.findUnique({
            where: { applicationId: app.id },
          });
          if (!existing) {
            await prisma.candidateAssessment.create({
              data: {
                applicationId: app.id,
                templateId: template.id,
                status: 'PENDING',
              },
            });
            assessmentCount++;
          }
        }
      }

      await this.emitStep(orchestrationRunId, assessStep.id, 'COMPLETED', { assessmentCount });

      // ── Step 4: COMPUTE_SHORTLIST_RANK ────────────────────────────────────
      await this.emitStep(orchestrationRunId, rankStep.id, 'RUNNING');

      const refreshed = await prisma.application.findMany({
        where: { id: { in: applicationIds } },
        include: {
          candidate: {
            select: { id: true, firstName: true, lastName: true },
          },
        },
        orderBy: { aiScore: 'desc' },
      });

      const rankedShortlist = refreshed
        .filter((a) => a.aiScore !== null)
        .slice(0, 15)
        .map((a) => ({
          applicationId: a.id,
          candidateId: a.candidateId,
          candidateName: `${a.candidate.firstName} ${a.candidate.lastName}`,
          compositeScore: a.aiScore ?? 0,
          recommendation: (a.aiScore ?? 0) >= 70 ? ('ADVANCE' as const) : ('HOLD' as const),
          rationale: screenResults[a.id]?.rationale ?? '',
          skillsMatchPct: Math.min(100, (a.aiScore ?? 0) * 1.1),
          authenticityVerdict:
            (a.authenticityScore ?? 100) >= 70
              ? 'LIKELY_AUTHENTIC'
              : (a.authenticityScore ?? 100) >= 40
                ? 'MIXED_SIGNALS'
                : 'HIGH_RISK',
        }));

      await prisma.agentTask.update({ where: { id: task.id }, data: { status: 'COMPLETED' } });
      await this.emitStep(orchestrationRunId, rankStep.id, 'COMPLETED', { rankedShortlist });

      await this.publishEvent(
        'SHORTLIST_READY',
        {
          orchestrationRunId,
          jobId,
          rankedShortlist,
          salaryBenchmark,
        },
        task.id,
      );

      // Fire-and-forget rejection emails for candidates not making the shortlist
      void this.sendScreeningRejections(
        applicationIds,
        rankedShortlist.map((r) => r.applicationId),
        job?.title ?? 'the role',
      ).catch((e: unknown) => console.error('[ScreeningAgent] Rejection emails failed:', e));
    } catch (err) {
      await this.handleFailure(orchestrationRunId, rankStep.id, err, task.id);
      await this.publishEvent('ORCHESTRATION_FAILED', {
        orchestrationRunId,
        reason: err instanceof Error ? err.message : String(err),
        failedAgentType: 'SCREENING',
      });
    }
  }

  private async sendScreeningRejections(
    allApplicationIds: string[],
    shortlistedIds: string[],
    jobTitle: string,
  ): Promise<void> {
    const setting = await prisma.systemSettings.findUnique({
      where: { key: 'REJECTION_EMAIL_CONFIG' },
    });
    const config = (setting?.value ?? {}) as { afterScreening?: boolean };
    if (config.afterScreening === false) return;

    const rejectedIds = allApplicationIds.filter((id) => !shortlistedIds.includes(id));
    if (rejectedIds.length === 0) return;

    const rejected = await prisma.application.findMany({
      where: { id: { in: rejectedIds } },
      include: { candidate: { select: { firstName: true, lastName: true, email: true } } },
    });

    await Promise.all(
      rejected.map((app) =>
        sendRejectionEmail({
          candidateName:  `${app.candidate.firstName} ${app.candidate.lastName}`,
          candidateEmail: app.candidate.email,
          jobTitle,
          stage: 'SCREENING',
        }).catch((e: unknown) => console.error('[ScreeningAgent] Rejection email failed for', app.id, e)),
      ),
    );
  }
}
