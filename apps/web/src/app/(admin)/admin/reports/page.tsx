'use client';

import { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, RefreshCw, XCircle } from 'lucide-react';
import { apiFetch } from '@/lib/api';

interface ReportRow {
  id: string;
  reason: string;
  status: 'OPEN' | 'RESOLVED' | 'DISMISSED';
  createdAt: string;
  user: { email: string | null; fullName: string | null };
  question: {
    id: string;
    versions: Array<{
      translations: Array<{ questionText: string }>;
    }>;
  };
}

export default function AdminReportsPage() {
  const [reports, setReports] = useState<ReportRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function loadReports() {
    setLoading(true);
    try {
      const data = await apiFetch<ReportRow[]>('/admin/reports/questions');
      setReports(data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load reports');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadReports();
  }, []);

  async function updateStatus(id: string, status: 'OPEN' | 'RESOLVED' | 'DISMISSED') {
    try {
      await apiFetch(`/admin/reports/questions/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setReports((prev) =>
        prev.map((r) => (r.id === id ? { ...r, status } : r)),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update report');
    }
  }

  const openCount = reports.filter((r) => r.status === 'OPEN').length;

  return (
    <div className="mx-auto max-w-7xl min-w-0 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900">
            <AlertTriangle className="h-6 w-6 text-amber-500" />
            <span>Reported Questions</span>
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Questions flagged by students during live exams ({openCount} open).
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadReports()}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>Refresh</span>
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          {error}
        </div>
      )}

      <div className="space-y-3">
        {loading ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            Loading reported questions...
          </div>
        ) : reports.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            No questions have been reported by students yet.
          </div>
        ) : (
          reports.map((r) => {
            const qText =
              r.question.versions[0]?.translations[0]?.questionText ?? r.question.id;
            return (
              <div
                key={r.id}
                className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span
                      className={`rounded-full px-2.5 py-0.5 font-bold ${
                        r.status === 'OPEN'
                          ? 'bg-amber-100 text-amber-800'
                          : r.status === 'RESOLVED'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {r.status}
                    </span>
                    <span className="text-slate-500">
                      By {r.user.fullName || r.user.email || 'Student'} ·{' '}
                      {new Date(r.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <div className="font-semibold text-slate-900">{qText}</div>
                  <div className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-800">
                    <strong>Issue:</strong> {r.reason}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {r.status !== 'RESOLVED' && (
                    <button
                      type="button"
                      onClick={() => void updateStatus(r.id, 'RESOLVED')}
                      className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Resolve</span>
                    </button>
                  )}
                  {r.status !== 'DISMISSED' && (
                    <button
                      type="button"
                      onClick={() => void updateStatus(r.id, 'DISMISSED')}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      <span>Dismiss</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
