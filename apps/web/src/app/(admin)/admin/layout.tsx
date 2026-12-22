'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  Radio,
  History,
  FileQuestion,
  FolderTree,
  Users,
  ScrollText,
  Settings,
  LogOut,
  ShieldCheck,
  AlertTriangle,
  ExternalLink,
  BookOpen,
} from 'lucide-react';
import { apiFetch, clearAuthToken } from '@/lib/api';

const ADMIN_LINKS = [
  { href: '/admin', label: 'Overview', icon: LayoutDashboard },
  { href: '/admin/live-exams', label: 'Live Exams', icon: Radio },
  { href: '/admin/history', label: 'Exam History', icon: History },
  { href: '/admin/papers', label: 'Question Papers', icon: FileQuestion },
  { href: '/admin/questions', label: 'Question Bank', icon: FileQuestion },
  { href: '/admin/categories', label: 'Categories', icon: FolderTree },
  { href: '/admin/materials', label: 'Study Materials', icon: BookOpen },
  { href: '/admin/reports', label: 'Reported Questions', icon: AlertTriangle },
  { href: '/admin/students', label: 'Users & Students', icon: Users },
  { href: '/admin/audit-logs', label: 'Audit Logs', icon: ScrollText },
  { href: '/admin/content', label: 'Settings & CMS', icon: Settings },
];

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [roles, setRoles] = useState<string[]>([]);
  const [authChecked, setAuthChecked] = useState(false);

  useEffect(() => {
    apiFetch<{ email: string | null; roles: string[] }>('/me')
      .then((me) => {
        setUserEmail(me.email);
        setRoles(me.roles);
      })
      .catch(() => {
        setUserEmail(null);
        setRoles([]);
      })
      .finally(() => setAuthChecked(true));
  }, []);

  function handleSignOut() {
    clearAuthToken();
    router.push('/login');
  }

  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      {/* Mobile Header */}
      <header className="border-b border-slate-200/80 bg-white/90 px-4 py-3 backdrop-blur md:hidden">
        <div className="flex items-center justify-between">
          <Link href="/admin" className="flex items-center gap-2 text-base font-bold text-slate-900">
            <ShieldCheck className="h-5 w-5 text-[#4F46E5]" />
            <span>Abhyasvaari Admin</span>
          </Link>
          <button
            type="button"
            onClick={handleSignOut}
            className="text-xs font-medium text-slate-600 hover:text-rose-600"
          >
            Sign Out
          </button>
        </div>
        <nav className="mt-3 flex flex-wrap gap-1.5 text-xs">
          {ADMIN_LINKS.map((link) => {
            const active = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`rounded-lg px-2.5 py-1.5 font-medium ${
                  active
                    ? 'bg-[#EEF2FF] text-[#4F46E5]'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>
      </header>

      {/* Dark Navy Sidebar (matching student portal editorial theme) */}
      <aside className="hidden w-64 shrink-0 flex-col justify-between bg-[#0F172A] p-4 text-slate-200 md:flex">
        <div>
          <Link href="/admin" className="flex items-center gap-2.5 px-2 py-1">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#4F46E5] text-white shadow-sm">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <div className="text-base font-bold text-white">Abhyasvaari</div>
              <div className="text-[11px] font-medium text-cyan-300">Admin Console</div>
            </div>
          </Link>

          <Link
            href="/"
            className="mt-4 flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10"
          >
            <span>View Live Site</span>
            <ExternalLink className="h-3.5 w-3.5 text-cyan-300" />
          </Link>

          <div className="mt-6 px-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Management
          </div>
          <nav className="mt-2 space-y-1 text-sm">
            {ADMIN_LINKS.map((link) => {
              const Icon = link.icon;
              const active = pathname === link.href;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`flex items-center gap-3 rounded-xl px-3 py-2.5 font-medium transition-colors ${
                    active
                      ? 'bg-[#4F46E5] text-white shadow-xs'
                      : 'text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{link.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="border-t border-white/10 pt-4">
          {authChecked && userEmail && (
            <div className="mb-3 px-2">
              <div className="truncate text-xs font-semibold text-white">{userEmail}</div>
              <div className="text-[11px] font-medium text-cyan-300">
                {roles.join(', ') || 'USER'}
              </div>
            </div>
          )}
          <button
            type="button"
            onClick={handleSignOut}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-slate-300 hover:bg-rose-500/20 hover:text-rose-200"
          >
            <LogOut className="h-4 w-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      <main className="flex-1 p-4 md:p-8">
        {authChecked && !roles.includes('ADMIN') ? (
          <div className="mx-auto mt-10 max-w-md rounded-2xl border border-rose-200 bg-white p-6 text-center shadow-sm">
            <h2 className="text-lg font-bold text-slate-900">Access Denied</h2>
            <p className="mt-2 text-sm text-slate-600">
              Only Administrator accounts can access the Admin Console.
            </p>
            <Link
              href="/login"
              className="mt-4 inline-flex min-h-[44px] items-center rounded-xl bg-[#4F46E5] px-5 py-2 text-sm font-semibold text-white"
            >
              Sign In as Admin
            </Link>
          </div>
        ) : (
          children
        )}
      </main>
    </div>
  );
}
