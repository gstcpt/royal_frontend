import QRCode from 'qrcode';

export interface PrintableTicketLine {
  name: string;
  quantity: number;
  unitPrice?: number;
  discount?: number;
  lineTotal: number;
  sku?: string;
}

export interface PrintPosReceiptOptions {
  paperSize?: string; // '58mm' | '80mm' | 'A4' | 'A5'
  isProforma?: boolean;
  showQr?: boolean;
  reference: string;
  dateTime?: string;
  status?: string;
  companyName: string;
  companyAddress?: string;
  companyPhone?: string;
  taxId?: string;
  rcNumber?: string;
  logoUrl?: string;
  showroomName?: string;
  cashierName?: string;
  customerName?: string;
  customerPhone?: string;
  paymentMethod?: string;
  fulfillmentMode?: string;
  items: PrintableTicketLine[];
  grossTotal?: number;
  discountTotal?: number;
  vatRate?: number;
  vatAmount?: number;
  fiscalStamp?: number;
  netPayable: number;
  amountTendered?: number;
  changeGiven?: number;
  ticketUrl?: string;
  footerText?: string;
}

function escHtml(v: unknown): string {
  return String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function fmtTnd(val: number): string {
  return `${Number(val || 0).toFixed(3)} DT`;
}

export async function printPosReceiptHtml(opts: PrintPosReceiptOptions): Promise<void> {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  const paper = opts.paperSize || '80mm';
  const is58 = paper === '58mm';
  const is80 = paper === '80mm';
  const isThermal = is58 || is80;

  const cs = getComputedStyle(document.documentElement);
  const primaryColor = cs.getPropertyValue('--royal-primary').trim() || '#C59B27';
  const inkColor = cs.getPropertyValue('--royal-ink').trim() || '#1D232E';
  const borderColor = cs.getPropertyValue('--royal-border').trim() || '#E6E1D6';

  const origin = window.location.origin;
  const resolvedLogo = opts.logoUrl
    ? opts.logoUrl.startsWith('http') || opts.logoUrl.startsWith('data:')
      ? opts.logoUrl
      : `${origin}${opts.logoUrl.startsWith('/') ? '' : '/'}${opts.logoUrl}`
    : `${origin}/images/royal-logo.jpg`;

  let qrDataUrl = '';
  const shouldRenderQr = !opts.isProforma && opts.showQr !== false && Boolean(opts.ticketUrl);
  if (shouldRenderQr && opts.ticketUrl) {
    try {
      qrDataUrl = await QRCode.toDataURL(opts.ticketUrl, {
        width: isThermal ? 360 : 260,
        margin: 3,
        errorCorrectionLevel: 'L',
        color: { dark: '#000000', light: '#FFFFFF' },
      });
    } catch {
      qrDataUrl = '';
    }
  }

  const pageRule = is58
    ? '@page { size: 58mm auto; margin: 2mm; }'
    : is80
    ? '@page { size: 80mm auto; margin: 2.5mm; }'
    : paper === 'A5'
    ? '@page { size: A5 portrait; margin: 8mm; }'
    : '@page { size: A4 portrait; margin: 10mm 12mm; }';

  const containerWidth = is58 ? '54mm' : is80 ? '75mm' : '100%';
  const fontSize = is58 ? '10px' : is80 ? '11px' : '12px';

  const rowsHtml = (opts.items || [])
    .map(
      (it) => `
      <tr>
        <td class="item-name">
          <div class="bold">${it.quantity} × ${escHtml(it.name)}</div>
          ${it.sku ? `<div class="muted mono">${escHtml(it.sku)}</div>` : ''}
          ${it.discount && it.discount > 0 ? `<div class="promo">Remise: -${fmtTnd(it.discount)}</div>` : ''}
        </td>
        <td class="item-price mono">${fmtTnd(it.lineTotal)}</td>
      </tr>
    `,
    )
    .join('');

  const html = `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="utf-8" />
  <title>${escHtml(opts.reference)}</title>
  <style>
    ${pageRule}
    * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    html, body {
      margin: 0;
      padding: 0;
      background: #ffffff;
      color: ${inkColor};
      font-family: 'Poppins', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif;
      font-size: ${fontSize};
      line-height: 1.35;
    }
    .sheet {
      width: ${containerWidth};
      margin: 0 auto;
      padding: ${isThermal ? '4px 2px' : '12px'};
    }
    .header {
      text-align: ${isThermal ? 'center' : 'left'};
      padding: ${isThermal ? '8px 6px' : '14px 16px'};
      border: 1px solid ${borderColor};
      border-top: 4px solid ${primaryColor};
      border-radius: 10px;
      background: #FBF9F4;
      margin-bottom: 10px;
      ${isThermal ? '' : 'display: flex; justify-content: space-between; align-items: flex-start; gap: 14px;'}
    }
    .brand-row {
      display: flex;
      align-items: center;
      gap: 10px;
      ${isThermal ? 'flex-direction: column; justify-content: center;' : ''}
    }
    .logo {
      width: ${isThermal ? '42px' : '50px'};
      height: ${isThermal ? '42px' : '50px'};
      border-radius: 8px;
      object-fit: cover;
      border: 1px solid ${borderColor};
      background: #ffffff;
    }
    .company { font-weight: 800; font-size: ${isThermal ? '12px' : '15px'}; color: ${inkColor}; }
    .muted { color: #64748b; font-size: ${isThermal ? '9px' : '11px'}; }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
    .bold { font-weight: 700; }
    .doc-badge {
      display: inline-block;
      margin-top: 6px;
      padding: 2px 8px;
      border-radius: 999px;
      border: 1px solid ${borderColor};
      background: #ffffff;
      color: ${primaryColor};
      font-weight: 800;
      font-size: ${isThermal ? '9px' : '10px'};
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }
    .ref { font-size: ${isThermal ? '12px' : '15px'}; font-weight: 900; margin-top: 4px; }
    .meta-box {
      padding: ${isThermal ? '6px 8px' : '10px 14px'};
      border: 1px solid ${borderColor};
      border-radius: 8px;
      background: #FBF9F4;
      margin-bottom: 10px;
      font-size: ${isThermal ? '9.5px' : '11px'};
    }
    table.items {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 10px;
    }
    table.items td {
      padding: 5px 2px;
      border-bottom: 1px dashed ${borderColor};
      vertical-align: top;
    }
    .item-price { text-align: right; white-space: nowrap; font-weight: 700; }
    .promo { color: #047857; font-size: 9px; font-weight: 600; }
    .totals {
      border-top: 2px solid ${inkColor};
      padding-top: 6px;
      margin-bottom: 10px;
    }
    .tot-row {
      display: flex;
      justify-content: space-between;
      padding: 2px 0;
      font-size: ${isThermal ? '10px' : '12px'};
    }
    .tot-grand {
      font-size: ${isThermal ? '13px' : '16px'};
      font-weight: 900;
      color: ${primaryColor};
      border-top: 1px dashed ${borderColor};
      margin-top: 4px;
      padding-top: 5px;
    }
    .tot-grand .label { color: ${inkColor}; }
    .footer {
      text-align: center;
      padding: ${isThermal ? '8px 6px' : '12px 14px'};
      border: 1px solid ${borderColor};
      border-radius: 10px;
      background: #FBF9F4;
      font-size: ${isThermal ? '9px' : '11px'};
    }
    .qr-wrap {
      display: inline-block;
      padding: 8px;
      background: #ffffff;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      margin: 6px auto;
    }
    .qr-img {
      display: block;
      width: ${is58 ? '118px' : is80 ? '138px' : '96px'};
      height: ${is58 ? '118px' : is80 ? '138px' : '96px'};
      image-rendering: pixelated;
    }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="header">
      <div class="brand-row">
        <img class="logo" src="${escHtml(resolvedLogo)}" alt="Logo" />
        <div>
          <div class="company">${escHtml(opts.companyName)}</div>
          ${opts.companyAddress ? `<div class="muted">${escHtml(opts.companyAddress)}</div>` : ''}
          <div class="muted">${opts.companyPhone ? `Tél: ${escHtml(opts.companyPhone)}` : ''}${opts.taxId ? ` • MF: ${escHtml(opts.taxId)}` : ''}</div>
        </div>
      </div>
      <div style="${isThermal ? 'margin-top:6px;border-top:1px dashed ' + borderColor + ';padding-top:4px;' : 'text-align:right;'}">
        <div class="doc-badge">${opts.isProforma ? 'TICKET PROFORMA' : 'TICKET DE CAISSE'} • ${escHtml(paper)}</div>
        <div class="ref mono">${escHtml(opts.reference)}</div>
        ${opts.dateTime ? `<div class="muted">${new Date(opts.dateTime).toLocaleString('fr-FR')}</div>` : ''}
        ${opts.status ? `<div class="muted bold">${escHtml(opts.status)}</div>` : ''}
      </div>
    </div>

    <div class="meta-box">
      ${opts.showroomName ? `<div><span class="bold">Showroom :</span> ${escHtml(opts.showroomName)}</div>` : ''}
      <div><span class="bold">Client :</span> ${escHtml(opts.customerName || 'Client Showroom')}${opts.customerPhone ? ` (${escHtml(opts.customerPhone)})` : ''}</div>
      ${opts.cashierName ? `<div><span class="bold">Opérateur :</span> ${escHtml(opts.cashierName)}</div>` : ''}
      ${opts.paymentMethod ? `<div><span class="bold">Paiement :</span> ${escHtml(opts.paymentMethod)}</div>` : ''}
    </div>

    <table class="items">
      <tbody>${rowsHtml}</tbody>
    </table>

    <div class="totals">
      ${opts.discountTotal && opts.discountTotal > 0 ? `<div class="tot-row" style="color:#047857;"><span>Remise</span><span class="mono">-${fmtTnd(opts.discountTotal)}</span></div>` : ''}
      ${opts.vatAmount !== undefined ? `<div class="tot-row muted"><span>TVA incluse (${opts.vatRate ?? 19}%)</span><span class="mono">${fmtTnd(opts.vatAmount)}</span></div>` : ''}
      <div class="tot-row tot-grand"><span class="label">TOTAL TTC</span><span class="mono">${fmtTnd(opts.netPayable)}</span></div>
      ${opts.amountTendered !== undefined ? `<div class="tot-row muted"><span>Reçu</span><span class="mono">${fmtTnd(opts.amountTendered)}</span></div>` : ''}
      ${opts.changeGiven !== undefined && opts.changeGiven > 0 ? `<div class="tot-row muted"><span>Rendu</span><span class="mono">${fmtTnd(opts.changeGiven)}</span></div>` : ''}
    </div>

    <div class="footer">
      ${qrDataUrl ? `
        <div class="qr-wrap"><img class="qr-img" src="${qrDataUrl}" alt="QR Ticket" /></div>
        <div class="bold mono">${escHtml(opts.reference)}</div>
        <div class="muted">Scannez pour voir votre ticket &amp; gagner des points fidélité</div>
      ` : ''}
      <div class="bold" style="margin-top:4px;">${escHtml(opts.footerText || 'Merci pour votre confiance — Royal')}</div>
    </div>
  </div>
</body>
</html>`;

  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.setAttribute('aria-hidden', 'true');
  document.body.appendChild(iframe);

  const doc = iframe.contentDocument || iframe.contentWindow?.document;
  if (!doc) {
    document.body.removeChild(iframe);
    return;
  }

  doc.open();
  doc.write(html);
  doc.close();

  const triggerPrint = () => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } finally {
      setTimeout(() => {
        if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
      }, 1500);
    }
  };

  // Wait for logo & QR images to decode inside the iframe before printing
  const imgs = Array.from(doc.images || []);
  if (imgs.length === 0) {
    setTimeout(triggerPrint, 120);
  } else {
    Promise.all(
      imgs.map((img) =>
        img.complete
          ? Promise.resolve()
          : new Promise<void>((resolve) => {
              img.onload = () => resolve();
              img.onerror = () => resolve();
            }),
      ),
    ).then(() => setTimeout(triggerPrint, 120));
  }
}
