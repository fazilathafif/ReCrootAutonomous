'use client';

import { useState, useEffect, useCallback } from 'react';
import { cn, STAGE_LABELS } from '@/lib/utils';
import { MoreHorizontal, Sparkles, Search, ClipboardCheck, Loader2 } from 'lucide-react';
import { applicationsApi } from '@/lib/api';

type Stage = keyof typeof STAGE_LABELS;

interface KanbanCard {
  id: string;
  name: string;
  role: string;
  score: number | null;
  daysInStage: number;
  source: string;
  avatar: string;
  assessmentScore: number | null;
  assessmentPassed: boolean | null;
}

const STAGES: Stage[] = ['APPLIED', 'PHONE_SCREEN', 'TECHNICAL_SCREEN', 'FIRST_ROUND', 'SECOND_ROUND', 'FINAL_ROUND', 'OFFER'];

const STAGE_COLORS: Record<string, string> = {
  APPLIED: 'border-t-slate-400',
  PHONE_SCREEN: 'border-t-blue-400',
  TECHNICAL_SCREEN: 'border-t-primary-400',
  FIRST_ROUND: 'border-t-brand-400',
  SECOND_ROUND: 'border-t-brand-600',
  FINAL_ROUND: 'border-t-pink-400',
  OFFER: 'border-t-amber-400',
  HIRED: 'border-t-emerald-400',
};

function getInitials(name: string) {
  return name.split(' ').map(p => p[0]).join('').toUpperCase().slice(0, 2);
}

function daysSince(date: string) {
  return Math.floor((Date.now() - new Date(date).getTime()) / 86400000);
}

function ScoreBadge({ score }: { score: number }) {
  return (
    <span className={cn(
      'text-xs font-semibold px-1.5 py-0.5 rounded-md flex items-center gap-0.5',
      score >= 85 ? 'bg-emerald-100 text-emerald-700' : score >= 70 ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-600'
    )}>
      <Sparkles size={9} /> {score}%
    </span>
  );
}

