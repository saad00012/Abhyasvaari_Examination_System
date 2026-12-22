'use client';

import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  Printer,
} from 'lucide-react';
import { apiFetch, getAuthToken } from '@/lib/api';

interface StudyProgressResponse {
  readMaterialIds: string[];
  streakDays: number;
  lastReadDate: string | null;
}
import { ShareButton } from '@/components/ShareButton';
import { parseRichNote, RichNoteRenderer } from '@/components/RichNoteRenderer';

interface MaterialDetail {
  id: string;
  title: string;
  description: string | null;
  materialType: string;
  createdAt: string;
  folder: { id: string; name: string } | null;
  versions: Array<{ externalUrl: string | null; storageKey: string }>;
}

interface NavSibling {
  id: string;
  title: string;
  materialType: string;
}

interface PracticeMcq {
  id: string;
  questionText: string;
  explanationText: string | null;
  correctOptionKey: string;
  options: Array<{ optionKey: string; text: string }>;
}

interface MaterialResponse {
  material: MaterialDetail;
  prev: NavSibling | null;
  next: NavSibling | null;
  practiceQuestions: PracticeMcq[];
}

const READ_STORAGE_KEY = 'examprep_read_materials';

export default function StudyMaterialReaderPage() {
  const params = useParams<{ id: string }>();
  const [data, setData] = useState<MaterialResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isRead, setIsRead] = useState(false);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, string>>({});

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(READ_STORAGE_KEY);
      if (saved) {
        setIsRead((JSON.parse(saved) as string[]).includes(params.id));
      }
    } catch {
      // ignore
    }
    if (getAuthToken()) {
      apiFetch<StudyProgressResponse>('/student/study-progress')
        .then((res) => {
          setIsRead(res.readMaterialIds.includes(params.id));
          try {
            window.localStorage.setItem(
              READ_STORAGE_KEY,
              JSON.stringify(res.readMaterialIds),
            );
          } catch {
            // ignore
          }
        })
        .catch(() => {
          // keep localStorage fallback
        });
    }
    apiFetch<MaterialResponse>(`/content/materials/${params.id}`)
      .then(setData)
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, [params.id]);

  function toggleRead() {
    try {
      const saved = window.localStorage.getItem(READ_STORAGE_KEY);
      const set = new Set<string>(saved ? (JSON.parse(saved) as string[]) : []);
      if (set.has(params.id)) set.delete(params.id);
      else set.add(params.id);
      window.localStorage.setItem(READ_STORAGE_KEY, JSON.stringify(Array.from(set)));
      setIsRead(set.has(params.id));
    } catch {
      // ignore
    }
    if (getAuthToken()) {
      apiFetch<StudyProgressResponse>('/student/study-progress/toggle', {
        method: 'POST',
        body: JSON.stringify({ materialId: params.id }),
      })
        .then((res) => {
          setIsRead(res.readMaterialIds.includes(params.id));
          try {
            window.localStorage.setItem(
              READ_STORAGE_KEY,
              JSON.stringify(res.readMaterialIds),
            );
          } catch {
            // ignore
          }
        })
        .catch(() => {
          // keep optimistic state
        });
    }
  }

  const parsedBlocks = useMemo(
    () => parseRichNote(data?.material.description ?? ''),
    [data?.material.description],
  );

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl rounded-2xl border border-slate-200 bg-white p-8 text-sm text-slate-500">
        Loading study material...
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="mx-auto max-w-4xl rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-800">
        <p className="font-semibold">Unable to load material</p>
        <p className="mt-1">{error ?? 'Not found'}</p>
        <Link href="/study/materials" className="mt-3 inline-block font-semibold underline">
          ← Back to Study Materials
        </Link>
      </div>
    );
  }

  const { material, prev, next, practiceQuestions } = data;
  const extUrl = material.versions[0]?.externalUrl;
  const words = (material.description ?? '').trim().split(/\s+/).filter(Boolean).length;
  const readMins = Math.max(1, Math.ceil(words / 180));

  const quizCorrect = practiceQuestions.filter(
    (q) => quizAnswers[q.id] === q.correctOptionKey,
  ).length;
  const quizAnswered = Object.keys(quizAnswers).length;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Breadcrumb */}
      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 print:hidden">
        <Link href="/study/materials" className="font-medium text-[#4F46E5] hover:underline">
          Study Materials
        </Link>
        <span>/</span>
        <span>{material.folder?.name ?? 'General'}</span>
        <span>/</span>
        <span className="truncate font-semibold text-slate-700">{material.title}</span>
      </div>

      {/* Article Header & Controls */}
      <article className="space-y-6 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <header className="space-y-4 border-b border-slate-100 pb-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-indigo-50 px-3 py-0.5 text-[11px] font-bold uppercase text-[#4F46E5]">
              {material.folder?.name ?? 'General'}
            </span>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
              {material.materialType}
            </span>
            <span className="text-xs text-slate-400">
              {readMins} min read · Updated {new Date(material.createdAt).toLocaleDateString()}
            </span>
          </div>

          <h1 className="text-2xl font-extrabold leading-tight text-slate-900 sm:text-3xl">
            {material.title}
          </h1>

          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <button
              type="button"
              onClick={toggleRead}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3.5 py-1.5 text-xs font-semibold ${
                isRead
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>{isRead ? 'Completed' : 'Mark as Read'}</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Print / PDF</span>
            </button>
            <ShareButton title={`${material.title} — Study Notes on Abhyasvaari`} />
            {extUrl && (
              <a
                href={extUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#4F46E5] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#4338CA]"
              >
                <span>Open Attached {material.materialType === 'VIDEO' ? 'Video' : 'PDF'}</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
        </header>

        {/* Collapsible Table of Contents */}
        {parsedBlocks.toc.length > 0 && (
          <details open className="rounded-2xl border border-indigo-100 bg-indigo-50/50 p-4 print:hidden">
            <summary className="cursor-pointer text-xs font-bold uppercase tracking-wider text-[#4F46E5]">
              Table of Contents ({parsedBlocks.toc.length} Sections)
            </summary>
            <ul className="mt-2.5 space-y-1.5 text-sm">
              {parsedBlocks.toc.map((t) => (
                <li key={t.id}>
                  <a href={`#${t.id}`} className="text-slate-700 hover:text-[#4F46E5] hover:underline">
                    • {t.text}
                  </a>
                </li>
              ))}
            </ul>
          </details>
        )}

        {/* Note Content Body */}
        <div>
          {parsedBlocks.blocks.length === 0 ? (
            <div className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">
              {extUrl
                ? 'This resource is hosted externally. Click "Open Attached PDF / Video" above to view it, then practice the MCQs below!'
                : 'No detailed note body added yet.'}
            </div>
          ) : (
            <RichNoteRenderer content={material.description ?? ''} />
          )}
        </div>
      </article>

      {/* Previous / Next Navigation */}
      {(prev || next) && (
        <div className="grid gap-3 sm:grid-cols-2 print:hidden">
          {prev ? (
            <Link
              href={`/study/materials/${prev.id}`}
              className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 hover:border-indigo-300"
            >
              <ArrowLeft className="h-4 w-4 shrink-0 text-[#4F46E5]" />
              <div className="min-w-0">
                <div className="text-[11px] font-semibold uppercase text-slate-400">Previous</div>
                <div className="truncate text-sm font-bold text-slate-900">{prev.title}</div>
              </div>
            </Link>
          ) : (
            <div />
          )}
          {next && (
            <Link
              href={`/study/materials/${next.id}`}
              className="flex items-center justify-end gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-right hover:border-indigo-300"
            >
              <div className="min-w-0">
                <div className="text-[11px] font-semibold uppercase text-slate-400">Next</div>
                <div className="truncate text-sm font-bold text-slate-900">{next.title}</div>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 text-[#4F46E5]" />
            </Link>
          )}
        </div>
      )}

      {/* Embedded Practice Quiz */}
      {practiceQuestions.length > 0 && (
        <section className="space-y-4 rounded-3xl border border-indigo-200/80 bg-white p-6 shadow-sm print:hidden">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BookOpen className="h-5 w-5 text-[#4F46E5]" />
              <h2 className="text-lg font-bold text-slate-900">
                Practice Quiz ({practiceQuestions.length} MCQs)
              </h2>
            </div>
            <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold text-[#4F46E5]">
              Score: {quizCorrect}/{practiceQuestions.length} · Progress: {quizAnswered}/{practiceQuestions.length}
            </span>
          </div>

          <div className="space-y-4">
            {practiceQuestions.map((q, idx) => {
              const chosen = quizAnswers[q.id];
              return (
                <div key={q.id} className="rounded-2xl border border-slate-200 p-4 space-y-3">
                  <p className="font-semibold text-slate-900">
                    {idx + 1}. {q.questionText}
                  </p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {q.options.map((opt) => {
                      const isPicked = chosen === opt.optionKey;
                      const isCorrect = opt.optionKey === q.correctOptionKey;
                      let cls =
                        'border-slate-200 bg-slate-50/50 text-slate-800 hover:border-indigo-300';
                      if (chosen) {
                        if (isCorrect) cls = 'border-emerald-400 bg-emerald-50 font-semibold text-emerald-800';
                        else if (isPicked) cls = 'border-rose-400 bg-rose-50 font-semibold text-rose-800';
                        else cls = 'border-slate-200 bg-white text-slate-400';
                      }
                      return (
                        <button
                          key={opt.optionKey}
                          type="button"
                          onClick={() =>
                            setQuizAnswers((prev) => ({ ...prev, [q.id]: opt.optionKey }))
                          }
                          className={`flex min-h-[42px] items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs sm:text-sm ${cls}`}
                        >
                          <span className="font-bold">{opt.optionKey}.</span>
                          <span>{opt.text}</span>
                        </button>
                      );
                    })}
                  </div>
                  {chosen && q.explanationText && (
                    <div className="rounded-lg bg-slate-50 p-2.5 text-xs text-slate-600">
                      <strong>Explanation:</strong> {q.explanationText}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
