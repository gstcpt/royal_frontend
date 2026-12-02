'use client';

import React, { useEffect, useState } from 'react';
import { BellRing } from 'lucide-react';
import { fetchApi } from '@/lib/api';

export function GovernancePushMonitor({ isHighRanked }: { isHighRanked: boolean }) {
  const [perm, setPerm] = useState<string>('default');

  useEffect(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    setPerm(Notification.permission);
  }, []);

  useEffect(() => {
    if (!isHighRanked || typeof window === 'undefined') return;
    let active = true;

    const checkNotifications = async () => {
      try {
        const res = await fetchApi('/storefront-cms/notifications/my-notifications?limit=10');
        const list = Array.isArray(res?.notifications)
          ? res.notifications
          : Array.isArray(res?.data?.notifications)
          ? res.data.notifications
          : [];
        if (!active || list.length === 0) return;

        const pushedKey = 'royal_pushed_notif_ids_v1';
        let pushed: string[] = [];
        try {
          pushed = JSON.parse(sessionStorage.getItem(pushedKey) || '[]');
        } catch {
          pushed = [];
        }

        const fresh = list.filter(
          (n: any) =>
            !n.isRead &&
            n.id &&
            !pushed.includes(n.id) &&
            (n.metadata?.channel === 'ORDER_GOVERNANCE' || String(n.title || '').includes('Validation') || String(n.title || '').includes('suppression')),
        );

        if (fresh.length > 0 && 'Notification' in window && Notification.permission === 'granted') {
          for (const n of fresh) {
            const title = n.title || 'Alerte Gouvernance Royal';
            const body = n.body || n.message || '';
            const url = n.link || '/dashboard/orders';
            if ('serviceWorker' in navigator) {
              navigator.serviceWorker.ready
                .then((reg) =>
                  reg.showNotification(title, {
                    body,
                    icon: '/icon.png',
                    badge: '/icon.png',
                    data: { url },
                  }),
                )
                .catch(() => {
                  try {
                    new Notification(title, { body, icon: '/icon.png' });
                  } catch {}
                });
            } else {
              try {
                new Notification(title, { body, icon: '/icon.png' });
              } catch {}
            }
            pushed.push(n.id);
          }
          sessionStorage.setItem(pushedKey, JSON.stringify(pushed.slice(-50)));
        }
      } catch {
        // Non-blocking poll
      }
    };

    checkNotifications();
    const timer = window.setInterval(checkNotifications, 25_000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [isHighRanked]);

  if (!isHighRanked || typeof window === 'undefined' || !('Notification' in window)) return null;
  if (perm !== 'default') return null;

  return (
    <button
      type="button"
      onClick={async () => {
        try {
          const next = await Notification.requestPermission();
          setPerm(next);
        } catch {
          // ignore
        }
      }}
      title="Activer les notifications Push sur téléphone et bureau pour les validations de commandes"
      className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-800 text-[10px] font-bold transition cursor-pointer shrink-0"
    >
      <BellRing className="w-3 h-3" />
      <span>Activer Push</span>
    </button>
  );
}
