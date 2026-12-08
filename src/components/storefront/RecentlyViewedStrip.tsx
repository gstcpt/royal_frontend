'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Clock } from 'lucide-react';
import { getSafeImageUrl } from '@/lib/cart-session';
import { formatCurrency } from '@/lib/utils';
import { getRecentlyViewed, RecentlyViewedItem, useUxConfig } from '@/lib/ux-config';

export function RecentlyViewedStrip({ excludeId }: { excludeId?: string }) {
  const ux = useUxConfig();
  const [items, setItems] = useState<RecentlyViewedItem[]>([]);

  useEffect(() => {
    const raw = getRecentlyViewed(ux.recentlyViewedStrip.maxItems || 4);
    setItems(excludeId ? raw.filter((x) => x.id !== excludeId) : raw);
  }, [ux.recentlyViewedStrip.maxItems, excludeId]);

  if (!ux.recentlyViewedStrip.enabled || items.length === 0) return null;

  return (
    <section className="mt-10 rounded-2xl border border-[#ECE8E0] bg-[#FCFBF8] p-4 sm:p-5 space-y-3">
      <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#1D232E]">
        <Clock className="w-4 h-4 text-[var(--royal-primary)]" />
        <span>{ux.recentlyViewedStrip.title || 'Récemment consultés'}</span>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {items.map((item) => (
          <Link
            key={item.id}
            href={`/articles/${item.slug}`}
            className="rounded-xl bg-white border border-[#ECE8E0] p-2.5 hover:border-[var(--royal-primary)] transition flex items-center gap-2.5"
          >
            <img
              src={getSafeImageUrl(item.image)}
              alt={item.name}
              className="w-12 h-12 rounded-lg object-contain bg-[#F8F9FA] p-0.5 shrink-0"
            />
            <div className="min-w-0">
              <div className="text-[11px] font-bold text-[#1D232E] line-clamp-1">{item.name}</div>
              <div className="text-[11px] font-mono font-black text-[var(--royal-primary)] mt-0.5">
                {formatCurrency(item.price, 'TND')}
              </div>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
