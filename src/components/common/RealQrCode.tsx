'use client';

import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';

interface RealQrCodeProps {
  value: string;
  size?: number;
  className?: string;
  alt?: string;
}

export function RealQrCode({
  value,
  size = 72,
  className = '',
  alt = 'QR Code Ticket Royal',
}: RealQrCodeProps) {
  const [dataUrl, setDataUrl] = useState<string>('');

  useEffect(() => {
    let active = true;
    if (!value) {
      setDataUrl('');
      return;
    }
    QRCode.toDataURL(value, {
      width: Math.max(size * 2, 160),
      margin: 1,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#1D232E',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => {
        if (active) setDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [value, size]);

  if (!dataUrl) {
    return (
      <div
        style={{ width: size, height: size }}
        className={`rounded-lg bg-slate-100 border border-slate-200 animate-pulse shrink-0 ${className}`}
      />
    );
  }

  return (
    <img
      src={dataUrl}
      alt={alt}
      width={size}
      height={size}
      style={{ width: size, height: size }}
      className={`rounded-md bg-white border border-[var(--royal-border,#E6E1D6)] shrink-0 ${className}`}
    />
  );
}
