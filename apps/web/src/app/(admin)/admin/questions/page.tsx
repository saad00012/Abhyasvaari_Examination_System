'use client';

import { useEffect, useState } from 'react';
import { FileSpreadsheet, Upload, CheckCircle2 } from 'lucide-react';
import { apiFetch, API_URL } from '@/lib/api';

interface TaxonomyTree {
  categories: Array<{ id: string; slug: string; translations: Array<{ name: string }> }>;
  subjects: Array<{ id: string; name: string; categoryId: string | null }>;
  topics: Array<{ id: string; name: string; subjectId: string }>;
}

interface QuestionRow {
  id: string;
  externalRefId: string | null;
  categoryId: string | null;
  subjectId: string | null;
  topicId: string | null;
  difficulty: 'EASY' | 'MEDIUM' | 'HARD';
  publicationStatus: string;
  reviewStatus: string;
  currentVersion: number;
  versions: Array<{
    id: string;
    translations: Array<{ language: string; questionText: string; explanationText?: string | null }>;
    options: Array<{
      optionKey: string;
      translations: Array<{ language: string; text: string }>;
    }>;
    correctOptions: Array<{ optionKey: string }>;
  }>;
}

interface QuestionList {
  items: QuestionRow[];
  total: number;
}

interface ParsedRow {
  questionText: string;
  optionA: string;
  optionB: string;
  optionC?: string;
  optionD?: string;
  correctOptionKey: 'A' | 'B' | 'C' | 'D';
  explanationText?: string;
}

type Lang = 'en' | 'mr' | 'hi';

function extractCellText(val: unknown): string {
  if (val == null) return '';
  if (typeof val === 'string') return val.trim();
  if (typeof val === 'number' || typeof val === 'boolean') return String(val).trim();
  if (typeof val === 'object') {
    const obj = val as Record<string, unknown>;
    if (Array.isArray(obj.richText)) {
      return obj.richText.map((p: { text?: string }) => p.text ?? '').join('').trim();
    }
    if (obj.result !== undefined && obj.result !== null) {
      return extractCellText(obj.result);
    }
    if (obj.text !== undefined) return String(obj.text).trim();
  }
  return '';
}

