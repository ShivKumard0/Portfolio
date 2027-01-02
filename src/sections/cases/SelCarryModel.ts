/** Words, routes, layout and threads of <SelCarry />. Pure functions, no React. */
import { selLandscape } from "../../data/content";
import { clamp, lerp, pathThrough } from "../hero/UntangleGeometry";
import type { Pt } from "../hero/UntangleGeometry";

/** Order of the row. Every route runs left to right and ends at ERP. */
export const ORDER = ["PLM", "SCM", "VMS", "CRM", "WMS", "TMS", "HRMS", "ERP"];
export const ERP = ORDER.indexOf("ERP");
/** A drawer that is going to be used stands this far open: enough to see what is in it. With the layer on all eight do. */
export const AJAR = 0.66;
/** How each drawer is left behind without the layer: every one its own way, and far enough to see what is in it. */
export const LEFT = [0, 0.58, 0.88, 0.46, 1, 0.54, 0.84, 0.62];

/** Which systems each process needs. */
const ROUTES: Record<string, string[]> = {
  P2P: ["SCM", "VMS", "WMS", "ERP"], // need planned, supplier and order, goods received, bill matched and paid
  O2C: ["CRM", "WMS", "TMS", "ERP"], // order won, picked, delivered, billed and cash in
  H2R: ["HRMS", "ERP"], // hire to exit, payroll posted
  R2R: ["WMS", "HRMS", "ERP"], // stock value, payroll cost, books closed
};

const lookUp = (list: { short: string; name: string }[], short: string) => list.find((e) => e.short === short)?.name ?? short;
export const systemName = (k: number) => lookUp(selLandscape.systems, ORDER[k]);

export interface Run { name: string; job: string; thread: string; stops: number[] }
/** The four processes, each with one everyday job and the thread it is sewn with. */
export const RUNS: Run[] = [
  { short: "P2P", job: "Buy a pump", thread: "#a81b58" },
  { short: "O2C", job: "Sell a pump", thread: "#165aac" },
  { short: "H2R", job: "Hire someone", thread: "#0a6844" },
  { short: "R2R", job: "Close the month", thread: "#a83814" },
].map(({ short, job, thread }) => ({ name: lookUp(selLandscape.processes, short), job, thread, stops: ROUTES[short].map((s) => ORDER.indexOf(s)) }));

/** What a person does again at a system, and the part of the layer that does it once. */
export const CHORES = [
  { tag: "Log in", patch: "One sign-in" },
  { tag: "Get approval", patch: "One rulebook" },
  { tag: "Type it", patch: "One record" },
  { tag: "Find papers", patch: "One memory" },
];
/** A chore belongs to its system. No job has the same one twice. */
export const CHORE = [0, 0, 1, 0, 2, 1, 0, 3];

/* ── who stands where ──────────────────────────────────────── */

/** The jobs at each system, in the order they came. The first takes the one who is there; every other brings one more. */
export const crowdOf = (done: number[], job: number, passed: number) => {
  const at: number[][] = ORDER.map(() => []);
  done.forEach((i) => RUNS[i].stops.forEach((k) => at[k].push(i)));
  if (job >= 0) RUNS[job].stops.slice(0, passed).forEach((k) => at[k].push(job));
  return at;
};
/** Everybody in the picture: one for each job at each system, and the one whose job it is. */
export const headsIn = (at: number[][]) => at.reduce((n, jobs) => n + jobs.length, 1);

/** Fourteen: the eight, then those who join them. `slot` is their place at that counter. */
export const PEOPLE = [...ORDER.map((_, k) => ({ k, slot: 0 })), { k: 4, slot: 1 }, { k: 4, slot: 2 }, { k: 6, slot: 1 }, { k: 7, slot: 1 }, { k: 7, slot: 2 }, { k: 7, slot: 3 }];
export const personAt = (k: number, slot: number) => PEOPLE.findIndex((p) => p.k === k && p.slot === slot);
/** From the right, and at one counter from behind: the order in which they go. */
export const LEAVING = PEOPLE.map((_, p) => p).sort((a, b) => PEOPLE[b].k - PEOPLE[a].k || PEOPLE[b].slot - PEOPLE[a].slot);
/** Where each place is, measured from the one in front: right, down, size. */
const SPOT = [[0, 0, 1], [30, -34, 0.9], [-30, -38, 0.9], [-5, -87, 0.86]];
/** On a phone the heads are bigger, so they stand further apart. The second one at HRMS has room only on the left. */
export const spotOf = (p: number, g: Geo): readonly [number, number, number] => {
  const { k, slot } = PEOPLE[p];
  const [x, y, size] = SPOT[slot];
  if (slot === 3) return [x, !g.row ? y - 15 : g.who.s < 0.9 ? y + 8 : y, size]; // his head stays under the rolled-up cloth
  // next to ERP there is only the margin
  const wide = k === ERP && slot === 1 ? (g.row ? 20 : 27) : g.row ? x : x * 1.1;
  return [k === 6 ? -wide : wide, y, size];
};
/** A fist on its thread, as everybody holds it, from the middle of their own counter. */
const FIST = [15, -62] as const;
/**
 * Each fist from the middle of the counter's edge. Those behind hold theirs on their outer side, past the shoulder of
 * the one in front; the fourth at ERP only gets a hand over her shoulder.
 */
