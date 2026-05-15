import Anthropic from '@anthropic-ai/sdk';
import { AuditAction, AgentStepStatus } from '@prisma/client';
import { prisma } from '../app';
import { auditLog } from '../middleware/audit.middleware';
import { publishEvent } from '../events/event.bus';
import { socketService } from '../services/socket.service';
import { DomainEventPayloadMap } from '../events/event.types';

const ai = new Anthropic();
export const MODEL = 'claude-haiku-4-5-20251001';

export class BaseAgent {
  protected agentType: string;

  constructor(agentType: string) {
    this.agentType = agentType;
  }

  protected parseJson(raw: string): object {
    const stripped = raw.replace(/^```(?:json)?\n?/m, '').replace(/\n?```$/m, '').trim();
    // Try full parse first
    const m = stripped.match(/\{[\s\S]*\}|\[[\s\S]*\]/);
    if (!m) throw new Error(`No JSON found in response: ${raw.slice(0, 200)}`);
    try {
      return JSON.parse(m[0]);
    } catch {
      // Partial JSON recovery: truncate after the last complete object/array entry
      let s = m[0];
      // Find the last clean closing bracket
      for (let i = s.length - 1; i >= 0; i--) {
        if (s[i] === '}' || s[i] === ']') {
          try {
            const candidate = s.slice(0, i + 1);
            // Close any unclosed structures
            const opens = (candidate.match(/\{/g) || []).length - (candidate.match(/\}/g) || []).length;
            const fixed = candidate + '}'.repeat(Math.max(0, opens));
            return JSON.parse(fixed);
          } catch { continue; }
        }
      }
      throw new Error(`JSON parse failed: ${m[0].slice(0, 300)}`);
    }
  }

  protected async callClaude(prompt: string, maxTokens = 1000): Promise<string> {
    const resp = await ai.messages.create({
      model: MODEL,
      max_tokens: maxTokens,
      messages: [{ role: 'user', content: prompt }],
    });
    return (resp.content[0] as { text: string }).text;
  }

  protected async emitStep(
    runId: string,
    stepId: string,
    status: AgentStepStatus,
    output?: object,
  ): Promise<void> {
    const data: Record<string, unknown> = { status };
    if (status === 'RUNNING') {
      data.startedAt = new Date();
      if (output) data.output = output;
    }
    if (status === 'COMPLETED' || status === 'FAILED') {
      data.completedAt = new Date();
      if (output) data.output = output;
    }

    await prisma.agentStep.update({ where: { id: stepId }, data });

    const event =
      status === 'RUNNING'
        ? 'agent:step:started'
        : status === 'COMPLETED'
          ? 'agent:step:completed'
          : 'agent:step:failed';

    socketService.broadcastToRun(runId, event, {
      agentType: this.agentType,
      stepId,
      status,
      output,
      timestamp: new Date().toISOString(),
    });
  }

  protected async auditStep(
    action: AuditAction,
    entityType: string,
    entityId: string,
    extras: {
      performedById?: string;
      aiModel?: string;
      explanation?: string;
      inputSnapshot?: object;
      outputSnapshot?: object;
    } = {},
  ): Promise<void> {
    await auditLog(action, entityType, entityId, {
      aiModel: extras.aiModel ?? MODEL,
      ...extras,
    });
  }

  protected async publishEvent<K extends keyof DomainEventPayloadMap>(
    eventType: K,
    payload: DomainEventPayloadMap[K],
    publishedByTaskId?: string,
  ): Promise<void> {
    await publishEvent(eventType, payload, publishedByTaskId);
  }

  protected async handleFailure(
    runId: string,
    stepId: string,
    error: unknown,
    taskId: string,
  ): Promise<void> {
    const message = error instanceof Error ? error.message : String(error);

    await prisma.agentStep.update({
      where: { id: stepId },
      data: { status: 'FAILED', completedAt: new Date() },
    });

    await prisma.agentTask.update({
      where: { id: taskId },
      data: {
        status: 'FAILED',
        lastErrorMessage: message,
        retryCount: { increment: 1 },
      },
    });

    socketService.broadcastToRun(runId, 'agent:step:failed', {
      agentType: this.agentType,
      stepId,
      taskId,
      error: message,
      timestamp: new Date().toISOString(),
    });
  }
}
