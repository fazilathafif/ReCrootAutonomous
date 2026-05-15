'use client';

import { useState, useEffect, useRef } from 'react';
import { Users, Search, UserPlus, MoreHorizontal, Loader2, KeyRound, Copy, CheckCircle2, X, AlertCircle, Eye, EyeOff, ShieldCheck, RefreshCw } from 'lucide-react';
import { cn, formatDate } from '@/lib/utils';
import { usersApi } from '@/lib/api';
import InviteUserModal from '@/components/hr-admin/InviteUserModal';

const ROLE_COLORS: Record<string, string> = {
  RECRUITER:      'bg-primary-100 text-primary-700 dark:bg-primary-900/40 dark:text-primary-300',
  HIRING_MANAGER: 'bg-primary-100 text-primary-700 dark:bg-primary-900/40 dark:text-primary-300',
  INTERVIEWER:    'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300',
  EXECUTIVE:      'bg-primary-100 text-primary-700 dark:bg-primary-900/40 dark:text-primary-300',
  HR_ADMIN:       'bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300',
  CANDIDATE:      'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300',
};

const ROLE_LABEL: Record<string, string> = {
  RECRUITER: 'Recruiter', HIRING_MANAGER: 'Hiring Manager', INTERVIEWER: 'Interviewer',
  EXECUTIVE: 'Executive', HR_ADMIN: 'HR Admin', CANDIDATE: 'Candidate',
};

interface SystemUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: string;
  department: { name: string } | null;
  createdAt: string;
}

interface ResetResult {
  user: SystemUser;
  password: string;
}

// ── Notification banner ───────────────────────────────────────────────────────
function Notification({ message, onDismiss }: { message: string; onDismiss: () => void }) {
  useEffect(() => {
    const t = setTimeout(onDismiss, 6000);
    return () => clearTimeout(t);
  }, [onDismiss]);

  return (
    <div className="fixed top-5 right-5 z-50 flex items-center gap-3 bg-emerald-600 text-white text-sm font-medium px-4 py-3 rounded-xl shadow-lg animate-slide-up max-w-sm">
      <CheckCircle2 size={16} className="flex-shrink-0" />
      <span className="flex-1">{message}</span>
      <button onClick={onDismiss} className="p-0.5 hover:opacity-70 transition-opacity">
        <X size={14} />
      </button>
    </div>
  );
}

