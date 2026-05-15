'use client';

import { useState, useEffect } from 'react';
import { Calendar, Clock, Video, Phone, Monitor, Users, MapPin, CheckCircle, AlertCircle, X, Loader2, RefreshCw, Sparkles } from 'lucide-react';
import { cn, formatDate } from '@/lib/utils';
import { interviewsApi } from '@/lib/api';

const TYPE_LABEL: Record<string, string> = {
  PHONE_SCREEN: 'Phone Screen', VIDEO: 'Video', TECHNICAL: 'Technical',
  BEHAVIORAL: 'Behavioral', PANEL: 'Panel', ONSITE: 'On-site',
};

const TYPE_ICON: Record<string, React.ReactNode> = {
  PHONE_SCREEN: <Phone size={12} />,
  VIDEO: <Video size={12} />,
  TECHNICAL: <Monitor size={12} />,
  BEHAVIORAL: <Users size={12} />,
  PANEL: <Users size={12} />,
  ONSITE: <MapPin size={12} />,
};

interface Interview {
  id: string;
  type: string;
  scheduledAt: string;
  duration: number;
  location?: string;
  meetingUrl?: string;
  status: string;
  rescheduleReason?: string;
  rescheduleRequestedAt?: string;
  candidateAiFeedback?: string;
  application: {
    job: { title: string; company?: string };
  };
  interviewers: { id: string; firstName: string; lastName: string }[];
  feedbacks: { overallScore: number; strengths?: string; notes?: string }[];
}

