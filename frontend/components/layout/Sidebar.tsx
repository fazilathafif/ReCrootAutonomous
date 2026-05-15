'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard, Briefcase, Users, GitBranch, Calendar,
  FileText, BarChart3, Settings, LogOut, Building2,
  ClipboardList, Award, ChevronRight, ClipboardCheck, BookOpen, MessageCircle,
  Bot, Network, ShieldCheck, TrendingUp, PackageCheck,
} from 'lucide-react';
import { useAuthStore } from '@/lib/store';
import { cn, getInitials } from '@/lib/utils';
import { Logo } from '@/components/ui/Logo';
import type { UserRole } from '@/types';

type NavItem = { label: string; href: string; icon: React.ReactNode; badge?: string };

const NAV_BY_ROLE: Record<UserRole, NavItem[]> = {
  RECRUITER: [
    { label: 'Dashboard', href: '/recruiter', icon: <LayoutDashboard size={18} /> },
    { label: 'Autonomous Hiring', href: '/recruiter/autonomous', icon: <Bot size={18} />, badge: 'AI' },
    { label: 'Requisitions', href: '/recruiter/jobs', icon: <Briefcase size={18} /> },
    { label: 'Pipeline', href: '/recruiter/pipeline', icon: <GitBranch size={18} /> },
    { label: 'Candidates', href: '/recruiter/candidates', icon: <Users size={18} /> },
    { label: 'Interviews', href: '/recruiter/interviews', icon: <Calendar size={18} /> },
    { label: 'Offers', href: '/recruiter/offers', icon: <Award size={18} /> },
    { label: 'Analytics', href: '/recruiter/analytics', icon: <BarChart3 size={18} /> },
    { label: 'Assessments', href: '/recruiter/assessments', icon: <ClipboardCheck size={18} /> },
  ],
  CANDIDATE: [
    { label: 'Dashboard', href: '/candidate', icon: <LayoutDashboard size={18} /> },
    { label: 'Browse Jobs', href: '/candidate/jobs', icon: <Briefcase size={18} /> },
    { label: 'My Applications', href: '/candidate/applications', icon: <FileText size={18} /> },
    { label: 'Interviews', href: '/candidate/interviews', icon: <Calendar size={18} /> },
    { label: 'Assessments', href: '/candidate/assessments', icon: <ClipboardCheck size={18} /> },
    { label: 'Skills Map', href: '/candidate/skills', icon: <Network size={18} />, badge: 'AI' },
    { label: 'Learning Path', href: '/candidate/learning', icon: <BookOpen size={18} />, badge: 'AI' },
    { label: 'AI Coach', href: '/candidate/coach', icon: <MessageCircle size={18} />, badge: 'AI' },
    { label: 'Profile', href: '/candidate/profile', icon: <Users size={18} /> },
  ],
  HIRING_MANAGER: [
    { label: 'Dashboard', href: '/hiring-manager', icon: <LayoutDashboard size={18} /> },
    { label: 'Approvals', href: '/hiring-manager/approvals', icon: <ClipboardList size={18} /> },
    { label: 'Candidates', href: '/hiring-manager/candidates', icon: <Users size={18} /> },
    { label: 'Interviews', href: '/hiring-manager/interviews', icon: <Calendar size={18} /> },
    { label: 'Analytics', href: '/hiring-manager/analytics', icon: <BarChart3 size={18} /> },
  ],
  INTERVIEWER: [
    { label: 'Dashboard', href: '/interviewer', icon: <LayoutDashboard size={18} /> },
    { label: 'My Interviews', href: '/interviewer/interviews', icon: <Calendar size={18} /> },
    { label: 'Feedback', href: '/interviewer/feedback', icon: <FileText size={18} /> },
  ],
  HR_ADMIN: [
    { label: 'Dashboard', href: '/hr-admin', icon: <LayoutDashboard size={18} /> },
    { label: 'Autonomous Recruiting', href: '/hr-admin/orchestration', icon: <Bot size={18} />, badge: 'AI' },
    { label: 'Users', href: '/hr-admin/users', icon: <Users size={18} /> },
    { label: 'Applications', href: '/hr-admin/applications', icon: <FileText size={18} /> },
    { label: 'Requisitions', href: '/hr-admin/requisitions', icon: <Briefcase size={18} /> },
    { label: 'Talent Marketplace', href: '/hr-admin/talent-marketplace', icon: <Network size={18} />, badge: 'NEW' },
    { label: 'Onboarding', href: '/hr-admin/onboarding', icon: <PackageCheck size={18} /> },
    { label: 'Compliance', href: '/hr-admin/compliance', icon: <ShieldCheck size={18} /> },
    { label: 'Documentation', href: '/hr-admin/docs', icon: <BookOpen size={18} /> },
    { label: 'Settings', href: '/hr-admin/settings', icon: <Settings size={18} /> },
  ],
  EXECUTIVE: [
    { label: 'Dashboard', href: '/executive', icon: <LayoutDashboard size={18} /> },
    { label: 'Analytics', href: '/executive/analytics', icon: <BarChart3 size={18} /> },
    { label: 'Workforce Plan', href: '/executive/workforce', icon: <Building2 size={18} /> },
    { label: 'Market Intel', href: '/executive/market', icon: <TrendingUp size={18} />, badge: 'AI' },
  ],
};

export default function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, clearAuth } = useAuthStore();
  const navItems = user ? (NAV_BY_ROLE[user.role] ?? []) : [];

  function handleSignOut() {
    clearAuth();
    router.push('/login');
  }

  if (!user) return null;

  return (
    <aside className="w-64 h-screen fixed left-0 top-0 flex flex-col bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 z-30">
      {/* Logo */}
      <div className="h-16 flex items-center px-5 border-b border-slate-100 dark:border-slate-800">
        <Logo iconSize={32} />
      </div>

      {/* User info */}
      <div className="px-4 py-4 border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800">
          <div className="w-9 h-9 bg-gradient-to-br from-primary-500 to-primary-600 rounded-xl flex items-center justify-center text-white font-semibold text-sm flex-shrink-0">
            {getInitials(user.firstName, user.lastName)}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">{user.firstName} {user.lastName}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{user.role.replace('_', ' ')}</p>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const isActive = pathname === item.href || (item.href !== '/' && pathname.startsWith(item.href + '/'));
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all group',
                isActive
                  ? 'bg-primary-50 dark:bg-primary-900/30 text-primary-700 dark:text-primary-300'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-200'
              )}
            >
              <span className={cn(isActive ? 'text-primary-600' : 'text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-300')}>
                {item.icon}
              </span>
              <span className="flex-1">{item.label}</span>
              {item.badge && (
                <span className="px-1.5 py-0.5 text-xs font-medium bg-primary-100 text-primary-700 rounded-md">{item.badge}</span>
              )}
              {isActive && <ChevronRight size={14} className="text-primary-500" />}
            </Link>
          );
        })}
      </nav>

      {/* Sign out */}
      <div className="p-3 border-t border-slate-100 dark:border-slate-800">
        <button
          onClick={handleSignOut}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-slate-500 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-900/20 dark:hover:text-red-400 transition-colors"
        >
          <LogOut size={18} />
          Sign out
        </button>
      </div>
    </aside>
  );
}
