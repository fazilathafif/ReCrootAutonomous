'use client';

import { Bell, Search, Moon, Sun, X, Users, Briefcase, RefreshCw, UserPlus, ChevronRight } from 'lucide-react';
import { useAuthStore } from '@/lib/store';
import { useState, useEffect, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { usersApi, jobsApi, interviewsApi, candidatesApi } from '@/lib/api';
import { cn } from '@/lib/utils';

const PAGE_TITLES: Record<string, string> = {
  '/recruiter': 'Recruiter Dashboard',
  '/recruiter/pipeline': 'Hiring Pipeline',
  '/recruiter/candidates': 'Candidate Database',
  '/recruiter/jobs': 'Job Requisitions',
  '/candidate': 'My Dashboard',
  '/candidate/jobs': 'Browse Jobs',
  '/candidate/applications': 'My Applications',
  '/hiring-manager': 'Hiring Manager Dashboard',
  '/interviewer': 'Interviewer Dashboard',
  '/hr-admin': 'HR Admin Dashboard',
  '/executive': 'Executive Dashboard',
};

// ── Search Modal ─────────────────────────────────────────────────────────────

interface SearchResult {
  id: string;
  label: string;
  sublabel?: string;
  href: string;
  icon: React.ReactNode;
  group: string;
}

function SearchModal({ role, onClose }: { role: string; onClose: () => void }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState(0);
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => { inputRef.current?.focus(); }, []);

  const search = useCallback(async (q: string) => {
    if (q.trim().length < 2) { setResults([]); return; }
    setLoading(true);
    try {
      const items: SearchResult[] = [];

      if (role === 'HR_ADMIN' || role === 'EXECUTIVE') {
        const [usersRes, jobsRes] = await Promise.all([
          usersApi.list().catch(() => null),
          jobsApi.list().catch(() => null),
        ]);
        const users: any[] = usersRes?.data?.users ?? [];
        const jobs: any[] = jobsRes?.data?.jobs ?? [];

        users
          .filter((u: any) => `${u.firstName} ${u.lastName} ${u.email}`.toLowerCase().includes(q.toLowerCase()))
          .slice(0, 5)
          .forEach((u: any) => items.push({
            id: u.id, group: 'Users',
            label: `${u.firstName} ${u.lastName}`,
            sublabel: u.email,
            href: '/hr-admin/users',
            icon: <Users size={14} className="text-primary-600" />,
          }));

        jobs
          .filter((j: any) => j.title?.toLowerCase().includes(q.toLowerCase()))
          .slice(0, 4)
          .forEach((j: any) => items.push({
            id: j.id, group: 'Jobs',
            label: j.title,
            sublabel: j.department?.name ?? j.location ?? '',
            href: `/hr-admin/requisitions`,
            icon: <Briefcase size={14} className="text-primary-600" />,
          }));
      } else if (role === 'RECRUITER' || role === 'HIRING_MANAGER') {
        const [candidatesRes, jobsRes] = await Promise.all([
          candidatesApi.list().catch(() => null),
          jobsApi.list().catch(() => null),
        ]);
        const candidates: any[] = candidatesRes?.data?.candidates ?? [];
        const jobs: any[] = jobsRes?.data?.jobs ?? [];

        candidates
          .filter((c: any) => `${c.firstName} ${c.lastName} ${c.email}`.toLowerCase().includes(q.toLowerCase()))
          .slice(0, 5)
          .forEach((c: any) => items.push({
            id: c.id, group: 'Candidates',
            label: `${c.firstName} ${c.lastName}`,
            sublabel: c.email,
            href: `/recruiter/candidates`,
            icon: <Users size={14} className="text-primary-600" />,
          }));

        jobs
          .filter((j: any) => j.title?.toLowerCase().includes(q.toLowerCase()))
          .slice(0, 4)
          .forEach((j: any) => items.push({
            id: j.id, group: 'Jobs',
            label: j.title,
            sublabel: j.status,
            href: `/recruiter/jobs`,
            icon: <Briefcase size={14} className="text-primary-600" />,
          }));
      }

      setResults(items);
      setSelected(0);
    } finally {
      setLoading(false);
    }
  }, [role]);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => search(query), 300);
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
  }, [query, search]);

  useEffect(() => {
    function handler(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowDown') setSelected((p) => Math.min(p + 1, results.length - 1));
      if (e.key === 'ArrowUp') setSelected((p) => Math.max(p - 1, 0));
      if (e.key === 'Enter' && results[selected]) {
        router.push(results[selected].href);
        onClose();
      }
    }
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [results, selected, router, onClose]);

  const groups = results.reduce<Record<string, SearchResult[]>>((acc, r) => {
    (acc[r.group] = acc[r.group] ?? []).push(r);
    return acc;
  }, {});

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-start justify-center pt-20 px-4" onClick={onClose}>
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-xl overflow-hidden" onClick={(e) => e.stopPropagation()}>
        {/* Input */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-100 dark:border-slate-800">
          <Search size={16} className="text-slate-400 flex-shrink-0" />
          <input
            ref={inputRef}
            className="flex-1 bg-transparent text-slate-900 dark:text-white placeholder-slate-400 text-sm outline-none"
            placeholder="Search users, jobs, candidates…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {loading && <div className="w-4 h-4 border-2 border-slate-300 border-t-primary-500 rounded-full animate-spin" />}
          <button onClick={onClose} className="p-1 text-slate-400 hover:text-slate-600 rounded">
            <X size={14} />
          </button>
        </div>

        {/* Results */}
        <div className="max-h-96 overflow-y-auto">
          {query.trim().length >= 2 && results.length === 0 && !loading && (
            <p className="px-4 py-8 text-center text-sm text-slate-400">No results for "{query}"</p>
          )}
          {query.trim().length < 2 && (
            <p className="px-4 py-8 text-center text-sm text-slate-400">Type at least 2 characters to search</p>
          )}
          {Object.entries(groups).map(([group, items]) => (
            <div key={group}>
              <p className="px-4 pt-3 pb-1 text-xs font-semibold text-slate-400 uppercase tracking-wide">{group}</p>
              {items.map((r, i) => {
                const globalIdx = results.indexOf(r);
                return (
                  <button
                    key={r.id}
                    className={cn(
                      'w-full flex items-center gap-3 px-4 py-2.5 text-left transition-colors',
                      globalIdx === selected ? 'bg-primary-50 dark:bg-primary-900/20' : 'hover:bg-slate-50 dark:hover:bg-slate-800'
                    )}
                    onClick={() => { router.push(r.href); onClose(); }}
                  >
                    <div className="w-7 h-7 bg-slate-100 dark:bg-slate-700 rounded-lg flex items-center justify-center flex-shrink-0">
                      {r.icon}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-slate-900 dark:text-white truncate">{r.label}</p>
                      {r.sublabel && <p className="text-xs text-slate-400 truncate">{r.sublabel}</p>}
                    </div>
                    <ChevronRight size={13} className="text-slate-300 flex-shrink-0" />
                  </button>
                );
              })}
            </div>
          ))}
        </div>

        <div className="px-4 py-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center gap-4 text-xs text-slate-400">
          <span><kbd className="bg-slate-100 dark:bg-slate-700 px-1.5 py-0.5 rounded">↑↓</kbd> navigate</span>
          <span><kbd className="bg-slate-100 dark:bg-slate-700 px-1.5 py-0.5 rounded">↵</kbd> select</span>
          <span><kbd className="bg-slate-100 dark:bg-slate-700 px-1.5 py-0.5 rounded">Esc</kbd> close</span>
        </div>
      </div>
    </div>
  );
}

