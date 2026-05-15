'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  CheckCircle, Clock, Star, BookOpen, Loader2,
  ChevronDown, ChevronUp, AlertCircle,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { interviewsApi } from '@/lib/api';

const SKILL_NAMES = ['Technical Skills', 'Communication', 'Problem Solving', 'Culture Fit'];
const SCORE_LABELS = ['', 'Poor', 'Below Avg', 'Average', 'Good', 'Excellent'];
const REC_OPTIONS = ['STRONG_YES', 'YES', 'NEUTRAL', 'NO', 'STRONG_NO'] as const;
const REC_LABELS: Record<string, string> = {
  STRONG_YES: 'Strong Yes', YES: 'Yes', NEUTRAL: 'Neutral', NO: 'No', STRONG_NO: 'Strong No',
};
const REC_COLORS: Record<string, string> = {
  STRONG_YES: 'bg-emerald-600 text-white',
  YES: 'bg-emerald-100 text-emerald-700',
  NEUTRAL: 'bg-slate-100 text-slate-600',
  NO: 'bg-amber-100 text-amber-700',
  STRONG_NO: 'bg-red-100 text-red-700',
};

interface Feedback {
  id: string;
  overallScore: number;
  recommendation: string;
  strengths?: string;
  concerns?: string;
  notes?: string;
  submittedAt?: string;
}

interface Interview {
  id: string;
  type: string;
  scheduledAt: string;
  duration: number;
  status: string;
  feedbacks: Feedback[];
  application: {
    candidate: { firstName: string; lastName: string };
    job: { title: string };
  };
}

function ScoreBar({ label, value, onChange }: { label: string; value: number; onChange: (n: number) => void }) {
  return (
    <div>
      <div className="flex items-center justify-between mb-1">
        <span className="text-sm font-medium text-slate-700 dark:text-slate-300">{label}</span>
        <span className="text-xs text-slate-400">{value ? SCORE_LABELS[value] : 'Not rated'}</span>
      </div>
      <div className="flex gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => onChange(n)}
            className={cn(
              'flex-1 py-2 rounded-lg text-sm font-medium transition-colors',
              value >= n
                ? 'bg-primary-500 text-white'
                : 'bg-slate-100 dark:bg-slate-700 text-slate-500 hover:bg-primary-100',
            )}
          >
            {n}
          </button>
        ))}
      </div>
    </div>
  );
}

