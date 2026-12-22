'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { AlertCircle, ArrowRight, CheckCircle2, Clock, FileText } from 'lucide-react';
import { apiFetch } from '@/lib/api';

interface SectionSummary {
  id: string;
  title: string;
  questionCount: number;
  marks: number;
  durationSeconds: number | null;
}

interface ExamInstructions {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  mode: string;
  durationSeconds: number;
  totalQuestions: number;
  maxMarks: number;
  passingMarks: number;
  positiveMarks: number;
  negativeMarks: number;
  sections: SectionSummary[];
}

export default function ExamInstructionsPage() {
  const params = useParams<{ examId: string }>();
  const [info, setInfo] = useState<ExamInstructions | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [agreed, setAgreed] = useState(false);

  useEffect(() => {
    apiFetch<ExamInstructions>(`/exams/${params.examId}/instructions`)
      .then(setInfo)
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, [params.examId]);

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
        Loading test instructions...
      </div>
    );
  }

  if (error || !info) {
    return (
      <div className="mx-auto max-w-3xl rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-800">
        <p className="font-semibold">Unable to load exam instructions</p>
        <p className="mt-1">{error ?? 'Exam not found'}</p>
        <Link href="/exams" className="mt-3 inline-block font-semibold underline">
          ← Back to Exams
        </Link>
      </div>
    );
  }

  const totalDurationMins = Math.round(info.durationSeconds / 60);

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <Link href="/exams" className="text-xs font-medium text-[#4F46E5] hover:underline">
        ← Back to Exams
      </Link>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
        <div className="text-center border-b border-slate-100 pb-4">
          <div className="text-xs font-bold uppercase tracking-wider text-amber-700">
            Test Instructions
          </div>
          <h1 className="mt-1 text-2xl font-extrabold text-slate-900">{info.title}</h1>
          {info.description && (
            <p className="mt-1 text-sm text-slate-500">{info.description}</p>
          )}
        </div>

        {/* Summary Badges */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-center">
          <div className="rounded-xl bg-indigo-50/70 p-3">
            <div className="text-xs font-semibold text-slate-500">Questions</div>
            <div className="mt-0.5 text-lg font-bold text-[#4F46E5]">{info.totalQuestions}</div>
          </div>
          <div className="rounded-xl bg-emerald-50/70 p-3">
            <div className="text-xs font-semibold text-slate-500">Total Marks</div>
            <div className="mt-0.5 text-lg font-bold text-emerald-700">{info.maxMarks}</div>
          </div>
          <div className="rounded-xl bg-amber-50/70 p-3">
            <div className="text-xs font-semibold text-slate-500">Duration</div>
            <div className="mt-0.5 text-lg font-bold text-amber-700">{totalDurationMins} min</div>
          </div>
          <div className="rounded-xl bg-rose-50/70 p-3">
            <div className="text-xs font-semibold text-slate-500">Negative</div>
            <div className="mt-0.5 text-lg font-bold text-rose-600">−{info.negativeMarks}</div>
          </div>
        </div>

        {/* Subject / Section Breakdown Table */}
        {info.sections.length > 0 && (
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs font-bold uppercase text-slate-600">
                <tr>
                  <th className="px-4 py-2.5">Subject / Section</th>
                  <th className="px-4 py-2.5 text-center">Questions</th>
                  <th className="px-4 py-2.5 text-center">Marks</th>
                  <th className="px-4 py-2.5 text-center">Duration</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {info.sections.map((s) => (
                  <tr key={s.id}>
                    <td className="px-4 py-2.5 font-medium text-slate-900">{s.title}</td>
                    <td className="px-4 py-2.5 text-center text-slate-700">{s.questionCount}</td>
                    <td className="px-4 py-2.5 text-center text-slate-700">{s.marks}</td>
                    <td className="px-4 py-2.5 text-center text-slate-600">
                      {s.durationSeconds ? `${Math.round(s.durationSeconds / 60)} min` : 'Shared'}
                    </td>
                  </tr>
                ))}
                <tr className="bg-slate-50 font-bold text-slate-900">
                  <td className="px-4 py-2.5">Total</td>
                  <td className="px-4 py-2.5 text-center">{info.totalQuestions}</td>
                  <td className="px-4 py-2.5 text-center">{info.maxMarks}</td>
                  <td className="px-4 py-2.5 text-center">{totalDurationMins} min</td>
                </tr>
              </tbody>
            </table>
          </div>
        )}

        {/* Format & Important Rules */}
        <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-sm text-slate-700">
          <div className="flex items-center gap-2 font-bold text-slate-900">
            <AlertCircle className="h-4 w-4 text-[#4F46E5]" />
            <span>Important Instructions</span>
          </div>
          <ul className="list-disc space-y-1.5 pl-5 text-xs sm:text-sm">
            <li className="flex items-center gap-1.5">
              <FileText className="h-3.5 w-3.5 shrink-0 text-slate-500" />
              <span>
                <strong>Format:</strong> Objective Multiple Choice Questions (MCQ) · Languages: English, Marathi, Hindi
              </span>
            </li>
            <li className="flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
              <span>
                <strong>Marking Scheme:</strong> +{info.positiveMarks} marks for each correct answer, −{info.negativeMarks} marks for each wrong answer.
              </span>
            </li>
            <li className="flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 shrink-0 text-amber-600" />
              <span>
                <strong>Auto-submit:</strong> The test will automatically submit when the countdown timer reaches zero.
              </span>
            </li>
            <li>You can switch between sections freely, mark questions for review, and clear responses at any time.</li>
            <li>If you spot a mistake in a question, click <strong>Report Question</strong> inside the exam screen.</li>
          </ul>
        </div>

        {/* Ready Checkbox & Start Button */}
        <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 p-3 text-sm text-slate-800 hover:bg-slate-50">
          <input
            type="checkbox"
            checked={agreed}
            onChange={(e) => setAgreed(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-[#4F46E5]"
          />
          <span>I have read and understood the instructions above.</span>
        </label>

        <div className="flex justify-end">
          <Link
            href={`/exams/${info.id}/attempt`}
            aria-disabled={!agreed}
            onClick={(e) => {
              if (!agreed) e.preventDefault();
            }}
            className={`inline-flex min-h-[46px] items-center gap-2 rounded-xl px-6 py-2.5 text-sm font-bold text-white transition-colors ${
              agreed
                ? 'bg-[#4F46E5] hover:bg-[#4338CA]'
                : 'cursor-not-allowed bg-slate-300'
            }`}
          >
            <span>Start Exam</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
