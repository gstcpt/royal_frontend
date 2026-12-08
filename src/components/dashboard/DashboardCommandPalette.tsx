'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, Compass, Package, Search, ShoppingCart, User, X } from 'lucide-react';
import { fetchApi } from '@/lib/api';
import { DASHBOARD_VIEW_SECTIONS } from '@/lib/rbac-catalog';
import { useUxConfig } from '@/lib/ux-config';

export function DashboardCommandPalette() {
  const router = useRouter();
  const ux = useUxConfig();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [orders, setOrders] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!ux.dashboardCommandPalette.enabled) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [ux.dashboardCommandPalette.enabled]);

  useEffect(() => {
    if (!open) return;
    const q = query.trim();
    if (q.length < 2) {
      setOrders([]);
      setCustomers([]);
      setProducts([]);
      return;
    }
    let active = true;
    setLoading(true);
    const timer = setTimeout(() => {
      Promise.all([
        fetchApi(`/orders?search=${encodeURIComponent(q)}&limit=4`).catch(() => null),
        fetchApi(`/customers?search=${encodeURIComponent(q)}&limit=4`).catch(() => null),
        fetchApi(`/products?search=${encodeURIComponent(q)}&limit=4`).catch(() => null),
      ])
        .then(([ordRes, custRes, prodRes]) => {
          if (!active) return;
          setOrders(Array.isArray(ordRes?.data) ? ordRes.data : Array.isArray(ordRes?.data?.data) ? ordRes.data.data : []);
          setCustomers(Array.isArray(custRes?.data) ? custRes.data : Array.isArray(custRes?.data?.data) ? custRes.data.data : []);
          setProducts(Array.isArray(prodRes?.data) ? prodRes.data : Array.isArray(prodRes?.data?.data) ? prodRes.data.data : []);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 220);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [open, query]);

  const allViews = useMemo(() => {
    const out: Array<{ path: string; label: string; section: string }> = [];
    for (const sec of DASHBOARD_VIEW_SECTIONS) {
      for (const r of sec.routes || []) {
        out.push({ path: r.path, label: r.label, section: sec.label });
      }
    }
    return out;
  }, []);

  const matchedViews = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allViews.slice(0, 6);
    return allViews
      .filter((v) => `${v.label} ${v.path} ${v.section}`.toLowerCase().includes(q))
      .slice(0, 6);
  }, [allViews, query]);

  if (!ux.dashboardCommandPalette.enabled) return null;

  const go = (href: string) => {
    setOpen(false);
    setQuery('');
    router.push(href);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-xl border border-[#E6E1D6] bg-[#FBF9F4] hover:border-[var(--royal-primary)] text-xs text-slate-500 transition cursor-pointer"
      >
        <Search className="w-3.5 h-3.5 text-[var(--royal-primary)]" />
        <span>Recherche rapide...</span>
        <kbd className="px-1.5 py-0.5 rounded bg-white border border-[#E6E1D6] text-[10px] font-mono font-bold text-slate-600">
          Ctrl+K
        </kbd>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-[99999] bg-black/40 backdrop-blur-[2px] flex items-start justify-center pt-16 px-4"
          onClick={() => setOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Palette de commandes"
        >
          <div
            className="w-full max-w-2xl rounded-2xl bg-white border border-[#E6E1D6] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 px-4 py-3 border-b border-[#ECE8E0]">
              <Search className="w-4 h-4 text-[var(--royal-primary)] shrink-0" />
              <input
                type="text"
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Taper une vue, n° commande (CMD-...), téléphone client ou SKU..."
                className="flex-1 text-sm text-[#1D232E] outline-none placeholder-slate-400"
              />
              {loading && <span className="text-[11px] text-[var(--royal-primary)] font-semibold">Recherche...</span>}
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="w-7 h-7 rounded-lg border border-[#E6E1D6] flex items-center justify-center text-slate-500 hover:text-[#1D232E] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="max-h-[65vh] overflow-y-auto divide-y divide-[#F3F0EA] p-2 space-y-2 text-xs">
              {matchedViews.length > 0 && (
                <div className="p-2 space-y-1">
                  <div className="px-2 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                    Vues Dashboard
                  </div>
                  {matchedViews.map((v) => (
                    <button
                      key={v.path}
                      type="button"
                      onClick={() => go(v.path)}
                      className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-[#FBF9F4] text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Compass className="w-3.5 h-3.5 text-[var(--royal-primary)] shrink-0" />
                        <span className="font-bold text-[#1D232E] truncate">{v.label}</span>
                        <span className="text-[10px] text-slate-400 truncate">({v.section})</span>
                      </div>
                      <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    </button>
                  ))}
                </div>
              )}

              {orders.length > 0 && (
                <div className="p-2 space-y-1">
                  <div className="px-2 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                    Commandes
                  </div>
                  {orders.map((o: any) => (
                    <button
                      key={o.id}
                      type="button"
                      onClick={() => go(`/dashboard/orders/${o.id}`)}
                      className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-[#FBF9F4] text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <ShoppingCart className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        <span className="font-mono font-bold text-[#1D232E]">{o.reference}</span>
                        <span className="text-slate-500 truncate">{o.guestName || o.customer?.firstName || ''}</span>
                      </div>
                      <span className="font-mono font-bold text-[var(--royal-primary)]">{Number(o.totalAmount || 0).toFixed(3)} DT</span>
                    </button>
                  ))}
                </div>
              )}

              {customers.length > 0 && (
                <div className="p-2 space-y-1">
                  <div className="px-2 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                    Clients
                  </div>
                  {customers.map((c: any) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => go('/dashboard/customers')}
                      className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-[#FBF9F4] text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <User className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                        <span className="font-bold text-[#1D232E] truncate">{c.firstName} {c.lastName}</span>
                        <span className="font-mono text-slate-500">{c.phone}</span>
                      </div>
                      <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    </button>
                  ))}
                </div>
              )}

              {products.length > 0 && (
                <div className="p-2 space-y-1">
                  <div className="px-2 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                    Articles & SKU
                  </div>
                  {products.map((p: any) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => go('/dashboard/articles')}
                      className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-[#FBF9F4] text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Package className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                        <span className="font-mono font-bold text-slate-600">{p.sku}</span>
                        <span className="font-bold text-[#1D232E] truncate">{p.name}</span>
                      </div>
                      <span className="font-mono font-bold text-[var(--royal-primary)]">{Number(p.sellingPrice || 0).toFixed(3)} DT</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
