'use client';

import { useEffect, useState, useCallback } from 'react';
import { Briefcase, Users, Calendar, Award, Sparkles, ArrowRight, Clock, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { cn, formatRelativeTime } from '@/lib/utils';
import { analyticsApi, applicationsApi } from '@/lib/api';

interface PipelineStage { stage: string; count: number; }
interface RecentApp {
  id: string;
  candidate: { firstName: string; lastName: string };
  job: { title: string };
  stage: string;
  aiScore?: number;
  updatedAt: string;
}

const STAGE_COLOR: Record<string, string> = {
  APPLIED: 'bg-slate-400', PHONE_SCREEN: 'bg-blue-400', TECHNICAL_SCREEN: 'bg-cyan-400',
  FIRST_ROUND: 'bg-primary-500', SECOND_ROUND: 'bg-primary-500', FINAL_ROUND: 'bg-primary-500',
  OFFER: 'bg-amber-400', HIRED: 'bg-emerald-400',
};

const STAGE_LABEL: Record<string, string> = {
  APPLIED: 'Applied', PHONE_SCREEN: 'Phone Screen', TECHNICAL_SCREEN: 'Technical',
  FIRST_ROUND: '1st Round', SECOND_ROUND: '2nd Round', FINAL_ROUND: 'Final Round',
  OFFER: 'Offer', HIRED: 'Hired',
};

export default function RecruiterDashboard() {
  const [overview, setOverview] = useState({ openJobs: 0, activeCandidates: 0, interviewsThisWeek: 0, pendingOffers: 0 });
  const [pipeline, setPipeline] = useState<PipelineStage[]>([]);
  const [recent, setRecent] = useState<RecentApp[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [ovRes, pipRes, appRes] = await Promise.all([
        analyticsApi.overview(),
        analyticsApi.pipeline(),
        applicationsApi.list({ limit: 5 }),
      ]);
      setOverview(ovRes.data);
      setPipeline(pipRes.data.pipeline ?? []);
      setRecent(appRes.data.applications ?? []);
    } catch { /* silently fail */ }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const maxCount = Math.max(...pipeline.map((s) => s.count), 1);

  const stats = [
    { label: 'Open Positions', value: overview.openJobs, change: 'Published jobs', icon: <Briefcase size={20} />, color: 'text-primary-600 bg-primary-50' },
    { label: 'Active Candidates', value: overview.activeCandidates, change: 'In screening/interviewing', icon: <Users size={20} />, color: 'text-primary-600 bg-primary-50' },
    { label: 'Interviews This Week', value: overview.interviewsThisWeek, change: 'Scheduled & completed', icon: <Calendar size={20} />, color: 'text-blue-600 bg-blue-50' },
    { label: 'Pending Offers', value: overview.pendingOffers, change: 'Draft, approval & sent', icon: <Award size={20} />, color: 'text-amber-600 bg-amber-50' },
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
      {/* Stats */}
      <div className="grid grid-cols-4 gap-4">
        {stats.map((stat) => (
          <div key={stat.label} className="card p-5">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm text-slate-500 dark:text-slate-400">{stat.label}</p>
                <p className="text-3xl font-bold text-slate-900 dark:text-white mt-1">{stat.value}</p>
                <p className="text-xs text-slate-400 mt-1">{stat.change}</p>
              </div>
              <div className={cn('p-2.5 rounded-xl', stat.color)}>{stat.icon}</div>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-3 gap-6">
        {/* Pipeline Funnel */}
        <div className="col-span-2 card p-6">
          <div className="flex items-center justify-between mb-5">
            <h2 className="font-semibold text-slate-900 dark:text-white">Hiring Pipeline</h2>
            <Link href="/recruiter/pipeline" className="text-xs text-primary-600 flex items-center gap-1 hover:gap-2 transition-all">
              Full view <ArrowRight size={12} />
            </Link>
          </div>
          <div className="space-y-3">
            {pipeline.map((stage) => (
              <div key={stage.stage} className="flex items-center gap-3">
                <span className="text-xs text-slate-500 w-24 text-right">{STAGE_LABEL[stage.stage] ?? stage.stage}</span>
                <div className="flex-1 bg-slate-100 dark:bg-slate-700 rounded-full h-2.5">
                  <div
                    className={cn('h-2.5 rounded-full transition-all', STAGE_COLOR[stage.stage] ?? 'bg-slate-400')}
                    style={{ width: `${(stage.count / maxCount) * 100}%` }}
                  />
                </div>
                <span className="text-sm font-semibold text-slate-700 dark:text-slate-300 w-6">{stage.count}</span>
              </div>
            ))}
            {pipeline.length === 0 && <p className="text-sm text-slate-400 text-center py-4">No pipeline data yet.</p>}
          </div>
        </div>

        {/* AI Insights placeholder */}
        <div className="card p-6 bg-gradient-to-br from-primary-50 to-brand-50 dark:from-primary-900/20 dark:to-brand-900/20 border-primary-100 dark:border-primary-800">
          <div className="flex items-center gap-2 mb-4">
            <Sparkles size={16} className="text-primary-600" />
            <h2 className="font-semibold text-slate-900 dark:text-white text-sm">AI Insights</h2>
          </div>
          <div className="space-y-3">
            <div className="p-3 bg-white dark:bg-slate-800 rounded-xl border border-primary-100 dark:border-slate-700">
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {overview.activeCandidates} candidates are actively progressing through your pipeline.
              </p>
            </div>
            <div className="p-3 bg-white dark:bg-slate-800 rounded-xl border border-primary-100 dark:border-slate-700">
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {overview.pendingOffers} offer{overview.pendingOffers !== 1 ? 's' : ''} awaiting response. Review them to avoid expiry.
              </p>
            </div>
            <div className="p-3 bg-white dark:bg-slate-800 rounded-xl border border-primary-100 dark:border-slate-700">
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {overview.interviewsThisWeek} interview{overview.interviewsThisWeek !== 1 ? 's' : ''} this week. Ensure all feedback is submitted promptly.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Recent Activity */}
      <div className="card p-6">
        <div className="flex items-center justify-between mb-5">
          <h2 className="font-semibold text-slate-900 dark:text-white">Recent Applications</h2>
          <span className="text-xs text-slate-400">Latest 5</span>
        </div>
        {recent.length === 0 ? (
          <p className="text-sm text-slate-400 text-center py-4">No recent applications.</p>
        ) : (
          <div className="space-y-0 divide-y divide-slate-100 dark:divide-slate-700">
            {recent.map((app) => {
              const name = `${app.candidate?.firstName ?? ''} ${app.candidate?.lastName ?? ''}`.trim() || 'Unknown';
              const initials = name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2);
              return (
                <div key={app.id} className="flex items-center justify-between py-3.5">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 bg-gradient-to-br from-primary-400 to-primary-500 rounded-lg flex items-center justify-center text-white font-semibold text-xs flex-shrink-0">
                      {initials}
                    </div>
                    <div>
                      <p className="text-sm font-medium text-slate-900 dark:text-white">{name}</p>
                      <p className="text-xs text-slate-500">
                        {STAGE_LABEL[app.stage] ?? app.stage} · <span className="text-slate-400">{app.job?.title ?? '—'}</span>
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    {app.aiScore != null && (
                      <div className={cn('text-xs font-semibold px-2 py-0.5 rounded-full', app.aiScore >= 85 ? 'bg-emerald-50 text-emerald-700' : app.aiScore >= 70 ? 'bg-amber-50 text-amber-700' : 'bg-slate-100 text-slate-600')}>
                        AI {app.aiScore}%
                      </div>
                    )}
                    <div className="flex items-center gap-1 text-xs text-slate-400">
                      <Clock size={11} />
                      {formatRelativeTime(app.updatedAt)}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
