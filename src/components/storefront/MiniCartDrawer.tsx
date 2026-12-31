'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2, Truck, X } from 'lucide-react';
import { useCartStore } from '@/stores/cart.store';
import { getSafeImageUrl } from '@/lib/cart-session';
import { formatCurrency } from '@/lib/utils';
import { useUxConfig } from '@/lib/ux-config';
import { useCmsConfig } from '@/providers/CmsConfigProvider';

export function MiniCartDrawer() {
  const ux = useUxConfig();
  const { config } = useCmsConfig();
  const { cart, itemCount, isDrawerOpen, closeDrawer, updateQuantity, removeItem } = useCartStore();

  if (!ux.miniCartDrawer.enabled || !isDrawerOpen) return null;

  const items = cart?.items || [];
  const subtotal = Number(cart?.subtotal || 0);
  const isAllItemsFree =
    items.length > 0 &&
    (Boolean(cart?.allItemsFreeDelivery) || items.every((it) => Boolean(it.freeDelivery)));
  const isGlobalFree = Boolean(config.globalFreeDelivery) || isAllItemsFree;
  const threshold = Math.max(1, Number(ux.miniCartDrawer.freeShippingThresholdTnd || 499));
  const remaining = isGlobalFree ? 0 : Math.max(0, threshold - subtotal);
  const progressPct = isGlobalFree ? 100 : Math.min(100, Math.round((subtotal / threshold) * 100));

  return (
    <div
      className="fixed inset-0 z-[99998] bg-black/40 backdrop-blur-[2px] flex justify-end"
      onClick={closeDrawer}
      role="dialog"
      aria-modal="true"
      aria-label="Panier rapide"
    >
      <aside
        className="w-full max-w-md bg-white h-full shadow-2xl border-l border-[#E6E1D6] flex flex-col justify-between"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-5 border-b border-[#ECE8E0] space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShoppingBag className="w-5 h-5 text-[var(--royal-primary)]" />
              <h2 className="font-heading text-base font-extrabold text-[#1D232E]">
                Mon Panier ({itemCount || items.length})
              </h2>
            </div>
            <button
              type="button"
              onClick={closeDrawer}
              aria-label="Fermer le panier"
              className="w-8 h-8 rounded-full border border-[#E6E1D6] flex items-center justify-center text-slate-500 hover:text-[#1D232E] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="rounded-xl bg-[#FBF9F4] border border-[#E6E1D6] p-3 space-y-1.5">
            <div className="flex items-center gap-2 text-[11px] font-semibold text-[#1D232E]">
              <Truck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              {remaining === 0 ? (
                <span className="text-emerald-700 font-bold">Livraison gratuite débloquée !</span>
              ) : (
                <span>
                  Plus que <strong className="font-mono">{formatCurrency(remaining, 'TND')}</strong> pour la livraison gratuite
                </span>
              )}
            </div>
            <div className="h-1.5 w-full rounded-full bg-neutral-200 overflow-hidden">
              <div
                className="h-full bg-[var(--royal-primary)] transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          {items.length === 0 ? (
            <div className="py-16 text-center text-xs text-slate-500 space-y-3">
              <ShoppingBag className="w-10 h-10 mx-auto text-slate-300" />
              <p>Votre panier est actuellement vide.</p>
            </div>
          ) : (
            items.map((item) => {
              const title = item.variant?.product?.name || item.productName || 'Article';
              const variantName = item.variant?.name || item.variantName;
              const img = getSafeImageUrl(item.image || item.variant?.product?.images?.[0]?.url);
              const unitPrice = Number(item.unitPrice || item.variant?.price || 0);
              return (
                <div
                  key={item.id}
                  className="flex items-center gap-3 rounded-2xl border border-[#ECE8E0] bg-white p-3"
                >
                  <img
                    src={img}
                    alt={title}
                    className="w-14 h-14 rounded-xl object-contain bg-[#F8F9FA] border border-[#ECE8E0] p-1 shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-[#1D232E] line-clamp-1">{title}</div>
                    {variantName && <div className="text-[10px] text-slate-500 truncate">{variantName}</div>}
                    <div className="flex items-center justify-between mt-2">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            item.quantity > 1
                              ? updateQuantity(item.id, item.quantity - 1)
                              : removeItem(item.id)
                          }
                          className="w-6 h-6 rounded-md border border-[#E6E1D6] flex items-center justify-center cursor-pointer"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="w-5 text-center text-xs font-bold">{item.quantity}</span>
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.id, item.quantity + 1)}
                          className="w-6 h-6 rounded-md border border-[#E6E1D6] flex items-center justify-center cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                      <span className="text-xs font-mono font-extrabold text-[var(--royal-primary)]">
                        {formatCurrency(unitPrice * item.quantity, 'TND')}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeItem(item.id)}
                    aria-label="Retirer"
                    className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })
          )}
        </div>

        <div className="p-5 border-t border-[#ECE8E0] bg-[#FCFBF8] space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-600">Sous-total</span>
            <span className="text-lg font-mono font-black text-[#1D232E]">
              {formatCurrency(subtotal, 'TND')}
            </span>
          </div>
          <div className="flex flex-col sm:flex-row gap-2.5">
            <Link
              href="/cart"
              onClick={closeDrawer}
              className="h-10 px-4 rounded-xl border border-[#E6E1D6] bg-white hover:border-[var(--royal-primary)] text-xs font-bold text-[#1D232E] flex items-center justify-center"
            >
              Voir le panier
            </Link>
            <Link
              href="/checkout"
              onClick={closeDrawer}
              className="flex-1 h-10 px-4 rounded-xl bg-[var(--royal-primary)] hover:bg-[var(--royal-primary-hover)] text-[var(--royal-primary-text)] text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-1.5"
            >
              <span>Commander</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </aside>
    </div>
  );
}
