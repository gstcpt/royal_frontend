import React from 'react';
import { HomePageSections } from '@/components/storefront/HomePageSections';
import { StorefrontProduct } from '@/components/storefront/ProductCard';
import { getSafeImageUrl } from '@/lib/cart-session';
import { resolveServerApiBase } from '@/lib/seo-server';

export const revalidate = 30;

async function getStorefrontData() {
  const backendInternal = resolveServerApiBase();

  try {
    const [catRes, newRes, popRes, promoRes, bestRes, brandRes] = await Promise.all([
      fetch(`${backendInternal}/categories?tree=false`, { next: { revalidate: 30 } }),
      fetch(`${backendInternal}/products/storefront?sortBy=newest&limit=16&compact=true`, { next: { revalidate: 30 } }),
      fetch(`${backendInternal}/products/storefront?sortBy=popular&limit=16&compact=true`, { next: { revalidate: 30 } }),
      fetch(`${backendInternal}/products/storefront?collection=promo&limit=16&compact=true`, { next: { revalidate: 30 } }),
      fetch(`${backendInternal}/products/storefront?sortBy=bestsellers&limit=16&compact=true`, { next: { revalidate: 30 } }),
      fetch(`${backendInternal}/brands`, { next: { revalidate: 30 } }),
    ]);

    const parseProducts = async (res: Response): Promise<StorefrontProduct[]> => {
      if (!res.ok) return [];
      const json = await res.json();
      const list = json?.data?.data || json?.data || json?.products || [];
      return Array.isArray(list)
        ? list.map((p: any) => ({
            ...p,
            primaryImage: getSafeImageUrl(p.primaryImage),
          }))
        : [];
    };

    let categories: any[] = [];
    if (catRes.ok) {
      const catData = await catRes.json();
      const list = catData?.data || catData;
      if (Array.isArray(list)) {
        categories = list
          .filter((c: any) => c.isActive !== false)
          .map((c: any) => ({
            ...c,
            rawImageUrl: c.imageUrl || null,
            imageUrl: getSafeImageUrl(c.imageUrl),
            productCount: Number(c.productsCount ?? c._count?.products ?? 0),
          }));
      }
    }

    const newProducts = await parseProducts(newRes);
    const topRatedProducts = await parseProducts(popRes);
    const promoProducts = await parseProducts(promoRes);
    const bestSellerPool = await parseProducts(bestRes);

    let brands: Array<{ name: string; slug?: string }> = [];
    if (brandRes.ok) {
      const brandData = await brandRes.json();
      const list = brandData?.data || brandData;
      if (Array.isArray(list)) {
        brands = list.filter((b: any) => b.isActive !== false);
      }
    }

    // Last added product for "Coup de Coeur de la Rédaction"
    const spotlightProduct = newProducts[0] || bestSellerPool[0] || null;

    // Deterministic highlight product so server renders never diverge
    const highlightProduct = bestSellerPool[0] || newProducts[1] || spotlightProduct;

    // Featured products for Galerie & Inspirations
    const featuredProducts = newProducts.filter((p) => p.isFeatured).slice(0, 4);
    const galleryProducts = featuredProducts.length >= 4 ? featuredProducts : newProducts.slice(0, 4);

    return {
      categories,
      brands,
      newProducts,
      topRatedProducts,
      promoProducts,
      spotlightProduct,
      highlightProduct,
      galleryProducts,
    };
  } catch {
    return {
      categories: [],
      brands: [],
      newProducts: [],
      topRatedProducts: [],
      promoProducts: [],
      spotlightProduct: null,
      highlightProduct: null,
      galleryProducts: [],
    };
  }
}

export default async function HomePage() {
  const {
    categories,
    brands,
    newProducts,
    topRatedProducts,
    promoProducts,
    spotlightProduct,
    highlightProduct,
    galleryProducts,
  } = await getStorefrontData();

  return (
    <HomePageSections
      categories={categories}
      brands={brands}
      newProducts={newProducts}
      topRatedProducts={topRatedProducts}
      promoProducts={promoProducts}
      spotlightProduct={spotlightProduct}
      highlightProduct={highlightProduct}
      galleryProducts={galleryProducts}
    />
  );
}
