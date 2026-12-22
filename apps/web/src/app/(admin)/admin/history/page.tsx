'use client';

import { useEffect, useState } from 'react';
import { ChevronDown, ChevronRight, Download, History, RefreshCw } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { ExamInfoPopover } from '@/components/ExamInfoPopover';

interface ExamAttemptStudent {
  id: string;
  status: string;
  submittedAt: string | null;
  studentEmail: string;
  studentName: string | null;
  score: string | number | null;
  maxScore: string | number;
  accuracy: string | number | null;
  correctCount: number | null;
  incorrectCount: number | null;
  unansweredCount: number | null;
}

interface ExamHistoryItem {
  examId: string;
  title: string;
  mode: string;
  durationSeconds: number;
  totalQuestions: number;
  maxMarks: string | number;
  attemptCount: number;
  avgScore: number;
  avgAccuracy: number;
  attempts: ExamAttemptStudent[];
}

interface ExamHistoryPayload {
  totalConducted: number;
  totalExamsConducted: number;
  exams: ExamHistoryItem[];
}

export default function AdminExamHistoryPage() {
  const [data, setData] = useState<ExamHistoryPayload | null>(null);
  const [expandedExamId, setExpandedExamId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function loadHistory() {
    try {
      const res = await apiFetch<ExamHistoryPayload>('/admin/exam-history');
      setData(res);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load exam history');
    }
  }

  function handleExportCsv(ex: ExamHistoryItem) {
    const headers = ['Student Name', 'Student Email', 'Score', 'Max Score', 'Correct', 'Incorrect', 'Accuracy %', 'Status', 'Submitted At'];
    const rows = ex.attempts.map((a) => [
      a.studentName ?? '',
      a.studentEmail,
      a.score ?? '',
      a.maxScore,
      a.correctCount ?? '',
      a.incorrectCount ?? '',
      a.accuracy ?? '',
      a.status,
      a.submittedAt ? new Date(a.submittedAt).toISOString() : '',
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${ex.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-history.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900">
            <History className="h-6 w-6 text-[#4F46E5]" />
            <span>Exam History</span>
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Exam-wise history. Click any exam name to view student attempts and scores.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadHistory()}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>Refresh</span>
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          {error}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="text-xs font-semibold uppercase text-[#4F46E5]">
            Total Exams Conducted
          </div>
          <div className="mt-2 text-3xl font-extrabold text-slate-900">
            {data ? data.totalExamsConducted.toLocaleString() : '—'}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="text-xs font-semibold uppercase text-slate-500">
            Total Student Attempts
          </div>
          <div className="mt-2 text-3xl font-extrabold text-slate-900">
            {data ? data.totalConducted.toLocaleString() : '—'}
          </div>
        </div>
      </div>

      {/* Exam-wise Accordion List */}
      <div className="space-y-3">
        {!data || data.exams.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            No completed exams recorded yet.
          </div>
        ) : (
          data.exams.map((ex) => {
            const isOpen = expandedExamId === ex.examId;
            const uniqueStudents = new Set(ex.attempts.map((a) => a.studentEmail)).size;
            return (
              <div
                key={ex.examId}
                className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
              >
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() =>
                    setExpandedExamId(isOpen ? null : ex.examId)
                  }
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setExpandedExamId(isOpen ? null : ex.examId);
                    }
                  }}
                  className="flex w-full cursor-pointer flex-wrap items-center justify-between gap-4 px-5 py-4 text-left hover:bg-slate-50"
                >
                  <div className="flex items-center gap-3">
                    {isOpen ? (
                      <ChevronDown className="h-5 w-5 text-[#4F46E5]" />
                    ) : (
                      <ChevronRight className="h-5 w-5 text-slate-400" />
                    )}
                    <div>
                      <div className="flex items-center gap-1.5 text-base font-bold text-slate-900">
                        <span>{ex.title}</span>
                        <span onClick={(e) => e.stopPropagation()}>
                          <ExamInfoPopover
                            title={ex.title}
                            mode={ex.mode}
                            durationSeconds={ex.durationSeconds}
                            totalQuestions={ex.totalQuestions}
                            maxMarks={ex.maxMarks}
                          />
                        </span>
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500">
                        {ex.mode} · {ex.totalQuestions} Questions · Max {ex.maxMarks} Marks
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    <span className="rounded-full bg-indigo-50 px-3 py-1 font-semibold text-[#4F46E5]">
                      {ex.attemptCount} Attempt{ex.attemptCount === 1 ? '' : 's'} ({uniqueStudents} Student{uniqueStudents === 1 ? '' : 's'})
                    </span>
                    <span className="font-semibold text-slate-700">
                      Avg Score: {ex.avgScore}
                    </span>
                    <span className="font-semibold text-emerald-700">
                      Avg Accuracy: {ex.avgAccuracy}%
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleExportCsv(ex);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>CSV</span>
                    </button>
                  </div>
                </div>

                {isOpen && (
                  <div className="overflow-x-auto border-t border-slate-100 bg-slate-50/50">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                        <tr>
                          <th className="px-5 py-2.5">Student</th>
                          <th className="px-5 py-2.5">Score</th>
                          <th className="px-5 py-2.5">Correct / Wrong</th>
                          <th className="px-5 py-2.5">Accuracy</th>
                          <th className="px-5 py-2.5">Status</th>
                          <th className="px-5 py-2.5">Submitted</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 bg-white">
                        {ex.attempts.map((a) => (
                          <tr key={a.id}>
                            <td className="px-5 py-3">
                              <div className="font-medium text-slate-900">
                                {a.studentName || a.studentEmail}
                              </div>
                              {a.studentName && (
                                <div className="text-xs text-slate-500">
                                  {a.studentEmail}
                                </div>
                              )}
                            </td>
                            <td className="px-5 py-3 font-semibold">
                              {a.score !== null ? `${a.score} / ${a.maxScore}` : '—'}
                            </td>
                            <td className="px-5 py-3 text-xs font-semibold">
                              {a.correctCount !== null ? (
                                <span>
                                  <span className="text-emerald-600">{a.correctCount}</span>
                                  {' / '}
                                  <span className="text-rose-600">{a.incorrectCount ?? 0}</span>
                                </span>
                              ) : (
                                '—'
                              )}
                            </td>
                            <td className="px-5 py-3 font-medium text-emerald-700">
                              {a.accuracy !== null ? `${a.accuracy}%` : '—'}
                            </td>
                            <td className="px-5 py-3 text-xs font-semibold">
                              {a.status}
                            </td>
                            <td className="px-5 py-3 text-xs text-slate-500">
                              {a.submittedAt
                                ? new Date(a.submittedAt).toLocaleString()
                                : '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
