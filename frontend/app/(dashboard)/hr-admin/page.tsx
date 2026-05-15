'use client';

import { useState, useEffect } from 'react';
import { Users, Shield, Settings, AlertCircle, CheckCircle, Clock, UserPlus } from 'lucide-react';
import { cn } from '@/lib/utils';
import { usersApi } from '@/lib/api';
import InviteUserModal from '@/components/hr-admin/InviteUserModal';

const COMPLIANCE_CHECKS = [
  { label: 'GDPR Data Processing Records', status: 'PASS' },
  { label: 'EEO Reporting – Q1 2026', status: 'PASS' },
  { label: 'SOC2 Access Review', status: 'PENDING' },
  { label: 'Bias Audit – Last 90 days', status: 'PASS' },
  { label: 'Data Retention Policy', status: 'PASS' },
  { label: 'CCPA Consent Tracking', status: 'WARNING' },
];

const ROLE_COLORS: Record<string, string> = {
  RECRUITER: 'bg-primary-100 text-primary-700',
  HIRING_MANAGER: 'bg-primary-100 text-primary-700',
  INTERVIEWER: 'bg-blue-100 text-blue-700',
  EXECUTIVE: 'bg-primary-100 text-primary-700',
  HR_ADMIN: 'bg-rose-100 text-rose-700',
  CANDIDATE: 'bg-slate-100 text-slate-600',
};

const ROLE_LABEL: Record<string, string> = {
  RECRUITER: 'Recruiter', HIRING_MANAGER: 'Hiring Manager', INTERVIEWER: 'Interviewer',
  EXECUTIVE: 'Executive', HR_ADMIN: 'HR Admin', CANDIDATE: 'Candidate',
};

interface SystemUser {
  id: string; email: string; firstName: string; lastName: string;
  role: string; department: { name: string } | null; createdAt: string;
}

export default function HRAdminDashboard() {
  const [users, setUsers] = useState<SystemUser[]>([]);
  const [showInvite, setShowInvite] = useState(false);

  useEffect(() => {
    usersApi.list()
      .then(({ data }) => setUsers(data.users ?? []))
      .catch(() => {});
  }, []);

  function handleCreated(newUser: SystemUser) {
    setUsers((prev) => [newUser, ...prev]);
  }

  const staffCount = users.filter((u) => u.role !== 'CANDIDATE').length;
  const candidateCount = users.filter((u) => u.role === 'CANDIDATE').length;

  const stats = [
    { label: 'Total Users', value: users.length || '–', icon: <Users size={18} />, color: 'text-primary-600 bg-primary-50' },
    { label: 'Staff / Hiring Team', value: staffCount || '–', icon: <Settings size={18} />, color: 'text-blue-600 bg-blue-50' },
    { label: 'Compliance Score', value: '97%', icon: <Shield size={18} />, color: 'text-emerald-600 bg-emerald-50' },
    { label: 'Candidates', value: candidateCount || '–', icon: <Clock size={18} />, color: 'text-amber-600 bg-amber-50' },
  ];

  return (
    <div className="space-y-6 animate-slide-up">
      <div className="grid grid-cols-4 gap-4">
        {stats.map((s) => (
          <div key={s.label} className="card p-5 flex items-center justify-between">
            <div>
              <p className="text-sm text-slate-500">{s.label}</p>
              <p className="text-3xl font-bold text-slate-900 dark:text-white mt-1">{s.value}</p>
            </div>
            <div className={cn('p-2.5 rounded-xl', s.color)}>{s.icon}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-3 gap-6">
        {/* Users table */}
        <div className="col-span-2 card overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between">
            <h2 className="font-semibold text-slate-900 dark:text-white">System Users</h2>
            <button onClick={() => setShowInvite(true)} className="btn-primary text-xs py-1.5 flex items-center gap-1.5">
              <UserPlus size={13} /> Invite User
            </button>
          </div>
          <table className="w-full">
            <thead>
              <tr className="border-b border-slate-100 dark:border-slate-700">
                {['User', 'Role', 'Dept', 'Joined'].map((h) => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50 dark:divide-slate-800">
              {users.slice(0, 8).map((u) => (
                <tr key={u.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 bg-gradient-to-br from-primary-400 to-primary-500 rounded-lg flex items-center justify-center text-white text-xs font-bold">
                        {u.firstName[0]}{u.lastName[0]}
                      </div>
                      <div>
                        <p className="text-xs font-semibold text-slate-900 dark:text-white">{u.firstName} {u.lastName}</p>
                        <p className="text-xs text-slate-400">{u.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span className={cn('badge text-xs', ROLE_COLORS[u.role])}>{ROLE_LABEL[u.role] ?? u.role}</span>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-500">{u.department?.name ?? '–'}</td>
                  <td className="px-4 py-3 text-xs text-slate-400">{new Date(u.createdAt).toLocaleDateString()}</td>
                </tr>
              ))}
              {users.length === 0 && (
                <tr><td colSpan={4} className="px-4 py-8 text-center text-xs text-slate-400">No users found.</td></tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Compliance */}
        <div className="card p-6">
          <h2 className="font-semibold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
            <Shield size={15} className="text-emerald-500" /> Compliance Status
          </h2>
          <div className="space-y-3">
            {COMPLIANCE_CHECKS.map((c) => (
              <div key={c.label} className="flex items-center gap-3 p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800">
                {c.status === 'PASS' && <CheckCircle size={14} className="text-emerald-500 flex-shrink-0" />}
                {c.status === 'PENDING' && <Clock size={14} className="text-amber-500 flex-shrink-0" />}
                {c.status === 'WARNING' && <AlertCircle size={14} className="text-red-500 flex-shrink-0" />}
                <span className="text-xs text-slate-600 dark:text-slate-300 flex-1">{c.label}</span>
                <span className={cn('text-xs font-semibold', c.status === 'PASS' ? 'text-emerald-600' : c.status === 'WARNING' ? 'text-red-600' : 'text-amber-600')}>
                  {c.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {showInvite && (
        <InviteUserModal
          onClose={() => setShowInvite(false)}
          onCreated={handleCreated}
        />
      )}
    </div>
  );
}