export const fistOf = (p: number, g: Geo): [number, number] => {
  const [x, y, size] = spotOf(p, g);
  if (PEOPLE[p].slot === 3) return [-24, -85];
  return [x + (x < 0 ? -1 : 1) * FIST[0] * size, y + FIST[1] * size];
};
/** How far somebody goes down to be out of sight behind the counter. */
export const sinkOf = (p: number, g: Geo) => {
  const [, y, size] = spotOf(p, g);
  return 200 * size - y + (y ? 10 : 0);
};

const COUNT = ["none", "one", "two", "three", "all four"];
/** What a system is there for. The full name is said here only where the cabinet has no room for it. */
export const usage = (k: number, named: boolean, covered: boolean) => {
  const n = RUNS.filter((r) => r.stops.includes(k)).length;
  const who = named ? `${ORDER[k]}: ${systemName(k).toLowerCase()}.` : `${ORDER[k]}.`;
  if (n === RUNS.length) return `${who} All four processes end here.`;
  if (!n) return covered ? `${who} The same layer covers it too.` : `${ORDER[k]}. ${systemName(k)}.`;
  return `${who} Used by ${COUNT[n]} of the four processes.`;
};

/* ── layout ────────────────────────────────────────────────── */

interface Band { y: number; h: number }

export interface Geo {
  W: number;
  /** height of the picture, without the line and the button */
  H: number;
  /** the line and the button share one row */
  row: boolean;
  pitch: number;
  c: (k: number) => number;
  head: { h: number; gap: number; size: number; line: number };
  button: { w: number; gap: number };
  /** the cloth is fixed along the back by a rail as high as `rail`; the cabinets' front edge is at `edge` */
  rail: number;
  edge: number;
  hem: number;
  fringe: number;
  title: number;
  /** how far the back of the tops is drawn in, each side */
  lean: number;
  roll: number;
  patch: { y: number; h: number; w: number; size: number; x: number[] };
  lane: { h: number; y: number[]; thread: number[]; x0: number; label: { x: number; h: number; dy: number; size: number }; knot: number };
  /** the job that rides a thread: `from` is its left edge at the start, `to` its middle at ERP */
  slip: { w: number[]; h: number; size: number; hole: number; from: number; to: number[] };
  /** the cloth is this far down when the chores jump on to it */
  trig: number;
  /** what a finger can press on a cabinet: never under 44 if 1 or 2 px more will do it */
  hit: { w: number; x: (k: number) => number };
  cab: { w: number; foot: number; card: Band & { size: number; names: number }; drawer: Band; lower: Band; pull: number; thing: number };
  /** the bare tops: where the purchase is carried by hand */
  walk: { y: number; amp: number; x0: number; x1: number };
  tag: { w: number; h: number; hole: number; size: number[]; stretch: number[] };
  /** a note for each system */
  note: { x: number[]; y: number[]; size: number };
  /** where on its way the tag passes each stop of each job, 0..1 */
  at: number[][];
  cord: number;
  /** people: their size, and how much bigger the heads are */
  who: { s: number; head: number };
  /** the one who stays: his size and place with the layer on, and where his fist is then */
  one: { s: number; x: number; fist: Pt };
  /** the four jobs on the front of the counters */
  front: { x: number[]; w: number[]; h: number; y: number; size: number; stretch: number };
}

