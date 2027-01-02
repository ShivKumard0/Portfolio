/*
 * Five drawn sample signals on one clock. Pure sums: no canvas, no timer. T is seconds on the piece's own clock.
 * Every drawing further down the chain is worked out from the same state the waves are drawn from, so the picture
 * cannot disagree with itself. Rows are in the order of SIGNALS in BodyWaves.ts.
 */
import { stressScore } from "./BodyWaves";

const BRAIN = 0, PRESSURE = 1, HEART = 2, SKIN = 3, OXYGEN = 4;

/** One pen crosses every strip in this many seconds. */
export const SWEEP = 3.6;
/** Seconds of signal on each strip. Heart and oxygen share one scale, so a beat lines up in both. */
const SPAN = [1.2, 3.6, 3.6, 24, 3.6];
/** Seconds after the press at which each signal starts to change, and how long it takes. */
const INTO = { lag: [0, 0.9, 0.15, 0.6, 1.2], rise: [0.7, 1, 0.9, 1.2, 1] };
const OUT = { lag: [0.3, 0.8, 0, 1.2, 0.5], rise: [0.9, 1, 0.9, 1.8, 1] };
/** What shows a signal's state, in the order a change walks down the chain, and how long after the wave each one starts. */
export const WAVE = 0, FEATURE = 1, BASELINE = 2, THREADS = 3, SCORE = 4;
export const LATE = [0, 0.2, 0.4, 0.6, 0.8];
/** From the press until the waves are steady, and until the score has landed. */
export const STEADY = [3.0, 2.2];
export const SETTLED = [3.8, 3.0];

const TAU = Math.PI * 2;
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const ease = (t: number) => { const c = clamp(t); return c * c * (3 - 2 * c); };
export const mix = (a: number, b: number, s: number) => a + (b - a) * s;
const bump = (x: number, width: number) => { const d = x / width; return d > 4 || d < -4 ? 0 : Math.exp(-0.5 * d * d); };
/** Repeatable noise, -1 to 1. */
const hash = (n: number) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return 2 * (s - Math.floor(s)) - 1; };
const wander = (x: number, seed: number) => {
  const i = Math.floor(x);
  return mix(hash(i + seed * 57), hash(i + 1 + seed * 57), ease(x - i));
};

// Heartbeat gaps: a repeating pattern of six, scaled so the spread between neighbours is exactly 1.
const UNEVEN = [-0.055, 0.035, 0.06, -0.01, -0.05, 0.02];
const rms = Math.sqrt(UNEVEN.reduce((t, g, i) => t + (UNEVEN[(i + 1) % 6] - g) ** 2, 0) / 6);
const PATTERN = UNEVEN.map((g) => g / rms);

/** Sample levels at rest and in the interview. */
const GAP = [0.96, 0.64]; // between heartbeats, s
const SPREAD = [0.072, 0.02]; // how unlike neighbouring gaps are, s
const CALM_WAVES = [13, 6.5], BUSY_WAVES = [4.4, 8.3];
const SKIN_BASE = [2.83, 4.94];

// Brain waves. Close neighbours beat together, which gives the calm ones their real swell and fade.
const chord = (lines: number[][]) => {
  const size = Math.sqrt(lines.reduce((t, l) => t + (l[1] * l[1]) / 2, 0));
  return (u: number) => { let t = 0; for (const [f, a, p] of lines) t += a * Math.sin(TAU * f * u + p); return t / size; };
};
const alpha = chord([[9.1, 0.5, 0.4], [10, 1, 2.2], [10.9, 0.62, 4.9]]);
const beta = chord([[15.7, 0.7, 1.1], [18.3, 1, 3.3], [21.4, 0.9, 5.2], [24.6, 0.7, 0.3], [27.9, 0.5, 2.7]]);
const slow = chord([[2.3, 1, 0.9], [4.7, 0.7, 3.8], [6.2, 0.5, 1.7]]);

/** One skin rise: difference of two exponentials, scaled to peak at 1. */
const skinRise = (x: number) => (x <= 0 || x > 16 ? 0 : (Math.exp(-x / 2) - Math.exp(-x / 0.75)) / 0.347);
/** One pulse in the fingertip. x is seconds from its foot. */
const finger = (x: number, s: number) =>
  x <= 0 || x > 4 ? 0 : ease(x / 0.18) * Math.exp(-x / 0.34) + mix(0.14, 0.08, s) * bump(x - mix(0.42, 0.36, s), 0.07);
