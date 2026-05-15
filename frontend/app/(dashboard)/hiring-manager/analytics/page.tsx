'use client';

import { useEffect, useState, useCallback } from 'react';
import { TrendingUp, Users, Clock, Target, BarChart3, Briefcase, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { analyticsApi, jobsApi } from '@/lib/api';

interface PipelineStage { stage: string; count: number; }
interface Job {
  id: string;
  title: string;
  _count: { applications: number };
  requisition?: { openings: number };
  createdAt: string;
}

const STAGE_LABEL: Record<string, string> = {
  APPLIED: 'Applied', PHONE_SCREEN: 'Screened', TECHNICAL_SCREEN: 'Technical',
  FIRST_ROUND: '1st Round', SECOND_ROUND: '2nd Round', FINAL_ROUND: 'Final Round', OFFER: 'Offer Sent', HIRED: 'Hired',
};

export default function HiringManagerAnalyticsPage() {
  const [overview, setOverview] = useState({ openJobs: 0, activeCandidates: 0, pendingOffers: 0, interviewsThisWeek: 0 });
  const [avgDays, setAvgDays] = useState(0);
  const [pipeline, setPipeline] = useState<PipelineStage[]>([]);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [ovRes, tthRes, pipRes, jobsRes] = await Promise.all([
        analyticsApi.overview(),
        analyticsApi.timeToHire(),
        analyticsApi.pipeline(),
        jobsApi.list({ status: 'PUBLISHED', limit: 10 }),
      ]);
      setOverview(ovRes.data);
      setAvgDays(tthRes.data.averageDaysToHire ?? 0);
      setPipeline(pipRes.data.pipeline ?? []);
      setJobs(jobsRes.data.jobs ?? []);
    } catch { /* silently fail */ }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const totalApps = pipeline.reduce((s, p) => s + p.count, 0);
  const maxCount = Math.max(...pipeline.map((p) => p.count), 1);

  const kpi = [
    { label: 'Open Headcount', value: overview.openJobs, change: `${overview.activeCandidates} candidates active`, icon: <Briefcase size={20} />, color: 'text-primary-600 bg-primary-50' },
    { label: 'Avg Time to Fill', value: avgDays > 0 ? `${avgDays} days` : '—', change: 'Days from apply to hire', icon: <Clock size={20} />, color: 'text-blue-600 bg-blue-50' },
    { label: 'Pending Offers', value: overview.pendingOffers, change: 'Awaiting acceptance', icon: <Target size={20} />, color: 'text-emerald-600 bg-emerald-50' },
    { label: 'Candidates in Pipeline', value: overview.activeCandidates, change: `${overview.interviewsThisWeek} interviews this week`, icon: <Users size={20} />, color: 'text-amber-600 bg-amber-50' },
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
      <div className="grid grid-cols-4 gap-4">
        {kpi.map((k) => (
          <div key={k.label} className="card p-5">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs text-slate-500">{k.label}</p>
                <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1">{k.value}</p>
                <p className="text-xs text-slate-400 mt-1">{k.change}</p>
              </div>
              <div className={cn('p-2.5 rounded-xl', k.color)}>{k.icon}</div>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-6">
        {/* Hiring Funnel */}
        <div className="card p-6">
          <div className="flex items-center gap-2 mb-5">
            <BarChart3 size={16} className="text-slate-400" />
            <h2 className="font-semibold text-slate-900 dark:text-white">Hiring Funnel</h2>
          </div>
          {pipeline.length === 0 ? (
            <p className="text-sm text-slate-400 text-center py-8">No pipeline data yet.</p>
          ) : (
            <div className="space-y-2.5">
              {pipeline.map((p) => (
                <div key={p.stage} className="flex items-center gap-3">
                  <span className="text-xs text-slate-500 w-24 text-right shrink-0">{STAGE_LABEL[p.stage] ?? p.stage}</span>
                  <div className="flex-1 bg-slate-100 dark:bg-slate-700 rounded-full h-2.5">
                    <div className="h-2.5 bg-gradient-to-r from-primary-600 to-primary-500 rounded-full" style={{ width: `${(p.count / maxCount) * 100}%` }} />
                  </div>
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 w-8 text-right">{p.count}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Role Progress */}
        <div className="card p-6">
          <div className="flex items-center gap-2 mb-5">
            <TrendingUp size={16} className="text-slate-400" />
            <h2 className="font-semibold text-slate-900 dark:text-white">Open Roles Progress</h2>
          </div>
          {jobs.length === 0 ? (
            <p className="text-sm text-slate-400 text-center py-8">No open roles.</p>
          ) : (
            <div className="space-y-4">
              {jobs.slice(0, 5).map((job) => {
                const target = job.requisition?.openings ?? 1;
                const apps = job._count.applications;
                const daysOpen = Math.floor((Date.now() - new Date(job.createdAt).getTime()) / 86400000);
                return (
                  <div key={job.id}>
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-xs font-medium text-slate-700 dark:text-slate-200 truncate max-w-[200px]">{job.title}</span>
                      <span className="text-xs text-slate-500 shrink-0">{apps} applicants</span>
                    </div>
                    <div className="h-2 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                      <div className="h-2 bg-primary-500 rounded-full" style={{ width: `${Math.min((apps / Math.max(target * 10, 1)) * 100, 100)}%` }} />
                    </div>
                    <div className="flex justify-between mt-1">
                      <span className="text-xs text-slate-400">{target} opening{target !== 1 ? 's' : ''}</span>
                      <span className="text-xs text-slate-400">{daysOpen}d open</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
