'use client';

import { useState, useEffect, useCallback } from 'react';
import { PackageCheck, CheckCircle, Circle, ChevronDown, ChevronUp, Loader2, Save } from 'lucide-react';
import { cn } from '@/lib/utils';
import { workforceApi } from '@/lib/api';

const DEFAULT_ITEMS = [
  'Send offer letter',
  'Collect signed documents',
  'Set up system access',
  'Assign onboarding buddy',
  'Schedule orientation',
  'Complete background check',
];

interface ChecklistItem { label: string; done: boolean; doneAt?: string; }
interface OnboardingApp {
  applicationId: string;
  candidate: { firstName: string; lastName: string; email: string };
  job: { title: string };
  progress: number;
  totalItems: number;
  doneItems: number;
  hasChecklist: boolean;
}

export default function OnboardingPage() {
  const [apps, setApps] = useState<OnboardingApp[]>([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [checklists, setChecklists] = useState<Record<string, ChecklistItem[]>>({});
  const [saving, setSaving] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await workforceApi.listHiredOnboarding();
      setApps(data.applications ?? []);
    } catch { /* silently fail */ }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function openChecklist(appId: string) {
    if (expanded === appId) { setExpanded(null); return; }
    setExpanded(appId);
    if (!checklists[appId]) {
      try {
        const { data } = await workforceApi.getOnboarding(appId);
        const items: ChecklistItem[] = data.items ?? DEFAULT_ITEMS.map((l) => ({ label: l, done: false }));
        setChecklists((prev) => ({ ...prev, [appId]: items }));
      } catch {
        setChecklists((prev) => ({ ...prev, [appId]: DEFAULT_ITEMS.map((l) => ({ label: l, done: false })) }));
      }
    }
  }

  function toggleItem(appId: string, idx: number) {
    setChecklists((prev) => {
      const items = [...(prev[appId] ?? [])];
      items[idx] = { ...items[idx], done: !items[idx].done, doneAt: !items[idx].done ? new Date().toISOString() : undefined };
      return { ...prev, [appId]: items };
    });
  }

  async function saveChecklist(appId: string) {
    setSaving(appId);
    try {
      await workforceApi.upsertOnboarding(appId, checklists[appId] ?? []);
      await load();
    } catch { /* silently fail */ }
    finally { setSaving(null); }
  }

  const totalProgress = apps.length > 0
    ? Math.round(apps.reduce((s, a) => s + a.progress, 0) / apps.length)
    : 0;

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64 text-slate-400">
        <Loader2 size={24} className="animate-spin mr-2" /> Loading onboarding data…
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-slide-up">
      <div className="flex items-center gap-3">
        <div className="p-2.5 rounded-xl bg-gradient-to-br from-teal-500 to-emerald-500">
          <PackageCheck size={20} className="text-white" />
        </div>
        <div>
          <h1 className="text-lg font-bold text-slate-900 dark:text-white">Onboarding Tracker</h1>
          <p className="text-xs text-slate-500">{apps.length} hired candidates — avg {totalProgress}% complete</p>
        </div>
      </div>

      {apps.length === 0 ? (
        <div className="card p-12 text-center">
          <PackageCheck size={32} className="mx-auto text-slate-300 mb-3" />
          <p className="text-sm text-slate-500">No hired candidates yet. Onboarding checklists will appear here.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {apps.map((app) => {
            const items = checklists[app.applicationId];
            const isExpanded = expanded === app.applicationId;
            return (
              <div key={app.applicationId} className="card overflow-hidden">
                <button
                  className="w-full flex items-center gap-4 p-4 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50"
                  onClick={() => openChecklist(app.applicationId)}
                >
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-teal-400 to-emerald-400 flex items-center justify-center text-white font-bold text-sm shrink-0">
                    {app.candidate.firstName[0]}{app.candidate.lastName[0]}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-slate-900 dark:text-white">
                      {app.candidate.firstName} {app.candidate.lastName}
                    </p>
                    <p className="text-xs text-slate-400">{app.job.title}</p>
                  </div>
                  <div className="text-right mr-3">
                    <div className="flex items-center gap-2 mb-1">
                      <div className="w-24 h-1.5 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                        <div
                          className={cn('h-1.5 rounded-full', app.progress >= 100 ? 'bg-emerald-400' : 'bg-teal-400')}
                          style={{ width: `${app.progress}%` }}
                        />
                      </div>
                      <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">{app.progress}%</span>
                    </div>
                    <p className="text-xs text-slate-400">{app.doneItems}/{app.totalItems || DEFAULT_ITEMS.length} tasks</p>
                  </div>
                  {isExpanded ? <ChevronUp size={16} className="text-slate-400 shrink-0" /> : <ChevronDown size={16} className="text-slate-400 shrink-0" />}
                </button>

                {isExpanded && (
                  <div className="border-t border-slate-100 dark:border-slate-700 p-4 space-y-2">
                    {(items ?? DEFAULT_ITEMS.map((l) => ({ label: l, done: false }))).map((item, idx) => (
                      <button
                        key={idx}
                        onClick={() => toggleItem(app.applicationId, idx)}
                        className="w-full flex items-center gap-3 p-2.5 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors text-left"
                      >
                        {item.done
                          ? <CheckCircle size={16} className="text-emerald-500 shrink-0" />
                          : <Circle size={16} className="text-slate-300 shrink-0" />}
                        <span className={cn('text-sm', item.done ? 'line-through text-slate-400' : 'text-slate-700 dark:text-slate-200')}>
                          {item.label}
                        </span>
                        {item.done && item.doneAt && (
                          <span className="ml-auto text-xs text-slate-400 shrink-0">
                            {new Date(item.doneAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                          </span>
                        )}
                      </button>
                    ))}
                    <div className="flex justify-end pt-2">
                      <button
                        onClick={() => saveChecklist(app.applicationId)}
                        disabled={saving === app.applicationId}
                        className="btn-primary text-xs flex items-center gap-1.5"
                      >
                        {saving === app.applicationId ? <Loader2 size={12} className="animate-spin" /> : <Save size={12} />}
                        Save Progress
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
