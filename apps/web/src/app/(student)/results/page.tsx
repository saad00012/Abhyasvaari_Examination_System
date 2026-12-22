'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { apiFetch, getAuthToken } from '@/lib/api';

interface HistoryItem {
  id: string;
  examId: string;
  status: string;
  startedAt: string;
  exam: { id: string; slug: string; versions: Array<{ title: string }> };
  results: Array<{
    score: string | number;
    maxScore: string | number;
    accuracy: string | number;
    correctCount: number;
    incorrectCount: number;
  }>;
}

interface AdaptiveRecs {
  hasEnoughData: boolean;
  mistakeCount: number;
  targetCategoryName: string | null;
  weakCategories: Array<{ name: string; count: number }>;
  recommendedMaterials: Array<{ id: string; title: string; group: string }>;
}

export default function ResultsPage() {
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [recs, setRecs] = useState<AdaptiveRecs | null>(null);
  const [loading, setLoading] = useState(true);
  const [authRequired, setAuthRequired] = useState(false);

  useEffect(() => {
    if (!getAuthToken()) {
      setAuthRequired(true);
      setLoading(false);
      return;
    }
    Promise.all([
      apiFetch<HistoryItem[]>('/student/history'),
      apiFetch<AdaptiveRecs>('/student/recommendations').catch(() => null),
    ])
      .then(([hist, r]) => {
        setHistory(hist);
        setRecs(r);
      })
      .catch(() => setAuthRequired(true))
      .finally(() => setLoading(false));
  }, []);

  const summary = useMemo(() => {
    const evaluated = history.flatMap((h) => h.results);
    const avgAcc =
      evaluated.length > 0
        ? Math.round(
            evaluated.reduce((s, r) => s + Number(r.accuracy), 0) / evaluated.length,
          )
        : 0;
    return { total: history.length, evaluatedCount: evaluated.length, avgAcc };
  }, [history]);

  const trendItems = useMemo(() => {
    return history
      .filter((h) => h.results[0])
      .slice(0, 8)
      .reverse()
      .map((h) => ({
        id: h.id,
        title: h.exam.versions[0]?.title ?? h.exam.slug,
        accuracy: Math.min(100, Math.max(0, Math.round(Number(h.results[0]!.accuracy)))),
        score: `${h.results[0]!.score}/${h.results[0]!.maxScore}`,
      }));
  }, [history]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-slate-900">Results &amp; Analytics</h1>
        {!loading && !authRequired && history.length > 0 && (
          <div className="flex gap-3 text-xs font-semibold">
            <span className="rounded-full bg-indigo-50 px-3 py-1 text-[#4F46E5]">
              {summary.total} Attempts
            </span>
            <span className="rounded-full bg-emerald-50 px-3 py-1 text-emerald-700">
              {summary.avgAcc}% Avg Accuracy
            </span>
          </div>
        )}
      </div>

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
          Loading your test history...
        </div>
      ) : authRequired ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
          <Link href="/login" className="font-semibold text-[#4F46E5] underline">
            Sign in
          </Link>{' '}
          to view your test history, accuracy trends, and weak-topic recommendations.
        </div>
      ) : history.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
          No test attempts recorded yet. Start an exam to see your results here.
        </div>
      ) : (
        <>
          {/* Recommended Focus Strip */}
          {recs && recs.hasEnoughData && (recs.weakCategories.length > 0 || recs.mistakeCount > 0) && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-indigo-200 bg-indigo-50/70 px-5 py-3.5 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-bold uppercase tracking-wide text-[#4F46E5]">
                  Recommended Focus:
                </span>
                {recs.weakCategories.map((w) => (
                  <span
                    key={w.name}
                    className="rounded-full border border-rose-200 bg-white px-2.5 py-0.5 font-semibold text-rose-700"
                  >
                    {w.name} ({w.count})
                  </span>
                ))}
                {recs.weakCategories.length === 0 && recs.targetCategoryName && (
                  <span className="rounded-full border border-indigo-200 bg-white px-2.5 py-0.5 font-semibold text-[#4F46E5]">
                    {recs.targetCategoryName}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                {recs.recommendedMaterials[0] && (
                  <Link
                    href={`/study/materials/${recs.recommendedMaterials[0].id}`}
                    className="rounded-lg border border-indigo-200 bg-white px-3 py-1.5 font-semibold text-[#4F46E5] hover:bg-indigo-100"
                  >
                    Revise Note
                  </Link>
                )}
                {recs.mistakeCount > 0 && (
                  <Link
                    href="/study"
                    className="rounded-lg bg-rose-600 px-3 py-1.5 font-bold text-white hover:bg-rose-700"
                  >
                    Practice {recs.mistakeCount} Mistakes →
                  </Link>
                )}
              </div>
            </div>
          )}

          {/* Accuracy Trend Chart */}
          {trendItems.length >= 2 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900">
                  Recent Accuracy Trend
                </h2>
                <span className="text-xs text-slate-500">
                  Last {trendItems.length} evaluated tests
                </span>
              </div>
              <div className="mt-4 flex h-40 items-end gap-2 sm:gap-4">
                {trendItems.map((t, i) => {
                  const barColor =
                    t.accuracy >= 75
                      ? 'bg-emerald-500'
                      : t.accuracy >= 50
                        ? 'bg-[#4F46E5]'
                        : 'bg-amber-500';
                  return (
                    <Link
                      key={t.id}
                      href={`/results/${t.id}`}
                      title={`${t.title} — ${t.score} (${t.accuracy}%)`}
                      className="flex flex-1 flex-col items-center gap-1.5 group"
                    >
                      <span className="text-[11px] font-bold text-slate-700">
                        {t.accuracy}%
                      </span>
                      <div className="flex h-28 w-full items-end rounded-lg bg-slate-100 p-1">
                        <div
                          className={`w-full rounded-md transition-all group-hover:opacity-85 ${barColor}`}
                          style={{ height: `${Math.max(6, t.accuracy)}%` }}
                        />
                      </div>
                      <span className="text-[10px] font-medium text-slate-500">
                        #{i + 1}
                      </span>
                    </Link>
                  );
                })}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {history.map((item) => {
              const examId = item.exam?.id ?? item.examId;
              return (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white/90 p-5 shadow-sm"
                >
                  <div className="min-w-0">
                    <div className="truncate font-bold text-slate-900">
                      {item.exam.versions[0]?.title ?? item.exam.slug}
                    </div>
                    <div className="mt-1 text-xs text-slate-600">
                      <span
                        className={`mr-2 inline-block rounded px-1.5 py-0.5 font-semibold ${
                          item.status === 'EVALUATED'
                            ? 'bg-emerald-50 text-emerald-700'
                            : item.status === 'IN_PROGRESS'
                              ? 'bg-amber-50 text-amber-700'
                              : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {item.status}
                      </span>
                      {item.results[0] &&
                        `Score: ${item.results[0].score}/${item.results[0].maxScore} · ${item.results[0].correctCount}✓ / ${item.results[0].incorrectCount}✗ (${item.results[0].accuracy}%)`}
                    </div>
                  </div>
                  {item.results[0] ? (
                    <Link
                      href={`/results/${item.id}`}
                      className="shrink-0 whitespace-nowrap rounded-xl bg-[#EEF2FF] px-3.5 py-2 text-xs font-semibold text-[#4F46E5] hover:bg-indigo-100"
                    >
                      View Report
                    </Link>
                  ) : item.status === 'IN_PROGRESS' && examId ? (
                    <Link
                      href={`/exams/${examId}/attempt`}
                      className="shrink-0 whitespace-nowrap rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-600"
                    >
                      Resume Exam
                    </Link>
                  ) : null}
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
