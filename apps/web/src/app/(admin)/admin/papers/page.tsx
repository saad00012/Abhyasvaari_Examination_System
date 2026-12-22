'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  RefreshCw,
  PlusSquare,
  FileSpreadsheet,
  Plus,
  Clock,
  CheckCircle2,
  Eye,
  Lock,
  Upload,
} from 'lucide-react';
import { apiFetch, API_URL } from '@/lib/api';
import { ExamInfoPopover } from '@/components/ExamInfoPopover';

interface TaxonomyTree {
  categories: Array<{ id: string; slug: string; translations: Array<{ name: string }> }>;
  subjects: Array<{ id: string; name: string }>;
}

interface AdminExamItem {
  id: string;
  categoryId: string | null;
  slug: string;
  status: string;
  mode: string;
  durationSeconds: number;
  totalQuestions: number;
  maxMarks: string | number;
  versions: Array<{ title: string; description?: string | null }>;
}

interface ParsedMcqRow {
  questionText: string;
  questionMr?: string;
  questionHi?: string;
  optionA: string;
  optionB: string;
  optionC?: string;
  optionD?: string;
  correctOptionKey: 'A' | 'B' | 'C' | 'D';
  marks: number;
  negativeMarks: number;
  explanationText?: string;
}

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

export default function AdminQuestionPapersPage() {
  const [exams, setExams] = useState<AdminExamItem[]>([]);
  const [taxonomy, setTaxonomy] = useState<TaxonomyTree>({ categories: [], subjects: [] });
  const [showCreate, setShowCreate] = useState(false);
  const [showExcel, setShowExcel] = useState(false);
  const [filterCat, setFilterCat] = useState('');
  const [filterMode, setFilterMode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Edit Exam Modal state
  const [editingExam, setEditingExam] = useState<AdminExamItem | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editCategoryId, setEditCategoryId] = useState('');
  const [editMode, setEditMode] = useState<string>('MOCK_TEST');
  const [editDurationMins, setEditDurationMins] = useState(45);

  // New Exam Configuration form state
  const [title, setTitle] = useState('');
  const [subjectDesc, setSubjectDesc] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [mode, setMode] = useState<'MOCK_TEST' | 'DAILY_QUIZ' | 'PREVIOUS_YEAR' | 'STANDARD' | 'PRACTICE'>('MOCK_TEST');
  const [passPercent, setPassPercent] = useState(40);
  const [durationMins, setDurationMins] = useState(45);

  // Inline Excel Import state
  const [targetExamId, setTargetExamId] = useState('');
  const [newPaperName, setNewPaperName] = useState('');
  const [impCategoryId, setImpCategoryId] = useState('');
  const [impMode, setImpMode] = useState<'MOCK_TEST' | 'DAILY_QUIZ' | 'PREVIOUS_YEAR' | 'STANDARD' | 'PRACTICE'>('MOCK_TEST');
  const [impDurationMins, setImpDurationMins] = useState(45);
  const [impPassPercent, setImpPassPercent] = useState(40);
  const [impPosMarks, setImpPosMarks] = useState(2);
  const [impNegMarks, setImpNegMarks] = useState(0.5);
  const [parsedRows, setParsedRows] = useState<ParsedMcqRow[]>([]);
  const [excelFileName, setExcelFileName] = useState('');

  async function loadAll() {
    try {
      const [exData, taxData] = await Promise.all([
        apiFetch<AdminExamItem[]>('/admin/exams'),
        apiFetch<TaxonomyTree>('/admin/taxonomy/tree'),
      ]);
      setExams(exData);
      setTaxonomy(taxData);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load question papers');
    }
  }

  useEffect(() => {
    void loadAll();
  }, []);

  async function handleCreateExam(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const slugBase = title
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
      const slug = `${slugBase || 'exam'}-${Date.now().toString().slice(-5)}`;

      await apiFetch('/admin/exams', {
        method: 'POST',
        body: JSON.stringify({
          categoryId: categoryId || null,
          title: title.trim(),
          description: subjectDesc.trim() || undefined,
          slug,
          mode,
          durationSeconds: Math.max(1, durationMins) * 60,
          passingMarks: passPercent,
          questionVersionIds: [],
        }),
      });

      setTitle('');
      setSubjectDesc('');
      setShowCreate(false);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create exam');
    } finally {
      setBusy(false);
    }
  }

  async function handleExcelFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setStatusMsg(null);
    setExcelFileName(file.name);
    if (!newPaperName) {
      setNewPaperName(file.name.replace(/\.(xlsx|csv)$/i, ''));
    }

    try {
      const buffer = await file.arrayBuffer();
      const ExcelJS = (await import('exceljs')).default;
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(buffer);

      let examPosMarks = impPosMarks;
      let examNegMarks = impNegMarks;
      const infoSheet = workbook.getWorksheet('Exam Info');
      if (infoSheet) {
        const examName = extractCellText(infoSheet.getCell('B3').value);
        const dur = Number(extractCellText(infoSheet.getCell('B7').value));
        const passPct = Number(extractCellText(infoSheet.getCell('B11').value));
        const posM = Number(extractCellText(infoSheet.getCell('B12').value));
        const negM = Number(extractCellText(infoSheet.getCell('B13').value));
        if (examName) setNewPaperName(examName);
        if (!Number.isNaN(dur) && dur > 0) setImpDurationMins(dur);
        if (!Number.isNaN(passPct) && passPct >= 0) setImpPassPercent(passPct);
        if (!Number.isNaN(posM) && posM > 0) {
          examPosMarks = posM;
          setImpPosMarks(posM);
        }
        if (!Number.isNaN(negM) && negM >= 0) {
          examNegMarks = negM;
          setImpNegMarks(negM);
        }
      }

      // Use Questions sheet, or fallback to first visible non-config sheet
      const qSheet = workbook.getWorksheet('Questions');
      const fallbackSheet = workbook.worksheets.find(
        (s) => s.state !== 'hidden' && s.name !== 'Exam Info',
      );
      const targetSheets = qSheet
        ? [qSheet]
        : fallbackSheet
          ? [fallbackSheet]
          : [];

      const items: ParsedMcqRow[] = [];

      for (const sheet of targetSheets) {
        const headers: string[] = [];
        sheet.getRow(1).eachCell((cell, colNumber) => {
          headers[colNumber] = extractCellText(cell.value).toLowerCase();
        });

        const findCol = (...candidates: string[]) =>
          headers.findIndex((h) => h && candidates.some((c) => h === c || h.includes(c)));

        const qCol = findCol('question text', 'question_en', 'question');
        const qMrCol = findCol('question_mr');
        const qHiCol = findCol('question_hi');
        const aCol = findCol('option a', 'option_a_en', 'option_a');
        const bCol = findCol('option b', 'option_b_en', 'option_b');
        const cCol = findCol('option c', 'option_c_en', 'option_c');
        const dCol = findCol('option d', 'option_d_en', 'option_d');
        const ansCol = findCol('correct (1-4)', 'correct_answer', 'correct', 'answer');
        const expCol = findCol('reason / explanation', 'reason', 'explanation_en', 'explanation');

        sheet.eachRow((row, rowNumber) => {
          if (rowNumber === 1) return;
          const qText = qCol > 0 ? extractCellText(row.getCell(qCol).value) : '';
          const optA = aCol > 0 ? extractCellText(row.getCell(aCol).value) : '';
          const optB = bCol > 0 ? extractCellText(row.getCell(bCol).value) : '';
          const ansRaw = ansCol > 0 ? extractCellText(row.getCell(ansCol).value).toUpperCase() : 'A';
          const numMap: Record<string, 'A' | 'B' | 'C' | 'D'> = {
            '1': 'A',
            '2': 'B',
            '3': 'C',
            '4': 'D',
            A: 'A',
            B: 'B',
            C: 'C',
            D: 'D',
          };
          const correctKey = numMap[ansRaw] ?? 'A';

          if (!qText || !optA || !optB) return;

          items.push({
            questionText: qText,
            questionMr: qMrCol > 0 ? extractCellText(row.getCell(qMrCol).value) || undefined : undefined,
            questionHi: qHiCol > 0 ? extractCellText(row.getCell(qHiCol).value) || undefined : undefined,
            optionA: optA,
            optionB: optB,
            optionC: cCol > 0 ? extractCellText(row.getCell(cCol).value) || undefined : undefined,
            optionD: dCol > 0 ? extractCellText(row.getCell(dCol).value) || undefined : undefined,
            correctOptionKey: correctKey,
            marks: examPosMarks,
            negativeMarks: examNegMarks,
            explanationText: expCol > 0 ? extractCellText(row.getCell(expCol).value) || undefined : undefined,
          });
        });
      }

      setParsedRows(items);
      if (items.length === 0) {
        setError('No valid MCQ rows found. Ensure Question Text, Option A, Option B, and Correct (1-4 or A-D) are filled.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to parse Excel file');
    }
  }

  async function handleConfirmExcelImport() {
    if (parsedRows.length === 0) return;
    setBusy(true);
    setError(null);
    setStatusMsg(null);
    try {
      let examIdToUse = targetExamId;
      if (!examIdToUse) {
        const paperTitle = newPaperName.trim() || 'Imported Question Paper';
        const slugBase = paperTitle
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '');
        const slug = `${slugBase || 'paper'}-${Date.now().toString().slice(-6)}`;
        const created = await apiFetch<{ id: string }>('/admin/exams', {
          method: 'POST',
          body: JSON.stringify({
            categoryId: impCategoryId || null,
            title: paperTitle,
            slug,
            mode: impMode,
            durationSeconds: Math.max(1, impDurationMins) * 60,
            passingMarks: impPassPercent,
            questionVersionIds: [],
          }),
        });
        examIdToUse = created.id;
      }

      const itemsWithMarks = parsedRows.map((row) => ({
        ...row,
        marks: impPosMarks,
        negativeMarks: impNegMarks,
      }));

      await apiFetch(`/admin/exams/${examIdToUse}/import-questions`, {
        method: 'POST',
        body: JSON.stringify({ items: itemsWithMarks }),
      });

      setStatusMsg(`Imported ${parsedRows.length} questions from ${excelFileName} into paper!`);
      setParsedRows([]);
      setExcelFileName('');
      setShowExcel(false);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Excel import failed');
    } finally {
      setBusy(false);
    }
  }

  async function handlePublish(id: string) {
    setBusy(true);
    try {
      await apiFetch(`/admin/exams/${id}/publish`, { method: 'POST' });
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to publish paper');
    } finally {
      setBusy(false);
    }
  }

  async function handleUnpublish(id: string) {
    setBusy(true);
    try {
      await apiFetch(`/admin/exams/${id}/unpublish`, { method: 'POST' });
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to hide paper');
    } finally {
      setBusy(false);
    }
  }

  async function handleDeletePaper(id: string) {
    setBusy(true);
    try {
      await apiFetch(`/admin/exams/${id}`, { method: 'DELETE' });
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete paper');
    } finally {
      setBusy(false);
    }
  }

  function openEditExam(ex: AdminExamItem) {
    setEditingExam(ex);
    setEditTitle(ex.versions[0]?.title ?? ex.slug);
    setEditCategoryId(ex.categoryId ?? '');
    setEditMode(ex.mode);
    setEditDurationMins(Math.max(1, Math.round(ex.durationSeconds / 60)));
  }

  async function handleSaveExamEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingExam || !editTitle.trim()) return;
    setBusy(true);
    setError(null);
    try {
      await apiFetch(`/admin/exams/${editingExam.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          title: editTitle.trim(),
          categoryId: editCategoryId || null,
          mode: editMode,
          durationSeconds: Math.max(1, editDurationMins) * 60,
        }),
      });
      setStatusMsg(`Updated "${editTitle.trim()}" successfully.`);
      setEditingExam(null);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update exam');
    } finally {
      setBusy(false);
    }
  }

  const filtered = exams.filter((ex) => {
    if (filterCat && ex.categoryId !== filterCat) return false;
    if (filterMode && ex.mode !== filterMode) return false;
    return true;
  });

  const catNameMap = new Map(
    taxonomy.categories.map((c) => [c.id, c.translations[0]?.name ?? c.slug]),
  );

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">
          Question Papers &amp; Sets
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Create an Exam first, then add questions or import paper sets directly from Excel.
        </p>
      </div>

      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={() => void loadAll()}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-xs hover:bg-slate-50"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>Refresh Papers</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setShowCreate((v) => !v);
            setShowExcel(false);
          }}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#4F46E5] to-[#7C3AED] px-4 py-2 text-xs font-semibold text-white shadow-sm hover:opacity-95"
        >
          <PlusSquare className="h-3.5 w-3.5" />
          <span>Create New Exam</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setShowExcel((v) => !v);
            setShowCreate(false);
          }}
          className="inline-flex items-center gap-2 rounded-xl bg-[#047857] px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-emerald-800"
        >
          <FileSpreadsheet className="h-3.5 w-3.5" />
          <span>Import from Excel</span>
        </button>

        <Link
          href="/admin/exams"
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-xs hover:bg-slate-50"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Auto-Build Paper</span>
        </Link>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-indigo-100 bg-white/90 px-4 py-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span className="font-bold text-slate-800">Filters:</span>
          <select
            value={filterCat}
            onChange={(e) => setFilterCat(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-medium text-slate-700"
          >
            <option value="">All Categories ({exams.length})</option>
            {taxonomy.categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.translations[0]?.name ?? c.slug}
              </option>
            ))}
          </select>
          <select
            value={filterMode}
            onChange={(e) => setFilterMode(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-medium text-slate-700"
          >
            <option value="">All Modes</option>
            <option value="MOCK_TEST">MOCK_TEST</option>
            <option value="PREVIOUS_YEAR">PREVIOUS_YEAR</option>
            <option value="DAILY_QUIZ">DAILY_QUIZ</option>
            <option value="STANDARD">STANDARD</option>
            <option value="PRACTICE">PRACTICE</option>
          </select>
        </div>
        <span className="text-xs font-medium text-slate-500">
          Showing {filtered.length} of {exams.length} exams
        </span>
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

      {/* Inline Excel Import Panel */}
      {showExcel && (
        <div className="space-y-4 rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Import Question Paper from Excel (.xlsx)
              </h2>
              <p className="text-xs text-slate-500">
                Enter exam details below, download the Questions-only Excel template, and import MCQs directly.
              </p>
            </div>
            <a
              href={`${API_URL}/admin/imports/template?type=questions`}
              className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Download Sample .xlsx
            </a>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Target Exam (or create new)
              </label>
              <select
                value={targetExamId}
                onChange={(e) => setTargetExamId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              >
                <option value="">+ Create New Exam</option>
                {exams.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.versions[0]?.title ?? ex.slug} ({ex.totalQuestions} Qs)
                  </option>
                ))}
              </select>
            </div>

            {!targetExamId && (
              <>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Exam Name *
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. MPSC Prelims Paper 1"
                    value={newPaperName}
                    onChange={(e) => setNewPaperName(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Category
                  </label>
                  <select
                    value={impCategoryId}
                    onChange={(e) => setImpCategoryId(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  >
                    <option value="">No Category</option>
                    {taxonomy.categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.translations[0]?.name ?? c.slug}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Mode
                  </label>
                  <select
                    value={impMode}
                    onChange={(e) =>
                      setImpMode(
                        e.target.value as
                          | 'MOCK_TEST'
                          | 'DAILY_QUIZ'
                          | 'PREVIOUS_YEAR'
                          | 'STANDARD'
                          | 'PRACTICE',
                      )
                    }
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  >
                    <option value="MOCK_TEST">Mock Test</option>
                    <option value="PREVIOUS_YEAR">Previous Year Paper</option>
                    <option value="DAILY_QUIZ">Daily Quiz</option>
                    <option value="STANDARD">Standard Exam</option>
                    <option value="PRACTICE">Practice</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Duration (minutes)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={impDurationMins}
                    onChange={(e) => setImpDurationMins(Number(e.target.value) || 45)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Passing %
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={impPassPercent}
                    onChange={(e) => setImpPassPercent(Number(e.target.value) || 0)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Positive Marks / Question
              </label>
              <input
                type="number"
                step="0.25"
                min={0.25}
                value={impPosMarks}
                onChange={(e) => setImpPosMarks(Number(e.target.value) || 1)}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Negative Marks / Question
              </label>
              <input
                type="number"
                step="0.25"
                min={0}
                value={impNegMarks}
                onChange={(e) => setImpNegMarks(Number(e.target.value) || 0)}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-emerald-300 bg-emerald-50/40 p-6 text-sm font-medium text-emerald-800 hover:bg-emerald-50">
            <Upload className="h-5 w-5" />
            <span>{excelFileName || 'Choose .xlsx Excel file to preview'}</span>
            <input type="file" accept=".xlsx" onChange={handleExcelFile} className="hidden" />
          </label>

          {parsedRows.length > 0 && (
            <div className="space-y-3">
              <div className="text-xs font-semibold text-slate-700">
                Preview: {parsedRows.length} valid MCQs parsed
              </div>
              <div className="max-h-60 overflow-y-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500">
                    <tr>
                      <th className="px-3 py-2">#</th>
                      <th className="px-3 py-2">Question</th>
                      <th className="px-3 py-2">Answer</th>
                      <th className="px-3 py-2">Reason</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {parsedRows.slice(0, 20).map((r, i) => (
                      <tr key={i}>
                        <td className="px-3 py-2">{i + 1}</td>
                        <td className="max-w-md truncate px-3 py-2 font-medium text-slate-900">
                          {r.questionText}
                        </td>
                        <td className="px-3 py-2 font-bold text-emerald-700">{r.correctOptionKey}</td>
                        <td className="max-w-xs truncate px-3 py-2 text-slate-600">{r.explanationText ?? '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleConfirmExcelImport}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#047857] px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>{busy ? 'Importing...' : `Import ${parsedRows.length} Questions to Paper`}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setParsedRows([]);
                    setExcelFileName('');
                    setShowExcel(false);
                  }}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm text-slate-600"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* New Exam Configuration Card */}
      {showCreate && (
        <form
          onSubmit={handleCreateExam}
          className="space-y-4 rounded-2xl border border-indigo-100 bg-white p-6 shadow-sm"
        >
          <h2 className="text-base font-bold text-slate-900">
            New Exam Configuration
          </h2>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <input
              type="text"
              required
              placeholder="Exam Name (e.g. MPSC Group C Test 01)"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
            <input
              type="text"
              placeholder="Subject / Description (e.g. General Studies)"
              value={subjectDesc}
              onChange={(e) => setSubjectDesc(e.target.value)}
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
            >
              <option value="">Select Category</option>
              {taxonomy.categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.translations[0]?.name ?? c.slug}
                </option>
              ))}
            </select>
            <select
              value={mode}
              onChange={(e) => setMode(e.target.value as typeof mode)}
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
            >
              <option value="MOCK_TEST">MOCK_TEST</option>
              <option value="PREVIOUS_YEAR">PREVIOUS_YEAR</option>
              <option value="DAILY_QUIZ">DAILY_QUIZ</option>
              <option value="STANDARD">STANDARD</option>
              <option value="PRACTICE">PRACTICE</option>
            </select>
          </div>

          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600">
                Pass % (Threshold)
              </label>
              <input
                type="number"
                min={0}
                max={100}
                value={passPercent}
                onChange={(e) => setPassPercent(Number(e.target.value))}
                className="mt-1 w-32 rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600">
                Duration (mins)
              </label>
              <input
                type="number"
                min={1}
                value={durationMins}
                onChange={(e) => setDurationMins(Number(e.target.value))}
                className="mt-1 w-32 rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[#4F46E5] px-5 py-2 text-sm font-semibold text-white hover:bg-[#4338CA] disabled:opacity-50"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>Create Exam</span>
            </button>
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="min-h-[40px] rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Papers List */}
      <div className="space-y-3">
        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            No question papers found. Click <strong>Create New Exam</strong> or <strong>Import from Excel</strong> above.
          </div>
        ) : (
          filtered.map((ex) => {
            const isPub = ex.status === 'PUBLISHED';
            const catLabel = ex.categoryId ? catNameMap.get(ex.categoryId) : 'General';
            return (
              <div
                key={ex.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white/95 p-4 shadow-xs"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-base font-bold text-slate-900">
                      ▶ {ex.versions[0]?.title ?? ex.slug}
                    </span>
                    <ExamInfoPopover
                      title={ex.versions[0]?.title ?? ex.slug}
                      mode={ex.mode}
                      durationSeconds={ex.durationSeconds}
                      totalQuestions={ex.totalQuestions}
                      maxMarks={ex.maxMarks}
                    />
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        isPub
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-rose-50 text-rose-700'
                      }`}
                    >
                      {isPub ? <Eye className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
                      {isPub ? 'Published (Visible to Users)' : 'Draft (Hidden)'}
                    </span>
                    <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-[#4F46E5]">
                      {ex.totalQuestions} questions
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                    <span>{catLabel}</span>
                    <span>·</span>
                    <span>{ex.mode}</span>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" />
                      {Math.round(ex.durationSeconds / 60)} min
                    </span>
                    <span>·</span>
                    <span>{ex.maxMarks} marks</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href={`/admin/exams/${ex.id}`}
                    className="rounded-xl bg-[#EEF2FF] px-3.5 py-2 text-xs font-semibold text-[#4F46E5] hover:bg-indigo-100"
                  >
                    Add / Manage Questions
                  </Link>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => openEditExam(ex)}
                    className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Edit
                  </button>
                  {!isPub ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handlePublish(ex.id)}
                      className="rounded-xl bg-[#047857] px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
                    >
                      Publish
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleUnpublish(ex.id)}
                      className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Hide
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleDeletePaper(ex.id)}
                    className="rounded-xl border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                  >
                    Delete
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {editingExam && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="text-lg font-bold text-slate-900">Edit Exam Details</h2>
            <form onSubmit={(e) => void handleSaveExamEdit(e)} className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                  Exam Title
                </label>
                <input
                  type="text"
                  required
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                  Category
                </label>
                <select
                  value={editCategoryId}
                  onChange={(e) => setEditCategoryId(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="">No Category</option>
                  {taxonomy.categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.translations[0]?.name ?? c.slug}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Mode
                  </label>
                  <select
                    value={editMode}
                    onChange={(e) => setEditMode(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="MOCK_TEST">Mock Test</option>
                    <option value="PREVIOUS_YEAR">Previous Year Paper</option>
                    <option value="DAILY_QUIZ">Daily Quiz</option>
                    <option value="STANDARD">Standard Exam</option>
                    <option value="PRACTICE">Practice</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Duration (mins)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={editDurationMins}
                    onChange={(e) => setEditDurationMins(Number(e.target.value) || 1)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setEditingExam(null)}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-xl bg-[#4F46E5] px-4 py-2 text-xs font-bold text-white hover:bg-[#4338CA] disabled:opacity-50"
                >
                  {busy ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
