'use client';

import { useState, useEffect, useCallback } from 'react';
import { Network, Zap, Briefcase, Loader2, RefreshCw } from 'lucide-react';
import { cn } from '@/lib/utils';
import { skillsApi, candidatesApi } from '@/lib/api';

interface AdjacentSkill { skill: string; confidence: number; rationale: string; }
interface TransferableRole { role: string; fitScore: number; }
interface Cluster { clusterName: string; skills: string[]; }

interface SkillIntelligence {
  adjacentSkills: AdjacentSkill[];
  transferableRoles: TransferableRole[];
  clusters: Cluster[];
  cached?: boolean;
}

export default function CandidateSkillsPage() {
  const [skills, setSkills] = useState<string[]>([]);
  const [intel, setIntel] = useState<SkillIntelligence | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadProfile = useCallback(async () => {
    try {
      const { data } = await candidatesApi.me();
      setSkills(data.candidate?.skills ?? []);
    } catch { /* silently fail */ }
  }, []);

  const loadIntel = useCallback(async (skillList: string[]) => {
    if (skillList.length === 0) { setLoading(false); return; }
    try {
      const { data } = await skillsApi.intelligence(skillList);
      setIntel(data);
    } catch { /* silently fail */ }
    finally { setLoading(false); setRefreshing(false); }
  }, []);

  useEffect(() => {
    loadProfile().then(() => {});
  }, [loadProfile]);

  useEffect(() => {
    if (skills.length > 0) loadIntel(skills);
    else setLoading(false);
  }, [skills, loadIntel]);

  function handleRefresh() {
    setRefreshing(true);
    loadIntel(skills);
  }

  const CONFIDENCE_COLOR = (c: number) =>
    c >= 0.8 ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
    c >= 0.6 ? 'bg-blue-50 text-blue-700 border-blue-200' :
    'bg-slate-50 text-slate-600 border-slate-200';

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64 text-slate-400">
        <Loader2 size={24} className="animate-spin mr-2" /> Analysing your skills…
      </div>
    );
  }

  if (skills.length === 0) {
    return (
      <div className="card p-12 text-center">
        <Network size={32} className="mx-auto text-slate-300 mb-3" />
        <p className="text-sm text-slate-500">No skills found on your profile. Add skills in your Profile to unlock the Skills Map.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-slide-up">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-gradient-to-br from-primary-600 to-primary-600">
            <Network size={20} className="text-white" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900 dark:text-white">Skills Intelligence Map</h1>
            <p className="text-xs text-slate-500">AI-powered analysis of your {skills.length} skills</p>
          </div>
        </div>
        <button onClick={handleRefresh} disabled={refreshing} className="btn-secondary flex items-center gap-1.5 text-xs">
          <RefreshCw size={12} className={refreshing ? 'animate-spin' : ''} /> Refresh
        </button>
      </div>

      {/* Current clusters */}
      <div className="card p-6">
        <h2 className="font-semibold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
          <Network size={14} className="text-slate-400" /> Your Skill Clusters
        </h2>
        {intel?.clusters && intel.clusters.length > 0 ? (
          <div className="grid grid-cols-2 gap-4">
            {intel.clusters.map((c) => (
              <div key={c.clusterName} className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800">
                <p className="text-xs font-semibold text-slate-500 uppercase mb-2">{c.clusterName}</p>
                <div className="flex flex-wrap gap-1.5">
                  {c.skills.map((s) => (
                    <span key={s} className="text-xs px-2 py-0.5 bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-full text-slate-700 dark:text-slate-200">
                      {s}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-slate-400 text-center py-4">No clusters generated yet.</p>
        )}
      </div>

      <div className="grid grid-cols-2 gap-6">
        {/* Adjacent skills */}
        <div className="card p-6">
          <h2 className="font-semibold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
            <Zap size={14} className="text-amber-400" /> Skills You Can Learn Quickly
          </h2>
          {intel?.adjacentSkills && intel.adjacentSkills.length > 0 ? (
            <div className="space-y-2">
              {intel.adjacentSkills.map((s) => (
                <div key={s.skill} className="flex items-center gap-3">
                  <span className={cn('text-xs px-2 py-0.5 rounded-full border font-medium', CONFIDENCE_COLOR(s.confidence))}>
                    {s.skill}
                  </span>
                  <span className="flex-1 text-xs text-slate-500 truncate">{s.rationale}</span>
                  <span className="text-xs text-slate-400 shrink-0">{Math.round(s.confidence * 100)}%</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-400 text-center py-4">No suggestions yet.</p>
          )}
        </div>

        {/* Transferable roles */}
        <div className="card p-6">
          <h2 className="font-semibold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
            <Briefcase size={14} className="text-primary-600" /> Roles You Can Transition To
          </h2>
          {intel?.transferableRoles && intel.transferableRoles.length > 0 ? (
            <div className="space-y-3">
              {intel.transferableRoles.map((r) => (
                <div key={r.role}>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm font-medium text-slate-700 dark:text-slate-200">{r.role}</span>
                    <span className={cn('text-xs font-bold', r.fitScore >= 80 ? 'text-emerald-600' : r.fitScore >= 60 ? 'text-amber-600' : 'text-slate-400')}>
                      {r.fitScore}%
                    </span>
                  </div>
                  <div className="h-2 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                    <div
                      className={cn('h-2 rounded-full', r.fitScore >= 80 ? 'bg-emerald-400' : r.fitScore >= 60 ? 'bg-amber-400' : 'bg-slate-300')}
                      style={{ width: `${r.fitScore}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-400 text-center py-4">No role transitions found.</p>
          )}
        </div>
      </div>
    </div>
  );
}
