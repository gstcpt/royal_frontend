'use client';

import React, { useEffect, useState, useCallback, useRef } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';

export interface MarketingPixelsConfig {
  metaPixelEnabled: boolean;
  metaPixelId: string;
  facebookDomainVerification: string;
  metaCapiEnabled?: boolean;
  metaCapiAccessToken?: string;
  metaTestEventCode?: string;
  tiktokPixelEnabled: boolean;
  tiktokPixelId: string;
  ga4Enabled: boolean;
  ga4MeasurementId: string;
  gtmEnabled: boolean;
  gtmContainerId: string;
  snapPixelEnabled: boolean;
  snapPixelId: string;
  googleSiteVerification: string;
  seoTitle: string;
  seoDescription: string;
  seoKeywords: string;
  canonicalBaseUrl: string;
  robotsIndex: boolean;
  trackAddToCart: boolean;
  trackPurchase: boolean;
  trackWishlist: boolean;
  trackViewContent: boolean;
  metaPurchaseTrigger?: 'ON_ORDER_SUBMIT' | 'ON_CONFIRMED';
  metaCatalogEnabled?: boolean;
  metaCatalogId?: string;
  metaCatalogFeedToken?: string;
  metaCatalogAccessToken?: string;
  metaCatalogAutoPush?: boolean;
  metaCatalogIncludeOutOfStock?: boolean;
  metaCatalogCurrency?: string;
  metaCatalogDefaultCategory?: string;
}

type ConsentCategory = 'analytics' | 'marketing' | 'personalization';

let consentDefaultGranted = false;

function hasConsent(category: ConsentCategory): boolean {
  if (typeof window === 'undefined') return consentDefaultGranted;
  const cats = window.__royalConsent?.categories;
  if (cats && typeof cats[category] === 'boolean') {
    return cats[category] === true;
  }
  return consentDefaultGranted;
}

