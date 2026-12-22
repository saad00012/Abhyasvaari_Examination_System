'use client';

import { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Search } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { ExamInfoPopover } from '@/components/ExamInfoPopover';
import { ShareButton } from '@/components/ShareButton';

interface ExamItem {
  id: string;
  categoryId: string | null;
  slug: string;
  mode: string;
  durationSeconds: number;
  totalQuestions: number;
  maxMarks: string | number;
  versions: Array<{ title: string; description?: string }>;
}

interface CategoryItem {
  id: string;
  slug: string;
  translations: Array<{ language: string; name: string }>;
}

const MODE_OPTIONS = [
  { value: '', label: 'All Modes' },
  { value: 'MOCK_TEST', label: 'Mock Tests' },
  { value: 'PREVIOUS_YEAR', label: 'Previous Year Papers' },
  { value: 'DAILY_QUIZ', label: 'Daily Quiz' },
  { value: 'STANDARD', label: 'Standard Exam' },
  { value: 'PRACTICE', label: 'Practice' },
];

function ExamsListInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const categoryFilter = searchParams.get('category') ?? '';
  const modeFilter = searchParams.get('mode') ?? '';
  const urlSearch = searchParams.get('search') ?? '';

  const [exams, setExams] = useState<ExamItem[]>([]);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [search, setSearch] = useState(urlSearch);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setSearch(urlSearch);
  }, [urlSearch]);

  useEffect(() => {
    Promise.all([
      apiFetch<ExamItem[]>('/exams'),
      apiFetch<CategoryItem[]>('/categories').catch(() => [] as CategoryItem[]),
    ])
      .then(([exData, catData]) => {
        setExams(exData);
        setCategories(catData);
      })
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  function updateQuery(nextCategory: string, nextMode: string) {
    const qs = new URLSearchParams();
    if (nextCategory) qs.set('category', nextCategory);
    if (nextMode) qs.set('mode', nextMode);
    const query = qs.toString();
    router.replace(query ? `/exams?${query}` : '/exams');
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return exams.filter((e) => {
      if (categoryFilter && e.categoryId !== categoryFilter) return false;
      if (modeFilter && e.mode !== modeFilter) return false;
      if (q) {
        const title = (e.versions[0]?.title ?? e.slug).toLowerCase();
        if (!title.includes(q) && !e.mode.toLowerCase().includes(q)) {
          return false;
        }
      }
      return true;
    });
  }, [exams, categoryFilter, modeFilter, search]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Exams &amp; Mock Tests</h1>
          <p className="text-xs text-slate-500">
            Filter by category, exam mode, or search by title.
          </p>
        </div>
        {(categoryFilter || modeFilter || search) && (
          <button
            type="button"
            onClick={() => {
              setSearch('');
              router.replace('/exams');
            }}
            className="rounded-xl border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Clear Filters
          </button>
        )}
      </div>

      {/* Search & Filter Bar */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search exams..."
            className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-sm focus:border-[#4F46E5] focus:outline-none"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => updateQuery(e.target.value, modeFilter)}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-[#4F46E5] focus:outline-none"
        >
          <option value="">All Categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.translations[0]?.name ?? c.slug}
            </option>
          ))}
        </select>
        <select
          value={modeFilter}
          onChange={(e) => updateQuery(categoryFilter, e.target.value)}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-[#4F46E5] focus:outline-none"
        >
          {MODE_OPTIONS.map((m) => (
            <option key={m.value} value={m.value}>
              {m.label}
            </option>
          ))}
        </select>
      </div>

      {loading && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
          Loading published exams...
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          Failed to load exams: {error}
        </div>
      )}

      {!loading && !error && filtered.length === 0 && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
          No published exams found for this selection.
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((exam) => (
          <div key={exam.id} className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white/90 p-5 shadow-sm">
            <div>
              <div className="text-xs font-semibold uppercase text-[#4F46E5]">{exam.mode}</div>
              <div className="mt-1 flex items-center gap-1.5">
                <h2 className="text-lg font-bold text-slate-900">
                  {exam.versions[0]?.title ?? exam.slug}
                </h2>
                <ExamInfoPopover
                  title={exam.versions[0]?.title ?? exam.slug}
                  mode={exam.mode}
                  durationSeconds={exam.durationSeconds}
                  totalQuestions={exam.totalQuestions}
                  maxMarks={exam.maxMarks}
                />
              </div>
              <p className="mt-1 text-sm text-slate-600">
                {exam.totalQuestions} questions · {Math.round(exam.durationSeconds / 60)} mins · {exam.maxMarks} marks
              </p>
            </div>
            <div className="mt-4 flex gap-2">
              <Link
                href={`/exams/${exam.id}/instructions`}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-xl bg-[#4F46E5] px-4 py-2 text-sm font-semibold text-white hover:bg-[#4338CA]"
              >
                Start Exam
              </Link>
              <Link
                href={`/exams/${exam.id}/leaderboard`}
                className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Ranks
              </Link>
              <ShareButton
                title={`${exam.versions[0]?.title ?? exam.slug} — Practice on Abhyasvaari`}
                path={`/exams/${exam.id}/instructions`}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function ExamsPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-slate-500">Loading...</div>}>
      <ExamsListInner />
    </Suspense>
  );
}
