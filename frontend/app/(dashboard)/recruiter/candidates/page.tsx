'use client';

import { useState, useEffect, useCallback } from 'react';
import { Search, Filter, Plus, Sparkles, MapPin, Building2, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { candidatesApi } from '@/lib/api';

const SOURCE_COLORS: Record<string, string> = {
  LINKEDIN: 'bg-blue-100 text-blue-700',
  DIRECT: 'bg-slate-100 text-slate-600',
  REFERRAL: 'bg-emerald-100 text-emerald-700',
  SOURCED: 'bg-primary-100 text-primary-700',
  AGENCY: 'bg-amber-100 text-amber-700',
  JOB_BOARD: 'bg-slate-100 text-slate-600',
};

interface Candidate {
  id: string;
  firstName: string;
  lastName: string;
  currentTitle?: string;
  currentCompany?: string;
  location?: string;
  skills: string[];
  aiScore?: number;
  yearsOfExp?: number;
  source: string;
  _count: { applications: number };
}

export default function CandidatesPage() {
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await candidatesApi.list({ limit: 50 });
      setCandidates(data.candidates ?? []);
    } catch { /* silently fail */ }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const filtered = candidates.filter((c) => {
    if (!search) return true;
    const name = `${c.firstName} ${c.lastName}`.toLowerCase();
    return name.includes(search.toLowerCase()) || c.skills.some((s) => s.toLowerCase().includes(search.toLowerCase()));
  });

  return (
    <div className="space-y-5 animate-slide-up">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input className="input pl-8 w-64" placeholder="Search by name or skill…" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <button className="btn-secondary"><Filter size={14} /> Filters</button>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-sm text-slate-500">{filtered.length} candidates</span>
          <button className="btn-primary"><Plus size={14} /> Add Candidate</button>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16 text-slate-400">
          <Loader2 size={22} className="animate-spin mr-2" /> Loading candidates…
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-4">
          {filtered.map((c) => {
            const name = `${c.firstName} ${c.lastName}`;
            const initials = name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2);
            const score = c.aiScore ?? 0;
            return (
              <div key={c.id} className="card p-5 hover:shadow-md transition-shadow cursor-pointer group">
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-gradient-to-br from-primary-400 to-primary-500 rounded-xl flex items-center justify-center text-white font-bold text-sm flex-shrink-0">
                      {initials}
                    </div>
                    <div>
                      <p className="font-semibold text-slate-900 dark:text-white text-sm">{name}</p>
                      <p className="text-xs text-slate-500">{c.currentTitle ?? '—'}</p>
                    </div>
                  </div>
                  {c.aiScore != null && (
                    <div className={cn('flex items-center gap-1 text-xs font-semibold px-2 py-1 rounded-full', score >= 85 ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700')}>
                      <Sparkles size={10} /> {score}%
                    </div>
                  )}
                </div>

                <div className="space-y-2 mb-3">
                  {c.currentCompany && (
                    <div className="flex items-center gap-1.5 text-xs text-slate-500">
                      <Building2 size={12} /> {c.currentCompany}
                    </div>
                  )}
                  {c.location && (
                    <div className="flex items-center gap-1.5 text-xs text-slate-500">
                      <MapPin size={12} /> {c.location}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap gap-1 mb-3">
                  {c.skills.slice(0, 3).map((skill) => (
                    <span key={skill} className="text-xs px-2 py-0.5 bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-lg">{skill}</span>
                  ))}
                  {c.skills.length > 3 && (
                    <span className="text-xs px-2 py-0.5 bg-slate-100 dark:bg-slate-700 text-slate-400 rounded-lg">+{c.skills.length - 3}</span>
                  )}
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-700">
                  <span className={cn('badge', SOURCE_COLORS[c.source] ?? 'bg-slate-100 text-slate-600')}>
                    {c.source.charAt(0) + c.source.slice(1).toLowerCase().replace(/_/g, ' ')}
                  </span>
                  {c.yearsOfExp != null && <span className="text-xs text-slate-400">{c.yearsOfExp} yrs exp</span>}
                  <span className="text-xs px-2 py-0.5 bg-primary-50 text-primary-700 rounded-lg">
                    {c._count.applications} app{c._count.applications !== 1 ? 's' : ''}
                  </span>
                </div>
              </div>
            );
          })}
          {filtered.length === 0 && (
            <div className="col-span-3 text-center py-12 text-slate-400 text-sm">No candidates found.</div>
          )}
        </div>
      )}
    </div>
  );
}
