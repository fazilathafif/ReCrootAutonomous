'use client';

import { useState, useMemo, useEffect } from 'react';
import Link from 'next/link';
import { Search, MapPin, Briefcase, DollarSign, Clock, Sparkles, Bookmark, BookmarkCheck, CheckCircle2, Loader2, AlertCircle, BookOpen, X, UserCircle2, ArrowRight, ShieldCheck, TrendingUp } from 'lucide-react';
import { cn, formatSalary } from '@/lib/utils';
import { applicationsApi, jobsApi, candidatesApi, insightsApi } from '@/lib/api';

// Display-only enrichment keyed by slug (descriptions, tags, scores not stored in DB)
const ENRICHMENT: Record<string, { score: number; tags: string[]; description: string; postedDays: number; company: string; type: string; minSalary: number; maxSalary: number; location: string }> = {
  'senior-full-stack-engineer': { score: 94, tags: ['React', 'Node.js', 'TypeScript', 'PostgreSQL'], description: 'Build and scale the core product platform. You will work across the full stack designing APIs, building React UIs, and maintaining our cloud infrastructure.', postedDays: 2, company: 'Recroot AI', type: 'Full-time', minSalary: 120000, maxSalary: 160000, location: 'Remote' },
  'frontend-engineer':          { score: 87, tags: ['React', 'TypeScript', 'Tailwind CSS'], description: 'Join our product team to craft beautiful, performant user interfaces. Strong eye for design and deep knowledge of React required.', postedDays: 5, company: 'Recroot AI', type: 'Full-time', minSalary: 100000, maxSalary: 135000, location: 'New York, NY' },
  'react-developer-contract':   { score: 81, tags: ['React', 'JavaScript', 'Figma'], description: 'Contract engagement to help build our next-generation dashboard. Flexible hours, high ownership.', postedDays: 3, company: 'Recroot AI', type: 'Contract', minSalary: 80000, maxSalary: 110000, location: 'Remote' },
  'backend-engineer':           { score: 76, tags: ['Node.js', 'Go', 'Kubernetes', 'AWS'], description: 'Design resilient backend services and APIs that power millions of requests. Experience with distributed systems preferred.', postedDays: 7, company: 'Recroot AI', type: 'Full-time', minSalary: 115000, maxSalary: 150000, location: 'San Francisco, CA' },
  'ml-engineer':                { score: 68, tags: ['Python', 'PyTorch', 'LLMs', 'MLOps'], description: 'Work on AI-powered candidate matching and resume analysis. Help shape the future of recruiting with machine learning.', postedDays: 1, company: 'Recroot AI', type: 'Full-time', minSalary: 130000, maxSalary: 175000, location: 'Remote' },
  'devops-engineer':            { score: 62, tags: ['AWS', 'Terraform', 'Docker', 'CI/CD'], description: 'Own our cloud infrastructure and developer tooling. Drive reliability, observability, and deployment velocity.', postedDays: 10, company: 'Recroot AI', type: 'Full-time', minSalary: 105000, maxSalary: 140000, location: 'Austin, TX' },
  'product-designer':           { score: 55, tags: ['Figma', 'User Research', 'Design Systems'], description: 'Shape the visual identity and user experience of Recroot AI. Work closely with engineering and product teams.', postedDays: 4, company: 'Recroot AI', type: 'Full-time', minSalary: 90000, maxSalary: 125000, location: 'Remote' },
};

const TYPE_FILTERS = ['All', 'Full-time', 'Contract', 'Part-time'];

interface AiScreening {
  score: number;
  suitable: boolean;
  strengths: string[];
  gaps: string[];
  recommendation: string;
  learningPaths: string[];
}

