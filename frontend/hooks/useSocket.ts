'use client';

import { useEffect, useRef, useCallback } from 'react';
import { connectSocket, disconnectSocket, getSocket, joinRun, leaveRun } from '../lib/socket';

export interface OrchestrationEvent {
  runId?: string;
  agentType?: string;
  stepId?: string;
  stepType?: string;
  status?: string;
  output?: object;
  error?: string;
  gateId?: string;
  gateType?: string;
  flagType?: string;
  severity?: string;
  description?: string;
  oldStatus?: string;
  newStatus?: string;
  timestamp?: string;
  [key: string]: unknown;
}

type EventHandler = (data: OrchestrationEvent) => void;

const ORCHESTRATION_EVENTS = [
  'agent:step:started',
  'agent:step:completed',
  'agent:step:failed',
  'agent:gate:opened',
  'agent:gate:actioned',
  'agent:gate:timeout',
  'agent:alert',
  'compliance:flag',
  'compliance:flag:resolved',
  'orchestration:phase:changed',
  'orchestration:completed',
  'orchestration:failed',
  'run:new',
  'domain:event:published',
] as const;

export type SocketEventName = (typeof ORCHESTRATION_EVENTS)[number];

interface UseSocketOptions {
  runId?: string;
  onEvent?: (eventName: SocketEventName, data: OrchestrationEvent) => void;
}

export function useSocket({ runId, onEvent }: UseSocketOptions = {}) {
  const handlersRef = useRef<Map<SocketEventName, EventHandler>>(new Map());

  useEffect(() => {
    connectSocket();
    const socket = getSocket();

    if (runId) joinRun(runId);

    const boundHandlers: Array<[SocketEventName, EventHandler]> = ORCHESTRATION_EVENTS.map((event) => {
      const handler: EventHandler = (data) => {
        onEvent?.(event, data);
        handlersRef.current.get(event)?.(data);
      };
      socket.on(event, handler);
      return [event, handler];
    });

    return () => {
      if (runId) leaveRun(runId);
      boundHandlers.forEach(([event, handler]) => socket.off(event, handler));
    };
  }, [runId]); // eslint-disable-line react-hooks/exhaustive-deps

  const on = useCallback((event: SocketEventName, handler: EventHandler) => {
    handlersRef.current.set(event, handler);
    return () => handlersRef.current.delete(event);
  }, []);

  return { on, socket: typeof window !== 'undefined' ? getSocket() : null };
}
