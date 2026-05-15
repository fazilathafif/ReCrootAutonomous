'use client';

import { useEffect, useState, useCallback } from 'react';
import {
  Users, Search, Loader2, ChevronRight, Sparkles, Mail, Phone,
  Briefcase, Filter, X, RefreshCw, UserCheck,
} from 'lucide-react';
import { candidatesApi, applicationsApi, skillsApi } from '@/lib/api';
import { cn } from '@/lib/utils';

const SOURCE_COLORS: Record<string, string> = {
  LINKEDIN:    'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300',
  REFERRAL:    'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300',
  DIRECT:      'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300',
  JOB_BOARD:   'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
  AGENCY:      'bg-teal-100 text-teal-700 dark:bg-teal-900/40 dark:text-teal-300',
};

const STAGE_COLORS: Record<string, string> = {
  FINAL_ROUND:     'bg-primary-100 text-primary-700 dark:bg-primary-900/40 dark:text-primary-300',
  SECOND_ROUND:    'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300',
  FIRST_ROUND:     'bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300',
  OFFER:           'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
  HIRED:           'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300',
  SCREENING:       'bg-amber-100 text-amber-700',
  TECHNICAL_SCREEN:'bg-orange-100 text-orange-700',
  APPLIED:         'bg-slate-100 text-slate-600',
  REJECTED:        'bg-red-100 text-red-600',
};

interface Candidate {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  source?: string;
  skills: string[];
  yearsOfExperience?: number;
  createdAt: string;
  _count?: { applications: number };
}

interface Application {
  id: string;
  stage: string;
  aiScore?: number;
  job: { title: string };
  candidate: { id: string };
}

interface SkillFit {
  overallFitScore?: number;
  matchedSkills?: string[];
  criticalGaps?: string[];
}

