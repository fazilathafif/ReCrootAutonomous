'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ArrowLeft, Bot, Clock, CheckCircle2, XCircle,
  Pause, Play, Shield, ChevronDown, RefreshCw, Zap, Circle, Users, AlertTriangle, CalendarDays, Download, ExternalLink, FileText, Star, ShieldCheck, ShieldAlert, Loader2,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { orchestrationApi, interviewsApi, usersApi, applicationsApi } from '@/lib/api';
import { useSocket } from '@/hooks/useSocket';

// ── Types ────────────────────────────────────────────────────────────────────

interface AgentStep {
  id: string;
  type: string;
  status: string;
  output?: unknown;
  startedAt?: string;
  completedAt?: string;
  order: number;
}

interface AgentTask {
  id: string;
  agentType?: string;
  status: string;
  intent: string;
  applicationId?: string;
  createdAt: string;
  steps: AgentStep[];
}

interface AgentEvent {
  id: string;
  eventType: string;
  createdAt: string;
  payload: unknown;
}

interface HumanGate {
  id: string;
  gateType: string;
  status: string;
  openedAt: string;
  timeoutAt: string;
  prePopulatedData: unknown;
  humanModifications?: unknown;
  actionedBy?: { firstName: string; lastName: string };
  actionedAt?: string;
  actionNote?: string;
}

interface Run {
  id: string;
  intent: string;
  status: string;
  currentPhase?: string;
  createdAt: string;
  completedAt?: string;
  failedAt?: string;
  pausedReason?: string;
  createdBy: { firstName: string; lastName: string };
  agentTasks: AgentTask[];
  events: AgentEvent[];
  humanGates: HumanGate[];
}

interface ActivityItem {
  kind: 'event' | 'step' | 'socket';
  ts: string;
  label: string;
  detail?: string;
  status?: string;
  agentType?: string;
}

// ── Human-friendly activity label maps ───────────────────────────────────────

const FRIENDLY_EVENTS: Record<string, string> = {
  ORCHESTRATION_STARTED:        'Recruitment run started',
  REQUISITION_PUBLISHED:        'Job requirements published',
  APPLICATIONS_CREATED:         'Candidate applications created',
  SHORTLIST_READY:              'Shortlist ready for review',
  HIRING_DECISION_APPROVED:     'Hiring decision approved',
  HIRING_DECISION_REJECTED:     'Hiring decision rejected',
  CANDIDATE_ADVANCED_TO_OFFER:  'Candidate advancing to offer stage',
  CANDIDATE_REJECTED:           'Candidate not selected',
  OFFER_SENT:                   'Offer letter sent to candidate',
  OFFER_ACCEPTED:               'Candidate accepted the offer',
  OFFER_DECLINED:               'Candidate declined the offer',
  OFFER_EXPIRED:                'Offer expired without response',
  OFFER_REVISION_REQUESTED:     'Candidate requested offer revision',
  ONBOARDING_COMPLETE:          'Onboarding complete — hire confirmed',
  ORCHESTRATION_FAILED:         'Process encountered an error',
  COMPLIANCE_FLAG_RAISED:       'Compliance issue flagged for review',
  COMPLIANCE_FLAG_RESOLVED:     'Compliance issue resolved',
  MORE_CANDIDATES_REQUESTED:    'Additional sourcing requested',
  INTERVIEW_FEEDBACK_RECEIVED:  'Interview feedback submitted',
  INTERVIEWER_DECLINED:         'Interviewer declined — reassigning',
};

const FRIENDLY_STEPS: Record<string, string> = {
  SEARCH_TALENT_POOL:              'Searching talent pool',
  SCORE_CANDIDATES:                'Scoring & ranking candidates',
  DRAFT_OUTREACH:                  'Drafting outreach emails',
  BENCHMARK_SALARY:                'Benchmarking salary ranges',
  CREATE_APPLICATIONS:             'Creating candidate applications',
  DRAFT_OFFER:                     'Drafting offer terms',
  COMPLIANCE_REVIEW:               'Running compliance check',
  AWAIT_OFFER_SIGNOFF:             'Waiting for offer approval',
  SEND_OFFER:                      'Sending offer to candidate',
  AWAIT_CANDIDATE_RESPONSE:        'Waiting for candidate response',
  GENERATE_DEBRIEF:                'Generating interview debrief',
  ADVANCE_OR_CLOSE:                'Determining next steps',
  PUBLISH_JD:                      'Publishing job description',
  PARSE_REQUIREMENTS:              'Parsing job requirements',
  SCREEN_APPLICATIONS:             'Screening applications',
  GENERATE_REPORT:                 'Generating assessment report',
  PASSIVE_COMPLIANCE_SCAN:         'Running compliance scan',
};

const FRIENDLY_SOCKETS: Record<string, string> = {
  'orchestration:phase:changed': 'Phase transition',
  'agent:step:completed':        'Step completed',
  'agent:gate:opened':           'Action required from you',
  'agent:gate:actioned':         'Gate actioned',
  'agent:alert':                 'Alert raised',
};

function friendlyActivity(item: ActivityItem): { title: string; subtitle?: string } {
  if (item.kind === 'event') {
    const title = FRIENDLY_EVENTS[item.label]
      ?? item.label.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()).toLowerCase().replace(/^\w/, (c) => c.toUpperCase());
    return { title };
  }
  if (item.kind === 'socket') {
    return { title: FRIENDLY_SOCKETS[item.label] ?? item.label };
  }
  // step: "STEP_TYPE — STATUS" or "STEP_TYPE_1 — STATUS"
  const dashIdx = item.label.lastIndexOf(' — ');
  const rawType = dashIdx >= 0 ? item.label.slice(0, dashIdx) : item.label;
  // strip trailing _1, _2 etc from generated step names
  const baseType = rawType.replace(/_\d+$/, '');
  const title = FRIENDLY_STEPS[baseType]
    ?? baseType.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()).toLowerCase().replace(/^\w/, (c) => c.toUpperCase());
  const agentLabel = item.agentType ? item.agentType.charAt(0) + item.agentType.slice(1).toLowerCase() : undefined;
  return { title, subtitle: agentLabel };
}

// ── Constants ────────────────────────────────────────────────────────────────

const AGENTS = ['ORCHESTRATOR', 'REQUISITION', 'SOURCING', 'SCREENING', 'INTERVIEW', 'OFFER', 'ONBOARDING', 'COMPLIANCE'];

const GATE_PENDING_WITH: Record<string, string> = {
  HIRING_DECISION: 'HR Admin · Hiring Manager',
  OFFER_SIGNOFF:   'HR Admin · Hiring Manager',
  COMPLIANCE_FLAG: 'HR Admin',
};

const STEP_PENDING_WITH: Record<string, string> = {
  AWAIT_INTERVIEW_COMPLETION: 'Interviewer',
  AWAIT_CANDIDATE_RESPONSE:   'Candidate',
  AWAIT_OFFER_SIGNOFF:        'HR Admin · Hiring Manager',
};

function pendingWithFor(stepType: string): string | undefined {
  if (STEP_PENDING_WITH[stepType]) return STEP_PENDING_WITH[stepType];
  if (stepType.startsWith('AWAIT_INTERVIEW_COMPLETION')) return 'Interviewer';
  return undefined;
}

