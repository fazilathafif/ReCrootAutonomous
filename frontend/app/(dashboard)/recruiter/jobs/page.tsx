'use client';

import { useState, useEffect, useCallback } from 'react';
import { Plus, Search, MapPin, Users, Clock, Loader2 } from 'lucide-react';
import { cn, formatSalary, STATUS_COLORS } from '@/lib/utils';
import { jobsApi } from '@/lib/api';

const PRIORITY_COLORS: Record<string, string> = {
  LOW: 'bg-slate-100 text-slate-500',
  MEDIUM: 'bg-blue-100 text-blue-700',
  HIGH: 'bg-amber-100 text-amber-700',
  URGENT: 'bg-red-100 text-red-700',
};

interface Job {
  id: string;
  title: string;
  status: string;
  postedAt?: string;
  createdAt: string;
  requisition?: {
    openings: number;
    priority: string;
    type: string;
    location?: string;
    minSalary?: number;
    maxSalary?: number;
    department?: { name: string };
  };
  _count: { applications: number };
}

export default function JobsPage() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await jobsApi.list({ limit: 50 });
      setJobs(data.jobs ?? []);
    } catch { /* silently fail */ }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const filtered = jobs.filter((j) =>
    (statusFilter === 'ALL' || j.status === statusFilter) &&
    (!search || j.title.toLowerCase().includes(search.toLowerCase()) || (j.requisition?.department?.name ?? '').toLowerCase().includes(search.toLowerCase()))
  );

  function postedDaysAgo(job: Job): number {
    const ref = job.postedAt ?? job.createdAt;
    return Math.floor((Date.now() - new Date(ref).getTime()) / 86400000);
  }

  return (
    <div className="space-y-5 animate-slide-up">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input className="input pl-8 w-56" placeholder="Search jobs…" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          {(['ALL', 'PUBLISHED', 'DRAFT', 'PAUSED', 'CLOSED'] as const).map((s) => (
            <button
              key={s}
              onClick={() => setStatusFilter(s)}
              className={cn('text-xs px-3 py-1.5 rounded-lg font-medium transition-colors', statusFilter === s ? 'bg-primary-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200')}
            >
              {s === 'ALL' ? 'All' : s.charAt(0) + s.slice(1).toLowerCase()}
            </button>
          ))}
        </div>
        <button className="btn-primary"><Plus size={14} /> New Requisition</button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16 text-slate-400">
          <Loader2 size={22} className="animate-spin mr-2" /> Loading jobs…
        </div>
      ) : (
        <div className="card overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="border-b border-slate-100 dark:border-slate-700">
                {['Job Title', 'Department', 'Location', 'Salary', 'Applicants', 'Status', 'Priority', ''].map((h) => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50 dark:divide-slate-800">
              {filtered.map((job) => {
                const req = job.requisition;
                const daysAgo = postedDaysAgo(job);
                return (
                  <tr key={job.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer">
                    <td className="px-4 py-4">
                      <div>
                        <p className="text-sm font-semibold text-slate-900 dark:text-white">{job.title}</p>
                        <p className="text-xs text-slate-400">
                          {req?.type?.replace('_', ' ').toLowerCase() ?? 'Full-time'} · {req?.openings ?? 1} opening{(req?.openings ?? 1) > 1 ? 's' : ''}
                        </p>
                      </div>
                    </td>
                    <td className="px-4 py-4 text-sm text-slate-600 dark:text-slate-300">{req?.department?.name ?? '—'}</td>
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-1 text-xs text-slate-500"><MapPin size={11} /> {req?.location ?? 'Remote'}</div>
                    </td>
                    <td className="px-4 py-4 text-xs text-slate-600 dark:text-slate-300">
                      {req?.minSalary && req?.maxSalary ? `${formatSalary(req.minSalary)} – ${formatSalary(req.maxSalary)}` : '—'}
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-1 text-sm font-semibold text-slate-700 dark:text-slate-300">
                        <Users size={13} className="text-slate-400" /> {job._count.applications}
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <span className={cn('badge', STATUS_COLORS[job.status] ?? 'bg-slate-100 text-slate-500')}>{job.status.charAt(0) + job.status.slice(1).toLowerCase()}</span>
                    </td>
                    <td className="px-4 py-4">
                      <span className={cn('badge', PRIORITY_COLORS[req?.priority ?? 'MEDIUM'] ?? 'bg-slate-100 text-slate-500')}>{req?.priority ?? '—'}</span>
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-1 text-xs text-slate-400">
                        {job.status !== 'DRAFT' ? <><Clock size={11} /> {daysAgo}d ago</> : <span className="text-amber-500">Draft</span>}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {filtered.length === 0 && (
            <div className="py-12 text-center text-slate-400 text-sm">No jobs found.</div>
          )}
        </div>
      )}
    </div>
  );
}
