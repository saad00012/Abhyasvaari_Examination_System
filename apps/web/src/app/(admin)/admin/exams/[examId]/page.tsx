'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { Clock, FileSpreadsheet, Layers, Plus, Trash2, Upload } from 'lucide-react';
import { apiFetch, API_URL } from '@/lib/api';

interface ExamSectionItem {
  id: string;
  title: string;
  displayOrder: number;
  durationSeconds: number | null;
}

interface ExamDetail {
  id: string;
  slug: string;
  totalQuestions: number;
  maxMarks: string | number;
  versions: Array<{
    title: string;
    sections: ExamSectionItem[];
    questions: Array<{
      questionVersionId: string;
      displayOrder: number;
      section: { id: string; title: string } | null;
      questionVersion: {
        translations: Array<{ questionText: string }>;
        question: { difficulty: string };
      };
    }>;
  }>;
}

interface BankQuestion {
  id: string;
  difficulty: string;
  publicationStatus: string;
  versions: Array<{
    id: string;
    translations: Array<{ questionText: string }>;
  }>;
}

export default function AdminExamQuestionsPage() {
  const params = useParams<{ examId: string }>();
  const [exam, setExam] = useState<ExamDetail | null>(null);
  const [bank, setBank] = useState<BankQuestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [bankSearch, setBankSearch] = useState('');
  const [bankDiff, setBankDiff] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Section form state
  const [secTitle, setSecTitle] = useState('');
  const [secDurationMins, setSecDurationMins] = useState('');
  const [selectedSectionId, setSelectedSectionId] = useState('');

  // Manual question form state
  const [showAddForm, setShowAddForm] = useState(false);
  const [showExcelImport, setShowExcelImport] = useState(false);
  const [impPosMarks, setImpPosMarks] = useState(2);
  const [impNegMarks, setImpNegMarks] = useState(0.5);
  const [excelFileName, setExcelFileName] = useState('');
  const [parsedRows, setParsedRows] = useState<
    Array<{
      questionText: string;
      optionA: string;
      optionB: string;
      optionC?: string;
      optionD?: string;
      correctOptionKey: 'A' | 'B' | 'C' | 'D';
      explanationText?: string;
      sectionName?: string;
    }>
  >([]);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [questionText, setQuestionText] = useState('');
  const [optionA, setOptionA] = useState('');
  const [optionB, setOptionB] = useState('');
  const [optionC, setOptionC] = useState('');
  const [optionD, setOptionD] = useState('');
  const [correctOptionKey, setCorrectOptionKey] = useState<'A' | 'B' | 'C' | 'D'>('A');
  const [marks, setMarks] = useState(2);
  const [negativeMarks, setNegativeMarks] = useState(0.5);
  const [explanationText, setExplanationText] = useState('');

  async function loadAll() {
    try {
      const [ex, qs] = await Promise.all([
        apiFetch<ExamDetail>(`/admin/exams/${params.examId}`),
        apiFetch<{ items: BankQuestion[] }>('/admin/questions?page=1&limit=50'),
      ]);
      setExam(ex);
      setBank(qs.items);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load exam details');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadAll();
  }, [params.examId]);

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

  async function handleExcelFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setStatusMsg(null);
    setExcelFileName(file.name);

    try {
      const buffer = await file.arrayBuffer();
      const ExcelJS = (await import('exceljs')).default;
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(buffer);

      const visibleSheets = workbook.worksheets.filter(
        (s) => s.state !== 'hidden' && s.name !== 'Exam Info' && s.name !== 'Lists',
      );
      if (visibleSheets.length === 0) {
        setError('No Questions worksheet found in Excel file.');
        return;
      }

      const isMultiSheet = visibleSheets.length > 1;
      const numMap: Record<string, 'A' | 'B' | 'C' | 'D'> = {
        '1': 'A', '2': 'B', '3': 'C', '4': 'D',
        A: 'A', B: 'B', C: 'C', D: 'D',
      };

      const items: typeof parsedRows = [];

      for (const sheet of visibleSheets) {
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
        const secCol = findCol('section', 'subject');

        sheet.eachRow((row, rowNumber) => {
          if (rowNumber === 1) return;
          const qT = qCol > 0 ? extractCellText(row.getCell(qCol).value) : '';
          const oA = aCol > 0 ? extractCellText(row.getCell(aCol).value) : '';
          const oB = bCol > 0 ? extractCellText(row.getCell(bCol).value) : '';
          const ansRaw = ansCol > 0 ? extractCellText(row.getCell(ansCol).value).toUpperCase() : 'A';
          if (!qT || !oA || !oB) return;

          const colSec = secCol > 0 ? extractCellText(row.getCell(secCol).value) || undefined : undefined;
          const autoSecName = colSec ?? (isMultiSheet ? sheet.name.trim() : undefined);

          items.push({
            questionText: qT,
            optionA: oA,
            optionB: oB,
            optionC: cCol > 0 ? extractCellText(row.getCell(cCol).value) || undefined : undefined,
            optionD: dCol > 0 ? extractCellText(row.getCell(dCol).value) || undefined : undefined,
            correctOptionKey: numMap[ansRaw] ?? 'A',
            explanationText: expCol > 0 ? extractCellText(row.getCell(expCol).value) || undefined : undefined,
            sectionName: autoSecName,
          });
        });
      }

      setParsedRows(items);
      if (items.length === 0) {
        setError('No valid MCQ rows found in the Excel sheet.');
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
      const updated = await apiFetch<ExamDetail>(
        `/admin/exams/${params.examId}/import-questions`,
        {
          method: 'POST',
          body: JSON.stringify({
            sectionId: selectedSectionId || null,
            items: parsedRows.map((r) => ({
              ...r,
              marks: impPosMarks,
              negativeMarks: impNegMarks,
            })),
          }),
        },
      );
      setExam(updated);
      setStatusMsg(`Imported ${parsedRows.length} questions from ${excelFileName}!`);
      setParsedRows([]);
      setExcelFileName('');
      setShowExcelImport(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Excel import failed');
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateSection(e: React.FormEvent) {
    e.preventDefault();
    if (!secTitle.trim()) return;
    setBusy(true);
    try {
      const updated = await apiFetch<ExamDetail>(`/admin/exams/${params.examId}/sections`, {
        method: 'POST',
        body: JSON.stringify({
          title: secTitle.trim(),
          durationMinutes: secDurationMins ? Number(secDurationMins) : undefined,
        }),
      });
      setExam(updated);
      setSecTitle('');
      setSecDurationMins('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create section');
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteSection(sectionId: string) {
    setBusy(true);
    try {
      const updated = await apiFetch<ExamDetail>(
        `/admin/exams/${params.examId}/sections/${sectionId}`,
        { method: 'DELETE' },
      );
      setExam(updated);
      if (selectedSectionId === sectionId) setSelectedSectionId('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete section');
    } finally {
      setBusy(false);
    }
  }

  async function handleAddManual(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const updated = await apiFetch<ExamDetail>(
        `/admin/exams/${params.examId}/import-questions`,
        {
          method: 'POST',
          body: JSON.stringify({
            sectionId: selectedSectionId || null,
            items: [
              {
                questionText,
                optionA,
                optionB,
                optionC: optionC || undefined,
                optionD: optionD || undefined,
                correctOptionKey,
                marks,
                negativeMarks,
                explanationText: explanationText || undefined,
              },
            ],
          }),
        },
      );
      setExam(updated);
      setQuestionText('');
      setOptionA('');
      setOptionB('');
      setOptionC('');
      setOptionD('');
      setExplanationText('');
      setShowAddForm(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add question');
    } finally {
      setBusy(false);
    }
  }

  async function handleAdd(qvId: string) {
    setBusy(true);
    try {
      const updated = await apiFetch<ExamDetail>(`/admin/exams/${params.examId}/questions`, {
        method: 'POST',
        body: JSON.stringify({
          questionVersionIds: [qvId],
          sectionId: selectedSectionId || null,
        }),
      });
      setExam(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add question');
    } finally {
      setBusy(false);
    }
  }

  async function handleRemove(qvId: string) {
    setBusy(true);
    try {
      const updated = await apiFetch<ExamDetail>(
        `/admin/exams/${params.examId}/questions/${qvId}`,
        { method: 'DELETE' },
      );
      setExam(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to remove question');
    } finally {
      setBusy(false);
    }
  }

  const sections = exam?.versions[0]?.sections ?? [];
  const assigned = exam?.versions[0]?.questions ?? [];
  const assignedSet = new Set(assigned.map((q) => q.questionVersionId));

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href="/admin/papers" className="text-xs font-semibold text-[#4F46E5] hover:underline">
            ← Back to Question Papers
          </Link>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">
            {exam?.versions[0]?.title ?? 'Exam Questions'}
          </h1>
          {exam && (
            <p className="text-xs text-slate-500">
              {exam.totalQuestions} Questions · {exam.maxMarks} Total Marks · {sections.length} Section{sections.length === 1 ? '' : 's'}
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setShowExcelImport((v) => !v)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
          >
            <FileSpreadsheet className="h-4 w-4" />
            <span>{showExcelImport ? 'Close Excel Import' : 'Import Excel to Section'}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowAddForm((v) => !v)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#4F46E5] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4338CA]"
          >
            <Plus className="h-4 w-4" />
            <span>{showAddForm ? 'Close Form' : 'Add New Question'}</span>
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

      {showExcelImport && (
        <section className="space-y-4 rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-bold text-slate-900">Import Questions from Excel (.xlsx)</h2>
              <p className="text-xs text-slate-500">
                Upload a Questions-only Excel sheet into the selected section, or include a &quot;Section&quot; column to auto-assign multiple subjects at once.
              </p>
            </div>
            <a
              href={`${API_URL}/admin/imports/template?type=questions`}
              className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Download Sample .xlsx
            </a>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-700">Target Section</label>
              <select
                value={selectedSectionId}
                onChange={(e) => setSelectedSectionId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              >
                <option value="">(Auto from Excel Section column / General)</option>
                {sections.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Positive Marks / Q</label>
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
              <label className="block text-xs font-medium text-slate-700">Negative Marks / Q</label>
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

          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-emerald-300 bg-emerald-50/40 p-5 text-sm font-medium text-emerald-800 hover:bg-emerald-50">
            <Upload className="h-5 w-5" />
            <span>{excelFileName || 'Choose .xlsx Excel file to preview'}</span>
            <input type="file" accept=".xlsx" onChange={handleExcelFile} className="hidden" />
          </label>

          {parsedRows.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
                <span>Preview: {parsedRows.length} valid MCQs parsed</span>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleConfirmExcelImport()}
                  className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  {busy ? 'Importing...' : `Confirm & Import ${parsedRows.length} Questions`}
                </button>
              </div>
              <div className="max-h-52 overflow-y-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500">
                    <tr>
                      <th className="px-3 py-2">#</th>
                      <th className="px-3 py-2">Question</th>
                      <th className="px-3 py-2">Ans</th>
                      <th className="px-3 py-2">Section</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {parsedRows.slice(0, 20).map((r, i) => (
                      <tr key={i}>
                        <td className="px-3 py-1.5 text-slate-500">{i + 1}</td>
                        <td className="max-w-xs truncate px-3 py-1.5 text-slate-800">{r.questionText}</td>
                        <td className="px-3 py-1.5 font-semibold text-emerald-700">{r.correctOptionKey}</td>
                        <td className="px-3 py-1.5 text-slate-500">
                          {r.sectionName ??
                            (sections.find((s) => s.id === selectedSectionId)?.title || 'General')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Optional Sections & Per-Section Timers */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 font-bold text-slate-900">
              <Layers className="h-4 w-4 text-[#4F46E5]" />
              <span>Exam Sections (Optional — for Multi-Subject / Sectional Timers)</span>
            </h2>
            <p className="text-xs text-slate-500">
              Leave empty for a single shared exam, or add sections like Maths, Polity, GK with optional per-section durations.
            </p>
          </div>
        </div>

        <form onSubmit={handleCreateSection} className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            required
            placeholder="Section Name (e.g. Maths, Polity, GK)"
            value={secTitle}
            onChange={(e) => setSecTitle(e.target.value)}
            className="min-w-[200px] flex-1 rounded-xl border border-slate-200 px-3 py-2 text-sm"
          />
          <input
            type="number"
            min={1}
            placeholder="Duration mins (optional)"
            value={secDurationMins}
            onChange={(e) => setSecDurationMins(e.target.value)}
            className="w-48 rounded-xl border border-slate-200 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            disabled={busy}
            className="min-h-[38px] rounded-xl bg-[#4F46E5] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4338CA]"
          >
            + Add Section
          </button>
        </form>

        {sections.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {sections.map((s) => (
              <div
                key={s.id}
                className="inline-flex items-center gap-2 rounded-xl border border-indigo-100 bg-indigo-50/70 px-3 py-1.5 text-xs font-semibold text-[#4F46E5]"
              >
                <span>{s.title}</span>
                {s.durationSeconds && (
                  <span className="inline-flex items-center gap-1 rounded bg-white px-1.5 py-0.5 text-[11px] text-slate-700">
                    <Clock className="h-3 w-3" />
                    {Math.round(s.durationSeconds / 60)}m
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setSelectedSectionId(s.id);
                    setShowExcelImport(true);
                  }}
                  className="rounded bg-emerald-600 px-2 py-0.5 text-[11px] font-semibold text-white hover:bg-emerald-700"
                  title={`Import Excel into ${s.title}`}
                >
                  + Excel
                </button>
                <button
                  type="button"
                  onClick={() => void handleDeleteSection(s.id)}
                  className="text-rose-600 hover:text-rose-800"
                  title="Remove section"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        {sections.length > 0 && (
          <div className="flex items-center gap-2 text-xs">
            <span className="font-semibold text-slate-700">Assign newly added questions to section:</span>
            <select
              value={selectedSectionId}
              onChange={(e) => setSelectedSectionId(e.target.value)}
              className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium"
            >
              <option value="">(No Section / General)</option>
              {sections.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title}
                </option>
              ))}
            </select>
          </div>
        )}
      </section>

      {showAddForm && (
        <form onSubmit={handleAddManual} className="space-y-4 rounded-2xl border border-indigo-100 bg-white p-6 shadow-sm">
          <h2 className="text-base font-bold text-slate-900">Add Question Directly to This Paper</h2>
          <textarea
            required
            rows={2}
            placeholder="Enter question text..."
            value={questionText}
            onChange={(e) => setQuestionText(e.target.value)}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <input required placeholder="Option A *" value={optionA} onChange={(e) => setOptionA(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2 text-sm" />
            <input required placeholder="Option B *" value={optionB} onChange={(e) => setOptionB(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2 text-sm" />
            <input placeholder="Option C" value={optionC} onChange={(e) => setOptionC(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2 text-sm" />
            <input placeholder="Option D" value={optionD} onChange={(e) => setOptionD(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2 text-sm" />
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-600">Correct Answer</label>
              <select value={correctOptionKey} onChange={(e) => setCorrectOptionKey(e.target.value as 'A' | 'B' | 'C' | 'D')} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm">
                <option value="A">A</option>
                <option value="B">B</option>
                <option value="C">C</option>
                <option value="D">D</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600">Marks</label>
              <input type="number" step="0.5" value={marks} onChange={(e) => setMarks(Number(e.target.value))} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600">Negative Marks</label>
              <input type="number" step="0.25" value={negativeMarks} onChange={(e) => setNegativeMarks(Number(e.target.value))} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
            </div>
          </div>
          <input
            type="text"
            placeholder="Explanation (optional)"
            value={explanationText}
            onChange={(e) => setExplanationText(e.target.value)}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            disabled={busy}
            className="min-h-[40px] rounded-xl bg-[#047857] px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
          >
            {busy ? 'Saving...' : 'Save & Add to Paper'}
          </button>
        </form>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="font-bold text-slate-900">
            Questions in This Paper ({loading ? '…' : assigned.length})
          </h2>
          <div className="mt-3 space-y-2">
            {loading ? (
              <p className="text-sm text-slate-500">Loading paper questions...</p>
            ) : assigned.length === 0 ? (
              <p className="text-sm text-slate-500">
                No questions assigned yet. Click <strong>Add New Question</strong> above or import from Excel on Question Papers.
              </p>
            ) : (
              assigned.map((item) => (
                <div
                  key={item.questionVersionId}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50 p-3 text-sm"
                >
                  <div className="min-w-0 flex-1">
                    <span className="mr-2 font-bold text-[#4F46E5]">
                      #{item.displayOrder}
                    </span>
                    {item.section && (
                      <span className="mr-2 rounded bg-indigo-100 px-1.5 py-0.5 text-[10px] font-bold text-[#4F46E5]">
                        {item.section.title}
                      </span>
                    )}
                    <span className="text-slate-800">
                      {item.questionVersion.translations[0]?.questionText ?? item.questionVersionId}
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleRemove(item.questionVersionId)}
                    className="shrink-0 rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
                    title="Remove from paper"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-bold text-slate-900">Pick Existing Questions</h2>
            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                placeholder="Search..."
                value={bankSearch}
                onChange={(e) => setBankSearch(e.target.value)}
                className="w-36 rounded-lg border border-slate-200 px-2.5 py-1 text-xs"
              />
              <select
                value={bankDiff}
                onChange={(e) => setBankDiff(e.target.value)}
                className="rounded-lg border border-slate-200 px-2 py-1 text-xs"
              >
                <option value="">All Diff</option>
                <option value="EASY">EASY</option>
                <option value="MEDIUM">MEDIUM</option>
                <option value="HARD">HARD</option>
              </select>
            </div>
          </div>
          <div className="mt-3 max-h-[420px] space-y-2 overflow-y-auto pr-1">
            {loading ? (
              <p className="text-sm text-slate-500">Loading question bank...</p>
            ) : bank.length === 0 ? (
              <p className="text-sm text-slate-500">No existing questions yet.</p>
            ) : (
              bank
                .filter((q) => {
                  if (bankDiff && q.difficulty !== bankDiff) return false;
                  if (bankSearch.trim()) {
                    const txt = (q.versions[0]?.translations[0]?.questionText ?? '').toLowerCase();
                    if (!txt.includes(bankSearch.trim().toLowerCase())) return false;
                  }
                  return true;
                })
                .map((q) => {
                const qv = q.versions[0];
                if (!qv) return null;
                const isAdded = assignedSet.has(qv.id);
                return (
                  <div
                    key={q.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 p-3 text-sm"
                  >
                    <div className="min-w-0 flex-1 truncate text-slate-800">
                      {qv.translations[0]?.questionText ?? q.id}
                    </div>
                    <button
                      type="button"
                      disabled={busy || isAdded}
                      onClick={() => handleAdd(qv.id)}
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#4F46E5] px-3 py-1.5 text-xs font-semibold text-white disabled:bg-slate-200 disabled:text-slate-500"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>{isAdded ? 'Added' : 'Add'}</span>
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
