'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Clock, CheckCircle2, XCircle, AlertCircle, Zap, ArrowRight, Loader2, FileText, X, BookOpen, Target, Timer } from 'lucide-react';
import { cn, formatDate } from '@/lib/utils';
import { assessmentsApi } from '@/lib/api';

interface AssessmentItem {
  id: string;
  title: string;
  description: string | null;
  job: string;
  status: 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'EXPIRED';
  score: number | null;
  passed: boolean | null;
  duration: number;
  passingScore: number;
  questions: number;
  expiresAt: string | null;
  completedAt: string | null;
}

function daysUntil(iso: string): number {
  return Math.ceil((new Date(iso).getTime() - Date.now()) / 86400000);
}

// ── Detail Modal ──────────────────────────────────────────────────────────────
function AssessmentDetailModal({ item, onClose }: { item: AssessmentItem; onClose: () => void }) {
  const days = item.expiresAt ? daysUntil(item.expiresAt) : null;
  const canStart = item.status === 'PENDING' || item.status === 'IN_PROGRESS';

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="card p-0 max-w-lg w-full animate-slide-up overflow-hidden">
        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-100 dark:border-slate-700 flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-primary-100 dark:bg-primary-900/40 rounded-xl flex items-center justify-center flex-shrink-0">
              <FileText size={18} className="text-primary-600" />
            </div>
            <div>
              <h2 className="font-semibold text-slate-900 dark:text-white">{item.title}</h2>
              <p className="text-xs text-slate-400 mt-0.5">{item.job}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors flex-shrink-0">
            <X size={16} />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Description */}
          {item.description && (
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{item.description}</p>
          )}

          {/* Stats grid */}
          <div className="grid grid-cols-3 gap-3">
            {[
              { icon: <BookOpen size={15} />, label: 'Questions', value: item.questions > 0 ? `${item.questions}` : '–', color: 'text-primary-600 bg-primary-50 dark:bg-primary-900/20' },
              { icon: <Timer size={15} />, label: 'Duration', value: `${item.duration} min`, color: 'text-primary-600 bg-primary-50 dark:bg-primary-900/20' },
              { icon: <Target size={15} />, label: 'Pass Score', value: `${item.passingScore}%`, color: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-900/20' },
            ].map((s) => (
              <div key={s.label} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 text-center">
                <div className={cn('w-8 h-8 rounded-lg flex items-center justify-center mx-auto mb-2', s.color)}>
                  {s.icon}
                </div>
                <p className="text-base font-bold text-slate-900 dark:text-white">{s.value}</p>
                <p className="text-xs text-slate-500 mt-0.5">{s.label}</p>
              </div>
            ))}
          </div>

          {/* Expiry warning */}
          {days !== null && canStart && (
            <div className={cn('flex items-center gap-2 p-3 rounded-xl text-xs font-medium',
              days <= 2 ? 'bg-red-50 text-red-700 dark:bg-red-900/20 dark:text-red-300' : 'bg-amber-50 text-amber-700 dark:bg-amber-900/20 dark:text-amber-300')}>
              <Clock size={13} className="flex-shrink-0" />
              {days > 0 ? `Expires in ${days} day${days === 1 ? '' : 's'} — complete before the deadline.` : 'Expires today!'}
            </div>
          )}

          {/* Instructions */}
          {canStart && (
            <div className="p-3 bg-slate-50 dark:bg-slate-800 rounded-xl text-xs text-slate-500 space-y-1.5">
              <p className="font-semibold text-slate-700 dark:text-slate-300">Before you begin</p>
              <ul className="space-y-1 list-disc list-inside">
                <li>The timer starts as soon as you click Start.</li>
                <li>All questions must be answered before you can submit.</li>
                <li>You <strong>cannot</strong> re-take the assessment once submitted.</li>
                <li>Make sure you have a stable internet connection.</li>
              </ul>
            </div>
          )}

          {/* Completed result */}
          {item.status === 'COMPLETED' && item.score !== null && (
            <div className={cn('flex items-center gap-4 p-4 rounded-xl border',
              item.passed
                ? 'bg-emerald-50 border-emerald-200 dark:bg-emerald-900/20 dark:border-emerald-800'
                : 'bg-red-50 border-red-200 dark:bg-red-900/20 dark:border-red-800')}>
              {item.passed ? <CheckCircle2 size={22} className="text-emerald-500 flex-shrink-0" /> : <XCircle size={22} className="text-red-500 flex-shrink-0" />}
              <div>
                <p className={cn('font-semibold text-sm', item.passed ? 'text-emerald-700 dark:text-emerald-300' : 'text-red-700 dark:text-red-300')}>
                  {item.passed ? 'Passed' : 'Did not pass'} — {item.score}%
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  Required {item.passingScore}%{item.completedAt ? ` · Completed ${formatDate(item.completedAt)}` : ''}
                </p>
              </div>
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-3 pt-1">
            <button onClick={onClose} className="flex-1 btn-secondary justify-center">
              Close
            </button>
            {canStart && (
              <Link href={`/take/${item.id}`} className="flex-1 btn-primary justify-center flex items-center gap-2">
                {item.status === 'IN_PROGRESS' ? 'Continue' : 'Start Assessment'} <ArrowRight size={14} />
              </Link>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────
export default function CandidateAssessmentsPage() {
  const [assessments, setAssessments] = useState<AssessmentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<AssessmentItem | null>(null);

  useEffect(() => {
    assessmentsApi.mine()
      .then(({ data }) => {
        const items: AssessmentItem[] = (data.assessments ?? []).map((a: any) => ({
          id: a.id,
          title: a.template.title,
          description: a.template.description ?? null,
          job: a.application?.job?.title ?? 'Unknown Position',
          status: a.status,
          score: a.score,
          passed: a.passed,
          duration: a.template.duration,
          passingScore: a.template.passingScore,
          questions: a.template._count?.questions ?? 0,
          expiresAt: a.expiresAt,
          completedAt: a.completedAt,
        }));
        setAssessments(items);
      })
      .catch(() => setError('Failed to load assessments. Please refresh.'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 size={24} className="animate-spin text-slate-400" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="card p-10 text-center max-w-sm mx-auto mt-10">
        <AlertCircle size={32} className="text-red-400 mx-auto mb-3" />
        <p className="text-sm text-slate-600 dark:text-slate-300">{error}</p>
      </div>
    );
  }

  const pending = assessments.filter((a) => a.status === 'PENDING' || a.status === 'IN_PROGRESS');
  const done = assessments.filter((a) => a.status === 'COMPLETED' || a.status === 'EXPIRED');

  return (
    <div className="space-y-6 animate-slide-up max-w-2xl">
      {/* Summary */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: 'Pending', value: pending.length, icon: <Clock size={16} />, color: 'text-amber-600 bg-amber-50 dark:bg-amber-900/20' },
          { label: 'Completed', value: assessments.filter((a) => a.status === 'COMPLETED').length, icon: <CheckCircle2 size={16} />, color: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-900/20' },
          {
            label: 'Avg Score',
            value: assessments.filter((a) => a.score !== null).length
              ? `${Math.round(assessments.filter((a) => a.score !== null).reduce((s, a) => s + (a.score ?? 0), 0) / assessments.filter((a) => a.score !== null).length)}%`
              : '–',
            icon: <Zap size={16} />,
            color: 'text-primary-600 bg-primary-50 dark:bg-primary-900/20',
          },
        ].map((s) => (
          <div key={s.label} className="card p-5 flex items-center gap-4">
            <div className={cn('p-2.5 rounded-xl', s.color)}>{s.icon}</div>
            <div>
              <p className="text-sm text-slate-500">{s.label}</p>
              <p className="text-2xl font-bold text-slate-900 dark:text-white">{s.value}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Pending / Active */}
      {pending.length > 0 && (
        <div className="space-y-3">
          <h2 className="font-semibold text-slate-900 dark:text-white">Action Required</h2>
          {pending.map((a) => {
            const days = a.expiresAt ? daysUntil(a.expiresAt) : null;
            return (
              <button
                key={a.id}
                onClick={() => setSelected(a)}
                className="w-full text-left card p-5 border-l-4 border-l-amber-400 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors cursor-pointer"
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1 min-w-0 mr-4">
                    <p className="font-semibold text-slate-900 dark:text-white">{a.title}</p>
                    <p className="text-xs text-slate-500 mt-0.5">{a.job}</p>
                    <div className="flex items-center gap-3 mt-3 text-xs text-slate-500">
                      <span className="flex items-center gap-1"><Clock size={11} /> {a.duration} min</span>
                      {a.questions > 0 && <span>{a.questions} questions</span>}
                      <span>Pass: {a.passingScore}%</span>
                      {days !== null && (
                        <span className={cn('font-medium', days <= 2 ? 'text-red-600' : 'text-amber-600')}>
                          Expires in {days}d
                        </span>
                      )}
                    </div>
                  </div>
                  <span className="btn-primary flex-shrink-0 flex items-center gap-1.5 text-sm">
                    {a.status === 'IN_PROGRESS' ? 'Continue' : 'View'} <ArrowRight size={13} />
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Completed */}
      {done.length > 0 && (
        <div className="space-y-3">
          <h2 className="font-semibold text-slate-900 dark:text-white">Completed</h2>
          {done.map((a) => (
            <button
              key={a.id}
              onClick={() => setSelected(a)}
              className="w-full text-left card p-5 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-4">
                <div className={cn('w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0',
                  a.passed ? 'bg-emerald-100 dark:bg-emerald-900/40' : a.status === 'EXPIRED' ? 'bg-slate-100 dark:bg-slate-800' : 'bg-red-100 dark:bg-red-900/40')}>
                  {a.status === 'EXPIRED' ? (
                    <AlertCircle size={18} className="text-slate-400" />
                  ) : a.passed ? (
                    <CheckCircle2 size={18} className="text-emerald-500" />
                  ) : (
                    <XCircle size={18} className="text-red-500" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-slate-900 dark:text-white text-sm">{a.title}</p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {a.job} · {a.completedAt ? `Completed ${formatDate(a.completedAt)}` : 'Expired'}
                  </p>
                </div>
                {a.score !== null && (
                  <div className="text-right flex-shrink-0">
                    <div className={cn('text-2xl font-black', a.passed ? 'text-emerald-600' : 'text-red-500')}>{a.score}%</div>
                    <div className={cn('text-xs font-semibold', a.passed ? 'text-emerald-500' : 'text-red-400')}>
                      {a.passed ? 'Passed' : 'Failed'} (need {a.passingScore}%)
                    </div>
                  </div>
                )}
              </div>
            </button>
          ))}
        </div>
      )}

      {assessments.length === 0 && (
        <div className="card p-12 text-center">
          <div className="w-14 h-14 bg-slate-100 dark:bg-slate-800 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <CheckCircle2 size={24} className="text-slate-400" />
          </div>
          <p className="font-semibold text-slate-700 dark:text-slate-300">No assessments yet</p>
          <p className="text-sm text-slate-400 mt-1">Assessments assigned to your applications will appear here.</p>
        </div>
      )}

      {selected && (
        <AssessmentDetailModal item={selected} onClose={() => setSelected(null)} />
      )}
    </div>
  );
}
