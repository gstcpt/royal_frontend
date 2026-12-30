'use client';

import React, { useEffect, useState } from 'react';
import { fetchApi } from '@/lib/api';
import { Toggle } from '@/components/ui/toggle';
import { GuideInfoButton, ViewGuideModal } from '@/components/ui/view-guide-modal';
import {
  Rocket,
  Megaphone,
  Search,
  Save,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  CreditCard,
  Code2,
} from 'lucide-react';

type GrowthHubConfig = {
  marketing: {
    smartUpsellBundles: { enabled: boolean; maxItems: number; bundleDiscountPct: number; title: string };
    installmentEstimator: { enabled: boolean; months: number; minOrderTnd: number; label: string };
  };
  seo: {
    programmaticJsonLd: { enabled: boolean; includeOffers: boolean; includeAggregateRating: boolean; includeBreadcrumbs: boolean };
  };
  ux: {
    miniCartDrawer: { enabled: boolean; freeShippingThresholdTnd: number };
    mobileTopSearch: { enabled: boolean; placeholder: string };
    recentlyViewedStrip: { enabled: boolean; maxItems: number; title: string };
    whatsappQuickOrder: { enabled: boolean; phoneNumber: string; buttonLabel: string; messageTemplate: string };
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
  };
};

const DEFAULT_CFG: GrowthHubConfig = {
  marketing: {
    smartUpsellBundles: { enabled: false, maxItems: 3, bundleDiscountPct: 5, title: 'Complétez votre équipement' },
    installmentEstimator: { enabled: false, months: 3, minOrderTnd: 150, label: 'Paiement en 3x sans frais' },
  },
  seo: {
    programmaticJsonLd: { enabled: false, includeOffers: true, includeAggregateRating: true, includeBreadcrumbs: true },
  },
  ux: {
    miniCartDrawer: { enabled: true, freeShippingThresholdTnd: 499 },
    mobileTopSearch: { enabled: true, placeholder: 'Rechercher un article, SKU...' },
    recentlyViewedStrip: { enabled: true, maxItems: 4, title: 'Récemment consultés' },
    whatsappQuickOrder: {
      enabled: true,
      phoneNumber: '+21648091914',
      buttonLabel: 'Commander / Question via WhatsApp',
      messageTemplate: 'Bonjour Royal, je suis intéressé par : {name} (SKU: {sku}) - {variant} à {price}',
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
  },
};

export default function RootGrowthHubPage() {
  const [tab, setTab] = useState<'marketing' | 'seo' | 'ux'>('marketing');
  const [cfg, setCfg] = useState<GrowthHubConfig>(DEFAULT_CFG);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);
  const [guideStep, setGuideStep] = useState(0);

  useEffect(() => {
    (async () => {
      try {
        const res: any = await fetchApi('/storefront-cms/sys-config/growthHub');
        const val = res?.data?.value ?? res?.value;
        if (val && typeof val === 'object') {
          setCfg({
            marketing: {
              smartUpsellBundles: { ...DEFAULT_CFG.marketing.smartUpsellBundles, ...(val.marketing?.smartUpsellBundles || {}) },
              installmentEstimator: { ...DEFAULT_CFG.marketing.installmentEstimator, ...(val.marketing?.installmentEstimator || {}) },
            },
            seo: {
              programmaticJsonLd: { ...DEFAULT_CFG.seo.programmaticJsonLd, ...(val.seo?.programmaticJsonLd || {}) },
            },
            ux: { ...DEFAULT_CFG.ux, ...(val.ux || {}) },
          });
        }
      } catch {
        setToast({ type: 'err', msg: 'Impossible de charger la configuration Growth Hub (ROOT).' });
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const handleSave = async () => {
    setSaving(true);
    setToast(null);
    try {
      await fetchApi('/storefront-cms/sys-config/growthHub', {
        method: 'PUT',
        body: JSON.stringify({ value: cfg }),
      });
      setToast({ type: 'ok', msg: 'Configuration enregistrée avec succès.' });
    } catch {
      setToast({ type: 'err', msg: 'Échec de l’enregistrement (réservé à ROOT).' });
    } finally {
      setSaving(false);
    }
  };

  const countActive = (obj: Record<string, { enabled?: boolean }>) =>
    Object.values(obj).filter((v) => Boolean(v?.enabled)).length;

  return (
    <div className="space-y-6 pb-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white border border-[#E6E1D6] rounded-2xl p-5 shadow-xs">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-xl bg-[#FBF9F4] border border-[#E6E1D6] flex items-center justify-center text-[var(--royal-primary)] shrink-0">
            <Rocket className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-extrabold text-slate-900">Centre Croissance, ERP & SEO (ROOT)</h1>
              <GuideInfoButton onClick={() => setGuideOpen(true)} title="Guide du Centre Croissance" />
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Tous les modules avancés sont désactivés (OFF) par défaut. Configurez et activez chaque fonctionnalité selon votre stratégie.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleSave}
          disabled={saving || loading}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--royal-primary)] hover:bg-[var(--royal-primary-hover)] text-[var(--royal-primary-text)] text-xs font-bold shadow-sm transition cursor-pointer disabled:opacity-50"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? 'Enregistrement...' : 'Enregistrer'}</span>
        </button>
      </div>

      {toast && (
        <div
          className={`flex items-center gap-2.5 px-4 py-3 rounded-xl border text-xs font-semibold ${
            toast.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          {toast.type === 'ok' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
          <span>{toast.msg}</span>
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 bg-white border border-[#E6E1D6] rounded-2xl p-2">
        <button
          type="button"
          onClick={() => setTab('marketing')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition cursor-pointer ${
            tab === 'marketing'
              ? 'bg-[var(--royal-primary)] text-[var(--royal-primary-text)] shadow-xs'
              : 'text-slate-600 hover:bg-[#FBF9F4]'
          }`}
        >
          <Megaphone className="w-4 h-4" />
          <span>Marketing & Conversion</span>
          <span className="px-1.5 py-0.5 rounded-md bg-black/10 text-[10px]">
            {countActive(cfg.marketing)}/{Object.keys(cfg.marketing).length} ON
          </span>
        </button>
        <button
          type="button"
          onClick={() => setTab('seo')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition cursor-pointer ${
            tab === 'seo'
              ? 'bg-[var(--royal-primary)] text-[var(--royal-primary-text)] shadow-xs'
              : 'text-slate-600 hover:bg-[#FBF9F4]'
          }`}
        >
          <Search className="w-4 h-4" />
          <span>SEO & Données Structurées</span>
          <span className="px-1.5 py-0.5 rounded-md bg-black/10 text-[10px]">
            {countActive(cfg.seo)}/{Object.keys(cfg.seo).length} ON
          </span>
        </button>
        <button
          type="button"
          onClick={() => setTab('ux')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition cursor-pointer ${
            tab === 'ux'
              ? 'bg-[var(--royal-primary)] text-[var(--royal-primary-text)] shadow-xs'
              : 'text-slate-600 hover:bg-[#FBF9F4]'
          }`}
        >
          <Sparkles className="w-4 h-4" />
          <span>Expérience UX (Vitrine & Dashboard)</span>
          <span className="px-1.5 py-0.5 rounded-md bg-black/10 text-[10px]">
            {countActive(cfg.ux)}/{Object.keys(cfg.ux).length} ON
          </span>
        </button>
      </div>

      {/* MARKETING TAB */}
      {tab === 'marketing' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* 1. Smart Upsell & Bundles */}
          <div className="bg-white border border-[#E6E1D6] rounded-2xl p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Sparkles className="w-4 h-4 text-[var(--royal-primary)]" />
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Upsell & Bundles Intelligents</h3>
                  <p className="text-[11px] text-slate-500">Suggérer des packs complémentaires (+15% à +25% panier moyen).</p>
                </div>
              </div>
              <Toggle
                compact
                size="sm"
                checked={cfg.marketing.smartUpsellBundles.enabled}
                onChange={(v) =>
                  setCfg((p) => ({
                    ...p,
                    marketing: { ...p.marketing, smartUpsellBundles: { ...p.marketing.smartUpsellBundles, enabled: v } },
                  }))
                }
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="sm:col-span-3">
                <label className="block font-semibold text-slate-700 mb-1">Titre du bloc</label>
                <input
                  type="text"
                  value={cfg.marketing.smartUpsellBundles.title}
                  onChange={(e) =>
                    setCfg((p) => ({
                      ...p,
                      marketing: { ...p.marketing, smartUpsellBundles: { ...p.marketing.smartUpsellBundles, title: e.target.value } },
                    }))
                  }
                  className="w-full rounded-xl border border-[#E6E1D6] px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Remise Bundle (%)</label>
                <input
                  type="number"
                  min={0}
                  max={50}
                  value={cfg.marketing.smartUpsellBundles.bundleDiscountPct}
                  onChange={(e) =>
                    setCfg((p) => ({
                      ...p,
                      marketing: {
                        ...p.marketing,
                        smartUpsellBundles: { ...p.marketing.smartUpsellBundles, bundleDiscountPct: Number(e.target.value) || 0 },
                      },
                    }))
                  }
                  className="w-full rounded-xl border border-[#E6E1D6] px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Articles max</label>
                <input
                  type="number"
                  min={1}
                  max={6}
                  value={cfg.marketing.smartUpsellBundles.maxItems}
                  onChange={(e) =>
                    setCfg((p) => ({
                      ...p,
                      marketing: {
                        ...p.marketing,
                        smartUpsellBundles: { ...p.marketing.smartUpsellBundles, maxItems: Number(e.target.value) || 1 },
                      },
                    }))
                  }
                  className="w-full rounded-xl border border-[#E6E1D6] px-3 py-2 text-xs"
                />
              </div>
            </div>
          </div>

          {/* 2. Installment Estimator */}
          <div className="bg-white border border-[#E6E1D6] rounded-2xl p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <CreditCard className="w-4 h-4 text-[var(--royal-primary)]" />
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Simulateur Paiement Échelonné (3x)</h3>
                  <p className="text-[11px] text-slate-500">Afficher la mensualité estimée sur les appareils gros électroménager.</p>
                </div>
              </div>
              <Toggle
                compact
                size="sm"
                checked={cfg.marketing.installmentEstimator.enabled}
                onChange={(v) =>
                  setCfg((p) => ({
                    ...p,
                    marketing: { ...p.marketing, installmentEstimator: { ...p.marketing.installmentEstimator, enabled: v } },
                  }))
                }
              />
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Nombre de mensualités</label>
                <input
                  type="number"
                  min={2}
                  max={12}
                  value={cfg.marketing.installmentEstimator.months}
                  onChange={(e) =>
                    setCfg((p) => ({
                      ...p,
                      marketing: {
                        ...p.marketing,
                        installmentEstimator: { ...p.marketing.installmentEstimator, months: Number(e.target.value) || 3 },
                      },
                    }))
                  }
                  className="w-full rounded-xl border border-[#E6E1D6] px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Seuil minimum (TND)</label>
                <input
                  type="number"
                  min={0}
                  value={cfg.marketing.installmentEstimator.minOrderTnd}
                  onChange={(e) =>
                    setCfg((p) => ({
                      ...p,
                      marketing: {
                        ...p.marketing,
                        installmentEstimator: { ...p.marketing.installmentEstimator, minOrderTnd: Number(e.target.value) || 0 },
                      },
                    }))
                  }
                  className="w-full rounded-xl border border-[#E6E1D6] px-3 py-2 text-xs"
                />
              </div>
              <div className="col-span-2">
                <label className="block font-semibold text-slate-700 mb-1">Libellé affiché</label>
                <input
                  type="text"
                  value={cfg.marketing.installmentEstimator.label}
                  onChange={(e) =>
                    setCfg((p) => ({
                      ...p,
                      marketing: {
                        ...p.marketing,
                        installmentEstimator: { ...p.marketing.installmentEstimator, label: e.target.value },
                      },
                    }))
                  }
                  className="w-full rounded-xl border border-[#E6E1D6] px-3 py-2 text-xs"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* UX EXPERIENCE TAB */}
      {tab === 'ux' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-white border border-[#E6E1D6] rounded-2xl p-5 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">1. Mini-Panier Latéral (Slide-Over Drawer)</h3>
                <p className="text-[11px] text-slate-500">Ouvre un tiroir latéral avec barre livraison gratuite après chaque ajout au panier.</p>
              </div>
              <Toggle
                compact
                size="sm"
                checked={cfg.ux.miniCartDrawer.enabled}
                onChange={(v) => setCfg((p) => ({ ...p, ux: { ...p.ux, miniCartDrawer: { ...p.ux.miniCartDrawer, enabled: v } } }))}
              />
            </div>
            <div className="text-xs">
              <label className="block font-semibold text-slate-700 mb-1">Seuil livraison gratuite (TND)</label>
              <input
                type="number"
                min={0}
                value={cfg.ux.miniCartDrawer.freeShippingThresholdTnd}
                onChange={(e) => setCfg((p) => ({ ...p, ux: { ...p.ux, miniCartDrawer: { ...p.ux.miniCartDrawer, freeShippingThresholdTnd: Number(e.target.value) || 0 } } }))}
                className="w-full rounded-xl border border-[#E6E1D6] px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div className="bg-white border border-[#E6E1D6] rounded-2xl p-5 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">2. Recherche Rapide Barre Mobile</h3>
                <p className="text-[11px] text-slate-500">Icône recherche 1-tap dans la barre supérieure mobile (&lt; 640px) avec suggestions SKU/Catégories.</p>
              </div>
              <Toggle
                compact
                size="sm"
                checked={cfg.ux.mobileTopSearch.enabled}
                onChange={(v) => setCfg((p) => ({ ...p, ux: { ...p.ux, mobileTopSearch: { ...p.ux.mobileTopSearch, enabled: v } } }))}
              />
            </div>
            <div className="text-xs">
              <label className="block font-semibold text-slate-700 mb-1">Placeholder mobile</label>
              <input
                type="text"
                value={cfg.ux.mobileTopSearch.placeholder}
                onChange={(e) => setCfg((p) => ({ ...p, ux: { ...p.ux, mobileTopSearch: { ...p.ux.mobileTopSearch, placeholder: e.target.value } } }))}
                className="w-full rounded-xl border border-[#E6E1D6] px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div className="bg-white border border-[#E6E1D6] rounded-2xl p-5 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">3. Bandeau « Récemment Consultés »</h3>
                <p className="text-[11px] text-slate-500">Affiche les derniers articles vus sur /articles et /cart.</p>
              </div>
              <Toggle
                compact
                size="sm"
                checked={cfg.ux.recentlyViewedStrip.enabled}
                onChange={(v) => setCfg((p) => ({ ...p, ux: { ...p.ux, recentlyViewedStrip: { ...p.ux.recentlyViewedStrip, enabled: v } } }))}
              />
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Titre</label>
                <input
                  type="text"
                  value={cfg.ux.recentlyViewedStrip.title}
                  onChange={(e) => setCfg((p) => ({ ...p, ux: { ...p.ux, recentlyViewedStrip: { ...p.ux.recentlyViewedStrip, title: e.target.value } } }))}
                  className="w-full rounded-xl border border-[#E6E1D6] px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Max articles</label>
                <input
                  type="number"
                  min={2}
                  max={8}
                  value={cfg.ux.recentlyViewedStrip.maxItems}
                  onChange={(e) => setCfg((p) => ({ ...p, ux: { ...p.ux, recentlyViewedStrip: { ...p.ux.recentlyViewedStrip, maxItems: Number(e.target.value) || 4 } } }))}
                  className="w-full rounded-xl border border-[#E6E1D6] px-3 py-2 text-xs"
                />
              </div>
            </div>
          </div>

          <div className="bg-white border border-[#E6E1D6] rounded-2xl p-5 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">4. Bouton Commande / Question WhatsApp 1-Clic</h3>
                <p className="text-[11px] text-slate-500">Bouton pré-rempli (nom, SKU, variante, prix) sur chaque fiche article.</p>
              </div>
              <Toggle
                compact
                size="sm"
                checked={cfg.ux.whatsappQuickOrder.enabled}
                onChange={(v) => setCfg((p) => ({ ...p, ux: { ...p.ux, whatsappQuickOrder: { ...p.ux.whatsappQuickOrder, enabled: v } } }))}
              />
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Numéro WhatsApp</label>
                <input
                  type="text"
                  value={cfg.ux.whatsappQuickOrder.phoneNumber}
                  onChange={(e) => setCfg((p) => ({ ...p, ux: { ...p.ux, whatsappQuickOrder: { ...p.ux.whatsappQuickOrder, phoneNumber: e.target.value } } }))}
                  className="w-full rounded-xl border border-[#E6E1D6] px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Libellé du bouton</label>
                <input
                  type="text"
                  value={cfg.ux.whatsappQuickOrder.buttonLabel}
                  onChange={(e) => setCfg((p) => ({ ...p, ux: { ...p.ux, whatsappQuickOrder: { ...p.ux.whatsappQuickOrder, buttonLabel: e.target.value } } }))}
                  className="w-full rounded-xl border border-[#E6E1D6] px-3 py-2 text-xs"
                />
              </div>
              <div className="col-span-2">
                <label className="block font-semibold text-slate-700 mb-1">Modèle message ({'{name}'}, {'{sku}'}, {'{variant}'}, {'{price}'})</label>
                <input
                  type="text"
                  value={cfg.ux.whatsappQuickOrder.messageTemplate}
                  onChange={(e) => setCfg((p) => ({ ...p, ux: { ...p.ux, whatsappQuickOrder: { ...p.ux.whatsappQuickOrder, messageTemplate: e.target.value } } }))}
                  className="w-full rounded-xl border border-[#E6E1D6] px-3 py-2 text-xs"
                />
              </div>
            </div>
          </div>

          <div className="bg-white border border-[#E6E1D6] rounded-2xl p-5 flex items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">5. Palette de Commandes Globale Dashboard (Ctrl+K)</h3>
              <p className="text-[11px] text-slate-500">Recherche instantanée commandes, clients, SKU et vues depuis la barre du haut.</p>
            </div>
            <Toggle
              compact
              size="sm"
              checked={cfg.ux.dashboardCommandPalette.enabled}
              onChange={(v) => setCfg((p) => ({ ...p, ux: { ...p.ux, dashboardCommandPalette: { enabled: v } } }))}
            />
          </div>

          <div className="bg-white border border-[#E6E1D6] rounded-2xl p-5 flex items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">6. Progression Statut 1-Clic & Print (/dashboard/orders)</h3>
              <p className="text-[11px] text-slate-500">Boutons rapides Confirmer → Préparer → Expédier → Livrer et aperçu impression.</p>
            </div>
            <Toggle
              compact
              size="sm"
              checked={cfg.ux.ordersQuickProgression.enabled}
              onChange={(v) => setCfg((p) => ({ ...p, ux: { ...p.ux, ordersQuickProgression: { ...p.ux.ordersQuickProgression, enabled: v } } }))}
            />
          </div>

          <div className="bg-white border border-[#E6E1D6] rounded-2xl p-5 flex items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">7. Aperçu Live Split-Screen CMS (Desktop / Mobile)</h3>
              <p className="text-[11px] text-slate-500">Affiche un aperçu iframe côte à côte dans /dashboard/root/storefront/views.</p>
            </div>
            <Toggle
              compact
              size="sm"
              checked={cfg.ux.cmsSplitPreview.enabled}
              onChange={(v) => setCfg((p) => ({ ...p, ux: { ...p.ux, cmsSplitPreview: { ...p.ux.cmsSplitPreview, enabled: v } } }))}
            />
          </div>

          <div className="bg-white border border-[#E6E1D6] rounded-2xl p-5 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">8. Barre Mobile Fixe « Ajouter / Commander » (Fiche Article)</h3>
                <p className="text-[11px] text-slate-500">Barre flottante en bas sur mobile quand le bouton principal sort de l’écran.</p>
              </div>
              <Toggle
                compact
                size="sm"
                checked={cfg.ux.stickyMobileAtcBar?.enabled ?? true}
                onChange={(v) => setCfg((p) => ({ ...p, ux: { ...p.ux, stickyMobileAtcBar: { ...(p.ux.stickyMobileAtcBar || { buttonLabel: 'Ajouter', quickOrderLabel: 'Commander' }), enabled: v } } }))}
              />
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Libellé Panier</label>
                <input
                  type="text"
                  value={cfg.ux.stickyMobileAtcBar?.buttonLabel ?? 'Ajouter'}
                  onChange={(e) => setCfg((p) => ({ ...p, ux: { ...p.ux, stickyMobileAtcBar: { ...(p.ux.stickyMobileAtcBar || { enabled: true, quickOrderLabel: 'Commander' }), buttonLabel: e.target.value } } }))}
                  className="w-full rounded-xl border border-[#E6E1D6] px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Libellé Commande</label>
                <input
                  type="text"
                  value={cfg.ux.stickyMobileAtcBar?.quickOrderLabel ?? 'Commander'}
                  onChange={(e) => setCfg((p) => ({ ...p, ux: { ...p.ux, stickyMobileAtcBar: { ...(p.ux.stickyMobileAtcBar || { enabled: true, buttonLabel: 'Ajouter' }), quickOrderLabel: e.target.value } } }))}
                  className="w-full rounded-xl border border-[#E6E1D6] px-3 py-2 text-xs"
                />
              </div>
            </div>
          </div>

          <div className="bg-white border border-[#E6E1D6] rounded-2xl p-5 flex items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">9. Modale Aperçu Rapide (Quick-View Cartes Produits)</h3>
              <p className="text-[11px] text-slate-500">Bouton œil sur les cartes produits (/, /articles) pour choisir la variante sans quitter la page.</p>
            </div>
            <Toggle
              compact
              size="sm"
              checked={cfg.ux.quickViewModal?.enabled ?? true}
              onChange={(v) => setCfg((p) => ({ ...p, ux: { ...p.ux, quickViewModal: { enabled: v } } }))}
            />
          </div>

          <div className="bg-white border border-[#E6E1D6] rounded-2xl p-5 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">10. Estimateur Frais & Délai par Gouvernorat</h3>
                <p className="text-[11px] text-slate-500">Sélecteur gouvernorat (24 régions) sur /articles/[slug] et /cart avant checkout.</p>
              </div>
              <Toggle
                compact
                size="sm"
                checked={cfg.ux.deliveryFeeEstimator?.enabled ?? true}
                onChange={(v) => setCfg((p) => ({ ...p, ux: { ...p.ux, deliveryFeeEstimator: { ...(p.ux.deliveryFeeEstimator || { defaultFeeTnd: 8, freeThresholdTnd: 499, etaLabel: '24–48h' }), enabled: v } } }))}
              />
            </div>
            <div className="grid grid-cols-3 gap-2 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Frais défaut (TND)</label>
                <input
                  type="number"
                  min={0}
                  value={cfg.ux.deliveryFeeEstimator?.defaultFeeTnd ?? 8}
                  onChange={(e) => setCfg((p) => ({ ...p, ux: { ...p.ux, deliveryFeeEstimator: { ...(p.ux.deliveryFeeEstimator || { enabled: true, freeThresholdTnd: 499, etaLabel: '24–48h' }), defaultFeeTnd: Number(e.target.value) || 0 } } }))}
                  className="w-full rounded-xl border border-[#E6E1D6] px-2.5 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Seuil gratuit</label>
                <input
                  type="number"
                  min={0}
                  value={cfg.ux.deliveryFeeEstimator?.freeThresholdTnd ?? 499}
                  onChange={(e) => setCfg((p) => ({ ...p, ux: { ...p.ux, deliveryFeeEstimator: { ...(p.ux.deliveryFeeEstimator || { enabled: true, defaultFeeTnd: 8, etaLabel: '24–48h' }), freeThresholdTnd: Number(e.target.value) || 0 } } }))}
                  className="w-full rounded-xl border border-[#E6E1D6] px-2.5 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Délai affiché</label>
                <input
                  type="text"
                  value={cfg.ux.deliveryFeeEstimator?.etaLabel ?? '24–48h'}
                  onChange={(e) => setCfg((p) => ({ ...p, ux: { ...p.ux, deliveryFeeEstimator: { ...(p.ux.deliveryFeeEstimator || { enabled: true, defaultFeeTnd: 8, freeThresholdTnd: 499 }), etaLabel: e.target.value } } }))}
                  className="w-full rounded-xl border border-[#E6E1D6] px-2.5 py-2 text-xs"
                />
              </div>
            </div>
          </div>

          <div className="bg-white border border-[#E6E1D6] rounded-2xl p-5 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">11. Alerte Retour en Stock (WhatsApp / Email)</h3>
                <p className="text-[11px] text-slate-500">Remplace le bouton bloqué par « Me prévenir » quand le stock variante est à 0.</p>
              </div>
              <Toggle
                compact
                size="sm"
                checked={cfg.ux.backInStockAlert?.enabled ?? true}
                onChange={(v) => setCfg((p) => ({ ...p, ux: { ...p.ux, backInStockAlert: { ...(p.ux.backInStockAlert || { buttonLabel: 'Me prévenir dès le retour en stock', channel: 'whatsapp_or_email' }), enabled: v } } }))}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Libellé du bouton alerte</label>
              <input
                type="text"
                value={cfg.ux.backInStockAlert?.buttonLabel ?? 'Me prévenir dès le retour en stock'}
                onChange={(e) => setCfg((p) => ({ ...p, ux: { ...p.ux, backInStockAlert: { ...(p.ux.backInStockAlert || { enabled: true, channel: 'whatsapp_or_email' }), buttonLabel: e.target.value } } }))}
                className="w-full rounded-xl border border-[#E6E1D6] px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div className="bg-white border border-[#E6E1D6] rounded-2xl p-5 flex items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">12. Raccourci Impression Rapide (Ctrl+P / Ticket / BL)</h3>
              <p className="text-[11px] text-slate-500">Impression directe ticket POS & BL depuis /dashboard/orders et /dashboard/pos.</p>
            </div>
            <Toggle
              compact
              size="sm"
              checked={cfg.ux.quickPrintShortcuts?.enabled ?? true}
              onChange={(v) => setCfg((p) => ({ ...p, ux: { ...p.ux, quickPrintShortcuts: { ...(p.ux.quickPrintShortcuts || { enableCtrlP: true }), enabled: v } } }))}
            />
          </div>

          <div className="bg-white border border-[#E6E1D6] rounded-2xl p-5 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">13. Badge Alertes Stock Bas & Commandes en Attente (Topbar)</h3>
                <p className="text-[11px] text-slate-500">Cloche temps réel dans la barre du haut Dashboard avec liens directs.</p>
              </div>
              <Toggle
                compact
                size="sm"
                checked={cfg.ux.topbarAlertBadge?.enabled ?? true}
                onChange={(v) => setCfg((p) => ({ ...p, ux: { ...p.ux, topbarAlertBadge: { ...(p.ux.topbarAlertBadge || { lowStockThreshold: 10 }), enabled: v } } }))}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Seuil alerte stock bas (pièces)</label>
              <input
                type="number"
                min={1}
                max={100}
                value={cfg.ux.topbarAlertBadge?.lowStockThreshold ?? 10}
                onChange={(e) => setCfg((p) => ({ ...p, ux: { ...p.ux, topbarAlertBadge: { ...(p.ux.topbarAlertBadge || { enabled: true }), lowStockThreshold: Number(e.target.value) || 10 } } }))}
                className="w-32 rounded-xl border border-[#E6E1D6] px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div className="bg-white border border-[#E6E1D6] rounded-2xl p-5 flex items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">14. Vues & Filtres Enregistrés (Commandes, Articles, Clients)</h3>
              <p className="text-[11px] text-slate-500">Permet aux équipes d’épingler des filtres rapides 1-clic sur les tableaux ERP.</p>
            </div>
            <Toggle
              compact
              size="sm"
              checked={cfg.ux.savedFilterPresets?.enabled ?? true}
              onChange={(v) => setCfg((p) => ({ ...p, ux: { ...p.ux, savedFilterPresets: { enabled: v } } }))}
            />
          </div>
        </div>
      )}

      {/* SEO TAB */}
      {tab === 'seo' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-white border border-[#E6E1D6] rounded-2xl p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Code2 className="w-4 h-4 text-[var(--royal-primary)]" />
                <div>
                  <h3 className="text-sm font-bold text-slate-900">JSON-LD Programmatique Google Shopping</h3>
                  <p className="text-[11px] text-slate-500">Données structurées Product, Offers, Avis & Breadcrumbs pour Google Rich Snippets.</p>
                </div>
              </div>
              <Toggle
                compact
                size="sm"
                checked={cfg.seo.programmaticJsonLd.enabled}
                onChange={(v) =>
                  setCfg((p) => ({
                    ...p,
                    seo: { ...p.seo, programmaticJsonLd: { ...p.seo.programmaticJsonLd, enabled: v } },
                  }))
                }
              />
            </div>
            <div className="flex flex-wrap gap-4 text-xs font-medium text-slate-700">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={cfg.seo.programmaticJsonLd.includeOffers}
                  onChange={(e) =>
                    setCfg((p) => ({
                      ...p,
                      seo: { ...p.seo, programmaticJsonLd: { ...p.seo.programmaticJsonLd, includeOffers: e.target.checked } },
                    }))
                  }
                />
                <span>Offres & Prix TND</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={cfg.seo.programmaticJsonLd.includeAggregateRating}
                  onChange={(e) =>
                    setCfg((p) => ({
                      ...p,
                      seo: { ...p.seo, programmaticJsonLd: { ...p.seo.programmaticJsonLd, includeAggregateRating: e.target.checked } },
                    }))
                  }
                />
                <span>Notes & Avis clients</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={cfg.seo.programmaticJsonLd.includeBreadcrumbs}
                  onChange={(e) =>
                    setCfg((p) => ({
                      ...p,
                      seo: { ...p.seo, programmaticJsonLd: { ...p.seo.programmaticJsonLd, includeBreadcrumbs: e.target.checked } },
                    }))
                  }
                />
                <span>Fil d&apos;Ariane Breadcrumbs</span>
              </label>
            </div>
          </div>
        </div>
      )}

      {/* UX EXPERIENCE TAB */}
      {tab === 'ux' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-white border border-[#E6E1D6] rounded-2xl p-5 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">1. Mini-Panier Latéral (Slide-Over Drawer)</h3>
                <p className="text-[11px] text-slate-500">Ouvre un tiroir latéral avec barre livraison gratuite après chaque ajout au panier.</p>
              </div>
              <Toggle
                compact
                size="sm"
                checked={cfg.ux.miniCartDrawer.enabled}
                onChange={(v) => setCfg((p) => ({ ...p, ux: { ...p.ux, miniCartDrawer: { ...p.ux.miniCartDrawer, enabled: v } } }))}
              />
            </div>
            <div className="text-xs">
              <label className="block font-semibold text-slate-700 mb-1">Seuil livraison gratuite (TND)</label>
              <input
                type="number"
                min={0}
                value={cfg.ux.miniCartDrawer.freeShippingThresholdTnd}
                onChange={(e) => setCfg((p) => ({ ...p, ux: { ...p.ux, miniCartDrawer: { ...p.ux.miniCartDrawer, freeShippingThresholdTnd: Number(e.target.value) || 0 } } }))}
                className="w-full rounded-xl border border-[#E6E1D6] px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div className="bg-white border border-[#E6E1D6] rounded-2xl p-5 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">2. Recherche Rapide Barre Mobile</h3>
                <p className="text-[11px] text-slate-500">Icône recherche 1-tap dans la barre supérieure mobile (&lt; 640px) avec suggestions SKU/Catégories.</p>
              </div>
              <Toggle
                compact
                size="sm"
                checked={cfg.ux.mobileTopSearch.enabled}
                onChange={(v) => setCfg((p) => ({ ...p, ux: { ...p.ux, mobileTopSearch: { ...p.ux.mobileTopSearch, enabled: v } } }))}
              />
            </div>
            <div className="text-xs">
              <label className="block font-semibold text-slate-700 mb-1">Placeholder mobile</label>
              <input
                type="text"
                value={cfg.ux.mobileTopSearch.placeholder}
                onChange={(e) => setCfg((p) => ({ ...p, ux: { ...p.ux, mobileTopSearch: { ...p.ux.mobileTopSearch, placeholder: e.target.value } } }))}
                className="w-full rounded-xl border border-[#E6E1D6] px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div className="bg-white border border-[#E6E1D6] rounded-2xl p-5 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">3. Bandeau « Récemment Consultés »</h3>
                <p className="text-[11px] text-slate-500">Affiche les derniers articles vus sur /articles et /cart.</p>
              </div>
              <Toggle
                compact
                size="sm"
                checked={cfg.ux.recentlyViewedStrip.enabled}
                onChange={(v) => setCfg((p) => ({ ...p, ux: { ...p.ux, recentlyViewedStrip: { ...p.ux.recentlyViewedStrip, enabled: v } } }))}
              />
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Titre</label>
                <input
                  type="text"
                  value={cfg.ux.recentlyViewedStrip.title}
                  onChange={(e) => setCfg((p) => ({ ...p, ux: { ...p.ux, recentlyViewedStrip: { ...p.ux.recentlyViewedStrip, title: e.target.value } } }))}
                  className="w-full rounded-xl border border-[#E6E1D6] px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Max articles</label>
                <input
                  type="number"
                  min={2}
                  max={8}
                  value={cfg.ux.recentlyViewedStrip.maxItems}
                  onChange={(e) => setCfg((p) => ({ ...p, ux: { ...p.ux, recentlyViewedStrip: { ...p.ux.recentlyViewedStrip, maxItems: Number(e.target.value) || 4 } } }))}
                  className="w-full rounded-xl border border-[#E6E1D6] px-3 py-2 text-xs"
                />
              </div>
            </div>
          </div>

          <div className="bg-white border border-[#E6E1D6] rounded-2xl p-5 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">4. Bouton Commande / Question WhatsApp 1-Clic</h3>
                <p className="text-[11px] text-slate-500">Bouton pré-rempli (nom, SKU, variante, prix) sur chaque fiche article.</p>
              </div>
              <Toggle
                compact
                size="sm"
                checked={cfg.ux.whatsappQuickOrder.enabled}
                onChange={(v) => setCfg((p) => ({ ...p, ux: { ...p.ux, whatsappQuickOrder: { ...p.ux.whatsappQuickOrder, enabled: v } } }))}
              />
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Numéro WhatsApp</label>
                <input
                  type="text"
                  value={cfg.ux.whatsappQuickOrder.phoneNumber}
                  onChange={(e) => setCfg((p) => ({ ...p, ux: { ...p.ux, whatsappQuickOrder: { ...p.ux.whatsappQuickOrder, phoneNumber: e.target.value } } }))}
                  className="w-full rounded-xl border border-[#E6E1D6] px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Libellé du bouton</label>
                <input
                  type="text"
                  value={cfg.ux.whatsappQuickOrder.buttonLabel}
                  onChange={(e) => setCfg((p) => ({ ...p, ux: { ...p.ux, whatsappQuickOrder: { ...p.ux.whatsappQuickOrder, buttonLabel: e.target.value } } }))}
                  className="w-full rounded-xl border border-[#E6E1D6] px-3 py-2 text-xs"
                />
              </div>
              <div className="col-span-2">
                <label className="block font-semibold text-slate-700 mb-1">Modèle message ({'{name}'}, {'{sku}'}, {'{variant}'}, {'{price}'})</label>
                <input
                  type="text"
                  value={cfg.ux.whatsappQuickOrder.messageTemplate}
                  onChange={(e) => setCfg((p) => ({ ...p, ux: { ...p.ux, whatsappQuickOrder: { ...p.ux.whatsappQuickOrder, messageTemplate: e.target.value } } }))}
                  className="w-full rounded-xl border border-[#E6E1D6] px-3 py-2 text-xs"
                />
              </div>
            </div>
          </div>

          <div className="bg-white border border-[#E6E1D6] rounded-2xl p-5 flex items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">5. Palette de Commandes Globale Dashboard (Ctrl+K)</h3>
              <p className="text-[11px] text-slate-500">Recherche instantanée commandes, clients, SKU et vues depuis la barre du haut.</p>
            </div>
            <Toggle
              compact
              size="sm"
              checked={cfg.ux.dashboardCommandPalette.enabled}
              onChange={(v) => setCfg((p) => ({ ...p, ux: { ...p.ux, dashboardCommandPalette: { enabled: v } } }))}
            />
          </div>

          <div className="bg-white border border-[#E6E1D6] rounded-2xl p-5 flex items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">6. Progression Statut 1-Clic & Print (/dashboard/orders)</h3>
              <p className="text-[11px] text-slate-500">Boutons rapides Confirmer → Préparer → Expédier → Livrer et aperçu impression.</p>
            </div>
            <Toggle
              compact
              size="sm"
              checked={cfg.ux.ordersQuickProgression.enabled}
              onChange={(v) => setCfg((p) => ({ ...p, ux: { ...p.ux, ordersQuickProgression: { ...p.ux.ordersQuickProgression, enabled: v } } }))}
            />
          </div>

          <div className="bg-white border border-[#E6E1D6] rounded-2xl p-5 flex items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">7. Aperçu Live Split-Screen CMS (Desktop / Mobile)</h3>
              <p className="text-[11px] text-slate-500">Affiche un aperçu iframe côte à côte dans /dashboard/root/storefront/views.</p>
            </div>
            <Toggle
              compact
              size="sm"
              checked={cfg.ux.cmsSplitPreview.enabled}
              onChange={(v) => setCfg((p) => ({ ...p, ux: { ...p.ux, cmsSplitPreview: { ...p.ux.cmsSplitPreview, enabled: v } } }))}
            />
          </div>

          <div className="bg-white border border-[#E6E1D6] rounded-2xl p-5 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">8. Barre Mobile Fixe « Ajouter / Commander » (Fiche Article)</h3>
                <p className="text-[11px] text-slate-500">Barre flottante en bas sur mobile quand le bouton principal sort de l’écran.</p>
              </div>
              <Toggle
                compact
                size="sm"
                checked={cfg.ux.stickyMobileAtcBar?.enabled ?? true}
                onChange={(v) => setCfg((p) => ({ ...p, ux: { ...p.ux, stickyMobileAtcBar: { ...(p.ux.stickyMobileAtcBar || { buttonLabel: 'Ajouter', quickOrderLabel: 'Commander' }), enabled: v } } }))}
              />
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Libellé Panier</label>
                <input
                  type="text"
                  value={cfg.ux.stickyMobileAtcBar?.buttonLabel ?? 'Ajouter'}
                  onChange={(e) => setCfg((p) => ({ ...p, ux: { ...p.ux, stickyMobileAtcBar: { ...(p.ux.stickyMobileAtcBar || { enabled: true, quickOrderLabel: 'Commander' }), buttonLabel: e.target.value } } }))}
                  className="w-full rounded-xl border border-[#E6E1D6] px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Libellé Commande</label>
                <input
                  type="text"
                  value={cfg.ux.stickyMobileAtcBar?.quickOrderLabel ?? 'Commander'}
                  onChange={(e) => setCfg((p) => ({ ...p, ux: { ...p.ux, stickyMobileAtcBar: { ...(p.ux.stickyMobileAtcBar || { enabled: true, buttonLabel: 'Ajouter' }), quickOrderLabel: e.target.value } } }))}
                  className="w-full rounded-xl border border-[#E6E1D6] px-3 py-2 text-xs"
                />
              </div>
            </div>
          </div>

          <div className="bg-white border border-[#E6E1D6] rounded-2xl p-5 flex items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">9. Modale Aperçu Rapide (Quick-View Cartes Produits)</h3>
              <p className="text-[11px] text-slate-500">Bouton œil sur les cartes produits (/, /articles) pour choisir la variante sans quitter la page.</p>
            </div>
            <Toggle
              compact
              size="sm"
              checked={cfg.ux.quickViewModal?.enabled ?? true}
              onChange={(v) => setCfg((p) => ({ ...p, ux: { ...p.ux, quickViewModal: { enabled: v } } }))}
            />
          </div>

          <div className="bg-white border border-[#E6E1D6] rounded-2xl p-5 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">10. Estimateur Frais & Délai par Gouvernorat</h3>
                <p className="text-[11px] text-slate-500">Sélecteur gouvernorat (24 régions) sur /articles/[slug] et /cart avant checkout.</p>
              </div>
              <Toggle
                compact
                size="sm"
                checked={cfg.ux.deliveryFeeEstimator?.enabled ?? true}
                onChange={(v) => setCfg((p) => ({ ...p, ux: { ...p.ux, deliveryFeeEstimator: { ...(p.ux.deliveryFeeEstimator || { defaultFeeTnd: 8, freeThresholdTnd: 499, etaLabel: '24–48h' }), enabled: v } } }))}
              />
            </div>
            <div className="grid grid-cols-3 gap-2 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Frais défaut (TND)</label>
                <input
                  type="number"
                  min={0}
                  value={cfg.ux.deliveryFeeEstimator?.defaultFeeTnd ?? 8}
                  onChange={(e) => setCfg((p) => ({ ...p, ux: { ...p.ux, deliveryFeeEstimator: { ...(p.ux.deliveryFeeEstimator || { enabled: true, freeThresholdTnd: 499, etaLabel: '24–48h' }), defaultFeeTnd: Number(e.target.value) || 0 } } }))}
                  className="w-full rounded-xl border border-[#E6E1D6] px-2.5 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Seuil gratuit</label>
                <input
                  type="number"
                  min={0}
                  value={cfg.ux.deliveryFeeEstimator?.freeThresholdTnd ?? 499}
                  onChange={(e) => setCfg((p) => ({ ...p, ux: { ...p.ux, deliveryFeeEstimator: { ...(p.ux.deliveryFeeEstimator || { enabled: true, defaultFeeTnd: 8, etaLabel: '24–48h' }), freeThresholdTnd: Number(e.target.value) || 0 } } }))}
                  className="w-full rounded-xl border border-[#E6E1D6] px-2.5 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Délai affiché</label>
                <input
                  type="text"
                  value={cfg.ux.deliveryFeeEstimator?.etaLabel ?? '24–48h'}
                  onChange={(e) => setCfg((p) => ({ ...p, ux: { ...p.ux, deliveryFeeEstimator: { ...(p.ux.deliveryFeeEstimator || { enabled: true, defaultFeeTnd: 8, freeThresholdTnd: 499 }), etaLabel: e.target.value } } }))}
                  className="w-full rounded-xl border border-[#E6E1D6] px-2.5 py-2 text-xs"
                />
              </div>
            </div>
          </div>

          <div className="bg-white border border-[#E6E1D6] rounded-2xl p-5 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">11. Alerte Retour en Stock (WhatsApp / Email)</h3>
                <p className="text-[11px] text-slate-500">Remplace le bouton bloqué par « Me prévenir » quand le stock variante est à 0.</p>
              </div>
              <Toggle
                compact
                size="sm"
                checked={cfg.ux.backInStockAlert?.enabled ?? true}
                onChange={(v) => setCfg((p) => ({ ...p, ux: { ...p.ux, backInStockAlert: { ...(p.ux.backInStockAlert || { buttonLabel: 'Me prévenir dès le retour en stock', channel: 'whatsapp_or_email' }), enabled: v } } }))}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Libellé du bouton alerte</label>
              <input
                type="text"
                value={cfg.ux.backInStockAlert?.buttonLabel ?? 'Me prévenir dès le retour en stock'}
                onChange={(e) => setCfg((p) => ({ ...p, ux: { ...p.ux, backInStockAlert: { ...(p.ux.backInStockAlert || { enabled: true, channel: 'whatsapp_or_email' }), buttonLabel: e.target.value } } }))}
                className="w-full rounded-xl border border-[#E6E1D6] px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div className="bg-white border border-[#E6E1D6] rounded-2xl p-5 flex items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">12. Raccourci Impression Rapide (Ctrl+P / Ticket / BL)</h3>
              <p className="text-[11px] text-slate-500">Impression directe ticket POS & BL depuis /dashboard/orders et /dashboard/pos.</p>
            </div>
            <Toggle
              compact
              size="sm"
              checked={cfg.ux.quickPrintShortcuts?.enabled ?? true}
              onChange={(v) => setCfg((p) => ({ ...p, ux: { ...p.ux, quickPrintShortcuts: { ...(p.ux.quickPrintShortcuts || { enableCtrlP: true }), enabled: v } } }))}
            />
          </div>

          <div className="bg-white border border-[#E6E1D6] rounded-2xl p-5 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">13. Badge Alertes Stock Bas & Commandes en Attente (Topbar)</h3>
                <p className="text-[11px] text-slate-500">Cloche temps réel dans la barre du haut Dashboard avec liens directs.</p>
              </div>
              <Toggle
                compact
                size="sm"
                checked={cfg.ux.topbarAlertBadge?.enabled ?? true}
                onChange={(v) => setCfg((p) => ({ ...p, ux: { ...p.ux, topbarAlertBadge: { ...(p.ux.topbarAlertBadge || { lowStockThreshold: 10 }), enabled: v } } }))}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Seuil alerte stock bas (pièces)</label>
              <input
                type="number"
                min={1}
                max={100}
                value={cfg.ux.topbarAlertBadge?.lowStockThreshold ?? 10}
                onChange={(e) => setCfg((p) => ({ ...p, ux: { ...p.ux, topbarAlertBadge: { ...(p.ux.topbarAlertBadge || { enabled: true }), lowStockThreshold: Number(e.target.value) || 10 } } }))}
                className="w-32 rounded-xl border border-[#E6E1D6] px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div className="bg-white border border-[#E6E1D6] rounded-2xl p-5 flex items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">14. Vues & Filtres Enregistrés (Commandes, Articles, Clients)</h3>
              <p className="text-[11px] text-slate-500">Permet aux équipes d’épingler des filtres rapides 1-clic sur les tableaux ERP.</p>
            </div>
            <Toggle
              compact
              size="sm"
              checked={cfg.ux.savedFilterPresets?.enabled ?? true}
              onChange={(v) => setCfg((p) => ({ ...p, ux: { ...p.ux, savedFilterPresets: { enabled: v } } }))}
            />
          </div>
        </div>
      )}

      <ViewGuideModal
        isOpen={guideOpen}
        onClose={() => setGuideOpen(false)}
        title="Guide — Centre Croissance, ERP & SEO (ROOT)"
        subtitle="Activation progressive et sécurisée des leviers de croissance"
        currentIndex={guideStep}
        onStepChange={setGuideStep}
        steps={[
          {
            id: 'off-default',
            number: '01',
            title: 'Principe OFF par défaut',
            description:
              'Chaque module démarre désactivé (OFF) afin de ne jamais perturber la boutique publique ou les opérations ERP avant votre validation.',
            fields: [
              {
                label: 'Activation par module',
                steps: ['Configurez les paramètres du module souhaité.', 'Activez le switch en haut à droite du bloc.', 'Cliquez sur Enregistrer.'],
              },
            ],
          },
          {
            id: 'root-lock',
            number: '02',
            title: 'Accès exclusif ROOT',
            description:
              'Cette vue et ses clés système (sys.growthHub) sont strictement verrouillées au rôle ROOT côté backend et frontend.',
            fields: [],
          },
        ]}
      />
    </div>
  );
}
