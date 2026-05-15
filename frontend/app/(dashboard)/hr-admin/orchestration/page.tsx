'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  Bot, Play, CheckCircle2, Clock, XCircle,
  Shield, RefreshCw, Plus, ChevronRight, Zap, Users,
} from 'lucide-react';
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
  createdBy: { firstName: string; lastName: string };
  humanGates: Array<{ id: string; gateType: string; openedAt: string }>;
  _count: { agentTasks: number; events: number };
}

const GATE_PENDING_WITH: Record<string, string> = {
  HIRING_DECISION: 'HR Admin · Hiring Manager',
  OFFER_SIGNOFF:   'HR Admin · Hiring Manager',
  COMPLIANCE_FLAG: 'HR Admin',
};

function elapsedLabel(since: string): string {
  const ms = Date.now() - new Date(since).getTime();
  const mins = Math.floor(ms / 60000);
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem > 0 ? `${hrs}h ${rem}m` : `${hrs}h`;
}

interface ComplianceFlag {
  gateId: string;
  runId: string;
  flagType: string;
  severity: string;
  description: string;
  timestamp: string;
}

const STATUS_CONFIG: Record<string, { label: string; color: string; icon: React.ReactNode }> = {
  INITIALISING:               { label: 'Initialising',     color: 'bg-slate-100 text-slate-700',   icon: <Clock size={12} /> },
  REQUISITION_PHASE:          { label: 'Requisition',      color: 'bg-blue-100 text-blue-700',     icon: <Zap size={12} /> },
  SOURCING_PHASE:             { label: 'Sourcing',         color: 'bg-purple-100 text-purple-700', icon: <Zap size={12} /> },
  SCREENING_PHASE:            { label: 'Screening',        color: 'bg-indigo-100 text-indigo-700', icon: <Zap size={12} /> },
  INTERVIEW_PHASE:            { label: 'Interview',        color: 'bg-cyan-100 text-cyan-700',     icon: <Zap size={12} /> },
  HUMAN_GATE_HIRING_DECISION: { label: 'Awaiting Decision',color: 'bg-amber-100 text-amber-700',  icon: <Clock size={12} /> },
  OFFER_PHASE:                { label: 'Offer',            color: 'bg-orange-100 text-orange-700', icon: <Zap size={12} /> },
  HUMAN_GATE_OFFER_SIGNOFF:   { label: 'Awaiting Signoff', color: 'bg-amber-100 text-amber-700',  icon: <Clock size={12} /> },
  ONBOARDING_PHASE:           { label: 'Onboarding',       color: 'bg-teal-100 text-teal-700',    icon: <Zap size={12} /> },
  COMPLETED:                  { label: 'Completed',        color: 'bg-emerald-100 text-emerald-700',icon: <CheckCircle2 size={12} /> },
  PAUSED:                     { label: 'Paused',           color: 'bg-yellow-100 text-yellow-700', icon: <Clock size={12} /> },
  FAILED:                     { label: 'Failed',           color: 'bg-red-100 text-red-700',       icon: <XCircle size={12} /> },
};

const SEVERITY_COLOR: Record<string, string> = {
  LOW: 'border-yellow-300 bg-yellow-50 text-yellow-800',
  MEDIUM: 'border-orange-300 bg-orange-50 text-orange-800',
  HIGH: 'border-red-300 bg-red-50 text-red-800',
  CRITICAL: 'border-red-500 bg-red-100 text-red-900',
};

