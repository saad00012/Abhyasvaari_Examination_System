'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { apiFetch, clearAuthToken, getAuthToken } from '@/lib/api';

interface MeDto {
  id: string;
  email: string | null;
  fullName: string | null;
  preferredLanguage: string;
  roles: string[];
}

interface PrefsDto {
  targetCategoryId: string | null;
  qualification: string | null;
  district: string | null;
}

interface CategoryOpt {
  id: string;
  slug: string;
  translations: Array<{ name: string }>;
}

export default function ProfilePage() {
  const router = useRouter();
  const [me, setMe] = useState<MeDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [fullName, setFullName] = useState('');
  const [preferredLanguage, setPreferredLanguage] = useState<'en' | 'mr' | 'hi'>('en');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [categories, setCategories] = useState<CategoryOpt[]>([]);
  const [targetCategoryId, setTargetCategoryId] = useState('');
  const [qualification, setQualification] = useState('');
  const [district, setDistrict] = useState('');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<CategoryOpt[]>('/categories')
      .then(setCategories)
      .catch(() => setCategories([]));
    if (!getAuthToken()) {
      setLoading(false);
      return;
    }
    Promise.all([
      apiFetch<MeDto>('/me'),
      apiFetch<PrefsDto>('/student/prefs').catch(() => null),
    ])
      .then(([data, prefs]) => {
        setMe(data);
        setFullName(data.fullName ?? '');
        if (
          data.preferredLanguage === 'mr' ||
          data.preferredLanguage === 'hi'
        ) {
          setPreferredLanguage(data.preferredLanguage);
        }
        if (prefs) {
          setTargetCategoryId(prefs.targetCategoryId ?? '');
          setQualification(prefs.qualification ?? '');
          setDistrict(prefs.district ?? '');
        }
      })
      .catch(() => {
        clearAuthToken();
        setMe(null);
      })
      .finally(() => setLoading(false));
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    setErr(null);
    try {
      const [updated] = await Promise.all([
        apiFetch<MeDto>('/me', {
          method: 'PATCH',
          body: JSON.stringify({
            fullName: fullName.trim(),
            preferredLanguage,
            ...(newPassword ? { currentPassword, newPassword } : {}),
          }),
        }),
        apiFetch<PrefsDto>('/student/prefs', {
          method: 'PATCH',
          body: JSON.stringify({
            targetCategoryId: targetCategoryId || null,
            qualification: qualification || null,
            district: district.trim() || null,
          }),
        }),
      ]);
      setMe(updated);
      setCurrentPassword('');
      setNewPassword('');
      setMsg('Profile & exam target preferences saved successfully.');
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Failed to update profile');
    } finally {
      setSaving(false);
    }
  }

  function handleSignOut() {
    clearAuthToken();
    setMe(null);
    router.push('/login');
  }

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <h1 className="text-2xl font-bold text-slate-900">Profile &amp; Settings</h1>
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        {loading ? (
          <p className="text-sm text-slate-500">Loading profile...</p>
        ) : !me ? (
          <div className="space-y-3">
            <p className="text-sm text-slate-600">You are not signed in.</p>
            <Link
              href="/login"
              className="inline-flex min-h-[44px] items-center rounded-xl bg-[#4F46E5] px-5 py-2 text-sm font-semibold text-white hover:bg-[#4338CA]"
            >
              Sign In
            </Link>
          </div>
        ) : (
          <form onSubmit={(e) => void handleSave(e)} className="space-y-4 text-sm">
            {msg && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-700">
                {msg}
              </div>
            )}
            {err && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-700">
                {err}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 p-3">
              <div>
                <div className="text-xs text-slate-500">Signed in as</div>
                <div className="font-semibold text-slate-900">{me.email ?? 'N/A'}</div>
              </div>
              <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-[#4F46E5]">
                {me.roles.join(', ')}
              </span>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                Full Name
              </label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Your display name"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                Preferred Language
              </label>
              <select
                value={preferredLanguage}
                onChange={(e) =>
                  setPreferredLanguage(e.target.value as 'en' | 'mr' | 'hi')
                }
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="en">English</option>
                <option value="mr">Marathi</option>
                <option value="hi">Hindi</option>
              </select>
            </div>

            <div className="border-t border-slate-100 pt-3 space-y-3">
              <div>
                <div className="text-xs font-semibold uppercase text-slate-500">
                  Target Exam &amp; Eligibility Profile
                </div>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  Used to personalize your adaptive study recommendations on the dashboard.
                </p>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Target Exam Category
                </label>
                <select
                  value={targetCategoryId}
                  onChange={(e) => setTargetCategoryId(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="">All Categories</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.translations[0]?.name ?? c.slug}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Highest Qualification
                  </label>
                  <select
                    value={qualification}
                    onChange={(e) => setQualification(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="">Not specified</option>
                    <option value="10th Pass">10th Pass</option>
                    <option value="12th Pass">12th Pass</option>
                    <option value="Diploma">Diploma</option>
                    <option value="Graduate">Graduate</option>
                    <option value="Post Graduate">Post Graduate</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    District / City
                  </label>
                  <input
                    type="text"
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                    placeholder="e.g. Pune, Mumbai, Nashik"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
            </div>

            <div className="border-t border-slate-100 pt-3 space-y-3">
              <div className="text-xs font-semibold uppercase text-slate-500">
                Change Password (Optional)
              </div>
              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Current password"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="New password (min 6 chars)"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="flex flex-wrap gap-3 pt-2">
              <button
                type="submit"
                disabled={saving}
                className="min-h-[44px] rounded-xl bg-[#4F46E5] px-5 py-2 font-semibold text-white hover:bg-[#4338CA] disabled:opacity-60"
              >
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
              {me.roles.includes('ADMIN') && (
                <Link
                  href="/admin"
                  className="inline-flex min-h-[44px] items-center rounded-xl bg-slate-900 px-4 py-2 font-semibold text-white hover:bg-slate-800"
                >
                  Open Admin Console
                </Link>
              )}
              <button
                type="button"
                onClick={handleSignOut}
                className="min-h-[44px] rounded-xl border border-slate-300 px-4 py-2 font-medium text-slate-700 hover:bg-slate-50"
              >
                Sign Out
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
