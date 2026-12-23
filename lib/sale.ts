/**
 * The Christmas sale. It starts and ends by itself, by the clock in India.
 * Everything that shows a price, or charges one, asks here.
 */
export const SALE = {
  name: "Christmas sale",
  percent: 25,
  /** The first moment of 23 December, and of the day after 5 January. */
  from: Date.parse("2026-12-23T00:00:00+05:30"),
  until: Date.parse("2027-01-06T00:00:00+05:30"),
  // With spaces a line can't break at, so no date is ever split in two.
  dates: "23\u00a0December to 5\u00a0January\u00a02027",
  lastDay: "5\u00a0January",
} as const;

export const DAY = 24 * 60 * 60 * 1000;

export const saleOn = (at = Date.now()) => at >= SALE.from && at < SALE.until;

export const saleOver = (at = Date.now()) => at >= SALE.until;

/** How many nights of it are left, tonight included: 14 on the first, 1 on the last. */
export const nightsLeft = (at = Date.now()) => (saleOn(at) ? Math.ceil((SALE.until - at) / DAY) : 0);

/**
 * A price with the sale taken off. Rounded down to whole rupees, so it's never
 * a paisa less than 25%, and never below the ₹1 that Zoho can charge.
 */
export const salePrice = (usualPaise: number) =>
  usualPaise === 0 ? 0 : Math.max(100, Math.floor((usualPaise * (100 - SALE.percent)) / 10_000) * 100);

/** What something costs at a given moment, from what it usually costs. */
export const priceAt = (usualPaise: number, at = Date.now()) => (saleOn(at) ? salePrice(usualPaise) : usualPaise);
