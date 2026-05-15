'use client';

import { useEffect, useState, useCallback } from 'react';
import { TrendingUp, Clock, Users, Briefcase, Target, BarChart3, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { analyticsApi } from '@/lib/api';

interface MonthData { month: string; hires: number; }
interface SourceData { source: string; total: number; hired: number; conversionRate: number; }
interface DeptData { dept: string; applied: number; screening: number; interviewing: number; offered: number; hired: number; }

export default function RecruiterAnalyticsPage() {
  const [overview, setOverview] = useState({ openJobs: 0, activeCandidates: 0, pendingOffers: 0 });
  const [avgDays, setAvgDays] = useState(0);
  const [months, setMonths] = useState<MonthData[]>([]);
  const [sources, setSources] = useState<SourceData[]>([]);
  const [depts, setDepts] = useState<DeptData[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [ovRes, tthRes, mhRes, seRes, dbRes] = await Promise.all([
        analyticsApi.overview(),
        analyticsApi.timeToHire(),
        analyticsApi.monthlyHires(),
        analyticsApi.sourceEffectiveness(),
        analyticsApi.departmentBreakdown(),
      ]);
      setOverview(ovRes.data);
      setAvgDays(tthRes.data.averageDaysToHire ?? 0);
      setMonths(mhRes.data.months ?? []);
      setSources((seRes.data.sources ?? []).filter((s: SourceData) => s.total > 0));
      setDepts(dbRes.data.departments ?? []);
    } catch { /* silently fail */ }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const maxHires = Math.max(...months.map((m) => m.hires), 1);
  const maxApplicants = Math.max(...sources.map((s) => s.total), 1);

  const kpi = [
    { label: 'Time to Hire (avg)', value: avgDays > 0 ? `${avgDays} days` : '—', icon: <Clock size={20} />, color: 'text-blue-600 bg-blue-50 dark:bg-blue-900/30' },
    { label: 'Active Candidates', value: overview.activeCandidates, icon: <Users size={20} />, color: 'text-primary-600 bg-primary-50 dark:bg-primary-900/30' },
    { label: 'Open Requisitions', value: overview.openJobs, icon: <Briefcase size={20} />, color: 'text-amber-600 bg-amber-50 dark:bg-amber-900/30' },
    { label: 'Pending Offers', value: overview.pendingOffers, icon: <Target size={20} />, color: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-900/30' },
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64 text-slate-400">
        <Loader2 size={24} className="animate-spin mr-2" /> Loading analytics…
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-slide-up">
      {/* KPIs */}
      <div className="grid grid-cols-4 gap-4">
        {kpi.map((k) => (
          <div key={k.label} className="card p-5">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">{k.label}</p>
                <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1">{k.value}</p>
              </div>
              <div className={cn('p-2.5 rounded-xl', k.color)}>{k.icon}</div>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-6">
        {/* Monthly Hires Bar Chart */}
        <div className="card p-6">
          <div className="flex items-center gap-2 mb-5">
            <BarChart3 size={16} className="text-slate-400" />
            <h2 className="font-semibold text-slate-900 dark:text-white">Hires per Month</h2>
          </div>
          {months.length === 0 ? (
            <p className="text-sm text-slate-400 text-center py-8">No hire data yet.</p>
          ) : (
            <div className="flex items-end gap-2 h-40">
              {months.map((m) => (
                <div key={m.month} className="flex-1 flex flex-col items-center gap-1">
                  <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">{m.hires}</span>
                  <div className="w-full bg-primary-100 dark:bg-primary-900/30 rounded-t-md" style={{ height: `${(m.hires / maxHires) * 120}px` }}>
                    <div className="w-full h-full bg-gradient-to-t from-primary-600 to-primary-400 rounded-t-md" />
                  </div>
                  <span className="text-xs text-slate-400">{m.month}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Source Effectiveness */}
        <div className="card p-6">
          <div className="flex items-center gap-2 mb-5">
            <Users size={16} className="text-slate-400" />
            <h2 className="font-semibold text-slate-900 dark:text-white">Source Effectiveness</h2>
          </div>
          {sources.length === 0 ? (
            <p className="text-sm text-slate-400 text-center py-8">No source data yet.</p>
          ) : (
            <div className="space-y-3">
              {sources.map((s) => (
                <div key={s.source}>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs text-slate-600 dark:text-slate-300">{s.source.charAt(0) + s.source.slice(1).toLowerCase().replace(/_/g, ' ')}</span>
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                      {s.hired} hires · <span className="text-emerald-600">{s.conversionRate}%</span>
                    </span>
                  </div>
                  <div className="h-2 bg-slate-100 dark:bg-slate-700 rounded-full">
                    <div className="h-2 bg-gradient-to-r from-primary-600 to-primary-500 rounded-full" style={{ width: `${(s.total / maxApplicants) * 100}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Department Pipeline Breakdown */}
      <div className="card p-6">
        <div className="flex items-center gap-2 mb-5">
          <Briefcase size={16} className="text-slate-400" />
          <h2 className="font-semibold text-slate-900 dark:text-white">Department Pipeline</h2>
        </div>
        {depts.length === 0 ? (
          <p className="text-sm text-slate-400 text-center py-8">No department data yet.</p>
        ) : (
          <table className="w-full">
            <thead>
              <tr className="border-b border-slate-100 dark:border-slate-700">
                {['Department', 'Applied', 'Screening', 'Interviewing', 'Offered', 'Hired', 'Conv. Rate'].map((h) => (
                  <th key={h} className="pb-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50 dark:divide-slate-800">
              {depts.map((d) => (
                <tr key={d.dept}>
                  <td className="py-3 text-sm font-medium text-slate-800 dark:text-white">{d.dept}</td>
                  <td className="py-3 text-sm text-slate-600 dark:text-slate-300">{d.applied}</td>
                  <td className="py-3 text-sm text-slate-600 dark:text-slate-300">{d.screening}</td>
                  <td className="py-3 text-sm text-slate-600 dark:text-slate-300">{d.interviewing}</td>
                  <td className="py-3 text-sm text-slate-600 dark:text-slate-300">{d.offered}</td>
                  <td className="py-3 text-sm font-semibold text-emerald-600">{d.hired}</td>
                  <td className="py-3">
                    <span className="text-xs font-semibold text-primary-600">
                      {d.applied > 0 ? ((d.hired / d.applied) * 100).toFixed(1) : '0.0'}%
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
