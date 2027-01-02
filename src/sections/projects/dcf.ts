/**
 * The discounted cash flow sum CapIntel runs, on a made-up company:
 * five yearly cash flows, then a terminal value (Gordon growth) for every year after.
 */
export const COMPANY = { cash: [100, 104, 108, 112, 116], debt: 0, shares: 10, price: 130 };
export const BASE = { cost: 10, growth: 3 };

export interface Worth {
  /** per share */
  value: number;
  near: number;
  far: number;
}

export function worth(cost: number, growth: number): Worth {
  const { cash, debt, shares } = COMPANY;
  const r = cost / 100;
  const g = growth / 100;
  const near = cash.reduce((sum, f, i) => sum + f / (1 + r) ** (i + 1), 0);
  const last = cash[cash.length - 1];
  const far = (last * (1 + g)) / (r - g) / (1 + r) ** cash.length;
  return { value: (near + far - debt) / shares, near: near / shares, far: far / shares };
}

/** Compared before rounding, so the words always agree with the way the scale leans. */
export function against(value: number) {
  const gap = value - COMPANY.price;
  const whole = Math.round(Math.abs(gap));
  return { gap, whole, side: whole === 0 ? "level" : gap > 0 ? "above" : "below" } as const;
}

export const COIN = 2.5;
export const coins = (w: Worth) => ({ gold: Math.round(w.near / COIN), copper: Math.round(w.far / COIN) });
/** Degrees. Positive means the money side is heavier. */
export const tilt = (value: number) => 12 * Math.tanh((value - COMPANY.price) / 22);
