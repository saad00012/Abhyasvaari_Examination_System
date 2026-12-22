import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Sign In',
  description: 'Sign in to Abhyasvaari — अभ्यासाची वारी, यशाच्या दारी. Attempt mock tests, track progress, and view detailed results.',
  robots: { index: false, follow: false },
};

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return children;
}
