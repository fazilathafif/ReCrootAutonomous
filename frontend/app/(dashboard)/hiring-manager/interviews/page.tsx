'use client';

import { useState, useEffect, useCallback } from 'react';
import { Calendar, Clock, Video, CheckCircle, Search, Users, Loader2, Phone, Monitor, MapPin } from 'lucide-react';
import { cn } from '@/lib/utils';
import { interviewsApi } from '@/lib/api';

const TYPE_LABEL: Record<string, string> = {
  PHONE_SCREEN: 'Phone Screen', VIDEO: 'Video', TECHNICAL: 'Technical',
  BEHAVIORAL: 'Behavioral', PANEL: 'Panel', FINAL_ROUND: 'Final Round', ONSITE: 'On-site',
};

const STATUS_STYLES: Record<string, string> = {
  SCHEDULED: 'bg-blue-50 text-blue-700',
  COMPLETED: 'bg-emerald-50 text-emerald-700',
  CANCELLED: 'bg-slate-100 text-slate-500',
  NO_SHOW: 'bg-red-50 text-red-600',
};

interface Interview {
  id: string;
  type: string;
  scheduledAt: string;
  duration: number;
  location?: string;
  meetingUrl?: string;
  status: string;
  feedbacks: { id: string }[];
  application: {
    aiScore?: number;
    candidate: { firstName: string; lastName: string };
    job: { title: string };
  };
}

export default function HiringManagerInterviewsPage() {
  const [interviews, setInterviews] = useState<Interview[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await interviewsApi.list();
      setInterviews(data.interviews ?? []);
    } catch { /* silently fail */ }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const filtered = interviews.filter((iv) => {
    if (!search) return true;
    const name = `${iv.application?.candidate?.firstName ?? ''} ${iv.application?.candidate?.lastName ?? ''}`.toLowerCase();
    return name.includes(search.toLowerCase()) || (iv.application?.job?.title ?? '').toLowerCase().includes(search.toLowerCase());
  });

  const scheduled = interviews.filter((iv) => iv.status === 'SCHEDULED');
  const pendingFeedback = interviews.filter((iv) => iv.status === 'COMPLETED' && iv.feedbacks.length === 0);
  const finalRoundCount = interviews.filter((iv) => iv.type === 'FINAL_ROUND' || iv.type === 'PANEL').length;

  return (
    <div className="space-y-5 animate-slide-up">
      {/* Stats */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: 'Upcoming', value: scheduled.length, color: 'text-blue-600 bg-blue-50', icon: <Calendar size={18} /> },
          { label: 'Pending feedback', value: pendingFeedback.length, color: 'text-amber-600 bg-amber-50', icon: <Clock size={18} /> },
          { label: 'Final / Panel rounds', value: finalRoundCount, color: 'text-primary-600 bg-primary-50', icon: <Users size={18} /> },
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

      <div className="flex items-center gap-3">
        <div className="relative">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input className="input pl-8 w-56" placeholder="Search…" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16 text-slate-400">
          <Loader2 size={22} className="animate-spin mr-2" /> Loading interviews…
        </div>
      ) : (
        <div className="card overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="border-b border-slate-100 dark:border-slate-700">
                {['Candidate', 'Role', 'Type', 'Date & Time', 'AI Score', 'Status', ''].map((h) => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50 dark:divide-slate-800">
              {filtered.map((iv) => {
                const candidate = iv.application?.candidate;
                const name = candidate ? `${candidate.firstName} ${candidate.lastName}` : 'Unknown';
                const initials = name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2);
                const dt = new Date(iv.scheduledAt);
                const dateStr = dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
                const timeStr = dt.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
                const aiScore = iv.application?.aiScore;
                return (
                  <tr key={iv.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 bg-gradient-to-br from-blue-400 to-primary-500 rounded-lg flex items-center justify-center text-white text-xs font-bold">
                          {initials}
                        </div>
                        <span className="text-sm font-medium text-slate-900 dark:text-white">{name}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-500 max-w-[150px] truncate">{iv.application?.job?.title ?? '—'}</td>
                    <td className="px-4 py-3.5">
                      <span className="text-xs bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 px-2 py-0.5 rounded">
                        {TYPE_LABEL[iv.type] ?? iv.type}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="text-sm font-medium text-slate-800 dark:text-white">{dateStr}</p>
                      <p className="text-xs text-slate-400">{timeStr} · {iv.duration} min</p>
                    </td>
                    <td className="px-4 py-3.5">
                      {aiScore != null ? (
                        <span className={cn('text-xs font-semibold px-2 py-0.5 rounded-full', aiScore >= 85 ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700')}>
                          {aiScore}%
                        </span>
                      ) : <span className="text-xs text-slate-400">—</span>}
                    </td>
                    <td className="px-4 py-3.5">
                      <span className={cn('inline-flex items-center gap-1 text-xs font-medium px-2 py-1 rounded-md', STATUS_STYLES[iv.status] ?? 'bg-slate-100 text-slate-500')}>
                        {iv.status === 'COMPLETED' ? <CheckCircle size={11} /> : <Clock size={11} />}
                        {iv.status.charAt(0) + iv.status.slice(1).toLowerCase()}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      {iv.meetingUrl && iv.status === 'SCHEDULED' && (
                        <a href={iv.meetingUrl} target="_blank" rel="noreferrer" className="text-xs text-primary-600 hover:text-primary-700 font-medium flex items-center gap-1">
                          <Video size={11} /> Join
                        </a>
                      )}
                      {iv.status === 'COMPLETED' && iv.feedbacks.length === 0 && (
                        <button className="text-xs text-amber-600 hover:text-amber-700 font-medium">Leave feedback</button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {filtered.length === 0 && (
            <div className="py-12 text-center text-slate-400 text-sm">No interviews found.</div>
          )}
        </div>
      )}
    </div>
  );
}
