import { useEffect, useState } from 'react';
import {
  getNextOfferTransitionDelayMs,
  isNewYearOfferActive,
  syncServerClock,
} from './newYearOffer';

let serverSyncAttempted = false;

/**
 * Syncs client clock offset once against the authoritative server /api/offer-status
 * endpoint so offer activation and expiry follow server time rather than device time.
 */
async function ensureServerClockSynced(): Promise<boolean> {
  if (serverSyncAttempted || typeof window === 'undefined') return false;
  serverSyncAttempted = true;
  try {
    const res = await fetch('/api/offer-status', { cache: 'no-store' });
    if (!res.ok) return false;
    const data = (await res.json()) as { serverTime?: string };
    if (data.serverTime) {
      syncServerClock(data.serverTime);
      return true;
    }
  } catch {
    // Non-fatal: fallback to local time until next checkout quote syncs server time
  }
  return false;
}

/**
 * Reactive hook reflecting whether NEWYEAR15 (15% OFF) is currently active,
 * synced with server time and automatically expiring without manual refresh.
 */
export function useNewYearOfferActive(): boolean {
  const [active, setActive] = useState<boolean>(() => isNewYearOfferActive());

  useEffect(() => {
    let cancelled = false;
    const sync = () => {
      if (!cancelled) setActive(isNewYearOfferActive());
    };

    void ensureServerClockSynced().then((updated) => {
      if (updated) sync();
    });

    sync();

    const delay = getNextOfferTransitionDelayMs();
    if (delay === null) {
      return () => {
        cancelled = true;
      };
    }

    const timer = window.setTimeout(sync, delay);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [active]);

  return active;
}
