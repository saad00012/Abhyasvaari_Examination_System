import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'All Exams, Mock Tests & Previous Year Papers',
  description:
    'Browse MPSC, SSC, Railway, Banking, and Police Bharti online MCQ mock tests, previous year question papers, sectional exams, and daily quizzes.',
  alternates: { canonical: '/exams' },
};

export default function ExamsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
