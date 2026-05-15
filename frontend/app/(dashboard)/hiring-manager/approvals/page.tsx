'use client';

import { useEffect, useState, useCallback } from 'react';
import {
  ClipboardList, Loader2, CheckCircle2, XCircle, Clock, ChevronDown, ChevronUp,
  Briefcase, Users, Calendar, AlertTriangle,
} from 'lucide-react';
import { applicationsApi, requisitionsApi } from '@/lib/api';
import { cn } from '@/lib/utils';

const PRIORITY_COLORS: Record<string, string> = {
  URGENT: 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300',
  HIGH:   'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
  MEDIUM: 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300',
  LOW:    'bg-slate-100 text-slate-500',
};

const STAGE_LABELS: Record<string, string> = {
  APPLIED: 'Applied', SCREENING: 'Screening', TECHNICAL_SCREEN: 'Technical',
  FIRST_ROUND: '1st Round', SECOND_ROUND: '2nd Round', FINAL_ROUND: 'Final Round',
  OFFER: 'Offer', HIRED: 'Hired', REJECTED: 'Rejected',
};

const ADVANCE_STAGES: Record<string, string> = {
  FINAL_ROUND: 'OFFER',
  SECOND_ROUND: 'FINAL_ROUND',
  FIRST_ROUND: 'SECOND_ROUND',
};

interface Requisition {
  id: string;
  title: string;
  priority: string;
  openings: number;
  status: string;
  createdAt: string;
  department?: { name: string };
  createdBy?: { firstName: string; lastName: string };
  jobs?: { id: string }[];
}

interface Application {
  id: string;
  stage: string;
  status: string;
  aiScore?: number;
  createdAt: string;
  candidate: { firstName: string; lastName: string; email: string };
  job: { title: string; id: string };
}