/** `tall` is what the whole piece may take, line and button included. */
export function geometry(W: number, tall: number): Geo {
  const row = W >= 640;
  const pitch = W / 8;
  const c = (k: number) => pitch * (k + 0.5);
  const small = W < 440;
  const head = row ? { h: 56, gap: 12, size: 29, line: 31 } : { h: 54, gap: 8, size: small ? (W < 330 ? 21 : 23) : 25, line: 26 };
  const button = row ? { w: 216, gap: 0 } : { w: W, gap: 12 };
  const H = tall - head.h - head.gap - (row ? 0 : 54 + button.gap);

  // what is left over goes to the lanes first, then to the cabinets
  const spare = Math.max(0, H - (row ? 455 : 440));
  const tight = row && H < 480; // a low window: every band gives a little, so a drawer still has room to open
  const rail = row ? (tight ? 38 : 42) : 36;
  const laneH = 44 + Math.min(6, spare / 14);
  const patchH = row ? (tight ? 30 : 34) : 29;
  const first = rail + patchH + (row ? (tight ? 11 : 14) : 10);
  const edge = Math.round(first + laneH * 4 + 4);
  const hem = row ? (tight ? 26 : 28) + Math.min(6, spare / 20) : 22;
  const fringe = row ? 8 : 6;
  const foot = H - (row ? 12 : 9);

  const names = pitch >= 88 ? 14 : 0;
  const card = { y: edge + hem + fringe + (row && !tight ? 4 : 3), h: names ? (tight ? 75 : 77) : row || !small ? 34 : 27, size: names ? 23 : small ? 14 * clamp(W / 350, 1, 1.2) : 18, names };
  const below = foot - card.y - card.h - 6;
  const drawerH = tight ? Math.min(below - 26, 62) : below > 130 ? 74 : below > 112 ? 62 : Math.min(below - 5, 64);
  const drawer = { y: card.y + card.h + 6, h: drawerH };
  const pull = Math.max(0, Math.min(row ? 38 : 30, foot - drawer.y - drawerH * 1.04 - 1)); // never below the feet
  const lower = { y: drawer.y + drawerH + 6, h: below - drawerH - 11 };

  const z = row ? 1 : clamp(W / 350, 0.8, 1.35); // between a phone and a laptop everything by hand grows with the width
  const tag = row ? { w: 122, h: 66, hole: 13, size: [20, 20, 19, 17], stretch: [84, 84, 79, 77] } : { w: 98, h: 50, hole: 10, size: [17, 17, 15, 14], stretch: [80, 80, 78, 75] };
  // his hand holds the left ends, so the names stand over their threads
  const label = row ? { x: 134, h: tight ? 20 : 23, dy: -laneH / 2 + 1.5, size: 16 } : { x: 58 * z, h: 20, dy: -laneH / 2 + 1.5, size: small ? 14 : 15 };
  const y = [0, 1, 2, 3].map((i) => first + laneH * (i + 0.5));
  const x0 = tag.w / 2 + 2;
  const x1 = Math.min(c(ERP), W - tag.w / 2 - (row ? 15 : 9)); // all of it on the cabinets
  const half = row ? 50 : 40;
  const roll = row ? 34 : 27;
  const walkY = edge - tag.h / 2 - (row ? 12 : 5);
  const patchY = rail + (row ? 7 : 6) + patchH / 2;
  const slipW = row ? [166, 162, 178, 198] : [146, 142, 152, 168].map((w) => w * (small ? 1 : 1.06));
  const who = { s: row ? (tight ? 0.86 : 0.95) : 0.5 * z, head: row ? 1.18 : 1.42 };
  const oneS = row ? (tight ? 0.94 : 1.08) : 0.62 * z;
  // over their heads: on a phone in two rows, or they would lie on one another
  const noteY = row ? rail + roll + (tight ? 8 : 14) : edge - 187 * who.s - 35;
  const one = { s: oneS, x: row ? 53 : 26 * z, fist: [row ? 53 + 57.4 * oneS : 56 * z, first + laneH * 2.05] as Pt };
  const fist = one.fist[0] + (row ? 27 : 14 * z); // from here a thread lies in its lane
  const jobW = row ? [124, 122, 136, 154] : [78, 77, 90, 97].map((w) => (w * W) / 350);
  const gap = (W - jobW.reduce((a, b) => a + b)) / 5;
  const jobH = row ? (tight ? 28 : 30) : 24;
  const hitW = pitch < 44 && pitch > 43.4 ? 44 : pitch;
  return {
    W, H, row, pitch, c, head, button, rail, edge, hem, fringe,
    title: row ? 25 : clamp(W / 17, 18, 24),
    lean: row ? 9 : 4,
    roll,
    patch: { y: patchY, h: patchH, w: Math.min(W / 4 - (row ? 26 : 5), 164), size: row ? 18 : small ? 14.5 : 16, x: [0, 1, 2, 3].map((j) => (W / 4) * (j + 0.5)) },
    lane: { h: laneH, y, thread: y.map((v) => v + (row ? 12.5 : 11.5)), x0: fist, label, knot: row ? (tight ? 7.5 : 8.5) : small ? 6.2 : 7.5 },
    // on one line, from under its name
    slip: { w: slipW, h: row ? 28 : 22, size: row ? 17 : 14.5, hole: 8, from: label.x + 2, to: slipW.map((w) => Math.min(c(ERP), W - w / 2 - 2)) },
    trig: patchY + patchH / 2 + 4,
    hit: { w: hitW, x: (k) => hitW * k - (hitW * 8 - W) / 2 },
    cab: { w: pitch - Math.max(4, pitch * 0.08), foot, card, drawer, lower, pull, thing: Math.min(drawerH - 6, pitch * 0.72, pull + 11) },
    walk: { y: walkY, amp: row ? 9 : 5, x0, x1 },
    tag,
    note: { x: ORDER.map((_, k) => clamp(c(k), half, W - half)), y: ORDER.map((_, k) => noteY - (row || k % 2 === 0 ? 0 : Math.min(44, noteY - rail - roll - 18))), size: row ? 17 : 14 },
    at: RUNS.map((r) => r.stops.map((k) => (k === ERP ? 1 : Math.min(0.96, (c(k) - x0) / (x1 - x0))))),
    cord: row ? 4.8 : 2.9 * z,
    who, one,
    front: { x: jobW.map((w, i) => gap * (i + 1) + jobW.slice(0, i).reduce((a, b) => a + b, 0) + w / 2), w: jobW, h: jobH, y: edge + (row ? 8 : 5) + jobH / 2, size: row ? 17 : small ? 14 : 15, stretch: row ? 88 : 78 },
  };
}

