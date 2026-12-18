'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { X, ShoppingBag, ExternalLink, Check, Package } from 'lucide-react';
import { useCartStore } from '@/stores/cart.store';
import { useUxConfig } from '@/lib/ux-config';
import { trackMarketingEvent } from './MarketingPixelsTracker';

export interface QuickViewProduct {
  id: string;
  slug: string;
  sku: string;
  name: string;
  price: number;
  compareAtPrice?: number;
  stock?: number;
  image?: string;
  images?: string[];
  categoryName?: string;
  shortDescription?: string;
  variants?: Array<{
    id: string;
    sku: string;
    name: string;
    price: number;
    stock: number;
    imageUrl?: string | null;
    colorHex?: string | null;
    color?: string | null;
  }>;
}

export function QuickViewModal({
  product,
  isOpen,
  onClose,
}: {
  product: QuickViewProduct | null;
  isOpen: boolean;
  onClose: () => void;
}) {
  const ux = useUxConfig();
  const addItem = useCartStore((s) => s.addItem);
  const openDrawer = useCartStore((s) => s.openDrawer);
  const [selectedVarId, setSelectedVarId] = useState<string>('');
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);

  useEffect(() => {
    if (product) {
      const firstInStock = product.variants?.find((v) => v.stock > 0) || product.variants?.[0];
      setSelectedVarId(firstInStock?.id || '');
      setQty(1);
      setAdded(false);
    }
  }, [product]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen || !product) return null;

  const activeVariant = product.variants?.find((v) => v.id === selectedVarId) || product.variants?.[0];
  const displayPrice = Number(activeVariant?.price ?? product.price ?? 0);
  const displayStock = activeVariant ? Number(activeVariant.stock ?? 0) : Number(product.stock ?? 0);
  const displayImage =
    activeVariant?.imageUrl ||
    product.image ||
    product.images?.[0] ||
    '/images/products/placeholder.jpg';
  const displaySku = activeVariant?.sku || product.sku;

  const handleAdd = async () => {
    if (displayStock <= 0) return;
    await addItem({
      productId: product.id,
      variantId: activeVariant?.id || undefined,
      name: activeVariant?.name ? `${product.name} (${activeVariant.name})` : product.name,
      productName: product.name,
      sku: displaySku,
      price: displayPrice,
      quantity: qty,
      image: displayImage,
    });
    trackMarketingEvent('AddToCart', {
      value: displayPrice * qty,
      content_name: product.name,
      content_ids: [product.id],
    });
    setAdded(true);
    setTimeout(() => {
      onClose();
      if (ux.miniCartDrawer.enabled) openDrawer();
    }, 350);
  };

  return (
    <div
      className="fixed inset-0 z-[99990] flex items-center justify-center bg-slate-900/45 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-2xl rounded-2xl border border-[#ECE8E0] bg-white shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Fermer l'aperçu rapide"
          className="absolute top-3 right-3 z-10 inline-flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white/95 text-slate-600 hover:text-slate-900"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="grid grid-cols-1 md:grid-cols-12">
          <div className="md:col-span-5 bg-[#FAF8F4] flex items-center justify-center p-5 border-b md:border-b-0 md:border-r border-[#ECE8E0]">
            <img
              src={displayImage}
              alt={product.name}
              className="max-h-64 w-auto object-contain rounded-xl"
            />
          </div>

          <div className="md:col-span-7 p-5 sm:p-6 flex flex-col justify-between gap-4">
            <div className="space-y-2.5">
              <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                <span>{product.categoryName || 'Royal Electro'}</span>
                <span>·</span>
                <span className="font-mono text-slate-500">{displaySku}</span>
              </div>
              <h3 className="text-lg font-bold text-slate-900 leading-snug">{product.name}</h3>
              <div className="flex items-baseline gap-2.5">
                <span className="text-xl font-black text-slate-900">
                  {displayPrice.toFixed(3)} TND
                </span>
                {product.compareAtPrice && product.compareAtPrice > displayPrice && (
                  <span className="text-xs text-slate-400 line-through">
                    {Number(product.compareAtPrice).toFixed(3)} TND
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5 text-xs">
                <Package className="w-3.5 h-3.5 text-emerald-600" />
                {displayStock <= 0 ? (
                  <span className="font-semibold text-rose-600">Rupture de stock</span>
                ) : displayStock < 10 ? (
                  <span className="font-semibold text-amber-600">
                    Plus que {displayStock} en stock
                  </span>
                ) : (
                  <span className="font-semibold text-emerald-700">En stock</span>
                )}
              </div>

              {product.shortDescription && (
                <p className="text-xs text-slate-500 line-clamp-2">{product.shortDescription}</p>
              )}

              {Array.isArray(product.variants) && product.variants.length > 1 && (
                <div className="pt-1 space-y-1.5">
                  <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Variantes
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {product.variants.map((v) => {
                      const active = v.id === activeVariant?.id;
                      return (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => setSelectedVarId(v.id)}
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
                            active
                              ? 'border-[#C59B27] bg-[#FBF8EF] text-slate-900 font-semibold'
                              : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                          }`}
                        >
                          {v.colorHex && (
                            <span
                              className="h-3.5 w-3.5 rounded-full border border-slate-300 shrink-0"
                              style={{ backgroundColor: v.colorHex }}
                            />
                          )}
                          <span>{v.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-2.5 pt-2 border-t border-slate-100">
              <div className="flex items-center gap-2">
                <div className="inline-flex items-center rounded-xl border border-slate-200 bg-white h-10">
                  <button
                    type="button"
                    onClick={() => setQty((q) => Math.max(1, q - 1))}
                    className="px-3 text-sm font-bold text-slate-600 hover:text-slate-900"
                  >
                    −
                  </button>
                  <span className="w-7 text-center text-xs font-bold text-slate-900">{qty}</span>
                  <button
                    type="button"
                    onClick={() => setQty((q) => Math.min(Math.max(1, displayStock), q + 1))}
                    className="px-3 text-sm font-bold text-slate-600 hover:text-slate-900"
                  >
                    +
                  </button>
                </div>

                <button
                  type="button"
                  disabled={displayStock <= 0}
                  onClick={handleAdd}
                  className="flex-1 inline-flex items-center justify-center gap-2 h-10 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 disabled:opacity-50"
                >
                  {added ? <Check className="w-4 h-4 text-emerald-400" /> : <ShoppingBag className="w-4 h-4" />}
                  <span>{added ? 'Ajouté !' : 'Ajouter au panier'}</span>
                </button>
              </div>

              <Link
                href={`/articles/${product.slug}`}
                onClick={onClose}
                className="inline-flex w-full items-center justify-center gap-1.5 py-2 text-xs font-semibold text-[#A07B16] hover:underline"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Voir la fiche complète &amp; specs</span>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
