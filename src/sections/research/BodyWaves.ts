/*
 * The five body signals: their colours, their words, and the sum that turns them into one Stress Score.
 * Drawn sample signals; nothing here reads a visitor. The waves themselves are in LabSignals.ts.
 */

export type Key = "brain" | "pressure" | "heart" | "skin" | "oxygen";

export interface Signal {
  key: Key;
  name: string;
  /** For the phone, where the row is narrow. */
  short: string;
  colour: string;
  /** The darker partner of the colour. */
  deep: string;
  rest: string;
  busy: string;
  /** How much it counts, and how far it sits from the usual level at rest and in the interview. */
  weight: number;
  gap: [rest: number, busy: number];
}

/** Top row to bottom. Only in this order does no cable cross another. */
export const SIGNALS: Signal[] = [
  {
    key: "brain", name: "Brain (EEG)", short: "Brain (EEG)", colour: "#62b2f4", deep: "#2b6cb0", weight: 0.825, gap: [-0.6, 0.9],
    rest: "Calm brain waves swell and fade.",
    busy: "Now they are small, quick and crowded.",
  },
  {
    key: "pressure", name: "Blood pressure (BP)", short: "Pressure (BP)", colour: "#f2854f", deep: "#a8431c", weight: 0.8, gap: [-0.4, 0.7],
    rest: "The cuff finds the strongest beat. That marks the pressure.",
    busy: "The strongest beat comes at a higher pressure.",
  },
  {
    key: "heart", name: "Heart (ECG)", short: "Heart (ECG)", colour: "#f0608f", deep: "#a32457", weight: 0.825, gap: [-0.5, 0.9],
    rest: "Only the gaps between beats are kept. They keep changing.",
    busy: "Now the gaps are short and almost the same.",
  },
  {
    key: "skin", name: "Skin (EDA)", short: "Skin (EDA)", colour: "#4fc68f", deep: "#1f7f57", weight: 0.85, gap: [-0.5, 0.9],
    rest: "Dry skin keeps this line low.",
    busy: "A little sweat lifts it.",
  },
  {
    key: "oxygen", name: "Blood oxygen (SpO₂)", short: "Oxygen (SpO₂)", colour: "#f3b52c", deep: "#9a6a08", weight: 0.75, gap: [-0.15, 0.15],
    rest: "Two lights shine through the fingertip.",
    busy: "The pulse shrinks. The oxygen itself hardly changes.",
  },
];

/** What the large processor does with them, in order. */
export const STAGES = [
  { name: "Features", says: "One measurement is taken from each signal." },
  { name: "Baseline", says: "Each one is compared with its usual level." },
  { name: "Weights", says: "Each sensor counts for its own share." },
  { name: "Fusion", says: "All five are woven into one score." },
];

const WEIGHTS = SIGNALS.reduce((sum, s) => sum + s.weight, 0);

/** `state` is 0 (rest) to 1 (interview) for each signal. */
export function stressScore(state: number[]) {
  const sum = SIGNALS.reduce((t, s, i) => t + s.weight * (s.gap[0] + (s.gap[1] - s.gap[0]) * state[i]), 0);
  return 100 / (1 + Math.exp((-1.8 * sum) / WEIGHTS));
}
