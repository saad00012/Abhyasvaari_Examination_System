'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Users,
  Database,
  FileCheck2,
  BarChart3,
  FileSpreadsheet,
  PlusCircle,
  Megaphone,
  ChevronRight,
} from 'lucide-react';
import { apiFetch } from '@/lib/api';

interface DashboardStats {
  totalStudents: number;
  questionBank: number;
  activeExams: number;
  testsAttempted: number;
}

export default function AdminDashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [actorEmail, setActorEmail] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      apiFetch<DashboardStats>('/admin/dashboard'),
      apiFetch<{ email: string | null }>('/me'),
    ])
      .then(([st, me]) => {
        setStats(st);
        setActorEmail(me.email);
      })
      .catch((err: Error) => setError(err.message));
  }, []);

  const kpis = [
    {
      label: 'Total Students',
      value: stats ? stats.totalStudents.toLocaleString() : '—',
      icon: Users,
      tint: 'bg-indigo-50 text-[#4F46E5]',
    },
    {
      label: 'Question Bank',
      value: stats ? stats.questionBank.toLocaleString() : '—',
      icon: Database,
      tint: 'bg-violet-50 text-[#7C3AED]',
    },
    {
      label: 'Active Exams',
      value: stats ? stats.activeExams.toLocaleString() : '—',
      icon: FileCheck2,
      tint: 'bg-emerald-50 text-emerald-600',
    },
    {
      label: 'Tests Attempted',
      value: stats ? stats.testsAttempted.toLocaleString() : '—',
      icon: BarChart3,
      tint: 'bg-cyan-50 text-cyan-600',
    },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* Welcome Banner & Engine Pill (Proctored Exam app style) */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
            <span className="gradient-text">
              Welcome back{actorEmail ? `, ${actorEmail.split('@')[0]}` : ''}
            </span>{' '}
            <span>👋</span>
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Real-time question bank, examination activity, and student analytics.
          </p>
        </div>

        <span className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1.5 text-xs font-bold text-emerald-700">
          <span className="h-2 w-2 rounded-full bg-emerald-500" />
          PostgreSQL + Supabase Live
        </span>
      </div>

      {error && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          {error}{' '}
          <Link href="/login" className="font-semibold underline">
            Sign in with an Admin account
          </Link>
        </div>
      )}

      {/* KPI Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className="rounded-2xl border border-slate-200/80 bg-white/85 p-5 shadow-sm backdrop-blur transition-shadow hover:shadow-md"
            >
              <div className={`inline-flex rounded-xl p-2.5 ${kpi.tint}`}>
                <Icon className="h-5 w-5" />
              </div>
              <div className="mt-3 text-2xl font-extrabold text-slate-900">
                {kpi.value}
              </div>
              <div className="mt-0.5 text-xs font-medium text-slate-500">
                {kpi.label}
              </div>
            </div>
          );
        })}
      </div>

      {/* Desktop 2-column Workspace */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-2xl border border-slate-200/80 bg-white/85 p-6 shadow-sm backdrop-blur lg:col-span-7">
          <h2 className="text-base font-bold text-slate-900">Platform Summary</h2>
          <p className="mt-1 text-xs text-slate-500">
            Live database totals across students, questions, and exams
          </p>
          <div className="mt-5 space-y-4">
            {[
              { label: 'Question Bank Readiness', value: stats?.questionBank ?? 0, max: 100, color: 'bg-[#4F46E5]' },
              { label: 'Published Exams', value: stats?.activeExams ?? 0, max: 20, color: 'bg-[#7C3AED]' },
              { label: 'Student Attempts', value: stats?.testsAttempted ?? 0, max: 100, color: 'bg-emerald-500' },
            ].map((bar) => (
              <div key={bar.label} className="space-y-1.5">
                <div className="flex justify-between text-xs font-semibold text-slate-700">
                  <span>{bar.label}</span>
                  <span>{bar.value}</span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full rounded-full ${bar.color}`}
                    style={{ width: `${Math.min(100, Math.max(4, (bar.value / bar.max) * 100))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200/80 bg-white/85 p-6 shadow-sm backdrop-blur lg:col-span-5">
          <h2 className="text-base font-bold text-slate-900">Quick Actions</h2>
          <div className="mt-3 divide-y divide-slate-100">
            <Link
              href="/admin/papers"
              className="flex items-center justify-between py-3.5 text-sm font-medium text-slate-700 hover:text-[#4F46E5]"
            >
              <span className="flex items-center gap-3">
                <FileSpreadsheet className="h-4 w-4 text-[#4F46E5]" />
                Bulk Import Questions (Excel / CSV)
              </span>
              <ChevronRight className="h-4 w-4 text-slate-400" />
            </Link>
            <Link
              href="/admin/papers"
              className="flex items-center justify-between py-3.5 text-sm font-medium text-slate-700 hover:text-[#4F46E5]"
            >
              <span className="flex items-center gap-3">
                <PlusCircle className="h-4 w-4 text-[#7C3AED]" />
                Create &amp; Publish Question Paper
              </span>
              <ChevronRight className="h-4 w-4 text-slate-400" />
            </Link>
            <Link
              href="/admin/content"
              className="flex items-center justify-between py-3.5 text-sm font-medium text-slate-700 hover:text-[#4F46E5]"
            >
              <span className="flex items-center gap-3">
                <Megaphone className="h-4 w-4 text-cyan-600" />
                Publish Announcement &amp; Branding
              </span>
              <ChevronRight className="h-4 w-4 text-slate-400" />
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