function StartRunModal({ onClose, onStarted }: { onClose: () => void; onStarted: (run: OrchestrationRun) => void }) {
  const [intent, setIntent] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!intent.trim()) return;
    setLoading(true);
    setError('');
    try {
      const res = await orchestrationApi.startRun({ intent });
      onStarted(res.data.run);
      onClose();
    } catch (err: unknown) {
      setError((err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? 'Failed to start run');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="bg-white dark:bg-slate-900 rounded-xl shadow-xl p-6 w-full max-w-lg">
        <h2 className="text-lg font-semibold mb-4">Start Autonomous Recruiting Run</h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1">Hiring Intent</label>
            <textarea
              className="w-full border rounded-lg px-3 py-2 text-sm resize-none h-24 dark:bg-slate-800 dark:border-slate-700"
              placeholder="e.g. Hire a Senior React developer in London, remote-friendly, £80–120k"
              value={intent}
              onChange={(e) => setIntent(e.target.value)}
              autoFocus
            />
          </div>
          {error && <p className="text-sm text-red-500">{error}</p>}
          <div className="flex gap-2 justify-end">
            <button type="button" onClick={onClose} className="px-4 py-2 text-sm rounded-lg border hover:bg-slate-50 dark:hover:bg-slate-800">Cancel</button>
            <button
              type="submit"
              disabled={loading || !intent.trim()}
              className="px-4 py-2 text-sm rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 flex items-center gap-2"
            >
              {loading && <RefreshCw size={14} className="animate-spin" />}
              Start Run
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function OrchestrationPage() {
  const [runs, setRuns] = useState<OrchestrationRun[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [complianceFlags, setComplianceFlags] = useState<ComplianceFlag[]>([]);
  const [stats, setStats] = useState({ active: 0, completed: 0, openGates: 0, flags: 0 });

  const fetchRuns = useCallback(async () => {
    try {
      const res = await orchestrationApi.listRuns({});
      const data: OrchestrationRun[] = res.data.runs;
      setRuns(data);

      const active = data.filter((r) => !['COMPLETED', 'FAILED'].includes(r.status)).length;
      const completed = data.filter((r) => r.status === 'COMPLETED').length;
      const openGates = data.reduce((n, r) => n + r.humanGates.length, 0);
      setStats({ active, completed, openGates, flags: complianceFlags.length });
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [complianceFlags.length]);

  useEffect(() => { fetchRuns(); }, [fetchRuns]);

  // Real-time updates
  useSocket({
    onEvent: (eventName, data) => {
      if (eventName === 'run:new') {
        fetchRuns();
      }
      if (eventName === 'orchestration:phase:changed') {
        setRuns((prev) =>
          prev.map((r) =>
            r.id === data.runId ? { ...r, status: data.newStatus as string, currentPhase: data.newStatus as string } : r,
          ),
        );
      }
      if (eventName === 'compliance:flag') {
        setComplianceFlags((prev) => [
          { gateId: String(data.gateId), runId: String(data.runId), flagType: String(data.flagType), severity: String(data.severity), description: String(data.description), timestamp: new Date().toISOString() },
          ...prev,
        ]);
        setStats((s) => ({ ...s, flags: s.flags + 1 }));
      }
    },
  });

  function handleStarted(run: OrchestrationRun) {
    setRuns((prev) => [run, ...prev]);
    setStats((s) => ({ ...s, active: s.active + 1 }));
  }

  const activeRuns = runs.filter((r) => !['COMPLETED', 'FAILED'].includes(r.status));
  const finishedRuns = runs.filter((r) => ['COMPLETED', 'FAILED'].includes(r.status)).slice(0, 10);

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Bot size={24} className="text-blue-600" />
          <div>
            <h1 className="text-xl font-semibold">Autonomous Recruiting</h1>
            <p className="text-sm text-slate-500">Full lifecycle AI orchestration — 3 human gates only</p>
          </div>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700"
        >
          <Plus size={16} /> New Run
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-4 gap-4">
        {[
          { label: 'Active Runs', value: stats.active, icon: <Play size={18} />, color: 'text-blue-600' },
          { label: 'Completed', value: stats.completed, icon: <CheckCircle2 size={18} />, color: 'text-emerald-600' },
          { label: 'Open Gates', value: stats.openGates, icon: <Clock size={18} />, color: stats.openGates > 0 ? 'text-amber-600' : 'text-slate-400', pulse: stats.openGates > 0 },
          { label: 'Compliance Flags', value: stats.flags, icon: <Shield size={18} />, color: stats.flags > 0 ? 'text-red-600' : 'text-slate-400', pulse: stats.flags > 0 },
        ].map((s) => (
          <div key={s.label} className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4">
            <div className="flex items-center gap-2 mb-1">
              <span className={cn(s.color, s.pulse && 'animate-pulse')}>{s.icon}</span>
              <span className="text-xs text-slate-500">{s.label}</span>
            </div>
            <p className={cn('text-2xl font-bold', s.color)}>{s.value}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-3 gap-6">
        {/* Active runs */}
        <div className="col-span-2 space-y-4">
          <h2 className="font-medium text-sm text-slate-600 uppercase tracking-wide">Active Runs</h2>
          {loading ? (
            <div className="flex items-center gap-2 text-sm text-slate-500"><RefreshCw size={14} className="animate-spin" /> Loading…</div>
          ) : activeRuns.length === 0 ? (
            <div className="text-sm text-slate-400 py-8 text-center border-2 border-dashed rounded-xl">
              No active runs. Start one to kick off autonomous recruiting.
            </div>
          ) : (
            activeRuns.map((run) => {
              const cfg = STATUS_CONFIG[run.status] ?? STATUS_CONFIG.INITIALISING;
              return (
                <Link
                  key={run.id}
                  href={`/hr-admin/orchestration/${run.id}`}
                  className="block bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 hover:border-blue-300 transition-colors"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-medium text-sm truncate">{run.intent}</p>
                      <p className="text-xs text-slate-400 mt-0.5">
                        by {run.createdBy?.firstName} {run.createdBy?.lastName} · {new Date(run.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className={cn('flex items-center gap-1 text-xs px-2 py-0.5 rounded-full font-medium', cfg.color)}>
                        {cfg.icon} {cfg.label}
                      </span>
                      <ChevronRight size={14} className="text-slate-400" />
                    </div>
                  </div>

                  {/* Pending gates — who has it and how long */}
                  {(run.humanGates ?? []).length > 0 && (
                    <div className="mt-2 space-y-1">
                      {(run.humanGates ?? []).map((g) => (
                        <div key={g.id} className="flex items-center gap-2 text-xs bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-700 rounded-lg px-2.5 py-1.5">
                          <Clock size={11} className="text-amber-500 animate-pulse shrink-0" />
                          <span className="font-medium text-amber-800 dark:text-amber-300">
                            {g.gateType.replace(/_/g, ' ')}
                          </span>
                          <span className="text-amber-600 dark:text-amber-400">·</span>
                          <Users size={11} className="text-amber-500 shrink-0" />
                          <span className="text-amber-700 dark:text-amber-400">
                            {GATE_PENDING_WITH[g.gateType] ?? 'HR Admin'}
                          </span>
                          <span className="ml-auto text-amber-500 font-mono tabular-nums">
                            {elapsedLabel(g.openedAt)} pending
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="mt-2 flex items-center gap-3 text-xs text-slate-400">
                    <span>{run._count?.agentTasks ?? 0} tasks</span>
                    <span>{run._count?.events ?? 0} events</span>
                  </div>
                </Link>
              );
            })
          )}

          {/* Recent completed */}
          {finishedRuns.length > 0 && (
            <>
              <h2 className="font-medium text-sm text-slate-600 uppercase tracking-wide pt-2">Recent Completed</h2>
              {finishedRuns.map((run) => {
                const cfg = STATUS_CONFIG[run.status] ?? STATUS_CONFIG.COMPLETED;
                return (
                  <Link
                    key={run.id}
                    href={`/hr-admin/orchestration/${run.id}`}
                    className="flex items-center justify-between bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 px-4 py-3 hover:border-slate-300 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-sm truncate">{run.intent}</p>
                      <p className="text-xs text-slate-400">{new Date(run.createdAt).toLocaleDateString()}</p>
                    </div>
                    <span className={cn('text-xs px-2 py-0.5 rounded-full font-medium flex items-center gap-1', cfg.color)}>
                      {cfg.icon} {cfg.label}
                    </span>
                  </Link>
                );
              })}
            </>
          )}
        </div>

        {/* Compliance alerts panel */}
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Shield size={14} className="text-red-500" />
            <h2 className="font-medium text-sm text-slate-600 uppercase tracking-wide">Compliance Alerts</h2>
          </div>
          {complianceFlags.length === 0 ? (
            <div className="text-sm text-slate-400 py-6 text-center border-2 border-dashed rounded-xl">
              No active flags
            </div>
          ) : (
            complianceFlags.slice(0, 8).map((flag) => (
              <Link
                key={flag.gateId}
                href={`/hr-admin/orchestration/${flag.runId}`}
                className={cn('block border rounded-lg p-3 text-xs space-y-1', SEVERITY_COLOR[flag.severity] ?? SEVERITY_COLOR.MEDIUM)}
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold">{flag.flagType.replace(/_/g, ' ')}</span>
                  <span className="opacity-70">{flag.severity}</span>
                </div>
                <p className="line-clamp-2 opacity-80">{flag.description}</p>
                <p className="opacity-50">{new Date(flag.timestamp).toLocaleTimeString()}</p>
              </Link>
            ))
          )}
        </div>
      </div>

      {showModal && <StartRunModal onClose={() => setShowModal(false)} onStarted={handleStarted} />}
    </div>
  );
}
