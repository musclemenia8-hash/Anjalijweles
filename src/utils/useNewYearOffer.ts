import { useEffect, useState } from 'react';
import {
  getNextOfferTransitionDelayMs,
  isNewYearOfferActive,
} from './newYearOffer';

/**
 * Reactive hook that reflects whether the configurable New Year Special Offer
 * is currently active, and schedules a single transition timer when the start
 * or end boundary is within the next 24 hours.
 */
export function useNewYearOfferActive(): boolean {
  const [active, setActive] = useState<boolean>(() => isNewYearOfferActive());

  useEffect(() => {
    const sync = () => setActive(isNewYearOfferActive());
    sync();

    const delay = getNextOfferTransitionDelayMs();
    if (delay === null) return undefined;

    const timer = window.setTimeout(sync, delay);
    return () => window.clearTimeout(timer);
  }, [active]);

  return active;
}
