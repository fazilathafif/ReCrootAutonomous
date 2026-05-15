'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { Calendar, Clock, Video, CheckCircle, AlertCircle, FileText, Loader2, BookOpen } from 'lucide-react';
import { cn } from '@/lib/utils';
import { interviewsApi } from '@/lib/api';

interface Interview {
  id: string;
  type: string;
  scheduledAt: string;
  duration: number;
  location?: string;
  meetingUrl?: string;
  status: string;
  feedbacks: { id: string }[];
  application: {
    candidate: { firstName: string; lastName: string };
    job: { title: string };
  };
}

export default function InterviewerInterviewsPage() {
  const [interviews, setInterviews] = useState<Interview[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'upcoming' | 'past'>('upcoming');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await interviewsApi.list();
      setInterviews(data.interviews ?? []);
    } catch { /* silently fail */ }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const upcoming = interviews.filter((iv) => iv.status === 'SCHEDULED');
  const past = interviews.filter((iv) => iv.status !== 'SCHEDULED');
  const pendingFeedback = past.filter((iv) => iv.feedbacks.length === 0);

  return (
    <div className="space-y-5 animate-slide-up">
      {/* Summary strip */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: 'Upcoming', value: upcoming.length, color: 'text-blue-600 bg-blue-50', icon: <Calendar size={18} /> },
          { label: 'Pending Feedback', value: pendingFeedback.length, color: 'text-amber-600 bg-amber-50', icon: <FileText size={18} /> },
          { label: 'Completed this month', value: past.filter((iv) => iv.feedbacks.length > 0).length, color: 'text-emerald-600 bg-emerald-50', icon: <CheckCircle size={18} /> },
        ].map((s) => (
          <div key={s.label} className="card p-5 flex items-center gap-4">
            <div className={cn('p-2.5 rounded-xl', s.color)}>{s.icon}</div>
            <div>
              <p className="text-2xl font-bold text-slate-900 dark:text-white">{s.value}</p>
              <p className="text-xs text-slate-500">{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Pending feedback alert */}
      {pendingFeedback.length > 0 && (
        <div className="p-4 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-xl flex items-start gap-3">
          <AlertCircle size={16} className="text-amber-600 mt-0.5 shrink-0" />
          <div>
            <p className="text-sm font-semibold text-amber-800 dark:text-amber-300">Feedback needed</p>
            <p className="text-xs text-amber-700 dark:text-amber-400 mt-0.5">
              You have {pendingFeedback.length} completed interview{pendingFeedback.length > 1 ? 's' : ''} awaiting your feedback.
            </p>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl w-fit">
        {(['upcoming', 'past'] as const).map((tab) => (
          <button key={tab} onClick={() => setActiveTab(tab)}
            className={cn('px-4 py-1.5 rounded-lg text-sm font-medium transition-colors capitalize',
              activeTab === tab ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm' : 'text-slate-500 hover:text-slate-700')}>
            {tab}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16 text-slate-400">
          <Loader2 size={22} className="animate-spin mr-2" /> Loading interviews…
        </div>
      ) : (
        <div className="space-y-3">
          {(activeTab === 'upcoming' ? upcoming : past).map((iv) => {
            const candidate = iv.application?.candidate;
            const name = candidate ? `${candidate.firstName} ${candidate.lastName}` : 'Unknown';
            const dt = new Date(iv.scheduledAt);
            const dateStr = dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
            const timeStr = dt.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
            const hasFeedback = iv.feedbacks.length > 0;
            return (
              <div key={iv.id} className={cn('card p-5', iv.status === 'SCHEDULED' ? 'border-l-4 border-l-blue-400' : hasFeedback ? 'opacity-70' : 'border-l-4 border-l-amber-400')}>
                <div className="flex items-start justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-semibold text-slate-900 dark:text-white">{name}</p>
                      <span className="text-xs bg-slate-100 dark:bg-slate-700 text-slate-500 px-2 py-0.5 rounded">{iv.type.replace(/_/g, ' ')}</span>
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5">{iv.application?.job?.title ?? '—'}</p>
                    <div className="flex items-center gap-4 mt-3 text-xs text-slate-600 dark:text-slate-300">
                      <span className="flex items-center gap-1"><Calendar size={12} /> {dateStr}</span>
                      <span className="flex items-center gap-1"><Clock size={12} /> {timeStr} · {iv.duration} min</span>
                      {iv.location && <span>{iv.location}</span>}
                    </div>
                  </div>
                  <div className="flex gap-2 items-center">
                    <Link href={`/interviewer/interviews/${iv.id}`}
                      className="flex items-center gap-1 text-xs text-primary-600 hover:underline font-medium">
                      <BookOpen size={11} /> View Brief
                    </Link>
                    {iv.status === 'SCHEDULED' && iv.meetingUrl && (
                      <a href={iv.meetingUrl} target="_blank" rel="noreferrer"
                        className="btn-primary text-xs flex items-center gap-1.5">
                        <Video size={12} /> Join
                      </a>
                    )}
                    {(iv.status === 'COMPLETED' || iv.status === 'SCHEDULED') && !hasFeedback && (
                      <Link href={`/interviewer/feedback`}
                        className="px-3 py-1.5 text-xs font-medium bg-amber-500 hover:bg-amber-600 text-white rounded-lg transition-colors flex items-center gap-1">
                        <FileText size={12} /> Submit Feedback
                      </Link>
                    )}
                    {hasFeedback && (
                      <span className="inline-flex items-center gap-1 text-xs text-emerald-600 font-medium">
                        <CheckCircle size={12} /> Feedback submitted
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
          {(activeTab === 'upcoming' ? upcoming : past).length === 0 && (
            <div className="card p-10 text-center text-slate-400 text-sm">No {activeTab} interviews.</div>
          )}
        </div>
      )}
    </div>
  );
}
