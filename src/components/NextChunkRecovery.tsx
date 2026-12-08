'use client';

import { useEffect } from 'react';

const RECOVERY_KEY = 'royal-next-chunk-recovery-at';
const RECOVERY_WINDOW_MS = 30_000;

export function NextChunkRecovery() {
  useEffect(() => {
    let reloadStarted = false;

    const reloadOnce = () => {
      if (reloadStarted) return;

      let lastAttempt: number;
      try {
        lastAttempt = Number(window.sessionStorage.getItem(RECOVERY_KEY) || 0);
      } catch (error) {
        console.error('Cannot safely recover from a stale Next.js chunk without session storage.', error);
        return;
      }

      const now = Date.now();
      if (lastAttempt > 0 && now >= lastAttempt && now - lastAttempt < RECOVERY_WINDOW_MS) {
        return;
      }

      try {
        window.sessionStorage.setItem(RECOVERY_KEY, String(now));
      } catch (error) {
        console.error('Cannot safely recover from a stale Next.js chunk without session storage.', error);
        return;
      }

      reloadStarted = true;
      window.location.reload();
    };

    const handleResourceError = (event: Event) => {
      const target = event.target;
      if (target instanceof HTMLScriptElement && target.src.includes('/_next/static/')) {
        reloadOnce();
        return;
      }

      if (
        event instanceof ErrorEvent &&
        /ChunkLoadError|Loading chunk \d+ failed|Failed to load chunk/i.test(event.message)
      ) {
        reloadOnce();
      }
    };

    const handleUnhandledRejection = (event: PromiseRejectionEvent) => {
      const reason =
        event.reason instanceof Error
          ? `${event.reason.name}: ${event.reason.message}`
          : String(event.reason);
      if (/ChunkLoadError|Loading chunk \d+ failed|Failed to load chunk/i.test(reason)) {
        event.preventDefault();
        reloadOnce();
      }
    };

    window.addEventListener('error', handleResourceError, true);
    window.addEventListener('unhandledrejection', handleUnhandledRejection);

    return () => {
      window.removeEventListener('error', handleResourceError, true);
      window.removeEventListener('unhandledrejection', handleUnhandledRejection);
    };
  }, []);

  return null;
}