/** Lowest and highest of a steady run of finger pulses, at rest and in the interview. */
const PULSE = [0, 1].map((s) => {
  let lo = 9, hi = -9;
  for (let x = 0; x < GAP[s]; x += 0.004) {
    let v = 0;
    for (let k = 0; k < 6; k++) v += finger(x + k * GAP[s], s);
    lo = Math.min(lo, v);
    hi = Math.max(hi, v);
  }
  return [lo, hi];
});

/** Beats felt by the cuff as its air runs out, and where the strongest stands: on the middle of one beat, so only one is tallest. */
export const CUFF_BEATS = 14;
export const strongest = (s: number) => mix(7.5, 4.5, s);
export const cuffBeat = (k: number, s: number) => Math.exp(-(((k + 0.5 - strongest(s)) / 3.2) ** 2));
const cuff = (x: number, s: number) => {
  const k = x * CUFF_BEATS, b = Math.floor(k), f = k - b;
  return mix(0.82, -0.82, x) + cuffBeat(b, s) * 0.84 * ease(f / 0.28) * Math.exp(-Math.max(0, f - 0.28) * 3.4) - 0.1;
};

export interface Beat { r: number; gap: number; s: number }
/** One turn of one stage: where it stood when it was asked, and how it goes on from there. */
interface Turn { asked: number; from: number; at: number; span: number; to: number }
const value = (turns: Turn[], T: number) => {
  let i = turns.length - 1;
  while (i > 0 && turns[i].asked > T) i--;
  const c = turns[i];
  return mix(c.from, c.to, ease((T - c.at) / c.span));
};

export class Tape {
  readonly beats: Beat[] = [];
  /** By stage, then by row. Kept a while, because a strip also shows what was. */
  private turns: Turn[][][] = LATE.map(() => SPAN.map(() => [{ asked: -Infinity, from: 0, at: 0, span: 1, to: 0 }]));
  private rises: { at: number; high: number }[] = [];
  private count = 0;
  private now: number;

  constructor(start: number) {
    this.now = start;
    this.beats.push({ r: start - 7, gap: GAP[0], s: 0 });
    this.rises.push({ at: (start - 7) * (SPAN[SKIN] / SWEEP), high: 0 });
    this.reach(start);
  }

  /** 1 into the interview, 0 breathe out. Everything stops where it stands and turns round from there. */
  turn(to: 0 | 1, T: number) {
    const { lag, rise } = to ? INTO : OUT;
    this.turns.forEach((rows, stage) => rows.forEach((turns, i) => {
      const from = value(turns, T);
      while (turns.length > 1 && turns[1].asked < T - 3 * SWEEP) turns.shift();
      turns.push({ asked: T, from, at: T + lag[i] + LATE[stage], span: rise[i], to });
    }));
    const k = SPAN[SKIN] / SWEEP;
    this.rises = this.rises.filter((e) => e.at <= T * k);
    // Skin answers a start with one clear rise.
    if (to) this.rises.push({ at: (T + lag[SKIN]) * k, high: 1.5 });
  }

  /** 0 at rest, 1 in the interview: what row i shows at this stage of the chain. */
  state(i: number, T: number, stage = WAVE) {
    return value(this.turns[stage][i], T);
  }
  /** How strongly row i is on its way down the threads, 0 to 1. */
  flow(i: number, T: number) {
    const { at, span, from, to } = this.turns[THREADS][i][this.turns[THREADS][i].length - 1];
    return from === to ? 0 : Math.min(ease((T - at + 0.4) / 0.2), 1 - ease((T - at - span) / 0.3));
  }

  /** Call with the newest T before reading. A beat's place is fixed only just before it is drawn. */
  reach(T: number) {
    while (T - this.now > 0.2) this.step((this.now += 0.1));
    this.now = Math.max(this.now, T);
    this.step(T);
  }
  private step(T: number) {
    for (let last = this.beats[this.beats.length - 1]; T + 0.26 > last.r + 0.6; last = this.beats[this.beats.length - 1]) {
      const s = this.state(HEART, Math.min(T, last.r + 0.34));
      const gap = mix(GAP[0], GAP[1], s) + mix(SPREAD[0], SPREAD[1], s) * PATTERN[this.count++ % 6];
      this.beats.push({ r: last.r + gap, gap, s });
      if (this.beats.length > 24) this.beats.shift();
    }
    const k = SPAN[SKIN] / SWEEP;
    for (;;) {
      const last = this.rises[this.rises.length - 1];
      const s = this.state(SKIN, T);
      const next = last.at + mix(12, 4.6, s) * (1 + 0.22 * hash(Math.round(last.at * 10)));
      if (next > T * k) break;
      this.rises.push({ at: next, high: mix(0.25, 1.1, s) * (1 + 0.25 * hash(Math.round(next * 10) + 3)) });
      if (this.rises.length > 24) this.rises.shift();
    }
  }

