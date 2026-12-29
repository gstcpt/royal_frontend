import React from 'react';
import type { Metadata } from 'next';
import { fetchServerSeoSnapshot, resolveServerApiBase } from '@/lib/seo-server';

async function fetchProductForMeta(slug: string) {
  const apiBase = resolveServerApiBase();
  try {
    const res = await fetch(`${apiBase}/products/slug/${encodeURIComponent(slug)}`, {
      next: { revalidate: 60 },
      signal: AbortSignal.timeout(1500),
    });
    if (!res.ok) return null;
    const json = await res.json();
    return json?.data || json || null;
  } catch {
    return null;
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const [product, seo] = await Promise.all([
    fetchProductForMeta(slug),
    fetchServerSeoSnapshot(),
  ]);

  if (!product) {
    return {
      title: seo.seoTitle,
      description: seo.seoDescription,
    };
  }

  const baseOrigin = seo.canonicalBaseUrl;
  const currency = String(seo.pixelsConfig?.metaCatalogCurrency || 'TND').toUpperCase();
  const primaryVar = Array.isArray(product.variants) ? product.variants[0] : null;
  const regularPrice = Number(primaryVar?.sellingPrice || product.sellingPrice || 0);
  const promoPrice =
    product.discountPrice != null
      ? Number(product.discountPrice)
      : primaryVar?.promoPrice
        ? Number(primaryVar.promoPrice)
        : 0;
  const activePrice = promoPrice > 0 && promoPrice < regularPrice ? promoPrice : regularPrice;

  const totalStock = Array.isArray(product.variants)
    ? product.variants.reduce(
        (acc: number, v: any) => acc + Number(v.stockQuantity ?? v.stock ?? 0),
        0,
      )
    : 0;
  const availability = totalStock > 0 ? 'in stock' : 'out of stock';

  const rawImg =
    product.images?.find((im: any) => im.isPrimary && !/^data:/i.test(String(im.url || '')))?.url ||
    product.images?.find((im: any) => !/^data:/i.test(String(im.url || '')))?.url ||
    (product.images?.length ? `/api/v1/products/${encodeURIComponent(String(product.id))}/feed-image` : seo.logoUrl);
  const imageUrl = rawImg.startsWith('http')
    ? rawImg
    : `${baseOrigin}${rawImg.startsWith('/') ? '' : '/'}${rawImg}`;

  const title = `${product.name} | ${seo.appName}`;
  const description = String(product.shortDescription || product.description || seo.seoDescription)
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 160);

  return {
    title,
    description,
    alternates: {
      canonical: `${baseOrigin}/articles/${slug}`,
    },
    openGraph: {
      type: 'website',
      url: `${baseOrigin}/articles/${slug}`,
      title,
      description,
      images: [{ url: imageUrl, alt: product.name }],
    },
    other: {
      'product:brand': product.brand?.name || seo.appName,
      'product:availability': availability,
      'product:condition': 'new',
      'product:price:amount': activePrice.toFixed(3),
      'product:price:currency': currency,
      'product:retailer_item_id': String(product.id),
      'og:price:amount': activePrice.toFixed(3),
      'og:price:currency': currency,
    },
  };
}

export default async function ArticleDetailLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [product, seo] = await Promise.all([
    fetchProductForMeta(slug),
    fetchServerSeoSnapshot(),
  ]);

  let jsonLd: Record<string, any> | null = null;
  if (product) {
    const baseOrigin = seo.canonicalBaseUrl;
    const currency = String(seo.pixelsConfig?.metaCatalogCurrency || 'TND').toUpperCase();
    const primaryVar = Array.isArray(product.variants) ? product.variants[0] : null;
    const regularPrice = Number(primaryVar?.sellingPrice || product.sellingPrice || 0);
    const promoPrice =
      product.discountPrice != null
        ? Number(product.discountPrice)
        : primaryVar?.promoPrice
          ? Number(primaryVar.promoPrice)
          : 0;
    const activePrice = promoPrice > 0 && promoPrice < regularPrice ? promoPrice : regularPrice;

    const totalStock = Array.isArray(product.variants)
      ? product.variants.reduce(
          (acc: number, v: any) => acc + Number(v.stockQuantity ?? v.stock ?? 0),
          0,
        )
      : 0;

    const rawImg =
      product.images?.find((im: any) => im.isPrimary && !/^data:/i.test(String(im.url || '')))?.url ||
      product.images?.find((im: any) => !/^data:/i.test(String(im.url || '')))?.url ||
      (product.images?.length ? `/api/v1/products/${encodeURIComponent(String(product.id))}/feed-image` : seo.logoUrl);
    const imageUrl = rawImg.startsWith('http')
      ? rawImg
      : `${baseOrigin}${rawImg.startsWith('/') ? '' : '/'}${rawImg}`;

    jsonLd = {
      '@context': 'https://schema.org',
      '@type': 'Product',
      productID: String(product.id),
      sku: String(product.sku || product.id),
      name: product.name,
      description: String(product.shortDescription || product.description || product.name)
        .replace(/<[^>]*>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 500),
      image: [imageUrl],
      brand: {
        '@type': 'Brand',
        name: product.brand?.name || seo.appName,
      },
      offers: {
        '@type': 'Offer',
        url: `${baseOrigin}/articles/${slug}`,
        priceCurrency: currency,
        price: activePrice.toFixed(3),
        itemCondition: 'https://schema.org/NewCondition',
        availability:
          totalStock > 0
            ? 'https://schema.org/InStock'
            : 'https://schema.org/OutOfStock',
      },
    };
  }

  return (
    <>
      {jsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      )}
      {children}
    </>
  );
}
