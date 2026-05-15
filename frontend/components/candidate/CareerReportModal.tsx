'use client';

import { useState } from 'react';
import {
  X, Loader2, Sparkles, RefreshCw, TrendingUp, ExternalLink,
  AlertCircle, CheckCircle2, Target, Lightbulb, Heart,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { reportsApi } from '@/lib/api';

interface InternalFit {
  jobId: string;
  title: string;
  matchScore: number;
  matchReason: string;
  keyRequirements: string[];
}

interface ExternalLead {
  roleTitle: string;
  whyFit: string;
  targetCompanyTypes: string[];
  platforms: string[];
  searchKeywords: string[];
}

interface Report {
  id: string;
  gapAnalysis: string;
  internalFits: InternalFit[];
  externalLeads: ExternalLead[];
  motivation: string;
  generatedAt: string;
}

interface Props {
  applicationId: string;
  jobTitle: string;
  onClose: () => void;
}

function ScorePill({ score }: { score: number }) {
  return (
    <span className={cn(
      'text-xs font-bold px-2 py-0.5 rounded-full',
      score >= 75 ? 'bg-emerald-100 text-emerald-700' :
      score >= 55 ? 'bg-amber-100 text-amber-700' :
      'bg-slate-100 text-slate-600'
    )}>
      {score}% match
    </span>
  );
}

export default function CareerReportModal({ applicationId, jobTitle, onClose }: Props) {
  const [report, setReport] = useState<Report | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState<'gap' | 'internal' | 'external' | 'motivation'>('gap');

  async function generate(refresh = false) {
    setLoading(true);
    setError('');
    try {
      if (!refresh) {
        // Try cached first
        try {
          const { data } = await reportsApi.get(applicationId);
          setReport(data.report);
          return;
        } catch { /* no cache, generate */ }
      }
      const { data } = await reportsApi.generate(applicationId);
      setReport(data.report);
    } catch {
      setError('Unable to generate report right now. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  const tabs = [
    { id: 'gap' as const, label: 'Gap Analysis', icon: <Target size={13} /> },
    { id: 'internal' as const, label: 'Internal Fits', icon: <TrendingUp size={13} />, count: report?.internalFits?.length },
    { id: 'external' as const, label: 'Market Leads', icon: <ExternalLink size={13} />, count: report?.externalLeads?.length },
    { id: 'motivation' as const, label: 'Your Coach', icon: <Heart size={13} /> },
  ];

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 overflow-y-auto">
      <div className="card p-0 w-full max-w-2xl animate-slide-up overflow-hidden my-4">

        {/* Header */}
        <div className="bg-gradient-to-r from-primary-700 to-brand-600 p-6 text-white">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center flex-shrink-0">
                <Sparkles size={18} className="text-white" />
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest opacity-80 mb-0.5">AI Career Guidance</p>
                <h2 className="text-lg font-bold leading-tight">{jobTitle}</h2>
                {report && (
                  <p className="text-xs opacity-70 mt-0.5">
                    Generated {new Date(report.generatedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                  </p>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2 flex-shrink-0">
              {report && (
                <button
                  onClick={() => generate(true)}
                  disabled={loading}
                  className="p-2 text-white/70 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
                  title="Regenerate report"
                >
                  <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
                </button>
              )}
              <button onClick={onClose} className="p-2 text-white/70 hover:text-white transition-colors">
                <X size={18} />
              </button>
            </div>
          </div>
        </div>

        {/* No report yet */}
        {!report && !loading && !error && (
          <div className="p-10 text-center space-y-5">
            <div className="w-16 h-16 bg-primary-50 dark:bg-primary-900/30 rounded-2xl flex items-center justify-center mx-auto">
              <Sparkles size={26} className="text-primary-600" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 dark:text-white text-lg">Get Your Personalised Career Report</h3>
              <p className="text-sm text-slate-500 mt-2 max-w-sm mx-auto leading-relaxed">
                A transparent gap analysis, internal opportunities that match your profile, external market leads, and personalised coaching — all generated by AI.
              </p>
            </div>
            <button
              onClick={() => generate()}
              className="inline-flex items-center gap-2 px-6 py-3 bg-brand-600 hover:bg-brand-700 text-white rounded-xl font-semibold text-sm transition-colors shadow-sm"
            >
              <Sparkles size={15} /> Generate Report
            </button>
          </div>
        )}

        {/* Loading */}
        {loading && (
          <div className="p-10 text-center space-y-3">
            <Loader2 size={32} className="animate-spin text-primary-600 mx-auto" />
            <p className="text-sm font-medium text-slate-600 dark:text-slate-400">Analysing your profile and researching opportunities…</p>
            <p className="text-xs text-slate-400">This takes about 10 seconds</p>
          </div>
        )}

        {/* Error */}
        {error && !loading && (
          <div className="p-8 text-center space-y-4">
            <AlertCircle size={28} className="text-red-400 mx-auto" />
            <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
            <button onClick={() => generate()} className="btn-primary text-sm">Try again</button>
          </div>
        )}

        {/* Report content */}
        {report && !loading && (
          <>
            {/* Tabs */}
            <div className="flex border-b border-slate-200 dark:border-slate-700 px-4 pt-3 gap-1 overflow-x-auto">
              {tabs.map(tab => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={cn(
                    'flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-t-lg border-b-2 transition-all whitespace-nowrap',
                    activeTab === tab.id
                      ? 'border-primary-500 text-primary-700 dark:text-primary-300 bg-primary-50 dark:bg-primary-900/20'
                      : 'border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
                  )}
                >
                  {tab.icon}
                  {tab.label}
                  {tab.count != null && tab.count > 0 && (
                    <span className="w-4 h-4 bg-primary-100 dark:bg-primary-800 text-primary-700 dark:text-primary-300 rounded-full text-[10px] flex items-center justify-center font-bold">
                      {tab.count}
                    </span>
                  )}
                </button>
              ))}
            </div>

            {/* Tab content */}
            <div className="p-6 max-h-[60vh] overflow-y-auto space-y-4">

              {/* Gap Analysis */}
              {activeTab === 'gap' && (
                <div className="space-y-4">
                  <div className="flex items-center gap-2">
                    <Target size={16} className="text-brand-500 flex-shrink-0" />
                    <h3 className="font-bold text-slate-900 dark:text-white">Transparent Gap Analysis</h3>
                  </div>
                  <div className="prose prose-sm dark:prose-invert max-w-none">
                    {report.gapAnalysis.split('\n\n').map((para, i) => (
                      <p key={i} className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed mb-3">{para}</p>
                    ))}
                  </div>
                </div>
              )}

              {/* Internal Fits */}
              {activeTab === 'internal' && (
                <div className="space-y-4">
                  <div className="flex items-center gap-2">
                    <TrendingUp size={16} className="text-emerald-500 flex-shrink-0" />
                    <h3 className="font-bold text-slate-900 dark:text-white">Other Open Roles Here</h3>
                  </div>
                  {report.internalFits.length === 0 ? (
                    <div className="text-center py-8">
                      <p className="text-sm text-slate-400">No strong internal matches found right now.</p>
                      <p className="text-xs text-slate-400 mt-1">Check back as new positions open up.</p>
                    </div>
                  ) : (
                    report.internalFits.map((fit, i) => (
                      <div key={i} className="border border-slate-200 dark:border-slate-700 rounded-xl p-4 space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <h4 className="font-semibold text-slate-900 dark:text-white text-sm">{fit.title}</h4>
                          <ScorePill score={fit.matchScore} />
                        </div>
                        <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{fit.matchReason}</p>
                        {fit.keyRequirements?.length > 0 && (
                          <div className="space-y-1.5">
                            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">You already have</p>
                            <div className="flex flex-wrap gap-1.5">
                              {fit.keyRequirements.map((req, j) => (
                                <span key={j} className="flex items-center gap-1 text-xs bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 rounded-full">
                                  <CheckCircle2 size={10} /> {req}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              )}

              {/* External Leads */}
              {activeTab === 'external' && (
                <div className="space-y-4">
                  <div className="flex items-center gap-2">
                    <ExternalLink size={16} className="text-blue-500 flex-shrink-0" />
                    <h3 className="font-bold text-slate-900 dark:text-white">Leads Beyond This Company</h3>
                  </div>
                  {report.externalLeads.map((lead, i) => (
                    <div key={i} className="border border-slate-200 dark:border-slate-700 rounded-xl p-4 space-y-3">
                      <div className="flex items-start gap-3">
                        <div className="w-7 h-7 bg-blue-100 dark:bg-blue-900/40 rounded-lg flex items-center justify-center flex-shrink-0 text-xs font-bold text-blue-600">
                          {i + 1}
                        </div>
                        <div>
                          <h4 className="font-semibold text-slate-900 dark:text-white text-sm">{lead.roleTitle}</h4>
                          <p className="text-xs text-slate-500 mt-0.5">{lead.whyFit}</p>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        {lead.targetCompanyTypes?.length > 0 && (
                          <div>
                            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1.5">Target companies</p>
                            <div className="space-y-1">
                              {lead.targetCompanyTypes.map((t, j) => (
                                <p key={j} className="text-xs text-slate-600 dark:text-slate-400">· {t}</p>
                              ))}
                            </div>
                          </div>
                        )}
                        {lead.platforms?.length > 0 && (
                          <div>
                            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1.5">Search on</p>
                            <div className="flex flex-wrap gap-1">
                              {lead.platforms.map((p, j) => (
                                <span key={j} className="text-xs bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 px-2 py-0.5 rounded-full">{p}</span>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                      {lead.searchKeywords?.length > 0 && (
                        <div>
                          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1.5">Keywords to use</p>
                          <div className="flex flex-wrap gap-1.5">
                            {lead.searchKeywords.map((kw, j) => (
                              <code key={j} className="text-xs bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300 px-2 py-0.5 rounded">{kw}</code>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Motivation */}
              {activeTab === 'motivation' && (
                <div className="space-y-4">
                  <div className="flex items-center gap-2">
                    <Heart size={16} className="text-rose-500 flex-shrink-0" />
                    <h3 className="font-bold text-slate-900 dark:text-white">A Word From Your Coach</h3>
                  </div>
                  <div className="bg-gradient-to-br from-primary-50 to-brand-50 dark:from-primary-900/20 dark:to-brand-900/20 border border-primary-200 dark:border-primary-700 rounded-xl p-5">
                    <Lightbulb size={20} className="text-primary-600 mb-3" />
                    {report.motivation.split('\n\n').map((para, i) => (
                      <p key={i} className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed mb-3 last:mb-0">{para}</p>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="px-6 pb-5 flex items-center justify-between gap-3 border-t border-slate-100 dark:border-slate-800 pt-4">
              <p className="text-xs text-slate-400">AI-generated · For guidance only</p>
              <button onClick={onClose} className="btn-secondary text-sm">Close</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
