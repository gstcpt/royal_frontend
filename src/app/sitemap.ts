import type { MetadataRoute } from 'next';
import { fetchServerSeoSnapshot, resolveServerApiBase } from '@/lib/seo-server';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const seo = await fetchServerSeoSnapshot();
  const baseUrl = seo.canonicalBaseUrl.replace(/\/+$/, '');
  const apiBase = resolveServerApiBase();
  const now = new Date();

  const staticRoutes = [
    '',
    '/articles',
    '/compare',
    '/faq',
    '/contact',
    '/terms',
    '/privacy',
    '/track-order',
  ].map((path) => ({
    url: `${baseUrl}${path || '/'}`,
    lastModified: now,
    changeFrequency: (path === '' || path === '/articles' ? 'daily' : 'weekly') as 'daily' | 'weekly',
    priority: path === '' ? 1.0 : path === '/articles' ? 0.9 : 0.7,
  }));

  try {
    const [prodRes, cfgRes] = await Promise.all([
      fetch(`${apiBase}/products/storefront?limit=500`, {
        next: { revalidate: 300 },
        signal: AbortSignal.timeout(2000),
      }).catch(() => null),
      fetch(`${apiBase}/storefront-cms/config`, {
        next: { revalidate: 300 },
        signal: AbortSignal.timeout(1500),
      }).catch(() => null),
    ]);

    const productEntries: MetadataRoute.Sitemap = [];
    if (prodRes?.ok) {
      const json = await prodRes.json().catch(() => null);
      const list = json?.data?.data || json?.data || json?.products || [];
      if (Array.isArray(list)) {
        for (const p of list) {
          if (!p?.slug) continue;
          productEntries.push({
            url: `${baseUrl}/articles/${encodeURIComponent(String(p.slug))}`,
            lastModified: p.updatedAt ? new Date(p.updatedAt) : now,
            changeFrequency: 'weekly',
            priority: 0.8,
          });
        }
      }
    }

    const customViewEntries: MetadataRoute.Sitemap = [];
    if (cfgRes?.ok) {
      const json = await cfgRes.json().catch(() => null);
      const cfg = json?.data || json || {};
      if (Array.isArray(cfg?.customViews)) {
        for (const cv of cfg.customViews) {
          if (cv?.isPublished && cv?.slug) {
            customViewEntries.push({
              url: `${baseUrl}/pages/${encodeURIComponent(String(cv.slug))}`,
              lastModified: now,
              changeFrequency: 'weekly',
              priority: 0.6,
            });
          }
        }
      }
    }

    return [...staticRoutes, ...customViewEntries, ...productEntries];
  } catch {
    return staticRoutes;
  }
}
