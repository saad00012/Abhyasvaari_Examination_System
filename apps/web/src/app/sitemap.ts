import type { MetadataRoute } from 'next';
import { getApiBaseUrl, getSiteUrl } from '@/lib/seo';

export const revalidate = 3600;

interface PublicExamRow {
  id: string;
  updatedAt?: string;
}

interface PublicMaterialRow {
  id: string;
  updatedAt?: string;
  createdAt?: string;
}

async function fetchJsonData<T>(url: string): Promise<T | null> {
  try {
    const res = await fetch(url, { next: { revalidate: 3600 } });
    if (!res.ok) return null;
    const json = (await res.json()) as { success?: boolean; data?: T };
    return json?.data ?? null;
  } catch {
    return null;
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = getSiteUrl();
  const apiUrl = getApiBaseUrl();
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: siteUrl,
      lastModified: now,
      changeFrequency: 'daily',
      priority: 1,
    },
    {
      url: `${siteUrl}/exams`,
      lastModified: now,
      changeFrequency: 'daily',
      priority: 0.9,
    },
    {
      url: `${siteUrl}/study/materials`,
      lastModified: now,
      changeFrequency: 'daily',
      priority: 0.9,
    },
    {
      url: `${siteUrl}/study`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.6,
    },
  ];

  const [exams, materials] = await Promise.all([
    fetchJsonData<PublicExamRow[]>(`${apiUrl}/exams`),
    fetchJsonData<PublicMaterialRow[]>(`${apiUrl}/content/materials`),
  ]);

  const examRoutes: MetadataRoute.Sitemap = (exams ?? []).map((exam) => ({
    url: `${siteUrl}/exams/${exam.id}/instructions`,
    lastModified: exam.updatedAt ? new Date(exam.updatedAt) : now,
    changeFrequency: 'weekly',
    priority: 0.8,
  }));

  const materialRoutes: MetadataRoute.Sitemap = (materials ?? []).map((mat) => ({
    url: `${siteUrl}/study/materials/${mat.id}`,
    lastModified: mat.updatedAt
      ? new Date(mat.updatedAt)
      : mat.createdAt
        ? new Date(mat.createdAt)
        : now,
    changeFrequency: 'weekly',
    priority: 0.8,
  }));

  return [...staticRoutes, ...examRoutes, ...materialRoutes];
}
