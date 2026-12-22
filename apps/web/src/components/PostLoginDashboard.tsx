'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BarChart2,
  Bell,
  Bookmark,
  BookOpen,
  Calendar,
  ClipboardCheck,
  FileText,
  Flame,
  Play,
  RotateCcw,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { ExamInfoPopover } from '@/components/ExamInfoPopover';
import { apiFetch, getAuthToken } from '@/lib/api';
import type {
  PublicAnnouncement,
  PublicCategory,
  PublicQotd,
} from '@/components/PreLoginDashboard';

interface AdaptiveRecommendations {
  hasEnoughData: boolean;
  attemptsCount: number;
  mistakeCount: number;
  targetCategoryId: string | null;
  targetCategoryName: string | null;
  weakCategories: Array<{ name: string; count: number }>;
  recommendedMaterials: Array<{
    id: string;
    title: string;
    materialType: string;
    group: string;
  }>;
  message: string | null;
}

interface StudyProgressDto {
  readMaterialIds: string[];
  streakDays: number;
  lastReadDate: string | null;
}

export interface StudentExamItem {
  id: string;
  slug: string;
  mode: string;
  durationSeconds: number;
  totalQuestions: number;
  maxMarks: string | number;
  versions: Array<{ title: string }>;
}

export interface StudentHistoryItem {
  id: string;
  examId: string;
  status: string;
  startedAt: string;
  exam?: { id: string; slug: string; versions: Array<{ title: string }> };
  results: Array<{
    score: string | number;
    maxScore: string | number;
    accuracy: string | number;
  }>;
}

interface PostLoginDashboardProps {
  displayName: string;
  exams: StudentExamItem[];
  categories: PublicCategory[];
  announcements: PublicAnnouncement[];
  history: StudentHistoryItem[];
  qotd: PublicQotd | null;
  qotdChoice: string | null;
  onSelectQotd: (key: string) => void;
  loading: boolean;
}

