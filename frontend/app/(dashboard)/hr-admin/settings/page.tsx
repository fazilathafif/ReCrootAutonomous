'use client';

import { useState, useEffect, useRef } from 'react';
import { Settings, Bell, Shield, Briefcase, CheckCircle2, Mail, Clock, FileText, Upload, Trash2, RefreshCw, XCircle, ListOrdered, Plus } from 'lucide-react';
import { cn } from '@/lib/utils';
import { settingsApi } from '@/lib/api';

function Section({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <div className="card overflow-hidden">
      <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-700 flex items-center gap-2">
        <span className="text-primary-500">{icon}</span>
        <h2 className="font-semibold text-slate-900 dark:text-white">{title}</h2>
      </div>
      <div className="p-6 space-y-5">{children}</div>
    </div>
  );
}

function Toggle({
  label, description, value, onChange,
}: { label: string; description: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div>
        <p className="text-sm font-medium text-slate-900 dark:text-white">{label}</p>
        <p className="text-xs text-slate-500 mt-0.5">{description}</p>
      </div>
      <button
        onClick={() => onChange(!value)}
        className={cn('relative rounded-full transition-colors flex-shrink-0 mt-0.5', value ? 'bg-primary-500' : 'bg-slate-300 dark:bg-slate-600')}
        style={{ height: '22px', minWidth: '40px' }}
      >
        <span
          className="absolute top-0.5 bg-white rounded-full shadow transition-transform"
          style={{ width: '18px', height: '18px', transform: value ? 'translateX(19px)' : 'translateX(2px)' }}
        />
      </button>
    </div>
  );
}

function StaticToggle({ label, description, defaultOn = false }: { label: string; description: string; defaultOn?: boolean }) {
  const [on, setOn] = useState(defaultOn);
  return <Toggle label={label} description={description} value={on} onChange={setOn} />;
}

interface TemplateInfo { id: string; fileName: string; createdAt: string }
interface RejectionConfig { afterInterview: boolean; afterHiringDecision: boolean; afterScreening: boolean }
interface InterviewStage { order: number; name: string; type: string; duration: number }

const PLACEHOLDERS = ['{candidateName}', '{jobTitle}', '{baseSalary}', '{currency}', '{bonus}', '{equity}', '{startDate}', '{companyName}', '{offerLetterBody}'];
const STAGE_TYPES = ['TECHNICAL', 'BEHAVIORAL', 'VIDEO', 'PANEL', 'PHONE_SCREEN', 'ONSITE'];
const DEFAULT_STAGES: InterviewStage[] = [
  { order: 1, name: 'Technical Interview', type: 'TECHNICAL',  duration: 60 },
  { order: 2, name: 'HR Interview',         type: 'BEHAVIORAL', duration: 45 },
];