export default function HiringManagerCandidatesPage() {
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [applications, setApplications] = useState<Application[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [sourceFilter, setSourceFilter] = useState('');
  const [selected, setSelected] = useState<Candidate | null>(null);
  const [fitLoading, setFitLoading] = useState(false);
  const [fit, setFit] = useState<SkillFit | null>(null);
  const [page, setPage] = useState(0);
  const PAGE_SIZE = 15;

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string | number> = { limit: PAGE_SIZE, offset: page * PAGE_SIZE };
      if (search) params.search = search;
      if (sourceFilter) params.source = sourceFilter;
      const [candRes, appRes] = await Promise.all([
        candidatesApi.list(params),
        applicationsApi.list({ stage: 'FINAL_ROUND', limit: '100' }),
      ]);
      setCandidates(candRes.data.candidates ?? []);
      setTotal(candRes.data.total ?? 0);
      setApplications(appRes.data.applications ?? []);
    } catch { /* silently fail */ }
    finally { setLoading(false); }
  }, [search, sourceFilter, page]);

  useEffect(() => { load(); }, [load]);

  const appsByCandidate = applications.reduce<Record<string, Application>>((acc, app) => {
    acc[app.candidate?.id] = app;
    return acc;
  }, {});

  const loadFit = async (candidate: Candidate) => {
    if (!candidate.skills?.length) return;
    setFitLoading(true);
    setFit(null);
    try {
      const res = await skillsApi.intelligence(candidate.skills);
      setFit({ matchedSkills: candidate.skills.slice(0, 5), overallFitScore: res.data?.fitScore });
    } catch { /* silently fail */ }
    finally { setFitLoading(false); }
  };

  const handleSelect = (c: Candidate) => {
    setSelected(c);
    setFit(null);
    loadFit(c);
  };

  return (
    <div className="space-y-5 animate-slide-up">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-primary-100 dark:bg-primary-900/30">
            <Users size={20} className="text-primary-600" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900 dark:text-white">Candidates</h1>
            <p className="text-xs text-slate-500">{total} total · {applications.length} in final round</p>
          </div>
        </div>
        <button onClick={load} className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 transition-colors" title="Refresh">
          <RefreshCw size={16} className={cn(loading && 'animate-spin')} />
        </button>
      </div>

      {/* Search & filter row */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="relative flex-1 min-w-48">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search by name or email…"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(0); }}
            className="w-full pl-9 pr-4 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary-500"
          />
        </div>
        <div className="relative">
          <Filter size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
          <select
            value={sourceFilter}
            onChange={(e) => { setSourceFilter(e.target.value); setPage(0); }}
            className="pl-8 pr-8 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white appearance-none focus:outline-none focus:ring-2 focus:ring-primary-500"
          >
            <option value="">All Sources</option>
            <option value="LINKEDIN">LinkedIn</option>
            <option value="REFERRAL">Referral</option>
            <option value="DIRECT">Direct</option>
            <option value="JOB_BOARD">Job Board</option>
            <option value="AGENCY">Agency</option>
          </select>
        </div>
        {(search || sourceFilter) && (
          <button
            onClick={() => { setSearch(''); setSourceFilter(''); setPage(0); }}
            className="flex items-center gap-1 text-xs text-slate-500 hover:text-slate-700 px-2 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X size={13} /> Clear
          </button>
        )}
      </div>

      <div className="flex gap-5">
        {/* Candidate list */}
        <div className="flex-1 card overflow-hidden min-w-0">
          {loading ? (
            <div className="flex items-center justify-center h-48 text-slate-400">
              <Loader2 size={22} className="animate-spin mr-2" /> Loading candidates…
            </div>
          ) : candidates.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-48 text-slate-400 gap-2">
              <Users size={28} className="opacity-40" />
              <p className="text-sm">No candidates found</p>
            </div>
          ) : (
            <>
              <div className="divide-y divide-slate-100 dark:divide-slate-700">
                {candidates.map((c) => {
                  const name = `${c.firstName} ${c.lastName}`;
                  const initials = `${c.firstName[0] ?? ''}${c.lastName[0] ?? ''}`.toUpperCase();
                  const app = appsByCandidate[c.id];
                  const isActive = selected?.id === c.id;

                  return (
                    <div
                      key={c.id}
                      onClick={() => handleSelect(c)}
                      className={cn(
                        'p-4 flex items-center gap-3 cursor-pointer transition-colors',
                        isActive
                          ? 'bg-primary-50 dark:bg-primary-900/20 border-l-2 border-primary-500'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                      )}
                    >
                      <div className={cn(
                        'w-9 h-9 rounded-xl flex items-center justify-center text-white text-xs font-bold flex-shrink-0',
                        'bg-gradient-to-br from-primary-400 to-primary-600'
                      )}>
                        {initials}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">{name}</p>
                        <p className="text-xs text-slate-400 truncate">{c.email}</p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {app && (
                          <span className={cn('text-xs font-semibold px-2 py-0.5 rounded-full', STAGE_COLORS[app.stage] ?? 'bg-slate-100 text-slate-500')}>
                            {app.stage.replace('_', ' ')}
                          </span>
                        )}
                        {c.source && (
                          <span className={cn('text-xs font-medium px-2 py-0.5 rounded-full hidden sm:inline', SOURCE_COLORS[c.source] ?? 'bg-slate-100 text-slate-500')}>
                            {c.source}
                          </span>
                        )}
                        <ChevronRight size={14} className="text-slate-300" />
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Pagination */}
              {total > PAGE_SIZE && (
                <div className="p-3 border-t border-slate-100 dark:border-slate-700 flex items-center justify-between text-xs text-slate-500">
                  <span>{page * PAGE_SIZE + 1}–{Math.min((page + 1) * PAGE_SIZE, total)} of {total}</span>
                  <div className="flex gap-2">
                    <button
                      disabled={page === 0}
                      onClick={() => setPage((p) => p - 1)}
                      className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-40 transition-colors"
                    >
                      Prev
                    </button>
                    <button
                      disabled={(page + 1) * PAGE_SIZE >= total}
                      onClick={() => setPage((p) => p + 1)}
                      className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-40 transition-colors"
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Detail panel */}
        <div className="w-72 shrink-0 hidden lg:block">
          {!selected ? (
            <div className="card p-8 text-center text-slate-400 h-full flex flex-col items-center justify-center gap-3">
              <UserCheck size={28} className="opacity-30" />
              <p className="text-sm">Select a candidate to view details</p>
            </div>
          ) : (
            <div className="card overflow-hidden">
              {/* Candidate header */}
              <div className="p-5 bg-gradient-to-br from-primary-800 to-brand-600 text-white">
                <div className="w-12 h-12 bg-white/20 rounded-2xl flex items-center justify-center text-white font-bold text-lg mx-auto mb-3">
                  {`${selected.firstName[0] ?? ''}${selected.lastName[0] ?? ''}`.toUpperCase()}
                </div>
                <p className="font-bold text-center">{selected.firstName} {selected.lastName}</p>
                {selected.yearsOfExperience != null && (
                  <p className="text-xs text-center text-primary-100 mt-0.5">{selected.yearsOfExperience} yrs experience</p>
                )}
              </div>

              <div className="p-4 space-y-4">
                {/* Contact */}
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <Mail size={13} /> <span className="truncate">{selected.email}</span>
                  </div>
                  {selected.phone && (
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <Phone size={13} /> {selected.phone}
                    </div>
                  )}
                  {selected.source && (
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <Briefcase size={13} />
                      <span className={cn('px-2 py-0.5 rounded-full text-xs font-medium', SOURCE_COLORS[selected.source] ?? 'bg-slate-100 text-slate-500')}>
                        {selected.source}
                      </span>
                    </div>
                  )}
                </div>

                {/* Active application */}
                {appsByCandidate[selected.id] && (
                  <div className="p-3 bg-slate-50 dark:bg-slate-800 rounded-xl">
                    <p className="text-xs font-semibold text-slate-500 mb-1">Active Application</p>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {appsByCandidate[selected.id].job?.title}
                    </p>
                    <div className="flex items-center gap-2 mt-1.5">
                      <span className={cn('text-xs font-semibold px-2 py-0.5 rounded-full', STAGE_COLORS[appsByCandidate[selected.id].stage] ?? 'bg-slate-100 text-slate-500')}>
                        {appsByCandidate[selected.id].stage.replace('_', ' ')}
                      </span>
                      {appsByCandidate[selected.id].aiScore != null && (
                        <span className={cn('text-xs font-bold px-2 py-0.5 rounded-full',
                          (appsByCandidate[selected.id].aiScore ?? 0) >= 85
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-amber-100 text-amber-700'
                        )}>
                          AI {appsByCandidate[selected.id].aiScore}%
                        </span>
                      )}
                    </div>
                  </div>
                )}

                {/* Skills */}
                {selected.skills?.length > 0 && (
                  <div>
                    <p className="text-xs font-semibold text-slate-500 mb-2">Skills</p>
                    <div className="flex flex-wrap gap-1.5">
                      {selected.skills.slice(0, 10).map((s) => (
                        <span key={s} className="text-xs px-2 py-0.5 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 rounded-full">
                          {s}
                        </span>
                      ))}
                      {selected.skills.length > 10 && (
                        <span className="text-xs px-2 py-0.5 bg-slate-100 dark:bg-slate-700 text-slate-400 rounded-full">
                          +{selected.skills.length - 10}
                        </span>
                      )}
                    </div>
                  </div>
                )}

                {/* AI skill analysis */}
                {selected.skills?.length > 0 && (
                  <div className="p-3 bg-gradient-to-br from-primary-50 to-brand-50 dark:from-primary-900/20 dark:to-brand-900/20 rounded-xl border border-primary-100 dark:border-primary-800">
                    <p className="text-xs font-semibold text-primary-700 dark:text-primary-300 flex items-center gap-1.5 mb-2">
                      <Sparkles size={12} /> Skills Intelligence
                    </p>
                    {fitLoading ? (
                      <div className="flex items-center gap-2 text-xs text-slate-400">
                        <Loader2 size={12} className="animate-spin" /> Analysing…
                      </div>
                    ) : fit ? (
                      <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                        {fit.overallFitScore != null && (
                          <p>Fit score: <span className="font-bold text-primary-700">{fit.overallFitScore}%</span></p>
                        )}
                        {fit.matchedSkills && fit.matchedSkills.length > 0 && (
                          <p>Strengths: {fit.matchedSkills.slice(0, 3).join(', ')}</p>
                        )}
                      </div>
                    ) : (
                      <p className="text-xs text-slate-400">No analysis available</p>
                    )}
                  </div>
                )}

                {/* App count */}
                <p className="text-xs text-slate-400 text-center">
                  {selected._count?.applications ?? 0} total application{selected._count?.applications !== 1 ? 's' : ''}
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
