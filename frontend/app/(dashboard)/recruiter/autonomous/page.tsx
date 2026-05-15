'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { Bot, Zap, Clock, CheckCircle2, XCircle, RefreshCw, ChevronRight, Users } from 'lucide-react';
import { cn } from '@/lib/utils';
import { orchestrationApi } from '@/lib/api';
import { useSocket } from '@/hooks/useSocket';

interface OrchestrationRun {
  id: string;
  intent: string;
  status: string;
  currentPhase?: string;
  createdAt: string;
  completedAt?: string;
  humanGates: Array<{ id: string; gateType: string }>;
  _count: { agentTasks: number; events: number };
}

const PHASE_STEPS = [
  'REQUISITION_PHASE',
  'SOURCING_PHASE',
  'SCREENING_PHASE',
  'INTERVIEW_PHASE',
  'OFFER_PHASE',
  'ONBOARDING_PHASE',
  'COMPLETED',
];

const PHASE_LABELS: Record<string, string> = {
  REQUISITION_PHASE: 'Requisition',
  SOURCING_PHASE: 'Sourcing',
  SCREENING_PHASE: 'Screening',
  INTERVIEW_PHASE: 'Interview',
  HUMAN_GATE_HIRING_DECISION: 'Hiring Gate',
  OFFER_PHASE: 'Offer',
  HUMAN_GATE_OFFER_SIGNOFF: 'Offer Gate',
  ONBOARDING_PHASE: 'Onboarding',
  COMPLETED: 'Done',
  PAUSED: 'Paused',
  FAILED: 'Failed',
  INITIALISING: 'Starting',
};

function ProgressBar({ status }: { status: string }) {
  const idx = PHASE_STEPS.indexOf(status);
  const pct = idx < 0 ? (status === 'INITIALISING' ? 2 : 0) : Math.round(((idx + 1) / PHASE_STEPS.length) * 100);

  return (
    <div className="space-y-1">
      <div className="h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
        <div
          className={cn(
            'h-full rounded-full transition-all duration-500',
            status === 'FAILED' ? 'bg-red-500' : status === 'COMPLETED' ? 'bg-emerald-500' : 'bg-blue-500',
          )}
          style={{ width: `${pct}%` }}
        />
      </div>
      <div className="flex justify-between text-xs text-slate-400">
        <span>{PHASE_LABELS[status] ?? status}</span>
        <span>{pct}%</span>
      </div>
    </div>
  );
}

function RunCard({ run }: { run: OrchestrationRun }) {
  const isActive = !['COMPLETED', 'FAILED'].includes(run.status);
  const hasGate = run.humanGates.length > 0;
  const elapsed = Math.round((Date.now() - new Date(run.createdAt).getTime()) / 1000 / 60);

  return (
    <Link
      href={`/hr-admin/orchestration/${run.id}`}
      className={cn(
        'block bg-white dark:bg-slate-900 rounded-xl border p-4 hover:shadow-md transition-all space-y-3',
        hasGate ? 'border-amber-300 shadow-amber-100' : 'border-slate-200 dark:border-slate-800',
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Bot size={16} className={cn(isActive ? 'text-blue-500' : 'text-slate-400')} />
          <p className="text-sm font-medium truncate">{run.intent}</p>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {hasGate && (
            <span className="flex items-center gap-1 text-xs bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full animate-pulse">
              <Clock size={9} /> Gate
            </span>
          )}
          {run.status === 'COMPLETED' && <CheckCircle2 size={14} className="text-emerald-500" />}
          {run.status === 'FAILED' && <XCircle size={14} className="text-red-500" />}
          {isActive && !hasGate && <Zap size={14} className="text-blue-500 animate-pulse" />}
          <ChevronRight size={14} className="text-slate-400" />
        </div>
      </div>

      <ProgressBar status={run.status} />

      <div className="flex items-center justify-between text-xs text-slate-400">
        <span>{run._count.agentTasks} tasks · {run._count.events} events</span>
        <span>{elapsed < 60 ? `${elapsed}m ago` : `${Math.round(elapsed / 60)}h ago`}</span>
      </div>
    </Link>
  );
}

export default function AutonomousPage() {
  const [runs, setRuns] = useState<OrchestrationRun[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'active' | 'completed'>('active');

  const fetchRuns = useCallback(async () => {
    try {
      const res = await orchestrationApi.listRuns({ limit: '50' });
      setRuns(res.data.runs);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchRuns(); }, [fetchRuns]);

  useSocket({
    onEvent: (eventName, data) => {
      if (eventName === 'run:new') {
        fetchRuns();
      }
      if (eventName === 'orchestration:phase:changed') {
        setRuns((prev) =>
          prev.map((r) =>
            r.id === data.runId
              ? { ...r, status: String(data.newStatus), currentPhase: String(data.newStatus) }
              : r,
          ),
        );
      }
      if (eventName === 'agent:gate:opened') {
        setRuns((prev) =>
          prev.map((r) =>
            r.id === data.runId
              ? { ...r, humanGates: [...r.humanGates, { id: String(data.gateId), gateType: String(data.gateType) }] }
              : r,
          ),
        );
      }
      if (eventName === 'agent:gate:actioned') {
        setRuns((prev) =>
          prev.map((r) =>
            r.id === data.runId
              ? { ...r, humanGates: r.humanGates.filter((g) => g.id !== data.gateId) }
              : r,
          ),
        );
      }
    },
  });

  const filtered = runs.filter((r) => {
    if (filter === 'active') return !['COMPLETED', 'FAILED'].includes(r.status);
    if (filter === 'completed') return r.status === 'COMPLETED';
    return true;
  });

  const activeCount = runs.filter((r) => !['COMPLETED', 'FAILED'].includes(r.status)).length;
  const gateCount = runs.reduce((n, r) => n + r.humanGates.length, 0);

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Bot size={22} className="text-blue-600" />
          <div>
            <h1 className="text-xl font-semibold">Autonomous Hiring</h1>
            <p className="text-sm text-slate-500">AI-driven end-to-end recruiting runs</p>
          </div>
        </div>
        <div className="flex items-center gap-3 text-sm text-slate-500">
          <span className="flex items-center gap-1"><Zap size={14} className="text-blue-500" /> {activeCount} active</span>
          {gateCount > 0 && (
            <span className="flex items-center gap-1 text-amber-600 animate-pulse"><Clock size={14} /> {gateCount} gate{gateCount > 1 ? 's' : ''} need attention</span>
          )}
          <button onClick={fetchRuns} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800">
            <RefreshCw size={14} />
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex gap-1 bg-slate-100 dark:bg-slate-800 rounded-lg p-1 w-fit">
        {(['active', 'all', 'completed'] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={cn(
              'px-3 py-1.5 text-sm rounded-md capitalize transition-colors',
              filter === f ? 'bg-white dark:bg-slate-700 shadow-sm font-medium' : 'text-slate-500 hover:text-slate-700',
            )}
          >
            {f}
          </button>
        ))}
      </div>

      {/* Run grid */}
      {loading ? (
        <div className="flex items-center gap-2 text-sm text-slate-400">
          <RefreshCw size={14} className="animate-spin" /> Loading…
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16 border-2 border-dashed rounded-xl">
          <Users size={32} className="mx-auto text-slate-300 mb-3" />
          <p className="text-slate-500 text-sm">
            {filter === 'active' ? 'No active runs. ' : 'No runs found. '}
            <Link href="/hr-admin/orchestration" className="text-blue-600 hover:underline">Start one from the HR admin panel.</Link>
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((run) => <RunCard key={run.id} run={run} />)}
        </div>
      )}
    </div>
  );
}
