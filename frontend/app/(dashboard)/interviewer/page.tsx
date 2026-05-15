'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { Calendar, CheckSquare, Clock, Star, Video, Phone, Users, Loader2, BookOpen } from 'lucide-react';
import { cn } from '@/lib/utils';
import { interviewsApi } from '@/lib/api';

const INTERVIEW_TYPE_ICONS: Record<string, React.ReactNode> = {
  TECHNICAL: <Star size={14} />,
  PANEL: <Users size={14} />,
  BEHAVIORAL: <CheckSquare size={14} />,
  PHONE_SCREEN: <Phone size={14} />,
  VIDEO: <Video size={14} />,
};

const TYPE_COLORS: Record<string, string> = {
  TECHNICAL: 'bg-primary-100 text-primary-700',
  PANEL: 'bg-primary-100 text-primary-700',
  BEHAVIORAL: 'bg-emerald-100 text-emerald-700',
  PHONE_SCREEN: 'bg-blue-100 text-blue-700',
  VIDEO: 'bg-cyan-100 text-cyan-700',
};

const SCORE_LABELS = ['', 'Poor', 'Below Avg', 'Average', 'Good', 'Excellent'];

interface Interview {
  id: string;
  type: string;
  scheduledAt: string;
  duration: number;
  meetingUrl?: string;
  status: string;
  feedbacks: { id: string }[];
  application: {
    candidate: { firstName: string; lastName: string };
    job: { title: string };
  };
}

export default function InterviewerDashboard() {
  const [interviews, setInterviews] = useState<Interview[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedbackOpen, setFeedbackOpen] = useState<string | null>(null);
  const [scores, setScores] = useState<Record<string, number>>({});

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await interviewsApi.list();
      setInterviews(data.interviews ?? []);
    } catch { /* silently fail */ }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const todayStr = new Date().toISOString().slice(0, 10);
  const todayInterviews = interviews.filter(
    (iv) => iv.scheduledAt.slice(0, 10) === todayStr && iv.status === 'SCHEDULED'
  );
  const pendingFeedback = interviews.filter(
    (iv) => iv.status === 'COMPLETED' && iv.feedbacks.length === 0
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64 text-slate-400">
        <Loader2 size={24} className="animate-spin mr-2" /> Loading…
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-slide-up">
      {/* Today's Schedule */}
      <div className="card p-6">
        <h2 className="font-semibold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
          <Calendar size={16} className="text-primary-500" /> Today&apos;s Interviews ({todayInterviews.length})
        </h2>
        {todayInterviews.length === 0 ? (
          <p className="text-sm text-slate-400 text-center py-4">No interviews scheduled for today.</p>
        ) : (
          <div className="space-y-3">
            {todayInterviews.map((interview) => {
              const dt = new Date(interview.scheduledAt);
              const timeStr = dt.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
              const candidate = interview.application?.candidate;
              const name = candidate ? `${candidate.firstName} ${candidate.lastName}` : 'Unknown';
              return (
                <div key={interview.id} className="flex items-center gap-4 p-4 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-primary-200 dark:hover:border-primary-700 transition-colors">
                  <div className="text-center min-w-[60px]">
                    <p className="text-base font-bold text-slate-900 dark:text-white">{timeStr}</p>
                    <p className="text-xs text-slate-400">{interview.duration}m</p>
                  </div>
                  <div className="w-px h-10 bg-slate-200 dark:bg-slate-700" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">{name}</p>
                    <p className="text-xs text-slate-500">{interview.application?.job?.title ?? '—'}</p>
                  </div>
                  <span className={cn('badge flex items-center gap-1', TYPE_COLORS[interview.type] ?? 'bg-slate-100 text-slate-600')}>
                    {INTERVIEW_TYPE_ICONS[interview.type]} {interview.type.replace(/_/g, ' ')}
                  </span>
                  <div className="flex items-center gap-2">
                    <Link href={`/interviewer/interviews/${interview.id}`}
                      className="flex items-center gap-1 text-xs text-primary-600 hover:underline font-medium">
                      <BookOpen size={11} /> View Brief
                    </Link>
                    {interview.meetingUrl && (
                      <a
                        href={interview.meetingUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-primary text-xs py-1.5"
                      >
                        <Video size={12} /> Join
                      </a>
                    )}
                    <button
                      onClick={() => setFeedbackOpen(interview.id)}
                      className="btn-secondary text-xs py-1.5"
                    >
                      Feedback
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Pending Feedback */}
      {pendingFeedback.length > 0 && (
        <div className="card p-6 border-l-4 border-l-amber-400">
          <h2 className="font-semibold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
            <Clock size={16} className="text-amber-500" /> Pending Feedback ({pendingFeedback.length})
          </h2>
          <div className="space-y-3">
            {pendingFeedback.map((item) => {
              const candidate = item.application?.candidate;
              const name = candidate ? `${candidate.firstName} ${candidate.lastName}` : 'Unknown';
              const dt = new Date(item.scheduledAt);
              const daysAgo = Math.floor((Date.now() - dt.getTime()) / 86400000);
              return (
                <div key={item.id} className="flex items-center justify-between p-3 rounded-xl bg-amber-50 dark:bg-amber-900/20">
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">{name}</p>
                    <p className="text-xs text-slate-500">
                      {item.application?.job?.title ?? '—'} · {item.type.replace(/_/g, ' ')} · {daysAgo}d ago
                    </p>
                  </div>
                  <button
                    onClick={() => setFeedbackOpen(item.id)}
                    className="btn-primary text-xs"
                  >
                    Submit Feedback
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Feedback Modal */}
      {feedbackOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={() => setFeedbackOpen(null)}>
          <div className="card p-6 w-full max-w-lg" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-bold text-slate-900 dark:text-white mb-4 text-lg">Interview Feedback</h3>
            <div className="space-y-4">
              {['Technical Skills', 'Communication', 'Problem Solving', 'Culture Fit'].map((skill) => (
                <div key={skill}>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-sm font-medium text-slate-700 dark:text-slate-300">{skill}</label>
                    <span className="text-xs text-slate-500">{SCORE_LABELS[scores[skill] || 0] || 'Not rated'}</span>
                  </div>
                  <div className="flex gap-1">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        onClick={() => setScores((s) => ({ ...s, [skill]: n }))}
                        className={cn('flex-1 py-2 rounded-lg text-sm font-medium transition-colors', (scores[skill] || 0) >= n ? 'bg-primary-500 text-white' : 'bg-slate-100 dark:bg-slate-700 text-slate-500 hover:bg-primary-100')}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Overall Recommendation</label>
                <select className="input">
                  <option>Strong Yes</option>
                  <option>Yes</option>
                  <option>Neutral</option>
                  <option>No</option>
                  <option>Strong No</option>
                </select>
              </div>
              <textarea className="input h-24 resize-none" placeholder="Notes, strengths, concerns…" />
              <div className="flex gap-2 justify-end">
                <button onClick={() => setFeedbackOpen(null)} className="btn-secondary">Cancel</button>
                <button onClick={() => setFeedbackOpen(null)} className="btn-primary">Submit Feedback</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
