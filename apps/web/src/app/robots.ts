import type { MetadataRoute } from 'next';
import { getSiteUrl } from '@/lib/seo';

export default function robots(): MetadataRoute.Robots {
  const siteUrl = getSiteUrl();

  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/exams', '/study/materials'],
        disallow: [
          '/admin',
          '/admin/',
          '/login',
          '/profile',
          '/results',
          '/results/',
          '/exams/*/attempt',
        ],
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
    host: siteUrl,
  };
}
