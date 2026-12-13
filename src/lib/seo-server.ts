export interface ServerSeoSnapshot {
  appName: string;
  logoUrl: string;
  faviconUrl: string;
  metaPixelEnabled: boolean;
  metaPixelId: string;
  facebookDomainVerification: string;
  googleSiteVerification: string;
  seoTitle: string;
  seoDescription: string;
  seoKeywords: string;
  canonicalBaseUrl: string;
  robotsIndex: boolean;
  consentBannerBlocking: boolean;
  pixelsConfig?: Record<string, any>;
}

const COLLISION_BACKEND_HOSTS = new Set([
  'royal-backend.vercel.app',
  'royalbackend.vercel.app',
]);

export function resolveServerApiBase(): string {
  const candidates = [
    process.env.INTERNAL_API_URL,
    process.env.BACKEND_INTERNAL_URL,
    process.env.BACKEND_URL,
    process.env.NEXT_PUBLIC_BACKEND_URL,
  ];

  for (const candidate of candidates) {
    if (!candidate) continue;
    const cleaned = candidate.trim().replace(/\/api\/v1\/?$/, '').replace(/\/+$/, '');
    if (!cleaned) continue;
    try {
      const parsed = new URL(cleaned);
      if (COLLISION_BACKEND_HOSTS.has(parsed.hostname.toLowerCase())) {
        continue;
      }
      return `${cleaned}/api/v1`;
    } catch {
      continue;
    }
  }

  return process.env.VERCEL
    ? 'https://royal-electro-backend.vercel.app/api/v1'
    : 'http://localhost:4000/api/v1';
}

export function isValidMetaVerificationToken(raw?: string | null): boolean {
  const s = String(raw || '').trim();
  if (!s) return false;
  return !/^EAA[A-Za-z0-9]{12,}/i.test(s) && s.length <= 96;
}

export function resolveCanonicalOrigin(raw?: string | null): string {
  const cleaned = String(raw || '').trim().replace(/\/+$/, '');
  if (cleaned && /^https?:\/\//i.test(cleaned)) {
    return cleaned;
  }
  const envFront = String(process.env.NEXT_PUBLIC_SITE_URL || process.env.FRONTEND_URL || '').trim().replace(/\/+$/, '');
  if (envFront && /^https?:\/\//i.test(envFront)) {
    return envFront;
  }
  return 'https://royalelectro.tn';
}

const DEFAULT_SEO_SNAPSHOT: ServerSeoSnapshot = {
  appName: 'Royal — Electro de Maison',
  logoUrl: '/images/royal-logo.jpg',
  faviconUrl: '/icon.png',
  metaPixelEnabled: false,
  metaPixelId: '',
  facebookDomainVerification: '',
  googleSiteVerification: '-sVFiqQAIiUhoCkCLkoOVY060WD77TF-eev_zSTzshA',
  seoTitle: 'Royal — Electro de Maison | E-Commerce & Électroménager Tunisie',
  seoDescription:
    'Découvrez notre collection d’électroménager, robots culinaires, cuisson et art de la table en Tunisie. Livraison 24–48h et garantie officielle.',
  seoKeywords: 'électroménager tunisie, cuisine tunisie, airfryer, robot pétrin, royal tunisie',
  canonicalBaseUrl: 'https://royalelectro.tn',
  robotsIndex: true,
  consentBannerBlocking: false,
};

export async function fetchServerSeoSnapshot(): Promise<ServerSeoSnapshot> {
  const apiBase = resolveServerApiBase();
  try {
    const [pixRes, cfgRes, growthRes] = await Promise.all([
      fetch(`${apiBase}/storefront-cms/public-marketing-pixels`, {
        next: { revalidate: 30 },
        signal: AbortSignal.timeout(1500),
      }).catch(() => null),
      fetch(`${apiBase}/storefront-cms/config`, {
        next: { revalidate: 30 },
        signal: AbortSignal.timeout(1500),
      }).catch(() => null),
      fetch(`${apiBase}/storefront-cms/public-growth-experiences`, {
        next: { revalidate: 30 },
        signal: AbortSignal.timeout(1500),
      }).catch(() => null),
    ]);

    const pixJson = pixRes?.ok ? await pixRes.json().catch(() => null) : null;
    const cfgJson = cfgRes?.ok ? await cfgRes.json().catch(() => null) : null;
    const growthJson = growthRes?.ok ? await growthRes.json().catch(() => null) : null;
    const pix = pixJson?.data || pixJson || {};
    const cfg = cfgJson?.data || cfgJson || {};
    const growth = growthJson?.data || growthJson || {};
    const consent = growth?.consentSettings || {};
    const consentBannerBlocking =
      consent?.enabled === true && consent?.functions?.blockPixelsUntilConsent !== false;
    const identity = cfg?.identity || {};

    const rawFbVerify = String(pix.facebookDomainVerification || '').trim();
    const safeFbVerify = isValidMetaVerificationToken(rawFbVerify) ? rawFbVerify : '';

    return {
      appName: String(identity.appName || DEFAULT_SEO_SNAPSHOT.appName),
      logoUrl: String(identity.logoUrl || DEFAULT_SEO_SNAPSHOT.logoUrl),
      faviconUrl: String(identity.faviconUrl || DEFAULT_SEO_SNAPSHOT.faviconUrl),
      metaPixelEnabled: Boolean(pix.metaPixelEnabled),
      metaPixelId: String(pix.metaPixelId || '').trim(),
      facebookDomainVerification: safeFbVerify,
      googleSiteVerification:
        String(pix.googleSiteVerification || '').trim() || DEFAULT_SEO_SNAPSHOT.googleSiteVerification,
      seoTitle: String(pix.seoTitle || '').trim() || DEFAULT_SEO_SNAPSHOT.seoTitle,
      seoDescription: String(pix.seoDescription || '').trim() || DEFAULT_SEO_SNAPSHOT.seoDescription,
      seoKeywords: String(pix.seoKeywords || '').trim() || DEFAULT_SEO_SNAPSHOT.seoKeywords,
      canonicalBaseUrl: resolveCanonicalOrigin(pix.canonicalBaseUrl),
      robotsIndex: pix.robotsIndex !== false,
      consentBannerBlocking,
      pixelsConfig: pix && typeof pix === 'object' ? pix : undefined,
    };
  } catch {
    return DEFAULT_SEO_SNAPSHOT;
  }
}
