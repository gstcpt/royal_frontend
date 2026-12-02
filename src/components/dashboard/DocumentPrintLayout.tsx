'use client';

import React from 'react';
import { ShieldCheck } from 'lucide-react';
import { useSystemDocumentConfig } from '@/hooks/useSystemDocumentConfig';
import { getSafeImageUrl } from '@/lib/cart-session';
import { RealQrCode } from '@/components/common/RealQrCode';

interface DocumentPrintHeaderProps {
  docCode: string;
  docTitle: string;
  reference: string;
  date?: string;
  status?: string;
  paperFormatOverride?: string;
}

export function DocumentPrintHeader({
  docCode,
  docTitle,
  reference,
  date,
  status,
  paperFormatOverride,
}: DocumentPrintHeaderProps) {
  const sys = useSystemDocumentConfig();
  const tpl = sys.getTemplateForDoc(docCode);
  const showLogo = tpl ? tpl.showLogo !== false : true;
  const paperFormat = paperFormatOverride || tpl?.paperFormat || 'A4';
  const isThermal = paperFormat === '58mm' || paperFormat === '80mm';
  const companyName = sys.generalSettings.companyName || sys.identity.companyName || 'ROYAL LUXURY LIVING SARL';

  if (isThermal) {
    return (
      <div
        className="p-3 rounded-xl bg-[var(--royal-bg,#FBF9F4)] border border-[var(--royal-border,#E6E1D6)] text-center space-y-1.5"
        style={{ borderTop: '3px solid var(--royal-primary, #C59B27)' }}
        data-doc-code={docCode}
        data-paper-format={paperFormat}
      >
        {showLogo && (
          <img
            src={getSafeImageUrl(sys.identity.logoUrl) || '/images/royal-logo.jpg'}
            alt={companyName}
            className="w-10 h-10 rounded-lg object-cover border border-[var(--royal-border,#E6E1D6)] bg-white mx-auto"
          />
        )}
        <div className="text-xs font-heading font-black text-[var(--royal-ink,#1D232E)] leading-tight">
          {companyName}
        </div>
        <div className="text-[10px] text-slate-600 leading-tight">{sys.identity.address}</div>
        <div className="text-[10px] text-slate-500">
          Tél : {sys.identity.phone} • MF : {sys.generalSettings.taxId}
        </div>
        <div className="pt-1.5 border-t border-dashed border-[var(--royal-border,#E6E1D6)] space-y-0.5">
          <div className="text-[10px] font-black uppercase tracking-wider text-[var(--royal-primary,#C59B27)]">
            {docTitle} ({paperFormat})
          </div>
          <div className="text-xs font-mono font-black text-[var(--royal-ink,#1D232E)]">{reference}</div>
          {date && (
            <div className="text-[10px] text-slate-500">
              {new Date(date).toLocaleString('fr-FR')}
            </div>
          )}
          {status && (
            <div className="text-[9px] font-bold uppercase tracking-wider text-slate-700">
              Statut : {status}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      className="p-4 sm:p-5 rounded-2xl bg-[var(--royal-bg,#FBF9F4)] border border-[var(--royal-border,#E6E1D6)] flex flex-col sm:flex-row sm:items-start justify-between gap-4"
      style={{ borderTop: '4px solid var(--royal-primary, #C59B27)' }}
      data-doc-code={docCode}
      data-paper-format={paperFormat}
    >
      <div className="flex items-start gap-3.5 min-w-0">
        {showLogo && (
          <img
            src={getSafeImageUrl(sys.identity.logoUrl) || '/images/royal-logo.jpg'}
            alt={companyName}
            className="w-12 h-12 rounded-xl object-cover border border-[var(--royal-border,#E6E1D6)] bg-white shrink-0"
          />
        )}
        <div className="min-w-0 space-y-0.5">
          <div className="text-sm font-heading font-black text-[var(--royal-ink,#1D232E)] tracking-tight">
            {companyName}
          </div>
          <div className="text-[11px] text-slate-600">{sys.identity.address}</div>
          <div className="text-[11px] text-slate-500">
            Tél : {sys.identity.phone} • Email : {sys.identity.email}
          </div>
          <div className="text-[11px] font-mono font-bold text-[var(--royal-primary,#C59B27)] flex flex-wrap gap-3 pt-0.5">
            <span>MF : {sys.generalSettings.taxId}</span>
            <span>RC : {sys.generalSettings.rcNumber}</span>
          </div>
          {tpl?.headerText && (
            <div className="text-[10px] font-semibold text-slate-500 italic pt-0.5">
              {tpl.headerText}
            </div>
          )}
        </div>
      </div>

      <div className="sm:text-right shrink-0 space-y-1">
        <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-white border border-[var(--royal-border,#E6E1D6)] text-[var(--royal-primary,#C59B27)]">
          <span>{docTitle}</span>
          <span className="text-slate-400">•</span>
          <span>{paperFormat}</span>
        </div>
        <div className="text-base font-mono font-black text-[var(--royal-ink,#1D232E)]">{reference}</div>
        {date && (
          <div className="text-[11px] text-slate-500">
            Émis le {new Date(date).toLocaleDateString('fr-FR')}
          </div>
        )}
        {status && (
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-700">
            Statut : {status}
          </div>
        )}
      </div>
    </div>
  );
}

interface DocumentPrintFooterProps {
  docCode: string;
  reference: string;
  showTaxNotice?: boolean;
  paperFormatOverride?: string;
  ticketToken?: string;
  qrValue?: string;
  hideQr?: boolean;
}

export function DocumentPrintFooter({
  docCode,
  reference,
  showTaxNotice = true,
  paperFormatOverride,
  ticketToken,
  qrValue,
  hideQr = false,
}: DocumentPrintFooterProps) {
  const sys = useSystemDocumentConfig();
  const tpl = sys.getTemplateForDoc(docCode);
  const showQr = !hideQr && (tpl ? tpl.showQr !== false : true);
  const showTax = tpl ? tpl.showTaxBreakdown : showTaxNotice;
  const paperFormat = paperFormatOverride || tpl?.paperFormat || 'A4';
  const isThermal = paperFormat === '58mm' || paperFormat === '80mm';

  const origin =
    typeof window !== 'undefined' && window.location.origin.startsWith('http')
      ? window.location.origin
      : 'https://royalelectro.tn';

  const codeUpper = docCode.toUpperCase();
  const defaultQrUrl =
    codeUpper === 'TK' || codeUpper === 'CMD' || codeUpper === 'FAC' || codeUpper === 'BL'
      ? `${origin}/ticket/${encodeURIComponent(reference)}${ticketToken ? `?token=${encodeURIComponent(ticketToken)}` : ''}`
      : `${origin}/track-order?reference=${encodeURIComponent(reference)}`;

  const resolvedQrValue = qrValue || defaultQrUrl;

  if (isThermal) {
    return (
      <div
        className="p-3 rounded-xl bg-[var(--royal-bg,#FBF9F4)] border border-[var(--royal-border,#E6E1D6)] text-center space-y-2 text-[10px] text-slate-600"
        data-footer-code={docCode}
      >
        {showQr && (
          <div className="flex flex-col items-center gap-2 py-1">
            <div className="p-2.5 rounded-xl bg-white border border-slate-200 inline-flex items-center justify-center">
              <RealQrCode
                value={resolvedQrValue}
                size={paperFormat === '58mm' ? 124 : 144}
                alt={`QR ${reference}`}
              />
            </div>
            <div className="font-mono font-bold text-[var(--royal-ink,#1D232E)]">{reference}</div>
            <div className="text-[9px] text-slate-500 leading-tight">
              Scannez pour voir votre ticket &amp; gagner des points fidélité
            </div>
          </div>
        )}
        <div className="pt-1.5 border-t border-dashed border-[var(--royal-border,#E6E1D6)] font-semibold text-[var(--royal-ink,#1D232E)]">
          {tpl?.footerText || 'Merci pour votre confiance — Royal'}
        </div>
        {showTax && (
          <div className="font-mono text-[9px] text-slate-500">
            TVA {sys.defaultVatRate}% • Timbre {Number(sys.generalSettings.fiscalStamp ?? 1).toFixed(3)} DT
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      className="p-4 rounded-2xl bg-[var(--royal-bg,#FBF9F4)] border border-[var(--royal-border,#E6E1D6)] flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-[11px] text-slate-600"
      data-footer-code={docCode}
    >
      <div className="space-y-1">
        <div className="font-bold text-[var(--royal-ink,#1D232E)] flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-[var(--royal-primary,#C59B27)]" />
          <span>{tpl?.footerText || 'Document certifié conforme — Système Royal ERP'}</span>
        </div>
        {showTax && (
          <div className="font-mono text-[10px] text-slate-500">
            TVA Standard applicable : {sys.defaultVatRate}% • Droit de Timbre Fiscal :{' '}
            {Number(sys.generalSettings.fiscalStamp ?? 1).toFixed(3)} DT • Préfixe {codeUpper}
          </div>
        )}
      </div>

      {showQr && (
        <div className="flex items-center gap-3 p-2.5 rounded-xl bg-white border border-[var(--royal-border,#E6E1D6)] shrink-0">
          <RealQrCode value={resolvedQrValue} size={84} alt={`QR ${reference}`} />
          <div className="text-[10px] leading-tight font-mono">
            <div className="font-bold text-[var(--royal-ink,#1D232E)]">{reference}</div>
            <div className="text-slate-500">Scannable ({paperFormat})</div>
          </div>
        </div>
      )}
    </div>
  );
}
