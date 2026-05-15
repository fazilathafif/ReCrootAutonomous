import { prisma } from '../app';
import { BaseAgent } from './base.agent';
import { RequisitionPublishedPayload } from '../events/event.types';
import { getExternalSource } from '../services/external-source.service';

export class SourcingAgent extends BaseAgent {
  constructor() {
    super('SOURCING');
  }

  async run(payload: RequisitionPublishedPayload & { _agentEventId?: string }): Promise<void> {
    const { orchestrationRunId, jobId, jd } = payload;

    const run = await prisma.orchestrationRun.findUnique({
      where: { id: orchestrationRunId },
      include: { createdBy: { select: { tenantId: true } } },
    });
    if (!run) return;

    const task = await prisma.agentTask.create({
      data: {
        createdById: run.createdById,
        tenantId: run.createdBy.tenantId,
        intent: `Source candidates for: ${jd.title}`,
        status: 'RUNNING',
        taskType: 'SOURCING',
        agentType: 'SOURCING',
        orchestrationRunId,
        steps: {
          create: [
            { order: 1, type: 'SEARCH_TALENT_POOL',  status: 'PENDING' },
            { order: 2, type: 'SCORE_CANDIDATES',     status: 'PENDING' },
            { order: 3, type: 'DRAFT_OUTREACH',       status: 'PENDING' },
            { order: 4, type: 'BENCHMARK_SALARY',     status: 'PENDING' },
            { order: 5, type: 'CREATE_APPLICATIONS',  status: 'PENDING' },
          ],
        },
      },
      include: { steps: { orderBy: { order: 'asc' } } },
    });

    const [searchStep, scoreStep, outreachStep, benchmarkStep, createStep] = task.steps;

    try {
      // ── Step 1: SEARCH_TALENT_POOL ────────────────────────────────────────
      await this.emitStep(orchestrationRunId, searchStep.id, 'RUNNING');

      const requirements = jd.requirements ?? [];

      // Ingest external candidates before querying the local pool
      const externalSource = getExternalSource();
      const fetchResult = await externalSource.fetchAndSync({
        jobTitle: jd.title,
        requiredSkills: requirements,
        maxResults: 30,
        tenantId: run.createdBy.tenantId,
      });
      console.log(`[SourcingAgent] ${externalSource.name}: fetched=${fetchResult.fetched} upserted=${fetchResult.upserted} skipped=${fetchResult.skipped}`);

      // Exclude candidates who already have any application for this job so that
      // re-runs (triggered by "Request more profiles") never recycle rejected profiles.
      const existingApps = await prisma.application.findMany({
        where: { jobId },
        select: { candidateId: true },
      });
      const alreadyAppliedIds = existingApps.map((a) => a.candidateId);

      const candidates = await prisma.candidate.findMany({
        where: {
          tenantId: run.createdBy.tenantId,
          ...(alreadyAppliedIds.length > 0 ? { id: { notIn: alreadyAppliedIds } } : {}),
        },
        take: 100,
        select: {
          id: true, firstName: true, lastName: true, email: true,
          skills: true, yearsOfExp: true, currentTitle: true,
          currentCompany: true, aiScore: true, expectedSalary: true, location: true,
        },
      });

      await this.emitStep(orchestrationRunId, searchStep.id, 'COMPLETED', {
        totalFound: candidates.length,
        externalIngested: fetchResult.upserted,
      });

      // ── Step 2: SCORE_CANDIDATES ──────────────────────────────────────────
      await this.emitStep(orchestrationRunId, scoreStep.id, 'RUNNING');

      // Send a trimmed summary per candidate to keep the prompt concise
      const candidateSummaries = candidates.slice(0, 30).map((c) => ({
        id: c.id,
        name: `${c.firstName} ${c.lastName}`,
        title: c.currentTitle ?? 'N/A',
        company: c.currentCompany ?? 'N/A',
        skills: c.skills.slice(0, 8).join(', '),
        yoe: c.yearsOfExp ?? 0,
        salary: c.expectedSalary ?? null,
      }));

      const scoreRaw = await this.callClaude(
        `Rank candidates for: ${jd.title}. Requirements: ${requirements.join(', ')}.
Salary range: ${jd.salaryRange.min}–${jd.salaryRange.max} ${jd.salaryRange.currency}.

Candidates (id, name, title, skills, yoe, expectedSalary):
${JSON.stringify(candidateSummaries)}

Respond ONLY with valid JSON — top 15, concise rationale (max 15 words each):
{"shortlist":[{"candidateId":"","name":"","compositeScore":0,"rationale":"","skillsMatchPct":0,"recommendation":"ADVANCE"}]}
recommendation: ADVANCE | HOLD | REJECT`,
        2500,
      );

      const scored = this.parseJson(scoreRaw) as {
        shortlist: Array<{
          candidateId: string;
          name: string;
          compositeScore: number;
          rationale: string;
          skillsMatchPct: number;
          recommendation: 'ADVANCE' | 'HOLD' | 'REJECT';
        }>;
      };

      await this.emitStep(orchestrationRunId, scoreStep.id, 'COMPLETED', scored);

      // ── Step 3: DRAFT_OUTREACH ────────────────────────────────────────────
      await this.emitStep(orchestrationRunId, outreachStep.id, 'RUNNING');

      const top10 = scored.shortlist.slice(0, 5).map((c) => ({
        candidateId: c.candidateId, name: c.name,
      }));
      const outreachRaw = await this.callClaude(
        `Draft brief personalised outreach emails for the role: ${jd.title}.
Candidates: ${JSON.stringify(top10)}
Respond ONLY with valid JSON (subject max 10 words, body max 60 words each):
{"emails":[{"candidateId":"","subject":"","body":""}]}`,
        1200,
      );

      const outreach = this.parseJson(outreachRaw);
      await this.emitStep(orchestrationRunId, outreachStep.id, 'COMPLETED', outreach);

      // ── Step 4: BENCHMARK_SALARY ──────────────────────────────────────────
      await this.emitStep(orchestrationRunId, benchmarkStep.id, 'RUNNING');

      const benchmarkRaw = await this.callClaude(
        `Provide salary benchmark for: ${jd.title} in the relevant market.
Current range from JD: ${jd.salaryRange.min}–${jd.salaryRange.max} ${jd.salaryRange.currency}.

Respond ONLY with valid JSON:
{"min":0,"p25":0,"median":0,"p75":0,"max":0,"currency":"USD","marketInsight":"..."}`,
        400,
      );

      const benchmark = this.parseJson(benchmarkRaw) as {
        min: number; p25: number; median: number; p75: number; max: number; currency: string;
      };

      await this.emitStep(orchestrationRunId, benchmarkStep.id, 'COMPLETED', benchmark);

      // ── Step 5: CREATE_APPLICATIONS ───────────────────────────────────────
      await this.emitStep(orchestrationRunId, createStep.id, 'RUNNING');

      const toAdvance = scored.shortlist
        .filter((c) => c.recommendation !== 'REJECT')
        .slice(0, 7);

      const applicationIds: string[] = [];
      for (const entry of toAdvance) {
        // Verify candidateId actually exists — Claude can hallucinate IDs.
        // Fall back to name-based lookup if the ID is wrong.
        let candidateId = entry.candidateId;
        const candidateExists = await prisma.candidate.findUnique({
          where: { id: candidateId },
          select: { id: true },
        });
        if (!candidateExists && entry.name) {
          const [firstName, ...rest] = entry.name.trim().split(' ');
          const lastName = rest.join(' ');
          const byName = await prisma.candidate.findFirst({
            where: { firstName, lastName, tenantId: run.createdBy.tenantId },
            select: { id: true },
          });
          if (byName) candidateId = byName.id;
          else continue;
        } else if (!candidateExists) {
          continue;
        }

        const existing = await prisma.application.findFirst({
          where: { candidateId, jobId },
        });
        if (existing) {
          // This candidate already went through this job's pipeline — skip them.
          // This guards against any edge case where the notIn filter above didn't
          // fully exclude them (e.g. candidate created between the two queries).
          console.log(`[SourcingAgent] Skipping candidateId=${candidateId} — already has application ${existing.id} (status: ${existing.status})`);
          continue;
        }

        const app = await prisma.application.create({
          data: {
            candidateId,
            jobId,
            tenantId: run.createdBy.tenantId,
            status: 'APPLIED',
            stage: 'APPLIED',
            aiScore: entry.compositeScore,
          },
        });
        applicationIds.push(app.id);
      }

      await prisma.agentTask.update({ where: { id: task.id }, data: { status: 'COMPLETED' } });
      await this.emitStep(orchestrationRunId, createStep.id, 'COMPLETED', { applicationIds });

      await this.publishEvent(
        'APPLICATIONS_CREATED',
        {
          orchestrationRunId,
          jobId,
          applicationIds,
          salaryBenchmark: benchmark,
        },
        task.id,
      );
    } catch (err) {
      await this.handleFailure(orchestrationRunId, createStep.id, err, task.id);
      await this.publishEvent('ORCHESTRATION_FAILED', {
        orchestrationRunId,
        reason: err instanceof Error ? err.message : String(err),
        failedAgentType: 'SOURCING',
      });
    }
  }
}
