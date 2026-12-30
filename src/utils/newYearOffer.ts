/**
 * Configurable New Year Special Offer Engine (Flat 15% OFF — Coupon: NEWYEAR15)
 *
 * Single source of truth shared between the storefront UI and Express server.ts.
 * Original saved product prices in catalogue.ts / Firestore are NEVER mutated —
 * discounts are computed dynamically with 2-decimal precision strictly while
 * the campaign is active within [startAt, endAt].
 *
 * Once endAt passes (January 6, 2027 at 11:59:59 PM IST), the offer and
 * NEWYEAR15 coupon automatically deactivate and every product, cart, checkout,
 * and server quote reverts to original saved prices.
 */

export const NEW_YEAR_OFFER_CONFIG = {
  enabled: true,
  label: 'NEW YEAR OFFER',
  bannerTitle: 'NEW YEAR SPECIAL – CELEBRATE THE NEW YEAR WITH FLAT 15% OFF',
  shortLabel: 'New Year Discount',
  badgeLabel: '15% OFF',
  couponCode: 'NEWYEAR15',
  discountPercent: 15,
  // Active immediately for preview/verification and runs through Jan 6, 2027 11:59:59 PM IST.
  // Change startAt to '2026-12-31T00:00:00+05:30' if you want a strict Dec 31 midnight start.
  startAt: '2026-12-30T00:00:00+05:30',
  endAt: '2027-01-06T23:59:59+05:30',
} as const;

export interface DiscountedProductPricing {
  isOfferActive: boolean;
  originalPrice: number;
  finalPrice: number;
  discountAmount: number;
  discountPercent: number;
  couponCode?: string;
}

export interface OrderOfferTotals {
  isOfferActive: boolean;
  originalSubtotal: number;
  discountAmount: number;
  discountedSubtotal: number;
  discountPercent: number;
  discountCode?: string;
}

/**
 * Reliable currency rounding to two decimal places (paise precision).
 */
export function roundMoney(value: number): number {
  const safe = Number(value);
  if (!Number.isFinite(safe)) return 0;
  return Math.round((safe + Number.EPSILON) * 100) / 100;
}

/**
 * Optional server clock offset (serverTimeMs - clientTimeMs) so browser UI
 * aligns with authoritative server time without relying solely on device clock.
 */
let serverClockOffsetMs = 0;

export function syncServerClock(serverTimeIsoOrMs: string | number): void {
  const serverMs =
    typeof serverTimeIsoOrMs === 'number'
      ? serverTimeIsoOrMs
      : Date.parse(serverTimeIsoOrMs);
  if (Number.isFinite(serverMs)) {
    serverClockOffsetMs = serverMs - Date.now();
  }
}

export function getAuthoritativeNowMs(overrideNow?: Date | number): number {
  if (overrideNow instanceof Date) return overrideNow.getTime();
  if (typeof overrideNow === 'number' && Number.isFinite(overrideNow)) {
    return overrideNow;
  }
  return Date.now() + serverClockOffsetMs;
}

function getOfferWindowMs(): { startMs: number; endMs: number } {
  return {
    startMs: Date.parse(NEW_YEAR_OFFER_CONFIG.startAt),
    endMs: Date.parse(NEW_YEAR_OFFER_CONFIG.endAt),
  };
}

/**
 * Returns true strictly when enabled and current time is within [startAt, endAt].
 */
export function isNewYearOfferActive(now?: Date | number): boolean {
  if (!NEW_YEAR_OFFER_CONFIG.enabled) return false;
  const { startMs, endMs } = getOfferWindowMs();
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs < startMs) {
    return false;
  }
  const currentMs = getAuthoritativeNowMs(now);
  return currentMs >= startMs && currentMs <= endMs;
}

/**
 * Computes delay until the next start/end boundary (if within 24 hours) so
 * open browser tabs automatically revert prices on expiry without refreshing.
 */
