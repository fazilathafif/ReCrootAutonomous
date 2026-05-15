'use client';

import { useEffect, useState, useCallback } from 'react';
import { Briefcase, CheckCircle2, Clock, Calendar, Sparkles, Loader2, ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import { analyticsApi, applicationsApi, requisitionsApi } from '@/lib/api';

const PRIORITY_COLORS: Record<string, string> = {
  URGENT: 'bg-red-100 text-red-700',
  HIGH: 'bg-amber-100 text-amber-700',
  MEDIUM: 'bg-blue-100 text-blue-700',
  LOW: 'bg-slate-100 text-slate-500',
};

const STAGE_LABELS: Record<string, string> = {
  FINAL_ROUND: 'Final Round', SECOND_ROUND: '2nd Round', FIRST_ROUND: '1st Round',
  OFFER: 'Offer', HIRED: 'Hired',
};

interface Requisition {
  id: string;
  title: string;
  priority: string;
  openings: number;
  createdAt: string;
  department?: { name: string };
  createdBy?: { firstName: string; lastName: string };
}

interface ShortlistedApp {
  id: string;
  stage: string;
  aiScore?: number;
  candidate: { firstName: string; lastName: string };
  job: { title: string };
}

export default function HiringManagerDashboard() {
  const [overview, setOverview] = useState({ openJobs: 0, pendingOffers: 0, interviewsThisWeek: 0 });
  const [requisitions, setRequisitions] = useState<Requisition[]>([]);
  const [finalRound, setFinalRound] = useState<ShortlistedApp[]>([]);
  const [offerCount, setOfferCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [ovRes, reqRes, finalRes, offerRes] = await Promise.all([
        analyticsApi.overview(),
        requisitionsApi.list(),
        applicationsApi.list({ stage: 'FINAL_ROUND', limit: '50' }),
        applicationsApi.list({ stage: 'OFFER', limit: '50' }),
      ]);
      setOverview(ovRes.data);
      setRequisitions((reqRes.data.requisitions ?? []).slice(0, 3));
      setFinalRound((finalRes.data.applications ?? []).slice(0, 5));
      setOfferCount((offerRes.data.applications ?? []).length);
    } catch { /* silently fail */ }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  // Pending approvals = final round candidates + offer-stage candidates (matches Approvals page)
  const pendingApprovalsCount = finalRound.length + offerCount;

  const stats = [
    {
      label: 'Open Requisitions',
      value: overview.openJobs,
      icon: <Briefcase size={18} />,
      color: 'text-primary-600 bg-primary-50 dark:bg-primary-900/20',
      href: '/hiring-manager/approvals',
    },
    {
      label: 'Pending Approvals',
      value: pendingApprovalsCount,
      icon: <Clock size={18} />,
      color: 'text-amber-600 bg-amber-50 dark:bg-amber-900/20',
      href: '/hiring-manager/approvals',
    },
    {
      label: 'Interviews This Week',
      value: overview.interviewsThisWeek,
      icon: <Calendar size={18} />,
      color: 'text-blue-600 bg-blue-50 dark:bg-blue-900/20',
      href: '/hiring-manager/interviews',
    },
    {
      label: 'Pending Offers',
      value: offerCount,
      icon: <CheckCircle2 size={18} />,
      color: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-900/20',
      href: '/hiring-manager/approvals',
    },
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64 text-slate-400">
        <Loader2 size={24} className="animate-spin mr-2" /> Loading dashboard…
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-slide-up">
      {/* Stat cards — each is a clickable link */}
      <div className="grid grid-cols-4 gap-4">
        {stats.map((s) => (
          <Link
            key={s.label}
            href={s.href}
            className="card p-5 flex items-center justify-between hover:shadow-md hover:-translate-y-0.5 transition-all group"
          >
            <div>
              <p className="text-sm text-slate-500">{s.label}</p>
              <p className="text-3xl font-bold text-slate-900 dark:text-white mt-1">{s.value}</p>
            </div>
            <div className={cn('p-2.5 rounded-xl', s.color)}>{s.icon}</div>
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-6">
        {/* Recent Requisitions */}
        <div className="card p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <Clock size={16} className="text-amber-500" /> Recent Requisitions
            </h2>
            <Link
              href="/hiring-manager/approvals"
              className="text-xs text-primary-600 hover:text-primary-700 flex items-center gap-1 font-medium"
            >
              View all <ArrowRight size={12} />
            </Link>
          </div>
          {requisitions.length === 0 ? (
            <p className="text-sm text-slate-400 text-center py-6">No requisitions found.</p>
          ) : (
            <div className="space-y-3">
              {requisitions.map((req) => (
                <Link
                  key={req.id}
                  href="/hiring-manager/approvals"
                  className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">{req.title}</p>
                    <p className="text-xs text-slate-400">
                      {req.department?.name ?? '—'} · {req.openings} opening{req.openings !== 1 ? 's' : ''}
                      {req.createdBy ? ` · ${req.createdBy.firstName} ${req.createdBy.lastName}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={cn('text-xs font-semibold px-2 py-0.5 rounded-full', PRIORITY_COLORS[req.priority] ?? 'bg-slate-100 text-slate-500')}>
                      {req.priority}
                    </span>
                    <span className="text-xs px-2 py-1 bg-primary-600 text-white rounded-lg font-medium">
                      Review
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Final Round Candidates */}
        <div className="card p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <Sparkles size={16} className="text-primary-500" /> Final Round Candidates
            </h2>
            <Link
              href="/hiring-manager/candidates"
              className="text-xs text-primary-600 hover:text-primary-700 flex items-center gap-1 font-medium"
            >
              View all <ArrowRight size={12} />
            </Link>
          </div>
          {finalRound.length === 0 ? (
            <p className="text-sm text-slate-400 text-center py-6">No candidates in final round.</p>
          ) : (
            <div className="space-y-3">
              {finalRound.map((app, i) => {
                const name = `${app.candidate?.firstName ?? ''} ${app.candidate?.lastName ?? ''}`.trim() || 'Unknown';
                const initials = name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2);
                return (
                  <Link
                    key={app.id}
                    href="/hiring-manager/approvals"
                    className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
                  >
                    <span className="text-lg font-bold text-slate-300 w-6">#{i + 1}</span>
                    <div className="w-8 h-8 bg-gradient-to-br from-primary-400 to-primary-500 rounded-lg flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
                      {initials}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white">{name}</p>
                      <p className="text-xs text-slate-400 truncate">{app.job?.title ?? '—'}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-xs px-2 py-0.5 bg-slate-100 dark:bg-slate-700 text-slate-500 rounded-lg">
                        {STAGE_LABELS[app.stage] ?? app.stage}
                      </span>
                      {app.aiScore != null && (
                        <span className={cn('text-xs font-semibold px-2 py-0.5 rounded-full', app.aiScore >= 88 ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700')}>
                          {app.aiScore}%
                        </span>
                      )}
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
