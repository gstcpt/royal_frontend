import React from 'react';
import { StorefrontHeader } from '@/components/layout/StorefrontHeader';
import { StorefrontFooter } from '@/components/layout/StorefrontFooter';
import { CompareBar } from '@/components/storefront/CompareBar';
import { ScrollToTop } from '@/components/common/ScrollToTop';
import { MaintenanceGate } from '@/components/storefront/MaintenanceGate';
import { CmsGlobalCodeInjector } from '@/components/storefront/CmsElementRuntime';
import { AbandonedCartRecoveryBanner } from '@/components/storefront/AbandonedCartRecoveryBanner';
import { GrowthExperiencesRuntime } from '@/components/storefront/GrowthExperiencesRuntime';

export default function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="storefront-luxury flex flex-col min-h-screen overflow-x-clip bg-[var(--royal-bg)] text-[var(--royal-ink)] font-sans selection:bg-[var(--royal-primary)] selection:text-[var(--royal-primary-text)]">
      <CmsGlobalCodeInjector />
      {/* Luxury Storefront Sticky Header */}
      <StorefrontHeader />

      {/* Main Page Content (with dynamic maintenance guard) */}
      <main className="flex-1 w-full overflow-x-clip">
        <MaintenanceGate>{children}</MaintenanceGate>
      </main>

      {/* Floating Compare Bar */}
      <CompareBar />

      {/* Abandoned Cart Recovery Bar */}
      <AbandonedCartRecoveryBanner />

      {/* Floating Scroll To Top Button */}
      <ScrollToTop />

      {/* ROOT-Configurable First-Visit Popup & Cookie Consent Runtime (OFF by default) */}
      <GrowthExperiencesRuntime />

      {/* Luxury Dark Obsidian Footer */}
      <StorefrontFooter />
    </div>
  );
}
