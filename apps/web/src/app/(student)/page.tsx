'use client';

import { useEffect, useState } from 'react';
import { apiFetch, getAuthToken } from '@/lib/api';
import {
  PreLoginDashboard,
  type PublicAnnouncement,
  type PublicCategory,
  type PublicQotd,
} from '@/components/PreLoginDashboard';
import {
  PostLoginDashboard,
  type StudentExamItem,
  type StudentHistoryItem,
} from '@/components/PostLoginDashboard';

interface HomepageData {
  announcements: PublicAnnouncement[];
  branding: { appName?: string } | null;
}

interface MeDto {
  email: string | null;
  fullName: string | null;
}

export default function StudentHomePage() {
  const [authReady, setAuthReady] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [homepage, setHomepage] = useState<HomepageData | null>(null);
  const [exams, setExams] = useState<StudentExamItem[]>([]);
  const [categories, setCategories] = useState<PublicCategory[]>([]);
  const [history, setHistory] = useState<StudentHistoryItem[]>([]);
  const [me, setMe] = useState<MeDto | null>(null);
  const [qotd, setQotd] = useState<PublicQotd | null>(null);
  const [qotdChoice, setQotdChoice] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    function syncAuth() {
      const hasToken = Boolean(getAuthToken());
      setIsLoggedIn(hasToken);
      setAuthReady(true);
    }
    syncAuth();
    window.addEventListener('examprep-auth-change', syncAuth);
    return () => window.removeEventListener('examprep-auth-change', syncAuth);
  }, []);

  useEffect(() => {
    if (!authReady) return;
    setLoading(true);
    const hasToken = Boolean(getAuthToken());

    Promise.allSettled([
      apiFetch<HomepageData>('/content/homepage'),
      apiFetch<StudentExamItem[]>('/exams'),
      apiFetch<PublicCategory[]>('/categories'),
      apiFetch<PublicQotd | null>('/content/question-of-the-day'),
      hasToken ? apiFetch<StudentHistoryItem[]>('/student/history') : Promise.resolve([] as StudentHistoryItem[]),
      hasToken ? apiFetch<MeDto>('/me') : Promise.resolve(null),
    ])
      .then(([hpRes, examsRes, catsRes, qotdRes, histRes, meRes]) => {
        if (hpRes.status === 'fulfilled') setHomepage(hpRes.value);
        if (examsRes.status === 'fulfilled') setExams(examsRes.value);
        if (catsRes.status === 'fulfilled') setCategories(catsRes.value);
        if (qotdRes.status === 'fulfilled') setQotd(qotdRes.value);
        if (histRes.status === 'fulfilled') setHistory(histRes.value);
        if (meRes.status === 'fulfilled') setMe(meRes.value);
      })
      .finally(() => setLoading(false));
  }, [authReady, isLoggedIn]);

  const appName = homepage?.branding?.appName ?? 'Abhyasvaari';
  const announcements = homepage?.announcements ?? [];
  const displayName =
    me?.fullName || (me?.email ? me.email.split('@')[0] : 'Student');

  if (!authReady) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
        Loading...
      </div>
    );
  }

  if (!isLoggedIn) {
    return (
      <PreLoginDashboard
        appName={appName}
        examCount={exams.length}
        announcements={announcements}
        categories={categories}
        qotd={qotd}
        qotdChoice={qotdChoice}
        onSelectQotd={setQotdChoice}
      />
    );
  }

  return (
    <PostLoginDashboard
      displayName={displayName}
      exams={exams}
      categories={categories}
      announcements={announcements}
      history={history}
      qotd={qotd}
      qotdChoice={qotdChoice}
      onSelectQotd={setQotdChoice}
      loading={loading}
    />
  );
}
