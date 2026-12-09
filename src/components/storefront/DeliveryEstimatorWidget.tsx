'use client';

import React, { useState } from 'react';
import { Truck } from 'lucide-react';
import { useUxConfig } from '@/lib/ux-config';

const TUNISIA_GOVERNORATES = [
  'Tunis', 'Ariana', 'Ben Arous', 'Manouba', 'Nabeul', 'Zaghouan', 'Bizerte',
  'Béja', 'Jendouba', 'Kef', 'Siliana', 'Sousse', 'Monastir', 'Mahdia',
  'Sfax', 'Kairouan', 'Kasserine', 'Sidi Bouzid', 'Gabès', 'Médenine',
  'Tataouine', 'Gafsa', 'Tozeur', 'Kébili',
];

export function DeliveryEstimatorWidget({ orderAmountTnd }: { orderAmountTnd: number }) {
  const ux = useUxConfig();
  const [governorate, setGovernorate] = useState('Tunis');

  if (!ux.deliveryFeeEstimator?.enabled) return null;

  const threshold = Number(ux.deliveryFeeEstimator.freeThresholdTnd ?? 499);
  const baseFee = Number(ux.deliveryFeeEstimator.defaultFeeTnd ?? 8);
  const isFree = threshold > 0 && orderAmountTnd >= threshold;
  const remaining = Math.max(0, threshold - orderAmountTnd);

  return (
    <div className="rounded-xl border border-[#ECE8E0] bg-[#FAF8F4]/70 px-3.5 py-2.5 text-xs space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-semibold text-slate-800">
          <Truck className="w-3.5 h-3.5 text-[#C59B27] shrink-0" />
          <span>Livraison vers</span>
          <select
            value={governorate}
            onChange={(e) => setGovernorate(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-bold text-slate-900 focus:outline-none focus:border-[#C59B27]"
          >
            {TUNISIA_GOVERNORATES.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
        </div>
        <div className="font-bold">
          {isFree ? (
            <span className="text-emerald-700">Gratuite · {ux.deliveryFeeEstimator.etaLabel}</span>
          ) : (
            <span className="text-slate-900">
              {baseFee.toFixed(3)} TND · {ux.deliveryFeeEstimator.etaLabel}
            </span>
          )}
        </div>
      </div>
      {!isFree && threshold > 0 && (
        <p className="text-[11px] text-slate-500">
          Livraison offerte dès {threshold.toFixed(0)} TND (il manque {remaining.toFixed(3)} TND).
        </p>
      )}
    </div>
  );
}
