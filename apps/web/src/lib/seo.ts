export const SITE_NAME = 'Abhyasvaari';

export const SITE_TAGLINE_MR = 'अभ्यासाची वारी, यशाच्या दारी';

export const SITE_TAGLINE_EN = 'Journey of Study, Doorway to Success';

export const SITE_TITLE = 'Abhyasvaari (अभ्यासवारी) — अभ्यासाची वारी, यशाच्या दारी';

export const SITE_DESCRIPTION =
  'Abhyasvaari (अभ्यासाची वारी, यशाच्या दारी): Prepare for MPSC, SSC, Railway, Banking, and Police Bharti exams with full-length mock tests, previous year papers, sectional exams, daily quizzes, and structured study notes in Marathi, English, and Hindi.';

export function getSiteUrl(): string {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (raw && (raw.startsWith('http://') || raw.startsWith('https://'))) {
    return raw.replace(/\/+$/, '');
  }
  return 'http://localhost:3000';
}

export function getApiBaseUrl(): string {
  const raw = process.env.NEXT_PUBLIC_API_URL?.trim();
  if (raw && (raw.startsWith('http://') || raw.startsWith('https://'))) {
    return raw.replace(/\/+$/, '');
  }
  return 'http://localhost:4000/api/v1';
}
