'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import {
  CheckCircle2,
  Gift,
  MapPin,
  Printer,
  Receipt,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Store,
} from 'lucide-react';
import { Button } from '@/components/ui';
import { RealQrCode } from '@/components/common/RealQrCode';
import { useCmsConfig } from '@/providers/CmsConfigProvider';
import { getSafeImageUrl } from '@/lib/cart-session';

export default function PublicTicketPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const { config } = useCmsConfig();

  const reference = decodeURIComponent(String(params?.reference || '')).trim();
  const tokenParam = String(searchParams?.get('token') || '').trim();

  const [ticket, setTicket] = useState<any>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string>('');
  const [contactInput, setContactInput] = useState<string>('');
  const [verifying, setVerifying] = useState<boolean>(false);

  useEffect(() => {
    let active = true;
    async function load() {
      if (!reference) {
        setLoading(false);
        return;
      }
      if (!tokenParam) {
        setLoading(false);
        return;
      }
      setLoading(true);
      setError('');
      try {
        const res = await fetch(
          `/api/v1/orders/${encodeURIComponent(reference)}?token=${encodeURIComponent(tokenParam)}`,
        );
        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(json?.message || 'Ticket introuvable ou lien expiré.');
        }
        if (active) setTicket(json?.data || json);
      } catch (e: any) {
        if (active) setError(e?.message || 'Impossible de charger le ticket.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [reference, tokenParam]);

  const handleVerifyContact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactInput.trim()) return;
    setVerifying(true);
    setError('');
    try {
      const res = await fetch(
        `/api/v1/orders/track?reference=${encodeURIComponent(reference)}&contact=${encodeURIComponent(
          contactInput.trim(),
        )}`,
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json?.message || 'Vérification impossible pour ce ticket.');
      }
      setTicket(json?.data || json);
    } catch (e: any) {
      setError(e?.message || 'Contact non reconnu.');
    } finally {
      setVerifying(false);
    }
  };

  const ticketUrl =
    typeof window !== 'undefined'
      ? window.location.href
      : `https://royalelectro.tn/ticket/${encodeURIComponent(reference)}${tokenParam ? `?token=${encodeURIComponent(tokenParam)}` : ''}`;

  const guestData = (ticket?.guestData || {}) as Record<string, any>;
  const ticketCfg = (config.views as any)?.ticket || {};
  const companyLabel = (config.identity as any)?.companyName || config.identity.appName || 'ROYAL LUXURY LIVING SARL';
  const showroomName = guestData.showroomName || ticket?.pickupShowroom?.name || companyLabel;
  const items: any[] = Array.isArray(ticket?.items) ? ticket.items : [];
  const totalTtc = Number(ticket?.totalAmount || 0);
  const discount = Number(ticket?.discountAmount || 0);
  const loyaltyPointsEst = Math.max(5, Math.floor(totalTtc / 10));

  return (
    <div className="min-h-screen bg-[var(--royal-bg,#FDFCF9)] py-6 px-3 sm:px-6">
      <div className="max-w-lg mx-auto space-y-4">
        {/* Top Action Bar (Hidden on Print) */}
        <div className="no-print flex items-center justify-between gap-2">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-xs font-bold text-[var(--royal-ink,#1D232E)] hover:text-[var(--royal-primary,#C59B27)] transition"
          >
            <img
              src={getSafeImageUrl(config.identity.logoUrl) || '/images/royal-logo.jpg'}
              alt={config.identity.appName}
              className="w-7 h-7 rounded-lg object-cover border border-[var(--royal-border,#E6E1D6)]"
            />
            <span>{config.identity.appName || 'Royal'}</span>
          </Link>
          {ticket && (
            <Button variant="outline" size="sm" onClick={() => window.print()}>
              <Printer className="w-3.5 h-3.5" />
              <span>Imprimer / PDF</span>
            </Button>
          )}
        </div>

        {loading && (
          <div className="p-8 rounded-3xl bg-[var(--royal-card,#FFFFFF)] border border-[var(--royal-border,#E6E1D6)] text-center space-y-3 shadow-sm">
            <div className="w-10 h-10 rounded-full border-2 border-[var(--royal-primary,#C59B27)] border-t-transparent animate-spin mx-auto" />
            <p className="text-xs font-semibold text-slate-500">Chargement de votre ticket certifié...</p>
          </div>
        )}

        {!loading && !ticket && (
          <div className="p-6 rounded-3xl bg-[var(--royal-card,#FFFFFF)] border border-[var(--royal-border,#E6E1D6)] space-y-4 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-[var(--royal-gold-light,#FBF6E8)] border border-[var(--royal-border,#E6E1D6)] flex items-center justify-center text-[var(--royal-primary,#C59B27)]">
                <Receipt className="w-5 h-5" />
              </div>
              <div>
                <h1 className="font-heading font-extrabold text-base text-[var(--royal-ink,#1D232E)]">
                  Ticket Digital #{reference || '—'}
                </h1>
                <p className="text-xs text-slate-500">
                  {error || 'Confirmez votre téléphone ou e-mail pour afficher le ticket.'}
                </p>
              </div>
            </div>

            <form onSubmit={handleVerifyContact} className="space-y-3">
              <input
                type="text"
                value={contactInput}
                onChange={(e) => setContactInput(e.target.value)}
                placeholder="Téléphone ou e-mail utilisé en showroom"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--royal-border,#E6E1D6)] bg-white text-sm text-[var(--royal-ink,#1D232E)] focus:outline-none focus:border-[var(--royal-primary,#C59B27)]"
              />
              <Button variant="gold" size="sm" type="submit" className="w-full" disabled={verifying}>
                <Search className="w-3.5 h-3.5" />
                <span>{verifying ? 'Vérification...' : 'Afficher mon ticket'}</span>
              </Button>
            </form>
          </div>
        )}

        {!loading && ticket && (
          <div
            id="royal-print-bon"
            className="rounded-3xl bg-[var(--royal-card,#FFFFFF)] border border-[var(--royal-border,#E6E1D6)] shadow-sm overflow-hidden"
            style={{ borderTop: '4px solid var(--royal-primary, #C59B27)' }}
          >
            {/* Header */}
            <div className="p-5 bg-[#FBF9F4] border-b border-[var(--royal-border,#E6E1D6)] flex items-start justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <img
                  src={getSafeImageUrl(config.identity.logoUrl) || '/images/royal-logo.jpg'}
                  alt={companyLabel}
                  className="w-11 h-11 rounded-xl object-cover border border-[var(--royal-border,#E6E1D6)] bg-white shrink-0"
                />
                <div className="min-w-0">
                  <div className="font-heading font-black text-sm text-[var(--royal-ink,#1D232E)] truncate">
                    {companyLabel}
                  </div>
                  <div className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                    <Store className="w-3 h-3 text-[var(--royal-primary,#C59B27)] shrink-0" />
                    <span className="truncate">{showroomName}</span>
                  </div>
                  <div className="text-[11px] text-slate-500 flex items-center gap-1">
                    <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                    <span className="truncate">{config.identity.address}</span>
                  </div>
                </div>
              </div>

              <div className="text-right shrink-0">
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-emerald-50 text-emerald-700 border border-emerald-200">
                  <CheckCircle2 className="w-3 h-3" />
                  <span>{ticket.status || 'PAYÉ'}</span>
                </span>
                <div className="font-mono font-black text-xs text-[var(--royal-ink,#1D232E)] mt-1">
                  {ticket.reference}
                </div>
                <div className="text-[10px] text-slate-500">
                  {ticket.createdAt ? new Date(ticket.createdAt).toLocaleString('fr-FR') : ''}
                </div>
              </div>
            </div>

            {/* Customer & Cashier */}
            <div className="px-5 py-3 border-b border-slate-100 text-xs flex flex-wrap justify-between gap-2 bg-white">
              <div>
                <span className="text-slate-400">Client : </span>
                <span className="font-bold text-[var(--royal-ink,#1D232E)]">
                  {ticket.guestName || 'Client Showroom'}
                </span>
              </div>
              {guestData.cashierName && (
                <div>
                  <span className="text-slate-400">Caissier : </span>
                  <span className="font-semibold text-slate-700">{guestData.cashierName}</span>
                </div>
              )}
            </div>

            {/* Items */}
            <div className="p-5 divide-y divide-slate-100">
              {items.map((it: any, idx: number) => (
                <div key={it.id || idx} className="py-2.5 first:pt-0 last:pb-0 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[var(--royal-ink,#1D232E)]">
                      {it.quantity} × {it.productName}
                    </div>
                    {(it.variantName || it.sku) && (
                      <div className="text-[10px] text-slate-500 font-mono">
                        {[it.variantName, it.sku].filter(Boolean).join(' • ')}
                      </div>
                    )}
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs font-mono font-bold text-[var(--royal-ink,#1D232E)]">
                      {Number(it.totalPrice || 0).toFixed(3)} DT
                    </div>
                    <div className="text-[10px] text-slate-400 font-mono">
                      {Number(it.unitPrice || 0).toFixed(3)} / u
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Totals */}
            <div className="px-5 py-4 bg-[#FBF9F4] border-t border-[var(--royal-border,#E6E1D6)] space-y-1.5 text-xs">
              {discount > 0 && (
                <div className="flex justify-between text-emerald-700 font-bold">
                  <span>Remise appliquée</span>
                  <span className="font-mono">-{discount.toFixed(3)} DT</span>
                </div>
              )}
              <div className="flex justify-between text-slate-500">
                <span>TVA incluse</span>
                <span className="font-mono">{Number(ticket.taxAmount || 0).toFixed(3)} DT</span>
              </div>
              <div className="flex justify-between text-base font-black text-[var(--royal-primary,#C59B27)] pt-1.5 border-t border-[var(--royal-border,#E6E1D6)]">
                <span className="text-[var(--royal-ink,#1D232E)]">TOTAL TTC</span>
                <span className="font-mono">{totalTtc.toFixed(3)} DT</span>
              </div>
            </div>

            {/* Verified QR Footer */}
            <div className="px-5 py-4 border-t border-[var(--royal-border,#E6E1D6)] flex items-center justify-between gap-3 bg-white">
              <div className="space-y-1 text-[11px] text-slate-600">
                <div className="font-bold text-[var(--royal-ink,#1D232E)] flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-[var(--royal-primary,#C59B27)]" />
                  <span>{ticketCfg.badgeText || 'Ticket Certifié & Garantie Officielle'}</span>
                </div>
                <div className="text-[10px] text-slate-500">
                  SAV & Assistance : {config.identity.phone}
                </div>
              </div>
              <RealQrCode value={ticketUrl} size={64} />
            </div>

            {/* QR Ticket Loyalty & Review CTA (No Print) */}
            {ticketCfg.showLoyaltyCta !== false && (
            <div className="no-print p-5 bg-gradient-to-br from-[#FBF6E8] to-white border-t border-[var(--royal-border,#E6E1D6)] space-y-3">
              <div className="flex items-start gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[var(--royal-primary,#C59B27)] text-white flex items-center justify-center shrink-0 shadow-xs">
                  <Gift className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-extrabold text-[var(--royal-ink,#1D232E)] flex items-center gap-1">
                    <span>Gagnez +{loyaltyPointsEst} pts fidélité avec cet achat !</span>
                    <Sparkles className="w-3.5 h-3.5 text-[var(--royal-primary,#C59B27)]" />
                  </div>
                  <p className="text-[11px] text-slate-600 mt-0.5">
                    {ticketCfg.subtitle || 'Partagez votre avis sur vos articles et débloquez vos privilèges en ligne.'}
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {ticketCfg.showReviewCta !== false && (
                <Link
                  href="/account/loyalty"
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[var(--royal-primary,#C59B27)] hover:bg-[var(--royal-primary-hover,#A67C1E)] text-white text-xs font-bold transition shadow-xs"
                >
                  <Star className="w-3.5 h-3.5" />
                  <span>Mes Points & Avis</span>
                </Link>
                )}
                <Link
                  href="/articles"
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white border border-[var(--royal-border,#E6E1D6)] hover:border-[var(--royal-primary,#C59B27)] text-[var(--royal-ink,#1D232E)] text-xs font-bold transition"
                >
                  <span>Découvrir nos promos</span>
                </Link>
              </div>
            </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
