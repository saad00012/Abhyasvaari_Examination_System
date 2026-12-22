'use client';

import { useEffect, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { AlertTriangle, Bookmark, Clock } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { clearLocalAttemptAnswers, saveLocalAnswer } from '@/lib/offline-queue';

interface QuestionTranslation {
  language: string;
  questionText: string;
}

interface OptionItem {
  optionKey: string;
  translations: Array<{ language: string; text: string }>;
}

interface ExamSectionItem {
  id: string;
  title: string;
  displayOrder: number;
  durationSeconds: number | null;
}

interface AttemptQuestionItem {
  displayOrder: number;
  questionVersionId: string;
  sectionId?: string | null;
  question: {
    id: string;
    question?: {
      defaultMarks: string | number;
      negativeMarks: string | number;
    };
    translations: QuestionTranslation[];
    options: OptionItem[];
  } | null;
}

interface AttemptAnswerState {
  selectedOptionKey: string | null;
  isMarkedForReview: boolean;
}

interface AttemptPayload {
  attemptId: string;
  remainingSeconds: number;
  sections?: ExamSectionItem[];
  questions: AttemptQuestionItem[];
  answers: Array<{
    questionVersionId: string;
    selectedOptionKey: string | null;
    isMarkedForReview: boolean;
  }>;
}

export default function ExamAttemptPage() {
  const params = useParams<{ examId: string }>();
  const router = useRouter();
  const [attempt, setAttempt] = useState<AttemptPayload | null>(null);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [lang, setLang] = useState<'en' | 'mr' | 'hi'>('en');
  const [answers, setAnswers] = useState<Record<string, AttemptAnswerState>>({});
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [activeSectionIdx, setActiveSectionIdx] = useState(0);
  const [sectionTimers, setSectionTimers] = useState<Record<string, number>>({});
  const [visitedIds, setVisitedIds] = useState<Set<string>>(new Set());
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [reportStatus, setReportStatus] = useState<string | null>(null);
  const [reporting, setReporting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const seqRef = useRef(0);
  const autoSubmittedRef = useRef(false);

  useEffect(() => {
    apiFetch<AttemptPayload>(`/exams/${params.examId}/start`, { method: 'POST' })
      .then((data) => {
        setAttempt(data);
        setSecondsLeft(data.remainingSeconds);
        const initTimers: Record<string, number> = {};
        for (const sec of data.sections ?? []) {
          if (sec.durationSeconds && sec.durationSeconds > 0) {
            initTimers[sec.id] = sec.durationSeconds;
          }
        }
        setSectionTimers(initTimers);
        const initial: Record<string, AttemptAnswerState> = {};
        for (const a of data.answers) {
          initial[a.questionVersionId] = {
            selectedOptionKey: a.selectedOptionKey,
            isMarkedForReview: a.isMarkedForReview,
          };
        }
        setAnswers(initial);
      })
      .catch((err: Error) => setError(err.message));
  }, [params.examId]);

  useEffect(() => {
    if (!attempt) return;
    const sections = attempt.sections ?? [];
    const hasSecTimers = sections.some((s) => Boolean(s.durationSeconds));

    if (!hasSecTimers && secondsLeft <= 0) {
      if (!autoSubmittedRef.current && !submitting) {
        autoSubmittedRef.current = true;
        void handleSubmit();
      }
      return;
    }
    const timer = setInterval(() => {
      setSecondsLeft((s) => Math.max(0, s - 1));
      const activeSec = sections[activeSectionIdx];
      if (hasSecTimers && activeSec && activeSec.durationSeconds) {
        setSectionTimers((prev) => {
          const cur = prev[activeSec.id] ?? activeSec.durationSeconds ?? 0;
          if (cur <= 1) {
            const updated = { ...prev, [activeSec.id]: 0 };
            const nextAvailableIdx = sections.findIndex(
              (s, i) => i !== activeSectionIdx && (!s.durationSeconds || (updated[s.id] ?? s.durationSeconds) > 0),
            );
            if (nextAvailableIdx >= 0) {
              setActiveSectionIdx(nextAvailableIdx);
              setCurrentIdx(0);
            } else if (!autoSubmittedRef.current && !submitting) {
              autoSubmittedRef.current = true;
              void handleSubmit();
            }
            return updated;
          }
          return { ...prev, [activeSec.id]: cur - 1 };
        });
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [attempt, secondsLeft, submitting, activeSectionIdx]);

  async function syncAnswer(
    questionVersionId: string,
    selectedOptionKey: string | null,
    isMarkedForReview: boolean,
  ) {
    if (!attempt) return;
    setAnswers((prev) => ({
      ...prev,
      [questionVersionId]: { selectedOptionKey, isMarkedForReview },
    }));
    void saveLocalAnswer(
      attempt.attemptId,
      questionVersionId,
      selectedOptionKey,
      isMarkedForReview,
    );
    seqRef.current += 1;
    try {
      await apiFetch(`/attempts/${attempt.attemptId}/answers`, {
        method: 'PUT',
        body: JSON.stringify({
          questionVersionId,
          selectedOptionKey,
          isMarkedForReview,
          sequenceNumber: seqRef.current,
          timeSpentSeconds: 0,
        }),
      });
    } catch {
      // Queued state stays in memory/local state
    }
  }

  async function handleSubmit() {
    if (!attempt || submitting) return;
    setSubmitting(true);
    try {
      await apiFetch(`/attempts/${attempt.attemptId}/submit`, { method: 'POST' });
      void clearLocalAttemptAnswers(attempt.attemptId);
      window.location.assign(`/results/${attempt.attemptId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Submission failed');
      setSubmitting(false);
    }
  }

  async function handleReportSubmit(questionId: string, e: React.FormEvent) {
    e.preventDefault();
    if (!reportReason.trim()) return;
    setReporting(true);
    setReportStatus(null);
    try {
      await apiFetch('/reports/questions', {
        method: 'POST',
        body: JSON.stringify({ questionId, reason: reportReason.trim() }),
      });
      setReportStatus('Thank you! Question reported for review.');
      setReportReason('');
      setTimeout(() => {
        setReportOpen(false);
        setReportStatus(null);
      }, 1200);
    } catch (err) {
      setReportStatus(err instanceof Error ? err.message : 'Failed to report question');
    } finally {
      setReporting(false);
    }
  }

  if (error) {
    return (
      <div className="mx-auto max-w-xl rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
        <p className="font-semibold">Unable to start exam</p>
        <p className="mt-1">{error}</p>
        <Link href="/login" className="mt-3 inline-block font-medium text-[#0867AD] underline">
          Sign in to attempt this exam
        </Link>
      </div>
    );
  }

  if (!attempt || attempt.questions.length === 0) {
    return (
      <div className="mx-auto max-w-xl rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
        Loading exam engine...
      </div>
    );
  }

  const sections = attempt.sections ?? [];
  const activeSection = sections[activeSectionIdx] ?? null;
  const hasSectionTimers = sections.some((s) => Boolean(s.durationSeconds));
  const activeSectionSecondsLeft =
    activeSection && activeSection.durationSeconds
      ? (sectionTimers[activeSection.id] ?? activeSection.durationSeconds)
      : null;

  const visibleQuestions = activeSection
    ? attempt.questions.filter((q) => q.sectionId === activeSection.id)
    : attempt.questions;
  const safeIdx = Math.min(currentIdx, Math.max(0, visibleQuestions.length - 1));
  const currentQ = visibleQuestions[safeIdx];
  if (!currentQ?.question) return null;

  const qvId = currentQ.questionVersionId;
  if (!visitedIds.has(qvId)) {
    setTimeout(() => {
      setVisitedIds((prev) => {
        if (prev.has(qvId)) return prev;
        const next = new Set(prev);
        next.add(qvId);
        return next;
      });
    }, 0);
  }
  const currentAns = answers[qvId] ?? { selectedOptionKey: null, isMarkedForReview: false };
  const answeredCount = Object.values(answers).filter((a) => Boolean(a.selectedOptionKey)).length;
  const markedCount = Object.values(answers).filter((a) => a.isMarkedForReview).length;
  const unansweredCount = attempt.questions.length - answeredCount;
  const posMarks = Number(currentQ.question.question?.defaultMarks ?? 2);
  const negMarks = Number(currentQ.question.question?.negativeMarks ?? 0.5);

  const qText =
    currentQ.question.translations.find((t) => t.language === lang)?.questionText ??
    currentQ.question.translations[0]?.questionText ??
    '';

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  function selectSection(idx: number) {
    const sec = sections[idx];
    if (!sec) return;
    if (sec.durationSeconds && (sectionTimers[sec.id] ?? sec.durationSeconds) <= 0) {
      return; // Section time already expired
    }
    setActiveSectionIdx(idx);
    setCurrentIdx(0);
  }

  function handleNextSection() {
    if (activeSectionIdx >= sections.length - 1) return;
    const nextIdx = activeSectionIdx + 1;
    setActiveSectionIdx(nextIdx);
    setCurrentIdx(0);
  }

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      {/* Header & Timer */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div>
          <div className="text-sm font-bold text-slate-900">
            Question {safeIdx + 1} of {visibleQuestions.length}
          </div>
          <div className="text-xs text-slate-500">
            {answeredCount} of {attempt.questions.length} answered
            {activeSection ? ` · Section: ${activeSection.title}` : ''}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={lang}
            onChange={(e) => setLang(e.target.value as 'en' | 'mr' | 'hi')}
            className="rounded-lg border border-slate-200 px-2 py-1 text-xs font-medium"
          >
            <option value="en">EN</option>
            <option value="mr">MR</option>
            <option value="hi">HI</option>
          </select>
          {activeSectionSecondsLeft !== null && activeSection ? (
            <div className="flex items-center gap-1.5 rounded-lg bg-rose-50 px-3 py-1.5 text-sm font-bold text-rose-600">
              <Clock className="h-4 w-4" />
              <span>{activeSection.title}:</span>
              <span>
                {String(Math.floor(activeSectionSecondsLeft / 60)).padStart(2, '0')}:
                {String(activeSectionSecondsLeft % 60).padStart(2, '0')}
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 rounded-lg bg-rose-50 px-3 py-1.5 text-sm font-bold text-rose-600">
              <Clock className="h-4 w-4" />
              <span>
                {mins}:{secs}
              </span>
            </div>
          )}
          <button
            type="button"
            disabled={submitting}
            onClick={() => setShowConfirm(true)}
            className="rounded-lg bg-[#16A34A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
          >
            {submitting ? 'Submitting...' : 'Submit'}
          </button>
        </div>
      </div>

      {/* Section Tabs (only shown when exam has sections) */}
      {sections.length > 0 && (
        <div className="flex gap-2 overflow-x-auto rounded-xl border border-slate-200 bg-white p-2.5 shadow-xs">
          {sections.map((sec, idx) => {
            const isActive = idx === activeSectionIdx;
            const secQs = attempt.questions.filter((q) => q.sectionId === sec.id);
            const secAnswered = secQs.filter((q) =>
              Boolean(answers[q.questionVersionId]?.selectedOptionKey),
            ).length;
            const secRemaining = sec.durationSeconds
              ? (sectionTimers[sec.id] ?? sec.durationSeconds)
              : null;
            const isExpired = secRemaining !== null && secRemaining <= 0;
            return (
              <button
                key={sec.id}
                type="button"
                disabled={isExpired}
                onClick={() => selectSection(idx)}
                className={`shrink-0 whitespace-nowrap rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                  isActive
                    ? 'bg-[#1D4ED8] text-white shadow-xs'
                    : isExpired
                      ? 'bg-slate-100 text-slate-400 line-through'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {sec.title} ({secAnswered}/{secQs.length})
                {secRemaining !== null
                  ? ` · ${String(Math.floor(secRemaining / 60)).padStart(2, '0')}:${String(secRemaining % 60).padStart(2, '0')}`
                  : ''}
              </button>
            );
          })}
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 md:grid-cols-12 md:items-start">
        {/* Left 8 Cols on Desktop: Question & Controls */}
        <div className="space-y-4 md:col-span-8">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex items-center gap-2 text-xs font-semibold">
              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-emerald-700">
                +{posMarks} marks
              </span>
              <span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-rose-600">
                -{negMarks} marks
              </span>
            </div>

            <p className="mt-4 text-base font-semibold leading-relaxed text-slate-900 sm:text-lg">
              {qText}
            </p>

            <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
              {currentQ.question.options.map((opt) => {
                const optText =
                  opt.translations.find((t) => t.language === lang)?.text ??
                  opt.translations[0]?.text ??
                  '';
                const selected = currentAns.selectedOptionKey === opt.optionKey;
                return (
                  <button
                    key={opt.optionKey}
                    type="button"
                    onClick={() => syncAnswer(qvId, opt.optionKey, currentAns.isMarkedForReview)}
                    className={`flex min-h-[48px] w-full items-center gap-3 rounded-xl border px-4 py-3 text-left text-sm transition-colors ${
                      selected
                        ? 'border-[#4F46E5] bg-indigo-50 font-medium text-[#4338CA]'
                        : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50'
                    }`}
                  >
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                        selected
                          ? 'bg-[#4F46E5] text-white'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {opt.optionKey}
                    </span>
                    <span>{optText}</span>
                  </button>
                );
              })}
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  setReportStatus(null);
                  setReportOpen(true);
                }}
                className="inline-flex items-center gap-1 text-xs font-medium text-rose-600 hover:text-rose-700"
              >
                <AlertTriangle className="h-3.5 w-3.5" />
                <span>Report Question</span>
              </button>
            </div>

            <div className="mt-3 flex items-center gap-3 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() =>
                  syncAnswer(qvId, currentAns.selectedOptionKey, !currentAns.isMarkedForReview)
                }
                className={`flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border text-sm font-medium ${
                  currentAns.isMarkedForReview
                    ? 'border-purple-400 bg-purple-50 text-purple-700'
                    : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Bookmark className="h-4 w-4" />
                <span>{currentAns.isMarkedForReview ? 'Marked' : 'Mark for review'}</span>
              </button>
              <button
                type="button"
                onClick={() => syncAnswer(qvId, null, currentAns.isMarkedForReview)}
                className="min-h-[44px] rounded-xl border border-slate-200 px-4 text-sm font-medium text-slate-600 hover:bg-slate-50"
              >
                Clear
              </button>
            </div>
          </div>

          {/* Bottom Controls */}
          <div className="flex gap-3">
            <button
              type="button"
              disabled={safeIdx === 0}
              onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
              className="min-h-[44px] flex-1 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 disabled:opacity-40"
            >
              Previous
            </button>
            {safeIdx < visibleQuestions.length - 1 ? (
              <button
                type="button"
                onClick={() => setCurrentIdx((i) => i + 1)}
                className="min-h-[44px] flex-1 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
              >
                Save &amp; Next
              </button>
            ) : sections.length > 0 && activeSectionIdx < sections.length - 1 ? (
              <button
                type="button"
                onClick={handleNextSection}
                className="min-h-[44px] flex-1 rounded-xl bg-[#4F46E5] px-4 py-2 text-sm font-semibold text-white hover:bg-[#4338CA]"
              >
                Next Section ({sections[activeSectionIdx + 1]?.title}) →
              </button>
            ) : (
              <button
                type="button"
                disabled={submitting}
                onClick={() => setShowConfirm(true)}
                className="min-h-[44px] flex-1 rounded-xl bg-[#16A34A] px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                {submitting ? 'Submitting...' : 'Submit Exam'}
              </button>
            )}
          </div>
        </div>

        {/* Right 4 Cols on Desktop: Sticky Question Palette + Submit */}
        <aside className="space-y-4 md:sticky md:top-24 md:col-span-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
              {activeSection ? `${activeSection.title} Palette` : 'Question Palette'}
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {visibleQuestions.map((q, idx) => {
                const st = answers[q.questionVersionId];
                const isCurrent = idx === safeIdx;
                const isAnswered = Boolean(st?.selectedOptionKey);
                const isReview = Boolean(st?.isMarkedForReview);
                const isVisited = visitedIds.has(q.questionVersionId) || isCurrent;

                let cls = 'bg-slate-200 text-slate-700'; // Not Visited
                if (isReview) cls = 'bg-amber-500 text-white';
                else if (isAnswered) cls = 'bg-emerald-500 text-white';
                else if (isVisited) cls = 'border border-slate-300 bg-white text-slate-700';

                return (
                  <button
                    key={q.questionVersionId}
                    type="button"
                    onClick={() => setCurrentIdx(idx)}
                    className={`h-9 w-9 rounded-lg text-xs font-bold transition-colors ${cls} ${
                      isCurrent ? 'ring-2 ring-[#4F46E5] ring-offset-1' : ''
                    }`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>

            {/* 4-State Status Legend */}
            <div className="mt-4 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3 text-[11px] text-slate-600">
              <div className="flex items-center gap-1.5">
                <span className="h-3.5 w-3.5 rounded bg-slate-200" />
                <span>Not Visited</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="h-3.5 w-3.5 rounded border border-slate-300 bg-white" />
                <span>Not Answered</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="h-3.5 w-3.5 rounded bg-emerald-500" />
                <span>Answered</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="h-3.5 w-3.5 rounded bg-amber-500" />
                <span>Marked Review</span>
              </div>
            </div>
            <button
              type="button"
              disabled={submitting}
              onClick={() => setShowConfirm(true)}
              className="mt-5 hidden min-h-[44px] w-full rounded-xl bg-[#16A34A] px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60 lg:block"
            >
              {submitting ? 'Submitting...' : 'Submit Exam'}
            </button>
          </div>
        </aside>
      </div>

      {reportOpen && currentQ?.question?.id && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="text-lg font-bold text-slate-900">Report Question</h2>
            <p className="mt-1 text-xs text-slate-500">
              Let the admin know if there is a typo, wrong option, or unclear question.
            </p>
            <form
              onSubmit={(e) => void handleReportSubmit(currentQ.question!.id, e)}
              className="mt-4 space-y-3"
            >
              <textarea
                required
                rows={3}
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                placeholder="Describe the issue..."
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              {reportStatus && (
                <div className="rounded-lg bg-emerald-50 p-2.5 text-xs font-medium text-emerald-700">
                  {reportStatus}
                </div>
              )}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReportOpen(false)}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={reporting}
                  className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
                >
                  {reporting ? 'Sending...' : 'Submit Report'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="text-lg font-bold text-slate-900">Submit Examination?</h2>
            <p className="mt-1 text-xs text-slate-500">
              Review your attempt summary before final submission.
            </p>
            <div className="mt-4 grid grid-cols-3 gap-3 text-center text-xs">
              <div className="rounded-xl bg-emerald-50 p-3">
                <div className="text-lg font-bold text-emerald-700">{answeredCount}</div>
                <div className="text-slate-600">Answered</div>
              </div>
              <div className="rounded-xl bg-slate-100 p-3">
                <div className="text-lg font-bold text-slate-700">{unansweredCount}</div>
                <div className="text-slate-600">Unanswered</div>
              </div>
              <div className="rounded-xl bg-purple-50 p-3">
                <div className="text-lg font-bold text-purple-700">{markedCount}</div>
                <div className="text-slate-600">Marked</div>
              </div>
            </div>
            <div className="mt-5 flex gap-3">
              <button
                type="button"
                onClick={() => setShowConfirm(false)}
                className="min-h-[44px] flex-1 rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700"
              >
                Continue Exam
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleSubmit}
                className="min-h-[44px] flex-1 rounded-xl bg-[#16A34A] px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
              >
                {submitting ? 'Submitting...' : 'Confirm Submit'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