function ScreeningModal({ jobTitle, screening, onClose }: { jobTitle: string; screening: AiScreening; onClose: () => void }) {
  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4 overflow-y-auto">
      <div className="card p-0 max-w-lg w-full animate-slide-up overflow-hidden my-4">
        <div className={cn('p-6 text-white', screening.suitable ? 'bg-gradient-to-r from-emerald-600 to-teal-500' : 'bg-gradient-to-r from-amber-500 to-orange-500')}>
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest opacity-80 mb-1">AI Profile Screening</p>
              <h2 className="text-xl font-bold">{jobTitle}</h2>
              <p className="text-sm opacity-90 mt-1">{screening.suitable ? 'Your profile is a strong match!' : "Here's how to strengthen your candidacy"}</p>
            </div>
            <button onClick={onClose} className="text-white/70 hover:text-white transition-colors p-1"><X size={18} /></button>
          </div>
          <div className="mt-4 flex items-center gap-3">
            <div className="bg-white/20 rounded-xl px-4 py-2 text-center">
              <div className="text-2xl font-black">{screening.score}%</div>
              <div className="text-xs opacity-80">Match Score</div>
            </div>
            <div className="flex items-center gap-2 text-sm font-semibold px-3 py-2 rounded-xl bg-white/20">
              {screening.suitable ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
              {screening.suitable ? 'Suitable candidate' : 'Gaps identified'}
            </div>
          </div>
        </div>
        <div className="p-6 space-y-4 max-h-[55vh] overflow-y-auto">
          <div className="bg-slate-50 dark:bg-slate-800 rounded-xl p-4">
            <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">{screening.recommendation}</p>
          </div>
          {screening.strengths?.length > 0 && (
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 mb-2">Strengths</h3>
              <ul className="space-y-1.5">{screening.strengths.map((s, i) => <li key={i} className="flex items-start gap-2 text-sm text-slate-700 dark:text-slate-300"><span className="text-emerald-500 flex-shrink-0">✓</span>{s}</li>)}</ul>
            </div>
          )}
          {screening.gaps?.length > 0 && (
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400 mb-2">Skill Gaps</h3>
              <ul className="space-y-1.5">{screening.gaps.map((g, i) => <li key={i} className="flex items-start gap-2 text-sm text-slate-700 dark:text-slate-300"><span className="text-amber-500 flex-shrink-0">△</span>{g}</li>)}</ul>
            </div>
          )}
          {screening.learningPaths?.length > 0 && (
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-primary-700 dark:text-primary-400 mb-2 flex items-center gap-1.5"><BookOpen size={12} /> Recommended Learning</h3>
              <ul className="space-y-1.5">{screening.learningPaths.map((l, i) => <li key={i} className="flex items-start gap-2 text-sm text-slate-700 dark:text-slate-300"><span className="text-brand-500 flex-shrink-0">→</span>{l}</li>)}</ul>
            </div>
          )}
        </div>
        <div className="px-6 pb-6">
          <button onClick={onClose} className="w-full btn-secondary justify-center">Close</button>
        </div>
      </div>
    </div>
  );
}

// ─── Mandatory profile fields required before applying ───────────────────────

interface ProfileGap { field: string; label: string }

function missingFields(profile: any): ProfileGap[] {
  const gaps: ProfileGap[] = [];
  if (!profile?.phone)        gaps.push({ field: 'phone',        label: 'Phone number'   });
  if (!profile?.location)     gaps.push({ field: 'location',     label: 'Location'       });
  if (!profile?.currentTitle) gaps.push({ field: 'currentTitle', label: 'Current job title' });
  if (!(profile?.skills?.length > 0)) gaps.push({ field: 'skills', label: 'At least one skill' });
  return gaps;
}

