'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  FileText,
  Flame,
  FolderOpen,
  LayoutGrid,
  List,
  Search,
  Video,
} from 'lucide-react';
import { apiFetch, getAuthToken } from '@/lib/api';

interface StudyProgressResponse {
  readMaterialIds: string[];
  streakDays: number;
  lastReadDate: string | null;
}

interface MaterialItem {
  id: string;
  title: string;
  description: string | null;
  materialType: string;
  folder: { id: string; name: string } | null;
  versions: Array<{ externalUrl: string | null; storageKey: string }>;
}

interface MasterCategory {
  id: string;
  slug: string;
  translations: Array<{ name: string; description?: string | null }>;
}

const READ_STORAGE_KEY = 'examprep_read_materials';

function estimateReadingMinutes(text: string | null): number {
  if (!text) return 1;
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 180));
}

function formatExcerpt(text: string | null): string {
  if (!text) return '';
  return text
    .replace(/^#+\s*/gm, '')
    .replace(/^[-*]\s+/gm, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export default function StudyMaterialsPage() {
  const [materials, setMaterials] = useState<MaterialItem[]>([]);
  const [masterCategories, setMasterCategories] = useState<MasterCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedGroup, setSelectedGroup] = useState<string | null>(null);
  const [selectedType, setSelectedType] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState<'cards' | 'list'>('cards');
  const [readIds, setReadIds] = useState<Set<string>>(new Set());
  const [streakDays, setStreakDays] = useState(0);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(READ_STORAGE_KEY);
      if (saved) {
        setReadIds(new Set(JSON.parse(saved) as string[]));
      }
    } catch {
      // ignore
    }
    const progressPromise = getAuthToken()
      ? apiFetch<StudyProgressResponse>('/student/study-progress').catch(() => null)
      : Promise.resolve(null);

    Promise.all([
      apiFetch<MaterialItem[]>('/content/materials'),
      apiFetch<MasterCategory[]>('/categories').catch(() => [] as MasterCategory[]),
      progressPromise,
    ])
      .then(([mats, cats, progress]) => {
        setMaterials(mats);
        setMasterCategories(cats);
        if (progress) {
          setReadIds(new Set(progress.readMaterialIds));
          setStreakDays(progress.streakDays);
          try {
            window.localStorage.setItem(
              READ_STORAGE_KEY,
              JSON.stringify(progress.readMaterialIds),
            );
          } catch {
            // ignore
          }
        }
      })
      .catch(() => setMaterials([]))
      .finally(() => setLoading(false));
  }, []);

  function toggleRead(id: string) {
    setReadIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      try {
        window.localStorage.setItem(READ_STORAGE_KEY, JSON.stringify(Array.from(next)));
      } catch {
        // ignore
      }
      return next;
    });
    if (getAuthToken()) {
      apiFetch<StudyProgressResponse>('/student/study-progress/toggle', {
        method: 'POST',
        body: JSON.stringify({ materialId: id }),
      })
        .then((res) => {
          setReadIds(new Set(res.readMaterialIds));
          setStreakDays(res.streakDays);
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
          // keep optimistic local state
        });
    }
  }

  const groupSummaries = useMemo(() => {
    const map = new Map<string, { items: MaterialItem[]; description?: string | null }>();
    // Seed with all master categories so every section uses the exact same category list
    for (const c of masterCategories) {
      const name = c.translations[0]?.name ?? c.slug;
      map.set(name, { items: [], description: c.translations[0]?.description });
    }
    for (const m of materials) {
      const name = m.folder?.name ?? 'General';
      const existing = map.get(name);
      if (existing) {
        existing.items.push(m);
      } else {
        // Case-insensitive match against master category name
        const matchKey = Array.from(map.keys()).find(
          (k) => k.toLowerCase() === name.toLowerCase(),
        );
        if (matchKey) {
          map.get(matchKey)!.items.push(m);
        } else {
          map.set(name, { items: [m] });
        }
      }
    }
    return Array.from(map.entries()).map(([name, info]) => {
      const completed = info.items.filter((i) => readIds.has(i.id)).length;
      const pct = info.items.length > 0 ? Math.round((completed / info.items.length) * 100) : 0;
      return {
        name,
        description: info.description ?? null,
        items: info.items,
        count: info.items.length,
        completed,
        pct,
      };
    });
  }, [materials, masterCategories, readIds]);

  const readCount = materials.filter((m) => readIds.has(m.id)).length;
  const progressPct =
    materials.length > 0 ? Math.round((readCount / materials.length) * 100) : 0;

  const activeItems = useMemo(() => {
    if (!selectedGroup) return [];
    const q = search.trim().toLowerCase();
    return materials.filter((m) => {
      const groupName = m.folder?.name ?? 'General';
      if (groupName !== selectedGroup) return false;
      if (selectedType !== 'ALL' && m.materialType !== selectedType) return false;
      if (q) {
        const hay = `${m.title} ${m.description ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [materials, selectedGroup, selectedType, search]);

  const filteredGroups = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return groupSummaries;
    return groupSummaries.filter(
      (g) =>
        g.name.toLowerCase().includes(q) ||
        g.items.some((m) => m.title.toLowerCase().includes(q)),
    );
  }, [groupSummaries, search]);

  const activeGroupObj = selectedGroup
    ? groupSummaries.find((g) => g.name === selectedGroup) ?? null
    : null;
  const heroTotal = activeGroupObj ? activeGroupObj.count : materials.length;
  const heroCompleted = activeGroupObj ? activeGroupObj.completed : readCount;
  const heroPct = heroTotal > 0 ? Math.round((heroCompleted / heroTotal) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Top Back Navigation */}
      <div className="flex flex-wrap items-center gap-3 text-xs">
        {selectedGroup ? (
          <button
            type="button"
            onClick={() => {
              setSelectedGroup(null);
              setSearch('');
              setSelectedType('ALL');
            }}
            className="inline-flex items-center gap-1 font-semibold text-[#4F46E5] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>All Study Groups</span>
          </button>
        ) : (
          <Link href="/study" className="font-medium text-[#4F46E5] hover:underline">
            ← Back to Study &amp; Revision
          </Link>
        )}
      </div>

      {/* Dark Navy Study Hub Launchpad */}
      <section className="grid gap-6 rounded-3xl bg-[#0F172A] p-6 text-white shadow-md lg:grid-cols-12 lg:items-center">
        <div className="space-y-2 lg:col-span-7">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-cyan-300">
              <BookOpen className="h-3.5 w-3.5" />
              <span>{selectedGroup ? `Group · ${selectedGroup}` : 'Study Hub & Notes'}</span>
            </div>
            <div className="inline-flex items-center gap-1 rounded-full border border-amber-400/30 bg-amber-500/20 px-3 py-1 text-[11px] font-bold text-amber-200">
              <Flame className="h-3.5 w-3.5 text-amber-300" />
              <span>{streakDays}d reading streak</span>
            </div>
          </div>
          <h1 className="text-2xl font-extrabold sm:text-3xl">
            {selectedGroup ?? 'Study Materials'}
          </h1>
          <p className="max-w-xl text-xs leading-relaxed text-slate-300 sm:text-sm">
            {selectedGroup
              ? `Browse notes, PDFs, and practice quizzes inside ${selectedGroup}.`
              : 'Choose an exam group below to explore structured notes, PDFs, and inline practice MCQs.'}
          </p>
        </div>

        <div className="space-y-3 rounded-2xl border border-white/15 bg-white/5 p-4 lg:col-span-5">
          <div className="grid grid-cols-3 gap-2 text-center text-xs">
            <div className="rounded-xl bg-white/10 p-2.5">
              <div className="text-lg font-extrabold text-white">
                {activeGroupObj ? 1 : groupSummaries.length}
              </div>
              <div className="text-[10px] text-slate-300">
                {activeGroupObj ? 'Active Group' : 'Groups'}
              </div>
            </div>
            <div className="rounded-xl bg-white/10 p-2.5">
              <div className="text-lg font-extrabold text-cyan-300">{heroTotal}</div>
              <div className="text-[10px] text-slate-300">Resources</div>
            </div>
            <div className="rounded-xl bg-white/10 p-2.5">
              <div className="text-lg font-extrabold text-emerald-300">{heroCompleted}</div>
              <div className="text-[10px] text-slate-300">Completed</div>
            </div>
          </div>
          <div className="space-y-1">
            <div className="flex justify-between text-[11px] text-slate-300">
              <span>{activeGroupObj ? `${activeGroupObj.name} Progress` : 'Overall Progress'}</span>
              <span className="font-bold text-white">
                {heroCompleted} / {heroTotal} ({heroPct}%)
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-white/15">
              <div
                className="h-full rounded-full bg-emerald-400 transition-all"
                style={{ width: `${heroPct}%` }}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Search & Controls Toolbar */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs">
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              selectedGroup
                ? `Search inside ${selectedGroup}...`
                : 'Search exam groups or notes...'
            }
            className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-sm focus:border-[#4F46E5] focus:outline-none"
          />
        </div>

        {selectedGroup && (
          <>
            <select
              value={selectedType}
              onChange={(e) => setSelectedType(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
            >
              <option value="ALL">All Types</option>
              <option value="NOTES">Notes</option>
              <option value="PDF">PDF</option>
              <option value="VIDEO">Video</option>
              <option value="LINK">Link</option>
            </select>
            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5">
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                className={`rounded-lg p-1.5 ${viewMode === 'cards' ? 'bg-white text-[#4F46E5] shadow-xs' : 'text-slate-500'}`}
                title="Cards view"
              >
                <LayoutGrid className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`rounded-lg p-1.5 ${viewMode === 'list' ? 'bg-white text-[#4F46E5] shadow-xs' : 'text-slate-500'}`}
                title="List view"
              >
                <List className="h-4 w-4" />
              </button>
            </div>
          </>
        )}
      </div>

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
          Loading study materials...
        </div>
      ) : !selectedGroup ? (
        /* Step 1: Group Tiles Grid */
        filteredGroups.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
            No study groups found.
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredGroups.map((g) => (
              <button
                key={g.name}
                type="button"
                onClick={() => {
                  setSelectedGroup(g.name);
                  setSearch('');
                }}
                className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 text-left shadow-xs transition-all hover:border-indigo-300 hover:shadow-md"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="rounded-xl bg-indigo-50 p-3 text-[#4F46E5]">
                      <FolderOpen className="h-6 w-6" />
                    </span>
                    <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700">
                      {g.count} {g.count === 1 ? 'Note' : 'Notes'}
                    </span>
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-slate-900 group-hover:text-[#4F46E5]">
                      {g.name}
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {g.description
                        ? g.description
                        : `${g.completed} / ${g.count} completed · Includes practice MCQs`}
                    </p>
                  </div>
                </div>

                <div className="mt-5 space-y-2.5">
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-emerald-500 transition-all"
                      style={{ width: `${g.pct}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-xs font-semibold text-[#4F46E5]">
                    <span>Open Group</span>
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                  </div>
                </div>
              </button>
            ))}
          </div>
        )
      ) : (
        /* Step 2: Study Materials Inside Selected Group */
        activeItems.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
            No study materials match your filter inside {selectedGroup}.
          </div>
        ) : (
          <div
            className={
              viewMode === 'cards'
                ? 'grid gap-4 sm:grid-cols-2 lg:grid-cols-3'
                : 'divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white shadow-xs'
            }
          >
            {activeItems.map((m) => {
              const extUrl = m.versions[0]?.externalUrl;
              const isRead = readIds.has(m.id);
              const readMins = estimateReadingMinutes(m.description);
              const isNote = m.materialType === 'NOTES';

              if (viewMode === 'list') {
                return (
                  <div key={m.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
                    <div className="flex min-w-0 items-center gap-3">
                      {m.materialType === 'VIDEO' ? (
                        <Video className="h-4 w-4 shrink-0 text-rose-600" />
                      ) : (
                        <FileText className="h-4 w-4 shrink-0 text-[#4F46E5]" />
                      )}
                      <div className="min-w-0">
                        <div className="truncate font-semibold text-slate-900">{m.title}</div>
                        <div className="text-[11px] text-slate-500">
                          {m.materialType} · {isNote ? `${readMins} min read` : 'Resource'} · ✓ MCQs
                        </div>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        onClick={() => toggleRead(m.id)}
                        className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                          isRead
                            ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                            : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>{isRead ? 'Read' : 'Mark Read'}</span>
                      </button>
                      <Link
                        href={`/study/materials/${m.id}`}
                        className="rounded-lg bg-[#EEF2FF] px-3 py-1 text-xs font-semibold text-[#4F46E5] hover:bg-indigo-100"
                      >
                        {isNote ? 'Read Note →' : 'Open →'}
                      </Link>
                    </div>
                  </div>
                );
              }

              return (
                <div
                  key={m.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition-shadow hover:shadow-md"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        {m.materialType === 'VIDEO' ? (
                          <Video className="h-4 w-4 text-rose-600" />
                        ) : (
                          <FileText className="h-4 w-4 text-[#4F46E5]" />
                        )}
                        <span className="rounded bg-indigo-50 px-2 py-0.5 text-[10px] font-bold uppercase text-[#4F46E5]">
                          {m.materialType}
                        </span>
                        <span className="rounded bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                          ✓ MCQs
                        </span>
                      </div>
                      {isNote && (
                        <span className="text-[11px] text-slate-400">{readMins}m</span>
                      )}
                    </div>
                    <div className="font-bold text-slate-900">{m.title}</div>
                    {m.description && (
                      <p className="line-clamp-2 text-xs text-slate-600">
                        {formatExcerpt(m.description)}
                      </p>
                    )}
                  </div>

                  <div className="mt-4 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => toggleRead(m.id)}
                      className={`inline-flex min-h-[38px] items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-semibold ${
                        isRead
                          ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                          : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>{isRead ? 'Read' : 'Mark Read'}</span>
                    </button>
                    <Link
                      href={`/study/materials/${m.id}`}
                      className="inline-flex min-h-[38px] flex-1 items-center justify-center rounded-xl bg-[#4F46E5] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#4338CA]"
                    >
                      {isNote ? 'Read Note →' : 'Open & Quiz →'}
                    </Link>
                    {extUrl && (
                      <a
                        href={extUrl}
                        target="_blank"
                        rel="noreferrer"
                        title="Open external link"
                        className="inline-flex min-h-[38px] items-center justify-center rounded-xl border border-slate-200 px-2.5 text-slate-600 hover:bg-slate-50"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )
      )}
    </div>
  );
}