function elapsedLabel(since: string): string {
  const ms = Date.now() - new Date(since).getTime();
  const mins = Math.floor(ms / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem > 0 ? `${hrs}h ${rem}m` : `${hrs}h`;
}

const AGENT_COLORS: Record<string, string> = {
  ORCHESTRATOR: 'bg-slate-100 text-slate-700',
  REQUISITION:  'bg-blue-100 text-blue-700',
  SOURCING:     'bg-purple-100 text-purple-700',
  SCREENING:    'bg-indigo-100 text-indigo-700',
  INTERVIEW:    'bg-cyan-100 text-cyan-700',
  OFFER:        'bg-orange-100 text-orange-700',
  ONBOARDING:   'bg-teal-100 text-teal-700',
  COMPLIANCE:   'bg-red-100 text-red-700',
};

const STATUS_DOT: Record<string, string> = {
  RUNNING: 'bg-blue-500 animate-pulse',
  COMPLETED: 'bg-emerald-500',
  FAILED: 'bg-red-500',
  PENDING: 'bg-slate-300',
  AWAITING_APPROVAL: 'bg-amber-500',
};

// ── Step helpers ─────────────────────────────────────────────────────────────

function StatusIcon({ status }: { status: string }) {
  if (status === 'COMPLETED') return <CheckCircle2 size={11} className="text-emerald-500 shrink-0" />;
  if (status === 'RUNNING')   return <RefreshCw size={11} className="text-blue-500 animate-spin shrink-0" />;
  if (status === 'FAILED')    return <XCircle size={11} className="text-red-500 shrink-0" />;
  return <Circle size={11} className="text-slate-300 shrink-0" />;
}

function stepSummary(step: AgentStep): string | null {
  if (step.status !== 'COMPLETED' || !step.output) return null;
  const o = step.output as Record<string, unknown>;
  // Normalize multi-stage suffixed types (e.g. AWAIT_INTERVIEW_COMPLETION_2 → AWAIT_INTERVIEW_COMPLETION)
  const baseType = step.type.replace(/_\d+$/, '');
  switch (baseType) {
    case 'PARSE_HIRING_INTENT':   return o.title ? `Role: ${o.title}` : null;
    case 'GENERATE_JD':           return o.title ? `JD: ${o.title}` : null;
    case 'VALIDATE_COMPLIANCE':
    case 'ANALYSE_CONTENT':
    case 'EVALUATE_RESULT':       return o.status ? `${o.status}` : null;
    case 'SEARCH_TALENT_POOL':    return o.totalFound != null ? `${o.totalFound} found, ${o.externalIngested ?? 0} external` : null;
    case 'SCORE_CANDIDATES': {
      const sl = o.shortlist as unknown[];
      return sl ? `${sl.length} scored` : null;
    }
    case 'DRAFT_OUTREACH': {
      const e = o.emails as unknown[];
      return e ? `${e.length} emails drafted` : null;
    }
    case 'BENCHMARK_SALARY':      return o.median ? `Median: ${o.median} ${o.currency ?? ''}` : null;
    case 'CREATE_APPLICATIONS': {
      const ids = o.applicationIds as string[];
      return ids ? `${ids.length} applications` : null;
    }
    case 'AI_SCREEN':             return o.screened != null ? `${o.screened} screened` : null;
    case 'AUTHENTICITY_CHECK':    return o.highRiskCount != null ? `High-risk: ${o.highRiskCount}` : null;
    case 'COMPUTE_SHORTLIST_RANK': {
      const sl = o.rankedShortlist as unknown[];
      return sl ? `${sl.length} ranked` : null;
    }
    case 'SUGGEST_SCHEDULE_SLOTS': {
      const sl = o.slots as unknown[];
      return sl ? `${sl.length} slots${o.stageName ? ` · ${String(o.stageName)}` : ''}` : null;
    }
    case 'GENERATE_INTERVIEW_BRIEF':
      return o.stageName ? `Brief: ${String(o.stageName)}` : 'Brief ready';
    case 'AWAIT_INTERVIEW_COMPLETION':
      return o.skipped ? 'Skipped — position filled' : o.feedbacksReady ? 'Feedback received' : 'Timed out';
    case 'GENERATE_DEBRIEF':
      return o.recommendation ? `${o.recommendation}${o.consensusScore != null ? ` · score ${o.consensusScore}` : ''}` : null;
    case 'ADVANCE_OR_CLOSE':
      return o.skipped ? 'Skipped — position filled' : typeof o.advanced === 'boolean' ? (o.advanced ? 'Advanced to offer' : 'Rejected') : null;
    case 'DRAFT_OFFER':           return o.recommendedBaseSalary ? `${o.recommendedBaseSalary} ${o.currency ?? ''}` : null;
    case 'HANDLE_NEGOTIATION':    return o.strategy ? `${o.strategy}${o.suggestedCounter ? ` · counter ${o.suggestedCounter}` : ''}` : null;
    case 'GENERATE_CHECKLIST': {
      const items = o.checklistItems as unknown[];
      return items ? `${items.length} items` : null;
    }
    default: return null;
  }
}

function StepOutputDetail({ step }: { step: AgentStep }) {
  const o = step.output as Record<string, unknown>;

  if (step.type === 'GENERATE_DEBRIEF') {
    return (
      <div className="ml-4 mt-1 p-3 bg-slate-50 dark:bg-slate-800/60 rounded-lg border border-slate-200 dark:border-slate-700 space-y-1.5 text-xs">
        <div className="flex items-center gap-2">
          <span className={cn('px-2 py-0.5 rounded-full font-semibold text-[10px]',
            o.recommendation === 'ADVANCE' ? 'bg-emerald-100 text-emerald-700' :
            o.recommendation === 'REJECT'  ? 'bg-red-100 text-red-700' :
            'bg-amber-100 text-amber-700'
          )}>
            {String(o.recommendation ?? 'PENDING')}
          </span>
          {o.consensusScore != null && (
            <span className="text-slate-500">Score: <span className="font-semibold text-slate-700">{String(o.consensusScore)}/5</span></span>
          )}
        </div>
        {!!o.summary && <p className="text-slate-600 dark:text-slate-300 leading-relaxed">{String(o.summary).slice(0, 300)}</p>}
        {Array.isArray(o.keyStrengths) && (o.keyStrengths as string[]).length > 0 && (
          <div>
            <p className="font-semibold text-emerald-700">Strengths</p>
            <ul className="list-disc list-inside text-slate-600 dark:text-slate-400 space-y-0.5">
              {(o.keyStrengths as string[]).map((s, i) => <li key={i}>{s}</li>)}
            </ul>
          </div>
        )}
        {Array.isArray(o.keyConcerns) && (o.keyConcerns as string[]).length > 0 && (
          <div>
            <p className="font-semibold text-amber-700">Concerns</p>
            <ul className="list-disc list-inside text-slate-600 dark:text-slate-400 space-y-0.5">
              {(o.keyConcerns as string[]).map((s, i) => <li key={i}>{s}</li>)}
            </ul>
          </div>
        )}
        {!!o.nextStage && <p className="text-slate-400">Next stage: {String(o.nextStage)}</p>}
      </div>
    );
  }

  if (step.type === 'HANDLE_NEGOTIATION') {
    return (
      <div className="ml-4 mt-1 p-3 bg-slate-50 dark:bg-slate-800/60 rounded-lg border border-slate-200 dark:border-slate-700 space-y-1.5 text-xs">
        <div className="flex items-center gap-3">
          <span className="font-semibold">Strategy:</span>
          <span className={cn('px-2 py-0.5 rounded-full text-[10px] font-semibold',
            o.strategy === 'ACCEPT' ? 'bg-emerald-100 text-emerald-700' :
            o.strategy === 'COUNTER' ? 'bg-blue-100 text-blue-700' :
            'bg-amber-100 text-amber-700'
          )}>
            {String(o.strategy ?? '?')}
          </span>
          {o.suggestedCounter != null && o.suggestedCounter !== 0 && (
            <span className="text-slate-600">Counter offer: <span className="font-semibold">{String(o.suggestedCounter)}</span></span>
          )}
        </div>
        {!!o.reasoning && <p className="text-slate-600 dark:text-slate-300 leading-relaxed">{String(o.reasoning).slice(0, 400)}</p>}
      </div>
    );
  }

  if (step.type === 'GENERATE_JD') {
    return (
      <div className="ml-4 mt-1 p-3 bg-slate-50 dark:bg-slate-800/60 rounded-lg border border-slate-200 dark:border-slate-700 space-y-1.5 text-xs">
        {!!o.title && <p><span className="font-semibold">Title:</span> {String(o.title)}</p>}
        {!!o.summary && <p className="text-slate-500">{String(o.summary).slice(0, 200)}</p>}
        {!!o.salaryRange && (
          <p><span className="font-semibold">Salary:</span> {String((o.salaryRange as Record<string,unknown>).min ?? '')}–{String((o.salaryRange as Record<string,unknown>).max ?? '')} {String((o.salaryRange as Record<string,unknown>).currency ?? '')}</p>
        )}
      </div>
    );
  }

  if (step.type === 'BENCHMARK_SALARY') {
    return (
      <div className="ml-4 mt-1 p-3 bg-slate-50 dark:bg-slate-800/60 rounded-lg border border-slate-200 dark:border-slate-700 text-xs">
        <div className="grid grid-cols-5 gap-1 text-center">
          {(['min','p25','median','p75','max'] as const).map(k => (
            <div key={k}>
              <p className="text-slate-400 uppercase text-[9px]">{k}</p>
              <p className="font-semibold">{o[k] != null ? String(o[k]) : '—'}</p>
            </div>
          ))}
        </div>
        {!!o.marketInsight && <p className="mt-2 text-slate-500">{String(o.marketInsight).slice(0, 200)}</p>}
      </div>
    );
  }

  if (step.type === 'SCORE_CANDIDATES') {
    const sl = o.shortlist as Array<Record<string, unknown>> | undefined;
    if (!sl) return null;
    return (
      <div className="ml-4 mt-1 overflow-auto max-h-40 rounded-lg border border-slate-200 dark:border-slate-700 text-xs">
        <table className="w-full">
          <thead className="bg-slate-50 dark:bg-slate-800 sticky top-0">
            <tr className="text-left text-slate-500 text-[10px]">
              <th className="px-2 py-1">Name</th>
              <th className="px-2 py-1">Score</th>
              <th className="px-2 py-1">Rec.</th>
            </tr>
          </thead>
          <tbody>
            {sl.slice(0, 10).map((c, i) => (
              <tr key={i} className="border-t border-slate-100 dark:border-slate-800">
                <td className="px-2 py-1">{String(c.name)}</td>
                <td className="px-2 py-1 font-mono">{String(c.compositeScore)}</td>
                <td className="px-2 py-1">
                  <span className={cn('px-1 rounded text-[10px]', c.recommendation === 'ADVANCE' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500')}>
                    {String(c.recommendation)}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  if (step.type === 'COMPUTE_SHORTLIST_RANK') {
    const sl = o.rankedShortlist as Array<Record<string, unknown>> | undefined;
    if (!sl) return null;
    return (
      <div className="ml-4 mt-1 overflow-auto max-h-40 rounded-lg border border-slate-200 dark:border-slate-700 text-xs">
        <table className="w-full">
          <thead className="bg-slate-50 dark:bg-slate-800 sticky top-0">
            <tr className="text-left text-slate-500 text-[10px]">
              <th className="px-2 py-1">Candidate</th>
              <th className="px-2 py-1">Score</th>
              <th className="px-2 py-1">Auth</th>
            </tr>
          </thead>
          <tbody>
            {sl.slice(0, 10).map((c, i) => (
              <tr key={i} className="border-t border-slate-100 dark:border-slate-800">
                <td className="px-2 py-1">{String(c.candidateName)}</td>
                <td className="px-2 py-1 font-mono">{String(c.compositeScore)}</td>
                <td className="px-2 py-1 text-[10px] text-slate-500">{String(c.authenticityVerdict ?? '?')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  // Generic JSON preview
  return (
    <div className="ml-4 mt-1 p-2 bg-slate-50 dark:bg-slate-800/60 rounded border border-slate-200 dark:border-slate-700">
      <pre className="text-[10px] text-slate-500 overflow-auto max-h-32 whitespace-pre-wrap break-all">
        {JSON.stringify(o, null, 2).slice(0, 600)}
      </pre>
    </div>
  );
}

function StepRow({ step }: { step: AgentStep }) {
  const [open, setOpen] = useState(false);
  const summary = stepSummary(step);
  const hasDetail = step.status === 'COMPLETED' && !!step.output;
  const durationSec = step.startedAt && step.completedAt
    ? Math.round((new Date(step.completedAt).getTime() - new Date(step.startedAt).getTime()) / 1000)
    : null;
  const pendingWith = step.status === 'RUNNING' ? pendingWithFor(step.type) : undefined;

  // For AWAIT_INTERVIEW_COMPLETION (any stage suffix), use actual interviewer name from step output
  const pendingLabel = (() => {
    if (!pendingWith) return undefined;
    if (step.type.startsWith('AWAIT_INTERVIEW_COMPLETION') && step.output) {
      const o = step.output as Record<string, unknown>;
      const ivs = o.interviewers as Array<{ name: string }> | undefined;
      if (ivs && ivs.length > 0) return ivs.map((i) => i.name).join(', ');
    }
    return pendingWith;
  })();

  return (
    <div>
      <button
        className="w-full flex items-center gap-2 py-1 px-1 text-left rounded hover:bg-slate-50 dark:hover:bg-slate-800/50 group"
        onClick={() => hasDetail && setOpen((v) => !v)}
        disabled={!hasDetail}
      >
        <StatusIcon status={step.status} />
        <span className="font-mono text-[11px] text-slate-600 dark:text-slate-400 flex-1 truncate">
          {step.type.replace(/_/g, ' ')}
        </span>
        {summary && (
          <span className="text-[10px] text-slate-400 truncate max-w-[180px] hidden sm:block">{summary}</span>
        )}
        {durationSec != null && (
          <span className="text-[10px] text-slate-300 shrink-0">{durationSec}s</span>
        )}
        {hasDetail && (
          <ChevronDown size={10} className={cn('text-slate-300 shrink-0 transition-transform group-hover:text-slate-500', open && 'rotate-180')} />
        )}
      </button>
      {pendingLabel && (
        <div className="ml-5 mb-1 flex items-center gap-1.5 text-[10px] text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/20 rounded px-2 py-1">
          <Users size={9} className="shrink-0" />
          <span>Pending with <span className="font-semibold">{pendingLabel}</span></span>
          {step.startedAt && (
            <span className="ml-auto text-amber-500 tabular-nums">{elapsedLabel(step.startedAt)}</span>
          )}
        </div>
      )}
      {open && hasDetail && <StepOutputDetail step={step} />}
    </div>
  );
}

// ── HR Override Panel ─────────────────────────────────────────────────────────

const STAGE_TARGETS: Array<{ label: string; stage: string; status: string }> = [
  { label: 'First Round Interview',  stage: 'FIRST_ROUND',  status: 'INTERVIEWING' },
  { label: 'Second Round Interview', stage: 'SECOND_ROUND', status: 'INTERVIEWING' },
  { label: 'Final Round Interview',  stage: 'FINAL_ROUND',  status: 'INTERVIEWING' },
  { label: 'Advance to Offer',       stage: 'OFFER',        status: 'OFFERED' },
  { label: 'Mark as Hired',          stage: 'HIRED',        status: 'HIRED' },
];

interface UserOption { id: string; firstName: string; lastName: string; role: string }
interface InterviewRecord {
  id: string; scheduledAt: string; status: string; stageName?: string | null;
  interviewers: Array<{ id: string; firstName: string; lastName: string }>;
}

function extractCandidateName(intent: string): string {
  // Handles both old "Interview prep for X" and new "Interview process for X (N stages)"
  return intent
    .replace(/^Interview (prep|process) for /, '')
    .replace(/ \(\d+ stages?\)$/, '');
}

function RecoverInterviewsButton({ runId, awaitingCount, onRefresh }: { runId: string; awaitingCount: number; onRefresh: () => void }) {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<string | null>(null);

  async function handleRecover() {
    setLoading(true);
    setResult(null);
    try {
      const { data } = await orchestrationApi.recoverInterviews(runId);
      setResult(`Recovered ${data.recovered} task(s).`);
      setTimeout(() => { onRefresh(); setResult(null); }, 2000);
    } catch {
      setResult('Recovery failed — check server logs.');
    } finally {
      setLoading(false);
    }
  }

  if (awaitingCount === 0) return null;

  return (
    <div className="flex items-center justify-between gap-3 p-3 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-lg">
      <div>
        <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
          {awaitingCount} await step{awaitingCount > 1 ? 's' : ''} still running — agent will recover these automatically within 2 minutes.
        </p>
        {result && <p className="text-xs text-emerald-700 dark:text-emerald-400 mt-1 font-medium">{result}</p>}
      </div>
      <button
        onClick={handleRecover}
        disabled={loading}
        className="shrink-0 flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-slate-700 hover:bg-slate-800 text-white rounded-lg transition-colors disabled:opacity-60"
      >
        {loading && <Loader2 size={12} className="animate-spin" />}
        Recover now
      </button>
    </div>
  );
}

function HROverridePanel({ run, runId, onRefresh }: { run: Run; runId: string; onRefresh: () => void }) {
  const [open, setOpen] = useState(false);
  const [users, setUsers] = useState<UserOption[]>([]);
  const [usersLoading, setUsersLoading] = useState(false);
  // Interviews fetched by applicationId for old tasks that don't have interviewId in step output
  const [fetchedInterviews, setFetchedInterviews] = useState<Record<string, InterviewRecord[]>>({});
  const [fetchedApplications, setFetchedApplications] = useState<Record<string, { candidate: CandidateMini }>>({});
  const [profileOpen, setProfileOpen] = useState<Record<string, boolean>>({});

  // Advance stage state per applicationId
  const [advanceTarget, setAdvanceTarget] = useState<Record<string, string>>({});
  const [advanceComment, setAdvanceComment] = useState<Record<string, string>>({});
  const [advanceCommentError, setAdvanceCommentError] = useState<Record<string, boolean>>({});
  const [advanceConfirm, setAdvanceConfirm] = useState<Record<string, boolean>>({});
  const [advanceLoading, setAdvanceLoading] = useState<Record<string, boolean>>({});
  const [advanceError, setAdvanceError] = useState<Record<string, string>>({});

  // Interview override state per stepId
  const [ivOpen, setIvOpen] = useState<Record<string, boolean>>({});
  const [ivDate, setIvDate] = useState<Record<string, string>>({});
  const [ivInterviewer, setIvInterviewer] = useState<Record<string, string>>({});
  const [ivReason, setIvReason] = useState<Record<string, string>>({});
  const [ivReasonError, setIvReasonError] = useState<Record<string, boolean>>({});
  const [ivLoading, setIvLoading] = useState<Record<string, boolean>>({});
  const [ivError, setIvError] = useState<Record<string, string>>({});

  const interviewTasks = run.agentTasks.filter(
    (t) => t.agentType === 'INTERVIEW' && t.status === 'RUNNING' && t.applicationId,
  );

  const awaitingSteps = interviewTasks.flatMap((t) =>
    t.steps
      .filter((s) => s.type.startsWith('AWAIT_INTERVIEW_COMPLETION') && s.status === 'RUNNING')
      .map((s) => ({ step: s, task: t })),
  );

  function handleToggle() {
    const opening = !open;
    setOpen(opening);
    if (opening) {
      // Fetch users for interviewer dropdown
      if (users.length === 0) {
        setUsersLoading(true);
        usersApi.list()
          .then((r) => setUsers((r.data.users as UserOption[]).filter((u) => u.role === 'INTERVIEWER' || u.role === 'HR_ADMIN')))
          .catch(() => {})
          .finally(() => setUsersLoading(false));
      }
      // Fetch interviews for each task's application (needed for old tasks with null step output)
      for (const task of interviewTasks) {
        if (!task.applicationId || fetchedInterviews[task.applicationId]) continue;
        interviewsApi.list({ applicationId: task.applicationId })
          .then((r) => setFetchedInterviews((prev) => ({ ...prev, [task.applicationId!]: r.data.interviews as InterviewRecord[] })))
          .catch(() => {});
      }
      // Fetch candidate profiles per task
      for (const task of interviewTasks) {
        if (!task.applicationId || fetchedApplications[task.applicationId]) continue;
        applicationsApi.get(task.applicationId)
          .then((r) => setFetchedApplications((prev) => ({ ...prev, [task.applicationId!]: r.data.application })))
          .catch(() => {});
      }
    }
  }

  async function handleAdvance(task: AgentTask) {
    const appId = task.applicationId!;
    if (!advanceConfirm[appId]) {
      setAdvanceConfirm((p) => ({ ...p, [appId]: true }));
      setAdvanceError((p) => ({ ...p, [appId]: '' }));
      return;
    }
    if (!advanceComment[appId]?.trim()) {
      setAdvanceCommentError((p) => ({ ...p, [appId]: true }));
      return;
    }
    const targetKey = advanceTarget[appId] ?? STAGE_TARGETS[0].label;
    const target = STAGE_TARGETS.find((t) => t.label === targetKey) ?? STAGE_TARGETS[0];
    setAdvanceLoading((p) => ({ ...p, [appId]: true }));
    setAdvanceError((p) => ({ ...p, [appId]: '' }));
    try {
      await orchestrationApi.advanceApplicationStage(runId, appId, {
        targetStage: target.stage,
        targetStatus: target.status,
        comment: advanceComment[appId],
      });
      setAdvanceConfirm((p) => ({ ...p, [appId]: false }));
      setAdvanceComment((p) => ({ ...p, [appId]: '' }));
      onRefresh();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? 'Override failed. Please try again.';
      setAdvanceError((p) => ({ ...p, [appId]: msg }));
    } finally {
      setAdvanceLoading((p) => ({ ...p, [appId]: false }));
    }
  }

  async function handleIvOverride(stepId: string, interviewId: string) {
    if (!ivReason[stepId]?.trim()) {
      setIvReasonError((p) => ({ ...p, [stepId]: true }));
      return;
    }
    setIvLoading((p) => ({ ...p, [stepId]: true }));
    setIvError((p) => ({ ...p, [stepId]: '' }));
    try {
      await interviewsApi.overrideInterview(interviewId, {
        reason: ivReason[stepId],
        ...(ivDate[stepId] ? { newScheduledAt: new Date(ivDate[stepId]).toISOString() } : {}),
        ...(ivInterviewer[stepId] ? { newInterviewerId: ivInterviewer[stepId] } : {}),
      });
      setIvOpen((p) => ({ ...p, [stepId]: false }));
      setIvReason((p) => ({ ...p, [stepId]: '' }));
      onRefresh();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? 'Override failed. Please try again.';
      setIvError((p) => ({ ...p, [stepId]: msg }));
    } finally {
      setIvLoading((p) => ({ ...p, [stepId]: false }));
    }
  }

  if (interviewTasks.length === 0) return null;

  return (
    <div className="card overflow-hidden">
      <button
        onClick={handleToggle}
        className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-slate-50 dark:hover:bg-slate-800/40"
      >
        <div className="flex items-center gap-2">
          <AlertTriangle size={14} className="text-amber-500" />
          <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">HR Admin Override</span>
          <span className="text-xs text-slate-400">({interviewTasks.length} candidate{interviewTasks.length > 1 ? 's' : ''} in interview)</span>
        </div>
        <ChevronDown size={14} className={cn('text-slate-400 transition-transform', open && 'rotate-180')} />
      </button>

      {open && (
        <div className="border-t border-slate-100 dark:border-slate-700 p-4 space-y-5">

          {/* Recover stuck tasks (server restart killed polling loops) */}
          <RecoverInterviewsButton runId={runId} awaitingCount={awaitingSteps.length} onRefresh={onRefresh} />

          {/* Section A — Advance Stage */}
          <div>
            <p className="text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wide mb-2">
              Advance Candidate to Stage
            </p>
            <div className="space-y-3">
              {interviewTasks.map((task) => {
                const appId = task.applicationId!;
                const candidateName = extractCandidateName(task.intent);
                const confirming = !!advanceConfirm[appId];
                const targetLabel = advanceTarget[appId] ?? STAGE_TARGETS[0].label;
                const targetObj = STAGE_TARGETS.find((t) => t.label === targetLabel) ?? STAGE_TARGETS[0];

                return (
                  <div key={task.id} className="bg-slate-50 dark:bg-slate-800/50 rounded-lg p-3 space-y-2">
                    <div className="flex items-center gap-3">
                      <span className="text-sm font-medium text-slate-700 dark:text-slate-300 flex-1">{candidateName}</span>
                      <button
                        onClick={() => setProfileOpen((p) => ({ ...p, [appId]: !p[appId] }))}
                        className="text-xs text-primary-600 hover:underline flex items-center gap-0.5 shrink-0"
                      >
                        <ChevronDown size={10} className={cn('transition-transform', profileOpen[appId] && 'rotate-180')} />
                        Profile
                      </button>
                      <select
                        className="input text-xs py-1 w-52"
                        value={targetLabel}
                        onChange={(e) => {
                          setAdvanceTarget((p) => ({ ...p, [appId]: e.target.value }));
                          setAdvanceConfirm((p) => ({ ...p, [appId]: false }));
                        }}
                      >
                        {STAGE_TARGETS.map((t) => (
                          <option key={t.label} value={t.label}>{t.label}</option>
                        ))}
                      </select>
                      <button
                        onClick={() => handleAdvance(task)}
                        disabled={!!advanceLoading[appId]}
                        className="text-xs px-3 py-1.5 rounded-lg bg-amber-600 text-white hover:bg-amber-700 disabled:opacity-50 flex items-center gap-1"
                      >
                        {advanceLoading[appId] && <RefreshCw size={10} className="animate-spin" />}
                        {confirming ? 'Confirm Override' : 'Override'}
                      </button>
                    </div>

                    {profileOpen[appId] && (
                      <div>
                        {fetchedApplications[appId]?.candidate ? (
                          <CandidateProfileMini c={fetchedApplications[appId].candidate} />
                        ) : (
                          <p className="text-xs text-slate-400">Loading profile…</p>
                        )}
                      </div>
                    )}

                    {confirming && (
                      <div className="space-y-2">
                        <div className="flex items-start gap-2 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
                          <AlertTriangle size={12} className="mt-0.5 shrink-0" />
                          <span>
                            This will skip remaining interview stages and advance <strong>{candidateName}</strong> directly to <strong>{targetObj.label}</strong>.
                            Any running interview steps will be marked as skipped.
                          </span>
                        </div>
                        <textarea
                          className={cn(
                            'w-full text-xs border rounded-lg p-2 resize-none h-16 dark:bg-slate-800',
                            advanceCommentError[appId] && !advanceComment[appId]?.trim()
                              ? 'border-red-400 focus:outline-red-400'
                              : 'border-slate-300 dark:border-slate-600',
                          )}
                          placeholder="Reason for override (required for audit)…"
                          value={advanceComment[appId] ?? ''}
                          onChange={(e) => {
                            setAdvanceComment((p) => ({ ...p, [appId]: e.target.value }));
                            setAdvanceCommentError((p) => ({ ...p, [appId]: false }));
                          }}
                        />
                        {advanceCommentError[appId] && !advanceComment[appId]?.trim() && (
                          <p className="text-xs text-red-500">A reason is required for audit purposes.</p>
                        )}
                        {advanceError[appId] && (
                          <p className="text-xs text-red-600 flex items-center gap-1">
                            <XCircle size={11} /> {advanceError[appId]}
                          </p>
                        )}
                        <button
                          onClick={() => setAdvanceConfirm((p) => ({ ...p, [appId]: false }))}
                          className="text-xs text-slate-500 hover:text-slate-700"
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Section B — Interview Schedule Override */}
          {awaitingSteps.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wide mb-2">
                Override Interview Schedule / Interviewer
              </p>
              <div className="space-y-3">
                {awaitingSteps.map(({ step, task }) => {
                  const stepOutput = (step.output ?? {}) as Record<string, unknown>;
                  // For new agents the interviewId is in step output; for old agents fetch from DB
                  const interviewId = (stepOutput.interviewId as string | undefined)
                    ?? fetchedInterviews[task.applicationId!]?.find((iv) => iv.status === 'SCHEDULED' || iv.status === 'COMPLETED')?.id;
                  if (!interviewId) {
                    return (
                      <div key={step.id} className="bg-slate-50 dark:bg-slate-800/50 rounded-lg p-3 text-xs text-slate-400">
                        {extractCandidateName(task.intent)} — Loading interview data…
                      </div>
                    );
                  }

                  // Prefer step output data; fall back to fetched interview record
                  const fetchedIv = fetchedInterviews[task.applicationId!]?.find((iv) => iv.id === interviewId);
                  const candidateName = extractCandidateName(task.intent);
                  const stageName = (stepOutput.stageName as string | undefined) ?? fetchedIv?.stageName ?? step.type.replace(/_\d+$/, '').replace(/_/g, ' ');
                  const scheduledAt = (stepOutput.scheduledAt as string | undefined) ?? fetchedIv?.scheduledAt;
                  const ivs = (stepOutput.interviewers as Array<{ name: string }> | undefined)
                    ?? fetchedIv?.interviewers.map((u) => ({ name: `${u.firstName} ${u.lastName}` }));
                  const currentInterviewer = ivs?.map((i) => i.name).join(', ') || '—';
                  const isFormOpen = !!ivOpen[step.id];

                  return (
                    <div key={step.id} className="bg-slate-50 dark:bg-slate-800/50 rounded-lg p-3 space-y-2">
                      <div className="flex items-center gap-3 flex-wrap">
                        <span className="text-sm font-medium text-slate-700 dark:text-slate-300">{candidateName}</span>
                        <span className="text-xs text-slate-400 bg-white dark:bg-slate-700 px-2 py-0.5 rounded border border-slate-200 dark:border-slate-600">{stageName}</span>
                        <span className="text-xs text-slate-400 flex items-center gap-1">
                          <CalendarDays size={10} />
                          {scheduledAt ? new Date(scheduledAt).toLocaleString() : '—'}
                        </span>
                        <span className="text-xs text-slate-400 flex items-center gap-1">
                          <Users size={10} /> {currentInterviewer}
                        </span>
                        <button
                          onClick={() => setIvOpen((p) => ({ ...p, [step.id]: !isFormOpen }))}
                          className="ml-auto text-xs px-3 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-400"
                        >
                          {isFormOpen ? 'Cancel' : 'Override'}
                        </button>
                      </div>

                      {isFormOpen && (
                        <div className="space-y-2 pt-1 border-t border-slate-200 dark:border-slate-700">
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">New date / time</label>
                              <input
                                type="datetime-local"
                                className="input text-xs py-1 w-full"
                                value={ivDate[step.id] ?? ''}
                                onChange={(e) => setIvDate((p) => ({ ...p, [step.id]: e.target.value }))}
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">New interviewer</label>
                              {usersLoading ? (
                                <div className="text-xs text-slate-400">Loading…</div>
                              ) : (
                                <select
                                  className="input text-xs py-1 w-full"
                                  value={ivInterviewer[step.id] ?? ''}
                                  onChange={(e) => setIvInterviewer((p) => ({ ...p, [step.id]: e.target.value }))}
                                >
                                  <option value="">— keep current —</option>
                                  {users.map((u) => (
                                    <option key={u.id} value={u.id}>{u.firstName} {u.lastName} ({u.role})</option>
                                  ))}
                                </select>
                              )}
                            </div>
                          </div>
                          <div>
                            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Reason (required)</label>
                            <textarea
                              className={cn(
                                'w-full text-xs border rounded-lg p-2 resize-none h-14 dark:bg-slate-800',
                                ivReasonError[step.id] && !ivReason[step.id]?.trim()
                                  ? 'border-red-400' : 'border-slate-300 dark:border-slate-600',
                              )}
                              placeholder="Reason for override (logged for audit)…"
                              value={ivReason[step.id] ?? ''}
                              onChange={(e) => {
                                setIvReason((p) => ({ ...p, [step.id]: e.target.value }));
                                setIvReasonError((p) => ({ ...p, [step.id]: false }));
                              }}
                            />
                            {ivReasonError[step.id] && !ivReason[step.id]?.trim() && (
                              <p className="text-xs text-red-500">A reason is required.</p>
                            )}
                            {ivError[step.id] && (
                              <p className="text-xs text-red-600 flex items-center gap-1 mt-1">
                                <XCircle size={11} /> {ivError[step.id]}
                              </p>
                            )}
                          </div>
                          <button
                            onClick={() => handleIvOverride(step.id, interviewId)}
                            disabled={!!ivLoading[step.id]}
                            className="text-xs px-3 py-1.5 rounded-lg bg-primary-600 text-white hover:bg-primary-700 disabled:opacity-50 flex items-center gap-1"
                          >
                            {ivLoading[step.id] && <RefreshCw size={10} className="animate-spin" />}
                            Save Override
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── Candidate Profile Mini ────────────────────────────────────────────────────

const API_BASE = (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4001/api').replace('/api', '');

interface CandidateMini {
  firstName: string; lastName: string; email: string; phone?: string;
  currentTitle?: string; currentCompany?: string; yearsOfExp?: number;
  skills: string[]; linkedinUrl?: string; portfolioUrl?: string;
  resumeUrl?: string; aiScore?: number;
}

interface GateApplication {
  candidate: CandidateMini;
  aiScore?: number | null;
  authenticityScore?: number | null;
  successScore?: number | null;
  resumeUrl?: string | null;
  assessment?: { score: number | null; passed: boolean | null; status: string } | null;
}

function CandidateProfileMini({ c }: { c: CandidateMini }) {
  return (
    <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 p-3 space-y-2 text-sm">
      <div className="flex items-center gap-2">
        <div className="w-8 h-8 rounded-full bg-primary-100 text-primary-700 dark:bg-primary-900 dark:text-primary-300 flex items-center justify-center text-xs font-bold shrink-0">
          {c.firstName[0]}{c.lastName[0]}
        </div>
        <div>
          <p className="font-semibold text-slate-800 dark:text-slate-100 leading-tight">
            {c.firstName} {c.lastName}
            {c.aiScore != null && (
              <span className="ml-1.5 text-[10px] font-normal text-primary-600 bg-primary-50 dark:bg-primary-900/40 px-1.5 py-0.5 rounded">
                Score {c.aiScore.toFixed(0)}
              </span>
            )}
          </p>
          <p className="text-xs text-slate-500">
            {c.currentTitle}{c.currentCompany ? ` @ ${c.currentCompany}` : ''}{c.yearsOfExp != null ? ` · ${c.yearsOfExp}y` : ''}
          </p>
        </div>
      </div>
      {c.skills.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {c.skills.slice(0, 6).map((s) => (
            <span key={s} className="px-1.5 py-0.5 bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 text-[10px] rounded">{s}</span>
          ))}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
        <span>{c.email}</span>
        {c.linkedinUrl && (
          <a href={c.linkedinUrl} target="_blank" rel="noreferrer" className="text-blue-600 hover:underline flex items-center gap-0.5">
            <ExternalLink size={10} /> LinkedIn
          </a>
        )}
        {c.resumeUrl && (
          <a href={`${API_BASE}${c.resumeUrl}`} target="_blank" rel="noreferrer" className="text-primary-600 hover:underline font-medium flex items-center gap-0.5">
            <Download size={10} /> CV
          </a>
        )}
      </div>
    </div>
  );
}

// ── Compliance Flag Card ─────────────────────────────────────────────────────

const COMPLIANCE_SEVERITY_STYLES: Record<string, { card: string; badge: string }> = {
  LOW:      { card: 'border-yellow-300 bg-yellow-50 dark:bg-yellow-900/20 text-yellow-900 dark:text-yellow-200',   badge: 'bg-yellow-200 dark:bg-yellow-800 text-yellow-900 dark:text-yellow-200' },
  MEDIUM:   { card: 'border-orange-300 bg-orange-50 dark:bg-orange-900/20 text-orange-900 dark:text-orange-200',  badge: 'bg-orange-200 dark:bg-orange-800 text-orange-900 dark:text-orange-200' },
  HIGH:     { card: 'border-red-300 bg-red-50 dark:bg-red-900/20 text-red-900 dark:text-red-200',                 badge: 'bg-red-200 dark:bg-red-800 text-red-900 dark:text-red-200' },
  CRITICAL: { card: 'border-red-500 bg-red-100 dark:bg-red-900/30 text-red-900 dark:text-red-100',                badge: 'bg-red-300 dark:bg-red-700 text-red-900 dark:text-red-100' },
};

function ComplianceFlagCard({ flag }: { flag: Record<string, unknown> }) {
  const [open, setOpen] = useState(false);
  const severity = String(flag.severity ?? 'MEDIUM');
  const styles = COMPLIANCE_SEVERITY_STYLES[severity] ?? COMPLIANCE_SEVERITY_STYLES.MEDIUM;
  const extraFields = (
    [
      flag.affectedField  && { label: 'Affected field',  value: String(flag.affectedField) },
      flag.regulation     && { label: 'Regulation',      value: String(flag.regulation) },
      flag.recommendation && { label: 'Recommendation',  value: String(flag.recommendation) },
      flag.candidateName  && { label: 'Candidate',       value: String(flag.candidateName) },
      flag.jobTitle       && { label: 'Job',             value: String(flag.jobTitle) },
      flag.applicationId  && { label: 'Application ID',  value: String(flag.applicationId) },
      flag.detectedAt     && { label: 'Detected at',     value: new Date(String(flag.detectedAt)).toLocaleString() },
      flag.resolvedBy     && { label: 'Resolved by',     value: String(flag.resolvedBy) },
    ] as Array<false | { label: string; value: string }>
  ).filter(Boolean) as Array<{ label: string; value: string }>;

  return (
    <div className={cn('rounded-lg border text-xs overflow-hidden', styles.card)}>
      <button
        className="w-full flex items-start justify-between gap-3 p-3 text-left hover:brightness-95 transition-all"
        onClick={() => setOpen((v) => !v)}
      >
        <div className="space-y-0.5 min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-semibold">{String(flag.flagType ?? '').replace(/_/g, ' ')}</span>
            <span className={cn('px-1.5 py-0.5 rounded-full text-[10px] font-bold shrink-0', styles.badge)}>
              {severity}
            </span>
          </div>
          <p className="opacity-80 leading-snug">{String(flag.description ?? '')}</p>
        </div>
        <div className="flex items-center gap-1 shrink-0 mt-0.5">
          {extraFields.length > 0 && (
            <span className="text-[10px] opacity-60">{open ? 'less' : 'details'}</span>
          )}
          <ChevronDown size={12} className={cn('opacity-60 transition-transform', open && 'rotate-180')} />
        </div>
      </button>

      {open && (
        <div className="border-t border-current/20 px-3 pb-3 pt-2 space-y-1.5">
          {extraFields.length > 0 ? (
            extraFields.map(({ label, value }) => (
              <p key={label} className="leading-snug">
                <span className="font-semibold">{label}:</span>{' '}
                <span className="opacity-80">{value}</span>
              </p>
            ))
          ) : (
            <p className="opacity-60 italic">No additional details available.</p>
          )}
        </div>
      )}
    </div>
  );
}

// ── Gate Card ────────────────────────────────────────────────────────────────

function GateCard({ gate, runId, onActioned }: { gate: HumanGate; runId: string; onActioned: () => void }) {
  const [loading, setLoading] = useState(false);
  const [note, setNote] = useState('');
  const [showNote, setShowNote] = useState(false);
  const [showOfferLetter, setShowOfferLetter] = useState(false);
  const [screeningOpen, setScreeningOpen] = useState<Record<string, boolean>>({});
  const [authenticityOpen, setAuthenticityOpen] = useState<Record<string, boolean>>({});

  // Offer letter editing state (OFFER_SIGNOFF gate)
  const savedLetter = (gate.humanModifications as { offerLetter?: { subject?: string; body?: string } } | undefined)?.offerLetter;
  const initialLetter = savedLetter ?? (((gate.prePopulatedData as Record<string, unknown>)?.offerTerms as Record<string, unknown> | undefined)?.offerLetter as { subject?: string; body?: string } | undefined);
  const [letterSubject, setLetterSubject] = useState(initialLetter?.subject ?? '');
  const [letterBody, setLetterBody] = useState(initialLetter?.body ?? '');
  const [letterDirty, setLetterDirty] = useState(false);
  const [letterSaving, setLetterSaving] = useState(false);
  const [letterSaved, setLetterSaved] = useState(false);
  const [letterRegenerating, setLetterRegenerating] = useState(false);
  const data = gate.prePopulatedData as Record<string, unknown>;

  // Pre-select all ADVANCE candidates for HIRING_DECISION gates
  const shortlist = gate.gateType === 'HIRING_DECISION' && Array.isArray(data.rankedShortlist)
    ? (data.rankedShortlist as Array<Record<string, unknown>>)
    : [];
  const [selectedIds, setSelectedIds] = useState<Set<string>>(
    () => new Set(shortlist.filter((c) => c.recommendation === 'ADVANCE').map((c) => String(c.applicationId))),
  );
  const [gateApplications, setGateApplications] = useState<Record<string, GateApplication>>({});

  useEffect(() => {
    if (gate.status !== 'OPEN') return;
    const appIds: string[] = [];
    if (gate.gateType === 'HIRING_DECISION') {
      shortlist.forEach((c) => { if (c.applicationId) appIds.push(String(c.applicationId)); });
    } else if (gate.gateType === 'OFFER_SIGNOFF') {
      const appId = data.applicationId as string | undefined;
      if (appId) appIds.push(appId);
    }
    appIds.forEach((appId) => {
      applicationsApi.get(appId)
        .then((r) => {
          const app = r.data.application;
          setGateApplications((prev) => ({
            ...prev,
            [appId]: {
              candidate: app.candidate,
              aiScore: app.aiScore,
              authenticityScore: app.authenticityScore,
              successScore: app.successScore,
              resumeUrl: app.resumeUrl ?? app.candidate?.resumeUrl,
              assessment: app.assessment ?? null,
            },
          }));
        })
        .catch(() => {});
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gate.id, gate.status]);

  const timeoutAt = new Date(gate.timeoutAt);
  const now = new Date();
  const minsLeft = Math.max(0, Math.round((timeoutAt.getTime() - now.getTime()) / 60000));

  function toggleCandidate(appId: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      next.has(appId) ? next.delete(appId) : next.add(appId);
      return next;
    });
  }

  function toggleAll() {
    if (selectedIds.size === shortlist.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(shortlist.map((c) => String(c.applicationId))));
    }
  }

  async function action(act: 'APPROVE' | 'REJECT') {
    setLoading(true);
    try {
      const modifications = act === 'APPROVE' && gate.gateType === 'HIRING_DECISION'
        ? { selectedApplicationIds: Array.from(selectedIds) }
        : undefined;
      await orchestrationApi.actionGate(runId, gate.id, { action: act, modifications, note: note || undefined });
      onActioned();
    } finally {
      setLoading(false);
    }
  }

  if (gate.status !== 'OPEN') {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 opacity-60">
        <div className="flex items-center gap-2 text-sm">
          <CheckCircle2 size={14} className="text-emerald-500" />
          <span className="font-medium">{gate.gateType.replace(/_/g, ' ')}</span>
          <span className="text-slate-400">— {gate.status} by {gate.actionedBy?.firstName ?? 'system'}</span>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl border-2 border-amber-300 bg-amber-50 dark:bg-amber-900/20 p-4 space-y-3">
      {/* Header row */}
      <div className="flex items-start justify-between gap-2">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Clock size={15} className="text-amber-600 animate-pulse shrink-0" />
            <span className="font-semibold text-sm">{gate.gateType.replace(/_/g, ' ')}</span>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-amber-700 dark:text-amber-400 pl-5">
            <Users size={11} className="shrink-0" />
            <span>Pending with <span className="font-semibold">{GATE_PENDING_WITH[gate.gateType] ?? 'HR Admin'}</span></span>
          </div>
          <div className="flex items-center gap-3 text-[11px] pl-5">
            <span className="text-amber-600 font-medium">Open {elapsedLabel(gate.openedAt)}</span>
            <span className="text-slate-400">·</span>
            <span className="text-slate-500">{minsLeft > 0 ? `${minsLeft < 60 ? `${minsLeft}m` : `${Math.floor(minsLeft/60)}h ${minsLeft%60}m`} left` : 'Timeout imminent'}</span>
          </div>
        </div>
      </div>

      {gate.gateType === 'HIRING_DECISION' && shortlist.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-medium">{selectedIds.size} of {shortlist.length} selected for interview</span>
            <button onClick={toggleAll} className="text-primary-600 hover:underline text-[10px]">
              {selectedIds.size === shortlist.length ? 'Deselect all' : 'Select all'}
            </button>
          </div>

          {shortlist.map((c) => {
            const appId = String(c.applicationId);
            const checked = selectedIds.has(appId);
            const app = gateApplications[appId];
            const cand = app?.candidate;
            const compositeScore = Number(c.compositeScore);
            const skillsMatch = Number(c.skillsMatchPct);
            const rec = String(c.recommendation);
            const rationale = c.rationale ? String(c.rationale) : null;
            const authVerdict = c.authenticityVerdict ? String(c.authenticityVerdict) : null;
            const cvUrl = app?.resumeUrl;
            const assessmentScore = app?.assessment?.score;
            const assessmentPassed = app?.assessment?.passed;

            return (
              <div
                key={appId}
                onClick={() => toggleCandidate(appId)}
                className={cn(
                  'rounded-lg border-2 cursor-pointer transition-all',
                  checked
                    ? 'border-emerald-400 bg-emerald-50/40 dark:bg-emerald-900/10'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/40 hover:border-slate-300 dark:hover:border-slate-600',
                )}
              >
                {/* ── Top selection row ─────────────────────────────── */}
                <div className="flex items-start gap-3 p-3">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleCandidate(appId)}
                    onClick={(e) => e.stopPropagation()}
                    className="mt-0.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 shrink-0"
                  />
                  {/* Avatar */}
                  <div className="w-8 h-8 rounded-full bg-primary-100 text-primary-700 dark:bg-primary-900 dark:text-primary-300 flex items-center justify-center text-xs font-bold shrink-0">
                    {cand ? `${cand.firstName[0]}${cand.lastName[0]}` : (String(c.candidateName).slice(0, 2).toUpperCase())}
                  </div>
                  {/* Name + role */}
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-sm text-slate-800 dark:text-slate-100 leading-tight">
                      {String(c.candidateName)}
                    </p>
                    {cand?.currentTitle && (
                      <p className="text-xs text-slate-500 leading-tight">
                        {cand.currentTitle}{cand.currentCompany ? ` @ ${cand.currentCompany}` : ''}{cand.yearsOfExp != null ? ` · ${cand.yearsOfExp}y` : ''}
                      </p>
                    )}
                  </div>
                  {/* Score chips */}
                  <div className="flex items-center gap-1.5 shrink-0 flex-wrap justify-end">
                    <span className="flex items-center gap-1 px-2 py-0.5 bg-primary-50 dark:bg-primary-900/30 text-primary-700 dark:text-primary-300 rounded text-[11px] font-mono font-semibold" title="AI composite score">
                      <Star size={10} /> {compositeScore.toFixed(0)}
                    </span>
                    <span className="px-2 py-0.5 bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 rounded text-[11px] font-mono" title="Skills match">
                      {skillsMatch.toFixed(0)}% match
                    </span>
                    <span className={cn('px-2 py-0.5 rounded text-[11px] font-semibold',
                      rec === 'ADVANCE' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400'
                      : rec === 'HOLD' ? 'bg-amber-100 text-amber-700'
                      : 'bg-slate-100 text-slate-500')}>
                      {rec}
                    </span>
                  </div>
                </div>

                {/* ── Detail panel ──────────────────────────────────── */}
                <div className="border-t border-slate-100 dark:border-slate-700/60 px-3 pb-3 pt-2.5 space-y-2.5" onClick={(e) => e.stopPropagation()}>

                  {/* Screening scores row */}
                  <div className="flex flex-wrap gap-3 text-xs">
                    {app?.aiScore != null && (
                      <button
                        className="flex items-center gap-1 text-slate-600 dark:text-slate-400 hover:text-primary-600 dark:hover:text-primary-400 underline decoration-dotted underline-offset-2 transition-colors"
                        onClick={(e) => { e.stopPropagation(); setScreeningOpen((p) => ({ ...p, [appId]: !p[appId] })); }}
                        title="Click for screening details"
                      >
                        <FileText size={11} className="text-slate-400" />
                        <span className="font-medium">Screening:</span> {Number(app.aiScore).toFixed(0)}/100
                      </button>
                    )}
                    {assessmentScore != null && (
                      <span className={cn('flex items-center gap-1', assessmentPassed ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-600 dark:text-red-400')}>
                        <CheckCircle2 size={11} />
                        <span className="font-medium">Assessment:</span> {Number(assessmentScore).toFixed(0)}/100
                        {assessmentPassed != null && <span className="ml-0.5">({assessmentPassed ? 'passed' : 'failed'})</span>}
                      </span>
                    )}
                    {app?.authenticityScore != null && (
                      <button
                        className={cn(
                          'flex items-center gap-1 underline decoration-dotted underline-offset-2 transition-colors',
                          Number(app.authenticityScore) >= 70
                            ? 'text-emerald-700 dark:text-emerald-400 hover:text-emerald-600'
                            : 'text-amber-600 hover:text-amber-500',
                        )}
                        onClick={(e) => { e.stopPropagation(); setAuthenticityOpen((p) => ({ ...p, [appId]: !p[appId] })); }}
                        title="Click for authenticity details"
                      >
                        {Number(app.authenticityScore) >= 70 ? <ShieldCheck size={11} /> : <ShieldAlert size={11} />}
                        <span className="font-medium">Authenticity:</span> {Number(app.authenticityScore).toFixed(0)}%
                      </button>
                    )}
                    {authVerdict && !app?.authenticityScore && (
                      <span className="flex items-center gap-1 text-slate-500">
                        <Shield size={11} /> {authVerdict}
                      </span>
                    )}
                  </div>

                  {/* Screening detail panel */}
                  {screeningOpen[appId] && app?.aiScore != null && (
                    <div className="rounded-lg border border-primary-200 dark:border-primary-800 bg-primary-50 dark:bg-primary-900/20 p-2.5 text-xs space-y-2" onClick={(e) => e.stopPropagation()}>
                      <p className="font-semibold text-primary-700 dark:text-primary-300 flex items-center gap-1.5">
                        <FileText size={11} /> AI Screening Analysis
                      </p>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        <div>
                          <p className="text-slate-400 text-[10px] uppercase tracking-wide">AI Score</p>
                          <p className="font-bold text-lg text-primary-700 dark:text-primary-300 leading-tight">{Number(app.aiScore).toFixed(0)}<span className="text-xs font-normal text-slate-400">/100</span></p>
                        </div>
                        {app.successScore != null && (
                          <div>
                            <p className="text-slate-400 text-[10px] uppercase tracking-wide">Success Prediction</p>
                            <p className="font-bold text-lg text-primary-700 dark:text-primary-300 leading-tight">{Number(app.successScore).toFixed(0)}<span className="text-xs font-normal text-slate-400">%</span></p>
                          </div>
                        )}
                        {skillsMatch > 0 && (
                          <div>
                            <p className="text-slate-400 text-[10px] uppercase tracking-wide">Skills Match</p>
                            <p className="font-bold text-lg leading-tight">{skillsMatch.toFixed(0)}<span className="text-xs font-normal text-slate-400">%</span></p>
                          </div>
                        )}
                        {assessmentScore != null && (
                          <div>
                            <p className="text-slate-400 text-[10px] uppercase tracking-wide">Assessment</p>
                            <p className={cn('font-bold text-lg leading-tight', assessmentPassed ? 'text-emerald-700' : 'text-red-600')}>
                              {Number(assessmentScore).toFixed(0)}<span className="text-xs font-normal text-slate-400">/100</span>
                              <span className="block text-[10px] font-normal">{assessmentPassed ? 'Passed' : 'Failed'}</span>
                            </p>
                          </div>
                        )}
                      </div>
                      {rationale && (
                        <div className="pt-1.5 border-t border-primary-200 dark:border-primary-800">
                          <p className="font-medium text-slate-500 dark:text-slate-400 mb-0.5 text-[10px] uppercase tracking-wide">AI Rationale</p>
                          <p className="text-slate-600 dark:text-slate-300 leading-relaxed">{rationale}</p>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Authenticity detail panel */}
                  {authenticityOpen[appId] && app?.authenticityScore != null && (
                    <div className={cn(
                      'rounded-lg border p-2.5 text-xs space-y-2',
                      Number(app.authenticityScore) >= 70
                        ? 'border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-900/20'
                        : 'border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-900/20',
                    )} onClick={(e) => e.stopPropagation()}>
                      <p className={cn('font-semibold flex items-center gap-1.5',
                        Number(app.authenticityScore) >= 70 ? 'text-emerald-700 dark:text-emerald-300' : 'text-amber-700 dark:text-amber-300',
                      )}>
                        {Number(app.authenticityScore) >= 70 ? <ShieldCheck size={11} /> : <ShieldAlert size={11} />}
                        Authenticity Analysis
                      </p>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <p className="text-slate-400 text-[10px] uppercase tracking-wide">Score</p>
                          <p className={cn('font-bold text-lg leading-tight', Number(app.authenticityScore) >= 70 ? 'text-emerald-700' : 'text-amber-600')}>
                            {Number(app.authenticityScore).toFixed(0)}<span className="text-xs font-normal text-slate-400">%</span>
                          </p>
                        </div>
                        {authVerdict && (
                          <div>
                            <p className="text-slate-400 text-[10px] uppercase tracking-wide">Verdict</p>
                            <p className="font-semibold">{authVerdict}</p>
                          </div>
                        )}
                      </div>
                      <p className={cn('leading-snug border-t pt-1.5 text-[11px]',
                        Number(app.authenticityScore) >= 70
                          ? 'border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                          : 'border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300',
                      )}>
                        {Number(app.authenticityScore) >= 70
                          ? 'Candidate materials appear authentic. No significant red flags detected by the AI.'
                          : 'Score below 70% indicates potential authenticity concerns. Review candidate materials carefully before proceeding.'}
                      </p>
                    </div>
                  )}

                  {/* AI Rationale */}
                  {rationale && (
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed bg-slate-50 dark:bg-slate-800 rounded px-2.5 py-1.5 border border-slate-100 dark:border-slate-700">
                      <span className="font-medium text-slate-500 dark:text-slate-400">AI rationale: </span>{rationale}
                    </p>
                  )}

                  {/* Skills */}
                  {cand && cand.skills.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {cand.skills.slice(0, 8).map((s) => (
                        <span key={s} className="px-1.5 py-0.5 bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 text-[10px] rounded">{s}</span>
                      ))}
                      {cand.skills.length > 8 && (
                        <span className="px-1.5 py-0.5 text-slate-400 text-[10px]">+{cand.skills.length - 8} more</span>
                      )}
                    </div>
                  )}

                  {/* Action links */}
                  <div className="flex items-center gap-3 text-xs">
                    {cvUrl ? (
                      <a
                        href={cvUrl.startsWith('http') ? cvUrl : `${API_BASE}${cvUrl}`}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center gap-1 px-2.5 py-1 bg-primary-600 hover:bg-primary-700 text-white rounded font-medium transition-colors"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <Download size={11} /> View CV
                      </a>
                    ) : (
                      <span className="flex items-center gap-1 text-slate-400 text-[10px]">
                        <FileText size={11} /> No CV attached
                      </span>
                    )}
                    {cand?.linkedinUrl && (
                      <a href={cand.linkedinUrl} target="_blank" rel="noreferrer"
                        className="flex items-center gap-1 text-blue-600 hover:underline"
                        onClick={(e) => e.stopPropagation()}>
                        <ExternalLink size={10} /> LinkedIn
                      </a>
                    )}
                    {cand?.portfolioUrl && (
                      <a href={cand.portfolioUrl} target="_blank" rel="noreferrer"
                        className="flex items-center gap-1 text-slate-500 hover:underline"
                        onClick={(e) => e.stopPropagation()}>
                        <ExternalLink size={10} /> Portfolio
                      </a>
                    )}
                    {cand?.email && (
                      <span className="text-slate-400 font-mono">{cand.email}</span>
                    )}
                    {!cand && (
                      <span className="text-slate-400 italic">Loading profile…</span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {gate.gateType === 'COMPLIANCE_FLAG' && (
        <div className="space-y-2">
          {Array.isArray(data.flags) && (data.flags as Array<Record<string, unknown>>).length > 0 ? (
            (data.flags as Array<Record<string, unknown>>).map((f, i) => (
              <ComplianceFlagCard key={i} flag={f} />
            ))
          ) : (
            <ComplianceFlagCard flag={data} />
          )}
        </div>
      )}

      {gate.gateType === 'OFFER_SIGNOFF' && !!data.offerTerms && (() => {
        const terms = data.offerTerms as Record<string, unknown>;
        const letter = terms.offerLetter as Record<string, unknown> | undefined;
        const currency = String(terms.currency ?? 'USD');
        const fmt = (n: unknown) => n != null ? Number(n).toLocaleString() : '—';
        const expectedSalary = data.candidateExpectedSalary != null ? Number(data.candidateExpectedSalary) : null;
        const recommended = terms.recommendedBaseSalary != null ? Number(terms.recommendedBaseSalary) : null;
        const delta = expectedSalary != null && recommended != null ? recommended - expectedSalary : null;
        const offerAppId = data.applicationId as string | undefined;
        const offerCandidate = offerAppId ? gateApplications[offerAppId]?.candidate : undefined;
        return (
          <div className="space-y-3">
            {/* Candidate profile */}
            {offerCandidate && <CandidateProfileMini c={offerCandidate} />}
            {/* Salary comparison */}
            <div className="bg-white dark:bg-slate-800/60 rounded-lg border border-slate-200 dark:border-slate-700 divide-y divide-slate-100 dark:divide-slate-700 text-xs">
              <div className="flex items-center justify-between px-3 py-2">
                <span className="text-slate-500 font-medium">Candidate expected</span>
                <span className="font-semibold tabular-nums">{expectedSalary != null ? `${fmt(expectedSalary)} ${currency}` : '—'}</span>
              </div>
              <div className="flex items-center justify-between px-3 py-2">
                <span className="text-slate-500 font-medium">Recommended base</span>
                <div className="flex items-center gap-2">
                  <span className="font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">{recommended != null ? `${fmt(recommended)} ${currency}` : '—'}</span>
                  {delta != null && (
                    <span className={cn('text-[10px] px-1.5 py-0.5 rounded-full font-medium',
                      delta >= 0 ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700')}>
                      {delta >= 0 ? '+' : ''}{fmt(delta)}
                    </span>
                  )}
                </div>
              </div>
              <div className="flex items-center justify-between px-3 py-2">
                <span className="text-slate-500 font-medium">Bonus</span>
                <span className="tabular-nums">{terms.recommendedBonus != null ? `${fmt(terms.recommendedBonus)} ${currency}` : '—'}</span>
              </div>
              <div className="flex items-center justify-between px-3 py-2">
                <span className="text-slate-500 font-medium">Equity</span>
                <span className="tabular-nums">{terms.recommendedEquity != null ? `${(Number(terms.recommendedEquity) * 100).toFixed(2)}%` : '—'}</span>
              </div>
              <div className="flex items-center justify-between px-3 py-2">
                <span className="text-slate-500 font-medium">Negotiation floor</span>
                <span className="tabular-nums text-slate-400">{terms.negotiationFloor != null ? `${fmt(terms.negotiationFloor)} ${currency}` : '—'}</span>
              </div>
              <div className="flex items-center justify-between px-3 py-2">
                <span className="text-slate-500 font-medium">Offer expires</span>
                <span className="tabular-nums">{terms.expiryDays != null ? `${terms.expiryDays} days` : '—'}</span>
              </div>
            </div>

            {/* AI rationale */}
            {!!terms.rationale && (
              <div className="text-xs bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg px-3 py-2 text-slate-600 dark:text-slate-300 leading-relaxed">
                <p className="font-semibold text-blue-700 dark:text-blue-400 mb-1 text-[10px] uppercase tracking-wide">AI Rationale</p>
                {String(terms.rationale)}
              </div>
            )}

            {/* Offer letter — editable with regenerate */}
            {letter && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <button
                    onClick={() => setShowOfferLetter((v) => !v)}
                    className="flex items-center gap-1.5 text-xs text-blue-600 hover:text-blue-800 font-medium"
                  >
                    <ChevronDown size={12} className={cn('transition-transform', showOfferLetter && 'rotate-180')} />
                    {showOfferLetter ? 'Hide' : 'Edit'} offer letter
                  </button>
                  {showOfferLetter && (
                    <div className="flex items-center gap-2">
                      {letterSaved && <span className="text-[10px] text-emerald-600 font-medium">Saved</span>}
                      <button
                        disabled={letterRegenerating}
                        onClick={async () => {
                          setLetterRegenerating(true);
                          try {
                            const { data: d } = await orchestrationApi.regenerateOfferLetter(runId, gate.id);
                            setLetterSubject(d.subject ?? '');
                            setLetterBody(d.body ?? '');
                            setLetterDirty(true);
                            setLetterSaved(false);
                          } catch { /* ignore */ }
                          finally { setLetterRegenerating(false); }
                        }}
                        className="flex items-center gap-1 text-[10px] px-2 py-1 rounded bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 disabled:opacity-50"
                      >
                        {letterRegenerating ? <Loader2 size={10} className="animate-spin" /> : <RefreshCw size={10} />}
                        Regenerate
                      </button>
                      <button
                        disabled={!letterDirty || letterSaving}
                        onClick={async () => {
                          setLetterSaving(true);
                          try {
                            await orchestrationApi.updateOfferLetter(runId, gate.id, { subject: letterSubject, body: letterBody });
                            setLetterDirty(false);
                            setLetterSaved(true);
                            setTimeout(() => setLetterSaved(false), 3000);
                          } catch { /* ignore */ }
                          finally { setLetterSaving(false); }
                        }}
                        className="flex items-center gap-1 text-[10px] px-2 py-1 rounded bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 disabled:opacity-40"
                      >
                        {letterSaving ? <Loader2 size={10} className="animate-spin" /> : null}
                        Save
                      </button>
                    </div>
                  )}
                </div>
                {showOfferLetter && (
                  <div className="space-y-2">
                    <input
                      className="w-full text-xs border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 font-medium focus:outline-none focus:ring-1 focus:ring-blue-400"
                      placeholder="Subject line…"
                      value={letterSubject}
                      onChange={(e) => { setLetterSubject(e.target.value); setLetterDirty(true); setLetterSaved(false); }}
                    />
                    <textarea
                      rows={12}
                      className="w-full text-xs border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 leading-relaxed font-sans focus:outline-none focus:ring-1 focus:ring-blue-400 resize-y"
                      placeholder="Letter body…"
                      value={letterBody}
                      onChange={(e) => { setLetterBody(e.target.value); setLetterDirty(true); setLetterSaved(false); }}
                    />
                    {letterDirty && !letterSaved && (
                      <p className="text-[10px] text-amber-600">Unsaved changes — click Save before approving.</p>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })()}

      {showNote && (
        <textarea
          className="w-full text-xs border rounded p-2 resize-none h-16 dark:bg-slate-800"
          placeholder="Add a note (required for dismissing compliance flags)…"
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      )}

      <div className="flex items-center gap-2 justify-between">
        <button onClick={() => setShowNote((v) => !v)} className="text-xs text-slate-500 hover:text-slate-700 flex items-center gap-1">
          <ChevronDown size={12} /> Note
        </button>
        <div className="flex gap-2">
          <button
            disabled={loading}
            onClick={() => action('REJECT')}
            className="px-3 py-1.5 text-xs rounded-lg border border-red-300 text-red-600 hover:bg-red-50 disabled:opacity-50"
          >
            Reject
          </button>
          <button
            disabled={loading || (gate.gateType === 'HIRING_DECISION' && selectedIds.size === 0)}
            onClick={() => action('APPROVE')}
            className="px-3 py-1.5 text-xs rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50 flex items-center gap-1"
          >
            {loading && <RefreshCw size={10} className="animate-spin" />} Approve
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Reserve Pool Panel ────────────────────────────────────────────────────────

interface ReserveEntry {
  applicationId: string;
  candidateName: string;
  compositeScore: number;
  recommendation: string;
  rationale?: string;
  skillsMatchPct?: number;
  authenticityVerdict?: string;
}

function ReservePoolPanel({ run, runId, onRefresh }: { run: Run; runId: string; onRefresh: () => void }) {
  const hiringGate = run.humanGates.find((g) => g.gateType === 'HIRING_DECISION');
  if (!hiringGate) return null;

  const shortlistData = hiringGate.prePopulatedData as Record<string, unknown>;
  const rawShortlist = Array.isArray(shortlistData.rankedShortlist)
    ? (shortlistData.rankedShortlist as Array<Record<string, unknown>>)
    : [];

  const modifications = hiringGate.humanModifications as Record<string, unknown> | undefined;
  const selectedIds = new Set<string>(
    Array.isArray(modifications?.selectedApplicationIds)
      ? (modifications.selectedApplicationIds as string[])
      : [],
  );

  const reserveEntries: ReserveEntry[] = rawShortlist
    .filter((c) => !selectedIds.has(String(c.applicationId)))
    .map((c) => ({
      applicationId: String(c.applicationId),
      candidateName:   String(c.candidateName ?? ''),
      compositeScore:  Number(c.compositeScore ?? 0),
      recommendation:  String(c.recommendation ?? 'HOLD'),
      rationale:       c.rationale ? String(c.rationale) : undefined,
      skillsMatchPct:  c.skillsMatchPct != null ? Number(c.skillsMatchPct) : undefined,
      authenticityVerdict: c.authenticityVerdict ? String(c.authenticityVerdict) : undefined,
    }))
    .sort((a, b) => b.compositeScore - a.compositeScore);

  const hasOfferDeclined =
    run.humanGates.some((g) => g.gateType === 'OFFER_SIGNOFF' && g.status === 'REJECTED') ||
    run.pausedReason === 'OFFER_DECLINED';

  const [open, setOpen] = useState(() => hasOfferDeclined);
  const [statuses, setStatuses] = useState<Record<string, { status: string; stage: string }>>({});
  const [advanceConfirm, setAdvanceConfirm] = useState<Record<string, boolean>>({});
  const [comment, setComment]   = useState<Record<string, string>>({});
  const [advancing, setAdvancing] = useState<Record<string, boolean>>({});
  const [advanceError, setAdvanceError] = useState<Record<string, string>>({});
  const [sourcingOpen, setSourcingOpen] = useState(false);
  const [sourcingReason, setSourcingReason] = useState('');
  const [sourcingLoading, setSourcingLoading] = useState(false);
  const [sourcingError, setSourcingError] = useState('');

  // Auto-open if offer declined
  useEffect(() => { if (hasOfferDeclined) setOpen(true); }, [hasOfferDeclined]);

  // Fetch current application status for each reserve candidate when panel opens
  useEffect(() => {
    if (!open) return;
    reserveEntries.forEach(({ applicationId }) => {
      if (statuses[applicationId]) return;
      applicationsApi.get(applicationId)
        .then((r) => {
          const app = r.data.application as { status: string; stage: string };
          setStatuses((prev) => ({ ...prev, [applicationId]: { status: app.status, stage: app.stage } }));
        })
        .catch(() => {});
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, reserveEntries.length]);

  if (reserveEntries.length === 0) return null;
  if (['COMPLETED', 'FAILED'].includes(run.status)) return null;

  const availableCount = reserveEntries.filter((e) => {
    const s = statuses[e.applicationId]?.status;
    return !s || s === 'SCREENING' || s === 'APPLIED';
  }).length;

  async function handleAdvance(appId: string, action: 'interview' | 'reject') {
    if (!advanceConfirm[appId]) {
      setAdvanceConfirm((p) => ({ ...p, [appId]: true }));
      return;
    }
    if (!comment[appId]?.trim()) {
      setAdvanceError((p) => ({ ...p, [appId]: 'A comment is required for audit' }));
      return;
    }
    setAdvancing((p) => ({ ...p, [appId]: true }));
    setAdvanceError((p) => ({ ...p, [appId]: '' }));
    try {
      await orchestrationApi.advanceApplicationStage(runId, appId, {
        targetStage:  action === 'interview' ? 'FIRST_ROUND' : 'SCREENING',
        targetStatus: action === 'interview' ? 'INTERVIEWING' : 'REJECTED',
        comment: comment[appId],
      });
      setStatuses((p) => ({
        ...p,
        [appId]: {
          status: action === 'interview' ? 'INTERVIEWING' : 'REJECTED',
          stage:  action === 'interview' ? 'FIRST_ROUND'  : 'SCREENING',
        },
      }));
      setAdvanceConfirm((p) => ({ ...p, [appId]: false }));
      setComment((p) => ({ ...p, [appId]: '' }));
      onRefresh();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? 'Action failed';
      setAdvanceError((p) => ({ ...p, [appId]: msg }));
    } finally {
      setAdvancing((p) => ({ ...p, [appId]: false }));
    }
  }

  async function handleSourceMore() {
    if (!sourcingReason.trim()) { setSourcingError('Please provide a reason'); return; }
    setSourcingLoading(true);
    setSourcingError('');
    try {
      await orchestrationApi.sourceMore(runId, { reason: sourcingReason });
      setSourcingOpen(false);
      setSourcingReason('');
      onRefresh();
    } catch (err: unknown) {
      setSourcingError(
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? 'Failed to trigger sourcing',
      );
    } finally {
      setSourcingLoading(false);
    }
  }

  const STATUS_BADGE: Record<string, string> = {
    SCREENING:   'bg-blue-100 text-blue-700',
    APPLIED:     'bg-slate-100 text-slate-600',
    INTERVIEWING:'bg-cyan-100 text-cyan-700',
    OFFERED:     'bg-orange-100 text-orange-700',
    REJECTED:    'bg-red-100 text-red-500',
    HIRED:       'bg-emerald-100 text-emerald-700',
  };

  return (
    <div className={cn('rounded-xl border-2 overflow-hidden', hasOfferDeclined ? 'border-amber-400' : 'border-slate-200 dark:border-slate-700')}>
      {/* Header toggle */}
      <button
        className={cn('w-full px-4 py-3 flex items-center justify-between gap-3 text-left', hasOfferDeclined ? 'bg-amber-50 dark:bg-amber-900/20' : 'bg-white dark:bg-slate-900')}
        onClick={() => setOpen((v) => !v)}
      >
        <div className="flex items-center gap-2 flex-wrap">
          <Users size={14} className={hasOfferDeclined ? 'text-amber-600' : 'text-slate-500'} />
          <span className="font-semibold text-sm">Shortlisted Pipeline</span>
          <span className="text-xs text-slate-400 font-normal">
            {availableCount} available · {reserveEntries.length} total
          </span>
          {hasOfferDeclined && (
            <span className="text-xs px-2 py-0.5 rounded-full bg-amber-200 text-amber-800 font-semibold animate-pulse">
              Offer declined — action required
            </span>
          )}
        </div>
        <ChevronDown size={14} className={cn('text-slate-400 transition-transform shrink-0', open && 'rotate-180')} />
      </button>

      {open && (
        <div className="border-t border-slate-100 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 space-y-3">
          {/* Offer declined banner */}
          {hasOfferDeclined && (
            <div className="flex items-start gap-2 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg px-3 py-2.5 text-sm text-amber-800 dark:text-amber-300">
              <AlertTriangle size={14} className="mt-0.5 shrink-0" />
              <span>
                The offer was declined. Pick the next best candidate from the reserve pool below,
                or request additional sourcing.
              </span>
            </div>
          )}

          {/* Reserve candidate cards */}
          <div className="space-y-2">
            {reserveEntries.map((entry) => {
              const statusInfo = statuses[entry.applicationId];
              const appStatus  = statusInfo?.status ?? 'SCREENING';
              const isAvailable = appStatus === 'SCREENING' || appStatus === 'APPLIED';
              const confirming  = !!advanceConfirm[entry.applicationId];

              return (
                <div
                  key={entry.applicationId}
                  className={cn(
                    'rounded-lg border text-xs space-y-2 p-3',
                    isAvailable
                      ? 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40'
                      : 'border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/20 opacity-70',
                  )}
                >
                  {/* Candidate header */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-sm text-slate-800 dark:text-slate-200">{entry.candidateName}</span>
                        <span className={cn('px-1.5 py-0.5 rounded-full text-[10px] font-semibold', STATUS_BADGE[appStatus] ?? 'bg-slate-100 text-slate-500')}>
                          {statusInfo ? appStatus : '…'}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 mt-0.5 text-slate-400">
                        <span className="flex items-center gap-0.5"><Star size={9} /> {entry.compositeScore.toFixed(0)}</span>
                        {entry.skillsMatchPct != null && <span>{entry.skillsMatchPct.toFixed(0)}% match</span>}
                        <span className={cn('px-1 rounded text-[10px]',
                          entry.recommendation === 'ADVANCE' ? 'bg-emerald-100 text-emerald-700'
                          : entry.recommendation === 'HOLD'  ? 'bg-amber-100 text-amber-700'
                          : 'bg-slate-100 text-slate-500')}>
                          {entry.recommendation}
                        </span>
                        {entry.authenticityVerdict && (
                          <span className="text-slate-400">{entry.authenticityVerdict}</span>
                        )}
                      </div>
                    </div>

                    {isAvailable && !confirming && (
                      <div className="flex gap-1.5 shrink-0">
                        <button
                          onClick={() => setAdvanceConfirm((p) => ({ ...p, [entry.applicationId]: true }))}
                          className="px-2.5 py-1 text-[11px] rounded bg-primary-600 text-white hover:bg-primary-700"
                        >
                          Advance to Interview
                        </button>
                        <button
                          onClick={() => handleAdvance(entry.applicationId, 'reject')}
                          disabled={!!advancing[entry.applicationId]}
                          className="px-2.5 py-1 text-[11px] rounded border border-red-300 text-red-600 hover:bg-red-50 disabled:opacity-50"
                        >
                          Reject
                        </button>
                      </div>
                    )}
                  </div>

                  {/* AI rationale */}
                  {entry.rationale && (
                    <p className="text-slate-500 dark:text-slate-400 leading-relaxed border-t border-slate-100 dark:border-slate-700 pt-1.5">
                      {entry.rationale}
                    </p>
                  )}

                  {/* Confirm + comment form */}
                  {confirming && isAvailable && (
                    <div className="space-y-2 border-t border-slate-200 dark:border-slate-700 pt-2">
                      <div className="flex items-start gap-1.5 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded px-2.5 py-2 text-[11px] text-blue-700 dark:text-blue-300">
                        <AlertTriangle size={11} className="mt-0.5 shrink-0" />
                        <span>This will advance <strong>{entry.candidateName}</strong> to the First Round Interview and trigger the interview process.</span>
                      </div>
                      <textarea
                        className="w-full border border-slate-300 dark:border-slate-600 rounded px-2 py-1.5 text-xs resize-none h-14 dark:bg-slate-800"
                        placeholder="Reason for advancing this candidate (required for audit)…"
                        value={comment[entry.applicationId] ?? ''}
                        onChange={(e) => {
                          setComment((p) => ({ ...p, [entry.applicationId]: e.target.value }));
                          setAdvanceError((p) => ({ ...p, [entry.applicationId]: '' }));
                        }}
                      />
                      {advanceError[entry.applicationId] && (
                        <p className="text-red-500">{advanceError[entry.applicationId]}</p>
                      )}
                      <div className="flex gap-2 items-center">
                        <button
                          onClick={() => handleAdvance(entry.applicationId, 'interview')}
                          disabled={!!advancing[entry.applicationId]}
                          className="px-2.5 py-1 text-[11px] rounded bg-primary-600 text-white hover:bg-primary-700 disabled:opacity-50 flex items-center gap-1"
                        >
                          {advancing[entry.applicationId] && <RefreshCw size={9} className="animate-spin" />}
                          Confirm — Advance to Interview
                        </button>
                        <button
                          onClick={() => setAdvanceConfirm((p) => ({ ...p, [entry.applicationId]: false }))}
                          className="text-slate-500 hover:text-slate-700 text-[11px]"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Source more profiles */}
          <div className="border-t border-slate-100 dark:border-slate-700 pt-3">
            {!sourcingOpen ? (
              <button
                onClick={() => setSourcingOpen(true)}
                className="flex items-center gap-1.5 text-xs text-primary-600 hover:text-primary-700 font-medium"
              >
                <RefreshCw size={11} /> Request more profiles from sourcing agent
              </button>
            ) : (
              <div className="rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-900/20 p-3 space-y-2">
                <p className="text-xs font-semibold text-blue-700 dark:text-blue-300">Request additional sourcing</p>
                <p className="text-[11px] text-blue-600 dark:text-blue-400">
                  Re-triggers the sourcing agent to find more candidates for this role.
                </p>
                <textarea
                  className="w-full border border-blue-300 dark:border-blue-700 rounded px-2 py-1.5 text-xs resize-none h-12 dark:bg-slate-800"
                  placeholder="Reason for requesting more profiles…"
                  value={sourcingReason}
                  onChange={(e) => { setSourcingReason(e.target.value); setSourcingError(''); }}
                />
                {sourcingError && <p className="text-xs text-red-500">{sourcingError}</p>}
                <div className="flex gap-2">
                  <button
                    onClick={handleSourceMore}
                    disabled={sourcingLoading}
                    className="px-3 py-1 text-xs rounded bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 flex items-center gap-1"
                  >
                    {sourcingLoading && <RefreshCw size={9} className="animate-spin" />}
                    Trigger Sourcing
                  </button>
                  <button
                    onClick={() => { setSourcingOpen(false); setSourcingReason(''); }}
                    className="text-xs text-slate-500 hover:text-slate-700"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ── Main Page ────────────────────────────────────────────────────────────────

export default function RunDetailPage() {
  const params = useParams();
  const runId = params.runId as string;
  const [run, setRun] = useState<Run | null>(null);
  const [loading, setLoading] = useState(true);
  const [activity, setActivity] = useState<ActivityItem[]>([]);
  const [activityOpen, setActivityOpen] = useState(true);
  const [expandedAgents, setExpandedAgents] = useState<Record<string, boolean>>({});
  const [alerts, setAlerts] = useState<string[]>([]);
  const feedRef = useRef<HTMLDivElement>(null);

  const fetchRun = useCallback(async () => {
    try {
      const [runRes, actRes] = await Promise.all([
        orchestrationApi.getRun(runId),
        orchestrationApi.getActivity(runId),
      ]);
      setRun(runRes.data.run);

      const items: ActivityItem[] = actRes.data.activity.map((a: { kind: string; ts: string; data: Record<string, unknown> }) => ({
        kind: a.kind as 'event' | 'step',
        ts: a.ts,
        label: a.kind === 'event' ? String(a.data.eventType) : `${String(a.data.type)} — ${String(a.data.status)}`,
        status: a.kind === 'step' ? String(a.data.status) : undefined,
        agentType: a.data.agentType ? String(a.data.agentType) : undefined,
      }));
      setActivity(items);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [runId]);

  useEffect(() => { fetchRun(); }, [fetchRun]);

  useEffect(() => {
    if (feedRef.current) feedRef.current.scrollTop = 0;
  }, [activity.length]);

  useSocket({
    runId,
    onEvent: (eventName, data) => {
      const item: ActivityItem = {
        kind: 'socket',
        ts: String(data.timestamp ?? new Date().toISOString()),
        label: eventName,
        detail: data.agentType ? `${String(data.agentType)}: ${String(data.stepId ?? '')}` : undefined,
        status: String(data.status ?? ''),
        agentType: data.agentType ? String(data.agentType) : undefined,
      };
      setActivity((prev) => [item, ...prev]);

      if (eventName === 'orchestration:phase:changed') {
        setRun((r) => r ? { ...r, status: String(data.newStatus), currentPhase: String(data.newStatus) } : r);
      }
      if (eventName === 'agent:alert') {
        const d = data as Record<string, unknown>;
        if (d.type === 'NO_INTERVIEWER_AVAILABLE' || d.type === 'OFFER_DECLINED_PICK_NEXT') {
          setAlerts((prev) => [...prev, String(d.message)]);
        }
      }
      if (eventName === 'agent:gate:opened' || eventName === 'agent:gate:actioned' || eventName === 'agent:step:completed') {
        fetchRun();
      }
    },
  });

  async function handlePause() {
    await orchestrationApi.pauseRun(runId);
    fetchRun();
  }

  async function handleResume() {
    await orchestrationApi.resumeRun(runId);
    fetchRun();
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64 text-slate-400">
        <RefreshCw size={20} className="animate-spin mr-2" /> Loading…
      </div>
    );
  }

  if (!run) {
    return (
      <div className="p-6">
        <Link href="/hr-admin/orchestration" className="flex items-center gap-1 text-sm text-blue-600 mb-4"><ArrowLeft size={14} /> Back</Link>
        <p className="text-slate-500">Run not found.</p>
      </div>
    );
  }

  const tasksByAgent = AGENTS.reduce<Record<string, AgentTask[]>>((acc, a) => {
    acc[a] = run.agentTasks.filter((t) => t.agentType === a);
    return acc;
  }, {});

  const openGates = run.humanGates.filter((g) => g.status === 'OPEN');

  return (
    <div className="p-6 space-y-4">
      {/* Alert banners */}
      {alerts.map((msg, i) => (
        <div key={i} className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800">
          <div className="flex items-center gap-2">
            <AlertTriangle size={14} className="text-amber-600 shrink-0" />
            <span className="text-sm text-amber-800 dark:text-amber-300">{msg}</span>
          </div>
          <button
            onClick={() => setAlerts((prev) => prev.filter((_, j) => j !== i))}
            className="text-amber-600 hover:text-amber-800 text-xs font-medium shrink-0"
          >
            Dismiss
          </button>
        </div>
      ))}

      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link href="/hr-admin/orchestration" className="text-slate-400 hover:text-slate-600">
            <ArrowLeft size={18} />
          </Link>
          <Bot size={20} className="text-blue-600" />
          <div>
            <h1 className="text-base font-semibold line-clamp-1">{run.intent}</h1>
            <p className="text-xs text-slate-400">
              {run.status} · Started {new Date(run.createdAt).toLocaleDateString()}
              {run.completedAt && ` · Completed ${new Date(run.completedAt).toLocaleDateString()}`}
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          {run.status === 'PAUSED' ? (
            <button onClick={handleResume} className="flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg bg-blue-600 text-white hover:bg-blue-700">
              <Play size={12} /> Resume
            </button>
          ) : !['COMPLETED', 'FAILED'].includes(run.status) ? (
            <button onClick={handlePause} className="flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg border hover:bg-slate-50">
              <Pause size={12} /> Pause
            </button>
          ) : null}
        </div>
      </div>

      <div className={cn('grid gap-4', activityOpen ? 'grid-cols-3' : 'grid-cols-[2rem_1fr]')}>
        {/* Left: Activity Feed */}
        {activityOpen ? (
          <div className="col-span-1 space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <h2 className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Live Activity</h2>
                {activity.length > 0 && (
                  <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-700 text-slate-500">
                    {activity.length}
                  </span>
                )}
              </div>
              <button
                onClick={() => setActivityOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-0.5 rounded"
                title="Hide activity"
              >
                <ChevronDown size={13} className="rotate-90" />
              </button>
            </div>
            <div ref={feedRef} className="space-y-1 overflow-y-auto max-h-[calc(100vh-220px)] pr-1">
              {activity.length === 0 && (
                <p className="text-xs text-slate-400 py-6 text-center">Waiting for events…</p>
              )}
              {activity.map((item, i) => {
                const { title, subtitle } = friendlyActivity(item);
                const isLive   = item.kind === 'socket';
                const isMilestone = item.kind === 'event';
                const statusIcon = item.status === 'COMPLETED' ? (
                  <CheckCircle2 size={12} className="text-emerald-500 shrink-0 mt-0.5" />
                ) : item.status === 'RUNNING' ? (
                  <Clock size={12} className="text-blue-500 animate-pulse shrink-0 mt-0.5" />
                ) : item.status === 'FAILED' ? (
                  <XCircle size={12} className="text-red-500 shrink-0 mt-0.5" />
                ) : isMilestone ? (
                  <Zap size={12} className="text-amber-500 shrink-0 mt-0.5" />
                ) : isLive ? (
                  <Circle size={12} className="text-blue-400 fill-blue-400 animate-pulse shrink-0 mt-0.5" />
                ) : (
                  <Circle size={12} className="text-slate-300 shrink-0 mt-0.5" />
                );
                const timeAgo = elapsedLabel(item.ts);
                return (
                  <div
                    key={i}
                    className={cn(
                      'flex items-start gap-2 text-xs py-1.5 px-2 rounded-lg border-l-2',
                      isMilestone
                        ? 'border-l-amber-400 bg-amber-50/50 dark:bg-amber-900/10'
                        : isLive
                        ? 'border-l-blue-400 bg-blue-50/40 dark:bg-blue-900/10'
                        : item.status === 'COMPLETED'
                        ? 'border-l-emerald-300 bg-transparent'
                        : item.status === 'FAILED'
                        ? 'border-l-red-400 bg-red-50/40 dark:bg-red-900/10'
                        : 'border-l-slate-200 bg-transparent',
                      i > 0 ? '' : '',
                    )}
                  >
                    {statusIcon}
                    <div className="min-w-0 flex-1">
                      <p className="text-slate-700 dark:text-slate-300 leading-snug">{title}</p>
                      {subtitle && (
                        <p className="text-[10px] text-slate-400 mt-0.5">{subtitle} agent</p>
                      )}
                    </div>
                    <span className="text-[10px] text-slate-300 dark:text-slate-600 shrink-0 mt-0.5">{timeAgo}</span>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="col-span-1 flex justify-center pt-1">
            <button
              onClick={() => setActivityOpen(true)}
              className="flex flex-col items-center gap-1.5 text-slate-400 hover:text-slate-600 group"
              title="Show activity"
            >
              <ChevronDown size={13} className="-rotate-90" />
              <span className="text-[10px] font-semibold uppercase tracking-wide [writing-mode:vertical-rl] rotate-180 select-none">
                Live Activity
              </span>
              {activity.length > 0 && (
                <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-700 text-slate-500">
                  {activity.length}
                </span>
              )}
            </button>
          </div>
        )}

        {/* Right: Swim lanes + Gates */}
        <div className={cn('space-y-4', activityOpen ? 'col-span-2' : 'col-span-1')}>
          {/* Open Gates */}
          {openGates.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Shield size={14} className="text-amber-500 animate-pulse" />
                <h2 className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Open Gates</h2>
              </div>
              {openGates.map((gate) => (
                <GateCard key={gate.id} gate={gate} runId={runId} onActioned={fetchRun} />
              ))}
            </div>
          )}

          {/* HR Override Panel — shown when INTERVIEW_PHASE has running tasks */}
          {run.status === 'INTERVIEW_PHASE' && (
            <HROverridePanel run={run} runId={runId} onRefresh={fetchRun} />
          )}

          {/* Reserve Pool Panel — always visible when shortlist exists and run is active */}
          <ReservePoolPanel run={run} runId={runId} onRefresh={fetchRun} />

          {/* Agent Progress — expandable swim lanes */}
          <h2 className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Agent Progress</h2>
          <div className="space-y-1.5">
            {AGENTS.map((agent) => {
              const tasks = tasksByAgent[agent];
              const hasActivity = tasks.length > 0;
              const latestTask = tasks[tasks.length - 1];
              const activeStep = latestTask?.steps.find((s) => s.status === 'RUNNING');
              const completedSteps = tasks.reduce((n, t) => n + t.steps.filter((s) => s.status === 'COMPLETED').length, 0);
              const totalSteps    = tasks.reduce((n, t) => n + t.steps.length, 0);
              const isExpanded = expandedAgents[agent] ?? false;

              return (
                <div
                  key={agent}
                  className={cn(
                    'rounded-lg border',
                    hasActivity ? 'border-slate-200 dark:border-slate-800' : 'border-dashed border-slate-200 opacity-40',
                  )}
                >
                  {/* Header row — clickable */}
                  <button
                    className="w-full px-3 py-2 flex items-center gap-3 text-left"
                    onClick={() => hasActivity && setExpandedAgents((prev) => ({ ...prev, [agent]: !prev[agent] }))}
                    disabled={!hasActivity}
                  >
                    <span className={cn('text-xs font-medium px-2 py-0.5 rounded w-28 text-center shrink-0', AGENT_COLORS[agent] ?? 'bg-slate-100 text-slate-600')}>
                      {agent}
                    </span>
                    {hasActivity && latestTask ? (
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <div className={cn('w-1.5 h-1.5 rounded-full shrink-0', STATUS_DOT[latestTask.status] ?? 'bg-slate-300')} />
                          <span className="text-xs text-slate-600 dark:text-slate-400 truncate">
                            {activeStep ? activeStep.type.replace(/_/g, ' ') : latestTask.status}
                          </span>
                          <span className="text-[10px] text-slate-400 ml-auto shrink-0">{completedSteps}/{totalSteps} steps</span>
                        </div>
                        {totalSteps > 0 && (
                          <div className="mt-1 h-1 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                            <div
                              className={cn('h-full rounded-full transition-all', latestTask.status === 'FAILED' ? 'bg-red-400' : 'bg-blue-500')}
                              style={{ width: `${(completedSteps / totalSteps) * 100}%` }}
                            />
                          </div>
                        )}
                      </div>
                    ) : (
                      <span className="text-xs text-slate-300 flex-1">not yet triggered</span>
                    )}
                    {latestTask?.status === 'RUNNING' && (
                      <Zap size={12} className="text-blue-500 animate-pulse shrink-0" />
                    )}
                    {hasActivity && (
                      <ChevronDown size={12} className={cn('text-slate-400 shrink-0 transition-transform ml-1', isExpanded && 'rotate-180')} />
                    )}
                  </button>

                  {/* Expanded step detail */}
                  {isExpanded && hasActivity && (
                    <div className="border-t border-slate-100 dark:border-slate-700 px-3 pb-3 pt-2 space-y-3">
                      {tasks.map((task, ti) => (
                        <div key={task.id} className={cn(tasks.length > 1 && 'pl-2 border-l-2 border-slate-200 dark:border-slate-700')}>
                          {tasks.length > 1 && (
                            <p className="text-[10px] text-slate-400 font-mono mb-1 truncate">
                              #{ti + 1} {task.intent}
                            </p>
                          )}
                          <div className="space-y-0.5">
                            {task.steps.map((step) => (
                              <StepRow key={step.id} step={step} />
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Metadata */}
          <div className="bg-slate-50 dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 p-3 text-xs space-y-1 text-slate-500">
            <p><span className="font-medium text-slate-700 dark:text-slate-300">Run ID:</span> {run.id}</p>
            <p><span className="font-medium text-slate-700 dark:text-slate-300">Created by:</span> {run.createdBy.firstName} {run.createdBy.lastName}</p>
            <p><span className="font-medium text-slate-700 dark:text-slate-300">Events:</span> {run.events.length}</p>
            <p><span className="font-medium text-slate-700 dark:text-slate-300">Tasks:</span> {run.agentTasks.length}</p>
            {run.pausedReason && (
              <p className="text-amber-600"><span className="font-medium">Paused:</span> {run.pausedReason}</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