/* ── by hand ───────────────────────────────────────────────── */

/** The wobble of a tag that carries itself, -1..1. */
const sway = (x: number) => Math.sin(x * 17 + 0.4) * 0.62 + Math.sin(x * 39) * 0.34;
/** The same, starting smoothly from wherever a hand left it. */
export const drift = (x: number, from: { x: number; y: number }) => clamp(sway(x) + (from.y - sway(from.x)) * Math.exp(-Math.abs(x - from.x) * 9), -1, 1);

/**
 * A thread that hangs from fist to fist. It has one height for every x, so a crooked one becomes a straight one
 * with a single number. `slack` 0 pulls it tight; it never sinks through the counter.
 */
export function hangY(i: number, x: number, pts: Pt[], slack: number, g: Geo) {
  let n = 1;
  while (n < pts.length - 1 && x > pts[n][0]) n++;
  const [[ax, ay], [bx, by]] = [pts[n - 1], pts[n]];
  const f = clamp((x - ax) / Math.max(1, bx - ax));
  const sag = (12 + 0.17 * (bx - ax)) * (g.row ? 1 : 0.95) * slack;
  return Math.min(onCounter(i, g), lerp(ay, by, f) + 4 * sag * f * (1 - f));
}
/** Where thread `i` lies when nobody holds it up: the four side by side along the edge. */
export const onCounter = (i: number, g: Geo) => g.edge - (g.row ? 5 + i * 3.2 : 3.5 + i * 2);
/** The four start side by side in his fist. */
export const inFist = (i: number, g: Geo) => (i - 1.5) * (g.row ? 3.4 : 2.2);

/** From one fist to the next, as it hangs. */
export function hangPath(i: number, pts: Pt[], slack: number, g: Geo) {
  let d = "";
  for (let n = 1; n < pts.length; n++) {
    const [a, b] = [pts[n - 1][0], pts[n][0]];
    for (let m = n === 1 ? 0 : 1; m <= 14; m++) {
      const x = lerp(a, b, m / 14);
      d += `${d ? "L" : "M"}${x.toFixed(1)} ${hangY(i, x, pts, slack, g).toFixed(1)}`;
    }
  }
  return d;
}
/** The same thread on its way into lane `i`: 0 as it hangs, 1 as `lanePath` draws it. `bow` lets it twang. */
export function risePath(pts: Pt[], i: number, rise: number, bow: number, fist: Pt, g: Geo) {
  const [from, to] = [pts[0][0], pts[pts.length - 1][0]];
  const [a, b] = [fist[0], g.c(ERP)];
  const bend = leave(i, fist, g);
  let d = "";
  for (let m = 0; m <= 60; m++) {
    const [tx, ty] = m <= 10 ? onCurve(bend, m / 10) : [lerp(g.lane.x0, b, (m - 10) / 50), g.lane.thread[i]];
    const f = (tx - a) / (b - a);
    const x = lerp(from, to, f);
    d += `${d ? "L" : "M"}${lerp(x, tx, rise).toFixed(1)} ${(lerp(hangY(i, x, pts, 1, g), ty, rise) + bow * Math.sin(f * Math.PI)).toFixed(1)}`;
  }
  return d;
}

