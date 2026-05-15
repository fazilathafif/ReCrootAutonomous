'use client';

import { useState, useEffect, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowLeft, Calendar, Clock, Video, MapPin, Star, Users, Phone,
  CheckCircle, AlertCircle, Loader2, ExternalLink, FileText, XCircle,
  RefreshCw, User, Briefcase, BookOpen, ChevronRight, Download,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { interviewsApi } from '@/lib/api';

const API_BASE = (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4001/api').replace('/api', '');

const TYPE_COLORS: Record<string, string> = {
  TECHNICAL:    'bg-primary-100 text-primary-700',
  PANEL:        'bg-primary-100 text-primary-700',
  BEHAVIORAL:   'bg-emerald-100 text-emerald-700',
  PHONE_SCREEN: 'bg-blue-100 text-blue-700',
  VIDEO:        'bg-cyan-100 text-cyan-700',
  ONSITE:       'bg-purple-100 text-purple-700',
};

const STATUS_COLORS: Record<string, string> = {
  SCHEDULED:             'bg-blue-100 text-blue-700',
  RESCHEDULE_REQUESTED:  'bg-amber-100 text-amber-700',
  COMPLETED:             'bg-emerald-100 text-emerald-700',
  DECLINED:              'bg-red-100 text-red-700',
  CANCELLED:             'bg-slate-100 text-slate-500',
  NO_SHOW:               'bg-red-100 text-red-700',
};

const SCORE_LABELS = ['', 'Poor', 'Below Avg', 'Average', 'Good', 'Excellent'];

interface Brief {
  candidateSummary?: string;
  strengthsToValidate?: string[];
  gapsToProbe?: string[];
  suggestedQuestions?: { area: string; question: string; whatToLookFor: string }[];
  redFlags?: string[];
  evaluationRubric?: { dimension: string; weight: number; description: string }[];
}

interface InterviewDetail {
  id: string;
  type: string;
  scheduledAt: string;
  duration: number;
  location?: string;
  meetingUrl?: string;
  status: string;
  stageIndex?: number;
  stageName?: string;
  briefingData?: Brief;
  feedbacks: { id: string; overallScore: number; recommendation: string; strengths?: string; concerns?: string }[];
  interviewers: { id: string; firstName: string; lastName: string; email: string }[];
  application: {
    candidate: {
      id: string; firstName: string; lastName: string; email: string;
      phone?: string; linkedinUrl?: string; portfolioUrl?: string; resumeUrl?: string;
      skills: string[]; yearsOfExp?: number; currentTitle?: string; currentCompany?: string;
      aiScore?: number; expectedSalary?: number;
    };
    job: { title: string; department?: string; location?: string };
  };
}

function BriefCard({ brief }: { brief: Brief }) {
  return (
    <div className="space-y-4">
      {brief.candidateSummary && (
        <p className="text-sm text-slate-600 dark:text-slate-300 italic leading-relaxed">
          {brief.candidateSummary}
        </p>
      )}

      {(brief.strengthsToValidate ?? []).length > 0 && (
        <div>
          <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 uppercase tracking-wide mb-1.5">Strengths to Validate</p>
          <ul className="space-y-1">
            {brief.strengthsToValidate!.map((s, i) => (
              <li key={i} className="flex items-start gap-2 text-sm text-slate-700 dark:text-slate-300">
                <CheckCircle size={13} className="text-emerald-500 mt-0.5 shrink-0" /> {s}
              </li>
            ))}
          </ul>
        </div>
      )}

      {(brief.gapsToProbe ?? []).length > 0 && (
        <div>
          <p className="text-xs font-semibold text-amber-700 dark:text-amber-400 uppercase tracking-wide mb-1.5">Gaps to Probe</p>
          <ul className="space-y-1">
            {brief.gapsToProbe!.map((g, i) => (
              <li key={i} className="flex items-start gap-2 text-sm text-slate-700 dark:text-slate-300">
                <span className="text-amber-500 font-bold mt-0.5 shrink-0">?</span> {g}
              </li>
            ))}
          </ul>
        </div>
      )}

      {(brief.suggestedQuestions ?? []).length > 0 && (
        <div>
          <p className="text-xs font-semibold text-primary-700 dark:text-primary-400 uppercase tracking-wide mb-2">Suggested Questions</p>
          <div className="space-y-3">
            {brief.suggestedQuestions!.map((q, i) => (
              <div key={i} className="border border-slate-200 dark:border-slate-700 rounded-lg p-3 space-y-1">
                <span className="text-xs font-semibold text-primary-600 bg-primary-50 dark:bg-primary-900/30 px-2 py-0.5 rounded">{q.area}</span>
                <p className="text-sm text-slate-800 dark:text-slate-200 font-medium">&ldquo;{q.question}&rdquo;</p>
                {q.whatToLookFor && (
                  <p className="text-xs text-slate-500 flex items-start gap-1">
                    <ChevronRight size={11} className="mt-0.5 shrink-0" /> {q.whatToLookFor}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {(brief.redFlags ?? []).length > 0 && (
        <div>
          <p className="text-xs font-semibold text-red-600 dark:text-red-400 uppercase tracking-wide mb-1.5">Red Flags</p>
          <ul className="space-y-1">
            {brief.redFlags!.map((r, i) => (
              <li key={i} className="flex items-start gap-2 text-sm text-slate-700 dark:text-slate-300">
                <AlertCircle size={13} className="text-red-500 mt-0.5 shrink-0" /> {r}
              </li>
            ))}
          </ul>
        </div>
      )}

      {(brief.evaluationRubric ?? []).length > 0 && (
        <div>
          <p className="text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wide mb-2">Evaluation Rubric</p>
          <div className="space-y-2">
            {brief.evaluationRubric!.map((r, i) => (
              <div key={i} className="flex items-start gap-3 p-2.5 bg-slate-50 dark:bg-slate-800/50 rounded-lg">
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">{r.dimension}</span>
                    <span className="text-xs text-slate-500">weight {Math.round((r.weight ?? 0) * 100)}%</span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">{r.description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default function InterviewDetailPage() {
  const { interviewId } = useParams<{ interviewId: string }>();
  const router = useRouter();
  const [interview, setInterview] = useState<InterviewDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Reschedule form
  const [rescheduleOpen, setRescheduleOpen] = useState(false);
  const [rescheduleReason, setRescheduleReason] = useState('');
  const [preferredTimes, setPreferredTimes] = useState<string[]>(['']);
  const [rescheduleLoading, setRescheduleLoading] = useState(false);
  const [rescheduleSuccess, setRescheduleSuccess] = useState(false);
  const [rescheduleError, setRescheduleError] = useState<string | null>(null);

  // Decline form
  const [declineOpen, setDeclineOpen] = useState(false);
  const [declineReason, setDeclineReason] = useState('');
  const [declineLoading, setDeclineLoading] = useState(false);
  const [declineSuccess, setDeclineSuccess] = useState(false);
  const [declineError, setDeclineError] = useState<string | null>(null);

  // Feedback form
  const [feedbackScores, setFeedbackScores] = useState<Record<string, number>>({});
  const [feedbackRec, setFeedbackRec] = useState('YES');
  const [feedbackNotes, setFeedbackNotes] = useState('');
  const [feedbackLoading, setFeedbackLoading] = useState(false);
  const [feedbackSuccess, setFeedbackSuccess] = useState(false);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await interviewsApi.get(interviewId);
      setInterview(data.interview);
    } catch {
      setError('Interview not found or access denied.');
    } finally {
      setLoading(false);
    }
  }, [interviewId]);

  useEffect(() => { load(); }, [load]);

  const handleReschedule = async () => {
    if (rescheduleReason.trim().length < 10) {
      setRescheduleError('Please provide a reason (at least 10 characters).');
      return;
    }
    setRescheduleLoading(true);
    setRescheduleError(null);
    try {
      const times = preferredTimes.filter((t) => t.trim());
      await interviewsApi.interviewerRescheduleRequest(interviewId, {
        reason: rescheduleReason,
        ...(times.length > 0 ? { preferredTimes: times } : {}),
      });
      setRescheduleSuccess(true);
      setRescheduleOpen(false);
      load();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
      setRescheduleError(msg ?? 'Failed to submit reschedule request.');
    } finally {
      setRescheduleLoading(false);
    }
  };

  const handleDecline = async () => {
    if (declineReason.trim().length < 10) {
      setDeclineError('Please provide a reason (at least 10 characters).');
      return;
    }
    setDeclineLoading(true);
    setDeclineError(null);
    try {
      await interviewsApi.decline(interviewId, { reason: declineReason });
      setDeclineSuccess(true);
      setDeclineOpen(false);
      load();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
      setDeclineError(msg ?? 'Failed to decline interview.');
    } finally {
      setDeclineLoading(false);
    }
  };

  const handleFeedback = async () => {
    const skillNames = ['Technical Skills', 'Communication', 'Problem Solving', 'Culture Fit'];
    const avgScore = skillNames.reduce((sum, s) => sum + (feedbackScores[s] ?? 0), 0) / skillNames.length;
    if (avgScore === 0) { setFeedbackError('Please rate at least one skill.'); return; }
    setFeedbackLoading(true);
    setFeedbackError(null);
    try {
      await interviewsApi.submitFeedback(interviewId, {
        recommendation: feedbackRec,
        overallScore: Math.round(avgScore) || 3,
        skillScores: feedbackScores,
        notes: feedbackNotes || undefined,
      });
      setFeedbackSuccess(true);
      load();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
      setFeedbackError(msg ?? 'Failed to submit feedback.');
    } finally {
      setFeedbackLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64 text-slate-400">
        <Loader2 size={24} className="animate-spin mr-2" /> Loading…
      </div>
    );
  }

  if (error || !interview) {
    return (
      <div className="card p-10 text-center space-y-3">
        <AlertCircle size={32} className="text-red-400 mx-auto" />
        <p className="text-slate-500">{error ?? 'Interview not found.'}</p>
        <button onClick={() => router.back()} className="btn-secondary text-sm">← Go back</button>
      </div>
    );
  }

  const { application: { candidate, job }, briefingData, feedbacks } = interview;
  const hasFeedback = feedbacks.length > 0;
  const isScheduled = interview.status === 'SCHEDULED';
  const isCompleted = interview.status === 'COMPLETED';
  const isActioned = declineSuccess || rescheduleSuccess || interview.status === 'DECLINED' || interview.status === 'RESCHEDULE_REQUESTED';

  const dt = new Date(interview.scheduledAt);
  const dateStr = dt.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
  const timeStr = dt.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });

  return (
    <div className="max-w-4xl mx-auto space-y-5 animate-slide-up">
      {/* Back + Header */}
      <div className="flex items-start justify-between">
        <button onClick={() => router.back()} className="flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 transition-colors">
          <ArrowLeft size={14} /> Back to Interviews
        </button>
      </div>

      <div className="card p-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 flex-wrap mb-1">
              <span className={cn('badge text-xs', TYPE_COLORS[interview.type] ?? 'bg-slate-100 text-slate-600')}>
                {(interview.stageName ?? interview.type).replace(/_/g, ' ')}
              </span>
              <span className={cn('badge text-xs', STATUS_COLORS[interview.status] ?? 'bg-slate-100 text-slate-500')}>
                {interview.status.replace(/_/g, ' ')}
              </span>
            </div>
            <h1 className="text-lg font-bold text-slate-900 dark:text-white">
              {candidate.firstName} {candidate.lastName}
            </h1>
            <p className="text-sm text-slate-500">{job.title}{job.department ? ` · ${job.department}` : ''}</p>
          </div>
          <div className="text-right text-sm text-slate-500 shrink-0">
            <p className="flex items-center gap-1 justify-end"><Calendar size={13} /> {dateStr}</p>
            <p className="flex items-center gap-1 justify-end"><Clock size={13} /> {timeStr} · {interview.duration} min</p>
            {interview.location && <p className="flex items-center gap-1 justify-end"><MapPin size={13} /> {interview.location}</p>}
          </div>
        </div>

        {/* Action bar */}
        {(isScheduled || isCompleted) && !isActioned && (
          <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 dark:border-slate-700 pt-4">
            {interview.meetingUrl && isScheduled && (
              <a href={interview.meetingUrl} target="_blank" rel="noreferrer"
                className="btn-primary text-xs flex items-center gap-1.5">
                <Video size={12} /> Join Meeting
              </a>
            )}
            {isScheduled && (
              <>
                <button onClick={() => { setRescheduleOpen((o) => !o); setDeclineOpen(false); }}
                  className={cn('btn-secondary text-xs flex items-center gap-1.5', rescheduleOpen && 'bg-amber-50 border-amber-300 text-amber-700')}>
                  <RefreshCw size={12} /> Request Reschedule
                </button>
                <button onClick={() => { setDeclineOpen((o) => !o); setRescheduleOpen(false); }}
                  className={cn('btn-secondary text-xs flex items-center gap-1.5 border-red-200 text-red-600 hover:bg-red-50', declineOpen && 'bg-red-50 border-red-300')}>
                  <XCircle size={12} /> Decline Interview
                </button>
              </>
            )}
          </div>
        )}

        {/* Status banners */}
        {(declineSuccess || interview.status === 'DECLINED') && (
          <div className="mt-3 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg text-sm text-red-700 dark:text-red-300 flex items-center gap-2">
            <XCircle size={14} /> Interview declined. The system is reassigning to another interviewer.
          </div>
        )}
        {(rescheduleSuccess || interview.status === 'RESCHEDULE_REQUESTED') && (
          <div className="mt-3 p-3 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg text-sm text-amber-700 dark:text-amber-300 flex items-center gap-2">
            <RefreshCw size={14} /> Reschedule request submitted. HR Admin has been notified.
          </div>
        )}

        {/* Reschedule form */}
        {rescheduleOpen && isScheduled && (
          <div className="mt-4 border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-900/20 rounded-xl p-4 space-y-3">
            <p className="text-sm font-semibold text-amber-800 dark:text-amber-300">Request Reschedule</p>
            <div>
              <label className="text-xs text-slate-600 dark:text-slate-400 mb-1 block">Reason <span className="text-red-500">*</span></label>
              <textarea value={rescheduleReason} onChange={(e) => setRescheduleReason(e.target.value)}
                className={cn('input h-20 resize-none text-sm', rescheduleError && 'border-red-400')}
                placeholder="Please explain why you need to reschedule (min 10 chars)…" />
            </div>
            <div>
              <label className="text-xs text-slate-600 dark:text-slate-400 mb-1 block">Preferred times (optional)</label>
              {preferredTimes.map((t, idx) => (
                <div key={idx} className="flex gap-2 mb-1.5">
                  <input type="datetime-local" value={t} onChange={(e) => setPreferredTimes((arr) => arr.map((v, i) => i === idx ? e.target.value : v))}
                    className="input text-sm flex-1" />
                  {preferredTimes.length > 1 && (
                    <button onClick={() => setPreferredTimes((arr) => arr.filter((_, i) => i !== idx))}
                      className="text-xs text-red-500 hover:text-red-700 px-2">Remove</button>
                  )}
                </div>
              ))}
              {preferredTimes.length < 3 && (
                <button onClick={() => setPreferredTimes((arr) => [...arr, ''])}
                  className="text-xs text-primary-600 hover:underline">+ Add time</button>
              )}
            </div>
            {rescheduleError && <p className="text-xs text-red-600">{rescheduleError}</p>}
            <div className="flex gap-2">
              <button onClick={handleReschedule} disabled={rescheduleLoading}
                className="btn-primary text-xs flex items-center gap-1.5">
                {rescheduleLoading && <Loader2 size={12} className="animate-spin" />} Submit Request
              </button>
              <button onClick={() => setRescheduleOpen(false)} className="btn-secondary text-xs">Cancel</button>
            </div>
          </div>
        )}

        {/* Decline form */}
        {declineOpen && isScheduled && (
          <div className="mt-4 border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-900/20 rounded-xl p-4 space-y-3">
            <div className="flex items-start gap-2 text-amber-700 dark:text-amber-300">
              <AlertCircle size={15} className="mt-0.5 shrink-0" />
              <p className="text-sm">Declining will automatically reassign this interview to another available interviewer.</p>
            </div>
            <div>
              <label className="text-xs text-slate-600 dark:text-slate-400 mb-1 block">Reason <span className="text-red-500">*</span></label>
              <textarea value={declineReason} onChange={(e) => setDeclineReason(e.target.value)}
                className={cn('input h-20 resize-none text-sm', declineError && 'border-red-400')}
                placeholder="Please explain why you are unable to conduct this interview (min 10 chars)…" />
            </div>
            {declineError && <p className="text-xs text-red-600">{declineError}</p>}
            <div className="flex gap-2">
              <button onClick={handleDecline} disabled={declineLoading}
                className="px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white text-xs font-medium rounded-lg flex items-center gap-1.5">
                {declineLoading && <Loader2 size={12} className="animate-spin" />} Confirm Decline
              </button>
              <button onClick={() => setDeclineOpen(false)} className="btn-secondary text-xs">Cancel</button>
            </div>
          </div>
        )}
      </div>

      {/* Main content: Candidate Profile + Interview Brief */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Candidate Profile */}
        <div className="card p-5 space-y-4">
          <h2 className="text-sm font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-2">
            <User size={14} className="text-primary-500" /> Candidate Profile
          </h2>
          <div className="flex items-start gap-3">
            <div className="w-12 h-12 rounded-full bg-primary-100 text-primary-700 flex items-center justify-center text-base font-bold shrink-0">
              {candidate.firstName[0]}{candidate.lastName[0]}
            </div>
            <div>
              <p className="font-semibold text-slate-900 dark:text-white">
                {candidate.firstName} {candidate.lastName}
                {candidate.aiScore != null && (
                  <span className="ml-2 text-xs font-normal text-primary-600 bg-primary-50 px-1.5 py-0.5 rounded">
                    Score {candidate.aiScore.toFixed(0)}
                  </span>
                )}
              </p>
              {candidate.currentTitle && (
                <p className="text-sm text-slate-500 flex items-center gap-1">
                  <Briefcase size={11} className="shrink-0" />
                  {candidate.currentTitle}{candidate.currentCompany ? ` @ ${candidate.currentCompany}` : ''}
                </p>
              )}
              {candidate.yearsOfExp != null && (
                <p className="text-xs text-slate-400">{candidate.yearsOfExp} years experience</p>
              )}
            </div>
          </div>

          <div className="space-y-1.5 text-sm border-t border-slate-100 dark:border-slate-700 pt-3">
            <p className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
              <span className="text-slate-400 text-xs w-4">✉</span> {candidate.email}
            </p>
            {candidate.phone && (
              <p className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                <Phone size={12} className="text-slate-400 shrink-0" /> {candidate.phone}
              </p>
            )}
            <div className="flex flex-wrap gap-3 pt-1">
              {candidate.linkedinUrl && (
                <a href={candidate.linkedinUrl} target="_blank" rel="noreferrer"
                  className="text-xs text-blue-600 hover:underline flex items-center gap-1">
                  <ExternalLink size={10} /> LinkedIn
                </a>
              )}
              {candidate.portfolioUrl && (
                <a href={candidate.portfolioUrl} target="_blank" rel="noreferrer"
                  className="text-xs text-blue-600 hover:underline flex items-center gap-1">
                  <ExternalLink size={10} /> Portfolio
                </a>
              )}
              {candidate.resumeUrl && (
                <a href={`${API_BASE}${candidate.resumeUrl}`} target="_blank" rel="noreferrer"
                  className="text-xs text-primary-600 hover:underline font-medium flex items-center gap-1">
                  <Download size={10} /> Download CV
                </a>
              )}
            </div>
          </div>

          {candidate.skills.length > 0 && (
            <div className="border-t border-slate-100 dark:border-slate-700 pt-3">
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">Skills</p>
              <div className="flex flex-wrap gap-1.5">
                {candidate.skills.map((s) => (
                  <span key={s} className="px-2 py-0.5 bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 text-xs rounded-md">{s}</span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Interview Brief */}
        <div className="card p-5">
          <h2 className="text-sm font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-2 mb-4">
            <BookOpen size={14} className="text-primary-500" /> Interview Brief
          </h2>
          {briefingData ? (
            <BriefCard brief={briefingData} />
          ) : (
            <div className="flex flex-col items-center justify-center py-8 text-slate-400 text-sm text-center gap-2">
              <FileText size={24} className="opacity-40" />
              <p>Brief not yet available for this interview.</p>
              <p className="text-xs">It will appear here once the AI generates it.</p>
            </div>
          )}
        </div>
      </div>

      {/* Feedback section — only when COMPLETED and no feedback yet */}
      {isCompleted && !hasFeedback && !feedbackSuccess && (
        <div className="card p-5">
          <h2 className="text-sm font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-2 mb-4">
            <Star size={14} className="text-amber-500" /> Submit Feedback
          </h2>
          <div className="space-y-4">
            {['Technical Skills', 'Communication', 'Problem Solving', 'Culture Fit'].map((skill) => (
              <div key={skill}>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-sm font-medium text-slate-700 dark:text-slate-300">{skill}</label>
                  <span className="text-xs text-slate-500">{SCORE_LABELS[feedbackScores[skill] ?? 0] || 'Not rated'}</span>
                </div>
                <div className="flex gap-1">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button key={n} onClick={() => setFeedbackScores((s) => ({ ...s, [skill]: n }))}
                      className={cn('flex-1 py-2 rounded-lg text-sm font-medium transition-colors',
                        (feedbackScores[skill] ?? 0) >= n
                          ? 'bg-primary-500 text-white'
                          : 'bg-slate-100 dark:bg-slate-700 text-slate-500 hover:bg-primary-100')}>
                      {n}
                    </button>
                  ))}
                </div>
              </div>
            ))}
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Overall Recommendation</label>
              <select value={feedbackRec} onChange={(e) => setFeedbackRec(e.target.value)} className="input">
                <option value="STRONG_YES">Strong Yes</option>
                <option value="YES">Yes</option>
                <option value="NEUTRAL">Neutral</option>
                <option value="NO">No</option>
                <option value="STRONG_NO">Strong No</option>
              </select>
            </div>
            <textarea value={feedbackNotes} onChange={(e) => setFeedbackNotes(e.target.value)}
              className="input h-24 resize-none" placeholder="Notes, strengths, concerns…" />
            {feedbackError && <p className="text-xs text-red-600">{feedbackError}</p>}
            <div className="flex gap-2 justify-end">
              <button onClick={handleFeedback} disabled={feedbackLoading}
                className="btn-primary flex items-center gap-1.5">
                {feedbackLoading && <Loader2 size={14} className="animate-spin" />} Submit Feedback
              </button>
            </div>
          </div>
        </div>
      )}

      {(feedbackSuccess || (isCompleted && hasFeedback)) && (
        <div className="card p-5 flex items-center gap-3 text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-900/20 border-emerald-200 dark:border-emerald-800">
          <CheckCircle size={18} className="shrink-0" />
          <div>
            <p className="font-semibold text-sm">Feedback submitted</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">Thank you — your feedback has been recorded.</p>
          </div>
        </div>
      )}
    </div>
  );
}
