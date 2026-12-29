import React from 'react';
import { ProductDetailClient } from '@/components/storefront/ProductDetailClient';
import type { StorefrontProduct } from '@/components/storefront/ProductCard';
import { getSafeImageUrl } from '@/lib/cart-session';
import { resolveServerApiBase } from '@/lib/seo-server';

export const revalidate = 30;

async function fetchProductBySlug(slug: string) {
  const apiBase = resolveServerApiBase();
  try {
    const res = await fetch(`${apiBase}/products/slug/${encodeURIComponent(slug)}`, {
      next: { revalidate: 30 },
      signal: AbortSignal.timeout(2500),
    });
    if (!res.ok) return null;
    const json = await res.json();
    return json?.data || json || null;
  } catch {
    return null;
  }
}

async function fetchRelatedProducts(categorySlug?: string | null): Promise<StorefrontProduct[]> {
  if (!categorySlug) return [];
  const apiBase = resolveServerApiBase();
  try {
    const res = await fetch(
      `${apiBase}/products/storefront?category=${encodeURIComponent(categorySlug)}&limit=12&compact=true`,
      {
        next: { revalidate: 60 },
        signal: AbortSignal.timeout(2000),
      },
    );
    if (!res.ok) return [];
    const json = await res.json();
    const list = json?.data?.data || json?.data || json?.products || [];
    return Array.isArray(list)
      ? list.map((p: any) => ({ ...p, primaryImage: getSafeImageUrl(p.primaryImage) }))
      : [];
  } catch {
    return [];
  }
}

export default async function ArticleDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const product = await fetchProductBySlug(slug);
  const related = await fetchRelatedProducts(product?.category?.slug);

  return <ProductDetailClient initialProduct={product} initialRelated={related} />;
}
