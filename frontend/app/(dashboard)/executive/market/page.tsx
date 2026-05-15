'use client';

import { useState, useCallback } from 'react';
import { TrendingUp, Search, Globe, Users, Clock, Wifi, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { marketInsightsApi } from '@/lib/api';

interface MarketInsight {
  role: string;
  location: string;
  talentAvailability: string;
  competingCompanies: string[];
  avgTimeToFill: number;
  remotePossibility: number;
  trendDirection: string;
  keyInsight: string;
}

const AVAILABILITY_COLOR: Record<string, string> = {
  HIGH: 'text-emerald-600 bg-emerald-50',
  MEDIUM: 'text-amber-600 bg-amber-50',
  LOW: 'text-red-600 bg-red-50',
};

const TREND_COLOR: Record<string, string> = {
  GROWING: 'text-emerald-600',
  STABLE: 'text-blue-600',
  DECLINING: 'text-red-500',
};

export default function ExecutiveMarketPage() {
  const [role, setRole] = useState('');
  const [location, setLocation] = useState('Remote');
  const [insight, setInsight] = useState<MarketInsight | null>(null);
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState<{ role: string; location: string; insight: MarketInsight }[]>([]);

  const search = useCallback(async () => {
    if (!role.trim()) return;
    setLoading(true);
    try {
      const { data } = await marketInsightsApi.market(role, location);
      const ins = data.insight as MarketInsight;
      setInsight(ins);
      setHistory((prev) => [{ role, location, insight: ins }, ...prev.filter((h) => h.role !== role || h.location !== location)].slice(0, 10));
    } catch { /* silently fail */ }
    finally { setLoading(false); }
  }, [role, location]);

  return (
    <div className="space-y-6 animate-slide-up">
      <div className="flex items-center gap-3">
        <div className="p-2.5 rounded-xl bg-gradient-to-br from-blue-500 to-primary-600">
          <TrendingUp size={20} className="text-white" />
        </div>
        <div>
          <h1 className="text-lg font-bold text-slate-900 dark:text-white">Labor Market Intelligence</h1>
          <p className="text-xs text-slate-500">AI-powered real-time talent market insights</p>
        </div>
      </div>

      {/* Search */}
      <div className="card p-5">
        <div className="flex gap-3">
          <div className="flex-1 relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              className="input pl-8"
              placeholder='Role title e.g. "Senior React Developer"'
              value={role}
              onChange={(e) => setRole(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && search()}
            />
          </div>
          <input
            className="input w-40"
            placeholder="Location"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && search()}
          />
          <button
            disabled={loading || !role.trim()}
            onClick={search}
            className="btn-primary flex items-center gap-2"
          >
            {loading ? <Loader2 size={14} className="animate-spin" /> : <Search size={14} />}
            Analyse Market
          </button>
        </div>
      </div>

      {insight && (
        <div className="space-y-4 animate-slide-up">
          <div className="grid grid-cols-4 gap-4">
            <div className="card p-4">
              <div className="flex items-center gap-2 mb-2">
                <Users size={14} className="text-slate-400" />
                <span className="text-xs text-slate-500">Talent Availability</span>
              </div>
              <span className={cn('text-sm font-bold px-2 py-0.5 rounded-full', AVAILABILITY_COLOR[insight.talentAvailability] ?? 'bg-slate-100 text-slate-600')}>
                {insight.talentAvailability}
              </span>
            </div>
            <div className="card p-4">
              <div className="flex items-center gap-2 mb-2">
                <Clock size={14} className="text-slate-400" />
                <span className="text-xs text-slate-500">Avg Time to Fill</span>
              </div>
              <p className="text-xl font-bold text-slate-900 dark:text-white">{insight.avgTimeToFill} <span className="text-xs font-normal text-slate-400">days</span></p>
            </div>
            <div className="card p-4">
              <div className="flex items-center gap-2 mb-2">
                <Wifi size={14} className="text-slate-400" />
                <span className="text-xs text-slate-500">Remote Possibility</span>
              </div>
              <p className="text-xl font-bold text-slate-900 dark:text-white">{insight.remotePossibility}%</p>
            </div>
            <div className="card p-4">
              <div className="flex items-center gap-2 mb-2">
                <TrendingUp size={14} className="text-slate-400" />
                <span className="text-xs text-slate-500">Market Trend</span>
              </div>
              <span className={cn('text-sm font-bold', TREND_COLOR[insight.trendDirection] ?? 'text-slate-600')}>
                {insight.trendDirection}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="card p-5">
              <div className="flex items-center gap-2 mb-3">
                <Globe size={14} className="text-slate-400" />
                <h2 className="font-semibold text-slate-900 dark:text-white text-sm">Competing Companies</h2>
              </div>
              <div className="flex flex-wrap gap-2">
                {insight.competingCompanies.map((c) => (
                  <span key={c} className="text-xs px-2.5 py-1 bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-full">
                    {c}
                  </span>
                ))}
              </div>
            </div>

            <div className="card p-5">
              <div className="flex items-center gap-2 mb-3">
                <TrendingUp size={14} className="text-slate-400" />
                <h2 className="font-semibold text-slate-900 dark:text-white text-sm">Key Insight</h2>
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{insight.keyInsight}</p>
              <p className="text-xs text-slate-400 mt-2">
                {insight.role} · {insight.location}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Search history */}
      {history.length > 1 && (
        <div className="card p-5">
          <p className="text-xs font-semibold text-slate-500 uppercase mb-3">Recent Searches</p>
          <div className="flex flex-wrap gap-2">
            {history.slice(1).map((h) => (
              <button
                key={`${h.role}-${h.location}`}
                onClick={() => { setRole(h.role); setLocation(h.location); setInsight(h.insight); }}
                className="text-xs px-3 py-1.5 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
              >
                {h.role} · {h.location}
              </button>
            ))}
          </div>
        </div>
      )}

      {!insight && !loading && (
        <div className="card p-12 text-center text-slate-400">
          <TrendingUp size={32} className="mx-auto mb-3 opacity-30" />
          <p className="text-sm">Enter a role and location to get real-time market intelligence</p>
        </div>
      )}
    </div>
  );
}