export function getNextOfferTransitionDelayMs(now?: Date | number): number | null {
  if (!NEW_YEAR_OFFER_CONFIG.enabled) return null;
  const { startMs, endMs } = getOfferWindowMs();
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs < startMs) {
    return null;
  }
  const currentMs = getAuthoritativeNowMs(now);
  const MAX_SAFE_TIMEOUT_MS = 24 * 60 * 60 * 1000;
  if (currentMs < startMs) {
    const diff = startMs - currentMs + 50;
    return diff <= MAX_SAFE_TIMEOUT_MS ? diff : null;
  }
  if (currentMs <= endMs) {
    const diff = endMs - currentMs + 50;
    return diff <= MAX_SAFE_TIMEOUT_MS ? diff : null;
  }
  return null;
}

/**
 * Calculates per-product discounted price from original saved selling price:
 *   discountedPrice = roundMoney(originalPrice × 0.85)
 *   discountAmount  = roundMoney(originalPrice − discountedPrice)
 */
export function getNewYearOfferPricing(
  originalPrice: number,
  now?: Date | number
): DiscountedProductPricing {
  const safeOriginal = Math.max(0, roundMoney(Number(originalPrice) || 0));
  const active = isNewYearOfferActive(now);
  if (!active || safeOriginal === 0) {
    return {
      isOfferActive: false,
      originalPrice: safeOriginal,
      finalPrice: safeOriginal,
      discountAmount: 0,
      discountPercent: 0,
    };
  }
  const multiplier = (100 - NEW_YEAR_OFFER_CONFIG.discountPercent) / 100; // 0.85
  const finalPrice = Math.max(0, roundMoney(safeOriginal * multiplier));
  const discountAmount = Math.max(0, roundMoney(safeOriginal - finalPrice));
  return {
    isOfferActive: true,
    originalPrice: safeOriginal,
    finalPrice,
    discountAmount,
    discountPercent: NEW_YEAR_OFFER_CONFIG.discountPercent,
    couponCode: NEW_YEAR_OFFER_CONFIG.couponCode,
  };
}

/**
 * Calculates cart/order totals by summing per-item discounts so that:
 *   sum(displayed item discounted prices) === originalSubtotal - discountAmount
 * to exact two-decimal paisa precision across every page and server quote.
 */
export function calculateOrderOfferTotals(
  items: ReadonlyArray<{ sellingPrice: number; quantity?: number }>,
  now?: Date | number
): OrderOfferTotals {
  const active = isNewYearOfferActive(now);
  let originalSubtotal = 0;
  let discountAmount = 0;

  for (const item of items) {
    const qty = Math.max(0, Math.round(Number(item.quantity ?? 1) || 0));
    const unitOriginal = Math.max(0, roundMoney(Number(item.sellingPrice) || 0));
    originalSubtotal = roundMoney(originalSubtotal + unitOriginal * qty);

    if (active && unitOriginal > 0 && qty > 0) {
      const unitPricing = getNewYearOfferPricing(unitOriginal, now);
      discountAmount = roundMoney(discountAmount + unitPricing.discountAmount * qty);
    }
  }

  const clampedDiscount = Math.min(originalSubtotal, discountAmount);
  return {
    isOfferActive: active && clampedDiscount > 0,
    originalSubtotal,
    discountAmount: clampedDiscount,
    discountedSubtotal: roundMoney(originalSubtotal - clampedDiscount),
    discountPercent: active ? NEW_YEAR_OFFER_CONFIG.discountPercent : 0,
    discountCode:
      active && clampedDiscount > 0
        ? NEW_YEAR_OFFER_CONFIG.couponCode
        : undefined,
  };
}

export function isNewYearDiscountCode(code?: string | null): boolean {
  if (!code) return false;
  const upper = code.trim().toUpperCase();
  return upper === NEW_YEAR_OFFER_CONFIG.couponCode || upper.startsWith('NEW YEAR');
}

export function getDiscountLineLabel(code?: string | null): string {
  if (isNewYearDiscountCode(code)) {
    return `${NEW_YEAR_OFFER_CONFIG.shortLabel} (${NEW_YEAR_OFFER_CONFIG.discountPercent}% · ${NEW_YEAR_OFFER_CONFIG.couponCode})`;
  }
  return code ? `Privilege Discount (${code})` : 'Privilege Discount';
}