  /** Height of row i at time T, about -1 to 1 of half a strip. `x` is the place on the strip, 0 to 1. */
  wave(i: number, T: number, x: number): number {
    const s = this.state(i, T);
    const u = T * (SPAN[i] / SWEEP);
    if (i === BRAIN)
      return (1.12 / 42) * (mix(CALM_WAVES[0], CALM_WAVES[1], s) * alpha(u) + mix(BUSY_WAVES[0], BUSY_WAVES[1], s) * beta(u) + 3 * slow(u));
    if (i === PRESSURE) return cuff(x, s);
    if (i === HEART) {
      let v = 0;
      for (const b of this.beats) {
        const d = T - b.r;
        if (d < -0.3 || d > 0.6) continue;
        const t = mix(0.285, 0.235, b.s);
        v += mix(0.12, 0.16, b.s) * bump(d + mix(0.165, 0.14, b.s), 0.021) - 0.1 * bump(d + 0.027, 0.0075) + 1.1 * bump(d, 0.0095) -
          0.24 * bump(d - 0.026, 0.0085) + mix(0.3, 0.24, b.s) * bump(d - t, d < t ? 0.055 : 0.034);
      }
      return (v - 0.38) / 0.78;
    }
    if (i === OXYGEN) {
      let v = 0;
      const delay = mix(0.23, 0.2, s); // from the heartbeat to the fingertip
      for (const b of this.beats) v += finger(T - b.r - delay, b.s);
      const lo = mix(PULSE[0][0], PULSE[1][0], s);
      return (((v - lo) / (mix(PULSE[0][1], PULSE[1][1], s) - lo)) * mix(1, 0.55, s) - 0.5) / 0.62;
    }
    let v = mix(SKIN_BASE[0], SKIN_BASE[1], s);
    for (const e of this.rises) v += e.high * skinRise(u - e.at);
    return (v - 4.4) / 3.4;
  }

  /** What the sensor hands over before its front end cleans it. */
  raw(i: number, T: number, x: number): number {
    const u = T * (SPAN[i] / SWEEP);
    const v = this.wave(i, T, x);
    const fine = hash(Math.round(T * 400) + i * 991);
    const hum = Math.round(T * 120) % 2 ? 1 : -1;
    if (i === BRAIN) return v + 0.3 * wander(u * 1.6, 1) + 0.12 * fine + 0.16 * hum;
    if (i === HEART) return v + 0.3 * Math.sin(TAU * 0.25 * u) + 0.13 * wander(u * 2, 2) + 0.08 * fine + 0.1 * hum;
    if (i === PRESSURE) return v + 0.16 * wander(u * 2.4, 3) + 0.09 * fine;
    if (i === OXYGEN) return 0.8 * v + 0.36 * wander(u * 0.8, 4) + 0.06 * fine + 0.1 * hum;
    return v + 0.5 * bump((((u % 13) + 13) % 13) - 8, 0.16) + 0.08 * fine + 0.06 * hum;
  }

  score(T: number) {
    return stressScore([0, 1, 2, 3, 4].map((i) => this.state(i, T, SCORE)));
  }
}

/** Brain waves by speed, for the feature drawing: f is 1 to 35 waves a second. Calm hump, then busy hump. */
export const spectrum = (f: number, s: number) => {
  const hump = (power: number, at: number, w: number) => (power / (w * 2.5066)) * Math.exp(-0.5 * ((f - at) / w) ** 2);
  return 9 / f ** 1.1 + hump(mix(CALM_WAVES[0], CALM_WAVES[1], s) ** 2, 10, 1.1) + hump(mix(BUSY_WAVES[0], BUSY_WAVES[1], s) ** 2, 20.5, 3.2);
};
/** The shape of one skin rise and one finger pulse, for the same. */
export const skinShape = skinRise;
