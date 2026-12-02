'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { MessageCircle, ShoppingBag, Sparkles, X } from 'lucide-react';
import { useCartStore } from '@/stores/cart.store';
import { useCmsConfig } from '@/providers/CmsConfigProvider';
import { useI18nStore } from '@/stores/i18n.store';

export function AbandonedCartRecoveryBanner() {
  const pathname = usePathname();
  const { cart } = useCartStore();
  const { config } = useCmsConfig();
  const { locale } = useI18nStore();
  const [visible, setVisible] = useState(false);

  const items = cart?.items || [];
  const itemCount = items.reduce((sum, it) => sum + Number(it.quantity || 1), 0);
  const total = Number(cart?.grandTotal ?? cart?.totalAmount ?? cart?.subtotal ?? 0);

  const isExcludedRoute =
    pathname?.startsWith('/cart') ||
    pathname?.startsWith('/checkout') ||
    pathname?.startsWith('/ticket') ||
    pathname?.startsWith('/order-confirmation') ||
    pathname?.startsWith('/dashboard');

  useEffect(() => {
    if (typeof window === 'undefined' || isExcludedRoute || itemCount === 0) {
      setVisible(false);
      return;
    }

    const dismissed = sessionStorage.getItem('royal_cart_banner_dismissed') === '1';
    if (dismissed) return;

    const lastActiveRaw = localStorage.getItem('royal_cart_last_active');
    const now = Date.now();
    if (!lastActiveRaw) {
      localStorage.setItem('royal_cart_last_active', String(now));
    }

    const elapsedMs = lastActiveRaw ? now - Number(lastActiveRaw) : 0;
    const delay = elapsedMs > 30_000 ? 1800 : 30_000;
    const timer = window.setTimeout(() => {
      if (sessionStorage.getItem('royal_cart_banner_dismissed') !== '1') {
        setVisible(true);
      }
    }, delay);

    return () => window.clearTimeout(timer);
  }, [itemCount, isExcludedRoute]);

  useEffect(() => {
    if (typeof window !== 'undefined' && itemCount > 0) {
      localStorage.setItem('royal_cart_last_active', String(Date.now()));
    }
  }, [itemCount]);

  if (!visible || isExcludedRoute || itemCount === 0) return null;

  const waRaw = String(config?.identity?.whatsapp || config?.identity?.phone || '48091914').replace(/\D+/g, '');
  const waPhone = waRaw.startsWith('216') ? waRaw : `216${waRaw}`;
  const itemNames = items
    .slice(0, 3)
    .map((it) => `${it.quantity}x ${it.productName || it.variant?.product?.name || 'Article'}`)
    .join(', ');
  const waText = encodeURIComponent(
    `Bonjour Royal, j'ai besoin d'aide pour finaliser mon panier (${itemNames}) — Total: ${total.toFixed(3)} DT.`,
  );

  return (
    <div className="no-print fixed bottom-4 start-4 z-40 max-w-xs sm:max-w-sm w-[calc(100vw-2rem)] animate-in fade-in slide-in-from-bottom-4 duration-300">
      <div className="rounded-2xl bg-white/95 backdrop-blur-md border border-[var(--royal-border,#E6E1D6)] shadow-xl p-3.5 space-y-2.5">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[var(--royal-gold-light,#FBF6E8)] border border-[var(--royal-border,#E6E1D6)] flex items-center justify-center text-[var(--royal-primary,#C59B27)] shrink-0">
              <ShoppingBag className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-extrabold text-[var(--royal-ink,#1D232E)] flex items-center gap-1">
                <span className="truncate">
                  {locale === 'ar' ? 'سلتك في انتظارك!' : 'Votre panier vous attend !'}
                </span>
                <Sparkles className="w-3 h-3 text-[var(--royal-primary,#C59B27)] shrink-0" />
              </div>
              <div className="text-[11px] text-slate-500">
                {itemCount} {locale === 'ar' ? 'منتج' : `article${itemCount > 1 ? 's' : ''}`} •{' '}
                <span className="font-mono font-bold text-[var(--royal-ink,#1D232E)]">
                  {total.toFixed(3)} DT
                </span>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              sessionStorage.setItem('royal_cart_banner_dismissed', '1');
              setVisible(false);
            }}
            aria-label="Fermer"
            className="w-6 h-6 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-700 flex items-center justify-center transition cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/checkout"
            className="flex-1 inline-flex items-center justify-center px-3 py-2 rounded-xl bg-[var(--royal-primary,#C59B27)] hover:bg-[var(--royal-primary-hover,#A67C1E)] text-white text-xs font-bold transition shadow-xs"
          >
            {locale === 'ar' ? 'إتمام الطلب' : 'Finaliser la commande'}
          </Link>
          <a
            href={`https://wa.me/${waPhone}?text=${waText}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-bold transition shrink-0"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            <span>WhatsApp</span>
          </a>
        </div>
      </div>
    </div>
  );
}
