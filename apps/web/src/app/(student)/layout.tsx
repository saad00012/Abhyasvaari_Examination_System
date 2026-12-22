'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowRight,
  BarChart2,
  BookOpen,
  ChevronDown,
  FileText,
  Home,
  LayoutGrid,
  Search,
  User,
} from 'lucide-react';
import { TopNavAuthLink } from '@/components/TopNavAuthLink';
import { apiFetch } from '@/lib/api';

interface MegaCategory {
  id: string;
  slug: string;
  translations: Array<{ name: string; description?: string | null }>;
  _count?: { exams: number; questions: number };
}

const PRIMARY_NAV = [
  { href: '/', label: 'Home', shortLabel: 'Home', match: (p: string, _m: string | null) => p === '/' },
  { href: '/exams', label: 'All Exams', shortLabel: 'Exams', match: (p: string, m: string | null) => p === '/exams' && !m },
  { href: '/exams?mode=MOCK_TEST', label: 'Mock Tests', shortLabel: 'Mocks', match: (p: string, m: string | null) => p === '/exams' && m === 'MOCK_TEST' },
  { href: '/exams?mode=PREVIOUS_YEAR', label: 'Previous Year Papers', shortLabel: 'PYQs', match: (p: string, m: string | null) => p === '/exams' && m === 'PREVIOUS_YEAR' },
  { href: '/study/materials', label: 'Study Materials', shortLabel: 'Notes', match: (p: string, _m: string | null) => p.startsWith('/study/materials') },
  { href: '/study', label: 'Revision Hub', shortLabel: 'Revision', match: (p: string, _m: string | null) => p === '/study' },
  { href: '/results', label: 'Results', shortLabel: 'Results', match: (p: string, _m: string | null) => p.startsWith('/results') },
];

