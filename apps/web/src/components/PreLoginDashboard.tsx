'use client';

import Link from 'next/link';
import {
  ArrowRight,
  Bell,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Globe,
  LogIn,
  ShieldCheck,
  Trophy,
  UserPlus,
} from 'lucide-react';

export interface PublicAnnouncement {
  id: string;
  title: string;
  body: string;
  priority: string;
}

export interface PublicCategory {
  id: string;
  slug: string;
  translations: Array<{ language: string; name: string; description?: string | null }>;
  _count?: { exams: number; questions: number };
}

export interface PublicQotd {
  id: string;
  questionText: string;
  explanationText: string | null;
  correctOptionKey: string;
  options: Array<{ optionKey: string; text: string }>;
}

interface PreLoginDashboardProps {
  appName: string;
  examCount: number;
  announcements: PublicAnnouncement[];
  categories: PublicCategory[];
  qotd: PublicQotd | null;
  qotdChoice: string | null;
  onSelectQotd: (key: string) => void;
}

export function PreLoginDashboard({
  appName,
  examCount,
  announcements,
  categories,
  qotd,
  qotdChoice,
  onSelectQotd,
}: PreLoginDashboardProps) {
  return (
    <div className="space-y-8">
      {/* Live Updates Ticker */}
      {announcements.length > 0 && (
        <div className="flex items-center gap-3 overflow-hidden rounded-xl border border-rose-200 bg-rose-50/80 px-3 py-2 text-xs">
          <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-rose-600 px-2 py-0.5 text-[10px] font-bold uppercase text-white">
            <Bell className="h-3 w-3" />
            <span>Latest</span>
          </span>
          <div className="flex min-w-0 flex-1 items-center gap-4 overflow-x-auto whitespace-nowrap font-medium text-rose-950 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {announcements.slice(0, 3).map((a) => (
              <span key={a.id} className="shrink-0">
                • {a.title}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Split Editorial Hero */}
      <section className="grid gap-6 rounded-3xl bg-[#0F172A] p-6 text-white shadow-lg sm:p-10 lg:grid-cols-12 lg:items-center">
        <div className="space-y-5 lg:col-span-7">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-1 text-[11px] font-bold uppercase tracking-wider text-cyan-300">
            <span>{appName} · Competitive Exam Platform</span>
          </div>
          <h1 className="text-3xl font-extrabold leading-tight tracking-tight sm:text-5xl">
            Prepare. Practice.{' '}
            <span className="text-cyan-300">Succeed.</span>
          </h1>
          <p className="max-w-xl text-sm leading-relaxed text-slate-300 sm:text-base">
            Master MPSC, SSC, Railway, Banking, and Police Bharti exams with realistic timed mock tests, sectional timers, instant evaluation, and detailed explanations.
          </p>
          <div className="flex flex-wrap gap-3 pt-1">
            <Link
              href="/login"
              className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-[#4F46E5] px-6 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-[#4338CA]"
            >
              <LogIn className="h-4 w-4" />
              <span>Sign In to Start</span>
            </Link>
            <Link
              href="/exams"
              className="inline-flex min-h-[46px] items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/15"
            >
              <span>Browse Free Exams</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>

        {/* Right: Latest Updates Card */}
        <div className="rounded-2xl border border-white/15 bg-white/5 p-5 lg:col-span-5">
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <span className="text-xs font-bold uppercase tracking-wider text-cyan-300">
              Latest Updates
            </span>
            <span className="rounded-full bg-rose-500 px-2 py-0.5 text-[10px] font-bold uppercase text-white">
              NEW
            </span>
          </div>
          <div className="mt-3 divide-y divide-white/10">
            {announcements.length === 0 ? (
              <p className="py-4 text-xs text-slate-400">
                Sign in to explore upcoming mock tests and exam alerts.
              </p>
            ) : (
              announcements.slice(0, 3).map((ann) => (
                <div key={ann.id} className="py-2.5 first:pt-0 last:pb-0">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-sm font-semibold text-white">{ann.title}</span>
                    {ann.priority === 'HIGH' && (
                      <span className="shrink-0 rounded bg-amber-400/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                        LIVE
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 line-clamp-2 text-xs text-slate-300">{ann.body}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </section>

      {/* Platform Highlights (No personal zeros!) */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
        <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="rounded-xl bg-indigo-50 p-2.5 text-[#4F46E5]">
            <ClipboardCheck className="h-5 w-5" />
          </div>
          <div>
            <div className="text-lg font-extrabold text-slate-900">{examCount}+ Exams</div>
            <div className="text-[11px] text-slate-500">Ready to Attempt</div>
          </div>
        </div>
        <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="rounded-xl bg-emerald-50 p-2.5 text-emerald-600">
            <CheckCircle2 className="h-5 w-5" />
          </div>
          <div>
            <div className="text-lg font-extrabold text-slate-900">Instant Result</div>
            <div className="text-[11px] text-slate-500">Score &amp; Explanations</div>
          </div>
        </div>
        <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="rounded-xl bg-amber-50 p-2.5 text-amber-600">
            <Globe className="h-5 w-5" />
          </div>
          <div>
            <div className="text-lg font-extrabold text-slate-900">3 Languages</div>
            <div className="text-[11px] text-slate-500">EN · Marathi · Hindi</div>
          </div>
        </div>
        <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="rounded-xl bg-violet-50 p-2.5 text-[#7C3AED]">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <div className="text-lg font-extrabold text-slate-900">Real Pattern</div>
            <div className="text-[11px] text-slate-500">Sectional Timers</div>
          </div>
        </div>
      </section>

      {/* Try Question of the Day (Guest Preview) */}
      {qotd && (
        <section className="rounded-2xl border border-indigo-200/80 bg-white p-6 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-[#4F46E5] px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-white">
                Try Free · Question of the Day
              </span>
            </div>
            <Link href="/login" className="text-xs font-semibold text-[#4F46E5] hover:underline">
              Sign in for full exams →
            </Link>
          </div>

          <p className="text-base font-bold text-slate-900 sm:text-lg">{qotd.questionText}</p>

          <div className="grid gap-2.5 sm:grid-cols-2">
            {qotd.options.map((opt) => {
              const picked = qotdChoice === opt.optionKey;
              const isCorrect = opt.optionKey === qotd.correctOptionKey;
              let cls =
                'border-slate-200 bg-slate-50/60 text-slate-800 hover:border-indigo-300 hover:bg-indigo-50/40';
              if (qotdChoice) {
                if (isCorrect) cls = 'border-emerald-400 bg-emerald-50 font-semibold text-emerald-800';
                else if (picked) cls = 'border-rose-400 bg-rose-50 font-semibold text-rose-800';
                else cls = 'border-slate-200 bg-white text-slate-400';
              }
              return (
                <button
                  key={opt.optionKey}
                  type="button"
                  onClick={() => onSelectQotd(opt.optionKey)}
                  className={`flex min-h-[46px] items-center gap-2.5 rounded-xl border px-4 py-2 text-left text-sm transition-colors ${cls}`}
                >
                  <span className="font-bold">{opt.optionKey}.</span>
                  <span>{opt.text}</span>
                </button>
              );
            })}
          </div>

          {qotdChoice && (
            <div
              className={`rounded-xl p-3 text-xs ${
                qotdChoice === qotd.correctOptionKey
                  ? 'bg-emerald-50 text-emerald-800'
                  : 'bg-rose-50 text-rose-800'
              }`}
            >
              <div className="font-bold">
                {qotdChoice === qotd.correctOptionKey
                  ? '✓ Correct Answer!'
                  : `✗ Incorrect — Correct answer is ${qotd.correctOptionKey}.`}
              </div>
              {qotd.explanationText && <p className="mt-1 opacity-90">{qotd.explanationText}</p>}
            </div>
          )}
        </section>
      )}

      {/* Exam Categories Grid */}
      {categories.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold text-slate-900">Explore Exam Categories</h2>
            <Link href="/exams" className="text-xs font-semibold text-[#4F46E5] hover:underline">
              View all exams →
            </Link>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {categories.map((cat) => (
              <Link
                key={cat.id}
                href={`/exams?category=${cat.id}`}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition-shadow hover:border-indigo-200 hover:shadow-md"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-bold text-slate-900">
                      {cat.translations[0]?.name ?? cat.slug}
                    </h3>
                    {cat._count && (
                      <span className="shrink-0 rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-bold text-[#4F46E5]">
                        {cat._count.exams} · {cat._count.questions} Qs
                      </span>
                    )}
                  </div>
                  {cat.translations[0]?.description && (
                    <p className="mt-1 text-xs text-slate-500">
                      {cat.translations[0].description}
                    </p>
                  )}
                </div>
                <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#4F46E5]">
                  <span>Browse tests</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Bottom Sign-Up CTA */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-indigo-200 bg-indigo-50 p-6">
        <div className="flex items-start gap-3">
          <div className="rounded-xl bg-[#4F46E5] p-3 text-white">
            <Trophy className="h-6 w-6" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Ready to track your scores, rank &amp; mistakes?
            </h2>
            <p className="text-xs text-slate-600">
              Create your free student account to save bookmarks, review answers, and climb the leaderboard.
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <Link
            href="/login"
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#4F46E5] px-5 py-2 text-sm font-bold text-white hover:bg-[#4338CA]"
          >
            <UserPlus className="h-4 w-4" />
            <span>Create Free Account</span>
          </Link>
          <Link
            href="/study/materials"
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <BookOpen className="h-4 w-4" />
            <span>Study Notes</span>
          </Link>
        </div>
      </section>
    </div>
  );
}
