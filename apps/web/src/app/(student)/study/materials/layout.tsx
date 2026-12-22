import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Study Materials, Subject Notes & Practice MCQs',
  description:
    'Explore structured study notes, PDFs, tables, and inline practice MCQs grouped by exam category for MPSC, SSC, Railway, Banking, and Police Bharti.',
  alternates: { canonical: '/study/materials' },
};

export default function StudyMaterialsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