function IncompleteProfileModal({ gaps, onClose }: { gaps: ProfileGap[]; onClose: () => void }) {
  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="card p-0 max-w-md w-full animate-slide-up overflow-hidden">
        {/* Header */}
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

        {/* Body */}
        <div className="p-6 space-y-5">
          {/* Missing fields */}
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-red-600 dark:text-red-400 mb-2">
              Missing required fields
            </p>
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

          {/* AI screening callout */}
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

        {/* Footer */}
        <div className="px-6 pb-6 flex gap-3">
          <Link
            href="/candidate/profile"
            className="flex-1 btn-primary justify-center text-sm flex items-center gap-2"
            onClick={onClose}
          >
            <UserCircle2 size={14} /> Complete Profile <ArrowRight size={14} />
          </Link>
          <button onClick={onClose} className="flex-1 btn-secondary justify-center text-sm">
            Not now
          </button>
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────

interface Job {
  id: string;
  slug: string;
  title: string;
  score: number;
  aiReason?: string;
  tags: string[];
  description: string;
  postedDays: number;
  company: string;
  type: string;
  minSalary: number;
  maxSalary: number;
  location: string;
  department: string;
}

export default function CandidateJobsPage() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('All');
  const [locationFilter, setLocationFilter] = useState('');
  const [saved, setSaved] = useState<Set<string>>(new Set());
  const [expanded, setExpanded] = useState<string | null>(null);
  const [appliedIds, setAppliedIds] = useState<Set<string>>(new Set());
  const [applying, setApplying] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [screeningResult, setScreeningResult] = useState<{ jobTitle: string; screening: AiScreening } | null>(null);
  const [candidateProfile, setCandidateProfile] = useState<any>(null);
  const [profileGaps, setProfileGaps] = useState<ProfileGap[] | null>(null);
  const [salaryInsights, setSalaryInsights] = useState<Record<string, { loading: boolean; min?: number; max?: number; median?: number; summary?: string }>>({});

  useEffect(() => {
    async function load() {
      try {
        const [jobsRes, appsRes, profileRes, recsRes] = await Promise.all([
          jobsApi.list({ status: 'PUBLISHED' }),
          applicationsApi.list(),
          candidatesApi.me().catch(() => null),
          candidatesApi.recommendations().catch(() => null),
        ]);
        const apiJobs: any[] = jobsRes.data.jobs ?? [];
        const apiApps: any[] = appsRes.data.applications ?? [];
        const recMap: Record<string, { score: number; reason: string }> = {};
        for (const r of (recsRes?.data?.recommendations ?? [])) {
          recMap[r.jobId] = { score: r.score, reason: r.reason };
        }

        setCandidateProfile(profileRes?.data?.candidate ?? null);
        setAppliedIds(new Set(apiApps.map((a: any) => a.jobId)));

        const mapped: Job[] = apiJobs.map((j: any) => {
          const e = ENRICHMENT[j.slug] ?? {};
          const rec = recMap[j.id];
          return {
            id: j.id,
            slug: j.slug,
            title: j.title,
            score: rec?.score ?? e.score ?? 70,
            aiReason: rec?.reason,
            tags: e.tags ?? [],
            description: e.description ?? j.title,
            postedDays: e.postedDays ?? 0,
            company: e.company ?? 'Recroot AI',
            type: e.type ?? 'Full-time',
            minSalary: e.minSalary ?? 0,
            maxSalary: e.maxSalary ?? 0,
            location: e.location ?? 'Remote',
            department: j.requisition?.department?.name ?? 'Engineering',
          };
        });
        mapped.sort((a, b) => b.score - a.score);
        setJobs(mapped);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const filtered = useMemo(() => {
    return jobs.filter((j) => {
      const matchQ = !query || j.title.toLowerCase().includes(query.toLowerCase()) || j.tags.some(t => t.toLowerCase().includes(query.toLowerCase()));
      const matchT = typeFilter === 'All' || j.type === typeFilter;
      const matchL = !locationFilter || j.location.toLowerCase().includes(locationFilter.toLowerCase());
      return matchQ && matchT && matchL;
    });
  }, [jobs, query, typeFilter, locationFilter]);

  function toggleSave(id: string) {
    setSaved(prev => { const next = new Set(prev); next.has(id) ? next.delete(id) : next.add(id); return next; });
  }

  async function loadSalaryInsight(job: Job) {
    if (salaryInsights[job.id]) return;
    setSalaryInsights(prev => ({ ...prev, [job.id]: { loading: true } }));
    try {
      const { data } = await insightsApi.salary(job.title, job.location);
      const i = data.insight;
      setSalaryInsights(prev => ({ ...prev, [job.id]: { loading: false, min: i.minSalary, max: i.maxSalary, median: i.median, summary: i.summary } }));
    } catch {
      setSalaryInsights(prev => ({ ...prev, [job.id]: { loading: false } }));
    }
  }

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
        setToast(`Applied to ${jobTitle}! You can track your application in My Applications.`);
        setTimeout(() => setToast(null), 5000);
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

  return (
    <div className="space-y-5 animate-slide-up">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">Browse Jobs</h1>
          <p className="text-sm text-slate-500 mt-0.5">{loading ? '…' : filtered.length} open positions · ranked by AI match</p>
        </div>
        <div className="flex items-center gap-2 text-xs text-slate-500 bg-slate-100 dark:bg-slate-800 px-3 py-1.5 rounded-full">
          <Sparkles size={12} className="text-primary-500" /> AI match scores based on your profile
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-56">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            className="input pl-9 py-2 text-sm w-full"
            placeholder="Search by title or skill…"
            value={query}
            onChange={e => setQuery(e.target.value)}
          />
        </div>
        <div className="relative">
          <MapPin size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            className="input pl-8 py-2 text-sm w-44"
            placeholder="Location"
            value={locationFilter}
            onChange={e => setLocationFilter(e.target.value)}
          />
        </div>
        <div className="flex gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
          {TYPE_FILTERS.map(t => (
            <button key={t} onClick={() => setTypeFilter(t)}
              className={cn('px-3 py-1.5 rounded-lg text-xs font-medium transition-colors',
                typeFilter === t ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm' : 'text-slate-500 hover:text-slate-700')}>
              {t}
            </button>
          ))}
        </div>
      </div>

      {/* Loading */}
      {loading && (
        <div className="flex items-center justify-center py-16">
          <Loader2 size={24} className="animate-spin text-slate-400" />
        </div>
      )}

      {/* Job list */}
      {!loading && (
        <div className="space-y-3">
          {filtered.map((job) => {
            const isApplied = appliedIds.has(job.id);
            const isSaved = saved.has(job.id);
            const isOpen = expanded === job.id;
            const isApplying = applying === job.id;
            return (
              <div key={job.id} className={cn('card p-5 transition-all', isOpen && 'ring-2 ring-primary-200 dark:ring-primary-700')}>
                <div className="flex items-start gap-4">
                  {/* Company logo */}
                  <div className="w-11 h-11 bg-gradient-to-br from-primary-500 to-primary-600 rounded-xl flex items-center justify-center text-white font-bold text-base flex-shrink-0 shadow-sm">
                    R
                  </div>

                  {/* Main info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <button onClick={() => { setExpanded(isOpen ? null : job.id); if (!isOpen) loadSalaryInsight(job); }}
                            className="font-semibold text-slate-900 dark:text-white hover:text-primary-600 dark:hover:text-primary-400 transition-colors text-left">
                            {job.title}
                          </button>
                          {isApplied && (
                            <span className="px-2 py-0.5 text-xs font-medium bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300 rounded-full">Applied</span>
                          )}
                        </div>
                        <div className="flex items-center gap-3 mt-1 text-xs text-slate-500 flex-wrap">
                          <span className="flex items-center gap-1"><Briefcase size={11} /> {job.company} · {job.department}</span>
                          <span className="flex items-center gap-1"><MapPin size={11} /> {job.location}</span>
                          {job.minSalary > 0 && <span className="flex items-center gap-1"><DollarSign size={11} /> {formatSalary(job.minSalary)} – {formatSalary(job.maxSalary)}</span>}
                          <span className="flex items-center gap-1"><Clock size={11} /> {job.postedDays}d ago</span>
                        </div>
                        <div className="flex flex-wrap gap-1.5 mt-2">
                          {job.tags.map(tag => (
                            <span key={tag} className="px-2 py-0.5 text-xs bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-md">{tag}</span>
                          ))}
                        </div>
                      </div>

                      {/* Score + actions */}
                      <div className="flex items-center gap-2 flex-shrink-0">
                        <div className={cn('text-sm font-bold px-2.5 py-1 rounded-full', job.score >= 85 ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300' : job.score >= 70 ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300' : 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300')}>
                          <Sparkles size={10} className="inline mr-0.5" />{job.score}%
                        </div>
                        <button onClick={() => toggleSave(job.id)} className="p-1.5 rounded-lg text-slate-400 hover:text-primary-600 hover:bg-primary-50 dark:hover:bg-primary-900/20 transition-colors">
                          {isSaved ? <BookmarkCheck size={16} className="text-primary-600" /> : <Bookmark size={16} />}
                        </button>
                        {!isApplied && (
                          <button
                            onClick={() => handleApply(job.id, job.title)}
                            disabled={isApplying}
                            className="btn-primary text-xs py-1.5 disabled:opacity-60"
                          >
                            {isApplying ? <><Loader2 size={11} className="animate-spin" /> Applying…</> : 'Apply Now'}
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Expanded description */}
                    {isOpen && (
                      <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-700 space-y-3">
                        {job.aiReason && (
                          <div className="flex items-start gap-2 p-3 bg-primary-50 dark:bg-primary-900/20 rounded-xl border border-primary-200 dark:border-primary-700">
                            <Sparkles size={13} className="text-brand-500 flex-shrink-0 mt-0.5" />
                            <p className="text-xs text-primary-800 dark:text-primary-100">{job.aiReason}</p>
                          </div>
                        )}
                        {/* Salary insight */}
                        {(() => {
                          const si = salaryInsights[job.id];
                          if (!si) return null;
                          if (si.loading) return (
                            <div className="flex items-center gap-2 text-xs text-emerald-600">
                              <Loader2 size={12} className="animate-spin" /> Loading salary insights…
                            </div>
                          );
                          if (si.min && si.max) return (
                            <div className="p-3 bg-emerald-50 dark:bg-emerald-900/20 rounded-xl border border-emerald-200 dark:border-emerald-700">
                              <div className="flex items-center gap-2 mb-1">
                                <TrendingUp size={13} className="text-emerald-600" />
                                <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">AI Salary Insight</span>
                              </div>
                              <p className="text-sm font-bold text-emerald-800 dark:text-emerald-200">
                                {formatSalary(si.min)} – {formatSalary(si.max)}/yr · Median {formatSalary(si.median ?? si.min)}
                              </p>
                              {si.summary && <p className="text-xs text-emerald-700 dark:text-emerald-300 mt-1">{si.summary}</p>}
                            </div>
                          );
                          return null;
                        })()}
                        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{job.description}</p>
                        <div className="flex items-center gap-3 mt-4">
                          <span className="text-xs bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 px-3 py-1.5 rounded-lg font-medium">{job.type}</span>
                          {!isApplied && (
                            <button
                              onClick={() => handleApply(job.id, job.title)}
                              disabled={isApplying}
                              className="btn-primary text-sm disabled:opacity-60"
                            >
                              {isApplying ? <><Loader2 size={13} className="animate-spin" /> Applying…</> : 'Apply for this role'}
                            </button>
                          )}
                          {isApplied && (
                            <span className="flex items-center gap-1.5 text-sm text-emerald-600 font-medium">
                              <CheckCircle2 size={14} /> Application submitted
                            </span>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}

          {filtered.length === 0 && (
            <div className="card p-12 text-center">
              <div className="w-14 h-14 bg-slate-100 dark:bg-slate-800 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <Search size={22} className="text-slate-400" />
              </div>
              <p className="font-semibold text-slate-700 dark:text-slate-300">No jobs found</p>
              <p className="text-sm text-slate-400 mt-1">Try adjusting your search or filters.</p>
            </div>
          )}
        </div>
      )}

      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 animate-slide-up">
          <div className="bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-sm font-medium px-5 py-3 rounded-xl shadow-lg flex items-center gap-3">
            <CheckCircle2 size={16} className="text-emerald-400 dark:text-emerald-600 flex-shrink-0" />
            {toast}
          </div>
        </div>
      )}

      {profileGaps && (
        <IncompleteProfileModal gaps={profileGaps} onClose={() => setProfileGaps(null)} />
      )}

      {screeningResult && (
        <ScreeningModal
          jobTitle={screeningResult.jobTitle}
          screening={screeningResult.screening}
          onClose={() => setScreeningResult(null)}
        />
      )}
    </div>
  );
}
