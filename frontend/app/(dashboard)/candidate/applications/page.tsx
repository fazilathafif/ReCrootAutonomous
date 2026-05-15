'use client';

import { useState, useEffect } from 'react';
import {
  Briefcase, MapPin, Calendar, ChevronRight, Clock, CheckCircle2, XCircle, AlertCircle,
  FileText, Video, AlertTriangle, X, Loader2, DollarSign, Gift, CalendarDays,
  PenLine, Download, MessageSquareWarning, RotateCcw, Sparkles, BookOpen,
} from 'lucide-react';
import { cn, formatDate } from '@/lib/utils';
import { applicationsApi, offersApi } from '@/lib/api';
import CareerReportModal from '@/components/candidate/CareerReportModal';

const STAGE_ORDER = ['APPLIED', 'PHONE_SCREEN', 'TECHNICAL_SCREEN', 'ONSITE', 'OFFER', 'HIRED'];
const STAGE_LABEL: Record<string, string> = {
  APPLIED: 'Applied', PHONE_SCREEN: 'Phone Screen', TECHNICAL_SCREEN: 'Technical Screen',
  ONSITE: 'On-site', OFFER: 'Offer', HIRED: 'Hired',
};

const STATUS_CONFIG: Record<string, { label: string; color: string; icon: React.ReactNode }> = {
  ACTIVE:     { label: 'Active',     color: 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300',         icon: <Clock size={12} /> },
  SCREENING:  { label: 'Screening',  color: 'bg-primary-100 text-primary-700 dark:bg-primary-900/40 dark:text-primary-300', icon: <FileText size={12} /> },
  OFFER:      { label: 'Offer',      color: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300', icon: <CheckCircle2 size={12} /> },
  REJECTED:   { label: 'Rejected',   color: 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300',             icon: <XCircle size={12} /> },
  WITHDRAWN:  { label: 'Withdrawn',  color: 'bg-slate-100 text-slate-500 dark:bg-slate-700 dark:text-slate-400',        icon: <AlertCircle size={12} /> },
};

const OFFER_STATUS_CONFIG: Record<string, { label: string; color: string }> = {
  SENT:               { label: 'Action required',   color: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300' },
  ACCEPTED:           { label: 'Accepted ✓',         color: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300' },
  REVISION_REQUESTED: { label: 'Revision requested', color: 'bg-primary-100 text-primary-700 dark:bg-primary-900/40 dark:text-primary-300' },
  DECLINED:           { label: 'Declined',           color: 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300' },
};

const WITHDRAW_REASONS = [
  'Accepted another offer', 'Role no longer a good fit',
  'Personal circumstances have changed', 'Compensation below expectations',
  'Location / remote policy', 'Other',
];

const NEGOTIATION_HINTS = [
  'Increase base salary', 'Increase signing bonus', 'Additional PTO / vacation days',
  'Remote-first / flexible schedule', 'Earlier or later start date', 'Additional equity',
];

type AppStatus = keyof typeof STATUS_CONFIG;
type OfferStatus = 'SENT' | 'ACCEPTED' | 'REVISION_REQUESTED' | 'DECLINED';

interface OfferData {
  id: string;
  baseSalary: number;
  bonus?: number;
  equity?: string;
  startDate: string;
  expiresAt: string;
  benefits: string[];
  notes?: string;
  status: OfferStatus;
  candidateSignature?: string;
  signedAt?: string;
  negotiationNotes?: string;
}

interface Application {
  id: string;
  title: string;
  company: string;
  location: string;
  type: string;
  appliedAt: string;
  stage: string;
  status: AppStatus;
  rejectionReason?: string;
  nextStep: { type: string; detail: string; link: string | null } | null;
  timeline: { date: string | null; label: string; done: boolean; upcoming?: boolean }[];
  offer?: OfferData;
}

const STATIC_BENEFITS = [
  'Health, Dental & Vision insurance',
  '401(k) with 4% match',
  'Flexible remote-first schedule',
  '$2,000 annual L&D budget',
  '20 days PTO + public holidays',
];

const STATUS_MAP: Record<string, AppStatus> = {
  APPLIED: 'ACTIVE', SCREENING: 'SCREENING', SHORTLISTED: 'SCREENING',
  INTERVIEWING: 'ACTIVE', OFFERED: 'OFFER', HIRED: 'ACTIVE',
  REJECTED: 'REJECTED', WITHDRAWN: 'WITHDRAWN',
};

const STAGE_TIMELINE: { stage: string; label: string }[] = [
  { stage: 'APPLIED', label: 'Application submitted' },
  { stage: 'PHONE_SCREEN', label: 'Phone screen' },
  { stage: 'TECHNICAL_SCREEN', label: 'Technical interview' },
  { stage: 'FIRST_ROUND', label: 'First round' },
  { stage: 'SECOND_ROUND', label: 'Second round' },
  { stage: 'FINAL_ROUND', label: 'Final round' },
  { stage: 'OFFER', label: 'Offer extended' },
  { stage: 'HIRED', label: 'Hired' },
];

function buildTimeline(stage: string, createdAt: string): Application['timeline'] {
  const curIdx = STAGE_TIMELINE.findIndex(s => s.stage === stage);
  if (curIdx === -1) return [{ date: createdAt.split('T')[0], label: 'Application submitted', done: true }];
  const end = Math.min(curIdx + 2, STAGE_TIMELINE.length);
  return STAGE_TIMELINE.slice(0, end).map((s, i) => ({
    date: i <= curIdx ? createdAt.split('T')[0] : null,
    label: s.label,
    done: i <= curIdx,
    upcoming: i === curIdx + 1,
  }));
}

function mapApiApplication(a: any): Application {
  const status: AppStatus = STATUS_MAP[a.status] ?? 'ACTIVE';

  let offer: OfferData | undefined;
  if (a.offer) {
    const o = a.offer;
    offer = {
      id: o.id,
      baseSalary: o.baseSalary,
      bonus: o.bonus ?? undefined,
      equity: o.equity != null ? `${o.equity}% equity options` : undefined,
      startDate: o.startDate ?? new Date().toISOString(),
      expiresAt: o.expiresAt ?? new Date().toISOString(),
      benefits: STATIC_BENEFITS,
      notes: o.notes ?? undefined,
      status: o.status as OfferStatus,
      candidateSignature: o.candidateSignature ?? undefined,
      signedAt: o.signedAt ?? undefined,
      negotiationNotes: o.negotiationNotes ?? undefined,
    };
  }

  let nextStep: Application['nextStep'] = null;
  if (status === 'OFFER' && offer?.status === 'SENT') {
    const exp = offer.expiresAt ? ` — expires ${new Date(offer.expiresAt).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })}` : '';
    nextStep = { type: 'Action', detail: `Offer letter sent${exp}`, link: null };
  }

  return {
    id: a.id,
    title: a.job?.title ?? 'Unknown Position',
    company: 'Recroot AI',
    location: 'Remote',
    type: 'Full-time',
    appliedAt: a.createdAt,
    stage: a.stage,
    status,
    rejectionReason: a.rejectionReason ?? undefined,
    nextStep,
    timeline: buildTimeline(a.stage, a.createdAt),
    offer,
  };
}

const WITHDRAWABLE = new Set<AppStatus>(['ACTIVE', 'SCREENING', 'OFFER']);

// ── Offer letter print helper ────────────────────────────────────────────────

function printOfferLetter(app: Application, offer: OfferData, candidateName: string) {
  const signedLine = offer.status === 'ACCEPTED' && offer.candidateSignature
    ? `<div class="sig-block">
        <div class="sig-line">${offer.candidateSignature}</div>
        <p class="sig-label">Digital Signature — ${offer.signedAt ? new Date(offer.signedAt).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }) : new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}</p>
      </div>`
    : `<div class="sig-block">
        <div class="sig-line"></div>
        <p class="sig-label">Candidate Signature &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; Date</p>
      </div>`;

  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"/>
    <title>Offer Letter – ${app.title}</title>
    <style>
      * { box-sizing: border-box; margin: 0; padding: 0; }
      body { font-family: Georgia, 'Times New Roman', serif; color: #111; padding: 60px 80px; line-height: 1.6; font-size: 13px; max-width: 800px; margin: 0 auto; }
      .header { border-bottom: 3px solid #4f46e5; padding-bottom: 24px; margin-bottom: 32px; display: flex; justify-content: space-between; align-items: flex-end; }
      .company { font-size: 22px; font-weight: bold; color: #4f46e5; letter-spacing: -0.5px; }
      .company-sub { font-size: 11px; color: #666; margin-top: 2px; }
      .date { font-size: 12px; color: #555; }
      h1 { font-size: 20px; margin-bottom: 20px; color: #1e1b4b; }
      p { margin-bottom: 14px; }
      .section { margin: 28px 0; }
      .section-title { font-size: 11px; font-weight: bold; text-transform: uppercase; letter-spacing: 1px; color: #666; border-bottom: 1px solid #e5e7eb; padding-bottom: 6px; margin-bottom: 16px; }
      table { width: 100%; border-collapse: collapse; margin-bottom: 14px; }
      td { padding: 8px 12px; vertical-align: top; }
      td:first-child { font-weight: bold; color: #444; width: 180px; }
      tr:nth-child(odd) td { background: #f9fafb; }
      ul { padding-left: 20px; }
      li { margin-bottom: 6px; }
      .sig-block { margin-top: 48px; }
      .sig-line { border-bottom: 1.5px solid #111; height: 44px; margin-bottom: 6px; font-family: 'Brush Script MT', cursive; font-size: 22px; color: #1e1b4b; padding: 4px 0 0 8px; }
      .sig-label { font-size: 11px; color: #666; }
      .footer { margin-top: 60px; font-size: 10px; color: #aaa; text-align: center; border-top: 1px solid #e5e7eb; padding-top: 12px; }
      @media print { body { padding: 40px 60px; } }
    </style></head><body>
    <div class="header">
      <div><div class="company">Recroot AI</div><div class="company-sub">recroot.ai · jobs@recroot.ai</div></div>
      <div class="date">${new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}</div>
    </div>
    <h1>Offer of Employment — ${app.title}</h1>
    <p>Dear ${candidateName},</p>
    <p>We are delighted to extend this formal offer of employment for the position of <strong>${app.title}</strong> at <strong>${app.company}</strong>. We were impressed by your skills and experience and are confident you will make a significant contribution to our team.</p>
    <div class="section">
      <div class="section-title">Compensation &amp; Terms</div>
      <table>
        <tr><td>Position</td><td>${app.title}</td></tr>
        <tr><td>Type</td><td>${app.type}</td></tr>
        <tr><td>Location</td><td>${app.location}</td></tr>
        <tr><td>Base Salary</td><td>$${offer.baseSalary.toLocaleString()} per year</td></tr>
        ${offer.bonus ? `<tr><td>Annual Bonus</td><td>Up to $${offer.bonus.toLocaleString()} (performance-based)</td></tr>` : ''}
        ${offer.equity ? `<tr><td>Equity</td><td>${offer.equity}</td></tr>` : ''}
        <tr><td>Proposed Start Date</td><td>${new Date(offer.startDate).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}</td></tr>
        <tr><td>Offer Expires</td><td>${new Date(offer.expiresAt).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}</td></tr>
      </table>
    </div>
    <div class="section">
      <div class="section-title">Benefits Package</div>
      <ul>${offer.benefits.map(b => `<li>${b}</li>`).join('')}</ul>
    </div>
    ${offer.notes ? `<div class="section"><div class="section-title">Additional Notes</div><p>${offer.notes}</p></div>` : ''}
    <p>This offer is contingent upon successful completion of a background check. Please review this letter carefully and indicate your acceptance by signing below.</p>
    <p>We look forward to welcoming you to the team. Please reach out if you have any questions.</p>
    <p>Sincerely,<br/><strong>Sarah Chen</strong><br/>Recruiter, Recroot AI</p>
    ${signedLine}
    <div class="footer">This document was generated by Recroot AI · Confidential</div>
  </body></html>`;

  const w = window.open('', '_blank', 'width=900,height=700');
  if (!w) return;
  w.document.write(html);
  w.document.close();
  setTimeout(() => w.print(), 400);
}

// ── Offer Letter modal ────────────────────────────────────────────────────────

type OfferView = 'view' | 'accept' | 'negotiate' | 'done';

interface OfferLetterModalProps {
  app: Application;
  onClose: () => void;
  onOfferUpdate: (offerId: string, patch: Partial<OfferData>) => void;
}

function OfferLetterModal({ app, onClose, onOfferUpdate }: OfferLetterModalProps) {
  const offer = app.offer!;
  const [view, setView] = useState<OfferView>('view');
  const [signature, setSignature] = useState('');
  const [negotiationNotes, setNegotiationNotes] = useState('');
  const [selectedHints, setSelectedHints] = useState<Set<string>>(new Set());
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const expiry = new Date(offer.expiresAt);
  const daysLeft = Math.ceil((expiry.getTime() - Date.now()) / 86400000);
  const isActive = offer.status === 'SENT' || offer.status === 'REVISION_REQUESTED';

  function toggleHint(hint: string) {
    setSelectedHints(prev => {
      const n = new Set(prev);
      n.has(hint) ? n.delete(hint) : n.add(hint);
      return n;
    });
  }

  function buildNegotiationText() {
    const hints = [...selectedHints].join('; ');
    return [hints, negotiationNotes].filter(Boolean).join('\n\n');
  }

  async function handleAccept() {
    if (!signature.trim()) return;
    setSubmitting(true);
    setError('');
    try {
      await offersApi.accept(offer.id, signature.trim());
      const now = new Date().toISOString();
      onOfferUpdate(offer.id, { status: 'ACCEPTED', candidateSignature: signature.trim(), signedAt: now });
      setView('done');
    } catch (e: any) {
      const raw = e?.response?.data?.error;
      setError(typeof raw === 'string' ? raw : 'Failed to accept offer. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleNegotiate() {
    const fullNotes = buildNegotiationText();
    if (!fullNotes.trim()) return;
    setSubmitting(true);
    setError('');
    try {
      await offersApi.negotiate(offer.id, fullNotes);
      onOfferUpdate(offer.id, { status: 'REVISION_REQUESTED', negotiationNotes: fullNotes });
      setView('done');
    } catch (e: any) {
      const raw = e?.response?.data?.error;
      setError(typeof raw === 'string' ? raw : 'Failed to submit revision request. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  const currentOffer = { ...offer, ...(view === 'done' ? {} : {}) };

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4 overflow-y-auto">
      <div className="card p-0 max-w-lg w-full animate-slide-up overflow-hidden my-4">

        {/* ── Header ── */}
        <div className="bg-gradient-to-r from-emerald-600 to-teal-500 p-6 text-white">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest opacity-80 mb-1">Offer Letter</p>
              <h2 className="text-xl font-bold">{app.title}</h2>
              <p className="text-sm opacity-90 mt-0.5">{app.company} · {app.location}</p>
            </div>
            <button onClick={onClose} className="text-white/70 hover:text-white transition-colors p-1 mt-0.5">
              <X size={18} />
            </button>
          </div>
          <div className="mt-3 flex items-center gap-2 flex-wrap">
            {offer.status !== 'ACCEPTED' && daysLeft > 0 && (
              <span className="bg-white/20 rounded-xl px-3 py-1.5 text-xs font-medium inline-flex items-center gap-1.5">
                <Clock size={11} /> Expires in {daysLeft}d — {formatDate(offer.expiresAt)}
              </span>
            )}
            {offer.status in OFFER_STATUS_CONFIG && (
              <span className={cn('rounded-xl px-3 py-1.5 text-xs font-semibold', OFFER_STATUS_CONFIG[offer.status].color)}>
                {OFFER_STATUS_CONFIG[offer.status].label}
              </span>
            )}
          </div>
        </div>

        {/* ── View: Offer details ── */}
        {view === 'view' && (
          <div className="p-6 space-y-5 max-h-[55vh] overflow-y-auto">
            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Compensation</h3>
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-slate-50 dark:bg-slate-800 rounded-xl p-4">
                  <div className="flex items-center gap-2 text-emerald-600 mb-1"><DollarSign size={14} /><span className="text-xs font-semibold">Base Salary</span></div>
                  <p className="text-xl font-bold text-slate-900 dark:text-white">${offer.baseSalary.toLocaleString()}</p>
                  <p className="text-xs text-slate-400">per year</p>
                </div>
                {offer.bonus && (
                  <div className="bg-slate-50 dark:bg-slate-800 rounded-xl p-4">
                    <div className="flex items-center gap-2 text-primary-600 mb-1"><Gift size={14} /><span className="text-xs font-semibold">Annual Bonus</span></div>
                    <p className="text-xl font-bold text-slate-900 dark:text-white">${offer.bonus.toLocaleString()}</p>
                    <p className="text-xs text-slate-400">performance-based</p>
                  </div>
                )}
              </div>
              {offer.equity && (
                <div className="flex items-center gap-2 bg-primary-50 dark:bg-primary-900/20 border border-primary-200 dark:border-primary-800 rounded-xl px-4 py-3">
                  <Sparkles size={14} className="text-brand-500 flex-shrink-0" />
                  <p className="text-sm text-primary-800 dark:text-primary-300 font-medium">{offer.equity}</p>
                </div>
              )}
            </div>
            <div className="flex items-center gap-3 bg-slate-50 dark:bg-slate-800 rounded-xl px-4 py-3">
              <CalendarDays size={16} className="text-slate-500 flex-shrink-0" />
              <div>
                <p className="text-xs text-slate-500">Proposed Start Date</p>
                <p className="text-sm font-semibold text-slate-900 dark:text-white">{formatDate(offer.startDate)}</p>
              </div>
            </div>
            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Benefits Package</h3>
              <ul className="space-y-1.5">
                {offer.benefits.map((b, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm text-slate-700 dark:text-slate-300">
                    <CheckCircle2 size={14} className="text-emerald-500 flex-shrink-0 mt-0.5" />{b}
                  </li>
                ))}
              </ul>
            </div>
            {offer.notes && (
              <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-xl p-4">
                <p className="text-xs font-semibold text-amber-700 dark:text-amber-300 mb-1">Additional Notes</p>
                <p className="text-sm text-amber-800 dark:text-amber-300 leading-relaxed">{offer.notes}</p>
              </div>
            )}
            {offer.status === 'REVISION_REQUESTED' && offer.negotiationNotes && (
              <div className="bg-primary-50 dark:bg-primary-900/20 border border-primary-200 dark:border-primary-700 rounded-xl p-4">
                <p className="text-xs font-semibold text-primary-700 dark:text-primary-300 mb-1 flex items-center gap-1.5"><MessageSquareWarning size={13} /> Your revision request</p>
                <p className="text-sm text-primary-800 dark:text-primary-300 whitespace-pre-wrap">{offer.negotiationNotes}</p>
              </div>
            )}
            {offer.status === 'ACCEPTED' && offer.candidateSignature && (
              <div className="bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-700 rounded-xl p-4">
                <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 mb-2 flex items-center gap-1.5"><PenLine size={13} /> Digitally signed</p>
                <p className="font-['Brush_Script_MT',cursive] text-2xl text-slate-800 dark:text-slate-200 leading-none">{offer.candidateSignature}</p>
                {offer.signedAt && <p className="text-xs text-slate-500 mt-1.5">Signed on {formatDate(offer.signedAt)}</p>}
              </div>
            )}
          </div>
        )}

        {/* ── View: Accept / Sign ── */}
        {view === 'accept' && (
          <div className="p-6 space-y-5">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 bg-emerald-100 dark:bg-emerald-900/40 rounded-xl flex items-center justify-center flex-shrink-0">
                <PenLine size={18} className="text-emerald-600" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 dark:text-white">Digital Signature</h3>
                <p className="text-sm text-slate-500 mt-0.5">Type your full legal name to sign and accept this offer.</p>
              </div>
            </div>
            <div className="bg-slate-50 dark:bg-slate-800 rounded-xl p-4 space-y-2">
              <p className="text-xs text-slate-500">By signing, you agree to the terms of this offer, including the compensation, start date, and all conditions outlined in this letter.</p>
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-700 dark:text-slate-300">Full legal name <span className="text-red-500">*</span></label>
              <input
                className="input w-full text-lg font-['Brush_Script_MT',cursive] placeholder:font-sans placeholder:text-base"
                placeholder="e.g. Jordan Lee"
                value={signature}
                onChange={e => setSignature(e.target.value)}
                autoFocus
              />
              <p className="text-xs text-slate-400">This will appear as your digital signature on the offer letter.</p>
            </div>
            {error && <p className="text-sm text-red-600 flex items-center gap-1.5"><AlertCircle size={13} />{error}</p>}
          </div>
        )}

        {/* ── View: Negotiate ── */}
        {view === 'negotiate' && (
          <div className="p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 bg-primary-100 dark:bg-primary-900/40 rounded-xl flex items-center justify-center flex-shrink-0">
                <MessageSquareWarning size={18} className="text-primary-600" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 dark:text-white">Request Revision</h3>
                <p className="text-sm text-slate-500 mt-0.5">Let the recruiter know what changes you'd like to the offer.</p>
              </div>
            </div>
            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Quick select (optional)</p>
              <div className="flex flex-wrap gap-2">
                {NEGOTIATION_HINTS.map(h => (
                  <button
                    key={h}
                    onClick={() => toggleHint(h)}
                    className={cn(
                      'px-3 py-1.5 rounded-full text-xs font-medium border transition-all',
                      selectedHints.has(h)
                        ? 'border-primary-500 bg-primary-50 dark:bg-primary-900/30 text-primary-700 dark:text-primary-300'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:border-slate-300'
                    )}
                  >
                    {selectedHints.has(h) ? '✓ ' : ''}{h}
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-700 dark:text-slate-300">Your comments / requests</label>
              <textarea
                className="input w-full resize-none text-sm"
                rows={4}
                placeholder="e.g. I'm very excited about this opportunity. I'd like to discuss increasing the base salary to $115,000 given my 7 years of experience. I'm also open to discussing the start date…"
                value={negotiationNotes}
                onChange={e => setNegotiationNotes(e.target.value)}
                autoFocus
              />
            </div>
            {error && <p className="text-sm text-red-600 flex items-center gap-1.5"><AlertCircle size={13} />{error}</p>}
          </div>
        )}

        {/* ── View: Done ── */}
        {view === 'done' && (
          <div className="p-8 text-center space-y-4">
            {offer.status === 'ACCEPTED' ? (
              <>
                <div className="w-16 h-16 bg-emerald-100 dark:bg-emerald-900/40 rounded-2xl flex items-center justify-center mx-auto">
                  <CheckCircle2 size={30} className="text-emerald-600" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white">Offer Accepted!</h3>
                  <p className="text-sm text-slate-500 mt-1">Congratulations! The team has been notified. You can download your signed offer letter below.</p>
                </div>
                <button
                  onClick={() => printOfferLetter(app, offer, offer.candidateSignature ?? 'Candidate')}
                  className="w-full flex items-center justify-center gap-2 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-semibold transition-colors"
                >
                  <Download size={16} /> Download / Print Signed Offer Letter
                </button>
              </>
            ) : (
              <>
                <div className="w-16 h-16 bg-primary-100 dark:bg-primary-900/40 rounded-2xl flex items-center justify-center mx-auto">
                  <MessageSquareWarning size={30} className="text-primary-600" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white">Revision Request Sent</h3>
                  <p className="text-sm text-slate-500 mt-1">Your comments have been sent to the recruiter. They will review your request and get back to you.</p>
                </div>
              </>
            )}
          </div>
        )}

        {/* ── Footer actions ── */}
        <div className="px-6 pb-6 space-y-2">
          {view === 'view' && (
            <>
              {isActive && (
                <div className="flex gap-2">
                  <button
                    onClick={() => setView('negotiate')}
                    className="flex-1 flex items-center justify-center gap-1.5 py-2 border-2 border-primary-200 dark:border-primary-700 text-primary-700 dark:text-primary-300 rounded-xl text-sm font-semibold hover:bg-primary-50 dark:hover:bg-primary-900/20 transition-colors"
                  >
                    <RotateCcw size={14} /> Request Revision
                  </button>
                  <button
                    onClick={() => setView('accept')}
                    className="flex-1 flex items-center justify-center gap-1.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-semibold transition-colors"
                  >
                    <PenLine size={14} /> Accept Offer
                  </button>
                </div>
              )}
              {offer.status === 'ACCEPTED' && (
                <button
                  onClick={() => printOfferLetter(app, offer, offer.candidateSignature ?? 'Candidate')}
                  className="w-full flex items-center justify-center gap-2 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-semibold transition-colors"
                >
                  <Download size={15} /> Download Signed Offer Letter
                </button>
              )}
              <button onClick={onClose} className="w-full btn-secondary justify-center">Close</button>
            </>
          )}

          {view === 'accept' && (
            <div className="flex gap-3">
              <button onClick={() => { setView('view'); setError(''); }} className="btn-secondary flex-1 justify-center" disabled={submitting}>
                Back
              </button>
              <button
                onClick={handleAccept}
                disabled={!signature.trim() || submitting}
                className="flex-1 flex items-center justify-center gap-2 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-semibold transition-colors disabled:opacity-50"
              >
                {submitting ? <><Loader2 size={14} className="animate-spin" /> Signing…</> : <><PenLine size={14} /> Sign &amp; Accept</>}
              </button>
            </div>
          )}

          {view === 'negotiate' && (
            <div className="flex gap-3">
              <button onClick={() => { setView('view'); setError(''); }} className="btn-secondary flex-1 justify-center" disabled={submitting}>
                Back
              </button>
              <button
                onClick={handleNegotiate}
                disabled={!buildNegotiationText().trim() || submitting}
                className="flex-1 flex items-center justify-center gap-2 py-2 bg-primary-600 hover:bg-primary-700 text-white rounded-xl text-sm font-semibold transition-colors disabled:opacity-50"
              >
                {submitting ? <><Loader2 size={14} className="animate-spin" /> Submitting…</> : <><MessageSquareWarning size={14} /> Submit Request</>}
              </button>
            </div>
          )}

          {view === 'done' && (
            <button onClick={onClose} className="w-full btn-secondary justify-center">
              Close
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Withdraw modal ────────────────────────────────────────────────────────────
interface WithdrawModalProps {
  app: Application;
  onClose: () => void;
  onConfirm: (id: string, reason: string) => Promise<void>;
}

function WithdrawModal({ app, onClose, onConfirm }: WithdrawModalProps) {
  const [preset, setPreset] = useState('');
  const [custom, setCustom] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const reason = preset === 'Other' ? custom.trim() : preset;
  const canSubmit = reason.length > 0 && !submitting;

  async function handleConfirm() {
    if (!canSubmit) return;
    setSubmitting(true);
    setError('');
    try { await onConfirm(app.id, reason); }
    catch (e: any) {
      setError(e?.response?.data?.error ?? 'Something went wrong. Please try again.');
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="card p-6 max-w-md w-full animate-slide-up space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 bg-red-100 dark:bg-red-900/30 rounded-xl flex items-center justify-center flex-shrink-0">
              <AlertTriangle size={18} className="text-red-600" />
            </div>
            <div>
              <h2 className="font-bold text-slate-900 dark:text-white">Withdraw Application</h2>
              <p className="text-sm text-slate-500 mt-0.5">{app.title} · {app.company}</p>
            </div>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 transition-colors p-1"><X size={18} /></button>
        </div>
        <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-700 rounded-xl p-3 text-xs text-amber-800 dark:text-amber-300">
          This action cannot be undone. All stakeholders in the hiring process will be notified by email.
        </div>
        <div className="space-y-2">
          <label className="text-sm font-medium text-slate-700 dark:text-slate-300">Reason for withdrawal <span className="text-red-500">*</span></label>
          <div className="space-y-2">
            {WITHDRAW_REASONS.map(r => (
              <button key={r} onClick={() => { setPreset(r); if (r !== 'Other') setCustom(''); }}
                className={cn('w-full text-left px-3 py-2.5 rounded-xl text-sm border-2 transition-all',
                  preset === r ? 'border-primary-500 bg-primary-50 dark:bg-primary-900/30 text-primary-800 dark:text-primary-200 font-medium'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-slate-300')}>
                {r}
              </button>
            ))}
          </div>
          {preset === 'Other' && (
            <textarea className="input w-full mt-2 text-sm resize-none" rows={3}
              placeholder="Please describe your reason…" value={custom} onChange={e => setCustom(e.target.value)} autoFocus />
          )}
        </div>
        {error && <p className="text-sm text-red-600 dark:text-red-400 flex items-center gap-2"><AlertCircle size={14} /> {error}</p>}
        <div className="flex gap-3 pt-1">
          <button onClick={onClose} className="btn-secondary flex-1 justify-center" disabled={submitting}>Cancel</button>
          <button onClick={handleConfirm} disabled={!canSubmit}
            className={cn('flex-1 flex items-center justify-center gap-2 py-2 rounded-xl text-sm font-semibold transition-colors',
              canSubmit ? 'bg-red-600 hover:bg-red-700 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-400 cursor-not-allowed')}>
            {submitting ? <><Loader2 size={14} className="animate-spin" /> Withdrawing…</> : 'Confirm withdrawal'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────
export default function CandidateApplicationsPage() {
  const [applications, setApplications] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'active' | 'closed'>('all');
  const [expanded, setExpanded] = useState<string | null>(null);
  const [withdrawTarget, setWithdrawTarget] = useState<Application | null>(null);
  const [offerTarget, setOfferTarget] = useState<Application | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [insights, setInsights] = useState<Record<string, { loading: boolean; message?: string; tips?: string[] }>>({});
  const [reportTarget, setReportTarget] = useState<Application | null>(null);

  useEffect(() => {
    applicationsApi.list().then(res => {
      const raw: any[] = res.data.applications ?? [];
      setApplications(raw.map(mapApiApplication));
    }).finally(() => setLoading(false));
  }, []);

  const filtered = applications.filter(a => {
    if (filter === 'active') return WITHDRAWABLE.has(a.status);
    if (filter === 'closed') return a.status === 'REJECTED' || a.status === 'WITHDRAWN';
    return true;
  });

  const stats = {
    active: applications.filter(a => WITHDRAWABLE.has(a.status)).length,
    offer: applications.filter(a => a.status === 'OFFER').length,
    total: applications.length,
  };

  function handleOfferUpdate(offerId: string, patch: Partial<OfferData>) {
    setApplications(prev => prev.map(a => {
      if (!a.offer || a.offer.id !== offerId) return a;
      const updatedOffer = { ...a.offer, ...patch };
      const isAccepted = updatedOffer.status === 'ACCEPTED';
      return { ...a, offer: updatedOffer, status: isAccepted ? 'OFFER' : a.status };
    }));
    // Re-open the modal with the updated app so the "done" view renders correctly
    setOfferTarget(prev => {
      if (!prev?.offer || prev.offer.id !== offerId) return prev;
      return { ...prev, offer: { ...prev.offer, ...patch } };
    });
    if (patch.status === 'ACCEPTED') {
      showToast('Offer accepted! Check your email for confirmation and onboarding details.');
    } else if (patch.status === 'REVISION_REQUESTED') {
      showToast('Revision request submitted. The recruiter will review your feedback.');
    }
  }

  async function loadInsight(appId: string) {
    if (insights[appId]) return;
    setInsights(prev => ({ ...prev, [appId]: { loading: true } }));
    try {
      const { data } = await applicationsApi.statusInsight(appId);
      setInsights(prev => ({ ...prev, [appId]: { loading: false, message: data.message, tips: data.tips ?? [] } }));
    } catch {
      setInsights(prev => ({ ...prev, [appId]: { loading: false, message: 'Insight unavailable right now.', tips: [] } }));
    }
  }

  function toggleExpand(appId: string, isActive: boolean) {
    const nextOpen = expanded === appId ? null : appId;
    setExpanded(nextOpen);
    if (nextOpen && isActive) loadInsight(appId);
  }

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 6000);
  }

  async function handleWithdraw(id: string, reason: string) {
    try { await applicationsApi.withdraw(id, reason); }
    catch (err: any) { if (err?.response?.status !== 404) throw err; }
    setApplications(prev => prev.map(a => a.id === id ? { ...a, status: 'WITHDRAWN' as AppStatus, nextStep: null } : a));
    setWithdrawTarget(null);
    showToast('Application withdrawn. Stakeholders have been notified by email.');
  }

  return (
    <div className="space-y-5 animate-slide-up">
      {/* Stats */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: 'Total Applied',   value: stats.total,  color: 'text-slate-700 bg-slate-100 dark:bg-slate-800',          icon: <Briefcase size={16} /> },
          { label: 'In Progress',     value: stats.active, color: 'text-blue-700 bg-blue-50 dark:bg-blue-900/30',            icon: <Clock size={16} /> },
          { label: 'Offers Received', value: stats.offer,  color: 'text-emerald-700 bg-emerald-50 dark:bg-emerald-900/30',   icon: <CheckCircle2 size={16} /> },
        ].map(s => (
          <div key={s.label} className="card p-5 flex items-center gap-4">
            <div className={cn('p-2.5 rounded-xl', s.color)}>{s.icon}</div>
            <div>
              <p className="text-2xl font-bold text-slate-900 dark:text-white">{s.value}</p>
              <p className="text-xs text-slate-500">{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Filter tabs */}
      <div className="flex gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl w-fit">
        {(['all', 'active', 'closed'] as const).map(f => (
          <button key={f} onClick={() => setFilter(f)}
            className={cn('px-4 py-1.5 rounded-lg text-sm font-medium transition-colors capitalize',
              filter === f ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm' : 'text-slate-500 hover:text-slate-700')}>
            {f === 'all' ? 'All' : f === 'active' ? 'Active' : 'Closed'}
          </button>
        ))}
      </div>

      {/* Loading */}
      {loading && (
        <div className="flex items-center justify-center py-16">
          <Loader2 size={24} className="animate-spin text-slate-400" />
        </div>
      )}

      {/* Application cards */}
      {!loading && (
      <div className="space-y-3">
        {filtered.map(app => {
          const cfg = STATUS_CONFIG[app.status] ?? STATUS_CONFIG['ACTIVE'];
          const stageIdx = STAGE_ORDER.indexOf(app.stage);
          const isOpen = expanded === app.id;
          const canWithdraw = WITHDRAWABLE.has(app.status);
          const hasOffer = !!app.offer;

          return (
            <div key={app.id} className={cn('card overflow-hidden transition-all', isOpen && 'ring-2 ring-primary-200 dark:ring-primary-700')}>
              <div className="p-5">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-4">
                    <div className="w-10 h-10 bg-gradient-to-br from-slate-700 to-slate-500 rounded-xl flex items-center justify-center text-white font-bold text-sm flex-shrink-0">
                      {app.company[0]}
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-semibold text-slate-900 dark:text-white">{app.title}</h3>
                        <span className={cn('inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full', cfg.color)}>
                          {cfg.icon} {cfg.label}
                        </span>
                        {hasOffer && app.offer!.status in OFFER_STATUS_CONFIG && (
                          <span className={cn('inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full', OFFER_STATUS_CONFIG[app.offer!.status].color)}>
                            {OFFER_STATUS_CONFIG[app.offer!.status].label}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-3 text-xs text-slate-500 mt-1 flex-wrap">
                        <span className="flex items-center gap-1"><Briefcase size={11} /> {app.company}</span>
                        <span className="flex items-center gap-1"><MapPin size={11} /> {app.location}</span>
                        <span className="flex items-center gap-1"><Calendar size={11} /> Applied {formatDate(app.appliedAt)}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-shrink-0">
                    {hasOffer && (
                      <button
                        onClick={() => setOfferTarget(app)}
                        className="text-xs font-medium text-emerald-700 hover:text-emerald-800 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 px-2.5 py-1.5 rounded-lg transition-colors border border-emerald-300 dark:border-emerald-700 flex items-center gap-1"
                      >
                        <FileText size={12} />
                        {app.offer!.status === 'ACCEPTED' ? 'View Signed Offer' : 'View Offer'}
                      </button>
                    )}
                    <button
                      onClick={() => setReportTarget(app)}
                      className="text-xs font-medium text-primary-700 hover:text-primary-800 hover:bg-primary-50 dark:hover:bg-primary-900/20 px-2.5 py-1.5 rounded-lg transition-colors border border-primary-200 dark:border-primary-700 flex items-center gap-1"
                    >
                      <BookOpen size={12} /> Career Report
                    </button>
                    {canWithdraw && (
                      <button onClick={() => setWithdrawTarget(app)}
                        className="text-xs font-medium text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-900/20 px-2.5 py-1.5 rounded-lg transition-colors border border-red-200 dark:border-red-800">
                        Withdraw
                      </button>
                    )}
                    <button onClick={() => toggleExpand(app.id, app.status !== 'REJECTED' && app.status !== 'WITHDRAWN')}
                      className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
                      <ChevronRight size={16} className={cn('transition-transform', isOpen && 'rotate-90')} />
                    </button>
                  </div>
                </div>

                {/* Stage progress */}
                {app.status !== 'REJECTED' && app.status !== 'WITHDRAWN' && (
                  <div className="mt-4">
                    <div className="flex items-center gap-1">
                      {STAGE_ORDER.slice(0, 5).map((_, i) => (
                        <div key={i} className={cn('flex-1 h-1.5 rounded-full transition-all', i <= stageIdx ? 'bg-primary-500' : 'bg-slate-200 dark:bg-slate-700')} />
                      ))}
                    </div>
                    <p className="text-xs text-slate-500 mt-1.5">Current stage: <span className="font-semibold text-slate-700 dark:text-slate-300">{STAGE_LABEL[app.stage] ?? app.stage}</span></p>
                  </div>
                )}

                {/* Rejection reason */}
                {app.status === 'REJECTED' && app.rejectionReason && (
                  <div className="mt-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl p-3 flex items-start gap-2">
                    <XCircle size={14} className="text-red-500 flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="text-xs font-semibold text-red-700 dark:text-red-300 mb-0.5">Reason for rejection</p>
                      <p className="text-xs text-red-700 dark:text-red-300">{app.rejectionReason}</p>
                    </div>
                  </div>
                )}

                {/* Next step banner */}
                {app.nextStep && (
                  <div className={cn('mt-3 p-3 rounded-xl flex items-center justify-between gap-3',
                    app.status === 'OFFER'
                      ? 'bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800'
                      : 'bg-primary-50 dark:bg-primary-900/20 border border-primary-100 dark:border-primary-800')}>
                    <p className={cn('text-xs font-medium', app.status === 'OFFER' ? 'text-emerald-800 dark:text-emerald-300' : 'text-primary-800 dark:text-primary-300')}>
                      {app.nextStep.detail}
                    </p>
                    {app.nextStep.link && (
                      <a href={app.nextStep.link} target="_blank" rel="noreferrer"
                        className="flex-shrink-0 flex items-center gap-1.5 text-xs font-semibold bg-primary-600 text-white px-3 py-1.5 rounded-lg hover:bg-primary-700 transition-colors">
                        <Video size={12} /> Join
                      </a>
                    )}
                    {!app.nextStep.link && hasOffer && app.offer!.status === 'SENT' && (
                      <button onClick={() => setOfferTarget(app)}
                        className="flex-shrink-0 flex items-center gap-1.5 text-xs font-semibold bg-emerald-600 text-white px-3 py-1.5 rounded-lg hover:bg-emerald-700 transition-colors">
                        <FileText size={12} /> View Offer
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Expanded timeline */}
              {isOpen && (
                <div className="px-5 pb-5 pt-0 border-t border-slate-100 dark:border-slate-800">

                  {/* AI Insight panel */}
                  {app.status !== 'REJECTED' && app.status !== 'WITHDRAWN' && (() => {
                    const insight = insights[app.id];
                    return (
                      <div className="mt-4 rounded-xl border border-primary-200 dark:border-primary-700 bg-primary-50 dark:bg-primary-900/20 p-4">
                        <div className="flex items-center gap-2 mb-2">
                          <Sparkles size={14} className="text-primary-600" />
                          <span className="text-xs font-semibold text-primary-700 dark:text-primary-300 uppercase tracking-wide">AI Status Insight</span>
                        </div>
                        {!insight && (
                          <div className="flex items-center gap-2">
                            <Loader2 size={14} className="animate-spin text-brand-400" />
                            <span className="text-xs text-brand-600">Generating insight…</span>
                          </div>
                        )}
                        {insight?.loading && (
                          <div className="flex items-center gap-2">
                            <Loader2 size={14} className="animate-spin text-brand-400" />
                            <span className="text-xs text-brand-600">Generating insight…</span>
                          </div>
                        )}
                        {insight && !insight.loading && insight.message && (
                          <>
                            <p className="text-sm text-primary-900 dark:text-primary-100 leading-relaxed">{insight.message}</p>
                            {insight.tips && insight.tips.length > 0 && (
                              <ul className="mt-3 space-y-1.5">
                                {insight.tips.map((tip, i) => (
                                  <li key={i} className="flex items-start gap-2 text-xs text-primary-800 dark:text-primary-100">
                                    <span className="mt-0.5 flex-shrink-0 w-4 h-4 bg-primary-200 dark:bg-primary-700 rounded-full flex items-center justify-center text-primary-700 dark:text-primary-100 font-bold text-[10px]">{i + 1}</span>
                                    {tip}
                                  </li>
                                ))}
                              </ul>
                            )}
                          </>
                        )}
                      </div>
                    );
                  })()}
                  <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mt-4 mb-3">Application Timeline</p>
                  <ol className="relative border-l border-slate-200 dark:border-slate-700 ml-2 space-y-4">
                    {app.timeline.map((step, i) => (
                      <li key={i} className="ml-5">
                        <span className={cn('absolute -left-2 w-4 h-4 rounded-full flex items-center justify-center',
                          step.done ? 'bg-primary-500' : step.upcoming ? 'bg-amber-400' : 'bg-slate-200 dark:bg-slate-700')}>
                          {step.done && <CheckCircle2 size={10} className="text-white" />}
                        </span>
                        <div className="flex items-center justify-between">
                          <p className={cn('text-sm', step.done ? 'text-slate-900 dark:text-white font-medium' : 'text-slate-400')}>{step.label}</p>
                          {step.date && <span className="text-xs text-slate-400">{formatDate(step.date)}</span>}
                          {!step.done && step.upcoming && <span className="text-xs text-amber-600 font-medium">Upcoming</span>}
                        </div>
                      </li>
                    ))}
                    {app.status === 'WITHDRAWN' && (
                      <li className="ml-5">
                        <span className="absolute -left-2 w-4 h-4 rounded-full flex items-center justify-center bg-slate-400">
                          <X size={8} className="text-white" />
                        </span>
                        <p className="text-sm text-slate-500 italic">Application withdrawn</p>
                      </li>
                    )}
                    {app.offer?.status === 'ACCEPTED' && (
                      <li className="ml-5">
                        <span className="absolute -left-2 w-4 h-4 rounded-full flex items-center justify-center bg-emerald-500">
                          <CheckCircle2 size={10} className="text-white" />
                        </span>
                        <p className="text-sm text-emerald-700 dark:text-emerald-400 font-medium">Offer accepted</p>
                      </li>
                    )}
                    {app.offer?.status === 'REVISION_REQUESTED' && (
                      <li className="ml-5">
                        <span className="absolute -left-2 w-4 h-4 rounded-full flex items-center justify-center bg-primary-600">
                          <MessageSquareWarning size={8} className="text-white" />
                        </span>
                        <p className="text-sm text-primary-700 dark:text-primary-500 font-medium">Revision requested — awaiting recruiter response</p>
                      </li>
                    )}
                  </ol>
                </div>
              )}
            </div>
          );
        })}

        {filtered.length === 0 && (
          <div className="card p-12 text-center">
            <div className="w-14 h-14 bg-slate-100 dark:bg-slate-800 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <FileText size={22} className="text-slate-400" />
            </div>
            <p className="font-semibold text-slate-700 dark:text-slate-300">No applications</p>
            <p className="text-sm text-slate-400 mt-1">Browse jobs to start applying.</p>
          </div>
        )}
      </div>
      )}

      {/* Offer Letter modal */}
      {offerTarget && offerTarget.offer && (
        <OfferLetterModal
          app={offerTarget}
          onClose={() => setOfferTarget(null)}
          onOfferUpdate={handleOfferUpdate}
        />
      )}

      {/* Career Report modal */}
      {reportTarget && (
        <CareerReportModal
          applicationId={reportTarget.id}
          jobTitle={reportTarget.title}
          onClose={() => setReportTarget(null)}
        />
      )}

      {/* Withdraw modal */}
      {withdrawTarget && (
        <WithdrawModal app={withdrawTarget} onClose={() => setWithdrawTarget(null)} onConfirm={handleWithdraw} />
      )}

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 animate-slide-up">
          <div className="bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-sm font-medium px-5 py-3 rounded-xl shadow-lg flex items-center gap-3 max-w-sm">
            <CheckCircle2 size={16} className="text-emerald-400 dark:text-emerald-600 flex-shrink-0" />
            {toast}
          </div>
        </div>
      )}
    </div>
  );
}