export default function PipelinePage() {
  const [cards, setCards] = useState<Record<Stage, KanbanCard[]>>(
    Object.fromEntries(STAGES.map(s => [s, []])) as Record<Stage, KanbanCard[]>
  );
  const [loading, setLoading] = useState(true);
  const [dragId, setDragId] = useState<string | null>(null);
  const [dragFrom, setDragFrom] = useState<Stage | null>(null);
  const [over, setOver] = useState<Stage | null>(null);
  const [search, setSearch] = useState('');

  const loadApplications = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await applicationsApi.list({ limit: 200 });
      const grouped: Record<Stage, KanbanCard[]> = Object.fromEntries(STAGES.map(s => [s, []])) as Record<Stage, KanbanCard[]>;

      for (const app of data.applications ?? []) {
        const stage = app.stage as Stage;
        if (!STAGES.includes(stage)) continue;
        if (app.status === 'WITHDRAWN' || app.status === 'REJECTED') continue;

        const name = `${app.candidate?.firstName ?? ''} ${app.candidate?.lastName ?? ''}`.trim();
        grouped[stage].push({
          id: app.id,
          name: name || 'Unknown',
          role: app.job?.title ?? 'Unknown role',
          score: app.aiScore ?? null,
          daysInStage: daysSince(app.updatedAt ?? app.createdAt),
          source: app.candidate?.source ?? 'DIRECT',
          avatar: getInitials(name || '?'),
          assessmentScore: app.assessment?.score ?? null,
          assessmentPassed: app.assessment?.passed ?? null,
        });
      }

      setCards(grouped);
    } catch (err) {
      console.error('Failed to load pipeline', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadApplications(); }, [loadApplications]);

  async function handleDrop(to: Stage) {
    if (!dragId || !dragFrom || dragFrom === to) {
      setDragId(null); setDragFrom(null); setOver(null);
      return;
    }
    const card = cards[dragFrom].find((c) => c.id === dragId);
    if (!card) return;

    // Optimistic update
    setCards((prev) => ({
      ...prev,
      [dragFrom]: prev[dragFrom].filter((c) => c.id !== dragId),
      [to]: [...prev[to], { ...card, daysInStage: 0 }],
    }));
    setDragId(null); setDragFrom(null); setOver(null);

    try {
      await applicationsApi.updateStage(dragId, to);
    } catch {
      // Revert on failure
      setCards((prev) => ({
        ...prev,
        [to]: prev[to].filter((c) => c.id !== dragId),
        [dragFrom]: [...prev[dragFrom], card],
      }));
    }
  }

  const filteredCards = (stage: Stage) =>
    cards[stage].filter((c) => !search || c.name.toLowerCase().includes(search.toLowerCase()));

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64 text-slate-400">
        <Loader2 size={24} className="animate-spin mr-2" /> Loading pipeline…
      </div>
    );
  }

  return (
    <div className="space-y-4 animate-slide-up">
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-500">Drag cards between stages to move candidates through the pipeline</p>
        <div className="relative">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            className="input pl-8 w-48"
            placeholder="Search candidates…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      <div className="flex gap-3 overflow-x-auto pb-4" style={{ minHeight: 600 }}>
        {STAGES.map((stage) => (
          <div
            key={stage}
            className={cn(
              'flex-shrink-0 w-60 flex flex-col rounded-2xl border-2 border-t-4 bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 transition-all',
              STAGE_COLORS[stage],
              over === stage && 'border-primary-300 dark:border-primary-700 bg-primary-50 dark:bg-primary-900/20'
            )}
            onDragOver={(e) => { e.preventDefault(); setOver(stage); }}
            onDragLeave={() => setOver(null)}
            onDrop={() => handleDrop(stage)}
          >
            <div className="p-3 flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">{STAGE_LABELS[stage]}</p>
                <p className="text-xs text-slate-400">{filteredCards(stage).length} candidates</p>
              </div>
            </div>

            <div className="flex-1 px-2 pb-2 space-y-2 overflow-y-auto">
              {filteredCards(stage).map((card) => (
                <div
                  key={card.id}
                  draggable
                  onDragStart={() => { setDragId(card.id); setDragFrom(stage); }}
                  onDragEnd={() => { setDragId(null); setDragFrom(null); setOver(null); }}
                  className={cn(
                    'card p-3 cursor-grab active:cursor-grabbing hover:shadow-md transition-all select-none',
                    dragId === card.id && 'opacity-50 scale-95'
                  )}
                >
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 bg-gradient-to-br from-primary-400 to-primary-500 rounded-lg flex items-center justify-center text-white font-semibold text-xs flex-shrink-0">
                        {card.avatar}
                      </div>
                      <p className="text-xs font-semibold text-slate-900 dark:text-white leading-tight">{card.name}</p>
                    </div>
                    <button className="text-slate-300 hover:text-slate-500">
                      <MoreHorizontal size={14} />
                    </button>
                  </div>
                  <p className="text-xs text-slate-500 mb-2 truncate">{card.role}</p>
                  <div className="flex items-center justify-between">
                    {card.score !== null ? <ScoreBadge score={card.score} /> : <span />}
                    <span className="text-xs px-1.5 py-0.5 bg-slate-100 dark:bg-slate-700 text-slate-500 rounded-md">{card.source}</span>
                  </div>
                  {card.assessmentScore !== null && (
                    <div className="mt-2 flex items-center gap-1.5">
                      <ClipboardCheck size={10} className={cn(card.assessmentPassed ? 'text-emerald-500' : 'text-red-400')} />
                      <span className={cn('text-xs font-semibold', card.assessmentPassed ? 'text-emerald-600' : 'text-red-500')}>
                        {card.assessmentScore}% exam
                      </span>
                    </div>
                  )}
                  <p className="text-xs text-slate-400 mt-2">{card.daysInStage}d in stage</p>
                </div>
              ))}
              {filteredCards(stage).length === 0 && (
                <p className="text-xs text-slate-300 dark:text-slate-600 text-center py-4">No candidates</p>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
