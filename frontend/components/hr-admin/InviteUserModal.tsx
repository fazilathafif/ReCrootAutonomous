'use client';

import { useState, useEffect } from 'react';
import { X, UserPlus, Eye, CheckCircle2, AlertCircle, Loader2, Copy } from 'lucide-react';
import { cn } from '@/lib/utils';
import { usersApi } from '@/lib/api';

const ROLES = [
  { value: 'RECRUITER',      label: 'Recruiter' },
  { value: 'HIRING_MANAGER', label: 'Hiring Manager' },
  { value: 'INTERVIEWER',    label: 'Interviewer' },
  { value: 'HR_ADMIN',       label: 'HR Admin' },
  { value: 'EXECUTIVE',      label: 'Executive' },
  { value: 'CANDIDATE',      label: 'Candidate' },
];

interface Department { id: string; name: string }

interface CreatedUser {
  firstName: string;
  lastName: string;
  email: string;
  role: string;
  password: string;
}

interface Props {
  onClose: () => void;
  onCreated: (user: any) => void;
}

function generatePassword(): string {
  const chars = 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789!@#$';
  return Array.from({ length: 12 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
}

export default function InviteUserModal({ onClose, onCreated }: Props) {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    role: 'RECRUITER',
    departmentId: '',
    password: generatePassword(),
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [created, setCreated] = useState<CreatedUser | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    usersApi.departments()
      .then(({ data }) => setDepartments(data.departments ?? []))
      .catch(() => {});
  }, []);

  function set(field: string, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }));
    setError('');
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.firstName.trim() || !form.lastName.trim() || !form.email.trim() || !form.password.trim()) {
      setError('All fields except department are required.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const { data } = await usersApi.create({
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        email: form.email.trim(),
        role: form.role,
        password: form.password,
        departmentId: form.departmentId || undefined,
      });
      setCreated({ ...form, firstName: form.firstName.trim(), lastName: form.lastName.trim(), email: form.email.trim() });
      onCreated(data.user);
    } catch (err: any) {
      setError(err?.response?.data?.error ?? 'Failed to create user. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  function copyCredentials() {
    if (!created) return;
    navigator.clipboard.writeText(`Email: ${created.email}\nPassword: ${created.password}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="card p-0 max-w-md w-full animate-slide-up overflow-hidden">
        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 bg-primary-100 dark:bg-primary-900/40 rounded-lg flex items-center justify-center">
              <UserPlus size={15} className="text-primary-600" />
            </div>
            <div>
              <h2 className="font-semibold text-slate-900 dark:text-white text-sm">Create User Account</h2>
              <p className="text-xs text-slate-400">Password is visible and copyable</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors">
            <X size={16} />
          </button>
        </div>

        {/* Success state */}
        {created ? (
          <div className="p-6 space-y-5">
            <div className="flex items-center gap-3 p-4 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800 rounded-xl">
              <CheckCircle2 size={20} className="text-emerald-500 flex-shrink-0" />
              <div>
                <p className="text-sm font-semibold text-emerald-700 dark:text-emerald-300">
                  Account created for {created.firstName} {created.lastName}
                </p>
                <p className="text-xs text-emerald-600 dark:text-emerald-400 mt-0.5">Share these credentials with the user.</p>
              </div>
            </div>

            <div className="bg-slate-50 dark:bg-slate-800 rounded-xl p-4 space-y-3">
              <div>
                <p className="text-xs text-slate-500 mb-1">Email</p>
                <p className="text-sm font-mono font-semibold text-slate-900 dark:text-white">{created.email}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500 mb-1">Password</p>
                <p className="text-sm font-mono font-semibold text-slate-900 dark:text-white tracking-wider">{created.password}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500 mb-1">Role</p>
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  {ROLES.find((r) => r.value === created.role)?.label ?? created.role}
                </p>
              </div>
            </div>

            <button
              onClick={copyCredentials}
              className={cn('w-full btn-secondary justify-center gap-2', copied && 'text-emerald-600')}
            >
              {copied ? <><CheckCircle2 size={14} /> Copied!</> : <><Copy size={14} /> Copy credentials</>}
            </button>

            <button onClick={onClose} className="w-full btn-primary justify-center">Done</button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            {/* Name row */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  First Name <span className="text-red-400">*</span>
                </label>
                <input
                  className="input"
                  placeholder="Jane"
                  value={form.firstName}
                  onChange={(e) => set('firstName', e.target.value)}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Last Name <span className="text-red-400">*</span>
                </label>
                <input
                  className="input"
                  placeholder="Doe"
                  value={form.lastName}
                  onChange={(e) => set('lastName', e.target.value)}
                />
              </div>
            </div>

            {/* Email */}
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Email Address <span className="text-red-400">*</span>
              </label>
              <input
                type="email"
                className="input"
                placeholder="jane.doe@company.com"
                value={form.email}
                onChange={(e) => set('email', e.target.value)}
              />
            </div>

            {/* Role + Department */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Role <span className="text-red-400">*</span>
                </label>
                <select className="input" value={form.role} onChange={(e) => set('role', e.target.value)}>
                  {ROLES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Department</label>
                <select className="input" value={form.departmentId} onChange={(e) => set('departmentId', e.target.value)}>
                  <option value="">None</option>
                  {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                </select>
              </div>
            </div>

            {/* Password — visible by default */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Password <span className="text-red-400">*</span>
                </label>
                <button
                  type="button"
                  onClick={() => set('password', generatePassword())}
                  className="text-xs text-primary-600 hover:text-primary-700 flex items-center gap-1"
                >
                  <Eye size={11} /> Regenerate
                </button>
              </div>
              {/* type="text" — password is intentionally visible to HR Admin */}
              <input
                type="text"
                className="input font-mono tracking-wider"
                value={form.password}
                onChange={(e) => set('password', e.target.value)}
                autoComplete="off"
              />
              <p className="text-xs text-slate-400 mt-1">Password is shown in plaintext. Copy and share securely with the user.</p>
            </div>

            {error && (
              <div className="flex items-center gap-2 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl text-xs text-red-700 dark:text-red-300">
                <AlertCircle size={13} className="flex-shrink-0" /> {error}
              </div>
            )}

            <div className="flex gap-3 pt-1">
              <button type="button" onClick={onClose} className="flex-1 btn-secondary justify-center">
                Cancel
              </button>
              <button type="submit" disabled={submitting} className="flex-1 btn-primary justify-center disabled:opacity-60">
                {submitting ? <><Loader2 size={14} className="animate-spin" /> Creating…</> : <><UserPlus size={14} /> Create User</>}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