function PrimaryNavBar() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const mode = searchParams.get('mode');
  const isDailyQuiz = pathname === '/exams' && mode === 'DAILY_QUIZ';
  const [megaOpen, setMegaOpen] = useState(false);
  const [categories, setCategories] = useState<MegaCategory[]>([]);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!megaOpen) return;
    if (categories.length === 0) {
      apiFetch<MegaCategory[]>('/categories')
        .then(setCategories)
        .catch(() => setCategories([]));
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setMegaOpen(false);
    }
    function handleClick(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMegaOpen(false);
      }
    }
    window.addEventListener('keydown', handleKey);
    document.addEventListener('mousedown', handleClick);
    return () => {
      window.removeEventListener('keydown', handleKey);
      document.removeEventListener('mousedown', handleClick);
    };
  }, [megaOpen, categories.length]);

  return (
    <nav className="relative hidden bg-[#1E293B] text-white md:block" ref={menuRef}>
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 md:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-1 overflow-x-auto py-1.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {PRIMARY_NAV.map((item) => {
            const active = item.match(pathname, mode);
            return (
              <Link
                key={item.label}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                onClick={() => setMegaOpen(false)}
                className={`shrink-0 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors lg:px-3.5 ${
                  active
                    ? 'bg-[#4F46E5] text-white'
                    : 'text-slate-200 hover:bg-white/10 hover:text-white'
                }`}
              >
                <span className="lg:hidden">{item.shortLabel}</span>
                <span className="hidden lg:inline">{item.label}</span>
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => setMegaOpen((o) => !o)}
            aria-expanded={megaOpen}
            className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors lg:px-3.5 ${
              megaOpen
                ? 'bg-white/20 text-white'
                : 'text-slate-200 hover:bg-white/10 hover:text-white'
            }`}
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            <span className="lg:hidden">Subjects</span>
            <span className="hidden lg:inline">Categories</span>
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform ${megaOpen ? 'rotate-180' : ''}`}
            />
          </button>
        </div>
        <Link
          href="/exams?mode=DAILY_QUIZ"
          aria-current={isDailyQuiz ? 'page' : undefined}
          onClick={() => setMegaOpen(false)}
          className={`my-1.5 inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold text-white transition-colors ${
            isDailyQuiz
              ? 'bg-rose-700 ring-2 ring-white/60'
              : 'bg-rose-600 hover:bg-rose-700'
          }`}
        >
          <span className="h-2 w-2 rounded-full bg-white" />
          <span>Daily Quiz</span>
        </Link>
      </div>

      {megaOpen && (
        <div className="absolute left-0 right-0 top-full z-40 border-b border-slate-200 bg-white text-slate-900 shadow-xl">
          <div className="mx-auto max-w-7xl px-6 py-5 lg:px-8">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-[#4F46E5]">
                  Exam Tracks &amp; Subjects
                </div>
                <p className="text-xs text-slate-500">
                  Jump straight into exams, mock tests, or structured notes by category.
                </p>
              </div>
              <div className="flex items-center gap-3 text-xs font-semibold">
                <Link
                  href="/exams"
                  onClick={() => setMegaOpen(false)}
                  className="text-[#4F46E5] hover:underline"
                >
                  All Exams →
                </Link>
                <Link
                  href="/study/materials"
                  onClick={() => setMegaOpen(false)}
                  className="text-emerald-700 hover:underline"
                >
                  Study Notes →
                </Link>
              </div>
            </div>

            {categories.length === 0 ? (
              <div className="py-4 text-xs text-slate-500">Loading categories...</div>
            ) : (
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
                {categories.map((cat) => {
                  const name = cat.translations[0]?.name ?? cat.slug;
                  const desc = cat.translations[0]?.description;
                  return (
                    <div
                      key={cat.id}
                      className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 transition-colors hover:border-indigo-300 hover:bg-indigo-50/30"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <Link
                            href={`/exams?category=${cat.id}`}
                            onClick={() => setMegaOpen(false)}
                            className="text-sm font-bold text-slate-900 hover:text-[#4F46E5]"
                          >
                            {name}
                          </Link>
                          {cat._count && (
                            <span className="shrink-0 whitespace-nowrap rounded-full bg-indigo-100/80 px-2 py-0.5 text-[10px] font-bold text-[#4F46E5]">
                              {cat._count.exams} Exams · {cat._count.questions} Qs
                            </span>
                          )}
                        </div>
                        {desc && (
                          <p className="mt-1 line-clamp-2 text-[11px] text-slate-500">{desc}</p>
                        )}
                      </div>
                      <div className="mt-2.5 flex items-center gap-3 text-[11px] font-semibold">
                        <Link
                          href={`/exams?category=${cat.id}`}
                          onClick={() => setMegaOpen(false)}
                          className="text-[#4F46E5] hover:underline"
                        >
                          Practice Tests →
                        </Link>
                        <Link
                          href="/study/materials"
                          onClick={() => setMegaOpen(false)}
                          className="text-slate-600 hover:text-emerald-700 hover:underline"
                        >
                          Notes
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </nav>
  );
}

const MOBILE_NAV = [
  { href: '/', label: 'Home', icon: Home },
  { href: '/exams', label: 'Exams', icon: FileText },
  { href: '/study', label: 'Study', icon: BookOpen },
  { href: '/results', label: 'Results', icon: BarChart2 },
];

export default function StudentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [globalQuery, setGlobalQuery] = useState('');

  function handleGlobalSearch(e: React.FormEvent) {
    e.preventDefault();
    const q = globalQuery.trim();
    router.push(q ? `/exams?search=${encodeURIComponent(q)}` : '/exams');
  }

  return (
    <div id="top" className="flex min-h-screen flex-col pb-20 md:pb-0">
      {/* Tier 1: Top Utility Bar */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 md:px-8">
          <Link href="/" className="flex shrink-0 items-center gap-2.5">
            <img
              src="/abhyasvaari-mark.svg"
              alt=""
              aria-hidden="true"
              className="h-10 w-10 shrink-0 rounded-full shadow-xs"
            />
            <img
              src="/abhyasvaari-wordmark.png"
              alt="Abhyasvaari — अभ्यासाची वारी, यशाच्या दारी"
              className="h-9 w-auto object-contain sm:h-10"
            />
          </Link>

          <form
            onSubmit={handleGlobalSearch}
            className="relative order-3 w-full md:order-2 md:max-w-md md:flex-1"
          >
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={globalQuery}
              onChange={(e) => setGlobalQuery(e.target.value)}
              placeholder="Search MPSC, SSC, Railway, Banking, Police Bharti..."
              className="w-full rounded-full border border-slate-300 bg-slate-50 py-2 pl-10 pr-4 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#4F46E5] focus:bg-white focus:outline-none sm:text-sm"
            />
          </form>

          <div className="order-2 flex shrink-0 items-center gap-2 md:order-3">
            <Link
              href="/study/materials"
              className="hidden items-center gap-1.5 rounded-full bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-emerald-700 lg:inline-flex"
            >
              <span>Study Hub &amp; Notes</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <TopNavAuthLink />
          </div>
        </div>

        {/* Tier 2: Bold Primary Navigation Bar */}
        <Suspense fallback={<div className="hidden h-10 bg-[#1E293B] md:block" />}>
          <PrimaryNavBar />
        </Suspense>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-3 py-4 sm:px-6 md:px-8 md:py-6">
        {children}
      </main>

      {/* Dark Navy 4-Column Footer */}
      <footer className="mt-12 hidden bg-[#0F172A] text-slate-300 md:block">
        <div className="mx-auto grid max-w-7xl grid-cols-4 gap-8 px-8 py-10 text-sm">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-2.5 rounded-xl bg-white px-3 py-2 shadow-xs">
              <img
                src="/abhyasvaari-mark.svg"
                alt=""
                aria-hidden="true"
                className="h-9 w-9 shrink-0 rounded-full"
              />
              <img
                src="/abhyasvaari-wordmark.png"
                alt="Abhyasvaari — अभ्यासाची वारी, यशाच्या दारी"
                className="h-9 w-auto object-contain"
              />
            </div>
            <p className="text-xs leading-relaxed text-slate-400">
              Competitive exam preparation platform for MPSC, SSC, Railway, Banking, and Police Bharti. Mock tests, previous year papers, sectional exams, and structured study notes.
            </p>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-white">
              Examinations
            </h3>
            <ul className="mt-3 space-y-2 text-xs">
              <li><Link href="/exams" className="hover:text-white">All Exams</Link></li>
              <li><Link href="/exams?mode=MOCK_TEST" className="hover:text-white">Mock Tests</Link></li>
              <li><Link href="/exams?mode=PREVIOUS_YEAR" className="hover:text-white">Previous Year Papers</Link></li>
              <li><Link href="/exams?mode=DAILY_QUIZ" className="hover:text-white">Daily Quiz</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-white">
              Prepare
            </h3>
            <ul className="mt-3 space-y-2 text-xs">
              <li><Link href="/study/materials" className="hover:text-white">Study Materials</Link></li>
              <li><Link href="/study" className="hover:text-white">Saved Questions</Link></li>
              <li><Link href="/study" className="hover:text-white">Mistake Notebook</Link></li>
              <li><Link href="/results" className="hover:text-white">Results &amp; Analytics</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-white">
              Account &amp; More
            </h3>
            <ul className="mt-3 space-y-2 text-xs">
              <li><Link href="/profile" className="hover:text-white">Profile &amp; Settings</Link></li>
              <li><Link href="/login" className="hover:text-white">Sign In / Register</Link></li>
              <li><Link href="/admin" className="hover:text-white">Admin Console</Link></li>
              <li><a href="#top" className="hover:text-white">Back to top ↑</a></li>
            </ul>
          </div>
        </div>
        <div className="border-t border-white/10 py-4 text-center text-xs text-slate-500">
          © {new Date().getFullYear()} Abhyasvaari · अभ्यासाची वारी, यशाच्या दारी
        </div>
      </footer>

      {/* Mobile Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 z-30 flex items-center justify-around border-t border-slate-200 bg-white py-2 md:hidden">
        {MOBILE_NAV.map((item) => {
          const Icon = item.icon;
          const active =
            item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex min-h-[44px] min-w-[56px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
                active ? 'text-[#4F46E5]' : 'text-slate-500'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span>{item.label}</span>
            </Link>
          );
        })}
        <Link
          href="/profile"
          className={`flex min-h-[44px] min-w-[56px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
            pathname.startsWith('/profile') ? 'text-[#4F46E5]' : 'text-slate-500'
          }`}
        >
          <User className="h-5 w-5" />
          <span>Profile</span>
        </Link>
      </nav>
    </div>
  );
}
