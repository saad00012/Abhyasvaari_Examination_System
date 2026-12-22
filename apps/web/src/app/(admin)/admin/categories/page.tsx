'use client';

import { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { apiFetch } from '@/lib/api';

interface TaxonomyTree {
  categories: Array<{
    id: string;
    slug: string;
    translations: Array<{ language: string; name: string }>;
  }>;
  subjects: Array<{ id: string; slug: string; name: string; categoryId: string | null }>;
  topics: Array<{ id: string; slug: string; name: string; subjectId: string }>;
  chapters: Array<{ id: string; slug: string; name: string; topicId: string }>;
}

export default function AdminCategoriesPage() {
  const [tree, setTree] = useState<TaxonomyTree | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [catName, setCatName] = useState('');
  const [catSlug, setCatSlug] = useState('');
  const [subName, setSubName] = useState('');
  const [subSlug, setSubSlug] = useState('');
  const [subCatId, setSubCatId] = useState('');
  const [topicName, setTopicName] = useState('');
  const [topicSlug, setTopicSlug] = useState('');
  const [topicSubId, setTopicSubId] = useState('');
  const [busy, setBusy] = useState(false);

  async function loadTree() {
    try {
      const data = await apiFetch<TaxonomyTree>('/admin/taxonomy/tree');
      setTree(data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load taxonomy');
    }
  }

  useEffect(() => {
    void loadTree();
  }, []);

  function toSlug(raw: string): string {
    return raw
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
  }

  async function handleCreateCategory(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await apiFetch('/admin/taxonomy/categories', {
        method: 'POST',
        body: JSON.stringify({
          slug: (catSlug.trim() || toSlug(catName)) || `cat-${Date.now().toString().slice(-4)}`,
          translations: [{ language: 'en', name: catName.trim() }],
        }),
      });
      setCatName('');
      setCatSlug('');
      await loadTree();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create category');
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteCategory(id: string) {
    setBusy(true);
    try {
      await apiFetch(`/admin/taxonomy/categories/${id}`, { method: 'DELETE' });
      await loadTree();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete category');
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateSubject(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await apiFetch('/admin/taxonomy/subjects', {
        method: 'POST',
        body: JSON.stringify({
          name: subName.trim(),
          slug: (subSlug.trim() || toSlug(subName)) || `sub-${Date.now().toString().slice(-4)}`,
          categoryId: subCatId || null,
        }),
      });
      setSubName('');
      setSubSlug('');
      await loadTree();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create subject');
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteSubject(id: string) {
    setBusy(true);
    try {
      await apiFetch(`/admin/taxonomy/subjects/${id}`, { method: 'DELETE' });
      await loadTree();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete subject');
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteTopic(id: string) {
    setBusy(true);
    try {
      await apiFetch(`/admin/taxonomy/topics/${id}`, { method: 'DELETE' });
      await loadTree();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete topic');
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateTopic(e: React.FormEvent) {
    e.preventDefault();
    if (!topicSubId) return;
    setBusy(true);
    try {
      await apiFetch('/admin/taxonomy/topics', {
        method: 'POST',
        body: JSON.stringify({
          subjectId: topicSubId,
          name: topicName.trim(),
          slug: (topicSlug.trim() || toSlug(topicName)) || `top-${Date.now().toString().slice(-4)}`,
        }),
      });
      setTopicName('');
      setTopicSlug('');
      await loadTree();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create topic');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">Categories &amp; Taxonomy</h1>

      {error && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          {error}
        </div>
      )}

      {/* Creation Forms */}
      <div className="grid gap-4 md:grid-cols-3">
        <form onSubmit={handleCreateCategory} className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <h2 className="font-semibold text-slate-900">Add Category</h2>
          <input
            type="text"
            required
            placeholder="Name (e.g. MPSC)"
            value={catName}
            onChange={(e) => setCatName(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="text"
            required
            placeholder="Slug (e.g. mpsc)"
            value={catSlug}
            onChange={(e) => setCatSlug(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            disabled={busy}
            className="min-h-[40px] w-full rounded-lg bg-[#0867AD] px-3 py-2 text-sm font-medium text-white hover:bg-[#104A8B] disabled:opacity-50"
          >
            Create Category
          </button>
        </form>

        <form onSubmit={handleCreateSubject} className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <h2 className="font-semibold text-slate-900">Add Subject</h2>
          <select
            value={subCatId}
            onChange={(e) => setSubCatId(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="">(Optional Category)</option>
            {tree?.categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.translations[0]?.name ?? c.slug}
              </option>
            ))}
          </select>
          <input
            type="text"
            required
            placeholder="Subject Name (e.g. History)"
            value={subName}
            onChange={(e) => setSubName(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="text"
            required
            placeholder="Slug (e.g. history)"
            value={subSlug}
            onChange={(e) => setSubSlug(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            disabled={busy}
            className="min-h-[40px] w-full rounded-lg bg-[#0867AD] px-3 py-2 text-sm font-medium text-white hover:bg-[#104A8B] disabled:opacity-50"
          >
            Create Subject
          </button>
        </form>

        <form onSubmit={handleCreateTopic} className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <h2 className="font-semibold text-slate-900">Add Topic</h2>
          <select
            required
            value={topicSubId}
            onChange={(e) => setTopicSubId(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="">Select Subject</option>
            {tree?.subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <input
            type="text"
            required
            placeholder="Topic Name (e.g. Maratha Empire)"
            value={topicName}
            onChange={(e) => setTopicName(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="text"
            required
            placeholder="Slug (e.g. maratha-empire)"
            value={topicSlug}
            onChange={(e) => setTopicSlug(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            disabled={busy}
            className="min-h-[40px] w-full rounded-lg bg-[#0867AD] px-3 py-2 text-sm font-medium text-white hover:bg-[#104A8B] disabled:opacity-50"
          >
            Create Topic
          </button>
        </form>
      </div>

      {/* Lists */}
      {tree && (
        <div className="grid gap-4 md:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <h3 className="font-semibold text-slate-900">Categories ({tree.categories.length})</h3>
            <ul className="mt-3 space-y-2 text-sm">
              {tree.categories.map((c) => (
                <li key={c.id} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2">
                  <span>{c.translations[0]?.name ?? c.slug}</span>
                  <button
                    type="button"
                    onClick={() => handleDeleteCategory(c.id)}
                    className="text-rose-600 hover:text-rose-800"
                    title="Delete category"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <h3 className="font-semibold text-slate-900">Subjects ({tree.subjects.length})</h3>
            <ul className="mt-3 space-y-2 text-sm">
              {tree.subjects.map((s) => {
                const parentCat = tree.categories.find((c) => c.id === s.categoryId);
                return (
                  <li key={s.id} className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2">
                    <div className="min-w-0">
                      <span className="font-medium text-slate-900">{s.name}</span>
                      {parentCat && (
                        <span className="ml-2 rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold text-[#4F46E5]">
                          {parentCat.translations[0]?.name ?? parentCat.slug}
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteSubject(s.id)}
                      className="shrink-0 text-rose-600 hover:text-rose-800"
                      title="Delete subject"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <h3 className="font-semibold text-slate-900">Topics ({tree.topics.length})</h3>
            <ul className="mt-3 space-y-2 text-sm">
              {tree.topics.map((t) => {
                const parentSub = tree.subjects.find((s) => s.id === t.subjectId);
                return (
                  <li key={t.id} className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2">
                    <div className="min-w-0">
                      <span className="font-medium text-slate-900">{t.name}</span>
                      {parentSub && (
                        <span className="ml-2 rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                          {parentSub.name}
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteTopic(t.id)}
                      className="shrink-0 text-rose-600 hover:text-rose-800"
                      title="Delete topic"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