export function PostLoginDashboard({
  displayName,
  exams,
  categories,
  announcements,
  history,
  qotd,
  qotdChoice,
  onSelectQotd,
  loading,
}: PostLoginDashboardProps) {
  const [recs, setRecs] = useState<AdaptiveRecommendations | null>(null);
  const [readingStreak, setReadingStreak] = useState<number>(0);

  useEffect(() => {
    if (!getAuthToken()) return;
    apiFetch<AdaptiveRecommendations>('/student/recommendations')
      .then(setRecs)
      .catch(() => setRecs(null));
    apiFetch<StudyProgressDto>('/student/study-progress')
      .then((p) => setReadingStreak(p.streakDays))
      .catch(() => setReadingStreak(0));
  }, []);

  const testsTaken = history.length;
  const evaluated = history.flatMap((h) => h.results);
  const avgAccuracy =
    evaluated.length > 0
      ? Math.round(
          evaluated.reduce((sum, r) => sum + Number(r.accuracy), 0) /
            evaluated.length,
        )
      : null;

  const activeAttempt = history.find((h) => h.status === 'IN_PROGRESS') ?? null;

  const quickLinks = [
    { href: '/exams?mode=PREVIOUS_YEAR', label: 'Previous Year Papers', icon: FileText, color: 'bg-indigo-50 text-[#4F46E5]' },
    { href: '/exams?mode=MOCK_TEST', label: 'Mock Tests', icon: ClipboardCheck, color: 'bg-violet-50 text-[#7C3AED]' },
    { href: '/exams', label: 'Subject Wise Exams', icon: Calendar, color: 'bg-emerald-50 text-emerald-600' },
    { href: '/study', label: 'Saved & Mistake Notebook', icon: Bookmark, color: 'bg-rose-50 text-rose-600' },
    { href: '/study/materials', label: 'Study Materials', icon: BookOpen, color: 'bg-cyan-50 text-cyan-600' },
  ];

  return (
    <div className="space-y-6">
      {/* Compact Welcome Banner */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[#0F172A] px-6 py-5 text-white shadow-sm">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
            Student Dashboard
          </div>
          <h1 className="mt-0.5 text-2xl font-extrabold tracking-tight">
            Welcome back, {displayName}
          </h1>
          <p className="mt-0.5 text-xs text-slate-300">
            Continue your preparation, review past attempts, or start a new mock test.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/results"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-4 py-2 text-xs font-semibold text-white hover:bg-white/15"
          >
            <BarChart2 className="h-3.5 w-3.5" />
            <span>My Results</span>
          </Link>
          <Link
            href="/exams"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#4F46E5] px-4 py-2 text-xs font-bold text-white hover:bg-[#4338CA]"
          >
            <Play className="h-3.5 w-3.5" />
            <span>Start New Exam</span>
          </Link>
        </div>
      </section>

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

      {/* Resume Active Attempt Callout */}
      {activeAttempt && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-amber-500 p-2.5 text-white">
              <RotateCcw className="h-5 w-5" />
            </div>
            <div>
              <div className="text-xs font-bold uppercase text-amber-800">
                Exam In Progress
              </div>
              <div className="font-bold text-slate-900">
                {activeAttempt.exam?.versions[0]?.title ?? 'Active Examination'}
              </div>
            </div>
          </div>
          <Link
            href={`/exams/${activeAttempt.exam?.id ?? activeAttempt.examId}/attempt`}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs font-bold text-white hover:bg-amber-700"
          >
            <span>Resume Exam</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}

      {/* Personal Performance KPI Strip */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
        <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="rounded-xl bg-indigo-50 p-2.5 text-[#4F46E5]">
            <Trophy className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xl font-extrabold text-slate-900">{testsTaken}</div>
            <div className="text-[11px] font-medium text-slate-500">Tests Taken</div>
          </div>
        </div>
        <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="rounded-xl bg-emerald-50 p-2.5 text-emerald-600">
            <BarChart2 className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xl font-extrabold text-slate-900">
              {avgAccuracy !== null ? `${avgAccuracy}%` : '—'}
            </div>
            <div className="text-[11px] font-medium text-slate-500">Avg Accuracy</div>
          </div>
        </div>
        <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="rounded-xl bg-amber-50 p-2.5 text-amber-600">
            <Flame className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xl font-extrabold text-slate-900">
              {Math.max(readingStreak, testsTaken > 0 ? 1 : 0)}d
            </div>
            <div className="text-[11px] font-medium text-slate-500">Study Streak</div>
          </div>
        </div>
        <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="rounded-xl bg-violet-50 p-2.5 text-[#7C3AED]">
            <ClipboardCheck className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xl font-extrabold text-slate-900">{exams.length}</div>
            <div className="text-[11px] font-medium text-slate-500">Available Exams</div>
          </div>
        </div>
      </section>

      {/* Main 12-Col Personal Workspace */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">
          {/* Adaptive Study Recommendations */}
          {recs && (
            <section className="space-y-3 rounded-2xl border border-indigo-200/80 bg-gradient-to-br from-indigo-50/70 via-white to-cyan-50/50 p-5 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="rounded-lg bg-[#4F46E5] p-1.5 text-white">
                    <Sparkles className="h-4 w-4" />
                  </span>
                  <div>
                    <h2 className="text-sm font-bold text-slate-900 sm:text-base">
                      Recommended For You
                    </h2>
                    <p className="text-[11px] text-slate-500">
                      Adaptive study plan based on your mistakes
                      {recs.targetCategoryName ? ` & target (${recs.targetCategoryName})` : ''}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Link
                    href="/profile"
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    Set Target
                  </Link>
                  {recs.mistakeCount > 0 && (
                    <Link
                      href="/study"
                      className="rounded-lg bg-rose-600 px-3 py-1 text-[11px] font-bold text-white hover:bg-rose-700"
                    >
                      Practice {recs.mistakeCount} Mistakes →
                    </Link>
                  )}
                </div>
              </div>

              {!recs.hasEnoughData ? (
                <p className="text-xs text-slate-600">
                  {recs.message ??
                    'Complete an exam or pick a target exam category in Profile to unlock personalized recommendations.'}
                </p>
              ) : (
                <div className="space-y-3">
                  {recs.weakCategories.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-semibold text-slate-600">Focus areas:</span>
                      {recs.weakCategories.map((w) => (
                        <span
                          key={w.name}
                          className="rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 font-semibold text-rose-700"
                        >
                          {w.name} ({w.count} mistakes)
                        </span>
                      ))}
                    </div>
                  )}

                  {recs.recommendedMaterials.length > 0 && (
                    <div className="grid gap-2 sm:grid-cols-2">
                      {recs.recommendedMaterials.map((mat) => (
                        <Link
                          key={mat.id}
                          href={`/study/materials/${mat.id}`}
                          className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs hover:border-indigo-300"
                        >
                          <div className="min-w-0">
                            <div className="truncate font-bold text-slate-900">{mat.title}</div>
                            <div className="text-[10px] text-slate-500">
                              {mat.group} · {mat.materialType}
                            </div>
                          </div>
                          <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#4F46E5]" />
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </section>
          )}

          {/* Question of the Day */}
          {qotd && (
            <div className="space-y-4 rounded-2xl border border-indigo-200/80 bg-white p-5 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="rounded-full bg-[#4F46E5] px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-white">
                  Question of the Day
                </span>
                <Link href="/exams" className="text-xs font-semibold text-[#4F46E5] hover:underline">
                  More quizzes →
                </Link>
              </div>
              <p className="text-base font-bold text-slate-900">{qotd.questionText}</p>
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
                      className={`flex min-h-[44px] items-center gap-2.5 rounded-xl border px-3.5 py-2 text-left text-sm transition-colors ${cls}`}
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
            </div>
          )}

          {/* Available Examinations */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">Available Examinations</h2>
              <Link href="/exams" className="text-xs font-semibold text-[#4F46E5] hover:underline">
                View all ({exams.length}) →
              </Link>
            </div>
            <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white shadow-xs">
              {loading ? (
                <div className="p-6 text-sm text-slate-500">Loading examinations...</div>
              ) : exams.length === 0 ? (
                <div className="p-6 text-center text-sm text-slate-600">
                  No published exams yet.
                </div>
              ) : (
                exams.slice(0, 6).map((exam) => (
                  <div
                    key={exam.id}
                    className="flex flex-wrap items-center justify-between gap-3 p-4 hover:bg-slate-50/70 sm:p-5"
                  >
                    <div className="min-w-0">
                      <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-[10px] font-bold uppercase text-[#4F46E5]">
                        {exam.mode.replace(/_/g, ' ')}
                      </span>
                      <div className="mt-1 flex items-center gap-1.5">
                        <h3 className="truncate text-sm font-bold text-slate-900 sm:text-base">
                          {exam.versions[0]?.title ?? exam.slug}
                        </h3>
                        <ExamInfoPopover
                          title={exam.versions[0]?.title ?? exam.slug}
                          mode={exam.mode}
                          durationSeconds={exam.durationSeconds}
                          totalQuestions={exam.totalQuestions}
                          maxMarks={exam.maxMarks}
                        />
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {exam.totalQuestions} Qs · {Math.round(exam.durationSeconds / 60)} Mins · {exam.maxMarks} Marks
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <Link
                        href={`/exams/${exam.id}/leaderboard`}
                        className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        Ranks
                      </Link>
                      <Link
                        href={`/exams/${exam.id}/instructions`}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#4F46E5] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4338CA]"
                      >
                        <Play className="h-3.5 w-3.5" />
                        <span>Start Exam</span>
                      </Link>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Recent Attempts */}
          {history.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-slate-900">Recent Test History</h2>
                <Link href="/results" className="text-xs font-semibold text-[#4F46E5] hover:underline">
                  All results →
                </Link>
              </div>
              <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white shadow-xs">
                {history.slice(0, 3).map((item) => (
                  <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 text-sm">
                    <div className="min-w-0">
                      <div className="truncate font-semibold text-slate-900">
                        {item.exam?.versions[0]?.title ?? 'Examination'}
                      </div>
                      <div className="text-xs text-slate-500">
                        {item.status}
                        {item.results[0] &&
                          ` · Score ${item.results[0].score}/${item.results[0].maxScore} · ${item.results[0].accuracy}%`}
                      </div>
                    </div>
                    {item.results[0] ? (
                      <Link
                        href={`/results/${item.id}`}
                        className="rounded-xl bg-[#EEF2FF] px-3 py-1.5 text-xs font-semibold text-[#4F46E5] hover:bg-indigo-100"
                      >
                        View Report
                      </Link>
                    ) : item.status === 'IN_PROGRESS' ? (
                      <Link
                        href={`/exams/${item.exam?.id ?? item.examId}/attempt`}
                        className="rounded-xl bg-amber-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-600"
                      >
                        Resume
                      </Link>
                    ) : null}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right 4 Cols */}
        <aside className="space-y-6 lg:col-span-4">
          {announcements.length > 0 && (
            <div className="space-y-2.5 rounded-2xl border border-amber-200 bg-amber-50/70 p-4 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wide text-amber-800">
                  Latest Updates
                </span>
                <span className="rounded-full bg-rose-500 px-2 py-0.5 text-[10px] font-bold text-white">
                  NEW
                </span>
              </div>
              <div className="divide-y divide-amber-200/70">
                {announcements.slice(0, 3).map((ann) => (
                  <div key={ann.id} className="py-2 first:pt-0 last:pb-0">
                    <div className="font-semibold text-slate-900">{ann.title}</div>
                    <p className="mt-0.5 text-xs text-slate-700">{ann.body}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-3">
            <h2 className="text-lg font-bold text-slate-900">Exam Categories</h2>
            <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white shadow-xs">
              {categories.map((cat) => (
                <Link
                  key={cat.id}
                  href={`/exams?category=${cat.id}`}
                  className="flex items-center justify-between gap-3 px-4 py-3 text-sm hover:bg-slate-50"
                >
                  <div className="min-w-0">
                    <div className="truncate font-semibold text-slate-900">
                      {cat.translations[0]?.name ?? cat.slug}
                    </div>
                    {cat.translations[0]?.description && (
                      <div className="truncate text-[11px] text-slate-500">
                        {cat.translations[0].description}
                      </div>
                    )}
                  </div>
                  {cat._count && (
                    <span className="shrink-0 whitespace-nowrap rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-bold text-[#4F46E5]">
                      {cat._count.exams} · {cat._count.questions} Qs
                    </span>
                  )}
                </Link>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            <h2 className="text-lg font-bold text-slate-900">Quick Access</h2>
            <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white shadow-xs">
              {quickLinks.map((tile) => {
                const Icon = tile.icon;
                return (
                  <Link
                    key={tile.label}
                    href={tile.href}
                    className="flex items-center justify-between px-4 py-3 text-sm font-medium text-slate-700 hover:bg-slate-50 hover:text-[#4F46E5]"
                  >
                    <span className="flex items-center gap-3">
                      <span className={`rounded-lg p-2 ${tile.color}`}>
                        <Icon className="h-4 w-4" />
                      </span>
                      <span>{tile.label}</span>
                    </span>
                    <ArrowRight className="h-4 w-4 text-slate-400" />
                  </Link>
                );
              })}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
