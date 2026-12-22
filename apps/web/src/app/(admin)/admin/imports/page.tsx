'use client';

import { useEffect, useState } from 'react';
import { apiFetch, API_URL } from '@/lib/api';

interface ImportBatchItem {
  id: string;
  fileName: string;
  status: string;
  totalRows: number;
  importedRows: number;
  invalidRows: number;
  duplicateRows: number;
}

export default function AdminImportsPage() {
  const [batches, setBatches] = useState<ImportBatchItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [fileName, setFileName] = useState('manual-batch.csv');
  const [csvText, setCsvText] = useState(
    'Question_EN,Option_A_EN,Option_B_EN,Correct_Answer\nWhich city is the capital of Maharashtra?,Pune,Mumbai,B',
  );
  const [strategy, setStrategy] = useState<'SKIP' | 'UPDATE_VERSION' | 'IMPORT_SEPARATE'>('SKIP');
  const [defaultStatus, setDefaultStatus] = useState<'DRAFT' | 'PUBLISHED'>('DRAFT');
  const [busy, setBusy] = useState(false);

  async function loadBatches() {
    try {
      const data = await apiFetch<ImportBatchItem[]>('/admin/imports');
      setBatches(data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load imports');
    }
  }

  useEffect(() => {
    void loadBatches();
  }, []);

  function parseCsv(text: string): Record<string, string>[] {
    const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
    if (lines.length < 2) return [];
    const headers = lines[0]!.split(',').map((h) => h.trim());
    return lines.slice(1).map((line) => {
      const cols = line.split(',').map((c) => c.trim());
      const row: Record<string, string> = {};
      headers.forEach((h, i) => {
        row[h] = cols[i] ?? '';
      });
      return row;
    });
  }

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    const text = await file.text();
    setCsvText(text);
  }

  async function handleImport(e: React.FormEvent) {
    e.preventDefault();
    const rows = parseCsv(csvText);
    if (rows.length === 0) {
      setError('No data rows found in CSV.');
      return;
    }
    setBusy(true);
    try {
      const batch = await apiFetch<{ id: string }>('/admin/imports/batches', {
        method: 'POST',
        body: JSON.stringify({ fileName, rows }),
      });
      await apiFetch(`/admin/imports/${batch.id}/confirm`, {
        method: 'POST',
        body: JSON.stringify({
          worksheetName: 'Questions',
          columnMapping: {},
          duplicateStrategy: strategy,
          defaultStatus,
        }),
      });
      await loadBatches();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Import failed');
    } finally {
      setBusy(false);
    }
  }

  async function handleRollback(batchId: string) {
    setBusy(true);
    try {
      await apiFetch(`/admin/imports/${batchId}/rollback`, { method: 'POST' });
      await loadBatches();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Rollback failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-slate-900">Excel &amp; CSV Bulk Import</h1>
        <a
          href={`${API_URL}/admin/imports/template`}
          className="rounded-lg bg-[#0867AD] px-4 py-2 text-sm font-medium text-white hover:bg-[#104A8B]"
        >
          Download XLSX Template
        </a>
      </div>

      {error && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          {error}
        </div>
      )}

      <form onSubmit={handleImport} className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="font-semibold text-slate-900">Upload CSV or Paste Rows</h2>
        <input type="file" accept=".csv" onChange={handleFileSelect} className="block text-sm text-slate-600" />
        <textarea
          rows={5}
          value={csvText}
          onChange={(e) => setCsvText(e.target.value)}
          className="w-full rounded-lg border border-slate-300 p-3 font-mono text-xs"
        />
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-slate-700">Duplicate Strategy</label>
            <select value={strategy} onChange={(e) => setStrategy(e.target.value as 'SKIP' | 'UPDATE_VERSION' | 'IMPORT_SEPARATE')} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
              <option value="SKIP">SKIP duplicates</option>
              <option value="UPDATE_VERSION">UPDATE_VERSION</option>
              <option value="IMPORT_SEPARATE">IMPORT_SEPARATE</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Initial Status</label>
            <select value={defaultStatus} onChange={(e) => setDefaultStatus(e.target.value as 'DRAFT' | 'PUBLISHED')} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
              <option value="DRAFT">DRAFT</option>
              <option value="PUBLISHED">PUBLISHED</option>
            </select>
          </div>
        </div>
        <button
          type="submit"
          disabled={busy}
          className="min-h-[40px] rounded-lg bg-[#16A34A] px-5 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
        >
          Queue Background Import
        </button>
      </form>

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">File</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Total / Imported / Invalid</th>
              <th className="px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {batches.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-4 py-6 text-center text-slate-500">
                  No import batches yet.
                </td>
              </tr>
            ) : (
              batches.map((b) => (
                <tr key={b.id}>
                  <td className="px-4 py-3 font-medium text-slate-900">{b.fileName}</td>
                  <td className="px-4 py-3 text-xs font-semibold">{b.status}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    {b.totalRows} / {b.importedRows} / {b.invalidRows}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-2 text-xs">
                      <a href={`${API_URL}/admin/imports/${b.id}/errors/export`} className="rounded border border-slate-300 px-2 py-1 hover:bg-slate-50">
                        Errors CSV
                      </a>
                      {b.status === 'COMPLETED' && (
                        <button type="button" disabled={busy} onClick={() => handleRollback(b.id)} className="rounded bg-rose-600 px-2 py-1 text-white">
                          Rollback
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
