'use client';

import { useEffect, useState, useCallback } from 'react';
import { TrendingUp, Users, DollarSign, Clock, Target, BarChart3, Globe, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { analyticsApi } from '@/lib/api';

interface MonthData { month: string; hires: number; }
interface SourceData { source: string; total: number; hired: number; conversionRate: number; }
interface DeptData { dept: string; applied: number; screening: number; interviewing: number; offered: number; hired: number; }

export default function ExecutiveAnalyticsPage() {
  const [overview, setOverview] = useState({ openJobs: 0, activeCandidates: 0, pendingOffers: 0, hiredThisMonth: 0 });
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

  const totalHires = depts.reduce((s, d) => s + d.hired, 0);
  const maxMonthHires = Math.max(...months.map((m) => m.hires), 1);
  const maxDeptHired = Math.max(...depts.map((d) => d.hired), 1);

  const kpi = [
    { label: 'Total Hires (pipeline)', value: totalHires, change: `${overview.hiredThisMonth} this month`, icon: <Users size={20} />, color: 'text-primary-600 bg-primary-50 dark:bg-primary-900/30' },
    { label: 'Avg Time to Fill', value: avgDays > 0 ? `${avgDays} days` : '—', change: 'Days from apply to hire', icon: <Clock size={20} />, color: 'text-blue-600 bg-blue-50 dark:bg-blue-900/30' },
    { label: 'Open Positions', value: overview.openJobs, change: `${overview.activeCandidates} candidates active`, icon: <Target size={20} />, color: 'text-amber-600 bg-amber-50 dark:bg-amber-900/30' },
    { label: 'Pending Offers', value: overview.pendingOffers, change: 'Awaiting acceptance', icon: <DollarSign size={20} />, color: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-900/30' },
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
                <p className="text-xs text-slate-500">{k.label}</p>
                <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1">{k.value}</p>
                <p className="text-xs text-emerald-600 mt-1">{k.change}</p>
              </div>
              <div className={cn('p-2.5 rounded-xl', k.color)}>{k.icon}</div>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-6">
        {/* Monthly Hires */}
        <div className="card p-6">
          <div className="flex items-center gap-2 mb-5">
            <BarChart3 size={16} className="text-slate-400" />
            <h2 className="font-semibold text-slate-900 dark:text-white">Hires per Month</h2>
          </div>
          {months.length === 0 ? (
            <p className="text-sm text-slate-400 text-center py-8">No hire data yet.</p>
          ) : (
            <div className="flex items-end gap-3 h-40">
              {months.map((m) => (
                <div key={m.month} className="flex-1 flex flex-col items-center gap-1">
                  <div className="w-full flex items-end gap-0.5 justify-center" style={{ height: '120px' }}>
                    <div className="flex-1 bg-primary-500 rounded-t opacity-80"
                      style={{ height: `${(m.hires / maxMonthHires) * 100}%` }} title={`${m.hires} hires`} />
                  </div>
                  <span className="text-xs text-slate-400 text-center">{m.month}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Source Breakdown */}
        <div className="card p-6">
          <div className="flex items-center gap-2 mb-5">
            <Globe size={16} className="text-slate-400" />
            <h2 className="font-semibold text-slate-900 dark:text-white">Hires by Source</h2>
          </div>
          {sources.length === 0 ? (
            <p className="text-sm text-slate-400 text-center py-8">No source data yet.</p>
          ) : (
            <div className="space-y-4">
              {sources.map((s) => (
                <div key={s.source}>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-sm font-medium text-slate-700 dark:text-slate-200">
                      {s.source.charAt(0) + s.source.slice(1).toLowerCase().replace(/_/g, ' ')}
                    </span>
                    <span className="text-sm font-bold text-slate-900 dark:text-white">
                      {s.hired} <span className="text-xs font-normal text-slate-400">({s.conversionRate}%)</span>
                    </span>
                  </div>
                  <div className="h-2.5 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                    <div className="h-2.5 bg-gradient-to-r from-primary-600 to-primary-500 rounded-full"
                      style={{ width: `${s.total > 0 ? (s.hired / Math.max(...sources.map((x) => x.hired), 1)) * 100 : 0}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Dept breakdown */}
      <div className="card p-6">
        <div className="flex items-center gap-2 mb-5">
          <TrendingUp size={16} className="text-slate-400" />
          <h2 className="font-semibold text-slate-900 dark:text-white">Headcount by Department</h2>
        </div>
        {depts.length === 0 ? (
          <p className="text-sm text-slate-400 text-center py-8">No department data yet.</p>
        ) : (
          <div className="space-y-3">
            {depts.map((d) => {
              const fillPct = maxDeptHired > 0 ? Math.round((d.hired / maxDeptHired) * 100) : 0;
              return (
                <div key={d.dept} className="flex items-center gap-4">
                  <span className="text-sm text-slate-600 dark:text-slate-300 w-28 shrink-0">{d.dept}</span>
                  <div className="flex-1 h-2.5 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                    <div className={cn('h-2.5 rounded-full', fillPct >= 85 ? 'bg-emerald-400' : 'bg-primary-400')}
                      style={{ width: `${fillPct}%` }} />
                  </div>
                  <span className="text-xs text-slate-500 w-20 text-right shrink-0">{d.hired} hired</span>
                  <span className={cn('text-xs font-semibold w-10 text-right', d.applied > 0 ? 'text-primary-600' : 'text-slate-400')}>
                    {d.applied > 0 ? ((d.hired / d.applied) * 100).toFixed(1) : '0.0'}%
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
