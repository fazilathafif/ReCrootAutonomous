'use client';

import { useState, useEffect } from 'react';
import { BookOpen, Zap, Loader2, AlertCircle, RefreshCw, Clock, GraduationCap, Code2, ExternalLink } from 'lucide-react';
import { cn } from '@/lib/utils';
import { candidatesApi } from '@/lib/api';

interface Resource { title: string; type: string; duration: string }
interface SkillArea { name: string; reason: string; level: string; resources: Resource[] }

const LEVEL_COLOR: Record<string, string> = {
  beginner:     'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
  intermediate: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
  advanced:     'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300',
};

const TYPE_ICON: Record<string, React.ReactNode> = {
  course:   <GraduationCap size={13} />,
  book:     <BookOpen size={13} />,
  tutorial: <Code2 size={13} />,
  project:  <Zap size={13} />,
};

export default function LearningPathPage() {
  const [skillAreas, setSkillAreas] = useState<SkillArea[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const { data } = await candidatesApi.learningPath();
      setSkillAreas(data.skillAreas ?? []);
    } catch {
      setError('Could not generate learning path. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-4">
        <div className="w-14 h-14 bg-primary-100 dark:bg-primary-900/40 rounded-2xl flex items-center justify-center">
          <Zap size={24} className="text-primary-600 animate-pulse" />
        </div>
        <div className="text-center">
          <p className="font-semibold text-slate-900 dark:text-white">Generating your learning path…</p>
          <p className="text-sm text-slate-400 mt-1">AI is analysing your profile and career goals</p>
        </div>
        <Loader2 size={20} className="animate-spin text-slate-400" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="card p-10 text-center max-w-sm mx-auto mt-10">
        <AlertCircle size={32} className="text-red-400 mx-auto mb-3" />
        <p className="text-sm text-slate-600 dark:text-slate-300 mb-4">{error}</p>
        <button onClick={load} className="btn-primary text-sm flex items-center gap-2 mx-auto">
          <RefreshCw size={14} /> Try again
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-slide-up max-w-2xl">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <GraduationCap size={20} className="text-primary-600" /> Your Learning Path
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">AI-personalised skill development plan based on your profile and target roles</p>
        </div>
        <button
          onClick={load}
          className="btn-secondary text-xs flex items-center gap-1.5 flex-shrink-0"
        >
          <RefreshCw size={13} /> Refresh
        </button>
      </div>

      {/* Skill areas */}
      {skillAreas.map((area, i) => (
        <div key={i} className="card p-6 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-primary-100 dark:bg-primary-900/40 rounded-xl flex items-center justify-center flex-shrink-0">
                <Code2 size={18} className="text-primary-600" />
              </div>
              <div>
                <h2 className="font-semibold text-slate-900 dark:text-white">{area.name}</h2>
                <p className="text-xs text-slate-500 mt-0.5">{area.reason}</p>
              </div>
            </div>
            <span className={cn('text-xs font-medium px-2.5 py-1 rounded-full capitalize flex-shrink-0', LEVEL_COLOR[area.level] ?? LEVEL_COLOR['intermediate'])}>
              {area.level}
            </span>
          </div>

          {/* Resources */}
          <div className="space-y-2">
            {(area.resources ?? []).map((r, j) => (
              <div key={j} className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800">
                <div className="w-7 h-7 bg-white dark:bg-slate-700 rounded-lg shadow-sm flex items-center justify-center flex-shrink-0 text-slate-500">
                  {TYPE_ICON[r.type] ?? <BookOpen size={13} />}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-slate-900 dark:text-white truncate">{r.title}</p>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-xs text-slate-400 capitalize">{r.type}</span>
                    {r.duration && (
                      <span className="flex items-center gap-0.5 text-xs text-slate-400">
                        <Clock size={10} /> {r.duration}
                      </span>
                    )}
                  </div>
                </div>
                <ExternalLink size={13} className="text-slate-300 flex-shrink-0" />
              </div>
            ))}
          </div>
        </div>
      ))}

      {skillAreas.length === 0 && (
        <div className="card p-12 text-center">
          <BookOpen size={28} className="text-slate-300 mx-auto mb-3" />
          <p className="font-semibold text-slate-700 dark:text-slate-300">No learning path generated</p>
          <p className="text-sm text-slate-400 mt-1">Complete your profile first, then try again.</p>
        </div>
      )}
    </div>
  );
}
