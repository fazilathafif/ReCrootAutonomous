'use client';

import { useState, useEffect } from 'react';
import {
  Users, Search, Loader2, CheckCircle2, XCircle, AlertCircle,
  ShieldCheck, RefreshCw, ChevronDown, X, Zap, FileText, ArrowUpRight
} from 'lucide-react';
import { cn, formatDate } from '@/lib/utils';
import { applicationsApi } from '@/lib/api';

const STAGE_LABEL: Record<string, string> = {
  APPLIED: 'Applied', PHONE_SCREEN: 'Phone Screen', TECHNICAL_SCREEN: 'Technical Screen',
  FIRST_ROUND: 'First Round', SECOND_ROUND: 'Second Round', FINAL_ROUND: 'Final Round',
  OFFER: 'Offer', HIRED: 'Hired',
};

const STAGE_ORDER = ['APPLIED', 'PHONE_SCREEN', 'TECHNICAL_SCREEN', 'FIRST_ROUND', 'SECOND_ROUND', 'FINAL_ROUND', 'OFFER', 'HIRED'];

const STATUS_STYLES: Record<string, string> = {
  APPLIED: 'bg-blue-50 text-blue-700',
  SCREENING: 'bg-amber-50 text-amber-700',
  SHORTLISTED: 'bg-primary-50 text-primary-700',
  INTERVIEWING: 'bg-primary-50 text-primary-700',
  OFFERED: 'bg-emerald-50 text-emerald-700',
  HIRED: 'bg-emerald-100 text-emerald-800',
  REJECTED: 'bg-red-50 text-red-600',
  WITHDRAWN: 'bg-slate-100 text-slate-500',
};

interface Application {
  id: string;
  status: string;
  stage: string;
  aiScore: number | null;
  hrNote: string | null;
  hrOverruledAt: string | null;
  createdAt: string;
  candidate: { firstName: string; lastName: string; email: string };
  job: { title: string };
  assessment: {
    id: string;
    status: string;
    score: number | null;
    passed: boolean | null;
  } | null;
}

