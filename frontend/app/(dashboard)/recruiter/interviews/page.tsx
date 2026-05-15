'use client';

import { useState, useEffect, useCallback } from 'react';
import { Calendar, Clock, Video, Phone, Monitor, Users, MapPin, Search, CheckCircle, XCircle, AlertCircle, RefreshCw, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { interviewsApi } from '@/lib/api';

const TYPE_ICON: Record<string, React.ReactNode> = {
  PHONE_SCREEN: <Phone size={13} />,
  VIDEO: <Video size={13} />,
  TECHNICAL: <Monitor size={13} />,
  BEHAVIORAL: <Users size={13} />,
  PANEL: <Users size={13} />,
  ONSITE: <MapPin size={13} />,
};

const TYPE_LABEL: Record<string, string> = {
  PHONE_SCREEN: 'Phone Screen', VIDEO: 'Video', TECHNICAL: 'Technical',
  BEHAVIORAL: 'Behavioral', PANEL: 'Panel', ONSITE: 'On-site',
};

const STATUS_STYLES: Record<string, string> = {
  SCHEDULED: 'bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300',
  RESCHEDULE_REQUESTED: 'bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300',
  COMPLETED: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300',
  CANCELLED: 'bg-slate-100 text-slate-500 dark:bg-slate-700 dark:text-slate-400',
  NO_SHOW: 'bg-red-50 text-red-600 dark:bg-red-900/30 dark:text-red-400',
};

const STATUS_ICON: Record<string, React.ReactNode> = {
  SCHEDULED: <Clock size={11} />,
  RESCHEDULE_REQUESTED: <RefreshCw size={11} />,
  COMPLETED: <CheckCircle size={11} />,
  CANCELLED: <XCircle size={11} />,
  NO_SHOW: <AlertCircle size={11} />,
};

function statusLabel(s: string) {
  if (s === 'RESCHEDULE_REQUESTED') return 'Reschedule Req.';
  return s.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase()).replace(/([A-Z])/g, (_, c, i) => i === 0 ? c : c.toLowerCase());
}

interface Interview {
  id: string;
  type: string;
  scheduledAt: string;
  duration: number;
  location?: string;
  meetingUrl?: string;
  status: string;
  application: {
    aiScore?: number;
    candidate: { firstName: string; lastName: string };
    job: { title: string };
  };
  interviewers: { id: string; firstName: string; lastName: string }[];
}

