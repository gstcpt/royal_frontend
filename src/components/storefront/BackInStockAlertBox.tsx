'use client';

import React, { useState } from 'react';
import { BellRing, CheckCircle2 } from 'lucide-react';
import { fetchApi } from '@/lib/api';
import { useUxConfig } from '@/lib/ux-config';

export function BackInStockAlertBox({
  productId,
  productName,
  sku,
  variantName,
}: {
  productId: string;
  productName: string;
  sku: string;
  variantName?: string;
}) {
  const ux = useUxConfig();
  const [contact, setContact] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [errMsg, setErrMsg] = useState('');

  if (!ux.backInStockAlert?.enabled) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contact.trim()) {
      setErrMsg('Entrez votre numéro WhatsApp ou e-mail.');
      return;
    }
    setSubmitting(true);
    setErrMsg('');
    try {
      await fetchApi('/storefront-cms/public-stock-alert', {
        method: 'POST',
        body: JSON.stringify({
          contact: contact.trim(),
          productId,
          productName,
          sku,
          variantName: variantName || '',
        }),
      });
      setDone(true);
    } catch {
      setErrMsg('Impossible d’enregistrer votre alerte.');
    } finally {
      setSubmitting(false);
    }
  };

  if (done) {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-800">
        <CheckCircle2 className="w-4 h-4 shrink-0" />
        <span>Vous serez prévenu dès que {sku} sera de nouveau en stock !</span>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 space-y-2"
    >
      <div className="flex items-center gap-2 text-xs font-bold text-amber-900">
        <BellRing className="w-4 h-4 text-[#C59B27] shrink-0" />
        <span>{ux.backInStockAlert.buttonLabel || 'Me prévenir dès le retour en stock'}</span>
      </div>
      <div className="flex gap-2">
        <input
          type="text"
          value={contact}
          onChange={(e) => setContact(e.target.value)}
          placeholder="WhatsApp (+216...) ou Email"
          className="flex-1 h-9 rounded-lg border border-amber-200 bg-white px-3 text-xs text-slate-900 focus:outline-none focus:border-[#C59B27]"
        />
        <button
          type="submit"
          disabled={submitting}
          className="h-9 px-3.5 rounded-lg bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 disabled:opacity-50"
        >
          {submitting ? '...' : 'M’alerter'}
        </button>
      </div>
      {errMsg && <p className="text-[11px] text-rose-600">{errMsg}</p>}
    </form>
  );
}
