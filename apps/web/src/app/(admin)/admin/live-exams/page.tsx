'use client';

import { useEffect, useState } from 'react';
import { Radio, RefreshCw } from 'lucide-react';
import { apiFetch } from '@/lib/api';

interface LiveAttempt {
  id: string;
  startedAt: string;
  expiresAt: string | null;
  user: { email: string | null; fullName: string | null };
  exam: { slug: string; versions: Array<{ title: string }> };
}

interface LiveExamsPayload {
  liveCount: number;
  publishedExamsCount: number;
  activeAttempts: LiveAttempt[];
}

export default function AdminLiveExamsPage() {
  const [data, setData] = useState<LiveExamsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function loadLive() {
    try {
      const res = await apiFetch<LiveExamsPayload>('/admin/live-exams');
      setData(res);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load live exams');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadLive();
    const timer = setInterval(() => void loadLive(), 15_000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900">
            <Radio className="h-6 w-6 text-emerald-600" />
            <span>Live Exams Monitor</span>
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Real-time view of students currently taking exams (auto-refreshes every 15s).
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadLive()}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>Refresh</span>
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          {error}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="text-xs font-semibold uppercase text-emerald-600">
            Live Active Attempts
          </div>
          <div className="mt-2 text-3xl font-extrabold text-slate-900">
            {data ? data.liveCount : '—'}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="text-xs font-semibold uppercase text-[#4F46E5]">
            Published Question Papers
          </div>
          <div className="mt-2 text-3xl font-extrabold text-slate-900">
            {data ? data.publishedExamsCount : '—'}
          </div>
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Student</th>
              <th className="px-4 py-3">Exam</th>
              <th className="px-4 py-3">Started</th>
              <th className="px-4 py-3">Expires</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={4} className="px-4 py-8 text-center text-slate-500">
                  Loading live sessions...
                </td>
              </tr>
            ) : !data || data.activeAttempts.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-4 py-8 text-center text-slate-500">
                  No students are currently in an active exam session.
                </td>
              </tr>
            ) : (
              data.activeAttempts.map((a) => (
                <tr key={a.id}>
                  <td className="px-4 py-3 font-medium text-slate-900">
                    {a.user.email ?? a.user.fullName ?? 'Student'}
                  </td>
                  <td className="px-4 py-3">
                    {a.exam.versions[0]?.title ?? a.exam.slug}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-500">
                    {new Date(a.startedAt).toLocaleTimeString()}
                  </td>
                  <td className="px-4 py-3 text-xs text-rose-600 font-medium">
                    {a.expiresAt ? new Date(a.expiresAt).toLocaleTimeString() : '—'}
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
