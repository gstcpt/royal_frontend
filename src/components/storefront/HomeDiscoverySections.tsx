'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  ChevronRight,
  Flame,
  Play,
  ShoppingBag,
  Sparkles,
  Star,
  Tag,
  TrendingUp,
  X,
} from 'lucide-react';
import { ProductCard, StorefrontProduct } from './ProductCard';
import { getSafeImageUrl } from '@/lib/cart-session';
import { formatCurrency } from '@/lib/utils';
import { useCartStore } from '@/stores/cart.store';
import { useI18nStore } from '@/stores/i18n.store';

function getProductRealVideoUrl(p: StorefrontProduct): string | null {
  const candidates: string[] = [];
  const raw = p as any;
  if (typeof raw?.videoUrl === 'string') candidates.push(raw.videoUrl);
  if (typeof p.dimensionsJson?.videoUrl === 'string') candidates.push(p.dimensionsJson.videoUrl);
  if (Array.isArray(raw?.videos)) {
    raw.videos.forEach((v: unknown) => {
      if (typeof v === 'string') candidates.push(v);
    });
  }
  if (Array.isArray(p.images)) {
    p.images.forEach((v: unknown) => {
      if (typeof v === 'string') candidates.push(v);
    });
  }
  for (const url of candidates) {
    if (/\.(mp4|webm)(\?.*)?$/i.test(url.trim())) {
      return url.trim();
    }
  }
  return null;
}

