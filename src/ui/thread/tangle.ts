import { Pt, clamp, smooth } from "./rope";

/*
 * The mess beside his headline. One hand could have dropped it: the thread goes round five times without a kink,
 * each time round another centre and with another size. Centres and radii are parts of the box.
 */
type Loop = [x: number, y: number, rx: number, ry: number];
const LOOPS: Loop[] = [
  [0.33, 0.38, 0.26, 0.29],
  [0.62, 0.3, 0.28, 0.27],
  [0.36, 0.68, 0.33, 0.27],
  [0.55, 0.52, 0.19, 0.38],
  [0.7, 0.66, 0.29, 0.24],
];
/** From up on the left, clockwise, to the right hand side, where the thread is on its way down. */
const FROM = 3.3;
const TO = Math.PI * 10;
const COUNT = 260;

export interface Tangle {
  /** Resting places, evenly spaced along the thread. */
  rest: Pt[];
  /** Index of the last of them that is in the mess. From there on the thread hangs. */
  knot: number;
}

function curve(p: Pt[]) {
  const out: Pt[] = [];
  for (let i = 0; i < p.length - 1; i++) {
    const [a, b, c, d] = [p[Math.max(0, i - 1)], p[i], p[i + 1], p[Math.min(p.length - 1, i + 2)]];
    for (let k = 0; k < 8; k++) {
      const t = k / 8;
      const q = (n: 0 | 1) =>
        b[n] + 0.5 * t * (c[n] - a[n] + t * (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n] + t * (3 * (b[n] - c[n]) + d[n] - a[n])));
      out.push([q(0), q(1)]);
    }
  }
  out.push(p[p.length - 1]);
  return out;
}

function even(p: Pt[], n: number) {
  const at = [0];
  for (let i = 1; i < p.length; i++) at.push(at[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
  const out: Pt[] = [];
  let j = 1;
  for (let i = 0; i <= n; i++) {
    const s = (at[at.length - 1] * i) / n;
    while (j < at.length - 1 && at[j] < s) j++;
    const t = (s - at[j - 1]) / (at[j] - at[j - 1] || 1);
    out.push([p[j - 1][0] + (p[j][0] - p[j - 1][0]) * t, p[j - 1][1] + (p[j][1] - p[j - 1][1]) * t]);
  }
  return out;
}

/** `box` is the free room beside the words. With too little of it the thread only hangs slack. */
export function makeTangle([x, y, w, h]: number[], tail: number, foot: number): Tangle {
  const p: Pt[] = [];
  const at = (a: number, b: number): Pt => [x + a * w, y + b * h];
  if (w < 80 || h < 70) {
    p.push([tail - 4, -10], [tail - Math.min(w, 60) * 0.7, y + h * 0.4], [tail - 8, y + h]);
  } else {
    const steps = 44;
    for (let i = 0; i <= steps; i++) {
      const v = (i / steps) * (LOOPS.length - 1);
      const k = Math.min(LOOPS.length - 2, Math.floor(v));
      const t = smooth(v - k);
      const now = (n: number) => LOOPS[k][n] + (LOOPS[k + 1][n] - LOOPS[k][n]) * t;
      const a = FROM + (i / steps) * (TO - FROM);
      // The loose end springs open.
      const open = 1 + 0.3 * Math.max(0, 1 - i / 4);
      p.push(at(now(0) + Math.cos(a) * now(2) * open, now(1) + Math.sin(a) * now(3) * open));
    }
    p.push([tail - 0.5, y + h * 0.95], [tail, y + h * 1.25]);
  }
  const line = curve(p);
  // The tail hangs by itself: a long piece after a short one would make the curve double back.
  const [from, start] = p[p.length - 1];
  for (let t = 0.02; t < 1.01; t += 0.02)
    line.push([from + (tail - from) * t + 1.5 * (1 - Math.cos(t * Math.PI * 2)), start + (foot - start) * t]);
  const rest = even(line, COUNT);
  let knot = COUNT;
  while (knot && rest[knot - 1][1] > y + h * 0.95) knot--;
  return { rest, knot };
}

/**
 * `t` 0 is the mess, 1 is pulled out. The tail runs down and takes the thread with it along its own way, loop after
 * loop, while what is left draws together towards the tail. So every loop stays round until the loose end has gone
 * through it, and none of it ever leaves the free room beside the words. `sway` moves the loose end, px.
 */
export function pulled({ rest, knot }: Tangle, t: number, sway: number): Pt[] {
  const gone = ((t + smooth(t)) / 2) * knot;
  const size = 1 - 0.45 * smooth(t);
  const [ax, ay] = rest[knot];
  const at = (i: number): Pt => {
    const [x, y] = rest[i];
    const loose = clamp(1 - (i - gone) / (COUNT * 0.1)) * sway;
    return i < knot ? [ax + (x - ax) * size + loose, ay + (y - ay) * size + loose * 0.4] : [x, y];
  };
  const first = Math.floor(gone);
  const [a, b] = [at(first), at(first + 1)];
  const k = gone - first;
  const out: Pt[] = [[a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]];
  for (let i = first + 1; i <= COUNT; i++) out.push(at(i));
  return out;
}