// ── Reset Password Modal ──────────────────────────────────────────────────────
function ResetPasswordModal({
  user,
  onClose,
  onSuccess,
}: {
  user: SystemUser;
  onClose: () => void;
  onSuccess: (result: ResetResult) => void;
}) {
  const [customPassword, setCustomPassword] = useState('');
  const [useCustom, setUseCustom] = useState(false);
  const [showPw, setShowPw] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<ResetResult | null>(null);
  const [copied, setCopied] = useState(false);

  async function handleReset() {
    if (useCustom && customPassword.trim().length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const { data } = await usersApi.resetPassword(user.id, useCustom ? customPassword.trim() : undefined);
      const res: ResetResult = { user, password: data.password };
      setResult(res);
      onSuccess(res);
    } catch (err: any) {
      setError(err?.response?.data?.error ?? 'Failed to reset password.');
    } finally {
      setSubmitting(false);
    }
  }

  function copyCredentials() {
    if (!result) return;
    navigator.clipboard.writeText(`Email: ${result.user.email}\nPassword: ${result.password}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="card p-0 max-w-md w-full animate-slide-up overflow-hidden">
        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 bg-amber-100 dark:bg-amber-900/40 rounded-lg flex items-center justify-center">
              <KeyRound size={15} className="text-amber-600" />
            </div>
            <div>
              <h2 className="font-semibold text-slate-900 dark:text-white text-sm">Reset Password</h2>
              <p className="text-xs text-slate-400">{user.firstName} {user.lastName} · {user.email}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors">
            <X size={16} />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {result ? (
            /* ── Success: show new password ── */
            <>
              <div className="flex items-center gap-3 p-4 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800 rounded-xl">
                <CheckCircle2 size={20} className="text-emerald-500 flex-shrink-0" />
                <div>
                  <p className="text-sm font-semibold text-emerald-700 dark:text-emerald-300">Password reset successfully</p>
                  <p className="text-xs text-emerald-600 dark:text-emerald-400 mt-0.5">Share these credentials with the user securely.</p>
                </div>
              </div>

              <div className="bg-slate-50 dark:bg-slate-800 rounded-xl p-4 space-y-3">
                <div>
                  <p className="text-xs text-slate-500 mb-1">Email</p>
                  <p className="text-sm font-mono font-semibold text-slate-900 dark:text-white">{result.user.email}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500 mb-1">New Password</p>
                  <div className="flex items-center gap-2">
                    <p className={cn('text-sm font-mono font-semibold text-slate-900 dark:text-white tracking-wider flex-1', !showPw && 'blur-sm select-none')}>
                      {result.password}
                    </p>
                    <button onClick={() => setShowPw((p) => !p)} className="p-1 text-slate-400 hover:text-slate-600">
                      {showPw ? <EyeOff size={14} /> : <Eye size={14} />}
                    </button>
                  </div>
                </div>
              </div>

              <button
                onClick={copyCredentials}
                className={cn('w-full btn-secondary justify-center gap-2', copied && 'text-emerald-600')}
              >
                {copied ? <><CheckCircle2 size={14} /> Copied!</> : <><Copy size={14} /> Copy credentials</>}
              </button>
              <button onClick={onClose} className="w-full btn-primary justify-center">Done</button>
            </>
          ) : (
            /* ── Form ── */
            <>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                A new random password will be generated. You can also set a custom password below.
              </p>

              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  className="rounded"
                  checked={useCustom}
                  onChange={(e) => { setUseCustom(e.target.checked); setError(''); }}
                />
                <span className="text-sm text-slate-700 dark:text-slate-300">Set a custom password</span>
              </label>

              {useCustom && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    New Password <span className="text-red-400">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type={showPw ? 'text' : 'password'}
                      className="input font-mono tracking-wider pr-10"
                      placeholder="Min. 8 characters"
                      value={customPassword}
                      onChange={(e) => { setCustomPassword(e.target.value); setError(''); }}
                      autoComplete="new-password"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPw((p) => !p)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    >
                      {showPw ? <EyeOff size={14} /> : <Eye size={14} />}
                    </button>
                  </div>
                </div>
              )}

              {error && (
                <div className="flex items-center gap-2 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl text-xs text-red-700 dark:text-red-300">
                  <AlertCircle size={13} className="flex-shrink-0" /> {error}
                </div>
              )}

              <div className="flex gap-3 pt-1">
                <button type="button" onClick={onClose} className="flex-1 btn-secondary justify-center">
                  Cancel
                </button>
                <button
                  onClick={handleReset}
                  disabled={submitting}
                  className="flex-1 btn-primary justify-center disabled:opacity-60"
                >
                  {submitting ? <><Loader2 size={14} className="animate-spin" /> Resetting…</> : <><KeyRound size={14} /> Reset Password</>}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

interface UnprovisionedCandidate {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  currentTitle: string | null;
  createdAt: string;
}

interface ProvisionResult {
  user: { id: string; firstName: string; lastName: string; email: string };
  password: string;
}

// ── Provision Modal ───────────────────────────────────────────────────────────
function ProvisionModal({
  candidate,
  onClose,
  onProvisioned,
}: {
  candidate: UnprovisionedCandidate;
  onClose: () => void;
  onProvisioned: (result: ProvisionResult, candidateId: string) => void;
}) {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<ProvisionResult | null>(null);
  const [copied, setCopied] = useState(false);
  const [showPw, setShowPw] = useState(true);

  async function handleProvision() {
    setSubmitting(true);
    setError('');
    try {
      const { data } = await usersApi.provisionCandidate(candidate.id);
      setResult(data);
      onProvisioned(data, candidate.id);
    } catch (err: any) {
      setError(err?.response?.data?.error ?? 'Failed to provision login.');
    } finally {
      setSubmitting(false);
    }
  }

  function copyCredentials() {
    if (!result) return;
    navigator.clipboard.writeText(`Email: ${result.user.email}\nPassword: ${result.password}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="card p-0 max-w-md w-full animate-slide-up overflow-hidden">
        <div className="px-6 py-5 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 bg-emerald-100 dark:bg-emerald-900/40 rounded-lg flex items-center justify-center">
              <ShieldCheck size={15} className="text-emerald-600" />
            </div>
            <div>
              <h2 className="font-semibold text-slate-900 dark:text-white text-sm">Provision Candidate Login</h2>
              <p className="text-xs text-slate-400">{candidate.firstName} {candidate.lastName} · {candidate.email}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors">
            <X size={16} />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {result ? (
            <>
              <div className="flex items-center gap-3 p-4 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800 rounded-xl">
                <CheckCircle2 size={20} className="text-emerald-500 flex-shrink-0" />
                <div>
                  <p className="text-sm font-semibold text-emerald-700 dark:text-emerald-300">Login created successfully</p>
                  <p className="text-xs text-emerald-600 dark:text-emerald-400 mt-0.5">Share these credentials with the candidate securely.</p>
                </div>
              </div>

              <div className="bg-slate-50 dark:bg-slate-800 rounded-xl p-4 space-y-3">
                <div>
                  <p className="text-xs text-slate-500 mb-1">Email</p>
                  <p className="text-sm font-mono font-semibold text-slate-900 dark:text-white">{result.user.email}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500 mb-1">Temporary Password</p>
                  <div className="flex items-center gap-2">
                    <p className={cn('text-sm font-mono font-semibold text-slate-900 dark:text-white tracking-wider flex-1', !showPw && 'blur-sm select-none')}>
                      {result.password}
                    </p>
                    <button onClick={() => setShowPw((p) => !p)} className="p-1 text-slate-400 hover:text-slate-600">
                      {showPw ? <EyeOff size={14} /> : <Eye size={14} />}
                    </button>
                  </div>
                </div>
              </div>

              <button onClick={copyCredentials} className={cn('w-full btn-secondary justify-center gap-2', copied && 'text-emerald-600')}>
                {copied ? <><CheckCircle2 size={14} /> Copied!</> : <><Copy size={14} /> Copy credentials</>}
              </button>
              <button onClick={onClose} className="w-full btn-primary justify-center">Done</button>
            </>
          ) : (
            <>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                This will create a candidate portal login for <strong>{candidate.firstName} {candidate.lastName}</strong>. A secure temporary password will be generated automatically.
              </p>
              {candidate.currentTitle && (
                <p className="text-xs text-slate-400">Current title: {candidate.currentTitle}</p>
              )}

              {error && (
                <div className="flex items-center gap-2 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl text-xs text-red-700 dark:text-red-300">
                  <AlertCircle size={13} className="flex-shrink-0" /> {error}
                </div>
              )}

              <div className="flex gap-3 pt-1">
                <button type="button" onClick={onClose} className="flex-1 btn-secondary justify-center">Cancel</button>
                <button onClick={handleProvision} disabled={submitting} className="flex-1 btn-primary justify-center disabled:opacity-60">
                  {submitting ? <><Loader2 size={14} className="animate-spin" /> Provisioning…</> : <><ShieldCheck size={14} /> Create Login</>}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
function RowMenu({ user, onResetPassword }: { user: SystemUser; onResetPassword: () => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handler(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
      >
        <MoreHorizontal size={15} />
      </button>
      {open && (
        <div className="absolute right-0 top-8 z-20 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl shadow-lg py-1 w-44">
          <button
            onClick={() => { setOpen(false); onResetPassword(); }}
            className="w-full flex items-center gap-2 px-3 py-2 text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
          >
            <KeyRound size={13} className="text-amber-500" /> Reset Password
          </button>
        </div>
      )}
    </div>
  );
}

// ── Page ─────────────────────────────────────────────────────────────────────
export default function HRAdminUsersPage() {
  const [users, setUsers] = useState<SystemUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('All');
  const [showInvite, setShowInvite] = useState(false);
  const [resetTarget, setResetTarget] = useState<SystemUser | null>(null);
  const [notification, setNotification] = useState('');

  const [unprovisioned, setUnprovisioned] = useState<UnprovisionedCandidate[]>([]);
  const [unprovLoading, setUnprovLoading] = useState(true);
  const [provisionTarget, setProvisionTarget] = useState<UnprovisionedCandidate | null>(null);

  useEffect(() => {
    usersApi.list()
      .then(({ data }) => setUsers(data.users ?? []))
      .catch(() => {})
      .finally(() => setLoading(false));

    usersApi.unprovisionedCandidates()
      .then(({ data }) => setUnprovisioned(data.candidates ?? []))
      .catch(() => {})
      .finally(() => setUnprovLoading(false));
  }, []);

  function handleCreated(newUser: SystemUser) {
    setUsers((prev) => [newUser, ...prev]);
  }

  function handleResetSuccess(result: ResetResult) {
    setNotification(`Password reset for ${result.user.firstName} ${result.user.lastName}. Share the new password securely.`);
  }

  function handleProvisioned(result: ProvisionResult, candidateId: string) {
    // Add the new user to the main list and remove from unprovisioned
    setUsers((prev) => [{
      id: result.user.id,
      email: result.user.email,
      firstName: result.user.firstName,
      lastName: result.user.lastName,
      role: 'CANDIDATE',
      department: null,
      createdAt: new Date().toISOString(),
    }, ...prev]);
    setUnprovisioned((prev) => prev.filter((c) => c.id !== candidateId));
    setNotification(`Login created for ${result.user.firstName} ${result.user.lastName}. Share their credentials securely.`);
  }

  function refreshUnprovisioned() {
    setUnprovLoading(true);
    usersApi.unprovisionedCandidates()
      .then(({ data }) => setUnprovisioned(data.candidates ?? []))
      .catch(() => {})
      .finally(() => setUnprovLoading(false));
  }

  const roles = ['All', 'RECRUITER', 'HIRING_MANAGER', 'INTERVIEWER', 'HR_ADMIN', 'EXECUTIVE', 'CANDIDATE'];

  const filtered = users.filter((u) => {
    const matchQ = !query || `${u.firstName} ${u.lastName} ${u.email}`.toLowerCase().includes(query.toLowerCase());
    const matchR = roleFilter === 'All' || u.role === roleFilter;
    return matchQ && matchR;
  });

  const staffCount = users.filter((u) => u.role !== 'CANDIDATE').length;
  const candidateCount = users.filter((u) => u.role === 'CANDIDATE').length;

  return (
    <div className="space-y-6 animate-slide-up">
      {notification && (
        <Notification message={notification} onDismiss={() => setNotification('')} />
      )}

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: 'Total Users', value: users.length, color: 'text-primary-600 bg-primary-50 dark:bg-primary-900/20' },
          { label: 'Staff / Hiring Team', value: staffCount, color: 'text-primary-600 bg-primary-50 dark:bg-primary-900/20' },
          { label: 'Candidates', value: candidateCount, color: 'text-blue-600 bg-blue-50 dark:bg-blue-900/20' },
        ].map((s) => (
          <div key={s.label} className="card p-5 flex items-center gap-4">
            <div className={cn('p-2.5 rounded-xl', s.color)}>
              <Users size={18} />
            </div>
            <div>
              <p className="text-sm text-slate-500">{s.label}</p>
              <p className="text-2xl font-bold text-slate-900 dark:text-white">{loading ? '–' : s.value}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-700 flex flex-wrap items-center gap-3">
          <h2 className="font-semibold text-slate-900 dark:text-white flex-1">System Users</h2>
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              className="input pl-8 py-2 text-sm w-52"
              placeholder="Search users…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <select
            className="input py-2 text-sm w-44"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
          >
            {roles.map((r) => <option key={r} value={r}>{r === 'All' ? 'All roles' : ROLE_LABEL[r]}</option>)}
          </select>
          <button onClick={() => setShowInvite(true)} className="btn-primary text-sm">
            <UserPlus size={14} /> Invite User
          </button>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 size={22} className="animate-spin text-slate-400" />
          </div>
        ) : (
          <table className="w-full">
            <thead>
              <tr className="border-b border-slate-100 dark:border-slate-700">
                {['User', 'Role', 'Department', 'Joined', ''].map((h) => (
                  <th key={h} className="px-5 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50 dark:divide-slate-800">
              {filtered.map((u) => (
                <tr key={u.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 bg-gradient-to-br from-primary-400 to-primary-500 rounded-lg flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
                        {u.firstName[0]}{u.lastName[0]}
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-slate-900 dark:text-white">{u.firstName} {u.lastName}</p>
                        <p className="text-xs text-slate-400">{u.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-5 py-3.5">
                    <span className={cn('badge text-xs', ROLE_COLORS[u.role])}>{ROLE_LABEL[u.role] ?? u.role}</span>
                  </td>
                  <td className="px-5 py-3.5 text-sm text-slate-500">{u.department?.name ?? '–'}</td>
                  <td className="px-5 py-3.5 text-xs text-slate-400">{formatDate(u.createdAt)}</td>
                  <td className="px-5 py-3.5">
                    <RowMenu user={u} onResetPassword={() => setResetTarget(u)} />
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-5 py-12 text-center text-sm text-slate-400">No users match your search.</td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>

      {/* Unprovisioned Candidates */}
      <div className="card overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-700 flex items-center gap-3">
          <div className="flex-1">
            <h2 className="font-semibold text-slate-900 dark:text-white">Candidates Without Portal Access</h2>
            <p className="text-xs text-slate-400 mt-0.5">Candidates in the ATS who do not yet have a login account.</p>
          </div>
          {!unprovLoading && unprovisioned.length > 0 && (
            <span className="px-2 py-0.5 text-xs font-semibold bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300 rounded-full">
              {unprovisioned.length} pending
            </span>
          )}
          <button onClick={refreshUnprovisioned} className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors" title="Refresh">
            <RefreshCw size={14} className={unprovLoading ? 'animate-spin' : ''} />
          </button>
        </div>

        {unprovLoading ? (
          <div className="flex items-center justify-center py-10">
            <Loader2 size={20} className="animate-spin text-slate-400" />
          </div>
        ) : unprovisioned.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-10 gap-2">
            <div className="w-10 h-10 bg-emerald-50 dark:bg-emerald-900/20 rounded-xl flex items-center justify-center">
              <ShieldCheck size={18} className="text-emerald-500" />
            </div>
            <p className="text-sm text-slate-400">All candidates have portal access.</p>
          </div>
        ) : (
          <table className="w-full">
            <thead>
              <tr className="border-b border-slate-100 dark:border-slate-700">
                {['Candidate', 'Current Title', 'Added', ''].map((h) => (
                  <th key={h} className="px-5 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50 dark:divide-slate-800">
              {unprovisioned.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 bg-gradient-to-br from-slate-300 to-slate-400 rounded-lg flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
                        {c.firstName[0]}{c.lastName[0]}
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-slate-900 dark:text-white">{c.firstName} {c.lastName}</p>
                        <p className="text-xs text-slate-400">{c.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-5 py-3.5 text-sm text-slate-500">{c.currentTitle ?? '–'}</td>
                  <td className="px-5 py-3.5 text-xs text-slate-400">{formatDate(c.createdAt)}</td>
                  <td className="px-5 py-3.5">
                    <button
                      onClick={() => setProvisionTarget(c)}
                      className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-900/30 dark:text-emerald-300 dark:hover:bg-emerald-900/50 rounded-lg transition-colors"
                    >
                      <ShieldCheck size={12} /> Provision Login
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {showInvite && (
        <InviteUserModal
          onClose={() => setShowInvite(false)}
          onCreated={handleCreated}
        />
      )}

      {resetTarget && (
        <ResetPasswordModal
          user={resetTarget}
          onClose={() => setResetTarget(null)}
          onSuccess={(result) => { handleResetSuccess(result); setResetTarget(null); }}
        />
      )}

      {provisionTarget && (
        <ProvisionModal
          candidate={provisionTarget}
          onClose={() => setProvisionTarget(null)}
          onProvisioned={(result, candidateId) => { handleProvisioned(result, candidateId); setProvisionTarget(null); }}
        />
      )}
    </div>
  );
}
