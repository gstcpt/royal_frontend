import React, { Suspense } from 'react';
import type { Metadata } from 'next';
import Script from 'next/script';
import { Inter, Cormorant_Garamond, Cairo } from 'next/font/google';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-inter',
  display: 'swap',
});

const cormorant = Cormorant_Garamond({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-cormorant',
  display: 'swap',
});

const cairo = Cairo({
  subsets: ['arabic', 'latin'],
  weight: ['400', '600', '700'],
  variable: '--font-cairo',
  display: 'swap',
});
import { CmsConfigProvider } from '@/providers/CmsConfigProvider';
import { MarketingPixelsTracker } from '@/components/storefront/MarketingPixelsTracker';
import { PwaRegistrar } from '@/components/PwaRegistrar';
import { NextChunkRecovery } from '@/components/NextChunkRecovery';
import { fetchServerSeoSnapshot } from '@/lib/seo-server';

export async function generateMetadata(): Promise<Metadata> {
  const seo = await fetchServerSeoSnapshot();
  const baseOrigin = seo.canonicalBaseUrl;
  const ver = '20261210';
  const withVersion = (u: string) => (u.includes('?') ? u : `${u}?v=${ver}`);
  const ogImage = seo.logoUrl.startsWith('http')
    ? seo.logoUrl
    : `${baseOrigin}${seo.logoUrl.startsWith('/') ? '' : '/'}${withVersion(seo.logoUrl)}`;
  const faviconHref = withVersion(seo.faviconUrl || '/icon.png');
  const shortcutHref = withVersion('/favicon.ico');

  return {
    metadataBase: new URL(baseOrigin),
    title: seo.seoTitle,
    description: seo.seoDescription,
    keywords: seo.seoKeywords,
    alternates: {
      canonical: '/',
    },
    robots: {
      index: seo.robotsIndex,
      follow: seo.robotsIndex,
    },
    manifest: `/manifest.webmanifest?v=${ver}`,
    verification: {
      google: seo.googleSiteVerification,
      ...(seo.facebookDomainVerification
        ? {
            other: {
              'facebook-domain-verification': seo.facebookDomainVerification,
            },
          }
        : {}),
    },
    openGraph: {
      type: 'website',
      locale: 'fr_TN',
      url: baseOrigin,
      siteName: seo.appName,
      title: seo.seoTitle,
      description: seo.seoDescription,
      images: [
        {
          url: ogImage,
          alt: seo.appName,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: seo.seoTitle,
      description: seo.seoDescription,
      images: [ogImage],
    },
    icons: {
      icon: [
        { url: faviconHref, type: 'image/png', sizes: '256x256' },
        { url: shortcutHref, sizes: 'any' },
      ],
      shortcut: shortcutHref,
      apple: faviconHref,
    },
  };
}

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const seo = await fetchServerSeoSnapshot();
  const ssrMetaPixelId =
    seo.metaPixelEnabled && !seo.consentBannerBlocking && /^\d+$/.test(seo.metaPixelId)
      ? seo.metaPixelId.trim()
      : '';
  return (
    <html
      lang="fr"
      suppressHydrationWarning
      className={`${inter.variable} ${cormorant.variable} ${cairo.variable}`}
    >
      <body className="min-h-screen antialiased bg-[var(--royal-bg)] text-[var(--royal-ink)]">
        {ssrMetaPixelId && (
          <Script id="royal-meta-pixel-head" strategy="afterInteractive">
            {`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');window.__royalMetaInitId='${ssrMetaPixelId}';fbq('consent','grant');fbq('init','${ssrMetaPixelId}');`}
          </Script>
        )}
        <CmsConfigProvider>
          <PwaRegistrar />
          <NextChunkRecovery />
          <Suspense fallback={null}>
            <MarketingPixelsTracker
              initialConfig={seo.pixelsConfig}
              consentBannerBlocking={seo.consentBannerBlocking}
            />
          </Suspense>
          {children}
        </CmsConfigProvider>
      </body>
    </html>
  );
}
