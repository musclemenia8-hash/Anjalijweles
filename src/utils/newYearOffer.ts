/**
 * Configurable Limited-Time New Year Special Offer (Flat 15% OFF)
 *
 * Single source of truth shared between the storefront UI and Express server.ts.
 * Original saved product prices in catalogue.ts / Firestore are NEVER mutated —
 * all discounts are computed dynamically while within [startAt, endAt].
 *
 * Once endAt passes (or enabled is set to false), every product, cart, checkout,
 * and server quote automatically restores to its original saved price.
 */

export const NEW_YEAR_OFFER_CONFIG = {
  enabled: true,
  label: 'NEW YEAR SPECIAL OFFER',
  shortLabel: 'New Year Special Offer',
  badgeLabel: '15% OFF',
  codeLabel: 'NEW YEAR 15%',
  discountPercent: 15,
  // Configurable ISO timestamps (IST +05:30). Update these to adjust the live window.
  startAt: '2026-12-28T00:00:00+05:30',
  endAt: '2027-01-05T23:59:59+05:30',
} as const;

export interface DiscountedProductPricing {
  isOfferActive: boolean;
  originalPrice: number;
  finalPrice: number;
  discountAmount: number;
  discountPercent: number;
}

export interface OrderOfferTotals {
  isOfferActive: boolean;
  originalSubtotal: number;
  discountAmount: number;
  discountedSubtotal: number;
  discountPercent: number;
  discountCode?: string;
}

function toTimestamp(input: Date | number | undefined): number {
  if (input instanceof Date) return input.getTime();
  if (typeof input === 'number' && Number.isFinite(input)) return input;
  return Date.now();
}

function getOfferWindowMs(): { startMs: number; endMs: number } {
  return {
    startMs: Date.parse(NEW_YEAR_OFFER_CONFIG.startAt),
    endMs: Date.parse(NEW_YEAR_OFFER_CONFIG.endAt),
  };
}

/**
 * Returns true strictly when the offer is enabled and the current time falls
 * within the configured [startAt, endAt] window.
 */
export function isNewYearOfferActive(now?: Date | number): boolean {
  if (!NEW_YEAR_OFFER_CONFIG.enabled) return false;
  const { startMs, endMs } = getOfferWindowMs();
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs < startMs) {
    return false;
  }
  const currentMs = toTimestamp(now);
  return currentMs >= startMs && currentMs <= endMs;
}

/**
 * Computes the next transition timestamp (startMs before start, endMs + 1 while active)
 * so an open browser tab can automatically update without a manual refresh.
 */
export function getNextOfferTransitionDelayMs(now?: Date | number): number | null {
  if (!NEW_YEAR_OFFER_CONFIG.enabled) return null;
  const { startMs, endMs } = getOfferWindowMs();
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs < startMs) {
    return null;
  }
  const currentMs = toTimestamp(now);
  const MAX_SAFE_TIMEOUT_MS = 24 * 60 * 60 * 1000; // 24 hours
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
 * Calculates per-product discounted pricing strictly from the original saved price:
 *   Final Price = Original Price − round(Original Price × 15 / 100)
 */
export function getNewYearOfferPricing(
  originalPrice: number,
  now?: Date | number
): DiscountedProductPricing {
  const safeOriginal = Math.max(0, Math.round(Number(originalPrice) || 0));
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
  const discountAmount = Math.round(
    (safeOriginal * NEW_YEAR_OFFER_CONFIG.discountPercent) / 100
  );
  const finalPrice = Math.max(0, safeOriginal - discountAmount);
  return {
    isOfferActive: true,
    originalPrice: safeOriginal,
    finalPrice,
    discountAmount,
    discountPercent: NEW_YEAR_OFFER_CONFIG.discountPercent,
  };
}

/**
 * Calculates cart/order totals by summing per-item discounts so that:
 *   sum(displayed item finalPrices) === originalSubtotal - discountAmount
 * This guarantees exact rupee consistency across Product, Cart, Checkout,
 * Order Confirmation, WhatsApp summary, and server /api/payments/quote.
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
    const unitOriginal = Math.max(0, Math.round(Number(item.sellingPrice) || 0));
    originalSubtotal += unitOriginal * qty;

    if (active && unitOriginal > 0 && qty > 0) {
      const unitDiscount = Math.round(
        (unitOriginal * NEW_YEAR_OFFER_CONFIG.discountPercent) / 100
      );
      discountAmount += unitDiscount * qty;
    }
  }

  const clampedDiscount = Math.min(originalSubtotal, discountAmount);
  return {
    isOfferActive: active && clampedDiscount > 0,
    originalSubtotal,
    discountAmount: clampedDiscount,
    discountedSubtotal: originalSubtotal - clampedDiscount,
    discountPercent: active ? NEW_YEAR_OFFER_CONFIG.discountPercent : 0,
    discountCode:
      active && clampedDiscount > 0
        ? NEW_YEAR_OFFER_CONFIG.codeLabel
        : undefined,
  };
}

/**
 * Identifies whether an order's saved discountCode belongs to the automatic
 * New Year Special Offer so confirmation pages and WhatsApp messages label it clearly.
 */
export function isNewYearDiscountCode(code?: string | null): boolean {
  if (!code) return false;
  return code.trim().toUpperCase().startsWith('NEW YEAR');
}

export function getDiscountLineLabel(code?: string | null): string {
  if (isNewYearDiscountCode(code)) {
    return `${NEW_YEAR_OFFER_CONFIG.shortLabel} (${NEW_YEAR_OFFER_CONFIG.badgeLabel})`;
  }
  return code ? `Privilege Discount (${code})` : 'Privilege Discount';
}
