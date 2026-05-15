'use client';

import { useState, useEffect, useCallback } from 'react';
import { Award, Send, CheckCircle, XCircle, Clock, Search, DollarSign, TrendingUp, AlertCircle, Loader2 } from 'lucide-react';
import { cn, formatSalary } from '@/lib/utils';
import { offersApi } from '@/lib/api';

const STATUS_STYLES: Record<string, string> = {
  DRAFT: 'bg-slate-100 text-slate-500',
  PENDING_APPROVAL: 'bg-amber-50 text-amber-700',
  SENT: 'bg-blue-50 text-blue-700',
  ACCEPTED: 'bg-emerald-50 text-emerald-700',
  DECLINED: 'bg-red-50 text-red-600',
  RESCINDED: 'bg-slate-100 text-slate-400',
  EXPIRED: 'bg-orange-50 text-orange-600',
};

const STATUS_ICON: Record<string, React.ReactNode> = {
  DRAFT: <Clock size={11} />,
  PENDING_APPROVAL: <AlertCircle size={11} />,
  SENT: <Send size={11} />,
  ACCEPTED: <CheckCircle size={11} />,
  DECLINED: <XCircle size={11} />,
  RESCINDED: <XCircle size={11} />,
  EXPIRED: <AlertCircle size={11} />,
};

function daysUntil(dateStr: string | null): number | null {
  if (!dateStr) return null;
  return Math.ceil((new Date(dateStr).getTime() - Date.now()) / 86400000);
}

interface Offer {
  id: string;
  status: string;
  baseSalary: number;
  bonus?: number;
  equity?: number;
  startDate?: string;
  expiresAt?: string;
  createdAt: string;
  application: {
    candidate: { firstName: string; lastName: string };
    job: { title: string };
  };
}

export default function RecruiterOffersPage() {
  const [offers, setOffers] = useState<Offer[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await offersApi.list();
      setOffers(data.offers ?? []);
    } catch { /* silently fail */ }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const filtered = offers.filter((o) => {
    if (statusFilter !== 'ALL' && o.status !== statusFilter) return false;
    const candidate = `${o.application?.candidate?.firstName ?? ''} ${o.application?.candidate?.lastName ?? ''}`.toLowerCase();
    const job = (o.application?.job?.title ?? '').toLowerCase();
    if (search && !candidate.includes(search.toLowerCase()) && !job.includes(search.toLowerCase())) return false;
    return true;
  });

  const acceptedOffers = offers.filter((o) => o.status === 'ACCEPTED');
  const totalValue = acceptedOffers.reduce((s, o) => s + o.baseSalary, 0);
  const decided = offers.filter((o) => ['ACCEPTED', 'DECLINED'].includes(o.status));
  const acceptanceRate = decided.length > 0 ? Math.round((acceptedOffers.length / decided.length) * 100) : 0;

  return (
    <div className="space-y-5 animate-slide-up">
      {/* Stats */}
      <div className="grid grid-cols-4 gap-4">
        {[
          { label: 'Total Offers', value: offers.length, icon: <Award size={18} />, color: 'text-primary-600 bg-primary-50' },
          { label: 'Pending Response', value: offers.filter((o) => o.status === 'SENT').length, icon: <Send size={18} />, color: 'text-blue-600 bg-blue-50' },
          { label: 'Acceptance Rate', value: `${acceptanceRate}%`, icon: <TrendingUp size={18} />, color: 'text-emerald-600 bg-emerald-50' },
          { label: 'Accepted Value', value: formatSalary(totalValue), icon: <DollarSign size={18} />, color: 'text-amber-600 bg-amber-50' },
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
      <div className="flex items-center gap-3">
        <div className="relative">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input className="input pl-8 w-56" placeholder="Search…" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        {(['ALL', 'DRAFT', 'PENDING_APPROVAL', 'SENT', 'ACCEPTED', 'DECLINED'] as const).map((s) => (
          <button key={s} onClick={() => setStatusFilter(s)}
            className={cn('text-xs px-3 py-1.5 rounded-lg font-medium transition-colors', statusFilter === s ? 'bg-primary-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200')}>
            {s === 'ALL' ? 'All' : s.replace('_', ' ').charAt(0) + s.replace('_', ' ').slice(1).toLowerCase()}
          </button>
        ))}
        <button className="btn-primary ml-auto"><Award size={14} /> New Offer</button>
      </div>

      {/* Table */}
      {loading ? (
        <div className="flex items-center justify-center py-16 text-slate-400">
          <Loader2 size={22} className="animate-spin mr-2" /> Loading offers…
        </div>
      ) : (
        <div className="card overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="border-b border-slate-100 dark:border-slate-700">
                {['Candidate', 'Role', 'Base Salary', 'Bonus', 'Equity', 'Start Date', 'Expires', 'Status', ''].map((h) => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50 dark:divide-slate-800">
              {filtered.map((offer) => {
                const candidate = offer.application?.candidate;
                const name = candidate ? `${candidate.firstName} ${candidate.lastName}` : 'Unknown';
                const initials = name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2);
                const days = daysUntil(offer.expiresAt ?? null);
                const expiring = days !== null && days <= 3 && days >= 0 && offer.status === 'SENT';
                const expiresDisplay = offer.expiresAt ? new Date(offer.expiresAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '—';
                const startDisplay = offer.startDate ? new Date(offer.startDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—';
                return (
                  <tr key={offer.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 bg-gradient-to-br from-amber-400 to-orange-400 rounded-lg flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
                          {initials}
                        </div>
                        <span className="text-sm font-medium text-slate-900 dark:text-white">{name}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-500 max-w-[140px] truncate">{offer.application?.job?.title ?? '—'}</td>
                    <td className="px-4 py-3.5 text-sm font-semibold text-slate-800 dark:text-white">{formatSalary(offer.baseSalary)}</td>
                    <td className="px-4 py-3.5 text-sm text-slate-600 dark:text-slate-300">{offer.bonus ? formatSalary(offer.bonus) : '—'}</td>
                    <td className="px-4 py-3.5 text-sm text-slate-600 dark:text-slate-300">{offer.equity ? `${(offer.equity * 100).toFixed(2)}%` : '—'}</td>
                    <td className="px-4 py-3.5 text-xs text-slate-500">{startDisplay}</td>
                    <td className="px-4 py-3.5">
                      {offer.expiresAt ? (
                        <span className={cn('text-xs font-medium', expiring ? 'text-red-600' : 'text-slate-500')}>
                          {expiresDisplay}
                          {expiring && <span className="ml-1 text-red-500">({days}d left)</span>}
                        </span>
                      ) : '—'}
                    </td>
                    <td className="px-4 py-3.5">
                      <span className={cn('inline-flex items-center gap-1 text-xs font-medium px-2 py-1 rounded-md', STATUS_STYLES[offer.status] ?? 'bg-slate-100 text-slate-500')}>
                        {STATUS_ICON[offer.status]} {offer.status.replace(/_/g, ' ').charAt(0) + offer.status.replace(/_/g, ' ').slice(1).toLowerCase()}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      {offer.status === 'DRAFT' && (
                        <button className="text-xs text-primary-600 hover:text-primary-700 font-medium">Send</button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {filtered.length === 0 && (
            <div className="py-12 text-center text-slate-400 text-sm">No offers match your filters.</div>
          )}
        </div>
      )}
    </div>
  );
}
