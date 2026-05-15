'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Plus, FileText, Users, TrendingUp, CheckCircle2, Clock, Archive, Loader2 } from 'lucide-react';
import { cn, formatDate } from '@/lib/utils';
import { assessmentsApi } from '@/lib/api';

interface Template {
  id: string;
  title: string;
  description: string | null;
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  duration: number;
  passingScore: number;
  createdAt: string;
  job: { title: string } | null;
  _count: { questions: number; assignments: number };
  avgScore: number | null;
  passRate: number | null;
  totalAttempts: number;
}

const STATUS_ICONS: Record<string, React.ReactNode> = {
  PUBLISHED: <CheckCircle2 size={13} className="text-emerald-500" />,
  DRAFT: <Clock size={13} className="text-amber-500" />,
  ARCHIVED: <Archive size={13} className="text-slate-400" />,
};

const STATUS_COLORS: Record<string, string> = {
  PUBLISHED: 'bg-emerald-100 text-emerald-700',
  DRAFT: 'bg-amber-100 text-amber-700',
  ARCHIVED: 'bg-slate-100 text-slate-500',
};

export default function RecruiterAssessmentsPage() {
  const [templates, setTemplates] = useState<Template[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    assessmentsApi.list()
      .then(({ data }) => setTemplates(data.templates ?? []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const published = templates.filter((t) => t.status === 'PUBLISHED').length;
  const totalAttempts = templates.reduce((s, t) => s + t.totalAttempts, 0);
  const withAttempts = templates.filter((t) => t.totalAttempts > 0);
  const overallPassRate = withAttempts.length
    ? Math.round(withAttempts.reduce((s, t) => s + (t.passRate ?? 0), 0) / withAttempts.length)
    : 0;

  return (
    <div className="space-y-6 animate-slide-up">
      {/* Stats */}
      <div className="grid grid-cols-4 gap-4">
        {[
          { label: 'Total Templates', value: loading ? '–' : templates.length, icon: <FileText size={18} />, color: 'text-primary-600 bg-primary-50 dark:bg-primary-900/20' },
          { label: 'Published', value: loading ? '–' : published, icon: <CheckCircle2 size={18} />, color: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-900/20' },
          { label: 'Total Attempts', value: loading ? '–' : totalAttempts, icon: <Users size={18} />, color: 'text-blue-600 bg-blue-50 dark:bg-blue-900/20' },
          { label: 'Avg Pass Rate', value: loading ? '–' : `${overallPassRate}%`, icon: <TrendingUp size={18} />, color: 'text-primary-600 bg-primary-50 dark:bg-primary-900/20' },
        ].map((s) => (
          <div key={s.label} className="card p-5 flex items-center justify-between">
            <div>
              <p className="text-sm text-slate-500">{s.label}</p>
              <p className="text-3xl font-bold text-slate-900 dark:text-white mt-1">{s.value}</p>
            </div>
            <div className={cn('p-2.5 rounded-xl', s.color)}>{s.icon}</div>
          </div>
        ))}
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between">
          <h2 className="font-semibold text-slate-900 dark:text-white">Assessment Templates</h2>
          <Link href="/recruiter/assessments/builder" className="btn-primary">
            <Plus size={14} /> New Assessment
          </Link>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 size={24} className="animate-spin text-slate-400" />
          </div>
        ) : templates.length === 0 ? (
          <div className="py-16 text-center">
            <p className="text-slate-400 text-sm">No assessment templates yet.</p>
            <Link href="/recruiter/assessments/builder" className="btn-primary mt-4 inline-flex">
              <Plus size={14} /> Create your first assessment
            </Link>
          </div>
        ) : (
          <table className="w-full">
            <thead>
              <tr className="border-b border-slate-100 dark:border-slate-700">
                {['Assessment', 'Linked Job', 'Questions', 'Duration', 'Passing Score', 'Attempts', 'Avg Score', 'Pass Rate', 'Status', ''].map((h) => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50 dark:divide-slate-800">
              {templates.map((t) => (
                <tr key={t.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                  <td className="px-4 py-4">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">{t.title}</p>
                    <p className="text-xs text-slate-400 mt-0.5">Created {formatDate(t.createdAt)}</p>
                  </td>
                  <td className="px-4 py-4 text-xs text-slate-500">
                    {t.job?.title ?? <span className="text-slate-300 dark:text-slate-600">None</span>}
                  </td>
                  <td className="px-4 py-4 text-sm font-semibold text-slate-700 dark:text-slate-300">{t._count.questions}</td>
                  <td className="px-4 py-4 text-xs text-slate-500">{t.duration}m</td>
                  <td className="px-4 py-4 text-xs text-slate-500">{t.passingScore}%</td>
                  <td className="px-4 py-4 text-sm font-semibold text-slate-700 dark:text-slate-300">{t.totalAttempts}</td>
                  <td className="px-4 py-4">
                    {t.avgScore !== null ? (
                      <span className={cn('text-xs font-semibold px-2 py-0.5 rounded-full', t.avgScore >= 75 ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700')}>
                        {t.avgScore}%
                      </span>
                    ) : <span className="text-slate-300 dark:text-slate-600 text-xs">–</span>}
                  </td>
                  <td className="px-4 py-4">
                    {t.passRate !== null ? (
                      <div className="flex items-center gap-2">
                        <div className="w-16 bg-slate-100 dark:bg-slate-700 rounded-full h-1.5">
                          <div className={cn('h-1.5 rounded-full', t.passRate >= 70 ? 'bg-emerald-500' : 'bg-amber-400')} style={{ width: `${t.passRate}%` }} />
                        </div>
                        <span className="text-xs text-slate-500">{t.passRate}%</span>
                      </div>
                    ) : <span className="text-slate-300 dark:text-slate-600 text-xs">–</span>}
                  </td>
                  <td className="px-4 py-4">
                    <span className={cn('badge flex items-center gap-1', STATUS_COLORS[t.status])}>
                      {STATUS_ICONS[t.status]} {t.status}
                    </span>
                  </td>
                  <td className="px-4 py-4">
                    <Link
                      href={`/recruiter/assessments/builder?id=${t.id}`}
                      className="text-xs text-primary-600 hover:text-primary-700 font-medium"
                    >
                      Edit
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
