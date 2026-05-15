'use client';

import { useState, useEffect, useRef } from 'react';
import { useAuthStore } from '@/lib/store';
import { getInitials } from '@/lib/utils';
import {
  User, Mail, Phone, MapPin, Briefcase, GraduationCap, Code2, Upload, Edit2,
  CheckCircle2, Plus, X, Globe, Linkedin, Loader2, AlertCircle, Sparkles, RefreshCw,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { candidatesApi } from '@/lib/api';

interface CandidateProfile {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone?: string;
  location?: string;
  currentTitle?: string;
  currentCompany?: string;
  yearsOfExp?: number;
  skills: string[];
  linkedinUrl?: string;
  portfolioUrl?: string;
  resumeUrl?: string;
}

export default function CandidateProfilePage() {
  const { user } = useAuthStore();
  const [profile, setProfile] = useState<CandidateProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [skills, setSkills] = useState<string[]>([]);
  const [newSkill, setNewSkill] = useState('');
  const [editingBio, setEditingBio] = useState(false);
  const [bio, setBio] = useState('');
  const [bioInput, setBioInput] = useState('');

  // CV upload state
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [uploadSuccess, setUploadSuccess] = useState('');
  const [aiSummary, setAiSummary] = useState('');

  // Resume enhancement state
  const [enhancing, setEnhancing] = useState(false);

  useEffect(() => {
    candidatesApi.me().then(res => {
      const c: CandidateProfile = res.data.candidate;
      setProfile(c);
      setSkills(c.skills ?? []);
      const defaultBio = c.currentTitle
        ? `${c.currentTitle}${c.currentCompany ? ` at ${c.currentCompany}` : ''}${c.yearsOfExp ? ` with ${c.yearsOfExp}+ years of experience` : ''}.`
        : '';
      setBio(defaultBio);
      setBioInput(defaultBio);
    }).catch(() => {}).finally(() => setLoading(false));
  }, []);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setUploadError('');
    setUploadSuccess('');
    setAiSummary('');
    try {
      const res = await candidatesApi.uploadResume(file);
      const updated: CandidateProfile = res.data.candidate;
      setProfile(updated);
      setSkills(updated.skills ?? []);
      if (res.data.summary) {
        setAiSummary(res.data.summary);
        setBio(res.data.summary);
        setBioInput(res.data.summary);
      }
      setUploadSuccess('CV uploaded and profile auto-filled by AI!');
      setTimeout(() => setUploadSuccess(''), 6000);
    } catch (err: any) {
      const raw = err?.response?.data?.error;
      setUploadError(typeof raw === 'string' ? raw : 'Upload failed. Please try again.');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }

  async function handleEnhanceBio() {
    setEnhancing(true);
    try {
      const { data } = await candidatesApi.enhanceResume(bio);
      setBio(data.enhanced);
      setBioInput(data.enhanced);
    } catch {
      // silently fail — user still has their bio
    } finally {
      setEnhancing(false);
    }
  }

  function addSkill() {
    const s = newSkill.trim();
    if (s && !skills.includes(s)) setSkills(prev => [...prev, s]);
    setNewSkill('');
  }

  function removeSkill(s: string) {
    setSkills(prev => prev.filter(x => x !== s));
  }

  const PROFILE_STRENGTH_ITEMS = [
    { label: 'Name & email', done: !!profile?.firstName },
    { label: 'Phone number', done: !!profile?.phone },
    { label: 'Location', done: !!profile?.location },
    { label: 'Current title', done: !!profile?.currentTitle },
    { label: 'Skills added', done: skills.length > 0 },
    { label: 'LinkedIn URL', done: !!profile?.linkedinUrl },
    { label: 'CV uploaded', done: !!uploadSuccess || !!profile?.resumeUrl },
  ];
  const completedCount = PROFILE_STRENGTH_ITEMS.filter(i => i.done).length;
  const pct = Math.round((completedCount / PROFILE_STRENGTH_ITEMS.length) * 100);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-64">
        <Loader2 size={24} className="animate-spin text-slate-400" />
      </div>
    );
  }

  const displayName = profile ? `${profile.firstName} ${profile.lastName}` : (user ? `${user.firstName} ${user.lastName}` : 'Candidate');

  return (
    <div className="space-y-6 animate-slide-up max-w-3xl">
      {/* Header card */}
      <div className="card p-6">
        <div className="flex items-start gap-5">
          {/* Avatar */}
          <div className="relative flex-shrink-0">
            <div className="w-20 h-20 bg-gradient-to-br from-primary-500 to-primary-600 rounded-2xl flex items-center justify-center text-white font-bold text-2xl shadow-md">
              {user ? getInitials(user.firstName, user.lastName) : 'JD'}
            </div>
          </div>

          {/* Info */}
          <div className="flex-1 min-w-0">
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">{displayName}</h1>
            <p className="text-slate-500 text-sm mt-0.5">
              {profile?.currentTitle ?? 'No title set'}
              {profile?.currentCompany && ` · ${profile.currentCompany}`}
            </p>
            <div className="flex flex-wrap items-center gap-3 mt-2 text-xs text-slate-500">
              <span className="flex items-center gap-1"><Mail size={12} /> {profile?.email ?? user?.email}</span>
              {profile?.phone && <span className="flex items-center gap-1"><Phone size={12} /> {profile.phone}</span>}
              {profile?.location && <span className="flex items-center gap-1"><MapPin size={12} /> {profile.location}</span>}
            </div>
            <div className="flex items-center gap-3 mt-3 flex-wrap">
              {profile?.linkedinUrl && (
                <a href={profile.linkedinUrl} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 text-xs text-primary-600 hover:text-primary-700 transition-colors">
                  <Linkedin size={13} /> LinkedIn
                </a>
              )}
              {profile?.portfolioUrl && (
                <a href={profile.portfolioUrl} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-700 transition-colors">
                  <Globe size={13} /> Portfolio
                </a>
              )}
              {profile?.yearsOfExp && (
                <span className="text-xs text-slate-500 flex items-center gap-1"><Briefcase size={12} /> {profile.yearsOfExp}+ yrs exp</span>
              )}
            </div>
          </div>

          <button className="btn-secondary text-xs flex items-center gap-1.5 flex-shrink-0">
            <Edit2 size={13} /> Edit
          </button>
        </div>

        {/* Bio */}
        <div className="mt-5 pt-5 border-t border-slate-100 dark:border-slate-700">
          {editingBio ? (
            <div className="space-y-2">
              <textarea
                className="input w-full resize-none text-sm"
                rows={3}
                value={bioInput}
                onChange={e => setBioInput(e.target.value)}
                autoFocus
              />
              <div className="flex gap-2">
                <button onClick={() => { setBio(bioInput); setEditingBio(false); }} className="btn-primary text-xs">Save</button>
                <button onClick={() => { setBioInput(bio); setEditingBio(false); }} className="btn-secondary text-xs">Cancel</button>
              </div>
            </div>
          ) : (
            <div className="flex items-start justify-between gap-3">
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {bio || <span className="text-slate-400 italic">No summary yet — upload your CV to auto-generate one.</span>}
              </p>
              <div className="flex items-center gap-1.5 flex-shrink-0">
                <button
                  onClick={handleEnhanceBio}
                  disabled={enhancing}
                  title="Enhance with AI"
                  className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-primary-600 bg-primary-50 dark:bg-primary-900/30 hover:bg-primary-100 dark:hover:bg-primary-900/50 rounded-lg transition-colors disabled:opacity-50"
                >
                  {enhancing ? <Loader2 size={11} className="animate-spin" /> : <Sparkles size={11} />}
                  {enhancing ? 'Enhancing…' : 'Enhance'}
                </button>
                <button onClick={() => setEditingBio(true)} className="flex-shrink-0 text-slate-400 hover:text-slate-600 transition-colors">
                  <Edit2 size={14} />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-6">
        {/* Left column */}
        <div className="col-span-2 space-y-5">

          {/* CV Upload */}
          <div className="card p-6">
            <h2 className="font-semibold text-slate-900 dark:text-white flex items-center gap-2 mb-2">
              <Upload size={15} className="text-primary-500" /> CV / Resume
            </h2>
            <p className="text-xs text-slate-500 mb-4">
              Upload your CV to <strong className="text-slate-700 dark:text-slate-300">automatically fill your profile</strong> using AI — skills, experience, title, and more will be extracted instantly.
            </p>

            {/* AI success banner */}
            {uploadSuccess && (
              <div className="mb-3 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-700 rounded-xl p-3 flex items-start gap-2">
                <Sparkles size={14} className="text-emerald-600 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">{uploadSuccess}</p>
                  {aiSummary && <p className="text-xs text-emerald-700 dark:text-emerald-300 mt-1 italic">"{aiSummary}"</p>}
                </div>
              </div>
            )}

            {/* Error */}
            {uploadError && (
              <div className="mb-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl p-3 flex items-start gap-2">
                <AlertCircle size={14} className="text-red-500 flex-shrink-0 mt-0.5" />
                <p className="text-xs text-red-700 dark:text-red-300">{uploadError}</p>
              </div>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.doc,.docx,.txt"
              className="hidden"
              onChange={handleFileChange}
            />
            <div
              onClick={() => !uploading && fileInputRef.current?.click()}
              className={cn(
                'flex items-center gap-4 p-4 bg-slate-50 dark:bg-slate-800 rounded-xl border-2 border-dashed transition-all cursor-pointer',
                uploading ? 'border-primary-300 dark:border-primary-600 opacity-70 cursor-not-allowed' : 'border-slate-300 dark:border-slate-600 hover:border-primary-400 dark:hover:border-primary-500 hover:bg-primary-50/30 dark:hover:bg-primary-900/10'
              )}
            >
              <div className="w-10 h-10 bg-primary-100 dark:bg-primary-900/40 rounded-xl flex items-center justify-center flex-shrink-0">
                {uploading ? <Loader2 size={16} className="text-primary-600 animate-spin" /> : <Upload size={16} className="text-primary-600" />}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-slate-900 dark:text-white">
                  {uploading ? 'Uploading & parsing with AI…' : 'Click to upload your CV'}
                </p>
                <p className="text-xs text-slate-400 mt-0.5">PDF or DOCX · Max 5 MB · AI will auto-fill your profile</p>
              </div>
              {!uploading && (
                <div className="flex items-center gap-1.5 text-xs font-semibold text-primary-600 bg-primary-50 dark:bg-primary-900/30 px-3 py-1.5 rounded-lg flex-shrink-0">
                  <RefreshCw size={11} /> Auto-fill
                </div>
              )}
            </div>
          </div>

          {/* Experience — static display, editable later */}
          <div className="card p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                <Briefcase size={15} className="text-primary-500" /> Work Experience
              </h2>
              <button className="text-xs text-primary-600 flex items-center gap-1 hover:text-primary-700 transition-colors">
                <Plus size={13} /> Add
              </button>
            </div>
            {profile?.currentTitle ? (
              <div className="relative pl-4 border-l-2 border-primary-200 dark:border-primary-700">
                <div className="absolute -left-1.5 top-0 w-3 h-3 rounded-full bg-primary-500" />
                <div className="flex items-start justify-between">
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-white text-sm">{profile.currentTitle}</p>
                    {profile.currentCompany && <p className="text-xs text-slate-500 mt-0.5">{profile.currentCompany}</p>}
                    {profile.yearsOfExp && <p className="text-xs text-slate-400 mt-0.5">{profile.yearsOfExp} years of experience</p>}
                  </div>
                  <span className="text-xs bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300 px-2 py-0.5 rounded-full font-medium">Current</span>
                </div>
              </div>
            ) : (
              <p className="text-sm text-slate-400 italic">Upload your CV to auto-populate experience.</p>
            )}
          </div>

          {/* Education */}
          <div className="card p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                <GraduationCap size={15} className="text-primary-500" /> Education
              </h2>
              <button className="text-xs text-primary-600 flex items-center gap-1 hover:text-primary-700 transition-colors">
                <Plus size={13} /> Add
              </button>
            </div>
            <p className="text-sm text-slate-400 italic">Add your education details.</p>
          </div>
        </div>

        {/* Right column */}
        <div className="space-y-5">
          {/* Profile strength */}
          <div className="card p-5">
            <h2 className="font-semibold text-slate-900 dark:text-white text-sm mb-3">Profile Strength</h2>
            <div className="flex items-center gap-3 mb-3">
              <div className={cn('text-2xl font-black', pct >= 70 ? 'text-emerald-600' : pct >= 40 ? 'text-amber-500' : 'text-red-500')}>{pct}%</div>
              <div className="flex-1">
                <div className="h-2 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                  <div
                    className={cn('h-2 rounded-full transition-all', pct >= 70 ? 'bg-gradient-to-r from-emerald-400 to-emerald-500' : pct >= 40 ? 'bg-gradient-to-r from-amber-400 to-amber-500' : 'bg-gradient-to-r from-red-400 to-red-500')}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            </div>
            <ul className="space-y-1.5">
              {PROFILE_STRENGTH_ITEMS.map(item => (
                <li key={item.label} className="flex items-center gap-2 text-xs">
                  <CheckCircle2 size={13} className={item.done ? 'text-emerald-500' : 'text-slate-300 dark:text-slate-600'} />
                  <span className={item.done ? 'text-slate-700 dark:text-slate-300' : 'text-slate-400'}>{item.label}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Skills */}
          <div className="card p-5">
            <h2 className="font-semibold text-slate-900 dark:text-white text-sm mb-3 flex items-center gap-2">
              <Code2 size={14} className="text-primary-500" /> Skills
              {skills.length > 0 && <span className="text-xs text-slate-400 font-normal">({skills.length})</span>}
            </h2>
            {skills.length === 0 ? (
              <p className="text-xs text-slate-400 italic mb-3">Upload your CV to auto-extract skills.</p>
            ) : (
              <div className="flex flex-wrap gap-1.5 mb-3">
                {skills.map(s => (
                  <span key={s} className="inline-flex items-center gap-1 px-2.5 py-1 bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs rounded-lg font-medium group">
                    {s}
                    <button onClick={() => removeSkill(s)} className="text-slate-300 hover:text-red-500 transition-colors hidden group-hover:inline">
                      <X size={10} />
                    </button>
                  </span>
                ))}
              </div>
            )}
            <div className="flex gap-2">
              <input
                className="input text-xs py-1.5 flex-1"
                placeholder="Add skill…"
                value={newSkill}
                onChange={e => setNewSkill(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addSkill(); } }}
              />
              <button onClick={addSkill} className="px-2.5 py-1.5 bg-primary-600 text-white rounded-lg text-xs hover:bg-primary-700 transition-colors">
                <Plus size={13} />
              </button>
            </div>
          </div>

          {/* Preferences */}
          <div className="card p-5">
            <h2 className="font-semibold text-slate-900 dark:text-white text-sm mb-3">Job Preferences</h2>
            <dl className="space-y-2 text-xs">
              {[
                { label: 'Desired role', value: profile?.currentTitle ?? 'Not set' },
                { label: 'Experience', value: profile?.yearsOfExp ? `${profile.yearsOfExp}+ years` : 'Not set' },
                { label: 'Location', value: profile?.location ?? 'Not set' },
              ].map(p => (
                <div key={p.label} className="flex items-start justify-between gap-2">
                  <dt className="text-slate-400">{p.label}</dt>
                  <dd className="font-medium text-slate-700 dark:text-slate-200 text-right">{p.value}</dd>
                </div>
              ))}
            </dl>
            <button className="btn-secondary text-xs w-full justify-center mt-3">Edit preferences</button>
          </div>
        </div>
      </div>
    </div>
  );
}