export default function ApprovalsPage() {
  const [requisitions, setRequisitions] = useState<Requisition[]>([]);
  const [finalRound, setFinalRound] = useState<Application[]>([]);
  const [offerPending, setOfferPending] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedReq, setExpandedReq] = useState<string | null>(null);
  const [actioning, setActioning] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [reqRes, finalRes, offerRes] = await Promise.all([
        requisitionsApi.list(),
        applicationsApi.list({ stage: 'FINAL_ROUND', limit: '50' }),
        applicationsApi.list({ stage: 'OFFER', limit: '50' }),
      ]);
      setRequisitions(reqRes.data.requisitions ?? []);
      setFinalRound(finalRes.data.applications ?? []);
      setOfferPending(offerRes.data.applications ?? []);
    } catch { /* silently fail */ }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const advanceStage = async (app: Application) => {
    const nextStage = ADVANCE_STAGES[app.stage];
    if (!nextStage) return;
    setActioning(app.id);
    try {
      await applicationsApi.updateStage(app.id, nextStage);
      showToast(`${app.candidate.firstName} moved to ${STAGE_LABELS[nextStage]}`);
      load();
    } catch { showToast('Failed to update stage'); }
    finally { setActioning(null); }
  };

  const rejectApplication = async (appId: string) => {
    setActioning(appId);
    try {
      await applicationsApi.updateStatus(appId, 'REJECTED');
      showToast('Application rejected');
      load();
    } catch { showToast('Failed to reject'); }
    finally { setActioning(null); }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64 text-slate-400">
        <Loader2 size={24} className="animate-spin mr-2" /> Loading approvals…
      </div>
    );
  }

  const pendingReqs = requisitions.filter((r) => r.status === 'PENDING' || !r.status || r.status === 'OPEN');
  const allPendingApps = [...finalRound, ...offerPending];

  return (
    <div className="space-y-6 animate-slide-up">
      {/* Toast */}
      {toast && (
        <div className="fixed top-4 right-4 z-50 bg-slate-900 text-white text-sm px-4 py-2.5 rounded-xl shadow-lg animate-fade-in">
          {toast}
        </div>
      )}

      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="p-2.5 rounded-xl bg-amber-100 dark:bg-amber-900/30">
          <ClipboardList size={20} className="text-amber-600" />
        </div>
        <div>
          <h1 className="text-lg font-bold text-slate-900 dark:text-white">Approvals</h1>
          <p className="text-xs text-slate-500">Requisitions and candidates pending your decision</p>
        </div>
      </div>

      {/* Summary chips */}
      <div className="flex items-center gap-3 flex-wrap">
        {[
          { label: 'Pending Requisitions', value: pendingReqs.length, color: 'bg-amber-50 text-amber-700 dark:bg-amber-900/20 dark:text-amber-300', icon: <Briefcase size={14} /> },
          { label: 'Final Round', value: finalRound.length, color: 'bg-primary-50 text-primary-700 dark:bg-primary-900/20 dark:text-primary-300', icon: <Users size={14} /> },
          { label: 'Offer Stage', value: offerPending.length, color: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-300', icon: <CheckCircle2 size={14} /> },
        ].map((chip) => (
          <div key={chip.label} className={cn('flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-semibold', chip.color)}>
            {chip.icon}
            <span>{chip.value} {chip.label}</span>
          </div>
        ))}
      </div>

      {/* Requisitions pending review */}
      <div className="card">
        <div className="p-5 border-b border-slate-100 dark:border-slate-700 flex items-center gap-2">
          <Briefcase size={16} className="text-amber-500" />
          <h2 className="font-semibold text-slate-900 dark:text-white">Requisitions Pending Review</h2>
          <span className="ml-auto text-xs bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300 font-bold px-2 py-0.5 rounded-full">
            {pendingReqs.length}
          </span>
        </div>
        {pendingReqs.length === 0 ? (
          <div className="p-8 text-center text-slate-400 text-sm">No requisitions pending review.</div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-700">
            {pendingReqs.map((req) => (
              <div key={req.id}>
                <div
                  className="p-4 flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer transition-colors"
                  onClick={() => setExpandedReq(expandedReq === req.id ? null : req.id)}
                >
                  <div className="flex items-start gap-3 flex-1 min-w-0">
                    <div className="w-9 h-9 bg-gradient-to-br from-amber-400 to-orange-500 rounded-xl flex items-center justify-center flex-shrink-0">
                      <Briefcase size={16} className="text-white" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">{req.title}</p>
                      <p className="text-xs text-slate-400 mt-0.5">
                        {req.department?.name ?? 'No department'} · {req.openings} opening{req.openings !== 1 ? 's' : ''}
                        {req.createdBy && ` · Raised by ${req.createdBy.firstName} ${req.createdBy.lastName}`}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 ml-3">
                    <span className={cn('text-xs font-semibold px-2 py-0.5 rounded-full', PRIORITY_COLORS[req.priority] ?? 'bg-slate-100 text-slate-500')}>
                      {req.priority}
                    </span>
                    <span className="text-xs text-slate-400 hidden sm:inline">
                      {new Date(req.createdAt).toLocaleDateString()}
                    </span>
                    {expandedReq === req.id ? <ChevronUp size={16} className="text-slate-400" /> : <ChevronDown size={16} className="text-slate-400" />}
                  </div>
                </div>
                {expandedReq === req.id && (
                  <div className="px-4 pb-4 bg-slate-50 dark:bg-slate-800/30 border-t border-slate-100 dark:border-slate-700">
                    <div className="pt-3 flex items-center gap-2">
                      <span className="text-xs text-slate-500 flex-1">Linked jobs: {req.jobs?.length ?? 0}</span>
                      <div className="flex gap-2">
                        <button
                          className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg transition-colors"
                        >
                          <CheckCircle2 size={13} /> Approve
                        </button>
                        <button
                          className="flex items-center gap-1.5 px-3 py-1.5 bg-red-100 hover:bg-red-200 text-red-700 text-xs font-semibold rounded-lg transition-colors dark:bg-red-900/40 dark:hover:bg-red-900/60 dark:text-red-300"
                        >
                          <XCircle size={13} /> Reject
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Candidates awaiting decision */}
      <div className="card">
        <div className="p-5 border-b border-slate-100 dark:border-slate-700 flex items-center gap-2">
          <Users size={16} className="text-primary-500" />
          <h2 className="font-semibold text-slate-900 dark:text-white">Candidates Awaiting Decision</h2>
          <span className="ml-auto text-xs bg-primary-100 dark:bg-primary-900/40 text-primary-700 dark:text-primary-300 font-bold px-2 py-0.5 rounded-full">
            {allPendingApps.length}
          </span>
        </div>
        {allPendingApps.length === 0 ? (
          <div className="p-8 text-center text-slate-400 text-sm">No candidates pending a decision.</div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-700">
            {allPendingApps.map((app) => {
              const name = `${app.candidate?.firstName ?? ''} ${app.candidate?.lastName ?? ''}`.trim() || 'Unknown';
              const initials = name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2);
              const nextStage = ADVANCE_STAGES[app.stage];
              const isOffer = app.stage === 'OFFER';
              const isBusy = actioning === app.id;

              return (
                <div key={app.id} className="p-4 flex items-center gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                  <div className="w-9 h-9 bg-gradient-to-br from-primary-400 to-primary-600 rounded-xl flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
                    {initials}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">{name}</p>
                    <p className="text-xs text-slate-400 truncate">{app.job?.title ?? '—'} · {app.candidate?.email}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {app.aiScore != null && (
                      <span className={cn('text-xs font-semibold px-2 py-0.5 rounded-full', app.aiScore >= 85 ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700')}>
                        {app.aiScore}%
                      </span>
                    )}
                    <span className={cn('text-xs font-semibold px-2.5 py-0.5 rounded-full',
                      isOffer ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300'
                              : 'bg-primary-100 text-primary-700 dark:bg-primary-900/40 dark:text-primary-300'
                    )}>
                      {STAGE_LABELS[app.stage] ?? app.stage}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {nextStage && (
                      <button
                        disabled={isBusy}
                        onClick={() => advanceStage(app)}
                        className="flex items-center gap-1 px-2.5 py-1.5 bg-primary-600 hover:bg-primary-700 disabled:opacity-50 text-white text-xs font-semibold rounded-lg transition-colors"
                      >
                        {isBusy ? <Loader2 size={12} className="animate-spin" /> : <CheckCircle2 size={12} />}
                        {STAGE_LABELS[nextStage]}
                      </button>
                    )}
                    {isOffer && (
                      <div className="flex items-center gap-1 text-xs text-emerald-600 font-semibold px-2 py-1.5">
                        <CheckCircle2 size={13} /> Offer out
                      </div>
                    )}
                    <button
                      disabled={isBusy}
                      onClick={() => rejectApplication(app.id)}
                      className="p-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 text-slate-400 hover:text-red-600 disabled:opacity-50 transition-colors"
                      title="Reject"
                    >
                      <XCircle size={16} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* No pending items state */}
      {pendingReqs.length === 0 && allPendingApps.length === 0 && (
        <div className="card p-12 text-center">
          <div className="w-14 h-14 bg-emerald-100 dark:bg-emerald-900/30 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <CheckCircle2 size={24} className="text-emerald-600" />
          </div>
          <p className="text-slate-700 dark:text-slate-300 font-semibold">All caught up!</p>
          <p className="text-slate-400 text-sm mt-1">No pending approvals right now.</p>
        </div>
      )}
    </div>
  );
}