export default function RecruiterInterviewsPage() {
  const [interviews, setInterviews] = useState<Interview[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [dateFilter, setDateFilter] = useState('ALL');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await interviewsApi.list();
      setInterviews(data.interviews ?? []);
    } catch {
      /* silently fail — empty state shown */
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const todayStr = new Date().toISOString().slice(0, 10);

  const filtered = interviews.filter((iv) => {
    const ivDate = iv.scheduledAt.slice(0, 10);
    if (statusFilter !== 'ALL' && iv.status !== statusFilter) return false;
    if (dateFilter === 'TODAY' && ivDate !== todayStr) return false;
    if (dateFilter === 'UPCOMING' && ivDate <= todayStr) return false;
    const candidateName = `${iv.application?.candidate?.firstName ?? ''} ${iv.application?.candidate?.lastName ?? ''}`.toLowerCase();
    const jobTitle = (iv.application?.job?.title ?? '').toLowerCase();
    if (search && !candidateName.includes(search.toLowerCase()) && !jobTitle.includes(search.toLowerCase())) return false;
    return true;
  });

  const todayCount = interviews.filter(iv => iv.scheduledAt.slice(0, 10) === todayStr).length;
  const scheduledCount = interviews.filter(iv => iv.status === 'SCHEDULED').length;
  const completedCount = interviews.filter(iv => iv.status === 'COMPLETED').length;
  const noShowCount = interviews.filter(iv => iv.status === 'NO_SHOW').length;

  return (
    <div className="space-y-5 animate-slide-up">
      {/* Stats */}
      <div className="grid grid-cols-4 gap-4">
        {[
          { label: 'Today',     value: todayCount,     icon: <Calendar size={18} />, color: 'text-primary-600 bg-primary-50 dark:bg-primary-900/30' },
          { label: 'Scheduled', value: scheduledCount, icon: <Clock size={18} />,    color: 'text-blue-600 bg-blue-50 dark:bg-blue-900/30' },
          { label: 'Completed', value: completedCount, icon: <CheckCircle size={18} />, color: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-900/30' },
          { label: 'No Shows',  value: noShowCount,    icon: <AlertCircle size={18} />, color: 'text-red-500 bg-red-50 dark:bg-red-900/30' },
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

      {/* Filters */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="relative">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input className="input pl-8 w-56" placeholder="Search candidate or role…" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        {(['ALL', 'SCHEDULED', 'RESCHEDULE_REQUESTED', 'COMPLETED', 'NO_SHOW'] as const).map((s) => (
          <button key={s} onClick={() => setStatusFilter(s)}
            className={cn('text-xs px-3 py-1.5 rounded-lg font-medium transition-colors', statusFilter === s ? 'bg-primary-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-400')}>
            {s === 'ALL' ? 'All' : statusLabel(s)}
          </button>
        ))}
        <div className="ml-auto flex gap-2">
          {(['ALL', 'TODAY', 'UPCOMING'] as const).map((d) => (
            <button key={d} onClick={() => setDateFilter(d)}
              className={cn('text-xs px-3 py-1.5 rounded-lg font-medium transition-colors', dateFilter === d ? 'bg-slate-800 text-white dark:bg-white dark:text-slate-900' : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-400')}>
              {d === 'ALL' ? 'All dates' : d.charAt(0) + d.slice(1).toLowerCase()}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      {loading ? (
        <div className="flex items-center justify-center py-16 text-slate-400">
          <Loader2 size={22} className="animate-spin mr-2" /> Loading interviews…
        </div>
      ) : (
        <div className="card overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="border-b border-slate-100 dark:border-slate-700">
                {['Candidate', 'Role', 'Type', 'Date & Time', 'Duration', 'Interviewers', 'AI Score', 'Status', ''].map((h) => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50 dark:divide-slate-800">
              {filtered.map((iv) => {
                const candidate = iv.application?.candidate;
                const name = candidate ? `${candidate.firstName} ${candidate.lastName}` : 'Unknown';
                const initials = name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
                const aiScore = iv.application?.aiScore;
                const dt = new Date(iv.scheduledAt);
                const dateStr = dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
                const timeStr = dt.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });

                return (
                  <tr key={iv.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 bg-gradient-to-br from-primary-400 to-primary-500 rounded-lg flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
                          {initials}
                        </div>
                        <span className="text-sm font-medium text-slate-900 dark:text-white">{name}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-500 max-w-[150px] truncate">{iv.application?.job?.title ?? '—'}</td>
                    <td className="px-4 py-3.5">
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-700 px-2 py-1 rounded-md">
                        {TYPE_ICON[iv.type] ?? <Phone size={13} />} {TYPE_LABEL[iv.type] ?? iv.type}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="text-sm font-medium text-slate-800 dark:text-white">{dateStr}</p>
                      <p className="text-xs text-slate-400">{timeStr}</p>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-500">{iv.duration} min</td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap gap-1">
                        {iv.interviewers.length > 0
                          ? iv.interviewers.map((ir) => (
                              <span key={ir.id} className="text-xs bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 px-1.5 py-0.5 rounded">{ir.firstName}</span>
                            ))
                          : <span className="text-xs text-slate-400">—</span>
                        }
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      {aiScore != null ? (
                        <span className={cn('text-xs font-semibold px-2 py-0.5 rounded-full', aiScore >= 85 ? 'bg-emerald-50 text-emerald-700' : aiScore >= 70 ? 'bg-amber-50 text-amber-700' : 'bg-slate-100 text-slate-500')}>
                          {aiScore}%
                        </span>
                      ) : <span className="text-xs text-slate-400">—</span>}
                    </td>
                    <td className="px-4 py-3.5">
                      <span className={cn('inline-flex items-center gap-1 text-xs font-medium px-2 py-1 rounded-md', STATUS_STYLES[iv.status] ?? 'bg-slate-100 text-slate-500')}>
                        {STATUS_ICON[iv.status]} {statusLabel(iv.status)}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      {iv.meetingUrl && iv.status === 'SCHEDULED' && (
                        <a href={iv.meetingUrl} target="_blank" rel="noreferrer"
                          className="text-xs text-primary-600 hover:text-primary-700 font-medium flex items-center gap-1">
                          <Video size={11} /> Join
                        </a>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {filtered.length === 0 && (
            <div className="py-12 text-center text-slate-400 text-sm">No interviews match your filters.</div>
          )}
        </div>
      )}
    </div>
  );
}
