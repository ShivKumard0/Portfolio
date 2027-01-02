/**
 * The sums and the words behind the patch. Two made-up people get the same five
 * readings. Each reading is measured from that person's own usual, then the five
 * differences are weighed into one score, where 50 means "nothing has changed".
 */
import type { Dye } from "../../ui/weave";

export type Who = 0 | 1;
type Pair = [number, number];

export interface Signal {
  name: string;
  dye: Dye;
  /** The diamond's centre, in a dye that shows up on the stripe. */
  heart: Dye;
  today: number;
  /** Asha, then Ravi. */
  usual: Pair;
  /** Signed: a negative spread means a lower reading pushes the score up. */
  spread: number;
  weight: number;
  /** What it is, and which way it moves the score. */
  say: string;
  /** The readings as a person would say them: today, Asha's usual, Ravi's usual. */
  read: [string, string, string];
}

const mean = (high: number, low: number) => (high + low) / 2;
/** Busy waves against calm ones, from -1 (all calm) to 1 (all busy). */
const balance = (busy: number) => (2 * busy) / 100 - 1;

export const SIGNALS: Signal[] = [
  {
    name: "Brain waves",
    dye: "sky",
    heart: "turmeric",
    today: balance(60),
    usual: [balance(35), balance(60)],
    spread: 1,
    weight: 0.825,
    say: "Brain waves (EEG): how many are busy waves and how many are slow ones. Busier pushes the score up.",
    read: ["60% busy", "35% busy", "60% busy"],
  },
  {
    name: "Heartbeat gaps",
    dye: "lac",
    heart: "turmeric",
    today: 45,
    usual: [55, 45],
    spread: -10,
    weight: 0.825,
    say: "Heartbeat gaps (HRV): how much the time between beats varies, in thousandths of a second (ms). Less change pushes the score up.",
    read: ["45 ms", "55 ms", "45 ms"],
  },
  {
    name: "Skin sweat",
    dye: "turmeric",
    heart: "lac",
    today: 4,
    usual: [2, 4],
    spread: 1.25,
    weight: 0.85,
    say: "Skin sweat (EDA): how damp the skin is, measured with a tiny current (µS). More sweat pushes the score up.",
    read: ["4 µS", "2 µS", "4 µS"],
  },
  {
    name: "Blood oxygen",
    dye: "leaf",
    heart: "turmeric",
    today: 97,
    usual: [98, 97],
    spread: -1,
    weight: 0.75,
    say: "Blood oxygen (SpO₂): how much oxygen the blood is carrying. Less pushes the score up.",
    read: ["97%", "98%", "97%"],
  },
  {
    name: "Blood pressure",
    dye: "madder",
    heart: "turmeric",
    today: mean(119, 77),
    usual: [mean(115, 73), mean(119, 77)],
    spread: 8,
    weight: 0.8,
    say: "Blood pressure (BP): how hard blood pushes as it flows. Higher pushes the score up.",
    read: ["119 over 77", "115 over 73", "119 over 77"],
  },
];

const TOTAL = SIGNALS.reduce((sum, s) => sum + s.weight, 0);
const change = (s: Signal, reading: number, from: number) => Math.max(-3, Math.min(3, (reading - from) / s.spread));

/** The score before any stripe is counted, then after each one. */
const climb = (who: Who) => {
  let sum = 0;
  return [0, ...SIGNALS.map((s) => (sum += (s.weight / TOTAL) * change(s, s.today, s.usual[who])))].map(
    (v) => 100 / (1 + Math.exp(-1.8 * v))
  );
};
export const CLIMB = [climb(0), climb(1)];
export const SCORE = CLIMB.map((c) => Math.round(c[SIGNALS.length]));

/** How far today sits from this person's usual: 1 stands right out, 0 cannot be seen. */
export const GAP = ([0, 1] as Who[]).map((who) =>
  Math.min(1, SIGNALS.reduce((sum, s) => sum + Math.abs(change(s, s.today, s.usual[who])), 0) / SIGNALS.length / 0.92)
);

/** Where a reading sits on the shared scale the pattern is woven to: up means it pushes the score up, not that it is larger. */
const place = (s: Signal, reading: number) => change(s, reading, s.usual[0]);
export const PATCH_AT = SIGNALS.map((s) => place(s, s.today));
export const CLOTH_AT = ([0, 1] as Who[]).map((who) => SIGNALS.map((s) => place(s, s.usual[who])));

export const NAMES = ["Asha", "Ravi"];

export const COPY = {
  heading: ["Same five readings. Two people.", "Same five readings. Two scores."],
  score: "Stress Score",
  range: "0 to 100",
  scale: "50 is your usual",
  empty: ["Her usual", "His usual"],
  sewn: ["Above her usual", "At his usual"],
  patch: "Today's readings",
  hint: "Drag it onto a cloth,\nor tap it.",
  hintPhone: "Drag it up, or tap it.",
  hintDone: "Ravi's patch is still there.\nLift it off and look.",
  hintDonePhone: "Ravi's patch is still there.\nTap it to lift it off.",
  /** Beside the loose patch while one signal is being compared on a sewn cloth. */
  chalk: "The chalk diamond\nmarks their usual.",
  play: "Sew it for me",
  again: "Start again",
  note: "An illustration of the idea, with made-up people and values.",
  notePhone: "An illustration with made-up values.",
  noteEnd: "Not a medical tool.",
  group: "Interactive illustration: the same five body readings on two people's cloths.",
  hidden: `Two made-up people, Asha and Ravi, have the same five body readings today. They are far from Asha's usual, so she scores ${SCORE[0]} out of 100. They match Ravi's usual, so he scores ${SCORE[1]}. The score is measured from each person's own usual.`,
};

export const sentence = ([asha, ravi]: boolean[]) =>
  asha && ravi
    ? "Same patch. It breaks Asha's pattern and disappears into Ravi's. The score starts from each person's own usual."
    : asha
      ? `On Asha's cloth the pattern breaks. Today is far from her usual, so her score climbs to ${SCORE[0]}.`
      : ravi
        ? `On Ravi's cloth the patch disappears. Today is his usual, so his score stays at ${SCORE[1]}.`
        : "Each cloth's pattern is set by that person's usual readings. Sew today's readings onto both and see who they fit.";

/** On screen while a cloth is being sewn. */
export const counting = (who: number) => `Counting today's readings against ${NAMES[who]}'s usual, one signal at a time.`;
/** The numbers behind one signal, for people who hear the piece. */
export const spoken = ({ read }: Signal) => ` Today ${read[0]}. ${NAMES[0]}'s usual ${read[1]}. ${NAMES[1]}'s usual ${read[2]}.`;
