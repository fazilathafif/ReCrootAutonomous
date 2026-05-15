'use client';

import Link from 'next/link';
import { BookOpen, Code2, Download, ExternalLink, FileText, GitMerge, Shield } from 'lucide-react';

export default function DocsLandingPage() {
  return (
    <div className="space-y-6 animate-slide-up max-w-4xl">
      <div className="flex items-center gap-3">
        <div className="p-2.5 rounded-xl bg-gradient-to-br from-slate-700 to-slate-900">
          <BookOpen size={20} className="text-white" />
        </div>
        <div>
          <h1 className="text-lg font-bold text-slate-900 dark:text-white">RecRoot Documentation</h1>
          <p className="text-xs text-slate-500">HR Admin access only · Internal reference documents</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-6 auto-rows-fr">
        {/* User Guide */}
        <div className="card p-6 flex flex-col gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-blue-50 dark:bg-blue-900/30">
              <FileText size={20} className="text-blue-600" />
            </div>
            <div>
              <h2 className="font-semibold text-slate-900 dark:text-white">User Guide</h2>
              <p className="text-xs text-slate-500">All 6 personas · Navigation flows · AI features</p>
            </div>
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-300 flex-1">
            Complete end-to-end guide for every role in the platform: Candidate, Recruiter, Hiring Manager,
            Interviewer, HR Admin, and Executive. Includes screen mockups and step-by-step workflows.
          </p>
          <div className="flex items-center gap-3">
            <Link href="/hr-admin/docs/user-guide" className="btn-primary text-sm flex items-center gap-1.5 flex-1 justify-center">
              <ExternalLink size={14} /> Open Guide
            </Link>
            <Link
              href="/hr-admin/docs/user-guide?print=1"
              target="_blank"
              className="btn-secondary text-sm flex items-center gap-1.5"
            >
              <Download size={14} /> Print / PDF
            </Link>
          </div>
        </div>

        {/* Technical Document */}
        <div className="card p-6 flex flex-col gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-primary-50 dark:bg-primary-900/30">
              <Code2 size={20} className="text-primary-600" />
            </div>
            <div>
              <h2 className="font-semibold text-slate-900 dark:text-white">Technical Design Document</h2>
              <p className="text-xs text-slate-500">Architecture · AI features · API reference · Stubs</p>
            </div>
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-300 flex-1">
            Full system architecture, tech stack, database schema, API endpoint reference, AI integration
            details per feature, and the production roadmap for stub integrations.
          </p>
          <div className="flex items-center gap-3">
            <Link href="/hr-admin/docs/technical" className="btn-primary text-sm flex items-center gap-1.5 flex-1 justify-center">
              <ExternalLink size={14} /> Open Document
            </Link>
            <Link
              href="/hr-admin/docs/technical?print=1"
              target="_blank"
              className="btn-secondary text-sm flex items-center gap-1.5"
            >
              <Download size={14} /> Print / PDF
            </Link>
          </div>
        </div>

        {/* ERP Integration Guide */}
        <div className="card p-6 flex flex-col gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-green-50 dark:bg-green-900/30">
              <GitMerge size={20} className="text-green-600" />
            </div>
            <div>
              <h2 className="font-semibold text-slate-900 dark:text-white">ERP Integration Guide</h2>
              <p className="text-xs text-slate-500">SuccessFactors · Oracle Fusion · PeopleSoft · Workday</p>
            </div>
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-300 flex-1">
            Step-by-step integration reference for the four leading HCM platforms. Covers OAuth flows, API
            endpoints, field mappings, webhook setup, sync strategy, and a 4-week implementation checklist.
          </p>
          <div className="flex items-center gap-3">
            <Link href="/hr-admin/docs/erp-integration" className="btn-primary text-sm flex items-center gap-1.5 flex-1 justify-center">
              <ExternalLink size={14} /> Open Guide
            </Link>
            <Link
              href="/hr-admin/docs/erp-integration?print=1"
              target="_blank"
              className="btn-secondary text-sm flex items-center gap-1.5"
            >
              <Download size={14} /> Print / PDF
            </Link>
          </div>
        </div>
      </div>

      <div className="card p-4 flex items-start gap-3 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800">
        <Shield size={16} className="text-amber-600 mt-0.5 shrink-0" />
        <div>
          <p className="text-sm font-semibold text-amber-800 dark:text-amber-300">HR Admin Only</p>
          <p className="text-xs text-amber-700 dark:text-amber-400 mt-0.5">
            These documents contain internal architecture details, API keys configuration references, and AI prompt
            designs. Do not distribute externally. For print/PDF, use the Print button in each document — your
            browser will save it as a PDF via the system print dialog.
          </p>
        </div>
      </div>
    </div>
  );
}
