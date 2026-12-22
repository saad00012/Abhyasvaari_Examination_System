'use client';

import { useEffect, useState } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import { apiFetch } from '@/lib/api';

interface MaterialItem {
  id: string;
  title: string;
  description: string | null;
  materialType: string;
  folder: { id: string; name: string } | null;
  versions: Array<{ externalUrl: string | null }>;
}

interface AnnouncementItem {
  id: string;
  title: string;
  body: string;
  priority: string;
  createdAt: string;
}

interface TaxonomyCategory {
  id: string;
  slug: string;
  translations: Array<{ name: string }>;
}

export default function AdminContentPage() {
  const [appName, setAppName] = useState('Abhyasvaari');
  const [primaryColor, setPrimaryColor] = useState('#4F46E5');
  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');
  const [annPriority, setAnnPriority] = useState<'NORMAL' | 'HIGH'>('HIGH');
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([]);
  const [matTitle, setMatTitle] = useState('');
  const [matDesc, setMatDesc] = useState('');
  const [matType, setMatType] = useState<'PDF' | 'VIDEO' | 'NOTES' | 'LINK'>('PDF');
  const [matUrl, setMatUrl] = useState('');
  const [matExamGroup, setMatExamGroup] = useState('');
  const [editingMaterialId, setEditingMaterialId] = useState<string | null>(null);
  const [filterGroup, setFilterGroup] = useState<string>('ALL');
  const [materials, setMaterials] = useState<MaterialItem[]>([]);
  const [examGroupSuggestions, setExamGroupSuggestions] = useState<string[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function loadMaterials() {
    try {
      const [list, hp, tax, exams] = await Promise.all([
        apiFetch<MaterialItem[]>('/content/materials'),
        apiFetch<{ announcements: AnnouncementItem[] }>('/content/homepage').catch(() => ({
          announcements: [],
        })),
        apiFetch<{ categories: TaxonomyCategory[] }>('/admin/taxonomy/tree').catch(() => ({
          categories: [],
        })),
        apiFetch<Array<{ versions: Array<{ title: string }> }>>('/admin/exams').catch(() => []),
      ]);
      setMaterials(list);
      setAnnouncements(hp.announcements ?? []);
      const names = new Set<string>();
      for (const c of tax.categories) {
        const n = c.translations[0]?.name ?? c.slug;
        if (n) names.add(n);
      }
      for (const ex of exams) {
        const t = ex.versions[0]?.title;
        if (t) names.add(t);
      }
      for (const m of list) {
        if (m.folder?.name) names.add(m.folder.name);
      }
      setExamGroupSuggestions(Array.from(names).sort());
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    void loadMaterials();
  }, []);

  async function handleSaveBranding(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      await apiFetch('/admin/settings/branding', {
        method: 'PUT',
        body: JSON.stringify({ appName, primaryColor, supportedLanguages: ['en', 'mr', 'hi'] }),
      });
      setMessage('Branding settings updated!');
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Failed to update branding');
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateAnnouncement(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      await apiFetch('/admin/content/announcements', {
        method: 'POST',
        body: JSON.stringify({ title: annTitle, body: annBody, priority: annPriority }),
      });
      setAnnTitle('');
      setAnnBody('');
      setMessage('Announcement published!');
      await loadMaterials();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Failed to publish announcement');
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateMaterial(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const payload = {
        title: matTitle,
        description: matDesc,
        materialType: matType,
        externalUrl: matUrl,
        examGroup: matExamGroup.trim() || undefined,
      };
      if (editingMaterialId) {
        await apiFetch(`/admin/content/materials/${editingMaterialId}`, {
          method: 'PATCH',
          body: JSON.stringify({ ...payload, examGroup: matExamGroup.trim() }),
        });
        setMessage('Study material updated!');
      } else {
        await apiFetch('/admin/content/materials', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setMessage('Study material published!');
      }
      setEditingMaterialId(null);
      setMatTitle('');
      setMatDesc('');
      setMatUrl('');
      setMatExamGroup('');
      await loadMaterials();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Failed to save material');
    } finally {
      setBusy(false);
    }
  }

  function startEditMaterial(m: MaterialItem) {
    setEditingMaterialId(m.id);
    setMatTitle(m.title);
    setMatDesc(m.description ?? '');
    setMatType((m.materialType as 'PDF' | 'VIDEO' | 'NOTES' | 'LINK') || 'NOTES');
    setMatUrl(m.versions[0]?.externalUrl ?? '');
    setMatExamGroup(m.folder?.name ?? '');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function insertNoteSnippet(snippet: string) {
    setMatDesc((prev) => (prev ? `${prev}\n${snippet}` : snippet));
  }

  async function handleDeleteMaterial(id: string) {
    await apiFetch(`/admin/content/materials/${id}`, { method: 'DELETE' });
    await loadMaterials();
  }

  async function handleDeleteAnnouncement(id: string) {
    await apiFetch(`/admin/content/announcements/${id}`, { method: 'DELETE' });
    await loadMaterials();
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">Content, Study Materials &amp; Branding</h1>

      {message && (
        <div className="rounded-xl border border-slate-200 bg-white p-4 text-sm font-medium text-slate-800 shadow-sm">
          {message}
        </div>
      )}

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        <form onSubmit={handleSaveBranding} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="font-semibold text-slate-900">Platform Branding</h2>
          <div>
            <label className="block text-xs font-medium text-slate-700">App Name</label>
            <input type="text" required value={appName} onChange={(e) => setAppName(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Primary Color</label>
            <div className="mt-1 flex items-center gap-2">
              <input
                type="color"
                value={primaryColor}
                onChange={(e) => setPrimaryColor(e.target.value)}
                className="h-9 w-12 cursor-pointer rounded-lg border border-slate-300 p-0.5"
              />
              <input
                type="text"
                required
                value={primaryColor}
                onChange={(e) => setPrimaryColor(e.target.value)}
                className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <button type="submit" disabled={busy} className="min-h-[40px] rounded-xl bg-[#4F46E5] px-4 py-2 text-sm font-semibold text-white hover:bg-[#4338CA] disabled:opacity-50">
            Save Branding
          </button>
        </form>

        <form onSubmit={handleCreateAnnouncement} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="font-semibold text-slate-900">Publish Announcement</h2>
          <div>
            <label className="block text-xs font-medium text-slate-700">Title</label>
            <input type="text" required value={annTitle} onChange={(e) => setAnnTitle(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Message</label>
            <textarea rows={3} required value={annBody} onChange={(e) => setAnnBody(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Priority</label>
            <select
              value={annPriority}
              onChange={(e) => setAnnPriority(e.target.value as 'NORMAL' | 'HIGH')}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="HIGH">HIGH (Shows LIVE badge)</option>
              <option value="NORMAL">NORMAL</option>
            </select>
          </div>
          <button type="submit" disabled={busy} className="min-h-[40px] rounded-xl bg-[#16A34A] px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50">
            Publish Announcement
          </button>
        </form>

        <form onSubmit={handleCreateMaterial} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="font-semibold text-slate-900">Add Study Material</h2>
          <input
            type="text"
            list="exam-group-options"
            placeholder="Exam / Group (e.g. MPSC, SSC, Banking — optional)"
            value={matExamGroup}
            onChange={(e) => setMatExamGroup(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <datalist id="exam-group-options">
            {examGroupSuggestions.map((g) => (
              <option key={g} value={g} />
            ))}
          </datalist>
          <input type="text" required placeholder="Title (e.g. MPSC Polity Notes PDF)" value={matTitle} onChange={(e) => setMatTitle(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          <select value={matType} onChange={(e) => setMatType(e.target.value as typeof matType)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm">
            <option value="PDF">PDF Notes / Book</option>
            <option value="NOTES">Short Notes</option>
            <option value="VIDEO">Video Lecture Link</option>
            <option value="LINK">External Resource</option>
          </select>
          <input
            type="url"
            required={matType !== 'NOTES'}
            placeholder={
              matType === 'NOTES'
                ? 'Optional PDF / Reference URL'
                : 'https://... (PDF / Drive / YouTube URL)'
            }
            value={matUrl}
            onChange={(e) => setMatUrl(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          {matType === 'NOTES' && (
            <div className="flex flex-wrap gap-1.5 text-[11px]">
              <button
                type="button"
                onClick={() => insertNoteSnippet('## New Section')}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 font-semibold text-slate-700 hover:bg-slate-100"
              >
                + Heading
              </button>
              <button
                type="button"
                onClick={() => insertNoteSnippet('- Key point here')}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 font-semibold text-slate-700 hover:bg-slate-100"
              >
                + Bullet
              </button>
              <button
                type="button"
                onClick={() => insertNoteSnippet('## At a Glance\n- Fact 1\n- Fact 2')}
                className="rounded-lg border border-indigo-200 bg-indigo-50 px-2 py-1 font-semibold text-[#4F46E5] hover:bg-indigo-100"
              >
                + At a Glance
              </button>
              <button
                type="button"
                onClick={() => insertNoteSnippet('## Key Exam Points\n- Point 1\n- Point 2')}
                className="rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1 font-semibold text-emerald-700 hover:bg-emerald-100"
              >
                + Exam Points
              </button>
            </div>
          )}
          <textarea
            rows={matType === 'NOTES' ? 5 : 2}
            placeholder={
              matType === 'NOTES'
                ? 'Write structured note content (use "## Heading" and "- bullet" for TOC & lists)'
                : 'Short description (optional)'
            }
            value={matDesc}
            onChange={(e) => setMatDesc(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={busy} className="min-h-[40px] rounded-xl bg-[#4F46E5] px-4 py-2 text-sm font-semibold text-white hover:bg-[#4338CA] disabled:opacity-50">
              {editingMaterialId ? 'Save Changes' : 'Publish Material'}
            </button>
            {editingMaterialId && (
              <button
                type="button"
                onClick={() => {
                  setEditingMaterialId(null);
                  setMatTitle('');
                  setMatDesc('');
                  setMatUrl('');
                  setMatExamGroup('');
                }}
                className="min-h-[40px] rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
            )}
          </div>
        </form>
      </div>

      {announcements.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="font-semibold text-slate-900">
            Published Announcements ({announcements.length})
          </h2>
          <p className="text-xs text-slate-500">
            These appear in the Live Updates Ticker and Hero card on the student homepage.
          </p>
          <div className="mt-3 divide-y divide-slate-100">
            {announcements.map((a) => (
              <div key={a.id} className="flex items-start justify-between gap-3 py-3 text-sm">
                <div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                        a.priority === 'HIGH'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {a.priority}
                    </span>
                    <span className="font-semibold text-slate-900">{a.title}</span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-600">{a.body}</p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleDeleteAnnouncement(a.id)}
                  className="shrink-0 text-rose-600 hover:text-rose-800"
                  title="Delete announcement"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {materials.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold text-slate-900">
              Published Study Materials ({materials.length})
            </h2>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setFilterGroup('ALL')}
                className={`rounded-full px-3 py-1 text-xs font-semibold ${
                  filterGroup === 'ALL'
                    ? 'bg-[#4F46E5] text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                All
              </button>
              {Array.from(
                new Set(materials.map((m) => m.folder?.name ?? 'General')),
              )
                .sort()
                .map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setFilterGroup(g)}
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${
                      filterGroup === g
                        ? 'bg-[#4F46E5] text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {g}
                  </button>
                ))}
            </div>
          </div>

          <div className="divide-y divide-slate-100">
            {materials
              .filter(
                (m) =>
                  filterGroup === 'ALL' ||
                  (m.folder?.name ?? 'General') === filterGroup,
              )
              .map((m) => (
                <div key={m.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                  <div className="min-w-0">
                    <span className="mr-2 rounded bg-indigo-50 px-2 py-0.5 text-[10px] font-bold uppercase text-[#4F46E5]">
                      {m.materialType}
                    </span>
                    {m.folder?.name && (
                      <span className="mr-2 rounded bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                        {m.folder.name}
                      </span>
                    )}
                    <span className="font-medium text-slate-900">{m.title}</span>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => startEditMaterial(m)}
                      className="text-slate-600 hover:text-[#4F46E5]"
                      title="Edit material"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteMaterial(m.id)}
                      className="text-rose-600 hover:text-rose-800"
                      title="Delete material"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}
    </div>
  );
}