export function HomeReelsStoriesSection({ products }: { products: StorefrontProduct[] }) {
  const { locale } = useI18nStore();
  const [activeReel, setActiveReel] = useState<{ product: StorefrontProduct; videoUrl: string } | null>(null);
  const reelProducts = useMemo(
    () =>
      (products || [])
        .map((p) => ({ product: p, videoUrl: getProductRealVideoUrl(p) }))
        .filter((item): item is { product: StorefrontProduct; videoUrl: string } => Boolean(item.videoUrl))
        .slice(0, 8),
    [products]
  );
  if (reelProducts.length === 0) return null;

  return (
    <section className="py-10 sm:py-12 bg-white border-y border-[#ECE8E0]">
      <div className="w-full max-w-[1720px] mx-auto px-4 sm:px-8 lg:px-12 xl:px-16 2xl:px-20 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-[var(--royal-gold-dark)]">
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>{locale === 'ar' ? 'فيديوهات المنتجات' : 'Démos Vidéo Produits'}</span>
            </span>
            <h2 className="font-heading text-2xl sm:text-3xl font-semibold text-[var(--royal-ink)] mt-1">
              {locale === 'ar' ? 'اكتشف أجهزتنا بالفيديو' : 'Vidéos & Démonstrations'}
            </h2>
          </div>
          <Link
            href="/articles"
            className="text-xs font-medium text-[#9A7414] hover:text-[#1D232E] inline-flex items-center gap-1"
          >
            <span>{locale === 'ar' ? 'كل المنتجات' : 'Tout explorer'}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="flex gap-4 overflow-x-auto pb-2 snap-x snap-mandatory">
          {reelProducts.map(({ product: p, videoUrl }) => {
            const price = Number(p.discountPrice || p.sellingPrice || 0);
            const img = getSafeImageUrl(p.primaryImage);
            return (
              <div
                key={p.id}
                className="shrink-0 w-[180px] sm:w-[210px] snap-start group relative rounded-3xl overflow-hidden border border-[#E6E1D6] bg-neutral-900 aspect-[9/14] shadow-sm hover:shadow-xl transition-all"
              >
                <video
                  src={videoUrl}
                  poster={img}
                  muted
                  loop
                  playsInline
                  preload="metadata"
                  className="w-full h-full object-cover opacity-90"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-black/25 pointer-events-none" />

                <button
                  type="button"
                  onClick={() => setActiveReel({ product: p, videoUrl })}
                  aria-label={`Lire la vidéo ${p.name}`}
                  className="absolute inset-x-0 top-0 bottom-20 flex items-center justify-center cursor-pointer"
                >
                  <span className="w-12 h-12 rounded-full bg-white/90 text-[#1D232E] shadow-lg flex items-center justify-center group-hover:scale-110 transition-transform ring-4 ring-white/30">
                    <Play className="w-5 h-5 fill-current ms-0.5" />
                  </span>
                </button>

                <Link
                  href={`/articles/${p.slug}`}
                  className="absolute inset-x-2.5 bottom-2.5 rounded-2xl bg-white/95 backdrop-blur-md p-2.5 shadow-md hover:bg-white transition block"
                >
                  <div className="text-[11px] font-semibold text-[#1D232E] line-clamp-1">{p.name}</div>
                  <div className="flex items-center justify-between mt-1">
                    <span className="text-xs font-mono font-semibold text-[var(--royal-primary)]">
                      {formatCurrency(price, 'TND')}
                    </span>
                    <span className="text-[10px] font-medium text-slate-600 inline-flex items-center gap-0.5">
                      Voir <ChevronRight className="w-3 h-3" />
                    </span>
                  </div>
                </Link>
              </div>
            );
          })}
        </div>
      </div>

      {activeReel && (
        <div
          className="fixed inset-0 z-[99999] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setActiveReel(null)}
        >
          <div
            className="relative w-full max-w-sm rounded-3xl overflow-hidden bg-white border border-[#E6E1D6] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setActiveReel(null)}
              aria-label="Fermer"
              className="absolute top-3 end-3 z-20 w-9 h-9 rounded-full bg-white/90 text-[#1D232E] flex items-center justify-center shadow-md cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            <div className="aspect-[9/12] bg-neutral-950 relative overflow-hidden">
              <video
                src={activeReel.videoUrl}
                poster={getSafeImageUrl(activeReel.product.primaryImage)}
                controls
                autoPlay
                playsInline
                className="w-full h-full object-contain"
              />
            </div>
            <div className="p-4 flex items-center justify-between gap-2.5 bg-white">
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[#1D232E] truncate">{activeReel.product.name}</div>
                <div className="text-xs font-mono font-semibold text-[var(--royal-primary)] mt-0.5">
                  {formatCurrency(Number(activeReel.product.discountPrice || activeReel.product.sellingPrice || 0), 'TND')}
                </div>
              </div>
              <Link
                href={`/articles/${activeReel.product.slug}`}
                onClick={() => setActiveReel(null)}
                className="shrink-0 px-4 h-10 rounded-xl bg-[var(--royal-primary)] text-[var(--royal-primary-text)] text-xs font-semibold uppercase tracking-wider flex items-center justify-center gap-1.5"
              >
                <span>Découvrir</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

export function HomeFlashDealsBentoSection({ products }: { products: StorefrontProduct[] }) {
  const { addItem } = useCartStore();
  const lead = products[0];
  const sideItems = products.slice(1, 5);
  if (!lead) return null;

  const leadPrice = Number(lead.discountPrice || lead.sellingPrice || 0);
  const leadOld = Number(lead.sellingPrice || 0);
  const hasPromo = leadOld > leadPrice && leadPrice > 0;
  const pct = hasPromo ? Math.round(((leadOld - leadPrice) / leadOld) * 100) : 0;

  return (
    <section className="py-12 bg-[#FBF9F4]">
      <div className="w-full max-w-[1720px] mx-auto px-4 sm:px-8 lg:px-12 xl:px-16 2xl:px-20 space-y-6">
        <div className="flex items-end justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-widest text-rose-600">
              <Flame className="w-3.5 h-3.5 fill-current" />
              <span>Sélection Flash & Bons Plans</span>
            </span>
            <h2 className="font-heading text-2xl sm:text-3xl font-extrabold text-[var(--royal-ink)] mt-1">
              Offres Vedettes du Moment
            </h2>
          </div>
          <Link href="/articles?collection=promo" className="text-xs font-bold text-[#9A7414] hover:underline inline-flex items-center gap-1">
            <span>Toutes les promos</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Featured Large Split Card */}
          <div className="lg:col-span-5 rounded-3xl border border-[#E6E1D6] bg-white p-5 sm:p-6 flex flex-col justify-between shadow-sm">
            <Link href={`/articles/${lead.slug}`} className="relative rounded-2xl overflow-hidden bg-[#F8F9FA] h-64 sm:h-72 block group">
              <img
                src={getSafeImageUrl(lead.primaryImage)}
                alt={lead.name}
                className="w-full h-full object-contain p-4 group-hover:scale-105 transition-transform duration-300"
              />
              {pct > 0 && (
                <span className="absolute top-3 start-3 px-3 py-1 rounded-full bg-rose-600 text-white text-xs font-black">
                  -{pct}%
                </span>
              )}
            </Link>
            <div className="pt-4 space-y-3">
              <div className="text-[11px] font-mono text-slate-400">{lead.sku}</div>
              <Link href={`/articles/${lead.slug}`} className="font-heading text-lg sm:text-xl font-extrabold text-[#1D232E] hover:text-[var(--royal-primary)] transition block line-clamp-2">
                {lead.name}
              </Link>
              <div className="flex items-baseline gap-2.5">
                <span className="text-2xl font-mono font-black text-[var(--royal-primary)]">{formatCurrency(leadPrice, 'TND')}</span>
                {hasPromo && <span className="text-sm text-neutral-400 line-through">{formatCurrency(leadOld, 'TND')}</span>}
              </div>
              <div className="flex items-center gap-2.5 pt-1">
                <Link
                  href={`/articles/${lead.slug}`}
                  className="flex-1 h-10 rounded-xl bg-[var(--royal-primary)] text-[var(--royal-primary-text)] text-xs font-bold uppercase tracking-wider flex items-center justify-center"
                >
                  Voir l’offre
                </Link>
                <button
                  type="button"
                  onClick={() =>
                    addItem({
                      productId: lead.id,
                      variantId: lead.variants?.[0]?.id,
                      quantity: 1,
                      name: lead.name,
                      price: leadPrice,
                      sku: lead.sku,
                      productName: lead.name,
                      image: getSafeImageUrl(lead.primaryImage),
                    })
                  }
                  aria-label="Ajouter au panier"
                  className="h-10 w-10 rounded-xl border border-[#E6E1D6] bg-white hover:border-[var(--royal-primary)] flex items-center justify-center cursor-pointer"
                >
                  <ShoppingBag className="w-4 h-4 text-[var(--royal-primary)]" />
                </button>
              </div>
            </div>
          </div>

          {/* 2x2 Compact Grid */}
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-5">
            {sideItems.map((item) => (
              <ProductCard key={item.id} product={item} imageHeightPx={190} />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export function HomeCategoryTabsShowcase({
  categories,
  products,
}: {
  categories: any[];
  products: StorefrontProduct[];
}) {
  const { locale } = useI18nStore();
  const topCats = useMemo(
    () => categories.filter((c) => c.isActive !== false && Number(c.productCount || 0) > 0).slice(0, 6),
    [categories],
  );
  const [activeSlug, setActiveSlug] = useState<string>('ALL');

  const filtered = useMemo(() => {
    const list =
      activeSlug === 'ALL'
        ? products
        : products.filter((p) => p.category?.slug === activeSlug);
    return (list.length > 0 ? list : products).slice(0, 8);
  }, [activeSlug, products]);

  if (products.length === 0) return null;

  return (
    <section className="py-12 bg-white">
      <div className="w-full max-w-[1720px] mx-auto px-4 sm:px-8 lg:px-12 xl:px-16 2xl:px-20 space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-widest text-[var(--royal-gold-dark)]">
              <Tag className="w-3.5 h-3.5" />
              <span>Navigation Rapide</span>
            </span>
            <h2 className="font-heading text-2xl sm:text-3xl font-extrabold text-[var(--royal-ink)] mt-1">
              Parcourir par Catégorie
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveSlug('ALL')}
              className={`px-3.5 py-1.5 rounded-full border text-xs font-bold transition cursor-pointer ${
                activeSlug === 'ALL'
                  ? 'bg-[var(--royal-primary)] text-[var(--royal-primary-text)] border-[var(--royal-primary)]'
                  : 'bg-[#F8F9FA] text-[#1D232E] border-[#E6E1D6] hover:border-[var(--royal-primary)]'
              }`}
            >
              Tout voir
            </button>
            {topCats.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveSlug(cat.slug)}
                className={`px-3.5 py-1.5 rounded-full border text-xs font-bold transition cursor-pointer ${
                  activeSlug === cat.slug
                    ? 'bg-[var(--royal-primary)] text-[var(--royal-primary-text)] border-[var(--royal-primary)]'
                    : 'bg-[#F8F9FA] text-[#1D232E] border-[#E6E1D6] hover:border-[var(--royal-primary)]'
                }`}
              >
                {locale === 'ar' && cat.nameAr ? cat.nameAr : cat.name}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {filtered.map((p) => (
            <ProductCard key={p.id} product={p} imageHeightPx={230} />
          ))}
        </div>
      </div>
    </section>
  );
}

export function HomeCompactListShowcase({ products }: { products: StorefrontProduct[] }) {
  const items = products.slice(0, 8);
  if (items.length === 0) return null;

  return (
    <section className="py-12 bg-[#F8F9FA] border-y border-[#ECE8E0]">
      <div className="w-full max-w-[1720px] mx-auto px-4 sm:px-8 lg:px-12 xl:px-16 2xl:px-20 space-y-6">
        <div className="flex items-end justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-widest text-[var(--royal-gold-dark)]">
              <TrendingUp className="w-3.5 h-3.5" />
              <span>Palmarès Express</span>
            </span>
            <h2 className="font-heading text-2xl sm:text-3xl font-extrabold text-[var(--royal-ink)] mt-1">
              Top 8 Choix des Clients (Vue Liste)
            </h2>
          </div>
          <Link href="/articles?sortBy=popular" className="text-xs font-bold text-[#9A7414] hover:underline inline-flex items-center gap-1">
            <span>Voir le classement</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {items.map((p, idx) => {
            const price = Number(p.discountPrice || p.sellingPrice || 0);
            return (
              <Link
                key={p.id}
                href={`/articles/${p.slug}`}
                className="flex items-center gap-4 rounded-2xl border border-[#E6E1D6] bg-white p-3.5 hover:border-[var(--royal-primary)] hover:shadow-md transition group"
              >
                <span className="w-7 text-center font-mono text-sm font-black text-slate-300 group-hover:text-[var(--royal-primary)]">
                  {String(idx + 1).padStart(2, '0')}
                </span>
                <img
                  src={getSafeImageUrl(p.primaryImage)}
                  alt={p.name}
                  className="w-16 h-16 rounded-xl object-contain bg-[#FBF9F4] border border-[#ECE8E0] p-1 shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <div className="text-xs sm:text-sm font-bold text-[#1D232E] truncate group-hover:text-[var(--royal-primary)] transition">
                    {p.name}
                  </div>
                  <div className="flex items-center gap-2 mt-1 text-[11px] text-slate-500">
                    <span className="font-mono bg-[#F8F9FA] border border-[#E6E1D6] px-1.5 py-0.5 rounded text-[10px]">
                      {p.sku}
                    </span>
                    {Number(p.rating || 0) > 0 && (
                      <span className="inline-flex items-center gap-0.5 text-amber-500 font-bold">
                        <Star className="w-3 h-3 fill-current" />
                        {Number(p.rating).toFixed(1)}
                      </span>
                    )}
                  </div>
                </div>
                <div className="text-end shrink-0">
                  <div className="text-sm font-mono font-black text-[var(--royal-primary)]">
                    {formatCurrency(price, 'TND')}
                  </div>
                  <span className="text-[10px] font-bold text-slate-400 group-hover:text-[#1D232E]">
                    Détails →
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export function HomeBrandDualSpotlight({
  brands,
  products,
}: {
  brands: Array<{ name: string; slug?: string }>;
  products: StorefrontProduct[];
}) {
  const targetBrands = brands.slice(0, 2);
  if (targetBrands.length === 0 || products.length === 0) return null;

  return (
    <section className="py-12 bg-white">
      <div className="w-full max-w-[1720px] mx-auto px-4 sm:px-8 lg:px-12 xl:px-16 2xl:px-20">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {targetBrands.map((brand) => {
            const brandItems = products
              .filter((p) => p.brand?.name?.toLowerCase() === brand.name.toLowerCase())
              .slice(0, 3);
            const resolved = brandItems.length > 0 ? brandItems : products.slice(0, 3);
            return (
              <div key={brand.name} className="rounded-3xl border border-[#E6E1D6] bg-[#FBF9F4] p-6 space-y-4">
                <div className="flex items-center justify-between border-b border-[#E6E1D6] pb-3">
                  <div>
                    <span className="text-[10px] font-extrabold uppercase tracking-widest text-[var(--royal-gold-dark)]">
                      Univers Marque Officielle
                    </span>
                    <h3 className="font-heading text-xl font-black text-[#1D232E]">{brand.name}</h3>
                  </div>
                  <Link
                    href={`/articles?brand=${brand.slug || encodeURIComponent(brand.name)}`}
                    className="px-3.5 py-1.5 rounded-full bg-white border border-[#E6E1D6] text-xs font-bold text-[#1D232E] hover:border-[var(--royal-primary)] transition"
                  >
                    Tout voir →
                  </Link>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {resolved.map((item) => (
                    <Link
                      key={item.id}
                      href={`/articles/${item.slug}`}
                      className="rounded-2xl bg-white border border-[#ECE8E0] p-3 hover:border-[var(--royal-primary)] transition space-y-2"
                    >
                      <img
                        src={getSafeImageUrl(item.primaryImage)}
                        alt={item.name}
                        className="w-full h-28 object-contain rounded-xl bg-[#F8F9FA] p-1"
                      />
                      <div className="text-xs font-bold text-[#1D232E] line-clamp-2">{item.name}</div>
                      <div className="text-xs font-mono font-black text-[var(--royal-primary)]">
                        {formatCurrency(Number(item.discountPrice || item.sellingPrice || 0), 'TND')}
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export function HomeMiniGridWall({ products }: { products: StorefrontProduct[] }) {
  const items = products.slice(0, 10);
  if (items.length === 0) return null;

  return (
    <section className="py-12 bg-[#FBF9F4] border-t border-[#ECE8E0]">
      <div className="w-full max-w-[1720px] mx-auto px-4 sm:px-8 lg:px-12 xl:px-16 2xl:px-20 space-y-6">
        <div className="flex items-end justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-widest text-[var(--royal-gold-dark)]">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Accès Instantané</span>
            </span>
            <h2 className="font-heading text-2xl sm:text-3xl font-extrabold text-[var(--royal-ink)] mt-1">
              Mur Découverte (10 Coups d’Œil)
            </h2>
          </div>
          <Link href="/articles" className="text-xs font-bold text-[#9A7414] hover:underline inline-flex items-center gap-1">
            <span>Catalogue complet</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4">
          {items.map((p) => (
            <Link
              key={p.id}
              href={`/articles/${p.slug}`}
              className="group rounded-2xl bg-white border border-[#ECE8E0] p-3 hover:border-[var(--royal-primary)] hover:shadow-md transition flex flex-col justify-between"
            >
              <div className="aspect-square rounded-xl bg-[#F8F9FA] overflow-hidden mb-2.5">
                <img
                  src={getSafeImageUrl(p.primaryImage)}
                  alt={p.name}
                  className="w-full h-full object-contain p-2 group-hover:scale-105 transition-transform duration-300"
                />
              </div>
              <div>
                <div className="text-[11px] font-bold text-[#1D232E] line-clamp-2 group-hover:text-[var(--royal-primary)] transition">
                  {p.name}
                </div>
                <div className="mt-1.5 text-xs font-mono font-black text-[var(--royal-primary)]">
                  {formatCurrency(Number(p.discountPrice || p.sellingPrice || 0), 'TND')}
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
