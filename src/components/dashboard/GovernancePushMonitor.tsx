'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { BellRing } from 'lucide-react';
import { fetchApi } from '@/lib/api';

export function GovernancePushMonitor({
  isHighRanked,
  isClientOnly = false,
}: {
  isHighRanked?: boolean;
  isClientOnly?: boolean;
}) {
  const [perm, setPerm] = useState<string>('default');

  useEffect(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    setPerm(Notification.permission);
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => null);
    }
  }, []);

  const showNativePush = useCallback(async (title: string, body: string, url: string, tag: string) => {
    const fallbackNotify = () => {
      try {
        const notif = new Notification(title, { body, icon: '/icon.png', tag });
        notif.onclick = () => {
          window.focus();
          window.location.href = url;
        };
      } catch {
        // ignore OS notification error
      }
    };

    if ('serviceWorker' in navigator) {
      try {
        const reg = await Promise.race([
          navigator.serviceWorker.ready,
          new Promise<null>((resolve) => setTimeout(() => resolve(null), 1500)),
        ]);
        if (reg && 'showNotification' in reg) {
          await reg.showNotification(title, {
            body,
            icon: '/icon.png',
            badge: '/icon.png',
            tag,
            data: { url },
          });
          return;
        }
      } catch {
        // fall through to window.Notification
      }
    }
    fallbackNotify();
  }, []);

  const checkNotifications = useCallback(async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    if (Notification.permission !== 'granted') return;

    try {
      const endpoint = isClientOnly
        ? '/storefront-cms/my-notifications?limit=10&offset=0'
        : '/storefront-cms/notifications?limit=10&offset=0';
      const res = await fetchApi(endpoint);
      const rawList = Array.isArray(res)
        ? res
        : res?.notifications || res?.data?.notifications || res?.data || res?.items || [];
      if (!Array.isArray(rawList) || rawList.length === 0) return;

      const pushedKey = 'royal_pushed_notif_ids_v2';
      let pushed: string[] = [];
      try {
        pushed = JSON.parse(localStorage.getItem(pushedKey) || '[]');
      } catch {
        pushed = [];
      }

      const fresh = rawList.filter((n: any) => !n.isRead && n.id && !pushed.includes(n.id));
      if (fresh.length === 0) return;

      for (const n of fresh.slice(0, 3)) {
        const title = n.title || (isHighRanked ? 'Alerte Royal Electro' : 'Notification Royal');
        const body = n.body || n.message || '';
        const url = n.link || (isClientOnly ? '/account/notifications' : '/dashboard/orders');
        await showNativePush(title, body, url, String(n.id));
        pushed.push(n.id);
      }
      localStorage.setItem(pushedKey, JSON.stringify(pushed.slice(-80)));
    } catch {
      // Non-blocking poll
    }
  }, [isClientOnly, isHighRanked, showNativePush]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    checkNotifications();
    const timer = window.setInterval(checkNotifications, 25_000);
    return () => window.clearInterval(timer);
  }, [checkNotifications]);

  if (typeof window === 'undefined' || !('Notification' in window)) return null;
  if (perm !== 'default') return null;

  return (
    <button
      type="button"
      onClick={async () => {
        try {
          const next = await Notification.requestPermission();
          setPerm(next);
          if (next === 'granted') {
            await checkNotifications();
          }
        } catch {
          // ignore
        }
      }}
      title="Activer les notifications Push sur téléphone et bureau"
      className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-800 text-[10px] font-bold transition cursor-pointer shrink-0"
    >
      <BellRing className="w-3 h-3" />
      <span>Activer Push</span>
    </button>
  );
}
