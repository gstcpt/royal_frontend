'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Banknote,
  ChevronDown,
  Lock,
  LogOut,
  PauseCircle,
  PlayCircle,
  Receipt,
  RefreshCw,
  ShieldCheck,
  Store,
  Unlock,
  UserCog,
} from 'lucide-react';
import { usePosUiStore } from '@/stores/pos-ui.store';
import { formatTndCurrency } from '@/lib/utils';

export function TopNavbarPosMenu({ isHighRanked }: { isHighRanked: boolean }) {
  const pos = usePosUiStore();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  if (!pos.mounted) return null;

  const currentShowroom =
    pos.showrooms.find((s) => s.id === pos.selectedPosId) || pos.showrooms[0] || null;
  const currentRegisters = currentShowroom?.cashRegisters || [];
  const activeSession = pos.activeSession;
  const liveBalance = Number(
    activeSession?.currentExpectedCash ?? activeSession?.openingBalance ?? 0,
  );
  const shiftCount = (activeSession?.shiftOrders || []).length;

  return (
    <div className="flex items-center gap-1.5 shrink-0">
      {pos.showrooms.length > 1 && (
        <select
          value={pos.selectedPosId}
          onChange={(e) => pos.onSelectPos?.(e.target.value)}
          aria-label="Showroom"
          className="hidden md:block h-8 px-2.5 rounded-full border border-[#E6E1D6] bg-[#FBF9F4] text-[11px] font-bold text-[#1D232E] max-w-[140px] truncate cursor-pointer"
        >
          {pos.showrooms.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      )}

      {currentRegisters.length > 1 && (
        <select
          value={pos.selectedRegisterId}
          onChange={(e) => pos.onSelectRegister?.(e.target.value)}
          aria-label="Caisse"
          className="hidden md:block h-8 px-2.5 rounded-full border border-[#E6E1D6] bg-[#FBF9F4] text-[11px] font-bold text-[#1D232E] max-w-[130px] truncate cursor-pointer"
        >
          {currentRegisters.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </select>
      )}

      <div
        ref={wrapRef}
        className="relative"
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
      >
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-[11px] font-bold transition cursor-pointer ${
            activeSession
              ? activeSession.isPaused
                ? 'bg-amber-50 border-amber-300 text-amber-800'
                : 'bg-[#FBF6E8] border-[#E6D6A6] text-[#1D232E]'
              : 'bg-slate-50 border-slate-200 text-slate-700'
          }`}
        >
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${
              activeSession
                ? activeSession.isPaused
                  ? 'bg-amber-500'
                  : 'bg-emerald-500 animate-pulse'
                : 'bg-slate-400'
            }`}
          />
          <span className="font-mono font-black">
            {activeSession ? formatTndCurrency(liveBalance) : 'Caisse Fermée'}
          </span>
          <ChevronDown className="w-3.5 h-3.5 opacity-70" />
        </button>

        {open && (
          <div className="absolute right-0 top-full pt-1.5 w-72 z-50">
            <div className="rounded-2xl bg-white border border-[#E6E1D6] shadow-xl p-2 space-y-1 text-xs">
              <div className="px-3 py-2 rounded-xl bg-[#FBF9F4] border border-[#E6E1D6] space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-extrabold text-[#1D232E] truncate">
                    {currentShowroom?.name || 'Showroom'}
                  </span>
                  <span className="text-[10px] font-bold uppercase text-[#9A7414]">
                    {activeSession
                      ? activeSession.isPaused
                        ? 'En Pause'
                        : 'Ouverte'
                      : 'Fermée'}
                  </span>
                </div>
                {pos.showrooms.length > 1 && (
                  <select
                    value={pos.selectedPosId}
                    onChange={(e) => pos.onSelectPos?.(e.target.value)}
                    className="md:hidden w-full mt-1 px-2 py-1 rounded-lg border border-[#E6E1D6] bg-white text-[11px] font-semibold"
                  >
                    {pos.showrooms.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                )}
                {currentRegisters.length > 1 && (
                  <select
                    value={pos.selectedRegisterId}
                    onChange={(e) => pos.onSelectRegister?.(e.target.value)}
                    className="md:hidden w-full mt-1 px-2 py-1 rounded-lg border border-[#E6E1D6] bg-white text-[11px] font-semibold"
                  >
                    {currentRegisters.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {!activeSession ? (
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    pos.onOpenSession?.();
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2 rounded-xl bg-[var(--royal-primary,#C59B27)] text-white font-bold hover:bg-[var(--royal-primary-hover,#A67C1E)] transition cursor-pointer"
                >
                  <Unlock className="w-3.5 h-3.5" />
                  <span>Ouvrir la Caisse</span>
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      pos.onOpenShiftOrders?.();
                    }}
                    className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl hover:bg-[#FBF6E8] text-[#1D232E] font-bold transition cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <Banknote className="w-3.5 h-3.5 text-[#C59B27]" />
                      <span>Ventes de ma session</span>
                    </span>
                    <span className="font-mono text-[11px] text-[#9A7414]">
                      {shiftCount} cmd
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={pos.pausingSession}
                    onClick={() => {
                      setOpen(false);
                      pos.onPauseResume?.();
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-amber-50 text-amber-800 font-bold transition cursor-pointer"
                  >
                    {activeSession.isPaused ? (
                      <>
                        <PlayCircle className="w-3.5 h-3.5" />
                        <span>Reprendre la session</span>
                      </>
                    ) : (
                      <>
                        <PauseCircle className="w-3.5 h-3.5" />
                        <span>Mettre en Pause</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      pos.onCloseSession?.();
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-rose-50 text-rose-700 font-bold transition cursor-pointer"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>Fermer Caisse &amp; Stock</span>
                  </button>
                </>
              )}

              {isHighRanked && (
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    pos.onOpenPosSales?.();
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-slate-50 text-[#1D232E] font-semibold border-t border-slate-100 mt-1 pt-2 transition cursor-pointer"
                >
                  <Receipt className="w-3.5 h-3.5 text-[#C59B27]" />
                  <span>Ventes POS (Historique Global)</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  pos.onRefresh?.();
                }}
                className="w-full flex items-center gap-2 px-3 py-1.5 rounded-xl hover:bg-slate-50 text-slate-600 font-medium transition cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${pos.loading ? 'animate-spin' : ''}`} />
                <span>Actualiser stock &amp; caisse</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

interface TopNavbarUserMenuProps {
  user: any;
  primaryRole: string;
  roleBadgeClass: string;
  publicShopLabel: string;
  encryptedLabel: string;
  logoutLabel: string;
  onLogout: () => void;
}

export function TopNavbarUserMenu({
  user,
  primaryRole,
  roleBadgeClass,
  publicShopLabel,
  encryptedLabel,
  logoutLabel,
  onLogout,
}: TopNavbarUserMenuProps) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const initials = `${(user?.firstName || user?.email || 'R')[0] || 'R'}${(user?.lastName || '')[0] || ''}`.toUpperCase();

  return (
    <div
      ref={wrapRef}
      className="relative"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="inline-flex items-center gap-2 px-2 py-1 rounded-full border border-[#E6E1D6] bg-white hover:bg-[#FBF9F4] text-[#1D232E] transition cursor-pointer"
      >
        <span className="w-7 h-7 rounded-full bg-[var(--royal-primary,#C59B27)] text-white text-[11px] font-black flex items-center justify-center shrink-0">
          {initials}
        </span>
        <span className="hidden xl:inline text-xs font-bold max-w-[140px] truncate">
          {user?.firstName ? `${user.firstName} ${user.lastName || ''}`.trim() : user?.email}
        </span>
        <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
      </button>

      {open && (
        <div className="absolute right-0 top-full pt-1.5 w-64 z-50">
          <div className="rounded-2xl bg-white border border-[#E6E1D6] shadow-xl p-2 space-y-1 text-xs">
            <div className="px-3 py-2.5 rounded-xl bg-[#FBF9F4] border border-[#E6E1D6] space-y-1.5">
              <div className="font-bold text-[#1D232E] truncate">{user?.email}</div>
              <div className="flex items-center justify-between gap-2">
                <span className={`px-2 py-0.5 text-[10px] font-bold rounded-full border ${roleBadgeClass}`}>
                  {primaryRole}
                </span>
                <span className="inline-flex items-center gap-1 text-[10px] text-emerald-700 font-semibold">
                  <ShieldCheck className="w-3 h-3" />
                  <span>{encryptedLabel}</span>
                </span>
              </div>
            </div>

            <Link
              href="/account/profile"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-[#FBF6E8] text-[#1D232E] font-semibold transition"
            >
              <UserCog className="w-3.5 h-3.5 text-[#C59B27]" />
              <span>Modifier mon profil</span>
            </Link>

            <Link
              href="/"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-[#FBF6E8] text-[#1D232E] font-semibold transition"
            >
              <Store className="w-3.5 h-3.5 text-[#C59B27]" />
              <span>{publicShopLabel}</span>
            </Link>

            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onLogout();
              }}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-rose-50 text-rose-700 font-bold border-t border-slate-100 mt-1 pt-2 transition cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>{logoutLabel}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
