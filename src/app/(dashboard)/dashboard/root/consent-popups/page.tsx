'use client';

import React, { useEffect, useState } from 'react';
import { fetchApi } from '@/lib/api';
import { Toggle } from '@/components/ui/toggle';
import { GuideInfoButton, ViewGuideModal } from '@/components/ui/view-guide-modal';
import {
  ShieldCheck,
  Sparkles,
  Cookie,
  BarChart3,
  Save,
  CheckCircle2,
  AlertCircle,
  Download,
  Trash2,
} from 'lucide-react';

type WelcomePopupConfig = {
  enabled: boolean;
  content: {
    badge: string;
    title: string;
    subtitle: string;
    ctaLabel: string;
    ctaHref: string;
    promoCode: string;
    imageUrl: string;
  };
  style: {
    layout: 'centered' | 'split';
    position: 'center' | 'bottom-right';
    maxWidthPx: number;
    bgColor: string;
    textColor: string;
    accentColor: string;
    overlayBlur: boolean;
    borderRadiusPx: number;
  };
  behavior: {
    delaySeconds: number;
    frequencyDays: number;
    showOnMobile: boolean;
    showOnDesktop: boolean;
    collectEmail: boolean;
  };
};

type ConsentSettingsConfig = {
  enabled: boolean;
  content: {
    title: string;
    description: string;
    acceptAllLabel: string;
    rejectAllLabel: string;
    customizeLabel: string;
    saveLabel: string;
    privacyPolicyUrl: string;
  };
  style: {
    position: 'bottom-bar';
    bgColor: string;
    textColor: string;
    accentColor: string;
    borderRadiusPx: number;
    showBackdrop: boolean;
  };
  functions: {
    essentialLocked: boolean;
    analyticsEnabled: boolean;
    marketingPixelsEnabled: boolean;
    personalizationEnabled: boolean;
    blockPixelsUntilConsent: boolean;
    consentExpiryDays: number;
  };
};

type ConsentLogItem = {
  id: string;
  visitorId: string;
  decision: string;
  categories: { essential: boolean; analytics: boolean; marketing: boolean; personalization: boolean };
  locale: string;
  pagePath: string;
  deviceType: string;
  createdAt: string;
};

const DEFAULT_POPUP: WelcomePopupConfig = {
  enabled: false,
  content: {
    badge: 'Offre de Bienvenue',
    title: 'Bienvenue chez Royal Électro',
    subtitle: 'Profitez de votre avantage exclusif sur votre première commande en ligne.',
    ctaLabel: 'Découvrir le catalogue',
    ctaHref: '/articles',
    promoCode: 'ROYAL10',
    imageUrl: '',
  },
  style: {
    layout: 'centered',
    position: 'center',
    maxWidthPx: 520,
    bgColor: '#FFFFFF',
    textColor: '#111827',
    accentColor: '#C59B27',
    overlayBlur: true,
    borderRadiusPx: 24,
  },
  behavior: {
    delaySeconds: 3,
    frequencyDays: 7,
    showOnMobile: true,
    showOnDesktop: true,
    collectEmail: false,
  },
};

const DEFAULT_CONSENT: ConsentSettingsConfig = {
  enabled: true,
  content: {
    title: 'Préférences de confidentialité & Cookies',
    description:
      'Nous utilisons des cookies essentiels au fonctionnement du panier et, avec votre accord, des cookies analytiques et marketing.',
    acceptAllLabel: 'Tout accepter',
    rejectAllLabel: 'Refuser optionnels',
    customizeLabel: 'Personnaliser',
    saveLabel: 'Enregistrer',
    privacyPolicyUrl: '/privacy',
  },
  style: {
    position: 'bottom-bar',
    bgColor: '#FFFFFF',
    textColor: '#111827',
    accentColor: '#C59B27',
    borderRadiusPx: 20,
    showBackdrop: false,
  },
  functions: {
    essentialLocked: true,
    analyticsEnabled: true,
    marketingPixelsEnabled: true,
    personalizationEnabled: true,
    blockPixelsUntilConsent: true,
    consentExpiryDays: 180,
  },
};