export default function HRAdminSettingsPage() {
  const [saved, setSaved] = useState(false);
  const [orgName, setOrgName] = useState('Recroot AI');
  const [timezone, setTimezone] = useState('America/Los_Angeles');
  const [offerExpiry, setOfferExpiry] = useState('7');
  const [assessmentExpiry, setAssessmentExpiry] = useState('7');

  // Offer letter template
  const [template, setTemplate] = useState<TemplateInfo | null>(null);
  const [templateLoading, setTemplateLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Rejection notifications
  const [rejConfig, setRejConfig] = useState<RejectionConfig>({ afterInterview: true, afterHiringDecision: true, afterScreening: true });
  const [rejLoading, setRejLoading] = useState(true);

  // Interview stages
  const [stages, setStages] = useState<InterviewStage[]>(DEFAULT_STAGES);
  const [stagesLoading, setStagesLoading] = useState(true);
  const [stagesSaving, setStagesSaving] = useState(false);
  const [stagesSaved, setStagesSaved] = useState(false);
  const [stagesError, setStagesError] = useState<string | null>(null);

  useEffect(() => {
    settingsApi.getOfferTemplate()
      .then((r) => setTemplate(r.data.template))
      .catch(() => {})
      .finally(() => setTemplateLoading(false));

    settingsApi.getSettings()
      .then((r) => {
        const cfg = r.data.settings?.REJECTION_EMAIL_CONFIG as RejectionConfig | undefined;
        if (cfg) setRejConfig(cfg);

        const stageCfg = r.data.settings?.INTERVIEW_STAGES_CONFIG as { stages?: InterviewStage[] } | undefined;
        if (stageCfg?.stages?.length) setStages(stageCfg.stages);
      })
      .catch(() => {})
      .finally(() => {
        setRejLoading(false);
        setStagesLoading(false);
      });
  }, []);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.name.endsWith('.docx')) { setUploadError('Only .docx files are accepted.'); return; }
    setUploading(true);
    setUploadError(null);
    try {
      const res = await settingsApi.uploadOfferTemplate(file);
      setTemplate(res.data.template);
    } catch {
      setUploadError('Upload failed. Please try again.');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }

  async function handleDeleteTemplate() {
    try {
      await settingsApi.deleteOfferTemplate();
      setTemplate(null);
    } catch {
      setUploadError('Delete failed.');
    }
  }

  async function handleRejectionToggle(key: keyof RejectionConfig, val: boolean) {
    const updated = { ...rejConfig, [key]: val };
    setRejConfig(updated);
    try {
      await settingsApi.updateSetting('REJECTION_EMAIL_CONFIG', updated);
    } catch {
      setRejConfig(rejConfig);
    }
  }

  function updateStage(index: number, field: keyof InterviewStage, value: string | number) {
    setStages((prev) => prev.map((s, i) => i === index ? { ...s, [field]: value } : s));
  }

  function addStage() {
    if (stages.length >= 5) return;
    setStages((prev) => [...prev, { order: prev.length + 1, name: 'New Interview', type: 'VIDEO', duration: 60 }]);
  }

  function removeStage(index: number) {
    if (stages.length <= 1) return;
    setStages((prev) => prev.filter((_, i) => i !== index).map((s, i) => ({ ...s, order: i + 1 })));
  }

  async function saveStages() {
    setStagesSaving(true);
    setStagesError(null);
    try {
      await settingsApi.updateSetting('INTERVIEW_STAGES_CONFIG', { stages });
      setStagesSaved(true);
      setTimeout(() => setStagesSaved(false), 2500);
    } catch {
      setStagesError('Failed to save. Please try again.');
    } finally {
      setStagesSaving(false);
    }
  }

  function handleSave() {
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  }

  return (
    <div className="space-y-6 animate-slide-up max-w-2xl">
      {/* Org */}
      <Section icon={<Settings size={15} />} title="Organisation">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Organisation Name</label>
            <input className="input" value={orgName} onChange={(e) => setOrgName(e.target.value)} />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Timezone</label>
            <select className="input" value={timezone} onChange={(e) => setTimezone(e.target.value)}>
              <option value="America/Los_Angeles">America/Los_Angeles (PST)</option>
              <option value="America/New_York">America/New_York (EST)</option>
              <option value="Europe/London">Europe/London (GMT)</option>
              <option value="Asia/Singapore">Asia/Singapore (SGT)</option>
            </select>
          </div>
        </div>
      </Section>

      {/* Offer Letter Template */}
      <Section icon={<FileText size={15} />} title="Offer Letter Template">
        <p className="text-xs text-slate-500 -mt-2">
          Upload a Word (.docx) template for offer letters. The agent will merge candidate data into it and send it as an attachment.
          If no template is uploaded, a default one is generated automatically.
        </p>

        {templateLoading ? (
          <div className="flex items-center gap-2 text-sm text-slate-400"><RefreshCw size={13} className="animate-spin" /> Loading…</div>
        ) : template ? (
          <div className="flex items-center justify-between bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800 rounded-lg px-4 py-3">
            <div className="flex items-center gap-2.5">
              <FileText size={16} className="text-emerald-600" />
              <div>
                <p className="text-sm font-medium text-emerald-800 dark:text-emerald-300">{template.fileName}</p>
                <p className="text-xs text-emerald-600 dark:text-emerald-500">
                  Uploaded {new Date(template.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-50 text-slate-600"
              >
                <Upload size={12} /> Replace
              </button>
              <button
                onClick={handleDeleteTemplate}
                className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50"
              >
                <Trash2 size={12} /> Remove
              </button>
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between bg-slate-50 dark:bg-slate-800/50 border border-dashed border-slate-300 dark:border-slate-600 rounded-lg px-4 py-4">
            <div>
              <p className="text-sm text-slate-600 dark:text-slate-400 font-medium">Using default template</p>
              <p className="text-xs text-slate-400">Upload a .docx file to use your own branded template</p>
            </div>
            <button
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
              className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-primary-600 text-white hover:bg-primary-700 disabled:opacity-50"
            >
              {uploading ? <RefreshCw size={12} className="animate-spin" /> : <Upload size={12} />}
              {uploading ? 'Uploading…' : 'Upload template'}
            </button>
          </div>
        )}

        <input ref={fileInputRef} type="file" accept=".docx" className="hidden" onChange={handleFileChange} />

        {uploadError && (
          <div className="flex items-center gap-2 text-xs text-red-600">
            <XCircle size={13} /> {uploadError}
          </div>
        )}

        <div className="bg-slate-50 dark:bg-slate-800/50 rounded-lg p-3 text-xs space-y-1.5">
          <p className="font-semibold text-slate-600 dark:text-slate-400">Supported placeholders in your template:</p>
          <div className="flex flex-wrap gap-1.5">
            {PLACEHOLDERS.map((p) => (
              <code key={p} className="bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded px-1.5 py-0.5 text-primary-600 dark:text-primary-400 font-mono">
                {p}
              </code>
            ))}
          </div>
        </div>
      </Section>

      {/* Interview Stages */}
      <Section icon={<ListOrdered size={15} />} title="Interview Stages">
        <p className="text-xs text-slate-500 -mt-2">
          Configure the interview stages the agent will run for each candidate. Up to 5 stages.
          Changes take effect for new orchestration runs.
        </p>

        {stagesLoading ? (
          <div className="flex items-center gap-2 text-sm text-slate-400"><RefreshCw size={13} className="animate-spin" /> Loading…</div>
        ) : (
          <>
            <div className="space-y-2">
              {stages.map((stage, i) => (
                <div key={i} className="flex items-center gap-2 bg-slate-50 dark:bg-slate-800/50 rounded-lg px-3 py-2.5">
                  <span className="text-xs font-mono text-slate-400 w-4 flex-shrink-0">{i + 1}</span>
                  <input
                    className="input text-sm flex-1 min-w-0"
                    placeholder="Stage name"
                    value={stage.name}
                    onChange={(e) => updateStage(i, 'name', e.target.value)}
                  />
                  <select
                    className="input text-sm w-36 flex-shrink-0"
                    value={stage.type}
                    onChange={(e) => updateStage(i, 'type', e.target.value)}
                  >
                    {STAGE_TYPES.map((t) => (
                      <option key={t} value={t}>{t.replace('_', ' ')}</option>
                    ))}
                  </select>
                  <div className="flex items-center gap-1 flex-shrink-0">
                    <input
                      type="number"
                      min={15}
                      max={180}
                      className="input text-sm w-16 text-center"
                      value={stage.duration}
                      onChange={(e) => updateStage(i, 'duration', parseInt(e.target.value, 10) || 60)}
                    />
                    <span className="text-xs text-slate-400">min</span>
                  </div>
                  <button
                    onClick={() => removeStage(i)}
                    disabled={stages.length <= 1}
                    className="text-slate-400 hover:text-red-500 disabled:opacity-30 flex-shrink-0"
                    title="Remove stage"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between pt-1">
              <button
                onClick={addStage}
                disabled={stages.length >= 5}
                className="flex items-center gap-1.5 text-xs text-primary-600 hover:text-primary-700 disabled:opacity-40"
              >
                <Plus size={13} /> Add stage {stages.length >= 5 && '(max 5)'}
              </button>
              <div className="flex items-center gap-2">
                {stagesError && <span className="text-xs text-red-600">{stagesError}</span>}
                {stagesSaved && (
                  <span className="flex items-center gap-1 text-xs text-emerald-600">
                    <CheckCircle2 size={12} /> Saved
                  </span>
                )}
                <button
                  onClick={saveStages}
                  disabled={stagesSaving}
                  className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-primary-600 text-white hover:bg-primary-700 disabled:opacity-50"
                >
                  {stagesSaving ? <RefreshCw size={12} className="animate-spin" /> : null}
                  {stagesSaving ? 'Saving…' : 'Save stages'}
                </button>
              </div>
            </div>
          </>
        )}
      </Section>

      {/* Rejection Notifications */}
      <Section icon={<Mail size={15} />} title="Rejection Notifications">
        <p className="text-xs text-slate-500 -mt-2">
          Configure when the agent automatically sends regret emails to candidates. Interview rejections include a personalised message and optional learning plan generated by AI.
        </p>
        {rejLoading ? (
          <div className="flex items-center gap-2 text-sm text-slate-400"><RefreshCw size={13} className="animate-spin" /> Loading…</div>
        ) : (
          <>
            <Toggle
              label="Send regret emails after interview rejection"
              description="Candidate receives a personalised regret email with AI-generated feedback and optional development plan when rejected after the interview debrief."
              value={rejConfig.afterInterview}
              onChange={(v) => handleRejectionToggle('afterInterview', v)}
            />
            <Toggle
              label="Send regret emails to candidates not shortlisted"
              description="Candidates excluded when HR approves a partial shortlist at the Hiring Decision gate receive a brief 'we've moved forward' email."
              value={rejConfig.afterHiringDecision}
              onChange={(v) => handleRejectionToggle('afterHiringDecision', v)}
            />
            <Toggle
              label="Send regret emails after screening rejection"
              description="Candidates who don't make the AI screening shortlist receive an early-stage regret notification."
              value={rejConfig.afterScreening}
              onChange={(v) => handleRejectionToggle('afterScreening', v)}
            />
          </>
        )}
      </Section>

      {/* Notifications */}
      <Section icon={<Bell size={15} />} title="Notifications">
        <StaticToggle label="New application alerts" description="Email HR Admin when a new candidate applies." defaultOn />
        <StaticToggle label="Offer accepted / declined" description="Notify HR Admin when an offer status changes." defaultOn />
        <StaticToggle label="Assessment completion" description="Notify recruiter when a candidate submits an assessment." defaultOn />
        <StaticToggle label="Weekly hiring digest" description="Send a weekly summary of pipeline activity every Monday." defaultOn={false} />
      </Section>

      {/* Hiring workflow */}
      <Section icon={<Briefcase size={15} />} title="Hiring Workflow">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1.5">
              <Clock size={13} /> Offer expiry (days)
            </label>
            <input type="number" min={1} max={30} className="input" value={offerExpiry} onChange={(e) => setOfferExpiry(e.target.value)} />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1.5">
              <Clock size={13} /> Assessment expiry (days)
            </label>
            <input type="number" min={1} max={30} className="input" value={assessmentExpiry} onChange={(e) => setAssessmentExpiry(e.target.value)} />
          </div>
        </div>
        <StaticToggle label="Auto-assign assessments on apply" description="Automatically send the linked assessment when a candidate applies to a job." defaultOn />
        <StaticToggle label="Require profile completion before applying" description="Block candidates from applying until mandatory profile fields are filled." defaultOn />
        <StaticToggle label="AI screening on every application" description="Run AI profile vs job screening automatically when a candidate applies." defaultOn />
      </Section>

      {/* Privacy */}
      <Section icon={<Shield size={15} />} title="Privacy & Compliance">
        <StaticToggle label="Anonymise candidate data after rejection" description="Redact PII 90 days after a candidate is rejected." defaultOn={false} />
        <StaticToggle label="Consent capture on registration" description="Require candidates to consent to data processing during sign-up." defaultOn />
        <StaticToggle label="Audit log retention (2 years)" description="Keep full audit logs for all hiring actions for 2 years." defaultOn />
        <div>
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1.5">
            <Mail size={13} /> Data Protection Officer email
          </label>
          <input type="email" className="input" placeholder="dpo@company.com" />
        </div>
      </Section>

      {/* Save */}
      <div className="flex items-center gap-3">
        <button onClick={handleSave} className="btn-primary">Save Settings</button>
        {saved && (
          <span className="flex items-center gap-1.5 text-sm text-emerald-600 animate-fade-in">
            <CheckCircle2 size={14} /> Saved
          </span>
        )}
      </div>
    </div>
  );
}