function FeedbackForm({ interview, onSubmitted }: { interview: Interview; onSubmitted: () => void }) {
  const [scores, setScores] = useState<Record<string, number>>({});
  const [rec, setRec] = useState<string>('YES');
  const [strengths, setStrengths] = useState('');
  const [concerns, setConcerns] = useState('');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit() {
    const avgScore = SKILL_NAMES.reduce((sum, s) => sum + (scores[s] ?? 0), 0) / SKILL_NAMES.length;
    if (avgScore === 0) { setError('Please rate at least one skill.'); return; }
    setLoading(true);
    setError(null);
    try {
      await interviewsApi.submitFeedback(interview.id, {
        recommendation: rec,
        overallScore: Math.round(avgScore * 10) / 10,
        skillScores: scores,
        strengths: strengths || undefined,
        concerns: concerns || undefined,
        notes: notes || undefined,
      });
      onSubmitted();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
      setError(msg ?? 'Failed to submit. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-4 pt-4 border-t border-slate-200 dark:border-slate-700">
      {/* Skill scores */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {SKILL_NAMES.map((skill) => (
          <ScoreBar
            key={skill}
            label={skill}
            value={scores[skill] ?? 0}
            onChange={(n) => setScores((s) => ({ ...s, [skill]: n }))}
          />
        ))}
      </div>

      {/* Recommendation */}
      <div>
        <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
          Overall Recommendation
        </label>
        <div className="flex gap-2 flex-wrap">
          {REC_OPTIONS.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRec(r)}
              className={cn(
                'px-3 py-1.5 rounded-lg text-xs font-medium transition-colors border',
                rec === r
                  ? 'border-primary-500 ' + REC_COLORS[r]
                  : 'border-slate-200 dark:border-slate-700 text-slate-500 hover:border-primary-300',
              )}
            >
              {REC_LABELS[r]}
            </button>
          ))}
        </div>
      </div>

      {/* Text fields */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Strengths</label>
          <textarea
            className="input h-20 resize-none text-sm"
            placeholder="What did the candidate do well?"
            value={strengths}
            onChange={(e) => setStrengths(e.target.value)}
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Concerns</label>
          <textarea
            className="input h-20 resize-none text-sm"
            placeholder="Any concerns or gaps?"
            value={concerns}
            onChange={(e) => setConcerns(e.target.value)}
          />
        </div>
      </div>
      <div>
        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Additional Notes</label>
        <textarea
          className="input h-16 resize-none text-sm"
          placeholder="Anything else HR should know…"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </div>

      {error && (
        <div className="flex items-center gap-2 text-sm text-red-600 bg-red-50 dark:bg-red-900/20 rounded-lg px-3 py-2">
          <AlertCircle size={14} /> {error}
        </div>
      )}

      <div className="flex items-center justify-between">
        <Link
          href={`/interviewer/interviews/${interview.id}`}
          className="text-xs text-primary-600 hover:underline flex items-center gap-1"
        >
          <BookOpen size={11} /> View full brief
        </Link>
        <button
          onClick={handleSubmit}
          disabled={loading}
          className="btn-primary flex items-center gap-2"
        >
          {loading && <Loader2 size={14} className="animate-spin" />}
          Submit Feedback
        </button>
      </div>
    </div>
  );
}

function SubmittedCard({ fb }: { fb: Feedback }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-3 pt-3 border-t border-slate-200 dark:border-slate-700 space-y-2">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className={cn('text-xs font-semibold px-2.5 py-1 rounded-full', REC_COLORS[fb.recommendation] ?? 'bg-slate-100 text-slate-600')}>
            {REC_LABELS[fb.recommendation] ?? fb.recommendation}
          </span>
          <div className="flex items-center gap-0.5">
            {[1, 2, 3, 4, 5].map((n) => (
              <Star
                key={n}
                size={12}
                className={n <= Math.round(fb.overallScore) ? 'text-amber-400 fill-amber-400' : 'text-slate-200 dark:text-slate-600'}
              />
            ))}
            <span className="text-xs text-slate-400 ml-1">{fb.overallScore.toFixed(1)}</span>
          </div>
          {fb.submittedAt && (
            <span className="text-xs text-slate-400">
              {new Date(fb.submittedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
            </span>
          )}
        </div>
        {(fb.strengths || fb.concerns || fb.notes) && (
          <button
            onClick={() => setOpen((v) => !v)}
            className="text-xs text-slate-500 hover:text-slate-700 flex items-center gap-0.5"
          >
            {open ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
            {open ? 'Less' : 'Details'}
          </button>
        )}
      </div>
      {open && (
        <div className="space-y-2 text-sm text-slate-600 dark:text-slate-400">
          {fb.strengths && <p><span className="font-medium text-emerald-700 dark:text-emerald-400">Strengths:</span> {fb.strengths}</p>}
          {fb.concerns && <p><span className="font-medium text-amber-700 dark:text-amber-400">Concerns:</span> {fb.concerns}</p>}
          {fb.notes && <p><span className="font-medium text-slate-700 dark:text-slate-300">Notes:</span> {fb.notes}</p>}
        </div>
      )}
    </div>
  );
}

function InterviewCard({ interview, onRefresh }: { interview: Interview; onRefresh: () => void }) {
  const [formOpen, setFormOpen] = useState(false);
  const hasFeedback = interview.feedbacks.length > 0;
  const candidate = interview.application?.candidate;
  const name = candidate ? `${candidate.firstName} ${candidate.lastName}` : 'Unknown';
  const dt = new Date(interview.scheduledAt);
  const dateStr = dt.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

  return (
    <div className={cn(
      'card p-5',
      !hasFeedback ? 'border-l-4 border-l-amber-400' : 'opacity-80',
    )}>
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="font-semibold text-slate-900 dark:text-white">{name}</p>
          <p className="text-xs text-slate-500 mt-0.5">
            {interview.application?.job?.title ?? '—'} · {interview.type.replace(/_/g, ' ')} · {dateStr}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Link
            href={`/interviewer/interviews/${interview.id}`}
            className="text-xs text-primary-600 hover:underline flex items-center gap-1 font-medium"
          >
            <BookOpen size={11} /> Brief
          </Link>
          {!hasFeedback && (
            <button
              onClick={() => setFormOpen((v) => !v)}
              className={cn(
                'text-xs px-3 py-1.5 rounded-lg font-medium transition-colors',
                formOpen
                  ? 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  : 'bg-amber-500 hover:bg-amber-600 text-white',
              )}
            >
              {formOpen ? 'Cancel' : 'Submit Feedback'}
            </button>
          )}
          {hasFeedback && (
            <span className="inline-flex items-center gap-1 text-xs text-emerald-600 font-medium">
              <CheckCircle size={12} /> Submitted
            </span>
          )}
        </div>
      </div>

      {hasFeedback && <SubmittedCard fb={interview.feedbacks[0]} />}

      {formOpen && !hasFeedback && (
        <FeedbackForm
          interview={interview}
          onSubmitted={() => { setFormOpen(false); onRefresh(); }}
        />
      )}
    </div>
  );
}

export default function InterviewerFeedbackPage() {
  const [interviews, setInterviews] = useState<Interview[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'pending' | 'submitted'>('pending');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await interviewsApi.list();
      const completed = (data.interviews ?? []).filter(
        (iv: Interview) => iv.status === 'COMPLETED' || iv.status === 'SCHEDULED',
      );
      setInterviews(completed);
    } catch { /* silently fail */ }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const pending = interviews.filter((iv) => iv.feedbacks.length === 0);
  const submitted = interviews.filter((iv) => iv.feedbacks.length > 0);
  const list = tab === 'pending' ? pending : submitted;

  return (
    <div className="space-y-5 animate-slide-up">
      {/* Header */}
      <div>
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">Interview Feedback</h1>
        <p className="text-sm text-slate-500 mt-0.5">Review and submit feedback for your completed interviews.</p>
      </div>

      {/* Summary strip */}
      <div className="grid grid-cols-2 gap-4">
        <div className="card p-5 flex items-center gap-4">
          <div className="p-2.5 rounded-xl bg-amber-50 text-amber-600"><Clock size={18} /></div>
          <div>
            <p className="text-2xl font-bold text-slate-900 dark:text-white">{pending.length}</p>
            <p className="text-xs text-slate-500">Pending feedback</p>
          </div>
        </div>
        <div className="card p-5 flex items-center gap-4">
          <div className="p-2.5 rounded-xl bg-emerald-50 text-emerald-600"><CheckCircle size={18} /></div>
          <div>
            <p className="text-2xl font-bold text-slate-900 dark:text-white">{submitted.length}</p>
            <p className="text-xs text-slate-500">Submitted</p>
          </div>
        </div>
      </div>

      {/* Pending alert */}
      {pending.length > 0 && tab === 'pending' && (
        <div className="flex items-start gap-3 p-4 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-xl">
          <AlertCircle size={16} className="text-amber-600 mt-0.5 shrink-0" />
          <p className="text-sm text-amber-800 dark:text-amber-300">
            You have <strong>{pending.length}</strong> completed interview{pending.length > 1 ? 's' : ''} awaiting your feedback. The hiring team is waiting.
          </p>
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl w-fit">
        {(['pending', 'submitted'] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={cn(
              'px-4 py-1.5 rounded-lg text-sm font-medium transition-colors capitalize',
              tab === t
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-500 hover:text-slate-700',
            )}
          >
            {t === 'pending' ? `Pending (${pending.length})` : `Submitted (${submitted.length})`}
          </button>
        ))}
      </div>

      {/* List */}
      {loading ? (
        <div className="flex items-center justify-center py-16 text-slate-400">
          <Loader2 size={22} className="animate-spin mr-2" /> Loading…
        </div>
      ) : list.length === 0 ? (
        <div className="card p-10 text-center text-slate-400 text-sm">
          {tab === 'pending' ? 'No pending feedback — all caught up!' : 'No submitted feedback yet.'}
        </div>
      ) : (
        <div className="space-y-3">
          {list.map((iv) => (
            <InterviewCard key={iv.id} interview={iv} onRefresh={load} />
          ))}
        </div>
      )}
    </div>
  );
}