export default function RootConsentPopupsPage() {
  const [tab, setTab] = useState<'popup' | 'cookies' | 'analytics'>('popup');
  const [popup, setPopup] = useState<WelcomePopupConfig>(DEFAULT_POPUP);
  const [consent, setConsent] = useState<ConsentSettingsConfig>(DEFAULT_CONSENT);
  const [logs, setLogs] = useState<ConsentLogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);
  const [guideStep, setGuideStep] = useState(0);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [pRes, cRes, lRes]: any[] = await Promise.all([
        fetchApi('/storefront-cms/sys-config/welcomePopup'),
        fetchApi('/storefront-cms/sys-config/consentSettings'),
        fetchApi('/storefront-cms/sys-config/consentLogs'),
      ]);
      const pVal = pRes?.data?.value ?? pRes?.value;
      const cVal = cRes?.data?.value ?? cRes?.value;
      const lVal = lRes?.data?.value ?? lRes?.value;
      if (pVal && typeof pVal === 'object') {
        setPopup({
          enabled: Boolean(pVal.enabled),
          content: { ...DEFAULT_POPUP.content, ...(pVal.content || {}) },
          style: { ...DEFAULT_POPUP.style, ...(pVal.style || {}) },
          behavior: { ...DEFAULT_POPUP.behavior, ...(pVal.behavior || {}) },
        });
      }
      if (cVal && typeof cVal === 'object') {
        setConsent({
          enabled: Boolean(cVal.enabled),
          content: { ...DEFAULT_CONSENT.content, ...(cVal.content || {}) },
          style: { ...DEFAULT_CONSENT.style, ...(cVal.style || {}) },
          functions: { ...DEFAULT_CONSENT.functions, ...(cVal.functions || {}) },
        });
      }
      if (Array.isArray(lVal)) setLogs(lVal);
    } catch {
      setToast({ type: 'err', msg: 'Erreur de chargement (accès ROOT requis).' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleSave = async () => {
    setSaving(true);
    setToast(null);
    try {
      await Promise.all([
        fetchApi('/storefront-cms/sys-config/welcomePopup', {
          method: 'PUT',
          body: JSON.stringify({ value: popup }),
        }),
        fetchApi('/storefront-cms/sys-config/consentSettings', {
          method: 'PUT',
          body: JSON.stringify({ value: consent }),
        }),
      ]);
      setToast({ type: 'ok', msg: 'Configurations Pop-up & Cookies enregistrées.' });
    } catch {
      setToast({ type: 'err', msg: 'Impossible de sauvegarder (réservé à ROOT).' });
    } finally {
      setSaving(false);
    }
  };

  const handleClearLogs = async () => {
    try {
      await fetchApi('/storefront-cms/sys-config/consentLogs', {
        method: 'PUT',
        body: JSON.stringify({ value: [] }),
      });
      setLogs([]);
      setToast({ type: 'ok', msg: 'Journal des consentements vidé.' });
    } catch {
      setToast({ type: 'err', msg: 'Erreur lors de la suppression.' });
    }
  };

  const handleExportCsv = () => {
    const header = 'ID,VisitorID,Decision,Analytics,Marketing,Personalization,Locale,Device,Page,Date\n';
    const rows = logs
      .map((l) =>
        [
          l.id,
          l.visitorId,
          l.decision,
          l.categories?.analytics ? '1' : '0',
          l.categories?.marketing ? '1' : '0',
          l.categories?.personalization ? '1' : '0',
          l.locale,
          l.deviceType,
          `"${String(l.pagePath || '/').replace(/"/g, '""')}"`,
          l.createdAt,
        ].join(','),
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `royal-consent-logs-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const totalLogs = logs.length;
  const acceptAllCount = logs.filter((l) => l.decision === 'ACCEPT_ALL').length;
  const rejectCount = logs.filter((l) => l.decision === 'REJECT_OPTIONAL').length;
  const customCount = logs.filter((l) => l.decision === 'CUSTOM').length;

  return (
    <div className="space-y-6 pb-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white border border-[#E6E1D6] rounded-2xl p-5 shadow-xs">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-xl bg-[#FBF9F4] border border-[#E6E1D6] flex items-center justify-center text-[var(--royal-primary)] shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-extrabold text-slate-900">Pop-up Accueil & Cookies (ROOT)</h1>
              <GuideInfoButton onClick={() => setGuideOpen(true)} title="Guide Pop-up & Consentement" />
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Désactivés par défaut (OFF). Personnalisez le contenu, le style, les fonctions de blocage pixels et consultez les données collectées.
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
          onClick={() => setTab('popup')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition cursor-pointer ${
            tab === 'popup' ? 'bg-[var(--royal-primary)] text-[var(--royal-primary-text)]' : 'text-slate-600 hover:bg-[#FBF9F4]'
          }`}
        >
          <Sparkles className="w-4 h-4" />
          <span>Pop-up 1ère Visite ({popup.enabled ? 'ON' : 'OFF'})</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('cookies')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition cursor-pointer ${
            tab === 'cookies' ? 'bg-[var(--royal-primary)] text-[var(--royal-primary-text)]' : 'text-slate-600 hover:bg-[#FBF9F4]'
          }`}
        >
          <Cookie className="w-4 h-4" />
          <span>Bannière Cookies ({consent.enabled ? 'ON' : 'OFF'})</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('analytics')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition cursor-pointer ${
            tab === 'analytics' ? 'bg-[var(--royal-primary)] text-[var(--royal-primary-text)]' : 'text-slate-600 hover:bg-[#FBF9F4]'
          }`}
        >
          <BarChart3 className="w-4 h-4" />
          <span>Données Collectées ({totalLogs})</span>
        </button>
      </div>

      {/* TAB 1: WELCOME POPUP */}
      {tab === 'popup' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="bg-white border border-[#E6E1D6] rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#E6E1D6] pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Activation & Contenu</h3>
                <p className="text-[11px] text-slate-500">Affiché aux nouveaux visiteurs selon la fréquence choisie.</p>
              </div>
              <Toggle compact size="sm" checked={popup.enabled} onChange={(v) => setPopup((p) => ({ ...p, enabled: v }))} />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Badge</label>
                <input
                  type="text"
                  value={popup.content.badge}
                  onChange={(e) => setPopup((p) => ({ ...p, content: { ...p.content, badge: e.target.value } }))}
                  className="w-full rounded-xl border border-[#E6E1D6] px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Code Promo affiché</label>
                <input
                  type="text"
                  value={popup.content.promoCode}
                  onChange={(e) => setPopup((p) => ({ ...p, content: { ...p.content, promoCode: e.target.value } }))}
                  className="w-full rounded-xl border border-[#E6E1D6] px-3 py-2 font-mono"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-slate-700 mb-1">Titre principal</label>
                <input
                  type="text"
                  value={popup.content.title}
                  onChange={(e) => setPopup((p) => ({ ...p, content: { ...p.content, title: e.target.value } }))}
                  className="w-full rounded-xl border border-[#E6E1D6] px-3 py-2"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-slate-700 mb-1">Description</label>
                <textarea
                  rows={2}
                  value={popup.content.subtitle}
                  onChange={(e) => setPopup((p) => ({ ...p, content: { ...p.content, subtitle: e.target.value } }))}
                  className="w-full rounded-xl border border-[#E6E1D6] px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Texte bouton CTA</label>
                <input
                  type="text"
                  value={popup.content.ctaLabel}
                  onChange={(e) => setPopup((p) => ({ ...p, content: { ...p.content, ctaLabel: e.target.value } }))}
                  className="w-full rounded-xl border border-[#E6E1D6] px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Lien CTA</label>
                <input
                  type="text"
                  value={popup.content.ctaHref}
                  onChange={(e) => setPopup((p) => ({ ...p, content: { ...p.content, ctaHref: e.target.value } }))}
                  className="w-full rounded-xl border border-[#E6E1D6] px-3 py-2"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-slate-700 mb-1">URL Image (optionnelle)</label>
                <input
                  type="text"
                  placeholder="https://... ou /uploads/..."
                  value={popup.content.imageUrl}
                  onChange={(e) => setPopup((p) => ({ ...p, content: { ...p.content, imageUrl: e.target.value } }))}
                  className="w-full rounded-xl border border-[#E6E1D6] px-3 py-2"
                />
              </div>
            </div>
          </div>

          <div className="bg-white border border-[#E6E1D6] rounded-2xl p-5 space-y-4">
            <h3 className="text-sm font-bold text-slate-900 border-b border-[#E6E1D6] pb-3">Style & Comportement</h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Disposition</label>
                <select
                  value={popup.style.layout}
                  onChange={(e) => setPopup((p) => ({ ...p, style: { ...p.style, layout: e.target.value as any } }))}
                  className="w-full rounded-xl border border-[#E6E1D6] px-3 py-2 bg-white"
                >
                  <option value="centered">Centré</option>
                  <option value="split">Split (Image + Texte)</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Position</label>
                <select
                  value={popup.style.position}
                  onChange={(e) => setPopup((p) => ({ ...p, style: { ...p.style, position: e.target.value as any } }))}
                  className="w-full rounded-xl border border-[#E6E1D6] px-3 py-2 bg-white"
                >
                  <option value="center">Modale Centrée</option>
                  <option value="bottom-right">Flottant Bas Droite</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Largeur max (px)</label>
                <input
                  type="number"
                  min={320}
                  max={820}
                  value={popup.style.maxWidthPx}
                  onChange={(e) =>
                    setPopup((p) => ({ ...p, style: { ...p.style, maxWidthPx: Number(e.target.value) || 520 } }))
                  }
                  className="w-full rounded-xl border border-[#E6E1D6] px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Fond</label>
                <input
                  type="color"
                  value={popup.style.bgColor}
                  onChange={(e) => setPopup((p) => ({ ...p, style: { ...p.style, bgColor: e.target.value } }))}
                  className="w-full h-9 rounded-lg border border-[#E6E1D6] cursor-pointer"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Texte</label>
                <input
                  type="color"
                  value={popup.style.textColor}
                  onChange={(e) => setPopup((p) => ({ ...p, style: { ...p.style, textColor: e.target.value } }))}
                  className="w-full h-9 rounded-lg border border-[#E6E1D6] cursor-pointer"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Accent</label>
                <input
                  type="color"
                  value={popup.style.accentColor}
                  onChange={(e) => setPopup((p) => ({ ...p, style: { ...p.style, accentColor: e.target.value } }))}
                  className="w-full h-9 rounded-lg border border-[#E6E1D6] cursor-pointer"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Délai (sec)</label>
                <input
                  type="number"
                  min={0}
                  value={popup.behavior.delaySeconds}
                  onChange={(e) =>
                    setPopup((p) => ({ ...p, behavior: { ...p.behavior, delaySeconds: Number(e.target.value) || 0 } }))
                  }
                  className="w-full rounded-xl border border-[#E6E1D6] px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Fréquence (jours)</label>
                <input
                  type="number"
                  min={1}
                  value={popup.behavior.frequencyDays}
                  onChange={(e) =>
                    setPopup((p) => ({ ...p, behavior: { ...p.behavior, frequencyDays: Number(e.target.value) || 7 } }))
                  }
                  className="w-full rounded-xl border border-[#E6E1D6] px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Rayon (px)</label>
                <input
                  type="number"
                  min={0}
                  max={40}
                  value={popup.style.borderRadiusPx}
                  onChange={(e) =>
                    setPopup((p) => ({ ...p, style: { ...p.style, borderRadiusPx: Number(e.target.value) || 16 } }))
                  }
                  className="w-full rounded-xl border border-[#E6E1D6] px-3 py-2"
                />
              </div>
            </div>
            <div className="flex flex-wrap gap-4 pt-2 text-xs font-medium text-slate-700">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={popup.behavior.showOnMobile}
                  onChange={(e) => setPopup((p) => ({ ...p, behavior: { ...p.behavior, showOnMobile: e.target.checked } }))}
                />
                <span>Afficher sur Mobile</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={popup.behavior.showOnDesktop}
                  onChange={(e) => setPopup((p) => ({ ...p, behavior: { ...p.behavior, showOnDesktop: e.target.checked } }))}
                />
                <span>Afficher sur Desktop</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={popup.style.overlayBlur}
                  onChange={(e) => setPopup((p) => ({ ...p, style: { ...p.style, overlayBlur: e.target.checked } }))}
                />
                <span>Flou arrière-plan</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={popup.behavior.collectEmail}
                  onChange={(e) => setPopup((p) => ({ ...p, behavior: { ...p.behavior, collectEmail: e.target.checked } }))}
                />
                <span>Champ capture e-mail</span>
              </label>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: COOKIES & CONSENT */}
      {tab === 'cookies' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="bg-white border border-[#E6E1D6] rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#E6E1D6] pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Activation & Textes Bannière</h3>
                <p className="text-[11px] text-slate-500">Gestion transparente des préférences cookies sur la boutique.</p>
              </div>
              <Toggle compact size="sm" checked={consent.enabled} onChange={(v) => setConsent((p) => ({ ...p, enabled: v }))} />
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Titre</label>
                <input
                  type="text"
                  value={consent.content.title}
                  onChange={(e) => setConsent((p) => ({ ...p, content: { ...p.content, title: e.target.value } }))}
                  className="w-full rounded-xl border border-[#E6E1D6] px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Description</label>
                <textarea
                  rows={2}
                  value={consent.content.description}
                  onChange={(e) => setConsent((p) => ({ ...p, content: { ...p.content, description: e.target.value } }))}
                  className="w-full rounded-xl border border-[#E6E1D6] px-3 py-2"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Bouton Accepter</label>
                  <input
                    type="text"
                    value={consent.content.acceptAllLabel}
                    onChange={(e) => setConsent((p) => ({ ...p, content: { ...p.content, acceptAllLabel: e.target.value } }))}
                    className="w-full rounded-xl border border-[#E6E1D6] px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Bouton Refuser</label>
                  <input
                    type="text"
                    value={consent.content.rejectAllLabel}
                    onChange={(e) => setConsent((p) => ({ ...p, content: { ...p.content, rejectAllLabel: e.target.value } }))}
                    className="w-full rounded-xl border border-[#E6E1D6] px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Bouton Personnaliser</label>
                  <input
                    type="text"
                    value={consent.content.customizeLabel}
                    onChange={(e) => setConsent((p) => ({ ...p, content: { ...p.content, customizeLabel: e.target.value } }))}
                    className="w-full rounded-xl border border-[#E6E1D6] px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Bouton Enregistrer</label>
                  <input
                    type="text"
                    value={consent.content.saveLabel}
                    onChange={(e) => setConsent((p) => ({ ...p, content: { ...p.content, saveLabel: e.target.value } }))}
                    className="w-full rounded-xl border border-[#E6E1D6] px-3 py-2"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block font-semibold text-slate-700 mb-1">Lien Politique de confidentialité</label>
                  <input
                    type="text"
                    value={consent.content.privacyPolicyUrl}
                    onChange={(e) =>
                      setConsent((p) => ({ ...p, content: { ...p.content, privacyPolicyUrl: e.target.value } }))
                    }
                    className="w-full rounded-xl border border-[#E6E1D6] px-3 py-2"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white border border-[#E6E1D6] rounded-2xl p-5 space-y-4">
            <h3 className="text-sm font-bold text-slate-900 border-b border-[#E6E1D6] pb-3">Style & Fonctions de Consentement</h3>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl border border-[#E6E1D6] bg-[#FBF9F4] px-3 py-2">
                <span className="block font-semibold text-slate-700 mb-1">Position fixe</span>
                <span className="text-slate-600">Bandeau pleine largeur en bas de l’écran</span>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Expiration (jours)</label>
                <input
                  type="number"
                  min={1}
                  value={consent.functions.consentExpiryDays}
                  onChange={(e) =>
                    setConsent((p) => ({
                      ...p,
                      functions: { ...p.functions, consentExpiryDays: Number(e.target.value) || 180 },
                    }))
                  }
                  className="w-full rounded-xl border border-[#E6E1D6] px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Rayon (px)</label>
                <input
                  type="number"
                  min={0}
                  max={40}
                  value={consent.style.borderRadiusPx}
                  onChange={(e) =>
                    setConsent((p) => ({ ...p, style: { ...p.style, borderRadiusPx: Number(e.target.value) || 16 } }))
                  }
                  className="w-full rounded-xl border border-[#E6E1D6] px-3 py-2"
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Fond</label>
                  <input
                    type="color"
                    value={consent.style.bgColor}
                    onChange={(e) => setConsent((p) => ({ ...p, style: { ...p.style, bgColor: e.target.value } }))}
                    className="w-full h-9 rounded-lg border border-[#E6E1D6] cursor-pointer"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Texte</label>
                  <input
                    type="color"
                    value={consent.style.textColor}
                    onChange={(e) => setConsent((p) => ({ ...p, style: { ...p.style, textColor: e.target.value } }))}
                    className="w-full h-9 rounded-lg border border-[#E6E1D6] cursor-pointer"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Accent</label>
                  <input
                    type="color"
                    value={consent.style.accentColor}
                    onChange={(e) => setConsent((p) => ({ ...p, style: { ...p.style, accentColor: e.target.value } }))}
                    className="w-full h-9 rounded-lg border border-[#E6E1D6] cursor-pointer"
                  />
                </div>
              </div>
            </div>
            <div className="space-y-2 pt-2 text-xs font-medium text-slate-700">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={consent.functions.blockPixelsUntilConsent}
                  onChange={(e) =>
                    setConsent((p) => ({
                      ...p,
                      functions: { ...p.functions, blockPixelsUntilConsent: e.target.checked },
                    }))
                  }
                />
                <span>Bloquer les pixels Marketing (Meta/TikTok/GA4) jusqu&apos;au consentement explicite</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={consent.functions.analyticsEnabled}
                  onChange={(e) =>
                    setConsent((p) => ({ ...p, functions: { ...p.functions, analyticsEnabled: e.target.checked } }))
                  }
                />
                <span>Proposer la catégorie Analytique</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={consent.functions.marketingPixelsEnabled}
                  onChange={(e) =>
                    setConsent((p) => ({
                      ...p,
                      functions: { ...p.functions, marketingPixelsEnabled: e.target.checked },
                    }))
                  }
                />
                <span>Proposer la catégorie Marketing & Publicité</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={consent.functions.personalizationEnabled}
                  onChange={(e) =>
                    setConsent((p) => ({
                      ...p,
                      functions: { ...p.functions, personalizationEnabled: e.target.checked },
                    }))
                  }
                />
                <span>Proposer la catégorie Personnalisation</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={consent.style.showBackdrop}
                  onChange={(e) =>
                    setConsent((p) => ({
                      ...p,
                      style: { ...p.style, showBackdrop: e.target.checked },
                    }))
                  }
                />
                <span>Afficher un voile d&apos;arrière-plan (Backdrop)</span>
              </label>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: COLLECTED DATA */}
      {tab === 'analytics' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-white border border-[#E6E1D6] rounded-2xl p-4">
              <div className="text-[11px] font-bold uppercase text-slate-400">Total Décisions</div>
              <div className="text-2xl font-black text-slate-900 mt-1">{totalLogs}</div>
            </div>
            <div className="bg-white border border-[#E6E1D6] rounded-2xl p-4">
              <div className="text-[11px] font-bold uppercase text-emerald-600">Tout Accepté</div>
              <div className="text-2xl font-black text-emerald-700 mt-1">{acceptAllCount}</div>
            </div>
            <div className="bg-white border border-[#E6E1D6] rounded-2xl p-4">
              <div className="text-[11px] font-bold uppercase text-amber-600">Personnalisé</div>
              <div className="text-2xl font-black text-amber-700 mt-1">{customCount}</div>
            </div>
            <div className="bg-white border border-[#E6E1D6] rounded-2xl p-4">
              <div className="text-[11px] font-bold uppercase text-rose-600">Optionnels Refusés</div>
              <div className="text-2xl font-black text-rose-700 mt-1">{rejectCount}</div>
            </div>
          </div>

          <div className="bg-white border border-[#E6E1D6] rounded-2xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900">Journal des Consentements Visiteurs</h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleExportCsv}
                  disabled={logs.length === 0}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#E6E1D6] text-xs font-bold text-slate-700 hover:bg-[#FBF9F4] cursor-pointer disabled:opacity-40"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Exporter CSV</span>
                </button>
                <button
                  type="button"
                  onClick={handleClearLogs}
                  disabled={logs.length === 0}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-rose-200 text-xs font-bold text-rose-700 hover:bg-rose-50 cursor-pointer disabled:opacity-40"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Vider</span>
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E6E1D6] text-slate-500">
                    <th className="py-2 pr-3">Date</th>
                    <th className="py-2 pr-3">Visiteur</th>
                    <th className="py-2 pr-3">Décision</th>
                    <th className="py-2 pr-3">Catégories</th>
                    <th className="py-2 pr-3">Appareil</th>
                    <th className="py-2">Page</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-400">
                        Aucune donnée de consentement enregistrée pour le moment.
                      </td>
                    </tr>
                  ) : (
                    logs.slice(0, 100).map((item) => (
                      <tr key={item.id} className="border-b border-slate-100">
                        <td className="py-2 pr-3 whitespace-nowrap font-mono text-[11px]">
                          {new Date(item.createdAt).toLocaleString('fr-FR')}
                        </td>
                        <td className="py-2 pr-3 font-mono text-[11px]">{item.visitorId}</td>
                        <td className="py-2 pr-3 font-bold">{item.decision}</td>
                        <td className="py-2 pr-3 text-[11px]">
                          {[
                            item.categories?.analytics ? 'Analytics' : null,
                            item.categories?.marketing ? 'Marketing' : null,
                            item.categories?.personalization ? 'Perso' : null,
                          ]
                            .filter(Boolean)
                            .join(', ') || 'Essentiels seuls'}
                        </td>
                        <td className="py-2 pr-3">{item.deviceType}</td>
                        <td className="py-2 truncate max-w-[180px]">{item.pagePath}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      <ViewGuideModal
        isOpen={guideOpen}
        onClose={() => setGuideOpen(false)}
        title="Guide — Pop-up Accueil & Gestionnaire Cookies"
        subtitle="Contrôle complet ROOT (Contenu, Style, Fonctions & Données)"
        currentIndex={guideStep}
        onStepChange={setGuideStep}
        steps={[
          {
            id: 'welcome-popup',
            number: '01',
            title: 'Pop-up 1ère Visite',
            description: 'Restreint par fréquence en jours et personnalisable en couleurs, code promo et ciblage Mobile/Desktop.',
            fields: [],
          },
          {
            id: 'cookie-consent',
            number: '02',
            title: 'Consentement & Pixels',
            description:
              'Quand activé, chaque choix visiteur est journalisé dans Données Collectées et exportable en CSV.',
            fields: [],
          },
        ]}
      />
    </div>
  );
}
