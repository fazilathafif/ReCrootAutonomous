'use client';

import { useState, useEffect, useCallback } from 'react';
import { Shield, CheckCircle2, AlertCircle, Clock, XCircle, FileText, RefreshCw, Download, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { complianceApi } from '@/lib/api';

const STATUS_CONFIG = {
  PASS:    { label: 'Pass',    icon: <CheckCircle2 size={14} />, color: 'text-emerald-600', bg: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300' },
  WARNING: { label: 'Warning', icon: <AlertCircle size={14} />,  color: 'text-amber-600',   bg: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300' },
  PENDING: { label: 'Pending', icon: <Clock size={14} />,        color: 'text-blue-600',    bg: 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300' },
  FAIL:    { label: 'Fail',    icon: <XCircle size={14} />,      color: 'text-red-600',     bg: 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300' },
};

const EU_AI_CHECKLIST = [
  { label: 'Human oversight on every AI decision', met: true, feature: 'Agent step approval flow (Feature 1)' },
  { label: 'AI decision explanations logged', met: true, feature: 'Audit middleware (Feature 5)' },
  { label: 'Bias detection across candidate sources', met: true, feature: 'Bias report endpoint (Feature 5)' },
  { label: 'Authenticity scoring with flags', met: true, feature: 'AI Authenticity Score (Feature 2)' },
  { label: 'Predictive model with positive/risk factors', met: true, feature: 'Success Prediction (Feature 4)' },
  { label: 'Immutable audit trail for all AI actions', met: true, feature: 'AuditLog model + compliance routes' },
  { label: 'Candidate data erasure process', met: false, feature: 'Manual — implement GDPR erasure endpoint' },
  { label: 'Third-party AI model disclosure', met: false, feature: 'Add model version field to all AI outputs' },
];

interface AiDecision {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  performedByRole?: string;
  aiModel?: string;
  explanation?: string;
  timestamp: string;
}

interface BiasEntry {
  source: string;
  count: number;
  avgScore: number;
  conversionRate: number;
  rejectionRate: number;
}

interface AuditEntry {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  performedByRole?: string;
  timestamp: string;
}

export default function HRAdminCompliancePage() {
  const [decisions, setDecisions] = useState<AiDecision[]>([]);
  const [bias, setBias] = useState<BiasEntry[]>([]);
  const [audit, setAudit] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'ai' | 'bias' | 'audit' | 'eu'>('ai');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [decRes, biasRes, auditRes] = await Promise.all([
        complianceApi.aiDecisions(),
        complianceApi.biasReport(),
        complianceApi.auditLog({ limit: 50 }),
      ]);
      setDecisions(decRes.data.decisions ?? []);
      setBias(biasRes.data.distribution ?? []);
      setAudit(auditRes.data.logs ?? []);
    } catch { /* silently fail */ }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const maxConversion = Math.max(...bias.map((b) => b.conversionRate), 1);

  return (
    <div className="space-y-5 animate-slide-up">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-gradient-to-br from-slate-600 to-slate-800">
            <Shield size={20} className="text-white" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900 dark:text-white">AI Compliance Dashboard</h1>
            <p className="text-xs text-slate-500">EU AI Act readiness · audit trail · bias detection</p>
          </div>
        </div>
        <button
          onClick={() => window.open('/api/compliance/audit-log/export')}
          className="btn-secondary text-xs flex items-center gap-1.5"
        >
          <Download size={12} /> Export CSV
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-4 gap-4">
        {[
          { label: 'AI Decisions Logged', value: decisions.length, color: 'text-primary-600 bg-primary-50' },
          { label: 'Audit Log Entries', value: audit.length, color: 'text-blue-600 bg-blue-50' },
          { label: 'Source Channels Tracked', value: bias.length, color: 'text-emerald-600 bg-emerald-50' },
          { label: 'EU AI Act Items Met', value: EU_AI_CHECKLIST.filter((c) => c.met).length, color: 'text-amber-600 bg-amber-50' },
        ].map((s) => (
          <div key={s.label} className="card p-4">
            <p className={cn('text-2xl font-bold', s.color.split(' ')[0])}>{s.value}</p>
            <p className="text-xs text-slate-500 mt-0.5">{s.label}</p>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl w-fit">
        {([
          { id: 'ai', label: 'AI Decisions' },
          { id: 'bias', label: 'Bias Report' },
          { id: 'audit', label: 'Audit Trail' },
          { id: 'eu', label: 'EU AI Act' },
        ] as const).map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={cn(
              'px-4 py-1.5 rounded-lg text-sm font-medium transition-colors',
              activeTab === tab.id ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm' : 'text-slate-500 hover:text-slate-700'
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16 text-slate-400">
          <Loader2 size={22} className="animate-spin mr-2" /> Loading compliance data…
        </div>
      ) : (
        <>
          {activeTab === 'ai' && (
            <div className="card overflow-hidden">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-slate-700">
                    {['Action', 'Entity', 'Role', 'AI Model', 'Explanation', 'Timestamp'].map((h) => (
                      <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50 dark:divide-slate-800">
                  {decisions.length === 0 ? (
                    <tr><td colSpan={6} className="px-4 py-10 text-center text-sm text-slate-400">No AI decisions logged yet.</td></tr>
                  ) : decisions.map((d) => (
                    <tr key={d.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                      <td className="px-4 py-3"><span className="text-xs bg-primary-50 text-primary-700 px-2 py-0.5 rounded font-medium">{d.action.replace(/_/g, ' ')}</span></td>
                      <td className="px-4 py-3 text-xs text-slate-500">{d.entityType} <span className="font-mono text-xs opacity-50">{d.entityId.slice(0, 8)}</span></td>
                      <td className="px-4 py-3 text-xs text-slate-500">{d.performedByRole ?? '—'}</td>
                      <td className="px-4 py-3 text-xs font-mono text-slate-500">{d.aiModel ?? '—'}</td>
                      <td className="px-4 py-3 text-xs text-slate-500 max-w-[200px] truncate">{d.explanation ?? '—'}</td>
                      <td className="px-4 py-3 text-xs text-slate-400">{new Date(d.timestamp).toLocaleDateString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {activeTab === 'bias' && (
            <div className="card p-6 space-y-4">
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">Conversion Rate by Candidate Source</p>
              {bias.length === 0 ? (
                <p className="text-sm text-slate-400 text-center py-8">No scored applications yet.</p>
              ) : (
                <div className="space-y-4">
                  {bias.map((b) => (
                    <div key={b.source}>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-sm font-medium text-slate-700 dark:text-slate-200">
                          {b.source.charAt(0) + b.source.slice(1).toLowerCase().replace(/_/g, ' ')}
                        </span>
                        <div className="flex items-center gap-4 text-xs text-slate-500">
                          <span>{b.count} apps</span>
                          <span>avg score: <strong className="text-slate-700 dark:text-slate-200">{b.avgScore}</strong></span>
                          <span>hired: <strong className="text-emerald-600">{b.conversionRate}%</strong></span>
                        </div>
                      </div>
                      <div className="h-2.5 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                        <div
                          className="h-2.5 bg-gradient-to-r from-primary-600 to-primary-500 rounded-full"
                          style={{ width: `${(b.conversionRate / maxConversion) * 100}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'audit' && (
            <div className="card overflow-hidden">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-slate-700">
                    {['Action', 'Entity', 'Performed By', 'Timestamp'].map((h) => (
                      <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50 dark:divide-slate-800">
                  {audit.length === 0 ? (
                    <tr><td colSpan={4} className="px-4 py-10 text-center text-sm text-slate-400">No audit entries yet.</td></tr>
                  ) : audit.map((a) => (
                    <tr key={a.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                      <td className="px-4 py-3"><span className="text-xs bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 px-2 py-0.5 rounded">{a.action.replace(/_/g, ' ')}</span></td>
                      <td className="px-4 py-3 text-xs text-slate-500">{a.entityType} <span className="font-mono opacity-50">{a.entityId.slice(0, 8)}</span></td>
                      <td className="px-4 py-3 text-xs text-slate-500">{a.performedByRole ?? '—'}</td>
                      <td className="px-4 py-3 text-xs text-slate-400">{new Date(a.timestamp).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {activeTab === 'eu' && (
            <div className="card p-6 space-y-3">
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-200 mb-4">EU AI Act Compliance Checklist</p>
              {EU_AI_CHECKLIST.map((item) => (
                <div key={item.label} className="flex items-start gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800">
                  {item.met
                    ? <CheckCircle2 size={16} className="text-emerald-500 mt-0.5 shrink-0" />
                    : <XCircle size={16} className="text-red-400 mt-0.5 shrink-0" />}
                  <div>
                    <p className="text-sm font-medium text-slate-800 dark:text-white">{item.label}</p>
                    <p className="text-xs text-slate-500 mt-0.5">{item.feature}</p>
                  </div>
                  <span className={cn('ml-auto text-xs font-semibold shrink-0', item.met ? 'text-emerald-600' : 'text-red-500')}>
                    {item.met ? 'MET' : 'PENDING'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