function getCookieValue(name: string): string | undefined {
  if (typeof document === 'undefined' || !document.cookie) return undefined;
  const match = document.cookie.match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`));
  return match ? decodeURIComponent(match[1]) : undefined;
}

function isPlaceholderClickId(raw?: string): boolean {
  const s = String(raw || '').trim();
  return !s || /^(fbclid|clickid|null|undefined|test|testing|true|false)$/i.test(s);
}

function getValidMetaFbc(raw?: string): string | undefined {
  const val = String(raw || '').trim();
  if (!val) return undefined;
  const match = val.match(
    /^fb\.(\d+)\.(\d{10,16})\.([A-Za-z0-9_-]{8,512})(?:\.([A-Za-z0-9_-]{2,16}))?$/,
  );
  if (!match) return undefined;
  const clickId = match[3];
  if (isPlaceholderClickId(clickId)) return undefined;
  if (!/[A-Z]/.test(clickId) || !/[a-z]/.test(clickId)) return undefined;
  return val;
}

function getValidMetaFbp(raw?: string): string | undefined {
  const val = String(raw || '').trim();
  if (!val) return undefined;
  return /^fb\.\d+\.\d{10,16}\.\d{5,}(?:\.[A-Za-z0-9_-]{2,16})?$/.test(val)
    ? val
    : undefined;
}

function clearPoisonedMetaFbcCookie() {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;
  const rawFbc = getCookieValue('_fbc');
  if (!rawFbc || getValidMetaFbc(rawFbc)) return;
  const parts = window.location.hostname.split('.').filter(Boolean);
  const domains = ['', window.location.hostname];
  if (parts.length >= 2) {
    domains.push(`.${parts.slice(-2).join('.')}`);
  }
  for (const dom of domains) {
    const domAttr = dom ? `; domain=${dom}` : '';
    document.cookie = `_fbc=; Max-Age=0; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${domAttr}`;
  }
}

let cachedParamBuilderParams: { fbc?: string; fbp?: string } = {};

async function syncMetaClientParamBuilder() {
  if (typeof window === 'undefined' || !hasConsent('marketing')) return;
  try {
    clearPoisonedMetaFbcCookie();
    let safeHref = window.location.href;
    try {
      const parsed = new URL(safeHref);
      const rawFbclid = parsed.searchParams.get('fbclid');
      if (rawFbclid && isPlaceholderClickId(rawFbclid)) {
        parsed.searchParams.delete('fbclid');
        safeHref = parsed.toString();
      }
    } catch {
      // Ignore URL parse error
    }
    const pb = await import('meta-capi-param-builder-clientjs');
    const collected = pb.processAndCollectParams(safeHref);
    cachedParamBuilderParams = {
      fbc: getValidMetaFbc(collected?._fbc || pb.getFbc() || getCookieValue('_fbc')),
      fbp: getValidMetaFbp(collected?._fbp || pb.getFbp() || getCookieValue('_fbp')),
    };
  } catch {
    // Non-blocking fallback
  }
}

function synchronizePixelConsent() {
  if (typeof window === 'undefined') return;
  const analyticsAllowed = hasConsent('analytics');
  const marketingAllowed = hasConsent('marketing');

  if (typeof window.fbq === 'function') {
    window.fbq('consent', marketingAllowed ? 'grant' : 'revoke');
  }
  if (typeof window.gtag === 'function') {
    window.gtag('consent', 'update', {
      analytics_storage: analyticsAllowed ? 'granted' : 'denied',
      ad_storage: marketingAllowed ? 'granted' : 'denied',
      ad_user_data: marketingAllowed ? 'granted' : 'denied',
      ad_personalization: marketingAllowed ? 'granted' : 'denied',
    });
  }
  if (window.ttq) {
    if (marketingAllowed && typeof window.ttq.enableCookie === 'function') {
      window.ttq.enableCookie();
    } else if (!marketingAllowed && typeof window.ttq.disableCookie === 'function') {
      window.ttq.disableCookie();
    }
  }
}

const DEFAULT_PIXELS_CONFIG: MarketingPixelsConfig = {
  metaPixelEnabled: false,
  metaPixelId: '',
  facebookDomainVerification: '',
  metaCapiEnabled: false,
  metaCapiAccessToken: '',
  metaTestEventCode: '',
  tiktokPixelEnabled: false,
  tiktokPixelId: '',
  ga4Enabled: false,
  ga4MeasurementId: '',
  gtmEnabled: false,
  gtmContainerId: '',
  snapPixelEnabled: false,
  snapPixelId: '',
  googleSiteVerification: '',
  seoTitle: '',
  seoDescription: '',
  seoKeywords: '',
  canonicalBaseUrl: '',
  robotsIndex: true,
  trackAddToCart: true,
  trackPurchase: true,
  trackWishlist: true,
  trackViewContent: true,
  metaPurchaseTrigger: 'ON_ORDER_SUBMIT',
  metaCatalogEnabled: true,
  metaCatalogId: '',
  metaCatalogFeedToken: '',
  metaCatalogAccessToken: '',
  metaCatalogAutoPush: true,
  metaCatalogIncludeOutOfStock: true,
  metaCatalogCurrency: 'TND',
  metaCatalogDefaultCategory: 'Home & Garden > Kitchen & Dining > Kitchen Appliances',
};

function isValidMetaVerificationToken(raw?: string | null): boolean {
  const s = String(raw || '').trim();
  if (!s) return false;
  return !/^EAA[A-Za-z0-9]{12,}/i.test(s) && s.length <= 96;
}

const dispatchedPendingOrderEvents = new Set<string>();
const dispatchedPurchaseOrderEvents = new Set<string>();

export interface MetaAdvancedMatchingInput {
  email?: string | null;
  phone?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  city?: string | null;
  state?: string | null;
  country?: string | null;
  externalId?: string | null;
}

let cachedAdvancedMatching: Record<string, string> = {};

function writePersistentCookie(name: string, value: string, maxAgeSeconds = 90 * 24 * 3600) {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;
  try {
    const parts = window.location.hostname.split('.').filter(Boolean);
    const rootDomain = parts.length >= 2 && !/^\d+(\.\d+){3}$/.test(window.location.hostname)
      ? `; domain=.${parts.slice(-2).join('.')}`
      : '';
    document.cookie = `${name}=${encodeURIComponent(value)}; Max-Age=${maxAgeSeconds}; path=/; SameSite=Lax${rootDomain}`;
  } catch {
    // Ignore cookie errors
  }
}

export function getPersistentExternalId(): string {
  if (typeof window === 'undefined') return 'ssr';
  try {
    const fromCookie = getCookieValue('_royal_xid');
    const fromStorage = window.localStorage.getItem('royal_meta_xid');
    const existing = (fromCookie || fromStorage || '').trim();
    if (existing && /^[A-Za-z0-9_-]{8,96}$/.test(existing)) {
      if (!fromCookie) writePersistentCookie('_royal_xid', existing);
      if (!fromStorage) window.localStorage.setItem('royal_meta_xid', existing);
      return existing;
    }
    const rand =
      typeof window.crypto?.randomUUID === 'function'
        ? window.crypto.randomUUID().replace(/-/g, '').slice(0, 16)
        : `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    const generated = `rx_${rand}`;
    window.localStorage.setItem('royal_meta_xid', generated);
    writePersistentCookie('_royal_xid', generated);
    return generated;
  } catch {
    return getTelemetrySessionHash();
  }
}

