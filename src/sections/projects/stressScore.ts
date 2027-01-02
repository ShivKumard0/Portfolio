/**
 * The scoring steps MINDMATE documents, on sample readings: compare each signal with a normal,
 * weigh the gaps, squash the sum to 0 to 100.
 * The repo's last adjustment step is left out on purpose: it has a sign fault.
 */
export interface Reading {
  hrv: number;
  eda: number;
  beta: number;
  alpha: number;
  spo2: number;
  bp: [number, number];
}
export type Signal = "skin" | "pressure" | "brain" | "heart" | "oxygen";
export type Gaps = Record<Signal, number>;

export const READINGS = {
  average: { hrv: 70, eda: 1.5, beta: 15, alpha: 20, spo2: 98, bp: [115, 75] },
  still: { hrv: 58, eda: 2.2, beta: 16, alpha: 19, spo2: 97, bp: [122, 80] },
  slow: { hrv: 66, eda: 1.8, beta: 14, alpha: 21, spo2: 97.5, bp: [117, 76] },
  exam: { hrv: 44, eda: 3.2, beta: 22, alpha: 15, spo2: 96.5, bp: [134, 88] },
} satisfies Record<string, Reading>;
export type Moment = "still" | "slow" | "exam";

const WEIGHT: Gaps = { heart: 0.825, skin: 0.85, brain: 0.825, oxygen: 0.75, pressure: 0.8 };
const TOTAL = Object.values(WEIGHT).reduce((a, b) => a + b, 0);
const clip = (v: number, m: number) => Math.min(m, Math.max(-m, v));
const ratio = (r: Reading) => (r.beta - r.alpha) / (r.beta + r.alpha);

/** How far each signal sits from a normal, in steps. Above zero is more stressed. */
export function gaps(now: Reading, normal: Reading): Gaps {
  return {
    heart: clip((normal.hrv - now.hrv) / 10, 3),
    skin: clip((now.eda - normal.eda) / 0.5, 3),
    brain: clip(ratio(now) - ratio(normal), 2),
    oxygen: clip(normal.spo2 - now.spo2, 3),
    pressure: clip((now.bp[0] - normal.bp[0] + now.bp[1] - normal.bp[1]) / 2 / 8, 3),
  };
}

export function score(now: Reading, normal: Reading) {
  return fromGaps(gaps(now, normal));
}

export function fromGaps(g: Gaps) {
  const sum = (Object.keys(WEIGHT) as Signal[]).reduce((s, k) => s + WEIGHT[k] * g[k], 0) / TOTAL;
  return Math.round(100 / (1 + Math.exp(-1.8 * sum)));
}
