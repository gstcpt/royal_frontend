'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Bell, AlertTriangle, ShoppingBag } from 'lucide-react';
import { fetchApi } from '@/lib/api';
import { useUxConfig } from '@/lib/ux-config';

export function DashboardTopbarAlerts() {
  const ux = useUxConfig();
  const [open, setOpen] = useState(false);
  const [pendingOrders, setPendingOrders] = useState(0);
  const [lowStockCount, setLowStockCount] = useState(0);

  const threshold = Number(ux.topbarAlertBadge?.lowStockThreshold ?? 10);

  useEffect(() => {
    if (!ux.topbarAlertBadge?.enabled) return;
    let active = true;
    Promise.allSettled([
      fetchApi('/orders?status=PENDING&limit=50'),
      fetchApi('/products?limit=150'),
    ]).then(([ordRes, prodRes]) => {
      if (!active) return;
      if (ordRes.status === 'fulfilled') {
        const list = ordRes.value?.data?.items || ordRes.value?.data || [];
        const total = ordRes.value?.data?.meta?.total ?? (Array.isArray(list) ? list.length : 0);
        setPendingOrders(Number(total || 0));
      }
      if (prodRes.status === 'fulfilled') {
        const prods = prodRes.value?.data?.items || prodRes.value?.data || [];
        if (Array.isArray(prods)) {
          let low = 0;
          for (const p of prods) {
            const stock = Array.isArray(p.variants) && p.variants.length > 0
              ? p.variants.reduce((s: number, v: any) => s + Number(v.stockQuantity ?? 0), 0)
              : Number(p.stockQuantity ?? 0);
            if (stock < threshold) low++;
          }
          setLowStockCount(low);
        }
      }
    });
    return () => {
      active = false;
    };
  }, [ux.topbarAlertBadge?.enabled, threshold]);

  if (!ux.topbarAlertBadge?.enabled) return null;

  const totalAlerts = pendingOrders + lowStockCount;

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Alertes commandes et stock"
        className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:border-[#C59B27] hover:text-slate-900 transition-colors cursor-pointer"
      >
        <Bell className="w-4 h-4" />
        {totalAlerts > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-extrabold flex items-center justify-center">
            {totalAlerts > 99 ? '99+' : totalAlerts}
          </span>
        )}
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute right-0 mt-2 w-72 rounded-2xl border border-[#ECE8E0] bg-white shadow-xl z-50 p-3 space-y-2">
            <div className="px-2 py-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Alertes Opérationnelles
            </div>
            <Link
              href="/dashboard/orders"
              onClick={() => setOpen(false)}
              className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2.5 hover:border-[#C59B27] transition-colors"
            >
              <div className="flex items-center gap-2.5 text-xs font-semibold text-slate-800">
                <ShoppingBag className="w-4 h-4 text-amber-600 shrink-0" />
                <span>Commandes en attente</span>
              </div>
              <span className="rounded-full bg-amber-100 text-amber-800 px-2 py-0.5 text-[11px] font-extrabold">
                {pendingOrders}
              </span>
            </Link>
            <Link
              href="/dashboard/inventory"
              onClick={() => setOpen(false)}
              className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2.5 hover:border-[#C59B27] transition-colors"
            >
              <div className="flex items-center gap-2.5 text-xs font-semibold text-slate-800">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>Stock bas (&lt; {threshold} pcs)</span>
              </div>
              <span className="rounded-full bg-rose-100 text-rose-800 px-2 py-0.5 text-[11px] font-extrabold">
                {lowStockCount}
              </span>
            </Link>
          </div>
        </>
      )}
    </div>
  );
}
