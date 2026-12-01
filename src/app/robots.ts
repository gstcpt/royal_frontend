import type { MetadataRoute } from 'next';
import { fetchServerSeoSnapshot } from '@/lib/seo-server';

export const dynamic = 'force-dynamic';

export default async function robots(): Promise<MetadataRoute.Robots> {
  const seo = await fetchServerSeoSnapshot();
  const baseUrl = seo.canonicalBaseUrl.replace(/\/+$/, '');

  return {
    rules: [
      {
        userAgent: '*',
        allow: seo.robotsIndex ? '/' : undefined,
        disallow: seo.robotsIndex ? ['/dashboard/', '/account/', '/api/'] : ['/'],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
    host: baseUrl,
  };
}
