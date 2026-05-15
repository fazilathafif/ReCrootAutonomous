import { PgBoss } from 'pg-boss';
import { prisma } from '../app';
import { DomainEventPayloadMap } from './event.types';

const QUEUE_PREFIX = 'orchestration_event_';

let boss: PgBoss | null = null;

export function getBoss(): PgBoss {
  if (!boss) throw new Error('pg-boss not initialised — call initBoss() first');
  return boss;
}

export async function initBoss(connectionString: string): Promise<PgBoss> {
  boss = new PgBoss({ connectionString });
  await boss.start();
  return boss;
}

export async function stopBoss(): Promise<void> {
  if (boss) await boss.stop();
}

// ── Publish a domain event ────────────────────────────────────────────────────

export async function publishEvent<K extends keyof DomainEventPayloadMap>(
  eventType: K,
  payload: DomainEventPayloadMap[K],
  publishedByTaskId?: string,
): Promise<void> {
  const orchestrationRunId = (payload as { orchestrationRunId: string }).orchestrationRunId;
  if (!orchestrationRunId) throw new Error(`payload must contain orchestrationRunId`);

  // Persist the event record
  const agentEvent = await prisma.agentEvent.create({
    data: {
      orchestrationRunId,
      eventType,
      payload: payload as object,
      publishedByTaskId: publishedByTaskId ?? null,
    },
  });

  // Enqueue a pg-boss job — ensure queue exists first (v12 requires explicit creation)
  const queueName = `${QUEUE_PREFIX}${eventType}`;
  await getBoss().createQueue(queueName).catch(() => {/* already exists */});
  const jobId = await getBoss().send(
    queueName,
    { ...payload, _agentEventId: agentEvent.id },
    { retryLimit: 3, retryDelay: 30 },
  );

  if (jobId) {
    await prisma.agentEvent.update({
      where: { id: agentEvent.id },
      data: { pgBossJobId: jobId },
    });
  }

  // Broadcast to Socket.IO (lazy import to avoid circular dep)
  try {
    const { socketService } = await import('../services/socket.service');
    socketService.broadcastToRun(orchestrationRunId, 'domain:event:published', {
      eventType,
      agentEventId: agentEvent.id,
      timestamp: new Date().toISOString(),
    });
  } catch {
    // socket not yet initialised during early startup — safe to skip
  }
}

// ── Subscribe a handler to an event type ──────────────────────────────────────

export function subscribeToEvent<K extends keyof DomainEventPayloadMap>(
  eventType: K,
  handler: (payload: DomainEventPayloadMap[K] & { _agentEventId: string }) => Promise<void>,
  options: { teamSize?: number } = {},
): void {
  const queueName = `${QUEUE_PREFIX}${eventType}`;
  // v12: queues must exist before work() is called — create idempotently then subscribe
  getBoss().createQueue(queueName).then(() => {
    getBoss().work(
      queueName,
      { localConcurrency: options.teamSize ?? 5 },
      async (jobs) => {
        for (const job of jobs) {
          const payload = job.data as DomainEventPayloadMap[K] & { _agentEventId: string };
          if (payload._agentEventId) {
            await prisma.agentEvent.update({
              where: { id: payload._agentEventId },
              data: { consumedAt: new Date() },
            }).catch(() => {/* non-fatal */});
          }
          await handler(payload);
        }
      },
    );
  }).catch((err) => console.error(`Failed to create queue ${queueName}:`, err));
}