// ── Notifications Dropdown ────────────────────────────────────────────────────

interface NotifItem {
  id: string;
  icon: React.ReactNode;
  title: string;
  body: string;
  time: string;
  dot: string;
}

function NotificationsDropdown({ role, onClose }: { role: string; onClose: () => void }) {
  const [items, setItems] = useState<NotifItem[]>([]);
  const [loading, setLoading] = useState(true);
  const ref = useRef<HTMLDivElement>(null);
  const router = useRouter();

  useEffect(() => {
    function handler(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    }
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [onClose]);

  useEffect(() => {
    async function load() {
      try {
        const notifs: NotifItem[] = [];

        if (role === 'HR_ADMIN' || role === 'EXECUTIVE') {
          const [usersRes, interviewsRes] = await Promise.all([
            usersApi.list().catch(() => null),
            interviewsApi.list().catch(() => null),
          ]);

          // Reschedule requests
          const reschedules: any[] = (interviewsRes?.data?.interviews ?? []).filter((i: any) => i.status === 'RESCHEDULE_REQUESTED');
          reschedules.slice(0, 3).forEach((iv: any) => {
            notifs.push({
              id: `rr-${iv.id}`,
              icon: <RefreshCw size={14} className="text-amber-500" />,
              title: 'Reschedule Request',
              body: `${iv.application?.candidate?.firstName ?? 'A candidate'} requested to reschedule their ${iv.type?.replace('_', ' ').toLowerCase()} interview.`,
              time: iv.rescheduleRequestedAt ? new Date(iv.rescheduleRequestedAt).toLocaleDateString() : 'Recently',
              dot: 'bg-amber-400',
            });
          });

          // New users in last 7 days
          const cutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
          const newUsers: any[] = (usersRes?.data?.users ?? []).filter((u: any) => new Date(u.createdAt).getTime() > cutoff);
          newUsers.slice(0, 3).forEach((u: any) => {
            notifs.push({
              id: `nu-${u.id}`,
              icon: <UserPlus size={14} className="text-emerald-500" />,
              title: 'New User Added',
              body: `${u.firstName} ${u.lastName} joined as ${u.role.replace('_', ' ').toLowerCase()}.`,
              time: new Date(u.createdAt).toLocaleDateString(),
              dot: 'bg-emerald-400',
            });
          });
        } else {
          // For other roles: show reschedule requests on their interviews
          const interviewsRes = await interviewsApi.list().catch(() => null);
          const reschedules: any[] = (interviewsRes?.data?.interviews ?? []).filter((i: any) => i.status === 'RESCHEDULE_REQUESTED');
          reschedules.slice(0, 5).forEach((iv: any) => {
            notifs.push({
              id: `rr-${iv.id}`,
              icon: <RefreshCw size={14} className="text-amber-500" />,
              title: 'Reschedule Request',
              body: `${iv.application?.candidate?.firstName ?? 'A candidate'} requested to reschedule their ${iv.type?.replace('_', ' ').toLowerCase()} interview.`,
              time: iv.rescheduleRequestedAt ? new Date(iv.rescheduleRequestedAt).toLocaleDateString() : 'Recently',
              dot: 'bg-amber-400',
            });
          });
        }

        setItems(notifs);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [role]);

  return (
    <div
      ref={ref}
      className="absolute right-0 top-12 w-80 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-xl z-30 overflow-hidden"
    >
      <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
        <p className="text-sm font-semibold text-slate-900 dark:text-white">Notifications</p>
        {items.length > 0 && (
          <span className="text-xs text-primary-600 font-medium">{items.length} new</span>
        )}
      </div>

      <div className="max-h-80 overflow-y-auto">
        {loading && (
          <div className="flex items-center justify-center py-8">
            <div className="w-5 h-5 border-2 border-slate-200 border-t-primary-500 rounded-full animate-spin" />
          </div>
        )}
        {!loading && items.length === 0 && (
          <p className="px-4 py-8 text-center text-sm text-slate-400">All caught up!</p>
        )}
        {!loading && items.map((n) => (
          <div key={n.id} className="px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors border-b border-slate-50 dark:border-slate-800 last:border-0">
            <div className="flex items-start gap-3">
              <div className="w-7 h-7 bg-slate-100 dark:bg-slate-700 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5">
                {n.icon}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className={cn('w-1.5 h-1.5 rounded-full flex-shrink-0', n.dot)} />
                  <p className="text-xs font-semibold text-slate-900 dark:text-white">{n.title}</p>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">{n.body}</p>
                <p className="text-xs text-slate-400 mt-1">{n.time}</p>
              </div>
            </div>
          </div>
        ))}
      </div>

      {items.length > 0 && (
        <div className="px-4 py-2.5 border-t border-slate-100 dark:border-slate-800">
          <button className="w-full text-xs text-center text-primary-600 hover:text-primary-700 font-medium py-1">
            View all notifications
          </button>
        </div>
      )}
    </div>
  );
}

// ── Header ────────────────────────────────────────────────────────────────────

export default function Header({ pathname }: { pathname: string }) {
  const user = useAuthStore((s) => s.user);
  const [dark, setDark] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [showNotifs, setShowNotifs] = useState(false);

  function toggleDark() {
    setDark(!dark);
    document.documentElement.classList.toggle('dark');
  }

  // ⌘K / Ctrl+K global shortcut
  useEffect(() => {
    function handler(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setShowSearch(true);
      }
    }
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  const title = Object.entries(PAGE_TITLES).find(([key]) => pathname.startsWith(key))?.[1] ?? 'Recroot AI';

  return (
    <>
      <header className="h-16 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between px-6 sticky top-0 z-20">
        <div>
          <h1 className="text-lg font-semibold text-slate-900 dark:text-white">{title}</h1>
        </div>

        <div className="flex items-center gap-2">
          {/* Search */}
          <button
            onClick={() => setShowSearch(true)}
            className="hidden md:flex items-center gap-2 px-3 py-2 bg-slate-100 dark:bg-slate-800 rounded-xl text-sm text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
          >
            <Search size={14} />
            <span>Search…</span>
            <kbd className="text-xs px-1.5 py-0.5 bg-slate-200 dark:bg-slate-700 rounded text-slate-400">⌘K</kbd>
          </button>

          {/* Dark mode */}
          <button
            onClick={toggleDark}
            className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            {dark ? <Sun size={18} /> : <Moon size={18} />}
          </button>

          {/* Notifications */}
          <div className="relative">
            <button
              onClick={() => setShowNotifs((o) => !o)}
              className="relative p-2 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <Bell size={18} />
              <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-red-500 rounded-full" />
            </button>
            {showNotifs && user && (
              <NotificationsDropdown role={user.role} onClose={() => setShowNotifs(false)} />
            )}
          </div>

          {/* Avatar */}
          {user && (
            <div className="w-8 h-8 bg-gradient-to-br from-primary-500 to-primary-600 rounded-xl flex items-center justify-center text-white font-semibold text-xs">
              {user.firstName[0]}{user.lastName[0]}
            </div>
          )}
        </div>
      </header>

      {showSearch && user && (
        <SearchModal role={user.role} onClose={() => setShowSearch(false)} />
      )}
    </>
  );
}
