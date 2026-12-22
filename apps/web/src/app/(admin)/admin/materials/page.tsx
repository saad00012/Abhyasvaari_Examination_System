'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  BookOpen,
  ExternalLink,
  Eye,
  FileText,
  FolderOpen,
  Image as ImageIcon,
  Link2,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Table2,
  Trash2,
  Video,
} from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { RichNoteRenderer } from '@/components/RichNoteRenderer';
import { VisualNoteBuilder } from '@/components/VisualNoteBuilder';

interface MaterialItem {
  id: string;
  title: string;
  description: string | null;
  materialType: 'NOTES' | 'PDF' | 'VIDEO' | 'LINK' | string;
  createdAt: string;
  folder: { id: string; name: string } | null;
  versions: Array<{ externalUrl: string | null }>;
}

interface TaxonomyCategory {
  id: string;
  slug: string;
  translations: Array<{ name: string }>;
}

const MATERIAL_TYPES: Array<{
  value: 'NOTES' | 'PDF' | 'VIDEO' | 'LINK';
  label: string;
  icon: typeof FileText;
}> = [
  { value: 'NOTES', label: 'Short Notes', icon: BookOpen },
  { value: 'PDF', label: 'PDF', icon: FileText },
  { value: 'VIDEO', label: 'Video', icon: Video },
  { value: 'LINK', label: 'Link', icon: Link2 },
];

