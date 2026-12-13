import React, { Suspense } from 'react';
import type { Metadata } from 'next';
import './globals.css';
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
  return (
    <html lang="fr" suppressHydrationWarning>
      <body className="min-h-screen antialiased bg-[var(--royal-bg)] text-[var(--royal-ink)]">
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
