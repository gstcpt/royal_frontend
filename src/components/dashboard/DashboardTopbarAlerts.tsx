'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Bell, AlertTriangle, ShoppingBag } from 'lucide-react';
import { fetchApi } from '@/lib/api';
import { useUxConfig } from '@/lib/ux-config';

let cachedBadges: { threshold: number; pendingOrders: number; lowStockCount: number; ts: number } | null = null;
let inFlightBadges: Promise<{ pendingOrders: number; lowStockCount: number } | null> | null = null;

export function DashboardTopbarAlerts() {
  const ux = useUxConfig();
  const [open, setOpen] = useState(false);
  const [pendingOrders, setPendingOrders] = useState(cachedBadges?.pendingOrders ?? 0);
  const [lowStockCount, setLowStockCount] = useState(cachedBadges?.lowStockCount ?? 0);

  const threshold = Number(ux.topbarAlertBadge?.lowStockThreshold ?? 10);

  useEffect(() => {
    if (!ux.topbarAlertBadge?.enabled) return;
    let active = true;
    const now = Date.now();
    if (cachedBadges && cachedBadges.threshold === threshold && now - cachedBadges.ts < 30_000) {
      setPendingOrders(cachedBadges.pendingOrders);
      setLowStockCount(cachedBadges.lowStockCount);
      return;
    }
    if (!inFlightBadges) {
      inFlightBadges = fetchApi(`/storefront-cms/badge-counts?threshold=${encodeURIComponent(String(threshold))}`)
        .then((res: any) => {
          const data = res?.data ?? res;
          const next = {
            pendingOrders: Number(data?.pendingOrders ?? 0),
            lowStockCount: Number(data?.lowStockCount ?? 0),
          };
          cachedBadges = { ...next, threshold, ts: Date.now() };
          return next;
        })
        .catch(() => null)
        .finally(() => {
          inFlightBadges = null;
        });
    }
    inFlightBadges.then((next) => {
      if (!active || !next) return;
      setPendingOrders(next.pendingOrders);
      setLowStockCount(next.lowStockCount);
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
          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-semibold flex items-center justify-center tabular-nums">
            {totalAlerts > 99 ? '99+' : totalAlerts}
          </span>
        )}
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute right-0 mt-2 w-72 rounded-2xl border border-[#ECE8E0] bg-white shadow-xl z-50 p-3 space-y-2">
            <div className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Alertes Opérationnelles
            </div>
            <Link
              href="/dashboard/orders"
              onClick={() => setOpen(false)}
              className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2.5 hover:border-[#C59B27] transition-colors"
            >
              <div className="flex items-center gap-2.5 text-xs font-medium text-slate-800">
                <ShoppingBag className="w-4 h-4 text-amber-600 shrink-0" />
                <span>Commandes en attente</span>
              </div>
              <span className="rounded-full bg-amber-100 text-amber-800 px-2 py-0.5 text-[11px] font-semibold tabular-nums">
                {pendingOrders}
              </span>
            </Link>
            <Link
              href="/dashboard/inventory"
              onClick={() => setOpen(false)}
              className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2.5 hover:border-[#C59B27] transition-colors"
            >
              <div className="flex items-center gap-2.5 text-xs font-medium text-slate-800">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>Stock bas (&lt; {threshold} pcs)</span>
              </div>
              <span className="rounded-full bg-rose-100 text-rose-800 px-2 py-0.5 text-[11px] font-semibold tabular-nums">
                {lowStockCount}
              </span>
            </Link>
          </div>
        </>
      )}
    </div>
  );
}
