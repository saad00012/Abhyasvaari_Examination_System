'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { apiFetch } from '@/lib/api';

interface TaxonomyTree {
  categories: Array<{ id: string; slug: string; translations: Array<{ name: string }> }>;
  subjects: Array<{ id: string; name: string }>;
}

interface AdminExamItem {
  id: string;
  slug: string;
  status: string;
  mode: string;
  totalQuestions: number;
  versions: Array<{ title: string }>;
}

export default function AdminExamsPage() {
  const [exams, setExams] = useState<AdminExamItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [taxonomy, setTaxonomy] = useState<TaxonomyTree>({ categories: [], subjects: [] });
  const [error, setError] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [mode, setMode] = useState<'STANDARD' | 'DAILY_QUIZ' | 'MOCK_TEST' | 'PRACTICE'>('MOCK_TEST');
  const [categoryId, setCategoryId] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [difficulty, setDifficulty] = useState('');
  const [durationMinutes, setDurationMinutes] = useState(15);
  const [questionCount, setQuestionCount] = useState(5);
  const [busy, setBusy] = useState(false);

  async function loadExams() {
    try {
      const data = await apiFetch<AdminExamItem[]>('/admin/exams');
      setExams(data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load exams');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadExams();
    apiFetch<TaxonomyTree>('/admin/taxonomy/tree')
      .then(setTaxonomy)
      .catch(() => undefined);
  }, []);

  async function handleCreateExam(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const qVersionIds = await apiFetch<string[]>('/admin/exams/auto-select', {
        method: 'POST',
        body: JSON.stringify({
          categoryId: categoryId || undefined,
          subjectId: subjectId || undefined,
          difficulty: difficulty || undefined,
          count: questionCount,
        }),
      });

      await apiFetch('/admin/exams', {
        method: 'POST',
        body: JSON.stringify({
          categoryId: categoryId || null,
          title: title.trim(),
          slug: slug.trim(),
          mode,
          durationSeconds: durationMinutes * 60,
          questionVersionIds: qVersionIds,
        }),
      });

      setTitle('');
      setSlug('');
      await loadExams();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create exam');
    } finally {
      setBusy(false);
    }
  }

  async function handlePublish(id: string) {
    setBusy(true);
    try {
      await apiFetch(`/admin/exams/${id}/publish`, { method: 'POST' });
      await loadExams();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to publish exam');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">Exams &amp; Builder</h1>

      {error && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          {error}
        </div>
      )}

      <form onSubmit={handleCreateExam} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="font-semibold text-slate-900">Build Exam from Published Questions</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <input
            type="text"
            required
            placeholder="Exam Title (e.g. Mock Test 01)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="text"
            required
            placeholder="Slug (e.g. mock-test-01)"
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <select
            value={mode}
            onChange={(e) => setMode(e.target.value as 'STANDARD' | 'DAILY_QUIZ' | 'MOCK_TEST' | 'PRACTICE')}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="MOCK_TEST">MOCK_TEST</option>
            <option value="DAILY_QUIZ">DAILY_QUIZ</option>
            <option value="STANDARD">STANDARD</option>
            <option value="PRACTICE">PRACTICE</option>
          </select>

          <select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="">All Categories</option>
            {taxonomy.categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.translations[0]?.name ?? c.slug}
              </option>
            ))}
          </select>
          <select
            value={subjectId}
            onChange={(e) => setSubjectId(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="">All Subjects</option>
            {taxonomy.subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <select
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="">Any Difficulty</option>
            <option value="EASY">EASY</option>
            <option value="MEDIUM">MEDIUM</option>
            <option value="HARD">HARD</option>
          </select>

          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              min={1}
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(Number(e.target.value))}
              placeholder="Mins"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="number"
              min={1}
              value={questionCount}
              onChange={(e) => setQuestionCount(Number(e.target.value))}
              placeholder="Questions"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>
        <button
          type="submit"
          disabled={busy}
          className="min-h-[40px] rounded-xl bg-[#4F46E5] px-5 py-2 text-sm font-semibold text-white hover:bg-[#4338CA] disabled:opacity-50"
        >
          Create Draft Exam
        </button>
      </form>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Title</th>
              <th className="px-4 py-3">Mode</th>
              <th className="px-4 py-3">Questions</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-slate-500">
                  Loading exams...
                </td>
              </tr>
            ) : exams.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-slate-500">
                  No exams created yet.
                </td>
              </tr>
            ) : (
              exams.map((ex) => (
                <tr key={ex.id}>
                  <td className="px-4 py-3 font-medium text-slate-900">
                    {ex.versions[0]?.title ?? ex.slug}
                  </td>
                  <td className="px-4 py-3 text-xs">{ex.mode}</td>
                  <td className="px-4 py-3 text-xs">{ex.totalQuestions}</td>
                  <td className="px-4 py-3 text-xs font-semibold">{ex.status}</td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-2">
                      <Link
                        href={`/admin/exams/${ex.id}`}
                        className="rounded-lg border border-slate-300 px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        Manage Questions
                      </Link>
                      {ex.status !== 'PUBLISHED' && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handlePublish(ex.id)}
                          className="rounded-lg bg-[#16A34A] px-3 py-1 text-xs font-medium text-white hover:bg-emerald-700"
                        >
                          Publish
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