export default function AdminQuestionsPage() {
  const [data, setData] = useState<QuestionList | null>(null);
  const [taxonomy, setTaxonomy] = useState<TaxonomyTree>({ categories: [], subjects: [], topics: [] });
  const [search, setSearch] = useState('');
  const [filterCatId, setFilterCatId] = useState('');
  const [filterSubId, setFilterSubId] = useState('');
  const [filterTopicId, setFilterTopicId] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [activeLang, setActiveLang] = useState<Lang>('en');
  const [busy, setBusy] = useState(false);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  // Manual Editor state
  const [categoryId, setCategoryId] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [topicId, setTopicId] = useState('');
  const [qText, setQText] = useState<Record<Lang, string>>({ en: '', mr: '', hi: '' });
  const [expText, setExpText] = useState<Record<Lang, string>>({ en: '', mr: '', hi: '' });
  const [optText, setOptText] = useState<Record<'A' | 'B' | 'C' | 'D', Record<Lang, string>>>({
    A: { en: '', mr: '', hi: '' },
    B: { en: '', mr: '', hi: '' },
    C: { en: '', mr: '', hi: '' },
    D: { en: '', mr: '', hi: '' },
  });
  const [correct, setCorrect] = useState<'A' | 'B' | 'C' | 'D'>('A');
  const [difficulty, setDifficulty] = useState<'EASY' | 'MEDIUM' | 'HARD'>('MEDIUM');

  // Bulk Excel-to-Topic Import state
  const [impCatId, setImpCatId] = useState('');
  const [impSubId, setImpSubId] = useState('');
  const [impTopicId, setImpTopicId] = useState('');
  const [impStatus, setImpStatus] = useState<'PUBLISHED' | 'DRAFT'>('PUBLISHED');
  const [impFileName, setImpFileName] = useState('');
  const [parsedRows, setParsedRows] = useState<ParsedRow[]>([]);

  async function loadQuestions(q = search, catId = filterCatId, subId = filterSubId, topId = filterTopicId) {
    try {
      const qs = new URLSearchParams({ page: '1', limit: '50' });
      if (q.trim()) qs.set('search', q.trim());
      if (catId) qs.set('categoryId', catId);
      if (subId) qs.set('subjectId', subId);
      if (topId) qs.set('topicId', topId);
      const res = await apiFetch<QuestionList>(`/admin/questions?${qs.toString()}`);
      setData(res);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load questions');
    }
  }

  useEffect(() => {
    void loadQuestions('', '', '', '');
    apiFetch<TaxonomyTree>('/admin/taxonomy/tree')
      .then(setTaxonomy)
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!openMenuId) return;
    const handleClose = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest('[data-question-menu]')) return;
      setOpenMenuId(null);
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpenMenuId(null);
    };
    document.addEventListener('mousedown', handleClose);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleClose);
      document.removeEventListener('keydown', handleKey);
    };
  }, [openMenuId]);

  useEffect(() => {
    if (!statusMsg) return;
    const t = setTimeout(() => setStatusMsg(null), 4000);
    return () => clearTimeout(t);
  }, [statusMsg]);

  async function handleExcelFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setStatusMsg(null);
    setImpFileName(file.name);

    try {
      const buffer = await file.arrayBuffer();
      const ExcelJS = (await import('exceljs')).default;
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(buffer);

      const qSheet = workbook.getWorksheet('Questions');
      const fallbackSheet = workbook.worksheets.find(
        (s) => s.state !== 'hidden' && s.name !== 'Exam Info',
      );
      const sheet = qSheet ?? fallbackSheet;
      if (!sheet) {
        setError('No Questions worksheet found in Excel file.');
        return;
      }

      const headers: string[] = [];
      sheet.getRow(1).eachCell((cell, colNumber) => {
        headers[colNumber] = extractCellText(cell.value).toLowerCase();
      });

      const findCol = (...candidates: string[]) =>
        headers.findIndex((h) => h && candidates.some((c) => h === c || h.includes(c)));

      const qCol = findCol('question text', 'question_en', 'question');
      const aCol = findCol('option a', 'option_a_en', 'option_a');
      const bCol = findCol('option b', 'option_b_en', 'option_b');
      const cCol = findCol('option c', 'option_c_en', 'option_c');
      const dCol = findCol('option d', 'option_d_en', 'option_d');
      const ansCol = findCol('correct (1-4)', 'correct_answer', 'correct', 'answer');
      const expCol = findCol('reason / explanation', 'reason', 'explanation_en', 'explanation');

      const items: ParsedRow[] = [];
      sheet.eachRow((row, rowNumber) => {
        if (rowNumber === 1) return;
        const qT = qCol > 0 ? extractCellText(row.getCell(qCol).value) : '';
        const oA = aCol > 0 ? extractCellText(row.getCell(aCol).value) : '';
        const oB = bCol > 0 ? extractCellText(row.getCell(bCol).value) : '';
        const ansRaw = ansCol > 0 ? extractCellText(row.getCell(ansCol).value).toUpperCase() : 'A';
        const numMap: Record<string, 'A' | 'B' | 'C' | 'D'> = {
          '1': 'A', '2': 'B', '3': 'C', '4': 'D',
          A: 'A', B: 'B', C: 'C', D: 'D',
        };
        if (!qT || !oA || !oB) return;

        items.push({
          questionText: qT,
          optionA: oA,
          optionB: oB,
          optionC: cCol > 0 ? extractCellText(row.getCell(cCol).value) || undefined : undefined,
          optionD: dCol > 0 ? extractCellText(row.getCell(dCol).value) || undefined : undefined,
          correctOptionKey: numMap[ansRaw] ?? 'A',
          explanationText: expCol > 0 ? extractCellText(row.getCell(expCol).value) || undefined : undefined,
        });
      });

      setParsedRows(items);
      if (items.length === 0) {
        setError('No valid MCQ rows found in the Excel sheet.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to parse Excel file');
    }
  }

  async function handleConfirmBulkImport() {
    if (parsedRows.length === 0) return;
    setBusy(true);
    setError(null);
    setStatusMsg(null);
    try {
      const res = await apiFetch<{ importedCount: number }>('/admin/questions/bulk-import', {
        method: 'POST',
        body: JSON.stringify({
          categoryId: impCatId || null,
          subjectId: impSubId || null,
          topicId: impTopicId || null,
          publicationStatus: impStatus,
          items: parsedRows,
        }),
      });
      setStatusMsg(`Successfully imported ${res.importedCount} questions into the Question Bank!`);
      setParsedRows([]);
      setImpFileName('');
      setShowImport(false);
      await loadQuestions();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Bulk import failed');
    } finally {
      setBusy(false);
    }
  }

  function resetForm() {
    setEditingId(null);
    setCategoryId('');
    setSubjectId('');
    setTopicId('');
    setQText({ en: '', mr: '', hi: '' });
    setExpText({ en: '', mr: '', hi: '' });
    setOptText({
      A: { en: '', mr: '', hi: '' },
      B: { en: '', mr: '', hi: '' },
      C: { en: '', mr: '', hi: '' },
      D: { en: '', mr: '', hi: '' },
    });
    setCorrect('A');
    setDifficulty('MEDIUM');
    setActiveLang('en');
  }

  async function handleDeleteQuestion(q: QuestionRow) {
    const preview = q.versions[0]?.translations[0]?.questionText ?? q.id;
    const shortText = preview.length > 60 ? `${preview.slice(0, 60)}...` : preview;
    if (!window.confirm(`Delete question "${shortText}" from Question Bank?`)) {
      return;
    }
    setBusy(true);
    setError(null);
    setStatusMsg(null);
    try {
      await apiFetch(`/admin/questions/${q.id}`, { method: 'DELETE' });
      setStatusMsg('Question deleted from Question Bank.');
      await loadQuestions();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete question');
    } finally {
      setBusy(false);
    }
  }

  function startEdit(row: QuestionRow) {
    const v = row.versions[0];
    if (!v) return;
    setEditingId(row.id);
    setCategoryId(row.categoryId ?? '');
    setSubjectId(row.subjectId ?? '');
    setTopicId(row.topicId ?? '');
    setDifficulty(row.difficulty);
    setCorrect((v.correctOptions[0]?.optionKey as 'A' | 'B' | 'C' | 'D') ?? 'A');

    const nextQ: Record<Lang, string> = { en: '', mr: '', hi: '' };
    const nextExp: Record<Lang, string> = { en: '', mr: '', hi: '' };
    for (const t of v.translations) {
      if (t.language === 'en' || t.language === 'mr' || t.language === 'hi') {
        nextQ[t.language] = t.questionText;
        nextExp[t.language] = t.explanationText ?? '';
      }
    }
    setQText(nextQ);
    setExpText(nextExp);

    const nextOpts: Record<'A' | 'B' | 'C' | 'D', Record<Lang, string>> = {
      A: { en: '', mr: '', hi: '' },
      B: { en: '', mr: '', hi: '' },
      C: { en: '', mr: '', hi: '' },
      D: { en: '', mr: '', hi: '' },
    };
    for (const o of v.options) {
      if (o.optionKey === 'A' || o.optionKey === 'B' || o.optionKey === 'C' || o.optionKey === 'D') {
        for (const t of o.translations) {
          if (t.language === 'en' || t.language === 'mr' || t.language === 'hi') {
            nextOpts[o.optionKey][t.language] = t.text;
          }
        }
      }
    }
    setOptText(nextOpts);
    setShowForm(true);
    setShowImport(false);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const langs: Lang[] = (['en', 'mr', 'hi'] as Lang[]).filter((l) => qText[l].trim().length > 0);
      if (langs.length === 0) {
        setError('Enter question text in at least one language.');
        setBusy(false);
        return;
      }

      const payload = {
        categoryId: categoryId || null,
        subjectId: subjectId || null,
        topicId: topicId || null,
        difficulty,
        defaultMarks: 2,
        negativeMarks: 0.5,
        translations: langs.map((l) => ({
          language: l,
          questionText: qText[l].trim(),
          explanationText: expText[l].trim() || undefined,
        })),
        options: (['A', 'B', 'C', 'D'] as const).map((key, idx) => ({
          optionKey: key,
          displayOrder: idx,
          translations: langs
            .filter((l) => optText[key][l].trim().length > 0)
            .map((l) => ({ language: l, text: optText[key][l].trim() })),
        })),
        correctOptionKey: correct,
      };

      if (editingId) {
        await apiFetch(`/admin/questions/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
      } else {
        await apiFetch('/admin/questions', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }

      resetForm();
      setShowForm(false);
      await loadQuestions();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save question');
    } finally {
      setBusy(false);
    }
  }

  async function transition(id: string, action: 'submit-review' | 'approve' | 'reject' | 'publish') {
    setBusy(true);
    try {
      await apiFetch(`/admin/questions/${id}/${action}`, { method: 'POST' });
      await loadQuestions();
    } catch (err) {
      setError(err instanceof Error ? err.message : `Failed to ${action}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-7xl min-w-0 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Question Bank</h1>
          <p className="text-sm text-slate-500">
            Import hundreds of questions into a specific Exam Category, Subject, and Topic.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setShowImport((v) => !v);
              setShowForm(false);
            }}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[#047857] px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
          >
            <FileSpreadsheet className="h-4 w-4" />
            <span>{showImport ? 'Close Excel Import' : 'Bulk Import to Topic (.xlsx)'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              if (showForm) resetForm();
              setShowForm((v) => !v);
              setShowImport(false);
            }}
            className="min-h-[40px] rounded-xl bg-[#4F46E5] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4338CA]"
          >
            {showForm ? 'Close Editor' : '+ New Question'}
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-800">
          {statusMsg}
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          {error}
        </div>
      )}

      {/* Bulk Import to Topic Panel */}
      {showImport && (
        <div className="space-y-4 rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Bulk Import Questions into Category / Subject / Topic
              </h2>
              <p className="text-xs text-slate-500">
                Pick the target Exam Category (e.g. MPSC), Subject, and Topic, then upload your `.xlsx` file.
              </p>
            </div>
            <a
              href={`${API_URL}/admin/imports/template?type=questions`}
              className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Download Sample .xlsx
            </a>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <select
              value={impCatId}
              onChange={(e) => setImpCatId(e.target.value)}
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
            >
              <option value="">Select Category (e.g. MPSC)</option>
              {taxonomy.categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.translations[0]?.name ?? c.slug}
                </option>
              ))}
            </select>
            <select
              value={impSubId}
              onChange={(e) => {
                setImpSubId(e.target.value);
                setImpTopicId('');
              }}
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
            >
              <option value="">Select Subject (optional)</option>
              {taxonomy.subjects
                .filter((s) => !impCatId || !s.categoryId || s.categoryId === impCatId)
                .map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
            </select>
            <select
              value={impTopicId}
              onChange={(e) => setImpTopicId(e.target.value)}
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
            >
              <option value="">Select Topic (optional)</option>
              {taxonomy.topics
                .filter((t) => !impSubId || t.subjectId === impSubId)
                .map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
            </select>
            <select
              value={impStatus}
              onChange={(e) => setImpStatus(e.target.value as 'PUBLISHED' | 'DRAFT')}
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
            >
              <option value="PUBLISHED">Publish Immediately</option>
              <option value="DRAFT">Save as Draft</option>
            </select>
          </div>

          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-emerald-300 bg-emerald-50/40 p-6 text-sm font-medium text-emerald-800 hover:bg-emerald-50">
            <Upload className="h-5 w-5" />
            <span>{impFileName || 'Choose .xlsx file with 100s of questions'}</span>
            <input type="file" accept=".xlsx" onChange={handleExcelFile} className="hidden" />
          </label>

          {parsedRows.length > 0 && (
            <div className="space-y-3">
              <div className="text-xs font-semibold text-slate-700">
                Ready to import {parsedRows.length} questions
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={handleConfirmBulkImport}
                className="inline-flex items-center gap-2 rounded-xl bg-[#047857] px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>{busy ? 'Importing...' : `Import ${parsedRows.length} Questions`}</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Manual Question Editor */}
      {showForm && (
        <form onSubmit={handleSave} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold text-slate-900">
              {editingId ? 'Edit Question (Creates New Version)' : 'Create Multilingual MCQ'}
            </h2>
            <div className="flex gap-1 rounded-lg bg-slate-100 p-1 text-xs font-medium">
              {(['en', 'mr', 'hi'] as Lang[]).map((l) => (
                <button
                  key={l}
                  type="button"
                  onClick={() => setActiveLang(l)}
                  className={`rounded-md px-3 py-1.5 uppercase ${
                    activeLang === l ? 'bg-white text-[#4F46E5] shadow-sm' : 'text-slate-600'
                  }`}
                >
                  {l === 'en' ? 'English' : l === 'mr' ? 'मराठी (MR)' : 'हिन्दी (HI)'}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
              <option value="">(Category)</option>
              {taxonomy.categories.map((c) => (
                <option key={c.id} value={c.id}>{c.translations[0]?.name ?? c.slug}</option>
              ))}
            </select>
            <select value={subjectId} onChange={(e) => setSubjectId(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
              <option value="">(Subject)</option>
              {taxonomy.subjects.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
            <select value={topicId} onChange={(e) => setTopicId(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
              <option value="">(Topic)</option>
              {taxonomy.topics
                .filter((t) => !subjectId || t.subjectId === subjectId)
                .map((t) => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
            </select>
          </div>

          <textarea
            rows={2}
            placeholder={`Question (${activeLang.toUpperCase()})`}
            value={qText[activeLang]}
            onChange={(e) => setQText((p) => ({ ...p, [activeLang]: e.target.value }))}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />

          <div className="grid gap-3 sm:grid-cols-2">
            {(['A', 'B', 'C', 'D'] as const).map((key) => (
              <input
                key={key}
                placeholder={`Option ${key} (${activeLang.toUpperCase()})`}
                value={optText[key][activeLang]}
                onChange={(e) =>
                  setOptText((p) => ({
                    ...p,
                    [key]: { ...p[key], [activeLang]: e.target.value },
                  }))
                }
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            ))}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <select value={correct} onChange={(e) => setCorrect(e.target.value as 'A' | 'B' | 'C' | 'D')} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
              <option value="A">Correct: A</option>
              <option value="B">Correct: B</option>
              <option value="C">Correct: C</option>
              <option value="D">Correct: D</option>
            </select>
            <select value={difficulty} onChange={(e) => setDifficulty(e.target.value as 'EASY' | 'MEDIUM' | 'HARD')} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
              <option value="EASY">EASY</option>
              <option value="MEDIUM">MEDIUM</option>
              <option value="HARD">HARD</option>
            </select>
          </div>

          <input
            type="text"
            placeholder={`Reason / Explanation (${activeLang.toUpperCase()}, optional)`}
            value={expText[activeLang]}
            onChange={(e) => setExpText((p) => ({ ...p, [activeLang]: e.target.value }))}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />

          <button type="submit" disabled={busy} className="min-h-[40px] rounded-xl bg-[#16A34A] px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50">
            {editingId ? 'Save as New Version' : 'Save Draft Question'}
          </button>
        </form>
      )}

      {/* Search & Category/Subject/Topic Filters */}
      <div className="flex flex-wrap gap-2">
        <input
          type="text"
          placeholder="Search questions..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="min-w-[180px] flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
        />
        <select
          value={filterCatId}
          onChange={(e) => {
            setFilterCatId(e.target.value);
            void loadQuestions(search, e.target.value, filterSubId, filterTopicId);
          }}
          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="">All Categories</option>
          {taxonomy.categories.map((c) => (
            <option key={c.id} value={c.id}>{c.translations[0]?.name ?? c.slug}</option>
          ))}
        </select>
        <select
          value={filterSubId}
          onChange={(e) => {
            setFilterSubId(e.target.value);
            setFilterTopicId('');
            void loadQuestions(search, filterCatId, e.target.value, '');
          }}
          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="">All Subjects</option>
          {taxonomy.subjects.map((s) => (
            <option key={s.id} value={s.id}>{s.name}</option>
          ))}
        </select>
        <select
          value={filterTopicId}
          onChange={(e) => {
            setFilterTopicId(e.target.value);
            void loadQuestions(search, filterCatId, filterSubId, e.target.value);
          }}
          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="">All Topics</option>
          {taxonomy.topics
            .filter((t) => !filterSubId || t.subjectId === filterSubId)
            .map((t) => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
        </select>
        <button
          type="button"
          onClick={() => loadQuestions(search, filterCatId, filterSubId, filterTopicId)}
          className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium hover:bg-slate-50"
        >
          Filter
        </button>
      </div>

      {data && (
        <div
          className={`overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm ${
            data.items.length > 0 ? 'min-h-[260px]' : ''
          }`}
        >
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Question ({data.total} total)</th>
                <th className="px-4 py-3">Ver / Diff</th>
                <th className="px-4 py-3">Review / Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.items.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-6 text-center text-slate-500">
                    No questions match these filters.
                  </td>
                </tr>
              ) : (
                data.items.map((q, idx) => {
                  const isMenuOpen = openMenuId === q.id;
                  const openUpward =
                    data.items.length > 2 && idx >= data.items.length - 2;
                  return (
                    <tr key={q.id} className="hover:bg-slate-50/70">
                      <td className="max-w-md truncate px-4 py-3 font-medium text-slate-900">
                        {q.versions[0]?.translations[0]?.questionText ?? q.id}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        v{q.currentVersion} · {q.difficulty}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <span className="rounded bg-slate-100 px-2 py-0.5 font-medium">{q.reviewStatus}</span>
                        {q.publicationStatus !== q.reviewStatus && (
                          <>
                            {' '}
                            <span className="rounded bg-indigo-50 px-2 py-0.5 font-medium text-[#4F46E5]">
                              {q.publicationStatus}
                            </span>
                          </>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div
                          data-question-menu
                          className="relative inline-block text-left"
                        >
                          <button
                            type="button"
                            aria-label="Question actions"
                            aria-expanded={isMenuOpen}
                            onClick={() =>
                              setOpenMenuId((prev) => (prev === q.id ? null : q.id))
                            }
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                          >
                            <svg
                              viewBox="0 0 20 20"
                              fill="currentColor"
                              className="h-4 w-4"
                              aria-hidden="true"
                            >
                              <path d="M10 3a1.5 1.5 0 110 3 1.5 1.5 0 010-3zM10 8.5a1.5 1.5 0 110 3 1.5 1.5 0 010-3zM11.5 15.5a1.5 1.5 0 10-3 0 1.5 1.5 0 003 0z" />
                            </svg>
                          </button>

                          {isMenuOpen && (
                            <div
                              className={`absolute right-0 z-30 w-44 rounded-xl border border-slate-200 bg-white py-1 shadow-lg ${
                                openUpward ? 'bottom-full mb-1' : 'top-full mt-1'
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  startEdit(q);
                                }}
                                className="flex w-full items-center px-3.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50"
                              >
                                Edit Question
                              </button>
                              {q.reviewStatus === 'DRAFT' && (
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    void transition(q.id, 'submit-review');
                                  }}
                                  className="flex w-full items-center px-3.5 py-2 text-left text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50"
                                >
                                  Submit for Review
                                </button>
                              )}
                              {q.reviewStatus === 'IN_REVIEW' && (
                                <>
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => {
                                      setOpenMenuId(null);
                                      void transition(q.id, 'approve');
                                    }}
                                    className="flex w-full items-center px-3.5 py-2 text-left text-xs font-medium text-emerald-700 hover:bg-emerald-50 disabled:opacity-50"
                                  >
                                    Approve
                                  </button>
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => {
                                      setOpenMenuId(null);
                                      void transition(q.id, 'reject');
                                    }}
                                    className="flex w-full items-center px-3.5 py-2 text-left text-xs font-medium text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                                  >
                                    Reject
                                  </button>
                                </>
                              )}
                              {q.reviewStatus === 'APPROVED' &&
                                q.publicationStatus !== 'PUBLISHED' && (
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => {
                                      setOpenMenuId(null);
                                      void transition(q.id, 'publish');
                                    }}
                                    className="flex w-full items-center px-3.5 py-2 text-left text-xs font-medium text-[#4F46E5] hover:bg-indigo-50 disabled:opacity-50"
                                  >
                                    Publish
                                  </button>
                                )}
                              <div className="my-1 border-t border-slate-100" />
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => {
                                  setOpenMenuId(null);
                                  void handleDeleteQuestion(q);
                                }}
                                className="flex w-full items-center px-3.5 py-2 text-left text-xs font-medium text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                              >
                                Delete Question
                              </button>
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
