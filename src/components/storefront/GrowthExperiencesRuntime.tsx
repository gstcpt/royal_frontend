'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { fetchApi } from '@/lib/api';
import { X, Copy, Check, Cookie, ShieldCheck, SlidersHorizontal, Sparkles, Minus } from 'lucide-react';

const POPUP_STORAGE_KEY = 'royal_welcome_popup_seen_at';
const CONSENT_STORAGE_KEY = 'royal_cookie_consent_v1';
const VISITOR_ID_KEY = 'royal_visitor_id_v1';

function safeGetStorage(key: string): string | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage.getItem(key) : null;
  } catch {
    return null;
  }
}

function safeSetStorage(key: string, val: string): void {
  try {
    if (typeof window !== 'undefined') window.localStorage.setItem(key, val);
  } catch {
    // Ignore storage quota/private mode errors
  }
}

function getOrCreateVisitorId(): string {
  let vid = safeGetStorage(VISITOR_ID_KEY);
  if (!vid) {
    vid = `v_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    safeSetStorage(VISITOR_ID_KEY, vid);
  }
  return vid;
}

export function GrowthExperiencesRuntime() {
  const pathname = usePathname();
  const [popupCfg, setPopupCfg] = useState<any>(null);
  const [consentCfg, setConsentCfg] = useState<any>(null);
  const [showPopup, setShowPopup] = useState(false);
  const [visitorEmail, setVisitorEmail] = useState('');
  const [copiedPromo, setCopiedPromo] = useState(false);
  const [showConsent, setShowConsent] = useState(false);
  const [consentMinimized, setConsentMinimized] = useState(false);
  const [hasConsentDecision, setHasConsentDecision] = useState(false);
  const [customizeMode, setCustomizeMode] = useState(false);
  const [cats, setCats] = useState({ analytics: false, marketing: false, personalization: false });

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const res: any = await fetchApi('/storefront-cms/public-growth-experiences');
        const data = res?.data ?? res;
        if (!mounted || !data) return;
        const { welcomePopup, consentSettings, seo } = data;
        setPopupCfg(welcomePopup || null);
        setConsentCfg(consentSettings || null);

        // Programmatic JSON-LD (only when explicitly enabled by ROOT)
        if (seo?.programmaticJsonLd?.enabled && typeof document !== 'undefined') {
          const existing = document.getElementById('royal-programmatic-jsonld');
          if (!existing) {
            const script = document.createElement('script');
            script.id = 'royal-programmatic-jsonld';
            script.type = 'application/ld+json';
            script.text = JSON.stringify({
              '@context': 'https://schema.org',
              '@type': 'Store',
              name: 'Royal Électro de Maison',
              url: window.location.origin,
              currenciesAccepted: 'TND',
            });
            document.head.appendChild(script);
          }
        }

        // Optional analytics and marketing stay disabled until a valid consent record exists,
        // UNLESS ROOT disabled the consent banner (or pixel blocking): then no prompt can ever
        // be shown, so trackers are implicitly granted (otherwise Meta Pixel/CAPI never fire).
        const bannerOff =
          consentSettings?.enabled === false ||
          consentSettings?.functions?.blockPixelsUntilConsent === false;
        const deniedConsent = {
          decision: bannerOff ? 'IMPLICIT_BANNER_DISABLED' : 'UNDECIDED',
          categories: {
            essential: true,
            analytics: bannerOff && consentSettings?.functions?.analyticsEnabled !== false,
            marketing: bannerOff && consentSettings?.functions?.marketingPixelsEnabled !== false,
            personalization: bannerOff && consentSettings?.functions?.personalizationEnabled !== false,
          },
          savedAt: 0,
        };
        let consent = deniedConsent;
        let needsPrompt = true;
        const savedRaw = bannerOff ? null : safeGetStorage(CONSENT_STORAGE_KEY);
        if (savedRaw) {
          try {
            const parsed = JSON.parse(savedRaw);
            const expDays = Math.max(
              1,
              Number(consentSettings?.functions?.consentExpiryDays || 180),
            );
            const savedAt = Number(parsed?.savedAt || 0);
            const ageMs = Date.now() - savedAt;
            if (
              Number.isFinite(savedAt) &&
              ageMs >= 0 &&
              ageMs < expDays * 86400000 &&
              parsed?.categories &&
              typeof parsed.categories === 'object'
            ) {
              consent = {
                ...deniedConsent,
                ...parsed,
                categories: {
                  essential: true,
                  analytics: parsed.categories.analytics === true,
                  marketing: parsed.categories.marketing === true,
                  personalization: parsed.categories.personalization === true,
                },
                savedAt,
              };
              setCats({
                analytics: consent.categories.analytics,
                marketing: consent.categories.marketing,
                personalization: consent.categories.personalization,
              });
              setHasConsentDecision(true);
              needsPrompt = false;
            }
          } catch {
            consent = deniedConsent;
          }
        }
        if (typeof window !== 'undefined') {
          (window as any).__royalConsent = consent;
          window.dispatchEvent(new CustomEvent('royal-consent-updated', { detail: consent }));
        }
        if (consentSettings?.enabled && needsPrompt) {
          setShowConsent(true);
        }

        // 2) First-Visit Welcome Popup check (only when explicitly enabled by ROOT)
        if (welcomePopup?.enabled) {
          const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;
          const allowDevice = isMobile
            ? welcomePopup?.behavior?.showOnMobile !== false
            : welcomePopup?.behavior?.showOnDesktop !== false;
          if (allowDevice) {
            const seenAt = Number(safeGetStorage(POPUP_STORAGE_KEY) || 0);
            const freqDays = Number(welcomePopup?.behavior?.frequencyDays || 7);
            if (!seenAt || Date.now() - seenAt > freqDays * 86400000) {
              const delayMs = Math.max(0, Number(welcomePopup?.behavior?.delaySeconds ?? 3)) * 1000;
              setTimeout(() => {
                if (mounted) setShowPopup(true);
              }, delayMs);
            }
          }
        }
      } catch {
        // Silent fallback: never block storefront if config endpoint unavailable
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const closePopup = () => {
    safeSetStorage(POPUP_STORAGE_KEY, String(Date.now()));
    setShowPopup(false);
  };

  const saveConsentDecision = async (
    decision: 'ACCEPT_ALL' | 'REJECT_OPTIONAL' | 'CUSTOM',
    categories: { analytics: boolean; marketing: boolean; personalization: boolean },
  ) => {
    const previousCategories =
      typeof window !== 'undefined'
        ? (window as any).__royalConsent?.categories
        : undefined;
    const payload = {
      visitorId: getOrCreateVisitorId(),
      decision,
      categories: { essential: true, ...categories },
      locale: (typeof document !== 'undefined' && document.documentElement?.lang) || 'fr',
      pagePath: pathname || '/',
      deviceType: typeof window !== 'undefined' && window.innerWidth < 768 ? 'mobile' : 'desktop',
      savedAt: Date.now(),
    };
    safeSetStorage(CONSENT_STORAGE_KEY, JSON.stringify(payload));
    if (typeof window !== 'undefined') {
      (window as any).__royalConsent = payload;
      window.dispatchEvent(new CustomEvent('royal-consent-updated', { detail: payload }));
    }
    setHasConsentDecision(true);
    setConsentMinimized(false);
    setShowConsent(false);
    try {
      await fetchApi('/storefront-cms/public-consent-log', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    } catch {
      // Non-blocking telemetry
    }
    if (
      typeof window !== 'undefined' &&
      ((previousCategories?.analytics === true && !payload.categories.analytics) ||
        (previousCategories?.marketing === true && !payload.categories.marketing))
    ) {
      window.location.reload();
    }
  };

  const isSplitPopup = popupCfg?.style?.layout === 'split' && Boolean(popupCfg?.content?.imageUrl);
  const isFloatingPopup = popupCfg?.style?.position === 'bottom-right';

  const consentCard = showConsent && !consentMinimized && consentCfg?.enabled && (
    <div
      className="fixed z-50 bottom-0 inset-x-0 w-full p-4 sm:px-6 sm:py-5 shadow-2xl border border-[#E6E1D6] rounded-t-2xl"
      style={{
        backgroundColor: consentCfg?.style?.bgColor || '#FFFFFF',
        color: consentCfg?.style?.textColor || '#111827',
        borderTopLeftRadius: `${Number(consentCfg?.style?.borderRadiusPx || 20)}px`,
        borderTopRightRadius: `${Number(consentCfg?.style?.borderRadiusPx || 20)}px`,
      }}
    >
      <div className="mx-auto max-w-7xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <Cookie className="w-5 h-5 shrink-0 mt-0.5" style={{ color: consentCfg?.style?.accentColor || '#C59B27' }} />
            <div className="space-y-1.5">
              <h3 className="text-sm font-extrabold">{consentCfg?.content?.title}</h3>
              <p className="text-[11px] opacity-80 leading-relaxed">
                {consentCfg?.content?.description}{' '}
                {consentCfg?.content?.privacyPolicyUrl && (
                  <Link href={consentCfg.content.privacyPolicyUrl} className="underline font-semibold">
                    Politique de confidentialité
                  </Link>
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setConsentMinimized(true)}
            aria-label="Réduire la bannière de consentement"
            title="Réduire"
            className="shrink-0 p-2 rounded-full border border-neutral-200 text-neutral-700 hover:bg-neutral-50 cursor-pointer"
          >
            <Minus className="w-4 h-4" />
          </button>
        </div>

      {customizeMode && (
        <div className="mt-3 pt-3 border-t border-neutral-200 space-y-2 text-xs">
          <div className="flex items-center justify-between text-neutral-500">
            <span className="flex items-center gap-1.5 font-semibold">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              Cookies nécessaires
            </span>
            <span className="text-[10px] font-bold uppercase">Toujours actifs</span>
          </div>
          {consentCfg?.functions?.analyticsEnabled !== false && (
            <label className="flex items-center justify-between cursor-pointer">
              <span className="font-semibold">Analytique &amp; Audience</span>
              <input
                type="checkbox"
                checked={cats.analytics}
                onChange={(e) => setCats((c) => ({ ...c, analytics: e.target.checked }))}
              />
            </label>
          )}
          {consentCfg?.functions?.marketingPixelsEnabled !== false && (
            <label className="flex items-center justify-between cursor-pointer">
              <span className="font-semibold">Marketing &amp; Pixels</span>
              <input
                type="checkbox"
                checked={cats.marketing}
                onChange={(e) => setCats((c) => ({ ...c, marketing: e.target.checked }))}
              />
            </label>
          )}
          {consentCfg?.functions?.personalizationEnabled !== false && (
            <label className="flex items-center justify-between cursor-pointer">
              <span className="font-semibold">Personnalisation</span>
              <input
                type="checkbox"
                checked={cats.personalization}
                onChange={(e) => setCats((c) => ({ ...c, personalization: e.target.checked }))}
              />
            </label>
          )}
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() =>
            saveConsentDecision('ACCEPT_ALL', { analytics: true, marketing: true, personalization: true })
          }
          className="flex-1 py-2 px-3 rounded-xl text-xs font-bold text-white cursor-pointer"
          style={{ backgroundColor: consentCfg?.style?.accentColor || '#C59B27' }}
        >
          {consentCfg?.content?.acceptAllLabel || 'Tout accepter'}
        </button>
        <button
          type="button"
          onClick={() =>
            saveConsentDecision('REJECT_OPTIONAL', { analytics: false, marketing: false, personalization: false })
          }
          className="py-2 px-3 rounded-xl border border-neutral-200 text-xs font-bold hover:bg-neutral-50 cursor-pointer"
        >
          {consentCfg?.content?.rejectAllLabel || 'Refuser'}
        </button>
        {customizeMode ? (
          <button
            type="button"
            onClick={() => saveConsentDecision('CUSTOM', cats)}
            className="py-2 px-3 rounded-xl border border-neutral-900 bg-neutral-900 text-white text-xs font-bold cursor-pointer"
          >
            {consentCfg?.content?.saveLabel || 'Enregistrer'}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setCustomizeMode(true)}
            className="inline-flex items-center gap-2 py-2 px-3 rounded-xl border border-neutral-200 text-neutral-700 hover:bg-neutral-50 text-xs font-bold cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            {consentCfg?.content?.customizeLabel || 'Personnaliser'}
          </button>
        )}
      </div>
      </div>
    </div>
  );

  return (
    <>
      {/* First-Visit Welcome Popup (when enabled by ROOT) */}
      {showPopup && popupCfg?.enabled && (
        <div
          className={
            isFloatingPopup
              ? 'fixed bottom-4 right-4 z-50 w-[calc(100%-2rem)] max-w-md'
              : `fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 ${
                  popupCfg?.style?.overlayBlur !== false ? 'backdrop-blur-xs' : ''
                }`
          }
          role="dialog"
          aria-modal={!isFloatingPopup}
        >
          <div
            className={`relative w-full shadow-2xl border border-[#E6E1D6] overflow-hidden ${
              isSplitPopup ? 'grid grid-cols-1 sm:grid-cols-2' : 'p-6 sm:p-8'
            }`}
            style={{
              maxWidth: `${Number(popupCfg?.style?.maxWidthPx || 520)}px`,
              backgroundColor: popupCfg?.style?.bgColor || '#FFFFFF',
              color: popupCfg?.style?.textColor || '#111827',
              borderRadius: `${Number(popupCfg?.style?.borderRadiusPx || 24)}px`,
            }}
          >
            <button
              type="button"
              onClick={closePopup}
              aria-label="Fermer"
              className="absolute top-3.5 right-3.5 z-10 w-8 h-8 rounded-full border border-neutral-200 bg-white/90 text-neutral-700 flex items-center justify-center hover:bg-neutral-100 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            {isSplitPopup && (
              <div className="h-44 sm:h-full bg-neutral-100">
                <img
                  src={popupCfg.content.imageUrl}
                  alt={popupCfg?.content?.title || 'Royal Électro'}
                  className="w-full h-full object-cover"
                />
              </div>
            )}

            <div className={isSplitPopup ? 'p-6' : ''}>
              {popupCfg?.content?.badge && (
                <span
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider mb-3"
                  style={{
                    backgroundColor: `${popupCfg?.style?.accentColor || '#C59B27'}20`,
                    color: popupCfg?.style?.accentColor || '#C59B27',
                  }}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  {popupCfg.content.badge}
                </span>
              )}

              <h2 className="text-xl sm:text-2xl font-black tracking-tight">{popupCfg?.content?.title}</h2>
              {popupCfg?.content?.subtitle && (
                <p className="text-xs sm:text-sm opacity-80 mt-2 leading-relaxed">{popupCfg.content.subtitle}</p>
              )}

              {popupCfg?.content?.promoCode && (
                <div className="mt-4 flex items-center justify-between gap-2 px-4 py-2.5 rounded-xl bg-[#FBF9F4] border border-dashed border-[#C59B27]">
                  <span className="font-mono text-sm font-black tracking-widest text-neutral-900">
                    {popupCfg.content.promoCode}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(popupCfg.content.promoCode);
                      setCopiedPromo(true);
                      setTimeout(() => setCopiedPromo(false), 2000);
                    }}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#C59B27] cursor-pointer"
                  >
                    {copiedPromo ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedPromo ? 'Copié' : 'Copier'}</span>
                  </button>
                </div>
              )}

              {popupCfg?.behavior?.collectEmail && (
                <input
                  type="email"
                  value={visitorEmail}
                  onChange={(e) => setVisitorEmail(e.target.value)}
                  placeholder="Votre adresse e-mail..."
                  className="mt-3 w-full rounded-xl border border-neutral-200 px-3.5 py-2.5 text-xs text-neutral-900 bg-white"
                />
              )}

              <div className="mt-5 flex items-center gap-3">
                <Link
                  href={popupCfg?.content?.ctaHref || '/articles'}
                  onClick={closePopup}
                  className="flex-1 py-3 px-5 rounded-full text-center text-xs font-extrabold uppercase tracking-wider text-white shadow-md transition"
                  style={{ backgroundColor: popupCfg?.style?.accentColor || '#C59B27' }}
                >
                  {popupCfg?.content?.ctaLabel || 'Découvrir'}
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Cookie Consent Banner (when enabled by ROOT) */}
      {consentCard}
      {consentCfg?.enabled && (consentMinimized || hasConsentDecision) && (!showConsent || consentMinimized) && (
        <button
          type="button"
          onClick={() => {
            setCustomizeMode(true);
            setConsentMinimized(false);
            setShowConsent(true);
          }}
          aria-label="Ouvrir les préférences de cookies"
          className="fixed bottom-3 left-3 z-50 inline-flex items-center gap-2 rounded-full border border-[#E6E1D6] bg-white px-4 py-2.5 text-xs font-bold text-neutral-800 shadow-lg hover:bg-[#FBF9F4] cursor-pointer"
        >
          <Cookie className="w-4 h-4 text-[#C59B27]" />
          Cookies
        </button>
      )}
    </>
  );
}
