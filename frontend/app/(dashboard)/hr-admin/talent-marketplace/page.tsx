'use client';

import { useState, useEffect, useCallback } from 'react';
import { Users, Briefcase, TrendingUp, Network, Loader2, ChevronDown, ChevronUp } from 'lucide-react';
import { cn } from '@/lib/utils';
import { talentMarketplaceApi } from '@/lib/api';

interface InternalCandidate {
  userId: string;
  name: string;
  overlapScore: number;
  rationale: string;
  reskillingNeeded: string[];
}

interface JobMatch {
  jobId: string;
  jobTitle: string;
  candidates: InternalCandidate[];
}

export default function TalentMarketplacePage() {
  const [matches, setMatches] = useState<JobMatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await talentMarketplaceApi.list();
      setMatches(data.matches ?? []);
    } catch { /* silently fail */ }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const totalMatches = matches.reduce((s, m) => s + m.candidates.length, 0);
  const rolesWithMatches = matches.filter((m) => m.candidates.length > 0).length;

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64 text-slate-400">
        <Loader2 size={24} className="animate-spin mr-2" /> Analysing internal talent…
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-slide-up">
      <div className="flex items-center gap-3">
        <div className="p-2.5 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-500">
          <Network size={20} className="text-white" />
        </div>
        <div>
          <h1 className="text-lg font-bold text-slate-900 dark:text-white">Internal Talent Marketplace</h1>
          <p className="text-xs text-slate-500">Surface hidden internal talent for open roles</p>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: 'Open Roles Analysed', value: matches.length, icon: <Briefcase size={18} />, color: 'text-primary-600 bg-primary-50' },
          { label: 'Roles with Internal Matches', value: rolesWithMatches, icon: <TrendingUp size={18} />, color: 'text-emerald-600 bg-emerald-50' },
          { label: 'Total Internal Candidates', value: totalMatches, icon: <Users size={18} />, color: 'text-blue-600 bg-blue-50' },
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

      {/* Job matches */}
      {matches.length === 0 ? (
        <div className="card p-12 text-center">
          <Users size={32} className="mx-auto text-slate-300 mb-3" />
          <p className="text-sm text-slate-500">No published roles or no employee profiles with skills added yet.</p>
          <p className="text-xs text-slate-400 mt-1">Ask employees to update their profiles in HR settings.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {matches.map((job) => (
            <div key={job.jobId} className="card overflow-hidden">
              <button
                className="w-full flex items-center gap-4 p-4 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50"
                onClick={() => setExpanded(expanded === job.jobId ? null : job.jobId)}
              >
                <div className="flex-1">
                  <p className="font-medium text-slate-900 dark:text-white">{job.jobTitle}</p>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {job.candidates.length} internal candidate{job.candidates.length !== 1 ? 's' : ''} matched
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  {job.candidates.length > 0 && (
                    <div className="flex -space-x-2">
                      {job.candidates.slice(0, 3).map((c, i) => (
                        <div key={i} className="w-7 h-7 rounded-full bg-gradient-to-br from-primary-500 to-primary-500 border-2 border-white dark:border-slate-800 flex items-center justify-center text-xs text-white font-bold">
                          {c.name.split(' ').map((n) => n[0]).join('').slice(0, 2)}
                        </div>
                      ))}
                    </div>
                  )}
                  {expanded === job.jobId ? <ChevronUp size={16} className="text-slate-400" /> : <ChevronDown size={16} className="text-slate-400" />}
                </div>
              </button>

              {expanded === job.jobId && (
                <div className="border-t border-slate-100 dark:border-slate-700 divide-y divide-slate-50 dark:divide-slate-800">
                  {job.candidates.length === 0 ? (
                    <p className="text-sm text-slate-400 text-center py-6">No internal matches for this role.</p>
                  ) : (
                    job.candidates.map((c) => (
                      <div key={c.userId} className="flex items-start gap-4 px-4 py-3">
                        <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-primary-500 to-primary-500 flex items-center justify-center text-white text-sm font-bold shrink-0">
                          {c.name.split(' ').map((n) => n[0]).join('').slice(0, 2)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-slate-800 dark:text-white">{c.name}</p>
                          <p className="text-xs text-slate-500 mt-0.5">{c.rationale}</p>
                          {c.reskillingNeeded.length > 0 && (
                            <div className="flex flex-wrap gap-1 mt-1.5">
                              {c.reskillingNeeded.map((r) => (
                                <span key={r} className="text-xs bg-amber-50 text-amber-700 px-1.5 py-0.5 rounded">
                                  Learn: {r}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                        <div className="text-right shrink-0">
                          <span className={cn(
                            'text-sm font-bold',
                            c.overlapScore >= 75 ? 'text-emerald-600' : c.overlapScore >= 50 ? 'text-amber-600' : 'text-slate-400'
                          )}>
                            {c.overlapScore}%
                          </span>
                          <p className="text-xs text-slate-400">match</p>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
