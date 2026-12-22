'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Bookmark, CheckCircle2, Play, RotateCcw, Trash2 } from 'lucide-react';
import { apiFetch, getAuthToken } from '@/lib/api';

interface OptionEntry {
  optionKey: string;
  translations: Array<{ text: string }>;
}

interface BookmarkItem {
  questionId: string;
  question: {
    versions: Array<{
      translations: Array<{ questionText: string; explanationText?: string | null }>;
      options?: OptionEntry[];
      correctOptions?: Array<{ optionKey: string }>;
    }>;
  };
}

interface MistakeItem {
  id: string;
  questionId: string;
  incorrectCount: number;
  question: {
    versions: Array<{
      translations: Array<{ questionText: string; explanationText?: string | null }>;
      options?: OptionEntry[];
      correctOptions: Array<{ optionKey: string }>;
    }>;
  };
}

interface QuizQuestion {
  id: string;
  questionText: string;
  explanationText?: string | null;
  options: OptionEntry[];
  correctKeys: string[];
}

export default function StudyPage() {
  const [tab, setTab] = useState<'bookmarks' | 'mistakes'>('bookmarks');
  const [bookmarks, setBookmarks] = useState<BookmarkItem[]>([]);
  const [mistakes, setMistakes] = useState<MistakeItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [authRequired, setAuthRequired] = useState(false);

  // Interactive Practice Quiz state
  const [quizItems, setQuizItems] = useState<QuizQuestion[] | null>(null);
  const [quizTitle, setQuizTitle] = useState('');
  const [quizIdx, setQuizIdx] = useState(0);
  const [quizChoice, setQuizChoice] = useState<string | null>(null);
  const [quizScore, setQuizScore] = useState(0);
  const [quizDone, setQuizDone] = useState(false);

  async function loadStudy() {
    if (!getAuthToken()) {
      setAuthRequired(true);
      setLoading(false);
      return;
    }
    try {
      const [b, m] = await Promise.all([
        apiFetch<BookmarkItem[]>('/student/bookmarks'),
        apiFetch<MistakeItem[]>('/student/mistakes'),
      ]);
      setBookmarks(b);
      setMistakes(m);
      setAuthRequired(false);
    } catch {
      setAuthRequired(true);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadStudy();
  }, []);

  async function removeBookmark(questionId: string) {
    await apiFetch(`/student/bookmarks/${questionId}`, { method: 'DELETE' });
    setBookmarks((prev) => prev.filter((b) => b.questionId !== questionId));
  }

  async function markMastered(id: string) {
    await apiFetch(`/student/mistakes/${id}/master`, { method: 'POST' });
    setMistakes((prev) => prev.filter((m) => m.id !== id));
  }

  function startQuiz(source: 'bookmarks' | 'mistakes') {
    const items: QuizQuestion[] =
      source === 'bookmarks'
        ? bookmarks
            .map((b): QuizQuestion | null => {
              const v = b.question.versions[0];
              const tr = v?.translations[0];
              if (!v?.options?.length) return null;
              return {
                id: b.questionId,
                questionText: tr?.questionText ?? 'Question',
                explanationText: tr?.explanationText ?? null,
                options: v.options,
                correctKeys: v.correctOptions?.map((c) => c.optionKey) ?? [],
              };
            })
            .filter((x): x is QuizQuestion => x !== null)
        : mistakes
            .map((m): QuizQuestion | null => {
              const v = m.question.versions[0];
              const tr = v?.translations[0];
              if (!v?.options?.length) return null;
              return {
                id: m.id,
                questionText: tr?.questionText ?? 'Question',
                explanationText: tr?.explanationText ?? null,
                options: v.options,
                correctKeys: v.correctOptions.map((c) => c.optionKey),
              };
            })
            .filter((x): x is QuizQuestion => x !== null);

    if (items.length === 0) return;
    setQuizTitle(source === 'bookmarks' ? 'Bookmarks Practice Quiz' : 'Mistake Notebook Quiz');
    setQuizItems(items);
    setQuizIdx(0);
    setQuizChoice(null);
    setQuizScore(0);
    setQuizDone(false);
  }

  function handleQuizAnswer(key: string) {
    if (quizChoice || !quizItems) return;
    setQuizChoice(key);
    if (quizItems[quizIdx]?.correctKeys.includes(key)) {
      setQuizScore((s) => s + 1);
    }
  }

  function handleQuizNext() {
    if (!quizItems) return;
    if (quizIdx < quizItems.length - 1) {
      setQuizIdx((i) => i + 1);
      setQuizChoice(null);
    } else {
      setQuizDone(true);
    }
  }

  if (quizItems) {
    const cur = quizItems[quizIdx];
    return (
      <div className="mx-auto max-w-2xl space-y-5">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-bold text-slate-900">{quizTitle}</h1>
          <button
            type="button"
            onClick={() => setQuizItems(null)}
            className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Exit Quiz
          </button>
        </div>

        {quizDone ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm space-y-4">
            <div className="text-xs font-bold uppercase tracking-wider text-[#4F46E5]">
              Quiz Complete
            </div>
            <div className="text-4xl font-extrabold text-slate-900">
              {quizScore} / {quizItems.length}
            </div>
            <div className="text-sm text-slate-600">
              Accuracy: {Math.round((quizScore / quizItems.length) * 100)}%
            </div>
            <div className="flex justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setQuizIdx(0);
                  setQuizChoice(null);
                  setQuizScore(0);
                  setQuizDone(false);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#4F46E5] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#4338CA]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Retry Quiz</span>
              </button>
              <button
                type="button"
                onClick={() => setQuizItems(null)}
                className="rounded-xl border border-slate-300 px-5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Back to Study
              </button>
            </div>
          </div>
        ) : cur ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
              <span>
                Question {quizIdx + 1} of {quizItems.length}
              </span>
              <span className="text-emerald-700">Score: {quizScore}</span>
            </div>

            <p className="text-base font-bold text-slate-900 sm:text-lg">{cur.questionText}</p>

            <div className="grid gap-2.5 sm:grid-cols-2">
              {cur.options.map((opt) => {
                const picked = quizChoice === opt.optionKey;
                const isCorrect = cur.correctKeys.includes(opt.optionKey);
                let cls = 'border-slate-200 bg-slate-50/60 text-slate-800 hover:border-indigo-300';
                if (quizChoice) {
                  if (isCorrect) cls = 'border-emerald-400 bg-emerald-50 font-semibold text-emerald-800';
                  else if (picked) cls = 'border-rose-400 bg-rose-50 font-semibold text-rose-800';
                  else cls = 'border-slate-200 bg-white text-slate-400';
                }
                return (
                  <button
                    key={opt.optionKey}
                    type="button"
                    onClick={() => handleQuizAnswer(opt.optionKey)}
                    className={`flex min-h-[46px] items-center gap-2.5 rounded-xl border px-4 py-2 text-left text-sm transition-colors ${cls}`}
                  >
                    <span className="font-bold">{opt.optionKey}.</span>
                    <span>{opt.translations[0]?.text ?? ''}</span>
                  </button>
                );
              })}
            </div>

            {quizChoice && (
              <div
                className={`rounded-xl p-3 text-xs ${
                  cur.correctKeys.includes(quizChoice)
                    ? 'bg-emerald-50 text-emerald-800'
                    : 'bg-rose-50 text-rose-800'
                }`}
              >
                <div className="font-bold">
                  {cur.correctKeys.includes(quizChoice)
                    ? '✓ Correct Answer!'
                    : `✗ Incorrect — Correct answer is ${cur.correctKeys.join(', ')}.`}
                </div>
                {cur.explanationText && <p className="mt-1 opacity-90">{cur.explanationText}</p>}
              </div>
            )}

            <div className="flex justify-end pt-2">
              <button
                type="button"
                disabled={!quizChoice}
                onClick={handleQuizNext}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#4F46E5] px-5 py-2 text-xs font-bold text-white hover:bg-[#4338CA] disabled:opacity-40"
              >
                <span>{quizIdx < quizItems.length - 1 ? 'Next Question' : 'See Score'}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-slate-900">Study &amp; Revision</h1>
        <Link
          href="/study/materials"
          className="rounded-xl bg-[#EEF2FF] px-4 py-2 text-xs font-semibold text-[#4F46E5] hover:bg-indigo-100"
        >
          Open Study Materials →
        </Link>
      </div>

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
          Loading your revision items...
        </div>
      ) : authRequired ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
          <Link href="/login" className="font-semibold text-[#4F46E5] underline">
            Sign in
          </Link>{' '}
          to view your saved bookmarks and mistake notebook.
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex w-full max-w-md gap-2 rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setTab('bookmarks')}
                className={`flex-1 rounded-lg py-2 text-xs font-semibold ${
                  tab === 'bookmarks' ? 'bg-white text-[#4F46E5] shadow-xs' : 'text-slate-600'
                }`}
              >
                Saved Bookmarks ({bookmarks.length})
              </button>
              <button
                type="button"
                onClick={() => setTab('mistakes')}
                className={`flex-1 rounded-lg py-2 text-xs font-semibold ${
                  tab === 'mistakes' ? 'bg-white text-[#4F46E5] shadow-xs' : 'text-slate-600'
                }`}
              >
                Mistake Notebook ({mistakes.length})
              </button>
            </div>

            {((tab === 'bookmarks' && bookmarks.length > 0) ||
              (tab === 'mistakes' && mistakes.length > 0)) && (
              <button
                type="button"
                onClick={() => startQuiz(tab)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#4F46E5] px-4 py-2 text-xs font-bold text-white hover:bg-[#4338CA]"
              >
                <Play className="h-3.5 w-3.5" />
                <span>
                  Practice {tab === 'bookmarks' ? 'Bookmarks' : 'Mistakes'} Quiz
                </span>
              </button>
            )}
          </div>

          {tab === 'bookmarks' ? (
            bookmarks.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
                No bookmarked questions yet. Save questions during Answer Review!
              </div>
            ) : (
              <div className="space-y-3">
                {bookmarks.map((b) => {
                  const v = b.question.versions[0];
                  const tr = v?.translations[0];
                  const correctKeys = v?.correctOptions?.map((c) => c.optionKey) ?? [];
                  return (
                    <div key={b.questionId} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-2 text-xs font-semibold text-[#4F46E5]">
                          <Bookmark className="h-4 w-4" />
                          <span>Saved Question</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => void removeBookmark(b.questionId)}
                          className="text-rose-600 hover:text-rose-800"
                          title="Remove bookmark"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      <p className="mt-2 font-semibold text-slate-900">
                        {tr?.questionText ?? 'Question'}
                      </p>
                      {v?.options && v.options.length > 0 && (
                        <div className="mt-3 grid gap-1.5 sm:grid-cols-2">
                          {v.options.map((opt) => {
                            const isCorrect = correctKeys.includes(opt.optionKey);
                            return (
                              <div
                                key={opt.optionKey}
                                className={`rounded-lg border px-3 py-1.5 text-xs ${
                                  isCorrect
                                    ? 'border-emerald-300 bg-emerald-50 font-semibold text-emerald-800'
                                    : 'border-slate-200 text-slate-700'
                                }`}
                              >
                                <span className="font-bold">{opt.optionKey}.</span>{' '}
                                {opt.translations[0]?.text ?? ''}
                              </div>
                            );
                          })}
                        </div>
                      )}
                      {tr?.explanationText && (
                        <p className="mt-3 rounded-lg bg-slate-50 p-2.5 text-xs text-slate-600">
                          <strong>Explanation:</strong> {tr.explanationText}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )
          ) : mistakes.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
              Your mistake notebook is clean! Incorrect answers from exams are automatically added here.
            </div>
          ) : (
            <div className="space-y-3">
              {mistakes.map((m) => {
                const v = m.question.versions[0];
                const tr = v?.translations[0];
                const correctKeys = v?.correctOptions.map((c) => c.optionKey) ?? [];
                return (
                  <div key={m.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700">
                        Missed {m.incorrectCount}x
                      </span>
                      <button
                        type="button"
                        onClick={() => void markMastered(m.id)}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Mark Mastered</span>
                      </button>
                    </div>
                    <p className="mt-2 font-semibold text-slate-900">
                      {tr?.questionText ?? 'Question'}
                    </p>
                    {v?.options && v.options.length > 0 ? (
                      <div className="mt-3 grid gap-1.5 sm:grid-cols-2">
                        {v.options.map((opt) => {
                          const isCorrect = correctKeys.includes(opt.optionKey);
                          return (
                            <div
                              key={opt.optionKey}
                              className={`rounded-lg border px-3 py-1.5 text-xs ${
                                isCorrect
                                  ? 'border-emerald-300 bg-emerald-50 font-semibold text-emerald-800'
                                  : 'border-slate-200 text-slate-700'
                              }`}
                            >
                              <span className="font-bold">{opt.optionKey}.</span>{' '}
                              {opt.translations[0]?.text ?? ''}
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="mt-2 text-xs font-medium text-emerald-700">
                        Correct Option: {correctKeys.join(', ')}
                      </div>
                    )}
                    {tr?.explanationText && (
                      <p className="mt-3 rounded-lg bg-slate-50 p-2.5 text-xs text-slate-600">
                        <strong>Explanation:</strong> {tr.explanationText}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
