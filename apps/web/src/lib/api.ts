export const API_URL =
  process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';

const TOKEN_KEY = 'examprep_token';

const CACHEABLE_PATHS = ['/categories', '/content/homepage', '/exams'];
const CACHE_TTL_MS = 15_000;
const getCache = new Map<string, { data: unknown; expiresAt: number }>();

export function clearApiCache(): void {
  getCache.clear();
}

function isTokenExpired(token: string): boolean {
  try {
    const parts = token.split('.');
    if (parts.length !== 3 || !parts[1]) return true;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const payload = JSON.parse(atob(base64)) as { exp?: number };
    if (typeof payload.exp !== 'number') return false;
    return Date.now() >= payload.exp * 1000;
  } catch {
    return true;
  }
}

export function getAuthToken(): string | null {
  if (typeof window === 'undefined') return null;
  const token = window.localStorage.getItem(TOKEN_KEY);
  if (!token) return null;
  if (isTokenExpired(token)) {
    window.localStorage.removeItem(TOKEN_KEY);
    clearApiCache();
    window.dispatchEvent(new Event('examprep-auth-change'));
    return null;
  }
  return token;
}

export function setAuthToken(token: string): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(TOKEN_KEY, token);
  clearApiCache();
  window.dispatchEvent(new Event('examprep-auth-change'));
}

export function clearAuthToken(): void {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(TOKEN_KEY);
  clearApiCache();
  window.dispatchEvent(new Event('examprep-auth-change'));
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const method = (options.method ?? 'GET').toUpperCase();
  const isGet = method === 'GET';
  const isCacheable = isGet && CACHEABLE_PATHS.includes(path);

  if (isCacheable) {
    const cached = getCache.get(path);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.data as T;
    }
  } else if (!isGet) {
    // Invalidate cached read data on mutations
    clearApiCache();
  }

  const token = getAuthToken();

  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
    cache: 'no-store',
  });

  if (!res.ok) {
    if (res.status === 401 && token) {
      clearAuthToken();
    }
    const errBody = await res.json().catch(() => ({}));
    throw new Error(
      (errBody as { message?: string }).message ??
        `Request failed with status ${res.status}`,
    );
  }

  const json = (await res.json()) as { data?: T } & T;
  const result = json.data !== undefined ? json.data : json;

  if (isCacheable) {
    getCache.set(path, { data: result, expiresAt: Date.now() + CACHE_TTL_MS });
  }

  return result;
}
