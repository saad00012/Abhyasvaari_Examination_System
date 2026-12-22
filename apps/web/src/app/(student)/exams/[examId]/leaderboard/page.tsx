'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { Trophy } from 'lucide-react';
import { apiFetch } from '@/lib/api';

interface LeaderboardRow {
  rank: number;
  displayName: string;
  score: string | number;
  maxScore: string | number;
  accuracy: string | number;
  timeTakenSec: number;
}

export default function ExamLeaderboardPage() {
  const params = useParams<{ examId: string }>();
  const [rows, setRows] = useState<LeaderboardRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<LeaderboardRow[]>(`/exams/${params.examId}/leaderboard`)
      .then(setRows)
      .catch(() => setRows([]))
      .finally(() => setLoading(false));
  }, [params.examId]);

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Link href="/exams" className="text-xs font-medium text-[#4F46E5] hover:underline">
        ← Back to Exams
      </Link>
      <div className="flex items-center gap-2">
        <Trophy className="h-6 w-6 text-amber-500" />
        <h1 className="text-2xl font-bold text-slate-900">Leaderboard</h1>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Rank</th>
              <th className="px-4 py-3">Student</th>
              <th className="px-4 py-3">Score</th>
              <th className="px-4 py-3">Accuracy</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={4} className="px-4 py-6 text-center text-slate-500">
                  Loading leaderboard...
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-4 py-6 text-center text-slate-500">
                  No evaluated attempts on this leaderboard yet.
                </td>
              </tr>
            ) : (
              rows.map((r) => (
                <tr key={r.rank}>
                  <td className="px-4 py-3 font-bold text-slate-900">#{r.rank}</td>
                  <td className="px-4 py-3 font-medium text-slate-800">{r.displayName}</td>
                  <td className="px-4 py-3">
                    {r.score} / {r.maxScore}
                  </td>
                  <td className="px-4 py-3 text-emerald-700 font-medium">{r.accuracy}%</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