function buildAdvancedMatchingPayload(input?: MetaAdvancedMatchingInput): Record<string, string> {
  const out: Record<string, string> = {
    ...cachedAdvancedMatching,
    external_id: String(input?.externalId || getPersistentExternalId()).trim(),
    country: 'tn',
  };
  const em = String(input?.email || '').trim().toLowerCase();
  if (em && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) out.em = em;
  let digits = String(input?.phone || '').replace(/\D+/g, '');
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.length === 8) digits = `216${digits}`;
  if (digits.length >= 8) out.ph = digits;
  const normText = (v?: string | null) =>
    String(v || '')
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]/g, '');
  const fn = normText(input?.firstName);
  const ln = normText(input?.lastName);
  const ct = normText(input?.city);
  const st = normText(input?.state);
  const country = normText(input?.country).slice(0, 2);
  if (fn) out.fn = fn;
  if (ln) out.ln = ln;
  if (ct) out.ct = ct;
  if (st) out.st = st;
  if (country) out.country = country;
  cachedAdvancedMatching = out;
  return out;
}

/**
 * Updates Meta Pixel in-browser Advanced Matching (`fbq('init', pixelId, userData)`).
 * Meta's JS SDK automatically SHA-256 hashes PII fields before leaving the browser.
 */
export function identifyMetaPixelCustomer(input?: MetaAdvancedMatchingInput) {
  if (typeof window === 'undefined') return;
  const userData = buildAdvancedMatchingPayload(input);
  const cfg = window.__royalPixelsConfig;
  if (
    hasConsent('marketing') &&
    cfg?.metaPixelEnabled &&
    cfg?.metaPixelId?.trim() &&
    typeof window.fbq === 'function'
  ) {
    try {
      const id = cfg.metaPixelId.trim().replace(/'/g, '');
      window.fbq('init', id, userData);
    } catch {
      // Non-blocking Advanced Matching update
    }
  }
}

function buildMarketingEventId(eventName: string, payload?: Record<string, any>): string {
  if (payload?.eventId) return String(payload.eventId);
  if (eventName === 'Purchase' && payload?.transaction_id) {
    return `order_pending_${String(payload.transaction_id).trim()}`;
  }
  const cleanName = String(eventName || 'ev').toLowerCase().replace(/[^a-z0-9]/g, '');
  const rand =
    typeof window !== 'undefined' && typeof window.crypto?.randomUUID === 'function'
      ? window.crypto.randomUUID().replace(/-/g, '').slice(0, 12)
      : `${Math.random().toString(36).slice(2, 8)}${Math.random().toString(36).slice(2, 6)}`;
  return `royal_${cleanName}_${Date.now().toString(36)}_${rand}`;
}

export function ensureMarketingPixelsInitialized(cfg: MarketingPixelsConfig) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  window.__royalPixelsConfig = cfg;
  const analyticsAllowed = hasConsent('analytics');
  const marketingAllowed = hasConsent('marketing');

  if (marketingAllowed && cfg.metaPixelEnabled && cfg.metaPixelId.trim()) {
    const id = cfg.metaPixelId.trim().replace(/'/g, '');
    if (!document.getElementById('royal-meta-pixel-script') && !document.getElementById('royal-meta-pixel-head')) {
      const s = document.createElement('script');
      s.id = 'royal-meta-pixel-script';
      s.innerHTML = `!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');`;
      document.head.appendChild(s);
    }
    if (typeof window.fbq === 'function' && (window as any).__royalMetaInitId !== id) {
      (window as any).__royalMetaInitId = id;
      window.fbq('consent', 'grant');
      window.fbq('init', id, buildAdvancedMatchingPayload());
    }
  }

  if (marketingAllowed && cfg.tiktokPixelEnabled && cfg.tiktokPixelId.trim()) {
    const id = cfg.tiktokPixelId.trim().replace(/'/g, '');
    if (!document.getElementById('royal-tiktok-pixel-script')) {
      const s = document.createElement('script');
      s.id = 'royal-tiktok-pixel-script';
      s.innerHTML = `!function(w,d,t){w.TiktokAnalyticsObject=t;var ttq=w[t]=w[t]||[];ttq.methods=["page","track","identify","instances","debug","on","off","once","ready","alias","group","enableCookie","disableCookie"],ttq.setAndDefer=function(t,e){t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}};for(var i=0;i<ttq.methods.length;i++)ttq.setAndDefer(ttq,ttq.methods[i]);ttq.instance=function(t){for(var e=ttq._i[t]||[],n=0;n<ttq.methods.length;n++)ttq.setAndDefer(e,ttq.methods[n]);return e};ttq.load=function(e,n){var i="https://analytics.tiktok.com/i18n/pixel/events.js";ttq._i=ttq._i||{},ttq._i[e]=[],ttq._i[e]._u=i,ttq._t=ttq._t||{},ttq._t[e]=+new Date,ttq._o=ttq._o||{},ttq._o[e]=n||{};var o=document.createElement("script");o.type="text/javascript",o.async=!0,o.src=i+"?sdkid="+e+"&lib="+t;var a=document.getElementsByTagName("script")[0];a.parentNode.insertBefore(o,a)};ttq.load('${id}');}(window,document,'ttq');`;
      document.head.appendChild(s);
    } else if (window.ttq && typeof window.ttq.load === 'function') {
      window.ttq.load(id);
    }
  }

  if (analyticsAllowed && cfg.ga4Enabled && cfg.ga4MeasurementId.trim()) {
    const id = cfg.ga4MeasurementId.trim().replace(/'/g, '');
    if (!document.getElementById('royal-ga4-lib')) {
      const lib = document.createElement('script');
      lib.id = 'royal-ga4-lib';
      lib.async = true;
      lib.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
      document.head.appendChild(lib);

      const cfgScript = document.createElement('script');
      cfgScript.id = 'royal-ga4-init';
      cfgScript.innerHTML = `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}window.gtag=gtag;gtag('js',new Date());gtag('config','${id}');`;
      document.head.appendChild(cfgScript);
    } else if (typeof window.gtag === 'function') {
      window.gtag('config', id);
    }
  }

  if (marketingAllowed && cfg.gtmEnabled && cfg.gtmContainerId.trim()) {
    const id = cfg.gtmContainerId.trim().replace(/'/g, '');
    if (!document.getElementById('royal-gtm-script')) {
      const s = document.createElement('script');
      s.id = 'royal-gtm-script';
      s.innerHTML = `(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${id}');`;
      document.head.appendChild(s);
    }
  }

  if (marketingAllowed && cfg.snapPixelEnabled && cfg.snapPixelId.trim()) {
    const id = cfg.snapPixelId.trim().replace(/'/g, '');
    if (!document.getElementById('royal-snap-pixel-script')) {
      const s = document.createElement('script');
      s.id = 'royal-snap-pixel-script';
      s.innerHTML = `(function(e,t,n){if(e.snaptr)return;var a=e.snaptr=function(){a.handleRequest?a.handleRequest.apply(a,arguments):a.queue.push(arguments)};a.queue=[];var s='script';var r=t.createElement(s);r.async=!0;r.src=n;var u=t.getElementsByTagName(s)[0];u.parentNode.insertBefore(r,u);})(window,document,'https://sc-static.net/scevent.min.js');window.snaptr('init','${id}');`;
      document.head.appendChild(s);
    }
  }
}

declare global {
  interface Window {
    fbq?: (...args: any[]) => void;
    _fbq?: any;
    ttq?: any;
    gtag?: (...args: any[]) => void;
    dataLayer?: any[];
    snaptr?: (...args: any[]) => void;
    __royalPixelsConfig?: MarketingPixelsConfig;
    __royalConsent?: {
      categories?: {
        analytics?: boolean;
        marketing?: boolean;
        personalization?: boolean;
        essential?: boolean;
      };
      savedAt?: number;
      decision?: string;
    };
  }
}

function upsertMetaTag(name: string, content: string) {
  if (typeof document === 'undefined' || !content.trim()) return;
  let el = document.querySelector(`meta[name="${name}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute('name', name);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content.trim());
}

function getTelemetrySessionHash(): string {
  if (typeof window === 'undefined') return 'ssr';
  try {
    const existing = window.sessionStorage.getItem('royal_telemetry_sid');
    if (existing) return existing;
    const generated = `sid_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    window.sessionStorage.setItem('royal_telemetry_sid', generated);
    return generated;
  } catch {
    return `sid_${Date.now().toString(36)}`;
  }
}

function detectDeviceType(): 'MOBILE' | 'TABLET' | 'DESKTOP' {
  if (typeof window === 'undefined') return 'DESKTOP';
  const w = window.innerWidth;
  if (w < 640) return 'MOBILE';
  if (w < 1024) return 'TABLET';
  return 'DESKTOP';
}

function sendInternalTelemetry(payload: {
  eventType: 'PAGE_VIEW' | 'PAGE_LEAVE' | 'PRODUCT_VIEW' | 'ADD_TO_CART' | 'BEGIN_CHECKOUT' | 'PURCHASE';
  pagePath?: string;
  pageTitle?: string;
  durationSeconds?: number;
  metadata?: Record<string, any>;
}) {
  if (typeof window === 'undefined') return;
  if (!hasConsent('analytics') && !hasConsent('marketing')) return;
  try {
    const urlParams = new URLSearchParams(window.location.search);
    const enrichedMeta = {
      ...(payload.metadata || {}),
      fbp: getValidMetaFbp(payload.metadata?.fbp || getCookieValue('_fbp') || cachedParamBuilderParams.fbp),
      fbc: getValidMetaFbc(payload.metadata?.fbc || getCookieValue('_fbc') || cachedParamBuilderParams.fbc),
      external_id: payload.metadata?.external_id || getPersistentExternalId(),
    };
    const body = JSON.stringify({
      sessionHash: getTelemetrySessionHash(),
      eventType: payload.eventType,
      pagePath: payload.pagePath || window.location.pathname,
      pageTitle: payload.pageTitle || (typeof document !== 'undefined' ? document.title : ''),
      referrer: typeof document !== 'undefined' ? document.referrer || undefined : undefined,
      utmSource: urlParams.get('utm_source') || undefined,
      utmMedium: urlParams.get('utm_medium') || undefined,
      utmCampaign: urlParams.get('utm_campaign') || undefined,
      deviceType: detectDeviceType(),
      durationSeconds: payload.durationSeconds,
      metadata: enrichedMeta,
    });
    fetch('/api/v1/storefront-cms/telemetry/track', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      keepalive: true,
    }).catch(() => null);
  } catch {
    // Non-blocking telemetry
  }
}

export function trackMarketingEvent(
  eventName: 'ViewContent' | 'AddToCart' | 'AddToWishlist' | 'InitiateCheckout' | 'Purchase' | 'PageView',
  payload?: Record<string, any>,
) {
  if (typeof window === 'undefined') return;
  // Purchase timing:
  // - If metaPurchaseTrigger === 'ON_ORDER_SUBMIT': fires standard Browser Purchase (purchase_<REF>) deduplicated 1:1
  //   with server CAPI Purchase immediately at checkout submit, PLUS OrderPending custom milestone.
  // - If metaPurchaseTrigger === 'ON_CONFIRMED': emits custom browser OrderPending; Purchase fires server-side once CONFIRMED.
  if (eventName === 'Purchase') {
    const marketingAllowed = hasConsent('marketing');
    const cfg = window.__royalPixelsConfig;
    if (
      marketingAllowed &&
      cfg?.metaPixelEnabled &&
      cfg?.metaPixelId &&
      cfg.trackPurchase !== false &&
      typeof window.fbq === 'function'
    ) {
      try {
        const orderRef = String(payload?.transaction_id || '').trim();
        const val = payload?.value !== undefined ? Number(payload.value) : undefined;
        const cleanIds = Array.isArray(payload?.content_ids)
          ? payload.content_ids.map((id: any) => String(id || '').trim()).filter(Boolean)
          : [];
        const cleanContents = Array.isArray(payload?.contents) && payload.contents.length > 0
          ? payload.contents.map((c: any) => ({
              id: String(c.id || '').trim(),
              quantity: Math.max(1, Number(c.quantity || 1)),
              ...(c.item_price !== undefined ? { item_price: Number(c.item_price) } : {}),
            }))
          : cleanIds.map((id: string) => ({ id, quantity: 1 }));
        const numItems =
          payload?.num_items !== undefined
            ? Number(payload.num_items)
            : cleanContents.reduce((s: number, c: any) => s + Number(c.quantity || 1), 0);

        const sharedParams = {
          ...(val !== undefined && Number.isFinite(val) ? { value: val, currency: payload?.currency || 'TND' } : {}),
          ...(orderRef ? { order_id: orderRef } : {}),
          ...(cleanIds.length > 0
            ? { content_ids: cleanIds, content_type: 'product', contents: cleanContents, num_items: numItems }
            : {}),
        };

        if (cfg.metaPurchaseTrigger === 'ON_ORDER_SUBMIT') {
          const purchaseEventId = orderRef
            ? `purchase_${orderRef}`
            : buildMarketingEventId('Purchase', payload);
          if (!orderRef || !dispatchedPurchaseOrderEvents.has(purchaseEventId)) {
            if (orderRef) dispatchedPurchaseOrderEvents.add(purchaseEventId);
            window.fbq('track', 'Purchase', sharedParams, { eventID: purchaseEventId });
          }
        }

        const pendingEventId = orderRef
          ? `order_pending_${orderRef}`
          : buildMarketingEventId('OrderPending', payload);
        if (!orderRef || !dispatchedPendingOrderEvents.has(pendingEventId)) {
          if (orderRef) dispatchedPendingOrderEvents.add(pendingEventId);
          window.fbq('trackCustom', 'OrderPending', sharedParams, { eventID: pendingEventId });
        }
      } catch {
        // Non-blocking pixel call
      }
    }
    return;
  }

  const analyticsAllowed = hasConsent('analytics');
  const marketingAllowed = hasConsent('marketing');
  const eventId = buildMarketingEventId(eventName, payload);
  const telemetryMeta = { ...(payload || {}), eventId };

  // Record internal PostgreSQL TrafficEvent + forward exact same eventId to Meta CAPI for deduplication
  if (analyticsAllowed || marketingAllowed) {
    if (eventName === 'PageView') {
      sendInternalTelemetry({
        eventType: 'PAGE_VIEW',
        pagePath: payload?.page_path || window.location.pathname,
        metadata: telemetryMeta,
      });
    } else if (eventName === 'ViewContent') {
      sendInternalTelemetry({ eventType: 'PRODUCT_VIEW', pagePath: window.location.pathname, metadata: telemetryMeta });
    } else if (eventName === 'AddToCart') {
      sendInternalTelemetry({ eventType: 'ADD_TO_CART', pagePath: window.location.pathname, metadata: telemetryMeta });
    } else if (eventName === 'InitiateCheckout') {
      sendInternalTelemetry({ eventType: 'BEGIN_CHECKOUT', pagePath: window.location.pathname, metadata: telemetryMeta });
    }
  }

  const cfg = window.__royalPixelsConfig;
  if (!cfg) return;
  if (!analyticsAllowed && !marketingAllowed) return;

  if (eventName === 'AddToCart' && cfg.trackAddToCart === false) return;
  if (eventName === 'AddToWishlist' && cfg.trackWishlist === false) return;
  if (eventName === 'ViewContent' && cfg.trackViewContent === false) return;

  const currency = payload?.currency || 'TND';
  const value = payload?.value !== undefined ? Number(payload.value) : undefined;

  try {
    // 1. Meta / Facebook Pixel (with eventID for CAPI deduplication).
    // Purchase is NOT fired from the browser: it is sent server-side (Conversions API) only once
    // the order is really CONFIRMED by staff, so Meta counts real sales only.
    if (
      marketingAllowed &&
      cfg.metaPixelEnabled &&
      cfg.metaPixelId &&
      typeof window.fbq === 'function'
    ) {
      if (eventName === 'PageView') {
        window.fbq('track', 'PageView', {}, { eventID: eventId });
      } else {
        const cleanContentIds = Array.isArray(payload?.content_ids)
          ? payload.content_ids.map((id: any) => String(id || '').trim()).filter(Boolean)
          : [];
        const cleanContents =
          Array.isArray(payload?.contents) && payload.contents.length > 0
            ? payload.contents
            : cleanContentIds.map((id: string) => ({ id, quantity: 1 }));
        const numItems =
          payload?.num_items !== undefined
            ? Number(payload.num_items)
            : cleanContents.reduce((s: number, c: any) => s + Number(c.quantity || 1), 0);
        window.fbq(
          'track',
          eventName,
          {
            ...(value !== undefined ? { value, currency } : {}),
            ...(payload?.content_name ? { content_name: payload.content_name } : {}),
            ...(cleanContentIds.length > 0
              ? {
                  content_ids: cleanContentIds,
                  content_type: 'product',
                  contents: cleanContents,
                  num_items: numItems,
                }
              : {}),
          },
          { eventID: eventId },
        );
      }
    }

    // 2. TikTok Pixel
    if (marketingAllowed && cfg.tiktokPixelEnabled && cfg.tiktokPixelId && window.ttq && typeof window.ttq.track === 'function') {
      const ttMap: Record<string, string> = {
        ViewContent: 'ViewContent',
        AddToCart: 'AddToCart',
        AddToWishlist: 'AddToWishlist',
        InitiateCheckout: 'InitiateCheckout',
        Purchase: 'CompletePayment',
      };
      if (eventName === 'PageView' && typeof window.ttq.page === 'function') {
        window.ttq.page();
      } else if (ttMap[eventName]) {
        window.ttq.track(ttMap[eventName], {
          ...(value !== undefined ? { value, currency } : {}),
          ...(payload?.content_name ? { content_name: payload.content_name } : {}),
          ...(payload?.content_ids ? { content_id: payload.content_ids[0], content_type: 'product' } : {}),
        });
      }
    }

    // 3. Google Analytics 4 (gtag)
    if (analyticsAllowed && cfg.ga4Enabled && cfg.ga4MeasurementId && typeof window.gtag === 'function') {
      const gaMap: Record<string, string> = {
        PageView: 'page_view',
        ViewContent: 'view_item',
        AddToCart: 'add_to_cart',
        AddToWishlist: 'add_to_wishlist',
        InitiateCheckout: 'begin_checkout',
        Purchase: 'purchase',
      };
      const gaEvent = gaMap[eventName];
      if (gaEvent) {
        window.gtag('event', gaEvent, {
          ...(value !== undefined ? { value, currency } : {}),
          ...(payload?.transaction_id ? { transaction_id: payload.transaction_id } : {}),
          ...(payload?.content_name ? { items: [{ item_name: payload.content_name, item_id: payload?.content_ids?.[0] }] } : {}),
        });
      }
    }

    // 4. Snapchat Pixel
    if (marketingAllowed && cfg.snapPixelEnabled && cfg.snapPixelId && typeof window.snaptr === 'function') {
      const snapMap: Record<string, string> = {
        PageView: 'PAGE_VIEW',
        ViewContent: 'VIEW_CONTENT',
        AddToCart: 'ADD_CART',
        AddToWishlist: 'SAVE',
        InitiateCheckout: 'START_CHECKOUT',
        Purchase: 'PURCHASE',
      };
      if (snapMap[eventName]) {
        window.snaptr('track', snapMap[eventName], {
          ...(value !== undefined ? { price: value, currency } : {}),
          ...(payload?.content_ids ? { item_ids: payload.content_ids } : {}),
        });
      }
    }
  } catch {
    // Non-blocking telemetry error protection
  }
}

export function MarketingPixelsTracker({
  initialConfig,
  consentBannerBlocking = false,
}: {
  initialConfig?: Partial<MarketingPixelsConfig>;
  consentBannerBlocking?: boolean;
} = {}) {
  consentDefaultGranted = !consentBannerBlocking;
  if (typeof window !== 'undefined' && initialConfig && !window.__royalPixelsConfig) {
    window.__royalPixelsConfig = { ...DEFAULT_PIXELS_CONFIG, ...initialConfig };
  }
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [cfg, setCfg] = useState<MarketingPixelsConfig>(() => ({
    ...DEFAULT_PIXELS_CONFIG,
    ...(initialConfig || {}),
  }));
  const initializedRef = useRef<string>('');
  const lastPixelPageRef = useRef<string>('');
  const [consentRevision, setConsentRevision] = useState(0);

  useEffect(() => {
    const handler = () => {
      synchronizePixelConsent();
      setConsentRevision((revision) => revision + 1);
    };
    window.addEventListener('royal-consent-updated', handler);
    handler();
    return () => window.removeEventListener('royal-consent-updated', handler);
  }, []);

  useEffect(() => {
    if (initialConfig && typeof window !== 'undefined') {
      window.__royalPixelsConfig = { ...DEFAULT_PIXELS_CONFIG, ...initialConfig };
    }
  }, [initialConfig]);

  const loadConfig = useCallback(async () => {
    try {
      const res = await fetch('/api/v1/storefront-cms/public-marketing-pixels');
      if (res.ok) {
        const json = await res.json();
        const data = json?.data || json;
        if (data && typeof data === 'object') {
          const merged = { ...DEFAULT_PIXELS_CONFIG, ...data };
          setCfg(merged);
          window.__royalPixelsConfig = merged;
        }
      }
    } catch {
      // Ignore offline/network error
    }
  }, []);

  useEffect(() => {
    loadConfig();
    const handler = () => loadConfig();
    window.addEventListener('royal-pixels-updated', handler);
    return () => window.removeEventListener('royal-pixels-updated', handler);
  }, [loadConfig]);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    window.__royalPixelsConfig = cfg;

    // SEO verification meta tags & dynamic document SEO metadata on storefront routes
    if (cfg.googleSiteVerification) upsertMetaTag('google-site-verification', cfg.googleSiteVerification);
    if (isValidMetaVerificationToken(cfg.facebookDomainVerification)) {
      upsertMetaTag('facebook-domain-verification', cfg.facebookDomainVerification);
    }
    if (cfg.seoKeywords) upsertMetaTag('keywords', cfg.seoKeywords);
    upsertMetaTag('robots', cfg.robotsIndex === false ? 'noindex, nofollow' : 'index, follow');

    const isProductDetailRoute = /^\/articles\/[^/]+\/?$/.test(pathname || '');
    if (
      pathname &&
      !pathname.startsWith('/dashboard') &&
      !pathname.startsWith('/account') &&
      !isProductDetailRoute
    ) {
      if (cfg.seoTitle?.trim()) {
        document.title = cfg.seoTitle.trim();
      }
      if (cfg.seoDescription?.trim()) {
        upsertMetaTag('description', cfg.seoDescription);
      }
      if (cfg.canonicalBaseUrl?.trim()) {
        const base = cfg.canonicalBaseUrl.trim().replace(/\/+$/, '');
        const canonicalHref = `${base}${pathname === '/' ? '/' : pathname}`;
        let link = document.querySelector("link[rel='canonical']") as HTMLLinkElement | null;
        if (!link) {
          link = document.createElement('link');
          link.setAttribute('rel', 'canonical');
          document.head.appendChild(link);
        }
        link.setAttribute('href', canonicalHref);
      }
    }

    const sig = JSON.stringify({
      analyticsConsent: hasConsent('analytics'),
      marketingConsent: hasConsent('marketing'),
      m: cfg.metaPixelEnabled ? cfg.metaPixelId : '',
      t: cfg.tiktokPixelEnabled ? cfg.tiktokPixelId : '',
      g: cfg.ga4Enabled ? cfg.ga4MeasurementId : '',
      gtm: cfg.gtmEnabled ? cfg.gtmContainerId : '',
      s: cfg.snapPixelEnabled ? cfg.snapPixelId : '',
    });

    if (initializedRef.current === sig) return;
    initializedRef.current = sig;
    ensureMarketingPixelsInitialized(cfg);
  }, [cfg, pathname, consentRevision]);

  // Fire external pixel PageView once per (route + loaded pixel config) so initial hydration never drops PageView
  useEffect(() => {
    if (!pathname || pathname.startsWith('/dashboard') || pathname.startsWith('/account')) return;
    const analyticsAllowed = hasConsent('analytics');
    const marketingAllowed = hasConsent('marketing');
    const activeSig = [
      marketingAllowed && cfg.metaPixelEnabled ? cfg.metaPixelId : '',
      marketingAllowed && cfg.tiktokPixelEnabled ? cfg.tiktokPixelId : '',
      analyticsAllowed && cfg.ga4Enabled ? cfg.ga4MeasurementId : '',
      marketingAllowed && cfg.snapPixelEnabled ? cfg.snapPixelId : '',
    ].join('|');
    if (!activeSig.replace(/\|/g, '')) return;
    const key = `${pathname}?${searchParams?.toString() || ''}#${activeSig}`;
    if (lastPixelPageRef.current === key) return;
    lastPixelPageRef.current = key;
    let cancelled = false;
    (async () => {
      if (marketingAllowed) {
        await syncMetaClientParamBuilder();
      }
      if (!cancelled) {
        trackMarketingEvent('PageView', { page_path: pathname });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [pathname, searchParams, cfg, consentRevision]);

  // Record first-party PostgreSQL TrafficEvent (fallback when pixels didn't fire PageView) + page duration
  useEffect(() => {
    if (!pathname || pathname.startsWith('/dashboard') || pathname.startsWith('/account')) return;
    const enteredAt = Date.now();
    const expectedActiveSig = [
      hasConsent('marketing') && cfg.metaPixelEnabled ? cfg.metaPixelId : '',
      hasConsent('marketing') && cfg.tiktokPixelEnabled ? cfg.tiktokPixelId : '',
      hasConsent('analytics') && cfg.ga4Enabled ? cfg.ga4MeasurementId : '',
      hasConsent('marketing') && cfg.snapPixelEnabled ? cfg.snapPixelId : '',
    ].join('|');
    if (!expectedActiveSig.replace(/\|/g, '') && hasConsent('analytics')) {
      sendInternalTelemetry({
        eventType: 'PAGE_VIEW',
        pagePath: pathname,
        metadata: { skipCapi: true },
      });
    }
    return () => {
      const durationSeconds = Math.max(0, Math.round((Date.now() - enteredAt) / 1000));
      if (durationSeconds >= 1) {
        sendInternalTelemetry({
          eventType: 'PAGE_LEAVE',
          pagePath: pathname,
          durationSeconds: Math.min(durationSeconds, 3600),
        });
      }
    };
  }, [pathname, searchParams, cfg, consentRevision]);

  const safeMetaPixelId = cfg.metaPixelEnabled ? cfg.metaPixelId.trim() : '';
  if (hasConsent('marketing') && safeMetaPixelId && /^\d+$/.test(safeMetaPixelId)) {
    return (
      <noscript>
        <img
          height="1"
          width="1"
          style={{ display: 'none' }}
          alt=""
          src={`https://www.facebook.com/tr?id=${encodeURIComponent(safeMetaPixelId)}&ev=PageView&noscript=1`}
        />
      </noscript>
    );
  }

  return null;
}
