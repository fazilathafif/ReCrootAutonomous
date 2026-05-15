'use client';

import { useState, useEffect } from 'react';
import { Briefcase, FileText, Calendar, Sparkles, ArrowRight, MapPin, Clock, CheckCircle2, XCircle, Loader2, AlertCircle, BookOpen, TrendingUp, X, UserCircle2, ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import { cn, formatSalary } from '@/lib/utils';
import { useAuthStore } from '@/lib/store';
import { jobsApi, applicationsApi, candidatesApi } from '@/lib/api';

// Enrichment keyed by slug
const ENRICHMENT: Record<string, { score: number; minSalary: number; maxSalary: number; type: string }> = {
  'senior-full-stack-engineer': { score: 94, minSalary: 120000, maxSalary: 160000, type: 'Full-time' },
  'frontend-engineer':          { score: 87, minSalary: 100000, maxSalary: 135000, type: 'Full-time' },
  'react-developer-contract':   { score: 81, minSalary: 80000,  maxSalary: 110000, type: 'Contract'  },
  'backend-engineer':           { score: 76, minSalary: 115000, maxSalary: 150000, type: 'Full-time' },
  'ml-engineer':                { score: 68, minSalary: 130000, maxSalary: 175000, type: 'Full-time' },
  'devops-engineer':            { score: 62, minSalary: 105000, maxSalary: 140000, type: 'Full-time' },
  'product-designer':           { score: 55, minSalary: 90000,  maxSalary: 125000, type: 'Full-time' },
};

// ─── Profile completion gate ──────────────────────────────────────────────────

interface ProfileGap { field: string; label: string }

function missingFields(profile: any): ProfileGap[] {
  const gaps: ProfileGap[] = [];
  if (!profile?.phone)        gaps.push({ field: 'phone',        label: 'Phone number'      });
  if (!profile?.location)     gaps.push({ field: 'location',     label: 'Location'          });
  if (!profile?.currentTitle) gaps.push({ field: 'currentTitle', label: 'Current job title' });
  if (!(profile?.skills?.length > 0)) gaps.push({ field: 'skills', label: 'At least one skill' });
  return gaps;
}

function IncompleteProfileModal({ gaps, onClose }: { gaps: ProfileGap[]; onClose: () => void }) {
  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="card p-0 max-w-md w-full animate-slide-up overflow-hidden">
        <div className="bg-gradient-to-r from-primary-800 to-brand-600 p-6 text-white">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center flex-shrink-0">
                <UserCircle2 size={20} />
              </div>
              <div>
                <h2 className="text-lg font-bold">Complete Your Profile First</h2>
                <p className="text-sm text-primary-100 mt-0.5">Required before you can apply</p>
              </div>
            </div>
            <button onClick={onClose} className="text-white/70 hover:text-white transition-colors p-1 flex-shrink-0">
              <X size={18} />
            </button>
          </div>
        </div>
        <div className="p-6 space-y-5">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-red-600 dark:text-red-400 mb-2">Missing required fields</p>
            <ul className="space-y-2">
              {gaps.map((g) => (
                <li key={g.field} className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-300">
                  <span className="w-5 h-5 bg-red-100 dark:bg-red-900/40 rounded-full flex items-center justify-center flex-shrink-0">
                    <X size={10} className="text-red-500" />
                  </span>
                  {g.label}
                </li>
              ))}
            </ul>
          </div>
          <div className="bg-primary-50 dark:bg-primary-900/20 border border-primary-200 dark:border-primary-800 rounded-xl p-4 space-y-2">
            <div className="flex items-center gap-2 text-primary-700 dark:text-primary-300 font-semibold text-sm">
              <ShieldCheck size={15} /> AI screening uses your profile
            </div>
            <p className="text-xs text-primary-700 dark:text-primary-400 leading-relaxed">
              When you apply, an AI agent instantly screens your profile against the job requirements — scoring your strengths, identifying skill gaps, and giving you personalised recommendations.
            </p>
            <p className="text-xs text-primary-600 dark:text-primary-300 font-semibold flex items-center gap-1">
              <Sparkles size={11} /> The more detailed your profile, the better your match score.
            </p>
          </div>
        </div>
        <div className="px-6 pb-6 flex gap-3">
          <Link href="/candidate/profile" className="flex-1 btn-primary justify-center text-sm flex items-center gap-2" onClick={onClose}>
            <UserCircle2 size={14} /> Complete Profile <ArrowRight size={14} />
          </Link>
          <button onClick={onClose} className="flex-1 btn-secondary justify-center text-sm">Not now</button>
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────

interface AiScreening {
  score: number;
  suitable: boolean;
  strengths: string[];
  gaps: string[];
  recommendation: string;
  learningPaths: string[];
}

interface ScreeningModalProps {
  jobTitle: string;
  screening: AiScreening;
  onClose: () => void;
}

function ScreeningModal({ jobTitle, screening, onClose }: ScreeningModalProps) {
  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4 overflow-y-auto">
      <div className="card p-0 max-w-lg w-full animate-slide-up overflow-hidden my-4">
        {/* Header */}
        <div className={cn('p-6 text-white', screening.suitable ? 'bg-gradient-to-r from-emerald-600 to-teal-500' : 'bg-gradient-to-r from-amber-500 to-orange-500')}>
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest opacity-80 mb-1">AI Profile Screening</p>
              <h2 className="text-xl font-bold">{jobTitle}</h2>
              <p className="text-sm opacity-90 mt-1">
                {screening.suitable ? 'Your profile is a strong match!' : 'Here\'s how to strengthen your candidacy'}
              </p>
            </div>
            <button onClick={onClose} className="text-white/70 hover:text-white transition-colors p-1">
              <X size={18} />
            </button>
          </div>
          <div className="mt-4 flex items-center gap-3">
            <div className="bg-white/20 rounded-xl px-4 py-2 text-center">
              <div className="text-2xl font-black">{screening.score}%</div>
              <div className="text-xs opacity-80">Match Score</div>
            </div>
            <div className={cn('flex items-center gap-2 text-sm font-semibold px-3 py-2 rounded-xl', screening.suitable ? 'bg-white/20' : 'bg-white/20')}>
              {screening.suitable ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
              {screening.suitable ? 'Suitable candidate' : 'Gaps identified'}
            </div>
          </div>
        </div>

        <div className="p-6 space-y-5 max-h-[60vh] overflow-y-auto">
          {/* Recommendation */}
          <div className="bg-slate-50 dark:bg-slate-800 rounded-xl p-4">
            <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">{screening.recommendation}</p>
          </div>

          {/* Strengths */}
          {screening.strengths?.length > 0 && (
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 mb-2 flex items-center gap-1.5">
                <CheckCircle2 size={13} /> Strengths
              </h3>
              <ul className="space-y-1.5">
                {screening.strengths.map((s, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm text-slate-700 dark:text-slate-300">
                    <span className="text-emerald-500 mt-0.5 flex-shrink-0">✓</span> {s}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Gaps */}
          {screening.gaps?.length > 0 && (
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400 mb-2 flex items-center gap-1.5">
                <AlertCircle size={13} /> Skill Gaps
              </h3>
              <ul className="space-y-1.5">
                {screening.gaps.map((g, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm text-slate-700 dark:text-slate-300">
                    <span className="text-amber-500 mt-0.5 flex-shrink-0">△</span> {g}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Learning paths */}
          {screening.learningPaths?.length > 0 && (
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-primary-700 dark:text-primary-400 mb-2 flex items-center gap-1.5">
                <BookOpen size={13} /> Recommended Learning
              </h3>
              <ul className="space-y-1.5">
                {screening.learningPaths.map((l, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm text-slate-700 dark:text-slate-300">
                    <span className="text-primary-600 mt-0.5 flex-shrink-0">→</span> {l}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="px-6 pb-6 flex gap-3">
          <Link href="/candidate/applications" className="flex-1 btn-primary justify-center text-sm text-center flex items-center gap-2">
            <FileText size={14} /> View My Applications
          </Link>
          <button onClick={onClose} className="flex-1 btn-secondary justify-center text-sm">Close</button>
        </div>
      </div>
    </div>
  );
}

export default function CandidateDashboard() {
  const { user } = useAuthStore();
  const [jobs, setJobs] = useState<any[]>([]);
  const [applications, setApplications] = useState<any[]>([]);
  const [appliedIds, setAppliedIds] = useState<Set<string>>(new Set());
  const [applying, setApplying] = useState<string | null>(null);
  const [screeningResult, setScreeningResult] = useState<{ jobTitle: string; screening: AiScreening } | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [candidateProfile, setCandidateProfile] = useState<any>(null);
  const [profileGaps, setProfileGaps] = useState<ProfileGap[] | null>(null);

  useEffect(() => {
    Promise.all([
      jobsApi.list({ status: 'PUBLISHED', limit: '5' }),
      applicationsApi.list(),
      candidatesApi.me().catch(() => null),
    ]).then(([jobsRes, appsRes, profileRes]) => {
      const apiJobs: any[] = jobsRes.data.jobs ?? [];
      const apiApps: any[] = appsRes.data.applications ?? [];
      const enriched = apiJobs.map((j: any) => {
        const e = ENRICHMENT[j.slug] ?? {};
        return { ...j, score: e.score ?? 70, minSalary: e.minSalary ?? 0, maxSalary: e.maxSalary ?? 0, jobType: e.type ?? 'Full-time' };
      }).sort((a: any, b: any) => b.score - a.score).slice(0, 3);
      setJobs(enriched);
      setApplications(apiApps);
      setAppliedIds(new Set(apiApps.map((a: any) => a.jobId)));
      setCandidateProfile(profileRes?.data?.candidate ?? null);
    }).catch(() => {});
  }, []);

  async function handleApply(jobId: string, jobTitle: string) {
    const gaps = missingFields(candidateProfile);
    if (gaps.length > 0) {
      setProfileGaps(gaps);
      return;
    }
    setApplying(jobId);
    try {
      const res = await applicationsApi.apply(jobId);
      setAppliedIds(prev => new Set([...prev, jobId]));
      const screening: AiScreening | null = res.data.aiScreening ?? null;
      if (screening) {
        setScreeningResult({ jobTitle, screening });
      } else {
        setToast(`Applied to ${jobTitle}!`);
        setTimeout(() => setToast(null), 4000);
      }
    } catch (err: any) {
      const raw = err?.response?.data?.error;
      const msg = typeof raw === 'string' ? raw : 'Failed to apply. Please try again.';
      setToast(msg);
      setTimeout(() => setToast(null), 4000);
    } finally {
      setApplying(null);
    }
  }

  const STAGE_LABEL: Record<string, string> = {
    APPLIED: 'Applied', PHONE_SCREEN: 'Phone Screen', TECHNICAL_SCREEN: 'Tech Screen',
    FIRST_ROUND: 'First Round', SECOND_ROUND: 'Second Round', FINAL_ROUND: 'Final Round',
    OFFER: 'Offer', HIRED: 'Hired',
  };
  const STAGE_COLOR: Record<string, string> = {
    APPLIED: 'bg-slate-400', PHONE_SCREEN: 'bg-blue-400', TECHNICAL_SCREEN: 'bg-primary-600',
    FIRST_ROUND: 'bg-primary-600', SECOND_ROUND: 'bg-primary-600', FINAL_ROUND: 'bg-fuchsia-500',
    OFFER: 'bg-emerald-500', HIRED: 'bg-emerald-600',
  };

  return (
    <div className="space-y-6 animate-slide-up">
      {/* Welcome */}
      <div className="card p-6 bg-gradient-to-r from-primary-800 to-brand-600 border-0 text-white">
        <div className="flex items-start justify-between">
          <div>
            <h2 className="text-xl font-bold mb-1">Welcome back, {user?.firstName ?? 'there'}!</h2>
            <p className="text-primary-200 text-sm">
              {applications.length > 0
                ? `You have ${applications.length} application${applications.length !== 1 ? 's' : ''} in progress.`
                : 'Browse jobs below and apply to get started.'}
            </p>
            <div className="flex items-center gap-3 mt-4">
              <div className="text-center">
                <div className="text-2xl font-bold">{jobs[0]?.score ?? '—'}%</div>
                <div className="text-xs text-primary-300">Top Match</div>
              </div>
              <div className="w-px h-10 bg-white/20" />
              <div className="text-center">
                <div className="text-2xl font-bold">{jobs.length}</div>
                <div className="text-xs text-primary-300">AI Matches</div>
              </div>
              <div className="w-px h-10 bg-white/20" />
              <div className="text-center">
                <div className="text-2xl font-bold">{applications.length}</div>
                <div className="text-xs text-primary-300">Applications</div>
              </div>
            </div>
          </div>
          <div className="text-6xl opacity-20">🎯</div>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-6">
        {/* AI Job Matches */}
        <div className="col-span-2 card p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <Sparkles size={16} className="text-primary-500" /> AI-Recommended Jobs
            </h2>
            <Link href="/candidate/jobs" className="text-xs text-primary-600 flex items-center gap-1 hover:gap-2 transition-all">
              Browse all <ArrowRight size={12} />
            </Link>
          </div>
          <div className="space-y-3">
            {jobs.length === 0 && (
              <div className="flex items-center justify-center py-8 text-slate-400 text-sm">
                <Loader2 size={16} className="animate-spin mr-2" /> Loading…
              </div>
            )}
            {jobs.map((job: any) => {
              const isApplied = appliedIds.has(job.id);
              const isApplying = applying === job.id;
              return (
                <div key={job.id} className="flex items-center gap-4 p-4 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-primary-200 dark:hover:border-primary-700 hover:bg-primary-50/50 dark:hover:bg-primary-900/10 transition-all">
                  <div className="w-10 h-10 bg-gradient-to-br from-primary-500 to-primary-600 rounded-xl flex items-center justify-center text-white font-bold text-sm flex-shrink-0">
                    R
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-slate-900 dark:text-white text-sm truncate">{job.title}</p>
                    <div className="flex items-center gap-3 text-xs text-slate-500 mt-0.5">
                      <span className="flex items-center gap-1"><MapPin size={10} /> {job.requisition?.department?.name ?? 'Engineering'}</span>
                      <span>{job.jobType}</span>
                      {job.minSalary > 0 && <span>{formatSalary(job.minSalary)} – {formatSalary(job.maxSalary)}</span>}
                    </div>
                  </div>
                  <div className={cn('text-sm font-bold px-2.5 py-1 rounded-full flex-shrink-0', job.score >= 90 ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700')}>
                    {job.score}%
                  </div>
                  {isApplied ? (
                    <span className="text-xs font-medium text-emerald-600 flex items-center gap-1 flex-shrink-0"><CheckCircle2 size={13} /> Applied</span>
                  ) : (
                    <button
                      onClick={() => handleApply(job.id, job.title)}
                      disabled={isApplying}
                      className="btn-primary text-xs py-1.5 flex-shrink-0 flex items-center gap-1.5 disabled:opacity-60"
                    >
                      {isApplying ? <><Loader2 size={11} className="animate-spin" /> Applying…</> : <><TrendingUp size={11} /> Apply</>}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Status panel */}
        <div className="space-y-4">
          {/* My Applications */}
          <div className="card p-5">
            <h2 className="font-semibold text-slate-900 dark:text-white mb-3 flex items-center gap-2 text-sm">
              <FileText size={14} className="text-primary-500" /> My Applications
            </h2>
            {applications.length === 0 ? (
              <p className="text-xs text-slate-400 py-2">No applications yet.</p>
            ) : (
              <div className="space-y-2">
                {applications.slice(0, 3).map((app: any) => (
                  <div key={app.id} className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800">
                    <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">{app.job?.title ?? 'Unknown'}</p>
                    <div className="flex items-center justify-between mt-1">
                      <span className="flex items-center gap-1 text-xs text-slate-400">
                        <span className={cn('w-1.5 h-1.5 rounded-full', STAGE_COLOR[app.stage] ?? 'bg-slate-400')} />
                        {STAGE_LABEL[app.stage] ?? app.stage}
                      </span>
                      <span className="text-xs text-slate-400 capitalize">{app.status.toLowerCase()}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
            <Link href="/candidate/applications" className="text-xs text-primary-600 hover:text-primary-700 mt-2 inline-flex items-center gap-1">
              View all <ArrowRight size={10} />
            </Link>
          </div>

          {/* Quick actions */}
          <div className="card p-5 space-y-2">
            <h2 className="font-semibold text-slate-900 dark:text-white text-sm mb-1">Quick Actions</h2>
            <Link href="/candidate/profile" className="flex items-center gap-2.5 p-2.5 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors text-sm text-slate-700 dark:text-slate-300 group">
              <div className="w-8 h-8 bg-primary-100 dark:bg-primary-900/40 rounded-lg flex items-center justify-center group-hover:bg-primary-200 transition-colors">
                <FileText size={14} className="text-primary-600" />
              </div>
              <span>Upload CV / Update Profile</span>
            </Link>
            <Link href="/candidate/jobs" className="flex items-center gap-2.5 p-2.5 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors text-sm text-slate-700 dark:text-slate-300 group">
              <div className="w-8 h-8 bg-primary-100 dark:bg-primary-900/40 rounded-lg flex items-center justify-center group-hover:bg-primary-200 transition-colors">
                <Briefcase size={14} className="text-primary-600" />
              </div>
              <span>Browse All Jobs</span>
            </Link>
            <Link href="/candidate/assessments" className="flex items-center gap-2.5 p-2.5 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors text-sm text-slate-700 dark:text-slate-300 group">
              <div className="w-8 h-8 bg-amber-100 dark:bg-amber-900/40 rounded-lg flex items-center justify-center group-hover:bg-amber-200 transition-colors">
                <Clock size={14} className="text-amber-600" />
              </div>
              <span>Pending Assessments</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Profile completion gate */}
      {profileGaps && (
        <IncompleteProfileModal gaps={profileGaps} onClose={() => setProfileGaps(null)} />
      )}

      {/* AI Screening modal */}
      {screeningResult && (
        <ScreeningModal
          jobTitle={screeningResult.jobTitle}
          screening={screeningResult.screening}
          onClose={() => setScreeningResult(null)}
        />
      )}

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 animate-slide-up">
          <div className="bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-sm font-medium px-5 py-3 rounded-xl shadow-lg flex items-center gap-3">
            <CheckCircle2 size={16} className="text-emerald-400 dark:text-emerald-600 flex-shrink-0" />
            {toast}
          </div>
        </div>
      )}
    </div>
  );
}