/* ── the cloth ─────────────────────────────────────────────── */

/** How far the hem sinks at x: most in the gap between two cabinets, where nothing holds it up. */
const sag = (x: number, g: Geo) => {
  const u = x / g.pitch;
  const deep = Math.exp(-(((u - Math.round(u)) / 0.17) ** 2));
  return (g.row ? 5 : 3) * deep + Math.sin((x / g.W) * 23 + 1) * 0.8;
};

/** The hem that hangs over the front, cut along its own weight. */
export function hemShape(g: Geo) {
  const pts = Array.from({ length: 97 }, (_, i): Pt => [(g.W * i) / 96, g.hem - 5 + sag((g.W * i) / 96, g)]);
  return `M0 0H${g.W}L${pathThrough([...pts].reverse(), 0, 96).slice(1)}Z`;
}

/** Loose ends of the warp. `push` bends the strand at x. */
export function fringePath(g: Geo, push: (x: number) => number) {
  let d = "";
  for (let x = 2.5; x < g.W; x += 5) d += `M${x} ${(g.hem - 6 + sag(x, g)).toFixed(1)}q0 ${(g.fringe * 0.7).toFixed(1)} ${push(x).toFixed(1)} ${g.fringe + 1}`;
  return d;
}

/** Plucked everywhere at once. */
export const ALL = -1;
/** How a thread leaves his fist and turns into its lane. */
const leave = (i: number, [x, y]: Pt, g: Geo): Pt[] => {
  const turn = (g.lane.x0 - x) * 0.6;
  const start = y + inFist(i, g);
  return [[x, start], [x + turn, start + inFist(i, g) * 0.9], [g.lane.x0 - turn, g.lane.thread[i]], [g.lane.x0, g.lane.thread[i]]];
};
const onCurve = (p: Pt[], t: number): Pt => {
  const u = 1 - t;
  const mix = (a: 0 | 1) => u * u * u * p[0][a] + 3 * u * u * t * p[1][a] + 3 * u * t * t * p[2][a] + t * t * t * p[3][a];
  return [mix(0), mix(1)];
};

/**
 * One process in the layer, from his fist as far as `x`. Every stitch holds it down, so a plucked thread swings
 * only between the two stitches on either side of `at`; a short stretch swings less.
 */
export function lanePath(i: number, x: number, swing: number, at: number, fist: Pt, g: Geo) {
  const y = g.lane.thread[i];
  const { x0 } = g.lane;
  if (x <= fist[0]) return "";
  const p = leave(i, fist, g);
  if (x < x0) {
    let d = `M${p[0][0].toFixed(1)} ${p[0][1].toFixed(1)}`;
    for (let m = 1; m <= 8; m++) {
      const [px, py] = onCurve(p, (m / 8) * ((x - fist[0]) / (x0 - fist[0])));
      d += `L${px.toFixed(1)} ${py.toFixed(1)}`;
    }
    return d;
  }
  let d = `M${p[0].map((v) => v.toFixed(1)).join(" ")}C${p.slice(1).flat().map((v) => v.toFixed(1)).join(" ")}`;
  if (!swing) return `${d}H${x.toFixed(1)}`;
  let from = x0;
  for (const k of RUNS[i].stops) {
    const to = g.c(k);
    if (to <= from) continue;
    if (at === ALL || (at >= from && at < to)) {
      const room = (to - from) * 0.25;
      const peak = at === ALL ? (from + to) / 2 : clamp(at, from + room, to - room);
      d += `Q${peak.toFixed(1)} ${(y + swing * 2 * Math.min(1, (to - from) / (g.row ? 260 : 130))).toFixed(2)} ${to.toFixed(1)} ${y}`;
    } else d += `H${to.toFixed(1)}`;
    from = to;
  }
  return d;
}
