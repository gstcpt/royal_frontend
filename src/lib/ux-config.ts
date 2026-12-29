'use client';

import { useEffect, useState } from 'react';
import { fetchApi } from './api';

export interface UxExperienceConfig {
  miniCartDrawer: { enabled: boolean; freeShippingThresholdTnd: number };
  mobileTopSearch: { enabled: boolean; placeholder: string };
  recentlyViewedStrip: { enabled: boolean; maxItems: number; title: string };
  whatsappQuickOrder: {
    enabled: boolean;
    phoneNumber: string;
    buttonLabel: string;
    messageTemplate: string;
  };
  dashboardCommandPalette: { enabled: boolean };
  ordersQuickProgression: { enabled: boolean; showPrintShortcut: boolean };
  cmsSplitPreview: { enabled: boolean; defaultDevice: 'desktop' | 'mobile' };
  stickyMobileAtcBar: { enabled: boolean; buttonLabel: string; quickOrderLabel: string };
  quickViewModal: { enabled: boolean };
  deliveryFeeEstimator: { enabled: boolean; defaultFeeTnd: number; freeThresholdTnd: number; etaLabel: string };
  backInStockAlert: { enabled: boolean; buttonLabel: string; channel: string };
  quickPrintShortcuts: { enabled: boolean; enableCtrlP: boolean };
  topbarAlertBadge: { enabled: boolean; lowStockThreshold: number };
  savedFilterPresets: { enabled: boolean };
}

export const DEFAULT_UX_CONFIG: UxExperienceConfig = {
  miniCartDrawer: { enabled: true, freeShippingThresholdTnd: 499 },
  mobileTopSearch: { enabled: true, placeholder: 'Rechercher un article, SKU...' },
  recentlyViewedStrip: { enabled: true, maxItems: 4, title: 'Récemment consultés' },
  whatsappQuickOrder: {
    enabled: true,
    phoneNumber: '+21648091914',
    buttonLabel: 'Commander / Question via WhatsApp',
    messageTemplate:
      'Bonjour Royal, je suis intéressé par : {name} (SKU: {sku}) - {variant} à {price}',
  },
  dashboardCommandPalette: { enabled: true },
  ordersQuickProgression: { enabled: true, showPrintShortcut: true },
  cmsSplitPreview: { enabled: true, defaultDevice: 'desktop' },
  stickyMobileAtcBar: { enabled: true, buttonLabel: 'Ajouter', quickOrderLabel: 'Commander' },
  quickViewModal: { enabled: true },
  deliveryFeeEstimator: { enabled: true, defaultFeeTnd: 8, freeThresholdTnd: 499, etaLabel: '24–48h' },
  backInStockAlert: { enabled: true, buttonLabel: 'Me prévenir dès le retour en stock', channel: 'whatsapp_or_email' },
  quickPrintShortcuts: { enabled: true, enableCtrlP: true },
  topbarAlertBadge: { enabled: true, lowStockThreshold: 10 },
  savedFilterPresets: { enabled: true },
};

let cachedGrowthPayload: any = null;
let cachedUx: UxExperienceConfig | null = null;
let inFlightGrowthPromise: Promise<any> | null = null;

export function fetchPublicGrowthExperiences(): Promise<any> {
  if (cachedGrowthPayload) return Promise.resolve(cachedGrowthPayload);
  if (!inFlightGrowthPromise) {
    inFlightGrowthPromise = fetchApi('/storefront-cms/public-growth-experiences')
      .then((res: any) => {
        cachedGrowthPayload = res;
        return res;
      })
      .finally(() => {
        inFlightGrowthPromise = null;
      });
  }
  return inFlightGrowthPromise;
}

export function useUxConfig(): UxExperienceConfig {
  const [ux, setUx] = useState<UxExperienceConfig>(cachedUx || DEFAULT_UX_CONFIG);

  useEffect(() => {
    let active = true;
    fetchPublicGrowthExperiences()
      .then((res: any) => {
        if (!active) return;
        const incoming = res?.data?.ux ?? res?.ux;
        if (incoming && typeof incoming === 'object') {
          const merged: UxExperienceConfig = {
            miniCartDrawer: { ...DEFAULT_UX_CONFIG.miniCartDrawer, ...(incoming.miniCartDrawer || {}) },
            mobileTopSearch: { ...DEFAULT_UX_CONFIG.mobileTopSearch, ...(incoming.mobileTopSearch || {}) },
            recentlyViewedStrip: { ...DEFAULT_UX_CONFIG.recentlyViewedStrip, ...(incoming.recentlyViewedStrip || {}) },
            whatsappQuickOrder: { ...DEFAULT_UX_CONFIG.whatsappQuickOrder, ...(incoming.whatsappQuickOrder || {}) },
            dashboardCommandPalette: { ...DEFAULT_UX_CONFIG.dashboardCommandPalette, ...(incoming.dashboardCommandPalette || {}) },
            ordersQuickProgression: { ...DEFAULT_UX_CONFIG.ordersQuickProgression, ...(incoming.ordersQuickProgression || {}) },
            cmsSplitPreview: { ...DEFAULT_UX_CONFIG.cmsSplitPreview, ...(incoming.cmsSplitPreview || {}) },
            stickyMobileAtcBar: { ...DEFAULT_UX_CONFIG.stickyMobileAtcBar, ...(incoming.stickyMobileAtcBar || {}) },
            quickViewModal: { ...DEFAULT_UX_CONFIG.quickViewModal, ...(incoming.quickViewModal || {}) },
            deliveryFeeEstimator: { ...DEFAULT_UX_CONFIG.deliveryFeeEstimator, ...(incoming.deliveryFeeEstimator || {}) },
            backInStockAlert: { ...DEFAULT_UX_CONFIG.backInStockAlert, ...(incoming.backInStockAlert || {}) },
            quickPrintShortcuts: { ...DEFAULT_UX_CONFIG.quickPrintShortcuts, ...(incoming.quickPrintShortcuts || {}) },
            topbarAlertBadge: { ...DEFAULT_UX_CONFIG.topbarAlertBadge, ...(incoming.topbarAlertBadge || {}) },
            savedFilterPresets: { ...DEFAULT_UX_CONFIG.savedFilterPresets, ...(incoming.savedFilterPresets || {}) },
          };
          cachedUx = merged;
          setUx(merged);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  return ux;
}

export interface RecentlyViewedItem {
  id: string;
  slug: string;
  sku: string;
  name: string;
  price: number;
  image: string;
}

const RECENT_KEY = 'royal_recently_viewed';

export function recordRecentlyViewed(item: RecentlyViewedItem) {
  if (typeof window === 'undefined' || !item?.id) return;
  try {
    const raw = localStorage.getItem(RECENT_KEY);
    const list: RecentlyViewedItem[] = raw ? JSON.parse(raw) : [];
    const next = [item, ...list.filter((x) => x.id !== item.id)].slice(0, 8);
    localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
}

export function getRecentlyViewed(maxItems = 4): RecentlyViewedItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(RECENT_KEY);
    const list: RecentlyViewedItem[] = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list.slice(0, maxItems) : [];
  } catch {
    return [];
  }
}
