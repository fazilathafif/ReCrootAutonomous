'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Eye, EyeOff, Loader2, LayoutDashboard, Briefcase, Users, Calendar, Settings, TrendingUp, Building2 } from 'lucide-react';
import { authApi } from '@/lib/api';
import { useAuthStore } from '@/lib/store';
import type { UserRole } from '@/types';

const ROLE_REDIRECTS: Record<UserRole, string> = {
  CANDIDATE: '/candidate',
  RECRUITER: '/recruiter',
  HIRING_MANAGER: '/hiring-manager',
  INTERVIEWER: '/interviewer',
  HR_ADMIN: '/hr-admin',
  EXECUTIVE: '/executive',
};

type DemoAccount = { label: string; email: string; role: string; icon: React.ReactNode; color: string };

const TENANTS: {
  slug: string;
  name: string;
  badge: string;
  badgeColor: string;
  description: string;
  accounts: DemoAccount[];
}[] = [
  {
    slug: 'tenant-default',
    name: 'ReCroot Demo',
    badge: 'Full workspace',
    badgeColor: 'bg-primary-100 text-primary-700 dark:bg-primary-900/40 dark:text-primary-300',
    description: 'Pre-loaded with jobs, candidates, and pipeline data.',
    accounts: [
      { label: 'Recruiter', email: 'recruiter@rms.dev', role: 'Post jobs & manage pipeline', icon: <Briefcase size={14} />, color: 'text-primary-600 bg-primary-50 dark:bg-primary-900/30 border-primary-200 dark:border-primary-700' },
      { label: 'Candidate', email: 'candidate@rms.dev', role: 'Browse jobs & apply', icon: <Users size={14} />, color: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-900/30 border-emerald-200 dark:border-emerald-700' },
      { label: 'Hiring Manager', email: 'manager@rms.dev', role: 'Approve reqs & review candidates', icon: <LayoutDashboard size={14} />, color: 'text-primary-600 bg-primary-50 dark:bg-primary-900/30 border-primary-200 dark:border-primary-700' },
      { label: 'Interviewer', email: 'interviewer@rms.dev', role: 'Conduct interviews & give feedback', icon: <Calendar size={14} />, color: 'text-blue-600 bg-blue-50 dark:bg-blue-900/30 border-blue-200 dark:border-blue-700' },
      { label: 'HR Admin', email: 'hr@rms.dev', role: 'Manage users & compliance', icon: <Settings size={14} />, color: 'text-amber-600 bg-amber-50 dark:bg-amber-900/30 border-amber-200 dark:border-amber-700' },
      { label: 'Executive', email: 'executive@rms.dev', role: 'Analytics & workforce planning', icon: <TrendingUp size={14} />, color: 'text-rose-600 bg-rose-50 dark:bg-rose-900/30 border-rose-200 dark:border-rose-700' },
    ],
  },
  {
    slug: 'acme-corp',
    name: 'Acme Corp',
    badge: 'Isolated tenant',
    badgeColor: 'bg-violet-100 text-violet-700 dark:bg-violet-900/40 dark:text-violet-300',
    description: 'Separate organisation — data is fully isolated from ReCroot Demo.',
    accounts: [
      { label: 'Recruiter', email: 'recruiter@acme.dev', role: 'Post jobs & manage pipeline', icon: <Briefcase size={14} />, color: 'text-violet-600 bg-violet-50 dark:bg-violet-900/30 border-violet-200 dark:border-violet-700' },
      { label: 'Candidate', email: 'candidate@acme.dev', role: 'Browse jobs & apply', icon: <Users size={14} />, color: 'text-teal-600 bg-teal-50 dark:bg-teal-900/30 border-teal-200 dark:border-teal-700' },
    ],
  },
];

const DEMO_PASSWORD = 'Password123!';

export default function LoginPage() {
  const router = useRouter();
  const setAuth = useAuthStore((s) => s.setAuth);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState<string | null>(null);
  const [activeTenant, setActiveTenant] = useState(0);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const { data } = await authApi.login(email, password);
      setAuth(data.user, data.accessToken, data.refreshToken);
      router.push(ROLE_REDIRECTS[data.user.role as UserRole] ?? '/');
    } catch (err: any) {
      setError(err.response?.data?.error || 'Login failed. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  async function loginAsDemo(demoEmail: string, tenantSlug: string) {
    setError('');
    setDemoLoading(demoEmail);
    try {
      const { data } = await authApi.login(demoEmail, DEMO_PASSWORD, tenantSlug);
      setAuth(data.user, data.accessToken, data.refreshToken);
      router.push(ROLE_REDIRECTS[data.user.role as UserRole] ?? '/');
    } catch (err: any) {
      setEmail(demoEmail);
      setPassword(DEMO_PASSWORD);
      setError('Demo login failed — credentials filled in for manual sign-in.');
    } finally {
      setDemoLoading(null);
    }
  }

  const tenant = TENANTS[activeTenant];

  return (
    <div className="animate-fade-in">
      <div className="mb-6">
        <h2 className="text-3xl font-bold text-slate-900 dark:text-white">Welcome back</h2>
        <p className="mt-2 text-slate-500 dark:text-slate-400">Sign in to your Recroot AI account</p>
      </div>

      {/* Demo accounts */}
      <div className="mb-6 rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden">
        {/* Header */}
        <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between">
          <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">Try a demo account</p>
          <span className="text-xs text-slate-400">one-click login</span>
        </div>

        {/* Tenant tabs */}
        <div className="flex border-b border-slate-200 dark:border-slate-700">
          {TENANTS.map((t, i) => (
            <button
              key={t.slug}
              type="button"
              onClick={() => setActiveTenant(i)}
              className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-medium transition-colors ${
                activeTenant === i
                  ? 'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 border-b-2 border-primary-500'
                  : 'bg-slate-50 dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300'
              }`}
            >
              <Building2 size={12} />
              {t.name}
            </button>
          ))}
        </div>

        {/* Tenant description */}
        <div className="px-4 py-2 bg-white dark:bg-slate-900 border-b border-slate-100 dark:border-slate-800 flex items-center gap-2">
          <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${tenant.badgeColor}`}>
            {tenant.badge}
          </span>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">{tenant.description}</p>
        </div>

        {/* Accounts grid */}
        <div className={`grid gap-px bg-slate-100 dark:bg-slate-700 ${tenant.accounts.length === 2 ? 'grid-cols-2' : 'grid-cols-2'}`}>
          {tenant.accounts.map((a) => (
            <button
              key={a.email}
              type="button"
              onClick={() => loginAsDemo(a.email, tenant.slug)}
              disabled={!!demoLoading}
              className="flex items-center gap-3 px-4 py-3 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors text-left disabled:opacity-60"
            >
              <div className={`w-7 h-7 rounded-lg border flex items-center justify-center flex-shrink-0 ${a.color}`}>
                {demoLoading === a.email ? <Loader2 size={12} className="animate-spin" /> : a.icon}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 leading-tight">{a.label}</p>
                <p className="text-[10px] font-mono text-slate-500 dark:text-slate-400 truncate leading-tight">{a.email}</p>
                <p className="text-[10px] text-slate-400 truncate leading-tight mt-0.5">{a.role}</p>
              </div>
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-3 mb-5">
        <div className="flex-1 h-px bg-slate-200 dark:bg-slate-700" />
        <span className="text-xs text-slate-400">or sign in manually</span>
        <div className="flex-1 h-px bg-slate-200 dark:bg-slate-700" />
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Email address</label>
          <input
            type="email"
            className="input"
            placeholder="you@company.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">Password</label>
            <Link href="/forgot-password" className="text-xs text-primary-600 hover:text-primary-700">Forgot password?</Link>
          </div>
          <div className="relative">
            <input
              type={showPassword ? 'text' : 'password'}
              className="input pr-10"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
            >
              {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </div>

        {error && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700">{error}</div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full py-2.5 bg-primary-600 hover:bg-primary-700 disabled:opacity-60 text-white rounded-xl font-semibold transition-colors flex items-center justify-center gap-2"
        >
          {loading && <Loader2 size={16} className="animate-spin" />}
          {loading ? 'Signing in…' : 'Sign in'}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-slate-500">
        Don&apos;t have an account?{' '}
        <Link href="/register" className="text-primary-600 hover:text-primary-700 font-medium">Create account</Link>
      </p>
    </div>
  );
}