export default function AdminMaterialsPage() {
  const [materials, setMaterials] = useState<MaterialItem[]>([]);
  const [masterCategories, setMasterCategories] = useState<Array<{ id: string; name: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Editor state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [examGroup, setExamGroup] = useState('');
  const [title, setTitle] = useState('');
  const [materialType, setMaterialType] = useState<'NOTES' | 'PDF' | 'VIDEO' | 'LINK'>('NOTES');
  const [externalUrl, setExternalUrl] = useState('');
  const [content, setContent] = useState('');
  const [editorTab, setEditorTab] = useState<'write' | 'preview'>('write');
  const [builderKey, setBuilderKey] = useState('new_0');

  // Library filter state
  const [filterGroup, setFilterGroup] = useState<string>('ALL');
  const [search, setSearch] = useState('');

  async function loadAll() {
    try {
      const [list, tax] = await Promise.all([
        apiFetch<MaterialItem[]>('/content/materials'),
        apiFetch<{ categories: TaxonomyCategory[] }>('/admin/taxonomy/tree').catch(() => ({
          categories: [],
        })),
      ]);
      setMaterials(list);
      setMasterCategories(
        tax.categories.map((c) => ({
          id: c.id,
          name: c.translations[0]?.name ?? c.slug,
        })),
      );
    } catch (err) {
      setMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to load study materials',
      });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadAll();
  }, []);

  useEffect(() => {
    if (!message || message.type === 'err') return;
    const t = setTimeout(() => setMessage(null), 4000);
    return () => clearTimeout(t);
  }, [message]);

  function resetForm() {
    setEditingId(null);
    setExamGroup('');
    setTitle('');
    setMaterialType('NOTES');
    setExternalUrl('');
    setContent('');
    setEditorTab('write');
    setBuilderKey(`new_${Date.now()}`);
  }

  function startEdit(m: MaterialItem) {
    setEditingId(m.id);
    setExamGroup(m.folder?.name ?? '');
    setTitle(m.title);
    setMaterialType(
      m.materialType === 'PDF' || m.materialType === 'VIDEO' || m.materialType === 'LINK'
        ? m.materialType
        : 'NOTES',
    );
    setExternalUrl(m.versions[0]?.externalUrl ?? '');
    setContent(m.description ?? '');
    setEditorTab('write');
    setBuilderKey(`edit_${m.id}_${Date.now()}`);
    setMessage(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function insertSnippet(snippet: string) {
    setEditorTab('write');
    setContent((prev) => (prev ? `${prev}\n${snippet}` : snippet));
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setBusy(true);
    setMessage(null);
    try {
      const payload = {
        title: title.trim(),
        description: content,
        materialType,
        externalUrl: externalUrl.trim(),
        examGroup: examGroup.trim(),
      };
      if (editingId) {
        await apiFetch(`/admin/content/materials/${editingId}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        setMessage({ type: 'ok', text: `Updated "${title.trim()}" successfully.` });
      } else {
        await apiFetch('/admin/content/materials', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setMessage({ type: 'ok', text: `Published "${title.trim()}"!` });
      }
      resetForm();
      await loadAll();
    } catch (err) {
      setMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to save study material',
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(m: MaterialItem) {
    if (!window.confirm(`Delete "${m.title}"?`)) return;
    try {
      await apiFetch(`/admin/content/materials/${m.id}`, { method: 'DELETE' });
      if (editingId === m.id) resetForm();
      setMessage({ type: 'ok', text: `Deleted "${m.title}".` });
      await loadAll();
    } catch (err) {
      setMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to delete material',
      });
    }
  }

  const groups = useMemo(() => {
    const names = masterCategories.map((c) => c.name);
    for (const m of materials) {
      const n = m.folder?.name ?? 'General';
      if (!names.includes(n)) names.push(n);
    }
    return names;
  }, [masterCategories, materials]);

  const filteredMaterials = useMemo(() => {
    const q = search.trim().toLowerCase();
    return materials.filter((m) => {
      const gName = m.folder?.name ?? 'General';
      if (filterGroup !== 'ALL' && gName !== filterGroup) return false;
      if (q && !m.title.toLowerCase().includes(q) && !gName.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [materials, filterGroup, search]);

  const previewBlocks = useMemo(() => {
    return content
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        if (line.startsWith('## ') || line.startsWith('# ')) {
          return { type: 'h2' as const, text: line.replace(/^#+\s*/, '') };
        }
        if (line.startsWith('- ') || line.startsWith('* ')) {
          return { type: 'bullet' as const, text: line.slice(2) };
        }
        return { type: 'p' as const, text: line };
      });
  }, [content]);

  const notesCount = materials.filter((m) => m.materialType === 'NOTES').length;
  const externalCount = materials.length - notesCount;

  return (
    <div className="mx-auto max-w-7xl min-w-0 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900">
            <BookOpen className="h-6 w-6 text-[#4F46E5]" />
            <span>Study Materials</span>
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Create, format, preview, and organize exam-wise study notes, PDFs, and videos.
          </p>
        </div>
        <button
          type="button"
          onClick={resetForm}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#4F46E5] px-4 py-2 text-xs font-bold text-white hover:bg-[#4338CA]"
        >
          <Plus className="h-4 w-4" />
          <span>New Material</span>
        </button>
      </div>

      {/* KPI Summary */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="text-[11px] font-semibold uppercase text-slate-500">Total Materials</div>
          <div className="mt-1 text-2xl font-extrabold text-slate-900">{materials.length}</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="text-[11px] font-semibold uppercase text-slate-500">Groups</div>
          <div className="mt-1 text-2xl font-extrabold text-[#4F46E5]">{groups.length}</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="text-[11px] font-semibold uppercase text-slate-500">In-App Notes</div>
          <div className="mt-1 text-2xl font-extrabold text-emerald-600">{notesCount}</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="text-[11px] font-semibold uppercase text-slate-500">PDF / Video / Link</div>
          <div className="mt-1 text-2xl font-extrabold text-slate-700">{externalCount}</div>
        </div>
      </div>

      {message && (
        <div
          className={`rounded-xl border p-3.5 text-sm font-medium ${
            message.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-800'
          }`}
        >
          {message.text}
        </div>
      )}

      {/* Two-Column Workspace */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left: Polished Add / Edit Form */}
        <form
          onSubmit={(e) => void handleSave(e)}
          className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-7"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-slate-900">
                {editingId ? 'Edit Study Material' : 'Add Study Material'}
              </h2>
              {editingId && (
                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-800">
                  Editing
                </span>
              )}
            </div>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs font-semibold text-slate-500 hover:text-slate-800"
              >
                Cancel Edit
              </button>
            )}
          </div>

          {/* Material Type Segmented Tabs */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase text-slate-500">
              Material Type
            </label>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {MATERIAL_TYPES.map((t) => {
                const Icon = t.icon;
                const active = materialType === t.value;
                return (
                  <button
                    key={t.value}
                    type="button"
                    onClick={() => {
                      setMaterialType(t.value);
                      if (t.value !== 'NOTES') setEditorTab('write');
                    }}
                    className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                      active
                        ? 'border-[#4F46E5] bg-indigo-50 text-[#4F46E5]'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="block text-xs font-semibold uppercase text-slate-500">
                  Category (Unified)
                </label>
                <Link href="/admin/categories" className="text-[11px] font-semibold text-[#4F46E5] hover:underline">
                  Manage →
                </Link>
              </div>
              <select
                value={examGroup}
                onChange={(e) => setExamGroup(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#4F46E5] focus:outline-none"
              >
                <option value="">General (No specific category)</option>
                {masterCategories.map((c) => (
                  <option key={c.id} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-slate-500">
                {materialType === 'NOTES' ? 'Attachment URL (Optional)' : 'Resource URL *'}
              </label>
              <input
                type="url"
                required={materialType !== 'NOTES'}
                value={externalUrl}
                onChange={(e) => setExternalUrl(e.target.value)}
                placeholder={
                  materialType === 'NOTES'
                    ? 'Optional PDF / reference link'
                    : 'https://... (PDF / Drive / YouTube)'
                }
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-[#4F46E5] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase text-slate-500">
              Title *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Maharashtra Administrative Structure (6 Divisions, 36 Districts)"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-[#4F46E5] focus:outline-none"
            />
          </div>

          {/* Content Editor + Live Preview */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-semibold uppercase text-slate-500">
                {materialType === 'NOTES' ? 'Note Content' : 'Short Description (Optional)'}
              </label>
              {materialType === 'NOTES' && (
                <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-semibold">
                  <button
                    type="button"
                    onClick={() => setEditorTab('write')}
                    className={`rounded-md px-2.5 py-1 ${
                      editorTab === 'write' ? 'bg-white text-[#4F46E5] shadow-xs' : 'text-slate-500'
                    }`}
                  >
                    Write
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditorTab('preview')}
                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 ${
                      editorTab === 'preview' ? 'bg-white text-[#4F46E5] shadow-xs' : 'text-slate-500'
                    }`}
                  >
                    <Eye className="h-3 w-3" />
                    <span>Live Preview</span>
                  </button>
                </div>
              )}
            </div>

            {materialType === 'NOTES' && editorTab === 'preview' ? (
              <div className="min-h-[240px] rounded-xl border border-slate-200 bg-white p-5">
                {content.trim() ? (
                  <RichNoteRenderer content={content} />
                ) : (
                  <p className="text-xs italic text-slate-400">
                    Nothing to preview yet. Switch to Write and add blocks.
                  </p>
                )}
              </div>
            ) : materialType === 'NOTES' ? (
              <VisualNoteBuilder
                value={content}
                onChange={setContent}
                resetKey={builderKey}
              />
            ) : (
              <textarea
                rows={3}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Short summary for students (optional)"
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-[#4F46E5] focus:outline-none"
              />
            )}
          </div>

          <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-4">
            <button
              type="submit"
              disabled={busy}
              className="min-h-[42px] rounded-xl bg-[#4F46E5] px-5 py-2 text-sm font-bold text-white hover:bg-[#4338CA] disabled:opacity-50"
            >
              {busy
                ? 'Saving...'
                : editingId
                  ? 'Save Changes'
                  : 'Publish Study Material'}
            </button>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="min-h-[42px] rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
            )}
          </div>
        </form>

        {/* Right: Published Library */}
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-5">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <FolderOpen className="h-4 w-4 text-[#4F46E5]" />
              <span>Library ({filteredMaterials.length})</span>
            </h2>
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search materials or groups..."
              className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-xs focus:border-[#4F46E5] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setFilterGroup('ALL')}
              className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                filterGroup === 'ALL'
                  ? 'bg-[#4F46E5] text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              All ({materials.length})
            </button>
            {groups.map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setFilterGroup(g)}
                className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                  filterGroup === g
                    ? 'bg-[#4F46E5] text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {g}
              </button>
            ))}
          </div>

          <div className="max-h-[540px] space-y-2.5 overflow-y-auto pr-1">
            {loading ? (
              <p className="py-6 text-center text-xs text-slate-500">Loading library...</p>
            ) : filteredMaterials.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">
                No study materials match this filter.
              </p>
            ) : (
              filteredMaterials.map((m) => (
                <div
                  key={m.id}
                  className={`rounded-xl border p-3.5 transition-colors ${
                    editingId === m.id
                      ? 'border-[#4F46E5] bg-indigo-50/40'
                      : 'border-slate-200 hover:bg-slate-50/70'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-bold uppercase text-[#4F46E5]">
                          {m.materialType}
                        </span>
                        <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700">
                          {m.folder?.name ?? 'General'}
                        </span>
                      </div>
                      <div className="mt-1 text-sm font-semibold text-slate-900">{m.title}</div>
                    </div>
                  </div>
                  <div className="mt-3 flex items-center gap-2 border-t border-slate-100 pt-2.5 text-xs">
                    <button
                      type="button"
                      onClick={() => startEdit(m)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      <Pencil className="h-3 w-3" />
                      <span>Edit</span>
                    </button>
                    <Link
                      href={`/study/materials/${m.id}`}
                      target="_blank"
                      className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 font-semibold text-[#4F46E5] hover:bg-indigo-100"
                    >
                      <ExternalLink className="h-3 w-3" />
                      <span>View</span>
                    </Link>
                    <button
                      type="button"
                      onClick={() => void handleDelete(m)}
                      className="ml-auto inline-flex items-center gap-1 rounded-lg px-2 py-1 font-semibold text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
