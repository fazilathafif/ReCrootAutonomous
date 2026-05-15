'use client';

import { useState, useEffect } from 'react';
import { Briefcase, Search, Loader2, Clock, CheckCircle2, XCircle, PauseCircle } from 'lucide-react';
import { cn, formatDate, formatSalary } from '@/lib/utils';
import api from '@/lib/api';

interface Requisition {
  id: string;
  title: string;
  status: string;
  type: string;
  priority: string;
  openings: number;
  location: string | null;
  remote: boolean;
  minSalary: number | null;
  maxSalary: number | null;
  deadline: string | null;
  createdAt: string;
  department: { name: string };
  createdBy: { firstName: string; lastName: string };
  jobs: { id: string }[];
}

const STATUS_COLORS: Record<string, string> = {
  DRAFT:            'bg-slate-100 text-slate-600',
  PENDING_APPROVAL: 'bg-amber-100 text-amber-700',
  APPROVED:         'bg-blue-100 text-blue-700',
  ACTIVE:           'bg-emerald-100 text-emerald-700',
  ON_HOLD:          'bg-orange-100 text-orange-700',
  CLOSED:           'bg-slate-100 text-slate-500',
  CANCELLED:        'bg-red-100 text-red-600',
};

const STATUS_ICONS: Record<string, React.ReactNode> = {
  ACTIVE:    <CheckCircle2 size={12} />,
  CLOSED:    <XCircle size={12} />,
  ON_HOLD:   <PauseCircle size={12} />,
  DRAFT:     <Clock size={12} />,
  PENDING_APPROVAL: <Clock size={12} />,
};

const PRIORITY_COLORS: Record<string, string> = {
  LOW: 'text-slate-400', MEDIUM: 'text-blue-500', HIGH: 'text-amber-500', URGENT: 'text-red-500',
};

export default function HRAdminRequisitionsPage() {
  const [requisitions, setRequisitions] = useState<Requisition[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');

  useEffect(() => {
    api.get('/requisitions')
      .then(({ data }) => setRequisitions(data.requisitions ?? []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const statuses = ['All', 'DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'ACTIVE', 'ON_HOLD', 'CLOSED'];

  const filtered = requisitions.filter((r) => {
    const matchQ = !query || r.title.toLowerCase().includes(query.toLowerCase()) || r.department?.name.toLowerCase().includes(query.toLowerCase());
    const matchS = statusFilter === 'All' || r.status === statusFilter;
    return matchQ && matchS;
  });

  const active = requisitions.filter((r) => r.status === 'ACTIVE').length;
  const pending = requisitions.filter((r) => r.status === 'PENDING_APPROVAL').length;

  return (
    <div className="space-y-6 animate-slide-up">
      {/* Stats */}
      <div className="grid grid-cols-4 gap-4">
        {[
          { label: 'Total Requisitions', value: requisitions.length },
          { label: 'Active', value: active },
          { label: 'Pending Approval', value: pending },
          { label: 'Total Openings', value: requisitions.reduce((s, r) => s + r.openings, 0) },
        ].map((s) => (
          <div key={s.label} className="card p-5">
            <p className="text-sm text-slate-500">{s.label}</p>
            <p className="text-3xl font-bold text-slate-900 dark:text-white mt-1">{loading ? '–' : s.value}</p>
          </div>
        ))}
      </div>

      <div className="card overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-700 flex flex-wrap items-center gap-3">
          <h2 className="font-semibold text-slate-900 dark:text-white flex-1">All Requisitions</h2>
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input className="input pl-8 py-2 text-sm w-52" placeholder="Search…" value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
          <select className="input py-2 text-sm" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            {statuses.map((s) => <option key={s} value={s}>{s === 'All' ? 'All statuses' : s.replace('_', ' ')}</option>)}
          </select>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-16"><Loader2 size={22} className="animate-spin text-slate-400" /></div>
        ) : filtered.length === 0 ? (
          <div className="py-16 text-center text-sm text-slate-400">No requisitions found.</div>
        ) : (
          <table className="w-full">
            <thead>
              <tr className="border-b border-slate-100 dark:border-slate-700">
                {['Title', 'Dept', 'Status', 'Priority', 'Openings', 'Salary', 'Created By', 'Deadline'].map((h) => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50 dark:divide-slate-800">
              {filtered.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                  <td className="px-4 py-4">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">{r.title}</p>
                    <p className="text-xs text-slate-400 mt-0.5">{r.type?.replace('_', ' ')}</p>
                  </td>
                  <td className="px-4 py-4 text-sm text-slate-500">{r.department?.name}</td>
                  <td className="px-4 py-4">
                    <span className={cn('badge flex items-center gap-1 w-fit', STATUS_COLORS[r.status])}>
                      {STATUS_ICONS[r.status]} {r.status.replace('_', ' ')}
                    </span>
                  </td>
                  <td className="px-4 py-4">
                    <span className={cn('text-xs font-bold', PRIORITY_COLORS[r.priority])}>{r.priority}</span>
                  </td>
                  <td className="px-4 py-4 text-sm font-semibold text-slate-700 dark:text-slate-300">{r.openings}</td>
                  <td className="px-4 py-4 text-xs text-slate-500">
                    {r.minSalary ? `${formatSalary(r.minSalary)} – ${formatSalary(r.maxSalary ?? 0)}` : '–'}
                  </td>
                  <td className="px-4 py-4 text-sm text-slate-500">{r.createdBy ? `${r.createdBy.firstName} ${r.createdBy.lastName}` : '–'}</td>
                  <td className="px-4 py-4 text-xs text-slate-400">{r.deadline ? formatDate(r.deadline) : '–'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