// ── Overrule Modal ─────────────────────────────────────────────────────────────
function OverruleModal({
  app,
  onClose,
  onDone,
}: {
  app: Application;
  onClose: () => void;
  onDone: (updated: Application) => void;
}) {
  const currentIdx = STAGE_ORDER.indexOf(app.stage);
  const nextStages = STAGE_ORDER.slice(currentIdx + 1);
  const [targetStage, setTargetStage] = useState(nextStages[0] ?? app.stage);
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const { data } = await applicationsApi.overrule(app.id, {
        stage: targetStage,
        status: 'SHORTLISTED',
        note: note.trim() || undefined,
      });
      onDone(data.application);
    } catch (err: any) {
      setError(err?.response?.data?.error ?? 'Failed to overrule. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="card p-0 max-w-md w-full animate-slide-up overflow-hidden">
        <div className="px-6 py-5 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 bg-primary-100 dark:bg-primary-900/40 rounded-lg flex items-center justify-center">
              <ShieldCheck size={15} className="text-primary-600" />
            </div>
            <div>
              <h2 className="font-semibold text-slate-900 dark:text-white text-sm">Overrule & Advance Stage</h2>
              <p className="text-xs text-slate-400">{app.candidate.firstName} {app.candidate.lastName} · {app.job.title}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors">
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="p-3 bg-primary-50 dark:bg-primary-900/20 border border-primary-200 dark:border-primary-800 rounded-xl text-xs text-primary-700 dark:text-primary-300">
            Current stage: <strong>{STAGE_LABEL[app.stage]}</strong>
            {app.assessment?.score !== null && (
              <> · Quiz score: <strong>{app.assessment?.score}%</strong> ({app.assessment?.passed ? 'Passed' : 'Failed'})</>
            )}
            {app.aiScore !== null && (
              <> · AI score: <strong>{app.aiScore}%</strong></>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Advance to Stage <span className="text-red-400">*</span>
            </label>
            <select className="input" value={targetStage} onChange={(e) => setTargetStage(e.target.value)}>
              {nextStages.map((s) => <option key={s} value={s}>{STAGE_LABEL[s]}</option>)}
              {nextStages.length === 0 && <option value={app.stage}>{STAGE_LABEL[app.stage]} (already at top)</option>}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Reason / Note <span className="text-slate-400 font-normal">(optional)</span>
            </label>
            <textarea
              rows={3}
              className="input resize-none"
              placeholder="e.g. Strong portfolio work, overruling initial quiz result based on background check…"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>

          {error && (
            <div className="flex items-center gap-2 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl text-xs text-red-700 dark:text-red-300">
              <AlertCircle size={13} className="flex-shrink-0" /> {error}
            </div>
          )}

          <div className="flex gap-3 pt-1">
            <button type="button" onClick={onClose} className="flex-1 btn-secondary justify-center">Cancel</button>
            <button type="submit" disabled={submitting || nextStages.length === 0} className="flex-1 btn-primary justify-center disabled:opacity-60">
              {submitting ? <><Loader2 size={14} className="animate-spin" /> Advancing…</> : <><ShieldCheck size={14} /> Advance Stage</>}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ── Reassign Confirm ──────────────────────────────────────────────────────────
function ReassignConfirmModal({
  app,
  onClose,
  onDone,
}: {
  app: Application;
  onClose: () => void;
  onDone: (updated: Application) => void;
}) {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function handleConfirm() {
    setSubmitting(true);
    setError('');
    try {
      await applicationsApi.reassignAssessment(app.id);
      // Reload this application to show fresh assessment state
      const { data } = await applicationsApi.get(app.id);
      onDone({ ...data.application, assessment: data.application.assessment ?? null });
    } catch (err: any) {
      setError(err?.response?.data?.error ?? 'Failed to reassign. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="card p-0 max-w-sm w-full animate-slide-up overflow-hidden">
        <div className="px-6 py-5 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 bg-amber-100 dark:bg-amber-900/40 rounded-lg flex items-center justify-center">
              <RefreshCw size={15} className="text-amber-600" />
            </div>
            <h2 className="font-semibold text-slate-900 dark:text-white text-sm">Re-assign Quiz</h2>
          </div>
          <button onClick={onClose} className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors">
            <X size={16} />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            This will reset <strong>{app.candidate.firstName} {app.candidate.lastName}</strong>'s assessment
            and allow them to retake it from scratch. Their previous score will be cleared.
          </p>

          {error && (
            <div className="flex items-center gap-2 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl text-xs text-red-700 dark:text-red-300">
              <AlertCircle size={13} className="flex-shrink-0" /> {error}
            </div>
          )}

          <div className="flex gap-3">
            <button onClick={onClose} className="flex-1 btn-secondary justify-center">Cancel</button>
            <button onClick={handleConfirm} disabled={submitting} className="flex-1 btn-primary justify-center disabled:opacity-60">
              {submitting ? <><Loader2 size={14} className="animate-spin" /> Resetting…</> : <><RefreshCw size={14} /> Confirm</>}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────
export default function HRAdminApplicationsPage() {
  const [applications, setApplications] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'ALL' | 'NEEDS_REVIEW' | 'OVERRULED'>('ALL');
  const [overruleTarget, setOverruleTarget] = useState<Application | null>(null);
  const [reassignTarget, setReassignTarget] = useState<Application | null>(null);

  useEffect(() => {
    applicationsApi.list({ limit: '100' })
      .then(({ data }) => {
        const apps: Application[] = (data.applications ?? []).map((a: any) => ({
          id: a.id,
          status: a.status,
          stage: a.stage,
          aiScore: a.aiScore ?? null,
          hrNote: a.hrNote ?? null,
          hrOverruledAt: a.hrOverruledAt ?? null,
          createdAt: a.createdAt,
          candidate: { firstName: a.candidate?.firstName ?? '', lastName: a.candidate?.lastName ?? '', email: a.candidate?.email ?? '' },
          job: { title: a.job?.title ?? '–' },
          assessment: a.assessment
            ? { id: a.assessment.id, status: a.assessment.status, score: a.assessment.score ?? null, passed: a.assessment.passed ?? null }
            : null,
        }));
        setApplications(apps);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  function updateApp(updated: Application) {
    setApplications((prev) => prev.map((a) => a.id === updated.id ? updated : a));
    setOverruleTarget(null);
    setReassignTarget(null);
  }

  const needsReview = applications.filter((a) =>
    (a.aiScore !== null && a.aiScore < 50) ||
    (a.assessment?.status === 'COMPLETED' && a.assessment.passed === false)
  );

  const overruled = applications.filter((a) => !!a.hrOverruledAt);

  const displayed = applications
    .filter((a) => {
      const q = query.toLowerCase();
      const matchQ = !query || `${a.candidate.firstName} ${a.candidate.lastName} ${a.candidate.email} ${a.job.title}`.toLowerCase().includes(q);
      const matchF =
        filter === 'ALL' ? true :
        filter === 'NEEDS_REVIEW' ? needsReview.some((n) => n.id === a.id) :
        overruled.some((o) => o.id === a.id);
      return matchQ && matchF;
    });

  return (
    <div className="space-y-6 animate-slide-up">
      {/* Stats */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: 'Total Applications', value: applications.length, color: 'text-primary-600 bg-primary-50 dark:bg-primary-900/20', icon: <Users size={18} /> },
          { label: 'Needs Review', value: needsReview.length, color: 'text-amber-600 bg-amber-50 dark:bg-amber-900/20', icon: <AlertCircle size={18} /> },
          { label: 'Overruled', value: overruled.length, color: 'text-primary-600 bg-primary-50 dark:bg-primary-900/20', icon: <ShieldCheck size={18} /> },
        ].map((s) => (
          <div key={s.label} className="card p-5 flex items-center gap-4">
            <div className={cn('p-2.5 rounded-xl', s.color)}>{s.icon}</div>
            <div>
              <p className="text-sm text-slate-500">{s.label}</p>
              <p className="text-2xl font-bold text-slate-900 dark:text-white">{loading ? '–' : s.value}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-700 flex flex-wrap items-center gap-3">
          <h2 className="font-semibold text-slate-900 dark:text-white flex-1">Applications</h2>
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input className="input pl-8 py-2 text-sm w-52" placeholder="Search…" value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
          {(['ALL', 'NEEDS_REVIEW', 'OVERRULED'] as const).map((f) => (
            <button key={f} onClick={() => setFilter(f)}
              className={cn('text-xs px-3 py-1.5 rounded-lg font-medium transition-colors',
                filter === f ? 'bg-primary-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200')}>
              {f === 'ALL' ? 'All' : f === 'NEEDS_REVIEW' ? `Needs Review (${needsReview.length})` : `Overruled (${overruled.length})`}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-16"><Loader2 size={22} className="animate-spin text-slate-400" /></div>
        ) : (
          <table className="w-full">
            <thead>
              <tr className="border-b border-slate-100 dark:border-slate-700">
                {['Candidate', 'Role', 'Stage', 'AI Score', 'Quiz Result', 'Actions'].map((h) => (
                  <th key={h} className="px-5 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50 dark:divide-slate-800">
              {displayed.map((a) => {
                const failedQuiz = a.assessment?.status === 'COMPLETED' && a.assessment.passed === false;
                const lowAiScore = a.aiScore !== null && a.aiScore < 50;
                const isOverruled = !!a.hrOverruledAt;

                return (
                  <tr key={a.id} className={cn('transition-colors', (failedQuiz || lowAiScore) && !isOverruled ? 'bg-amber-50/40 dark:bg-amber-900/10 hover:bg-amber-50/60' : 'hover:bg-slate-50 dark:hover:bg-slate-800/50')}>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 bg-gradient-to-br from-primary-400 to-primary-500 rounded-lg flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
                          {a.candidate.firstName[0]}{a.candidate.lastName[0]}
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-slate-900 dark:text-white">{a.candidate.firstName} {a.candidate.lastName}</p>
                          <p className="text-xs text-slate-400">{a.candidate.email}</p>
                        </div>
                      </div>
                    </td>

                    <td className="px-5 py-3.5 text-sm text-slate-600 dark:text-slate-300 max-w-[160px] truncate">{a.job.title}</td>

                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={cn('badge text-xs', STATUS_STYLES[a.status] ?? 'bg-slate-100 text-slate-500')}>
                          {STAGE_LABEL[a.stage] ?? a.stage}
                        </span>
                        {isOverruled && (
                          <span className="inline-flex items-center gap-1 text-xs font-medium px-1.5 py-0.5 rounded bg-primary-100 text-primary-700 dark:bg-primary-900/40 dark:text-primary-300">
                            <ShieldCheck size={9} /> HR Overruled
                          </span>
                        )}
                      </div>
                      {isOverruled && a.hrNote && (
                        <p className="text-xs text-slate-400 mt-1 truncate max-w-[180px]" title={a.hrNote}>"{a.hrNote}"</p>
                      )}
                    </td>

                    <td className="px-5 py-3.5">
                      {a.aiScore !== null ? (
                        <span className={cn('inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full',
                          a.aiScore >= 70 ? 'bg-emerald-50 text-emerald-700' : a.aiScore >= 50 ? 'bg-amber-50 text-amber-700' : 'bg-red-50 text-red-600')}>
                          <Zap size={10} /> {a.aiScore}%
                        </span>
                      ) : <span className="text-xs text-slate-400">–</span>}
                    </td>

                    <td className="px-5 py-3.5">
                      {!a.assessment && <span className="text-xs text-slate-400">No quiz</span>}
                      {a.assessment?.status === 'PENDING' && <span className="text-xs text-amber-600 font-medium">Pending</span>}
                      {a.assessment?.status === 'IN_PROGRESS' && <span className="text-xs text-blue-600 font-medium">In Progress</span>}
                      {a.assessment?.status === 'COMPLETED' && (
                        <div className="flex items-center gap-1.5">
                          {a.assessment.passed
                            ? <CheckCircle2 size={13} className="text-emerald-500" />
                            : <XCircle size={13} className="text-red-500" />}
                          <span className={cn('text-xs font-semibold', a.assessment.passed ? 'text-emerald-600' : 'text-red-500')}>
                            {a.assessment.score}%
                          </span>
                          <span className="text-xs text-slate-400">({a.assessment.passed ? 'Passed' : 'Failed'})</span>
                        </div>
                      )}
                    </td>

                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        {/* Overrule: show when failed quiz OR low AI score and not already at final stages */}
                        {(failedQuiz || lowAiScore) && !['HIRED', 'OFFER'].includes(a.stage) && (
                          <button
                            onClick={() => setOverruleTarget(a)}
                            className="flex items-center gap-1 text-xs font-medium px-2.5 py-1.5 rounded-lg bg-primary-100 text-primary-700 hover:bg-primary-200 dark:bg-primary-900/30 dark:text-primary-300 transition-colors"
                          >
                            <ShieldCheck size={12} /> Advance
                          </button>
                        )}
                        {/* Re-assign quiz: only when quiz was completed and failed */}
                        {failedQuiz && (
                          <button
                            onClick={() => setReassignTarget(a)}
                            className="flex items-center gap-1 text-xs font-medium px-2.5 py-1.5 rounded-lg bg-amber-100 text-amber-700 hover:bg-amber-200 dark:bg-amber-900/30 dark:text-amber-300 transition-colors"
                          >
                            <RefreshCw size={12} /> Re-quiz
                          </button>
                        )}
                        {!failedQuiz && !lowAiScore && a.status !== 'REJECTED' && a.status !== 'WITHDRAWN' && !['HIRED', 'OFFER'].includes(a.stage) && (
                          <button
                            onClick={() => setOverruleTarget(a)}
                            className="flex items-center gap-1 text-xs text-slate-400 hover:text-slate-600 px-2 py-1.5 rounded-lg hover:bg-slate-100 transition-colors"
                          >
                            <ArrowUpRight size={12} /> Move
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {displayed.length === 0 && (
                <tr><td colSpan={6} className="px-5 py-12 text-center text-sm text-slate-400">No applications found.</td></tr>
              )}
            </tbody>
          </table>
        )}
      </div>

      {overruleTarget && (
        <OverruleModal app={overruleTarget} onClose={() => setOverruleTarget(null)} onDone={updateApp} />
      )}
      {reassignTarget && (
        <ReassignConfirmModal app={reassignTarget} onClose={() => setReassignTarget(null)} onDone={updateApp} />
      )}
    </div>
  );
}
