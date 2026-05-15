'use client';

import { TrendingDown, TrendingUp, Users, Clock, DollarSign, Target, Sparkles, Globe } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line, PieChart, Pie, Cell, Legend } from 'recharts';
import { cn } from '@/lib/utils';

const kpis = [
  { label: 'Positions Filled YTD', value: '84', trend: '+12%', up: true },
  { label: 'Avg Time-to-Hire', value: '28d', trend: '-4d vs last Q', up: true },
  { label: 'Cost per Hire', value: '$4,200', trend: '-8% vs last Q', up: true },
  { label: 'Offer Accept Rate', value: '87%', trend: '+3% vs last Q', up: true },
];

const hiringFunnel = [
  { stage: 'Applied', count: 842 },
  { stage: 'Screened', count: 310 },
  { stage: 'Interviewed', count: 148 },
  { stage: 'Offered', count: 97 },
  { stage: 'Hired', count: 84 },
];

const monthlyHires = [
  { month: 'Jan', hired: 6 }, { month: 'Feb', hired: 9 }, { month: 'Mar', hired: 11 },
  { month: 'Apr', hired: 8 }, { month: 'May', hired: 12 }, { month: 'Jun', hired: 7 },
  { month: 'Jul', hired: 14 }, { month: 'Aug', hired: 10 }, { month: 'Sep', hired: 6 },
  { month: 'Oct', hired: 0 }, { month: 'Nov', hired: 0 }, { month: 'Dec', hired: 0 },
];

const sourceData = [
  { name: 'LinkedIn', value: 38, color: '#6366f1' },
  { name: 'Referral', value: 24, color: '#10b981' },
  { name: 'Job Board', value: 21, color: '#f59e0b' },
  { name: 'Sourced', value: 12, color: '#8b5cf6' },
  { name: 'Agency', value: 5, color: '#64748b' },
];

const diversityData = [
  { category: 'Gender (F)', current: 42, target: 50 },
  { category: 'Underrepresented', current: 31, target: 40 },
  { category: 'International', current: 28, target: 35 },
];

const aiInsights = [
  'Engineering hiring velocity is 18% below plan. Recommend expanding sourcing to 2 additional job boards.',
  'Attrition risk elevated in the Sales team — consider proactive backfill planning for Q3.',
  'Top source for engineering hires is LinkedIn (52% conversion). Increase budget allocation by 15%.',
];

export default function ExecutiveDashboard() {
  return (
    <div className="space-y-6 animate-slide-up">
      {/* KPIs */}
      <div className="grid grid-cols-4 gap-4">
        {kpis.map((k) => (
          <div key={k.label} className="card p-5">
            <p className="text-sm text-slate-500">{k.label}</p>
            <p className="text-3xl font-bold text-slate-900 dark:text-white mt-1">{k.value}</p>
            <div className={cn('flex items-center gap-1 text-xs mt-2 font-medium', k.up ? 'text-emerald-600' : 'text-red-500')}>
              {k.up ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
              {k.trend}
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-3 gap-6">
        {/* Hiring Funnel */}
        <div className="card p-6">
          <h2 className="font-semibold text-slate-900 dark:text-white mb-4">Hiring Funnel (YTD)</h2>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={hiringFunnel} layout="vertical" margin={{ left: 10, right: 20 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis type="number" tick={{ fontSize: 11 }} />
              <YAxis type="category" dataKey="stage" tick={{ fontSize: 11 }} width={70} />
              <Tooltip contentStyle={{ borderRadius: 12, border: 'none', boxShadow: '0 4px 20px rgba(0,0,0,0.1)' }} />
              <Bar dataKey="count" fill="#6366f1" radius={[0, 6, 6, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Monthly Hires */}
        <div className="card p-6">
          <h2 className="font-semibold text-slate-900 dark:text-white mb-4">Monthly Hires 2026</h2>
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={monthlyHires}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="month" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip contentStyle={{ borderRadius: 12, border: 'none', boxShadow: '0 4px 20px rgba(0,0,0,0.1)' }} />
              <Line type="monotone" dataKey="hired" stroke="#6366f1" strokeWidth={2.5} dot={{ r: 4, fill: '#6366f1' }} />
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* Source Mix */}
        <div className="card p-6">
          <h2 className="font-semibold text-slate-900 dark:text-white mb-4">Source Mix</h2>
          <ResponsiveContainer width="100%" height={180}>
            <PieChart>
              <Pie data={sourceData} cx="50%" cy="50%" innerRadius={50} outerRadius={75} dataKey="value" paddingAngle={3}>
                {sourceData.map((entry) => (
                  <Cell key={entry.name} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip contentStyle={{ borderRadius: 12, border: 'none' }} />
              <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11 }} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-6">
        {/* Diversity */}
        <div className="card p-6">
          <h2 className="font-semibold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
            <Globe size={15} className="text-primary-500" /> Diversity Metrics
          </h2>
          <div className="space-y-4">
            {diversityData.map((d) => (
              <div key={d.category}>
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="font-medium text-slate-700 dark:text-slate-300">{d.category}</span>
                  <span className="text-slate-500">{d.current}% / <span className="text-slate-400">target {d.target}%</span></span>
                </div>
                <div className="w-full bg-slate-100 dark:bg-slate-700 rounded-full h-2.5 relative overflow-hidden">
                  <div className="h-2.5 bg-primary-500 rounded-full" style={{ width: `${d.current}%` }} />
                  <div className="absolute top-0 h-full w-0.5 bg-slate-400 dark:bg-slate-500" style={{ left: `${d.target}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* AI Insights */}
        <div className="card p-6 bg-gradient-to-br from-primary-50 to-brand-50 dark:from-primary-900/20 dark:to-brand-900/20 border-primary-100 dark:border-primary-800">
          <h2 className="font-semibold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
            <Sparkles size={15} className="text-primary-600" /> Predictive AI Insights
          </h2>
          <div className="space-y-3">
            {aiInsights.map((insight, i) => (
              <div key={i} className="flex gap-3 p-3 bg-white dark:bg-slate-800 rounded-xl border border-primary-100 dark:border-slate-700">
                <div className="w-5 h-5 bg-primary-100 text-primary-700 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 mt-0.5">{i + 1}</div>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{insight}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
