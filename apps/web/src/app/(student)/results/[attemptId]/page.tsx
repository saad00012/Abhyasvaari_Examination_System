'use client';

import { useEffect, useRef, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { Bookmark, CheckCircle2, Trophy, XCircle } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { ShareButton } from '@/components/ShareButton';

interface SectionBreakdownItem {
  sectionId: string;
  title: string;
  totalQuestions: number;
  correctCount: number;
  incorrectCount: number;
  unansweredCount: number;
  score: number;
  maxScore: number;
  accuracy: number;
}

interface ResultPayload {
  id: string;
  score: string | number;
  maxScore: string | number;
  percentage: string | number;
  accuracy: string | number;
  correctCount: number;
  incorrectCount: number;
  unansweredCount: number;
  timeTakenSec: number;
  rank: number | null;
  percentile: string | number | null;
  sectionBreakdown?: SectionBreakdownItem[];
}

interface ReviewItem {
  displayOrder: number;
  questionId: string | null;
  questionVersionId: string;
  translations: Array<{ language: string; questionText: string; explanationText?: string | null }>;
  options: Array<{ optionKey: string; translations: Array<{ language: string; text: string }> }>;
  correctOptionKeys: string[];
  selectedOptionKey: string | null;
}

export default function AttemptResultPage() {
  const params = useParams<{ attemptId: string }>();
  const [result, setResult] = useState<ResultPayload | null>(null);
  const [reviewItems, setReviewItems] = useState<ReviewItem[] | null>(null);
  const [loadingReview, setLoadingReview] = useState(false);
  const [reviewFilter, setReviewFilter] = useState<'ALL' | 'CORRECT' | 'INCORRECT' | 'SKIPPED'>('ALL');
  const [bookmarked, setBookmarked] = useState<Record<string, boolean>>({});
  const [error, setError] = useState<string | null>(null);
  const reviewRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    apiFetch<ResultPayload>(`/attempts/${params.attemptId}/result`)
      .then(setResult)
      .catch((err: Error) => setError(err.message));
  }, [params.attemptId]);

  async function loadReview() {
    if (reviewItems) {
      setReviewItems(null);
      return;
    }
    setLoadingReview(true);
    try {
      const data = await apiFetch<{ items: ReviewItem[] }>(
        `/attempts/${params.attemptId}/review`,
      );
      setReviewItems(data.items);
      setTimeout(() => {
        reviewRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load review');
    } finally {
      setLoadingReview(false);
    }
  }

  async function toggleBookmark(questionId: string) {
    const isCurrentlySaved = Boolean(bookmarked[questionId]);
    try {
      if (isCurrentlySaved) {
        await apiFetch(`/student/bookmarks/${questionId}`, { method: 'DELETE' });
        setBookmarked((p) => ({ ...p, [questionId]: false }));
      } else {
        await apiFetch(`/student/bookmarks/${questionId}`, { method: 'POST' });
        setBookmarked((p) => ({ ...p, [questionId]: true }));
      }
    } catch {
      // ignore
    }
  }

  if (error) {
    return (
      <div className="mx-auto max-w-xl rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-800">
        {error}
      </div>
    );
  }

  if (!result) {
    return (
      <div className="mx-auto max-w-xl rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
        Loading result...
      </div>
    );
  }

  const pct = Math.min(100, Math.max(0, Number(result.percentage)));
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (pct / 100) * circumference;

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Trophy className="h-5 w-5 text-amber-500" />
            <h1 className="text-lg font-bold text-slate-900">Examination result</h1>
          </div>
          <span className="flex items-center gap-2">
            <ShareButton
              title={`I scored ${result.score}/${result.maxScore} (${result.accuracy}% accuracy) on Abhyasvaari!`}
            />
            <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
              Evaluated
            </span>
          </span>
        </div>

        <div className="mt-6 flex flex-col items-center gap-6 sm:flex-row">
          <div className="relative flex h-28 w-28 shrink-0 items-center justify-center">
            <svg className="h-28 w-28 -rotate-90" viewBox="0 0 100 100">
              <circle cx="50" cy="50" r={radius} fill="none" stroke="#E2E8F0" strokeWidth="10" />
              <circle
                cx="50"
                cy="50"
                r={radius}
                fill="none"
                stroke="#0867AD"
                strokeWidth="10"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
                strokeLinecap="round"
              />
            </svg>
            <div className="absolute text-center">
              <div className="text-xl font-bold text-slate-900">{result.score}</div>
              <div className="text-[11px] text-slate-500">out of {result.maxScore}</div>
            </div>
          </div>

          <div className="w-full flex-1 space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-500">Accuracy</span>
              <span className="font-semibold text-slate-900">{result.accuracy}%</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Percentage</span>
              <span className="font-semibold text-slate-900">{result.percentage}%</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Rank</span>
              <span className="font-semibold text-slate-900">{result.rank ?? 'Pending'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Time taken</span>
              <span className="font-semibold text-slate-900">
                {Math.max(1, Math.round(result.timeTakenSec / 60))} min
              </span>
            </div>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-3 gap-3">
          <div className="rounded-xl bg-slate-50 p-3 text-center">
            <div className="text-xl font-bold text-emerald-600">{result.correctCount}</div>
            <div className="text-xs text-slate-500">Correct</div>
          </div>
          <div className="rounded-xl bg-slate-50 p-3 text-center">
            <div className="text-xl font-bold text-rose-600">{result.incorrectCount}</div>
            <div className="text-xs text-slate-500">Incorrect</div>
          </div>
          <div className="rounded-xl bg-slate-50 p-3 text-center">
            <div className="text-xl font-bold text-slate-600">{result.unansweredCount}</div>
            <div className="text-xs text-slate-500">Skipped</div>
          </div>
        </div>

        {/* Performance Bar */}
        <div className="mt-6 space-y-2">
          <div className="flex justify-between text-xs font-medium text-slate-600">
            <span>Overall Accuracy</span>
            <span>{result.accuracy}%</span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-[#16A34A]"
              style={{ width: `${Math.min(100, Number(result.accuracy))}%` }}
            />
          </div>
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          <button
            type="button"
            disabled={loadingReview}
            onClick={loadReview}
            className="flex min-h-[44px] flex-1 items-center justify-center rounded-xl bg-[#0867AD] px-4 py-2 text-sm font-semibold text-white hover:bg-[#104A8B] disabled:opacity-60"
          >
            {loadingReview
              ? 'Loading Review...'
              : reviewItems
                ? 'Hide Answer Review'
                : 'Review Answers'}
          </button>
          <Link
            href="/results"
            className="flex min-h-[44px] flex-1 items-center justify-center rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            All Results
          </Link>
        </div>
      </div>

      {result.sectionBreakdown && result.sectionBreakdown.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
          <h2 className="text-base font-bold text-slate-900">
            Section-wise Performance
          </h2>
          <div className="space-y-4">
            {result.sectionBreakdown.map((sec) => {
              const secAcc = Math.min(100, Math.max(0, Number(sec.accuracy)));
              const barColor =
                secAcc >= 75
                  ? 'bg-[#16A34A]'
                  : secAcc >= 50
                    ? 'bg-[#0867AD]'
                    : 'bg-amber-500';
              return (
                <div key={sec.sectionId} className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                    <span className="font-semibold text-slate-900">{sec.title}</span>
                    <div className="flex items-center gap-3 text-xs text-slate-600">
                      <span>
                        Score:{' '}
                        <strong className="text-slate-900">
                          {sec.score}/{sec.maxScore}
                        </strong>
                      </span>
                      <span className="text-emerald-700">{sec.correctCount}✓</span>
                      <span className="text-rose-600">{sec.incorrectCount}✗</span>
                      <span className="text-slate-400">{sec.unansweredCount} skip</span>
                      <span className="font-bold text-slate-900">{sec.accuracy}%</span>
                    </div>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full ${barColor}`}
                      style={{ width: `${secAcc}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {reviewItems && (
        <div ref={reviewRef} className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {(['ALL', 'CORRECT', 'INCORRECT', 'SKIPPED'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setReviewFilter(f)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                  reviewFilter === f
                    ? 'bg-[#0867AD] text-white'
                    : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                {f === 'ALL'
                  ? `All (${reviewItems.length})`
                  : f === 'CORRECT'
                    ? 'Correct'
                    : f === 'INCORRECT'
                      ? 'Incorrect'
                      : 'Skipped'}
              </button>
            ))}
          </div>

          {reviewItems
            .filter((item) => {
              const isCorrect =
                item.selectedOptionKey !== null &&
                item.correctOptionKeys.includes(item.selectedOptionKey);
              if (reviewFilter === 'CORRECT') return isCorrect;
              if (reviewFilter === 'INCORRECT')
                return item.selectedOptionKey !== null && !isCorrect;
              if (reviewFilter === 'SKIPPED') return item.selectedOptionKey === null;
              return true;
            })
            .map((item) => {
              const tr = item.translations[0];
              const isCorrect =
                item.selectedOptionKey !== null &&
                item.correctOptionKeys.includes(item.selectedOptionKey);

            return (
              <div
                key={item.questionVersionId}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="text-xs font-bold text-slate-500">
                    Question {item.displayOrder}
                  </div>
                  <div className="flex items-center gap-2">
                    {item.questionId && (
                      <button
                        type="button"
                        onClick={() => toggleBookmark(item.questionId!)}
                        className={`rounded-lg border px-2.5 py-1 text-xs font-medium ${
                          bookmarked[item.questionId]
                            ? 'border-amber-300 bg-amber-50 text-amber-700'
                            : 'border-slate-200 text-slate-600'
                        }`}
                      >
                        <Bookmark className="inline h-3.5 w-3.5 mr-1" />
                        {bookmarked[item.questionId] ? 'Saved' : 'Save'}
                      </button>
                    )}
                    {isCorrect ? (
                      <span className="flex items-center gap-1 text-xs font-semibold text-emerald-600">
                        <CheckCircle2 className="h-4 w-4" /> Correct
                      </span>
                    ) : (
                      <span className="flex items-center gap-1 text-xs font-semibold text-rose-600">
                        <XCircle className="h-4 w-4" />{' '}
                        {item.selectedOptionKey ? 'Incorrect' : 'Skipped'}
                      </span>
                    )}
                  </div>
                </div>

                <p className="mt-2 font-semibold text-slate-900">
                  {tr?.questionText ?? ''}
                </p>

                <div className="mt-3 space-y-2">
                  {item.options.map((opt) => {
                    const isAns = item.correctOptionKeys.includes(opt.optionKey);
                    const isPicked = item.selectedOptionKey === opt.optionKey;
                    let cls = 'border-slate-200 bg-white text-slate-700';
                    if (isAns) cls = 'border-emerald-400 bg-emerald-50 text-emerald-900 font-medium';
                    else if (isPicked) cls = 'border-rose-400 bg-rose-50 text-rose-900';

                    return (
                      <div key={opt.optionKey} className={`rounded-lg border px-3 py-2 text-sm ${cls}`}>
                        <span className="font-bold mr-2">{opt.optionKey}.</span>
                        {opt.translations[0]?.text ?? ''}
                      </div>
                    );
                  })}
                </div>

                {tr?.explanationText && (
                  <div className="mt-3 rounded-lg bg-slate-50 p-3 text-xs text-slate-700">
                    <span className="font-semibold">Explanation:</span> {tr.explanationText}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