function RescheduleModal({
  interview,
  onClose,
  onSuccess,
}: {
  interview: Interview;
  onClose: () => void;
  onSuccess: (updated: Interview) => void;
}) {
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (reason.trim().length < 10) {
      setError('Please provide a reason (at least 10 characters).');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const { data } = await interviewsApi.requestReschedule(interview.id, { reason: reason.trim() });
      onSuccess(data.interview);
    } catch (err: any) {
      setError(err?.response?.data?.error ?? 'Failed to submit request. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="card p-0 max-w-md w-full animate-slide-up overflow-hidden">
        <div className="px-6 py-5 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 bg-amber-100 dark:bg-amber-900/40 rounded-lg flex items-center justify-center">
              <RefreshCw size={15} className="text-amber-600" />
            </div>
            <div>
              <h2 className="font-semibold text-slate-900 dark:text-white text-sm">Request Reschedule</h2>
              <p className="text-xs text-slate-400">{interview.application.job.title} · {TYPE_LABEL[interview.type]}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors">
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="p-3 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-xl text-xs text-amber-700 dark:text-amber-300">
            Scheduled for <strong>{new Date(interview.scheduledAt).toLocaleString()}</strong>
            {' '}({interview.duration} min)
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Reason for reschedule <span className="text-red-400">*</span>
            </label>
            <textarea
              rows={4}
              className="input resize-none"
              placeholder="e.g. I have a prior commitment that day. I'm available any time next week..."
              value={reason}
              onChange={(e) => { setReason(e.target.value); setError(''); }}
            />
            <p className="text-xs text-slate-400 mt-1">The recruiter will review your request and contact you with a new time.</p>
          </div>

          {error && (
            <div className="flex items-center gap-2 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl text-xs text-red-700 dark:text-red-300">
              <AlertCircle size={13} className="flex-shrink-0" /> {error}
            </div>
          )}

          <div className="flex gap-3 pt-1">
            <button type="button" onClick={onClose} className="flex-1 btn-secondary justify-center">
              Cancel
            </button>
            <button type="submit" disabled={submitting} className="flex-1 btn-primary justify-center disabled:opacity-60">
              {submitting ? <><Loader2 size={14} className="animate-spin" /> Submitting…</> : <><RefreshCw size={14} /> Submit Request</>}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function CandidateInterviewsPage() {
  const [interviews, setInterviews] = useState<Interview[]>([]);
  const [loading, setLoading] = useState(true);
  const [rescheduleTarget, setRescheduleTarget] = useState<Interview | null>(null);

  useEffect(() => {
    interviewsApi.list()
      .then(({ data }) => setInterviews(data.interviews ?? []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  function handleRescheduleSuccess(updated: Interview) {
    setInterviews((prev) => prev.map((iv) => iv.id === updated.id ? updated : iv));
    setRescheduleTarget(null);
  }

  const upcoming = interviews.filter((i) => i.status === 'SCHEDULED' || i.status === 'RESCHEDULE_REQUESTED');
  const past = interviews.filter((i) => i.status !== 'SCHEDULED' && i.status !== 'RESCHEDULE_REQUESTED');

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <Loader2 size={22} className="animate-spin text-slate-400" />
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-slide-up max-w-2xl">
      {/* Upcoming */}
      <div>
        <h2 className="text-sm font-semibold text-slate-500 uppercase tracking-wide mb-3">Upcoming Interviews</h2>
        <div className="space-y-3">
          {upcoming.map((iv) => {
            const isRescheduleRequested = iv.status === 'RESCHEDULE_REQUESTED';
            return (
              <div key={iv.id} className={cn('card p-5 border-l-4', isRescheduleRequested ? 'border-l-amber-400' : 'border-l-primary-500')}>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-semibold text-slate-900 dark:text-white">{iv.application.job.title}</p>
                      {isRescheduleRequested && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300">
                          <RefreshCw size={10} /> Reschedule Requested
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-1">
                      {TYPE_ICON[iv.type]} {TYPE_LABEL[iv.type]}
                      {iv.location && <> · <MapPin size={10} /> {iv.location}</>}
                    </p>
                    <div className="flex items-center gap-4 mt-3 text-xs text-slate-600 dark:text-slate-300">
                      <span className="flex items-center gap-1"><Calendar size={12} /> {new Date(iv.scheduledAt).toLocaleDateString()}</span>
                      <span className="flex items-center gap-1"><Clock size={12} /> {new Date(iv.scheduledAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} · {iv.duration} min</span>
                    </div>
                    {iv.interviewers.length > 0 && (
                      <p className="text-xs text-slate-400 mt-1">
                        With: {iv.interviewers.map((i) => `${i.firstName} ${i.lastName}`).join(', ')}
                      </p>
                    )}
                    {isRescheduleRequested && iv.rescheduleReason && (
                      <p className="text-xs text-amber-700 dark:text-amber-400 mt-2 p-2 bg-amber-50 dark:bg-amber-900/20 rounded-lg italic">
                        Your reason: "{iv.rescheduleReason}"
                      </p>
                    )}
                  </div>
                  <div className="flex flex-col gap-2 shrink-0">
                    {iv.meetingUrl && !isRescheduleRequested && (
                      <a href={iv.meetingUrl} target="_blank" rel="noreferrer"
                        className="btn-primary text-xs flex items-center gap-1.5">
                        <Video size={12} /> Join
                      </a>
                    )}
                    {!isRescheduleRequested && (
                      <button
                        onClick={() => setRescheduleTarget(iv)}
                        className="btn-secondary text-xs flex items-center gap-1.5"
                      >
                        <RefreshCw size={12} /> Reschedule
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
          {upcoming.length === 0 && (
            <div className="card p-8 text-center text-slate-400 text-sm">No upcoming interviews.</div>
          )}
        </div>
      </div>

      {/* Past */}
      {past.length > 0 && (
        <div>
          <h2 className="text-sm font-semibold text-slate-500 uppercase tracking-wide mb-3">Past Interviews</h2>
          <div className="space-y-3">
            {past.map((iv) => (
              <div key={iv.id} className="card p-5 opacity-80">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-slate-900 dark:text-white">{iv.application.job.title}</p>
                    <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-1">
                      {TYPE_ICON[iv.type]} {TYPE_LABEL[iv.type]}
                    </p>
                    <div className="flex items-center gap-4 mt-3 text-xs text-slate-500">
                      <span className="flex items-center gap-1"><Calendar size={12} /> {new Date(iv.scheduledAt).toLocaleDateString()}</span>
                      <span className="flex items-center gap-1"><Clock size={12} /> {new Date(iv.scheduledAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    </div>
                    {iv.feedbacks.length > 0 && iv.feedbacks[0].notes && (
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-2 p-2 bg-slate-50 dark:bg-slate-800 rounded-lg italic">
                        "{iv.feedbacks[0].notes}"
                      </p>
                    )}
                    {iv.candidateAiFeedback && (
                      <div className="mt-3 p-3 bg-primary-50 dark:bg-primary-900/20 border border-primary-200 dark:border-primary-700 rounded-xl">
                        <div className="flex items-center gap-1.5 mb-1.5">
                          <Sparkles size={12} className="text-primary-600" />
                          <span className="text-xs font-semibold text-primary-700 dark:text-primary-300">AI Career Coach Feedback</span>
                        </div>
                        <p className="text-xs text-primary-800 dark:text-primary-100 leading-relaxed">{iv.candidateAiFeedback}</p>
                      </div>
                    )}
                  </div>
                  <span className={cn(
                    'inline-flex items-center gap-1 text-xs font-medium px-2 py-1 rounded-md shrink-0',
                    iv.status === 'COMPLETED' ? 'bg-emerald-50 text-emerald-700' :
                    iv.status === 'CANCELLED' ? 'bg-slate-100 text-slate-500' :
                    'bg-red-50 text-red-600'
                  )}>
                    {iv.status === 'COMPLETED' ? <><CheckCircle size={11} /> Completed</> : <><AlertCircle size={11} /> {iv.status.replace('_', ' ')}</>}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {rescheduleTarget && (
        <RescheduleModal
          interview={rescheduleTarget}
          onClose={() => setRescheduleTarget(null)}
          onSuccess={handleRescheduleSuccess}
        />
      )}
    </div>
  );
}
