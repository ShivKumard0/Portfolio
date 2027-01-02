import { Layout } from "./BodyLayout";
import { SIGNALS } from "./BodyWaves";
import { Beat, CUFF_BEATS, clamp, cuffBeat, ease, mix, skinShape, spectrum, strongest } from "./LabSignals";

/*
 * The processors, drawn in code. Five front ends, each opened to show how it lifts, cleans and digitises its signal,
 * and one large processor whose four zones end in a woven cloth. Light comes from the upper left.
 * Plain drawing functions: what they need is handed to them, and nothing here keeps time.
 */

type Ctx = CanvasRenderingContext2D;

export const INK = SIGNALS.map((s) => s.colour);
const DEEP = SIGNALS.map((s) => s.deep);
export const COTTON = "#f7f2e6";
const PIT = "#0d1140", SILICON = "#1f2770", QUIET = "#333d96", WIRE = "#4450b4", LINE = "#8f9ae0", WINDOW = "#0b0f3c";
const GOLD = "#d9a441", GOLD_LIGHT = "#f6dc98", GOLD_DARK = "#7d5a1e", CERAMIC = "#f4efe2";

/** What each sensor counts for, out of 100: how wide its bundle is. */
const THREADS = [20, 20, 20, 21, 19];
const BEFORE = THREADS.map((_, i) => THREADS.slice(0, i).reduce((a, b) => a + b, 0));

const block = (c: Ctx, x: number, y: number, w: number, h: number, fill: string) => { c.fillStyle = fill; c.fillRect(x, y, w, h); };
const line = (c: Ctx, x1: number, y1: number, x2: number, y2: number, stroke: string, width: number) => {
  c.strokeStyle = stroke; c.lineWidth = width; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
};
const trace = (c: Ctx, points: number[][], stroke: string, width: number) => {
  c.strokeStyle = stroke; c.lineWidth = width; c.beginPath(); points.forEach(([x, y]) => c.lineTo(x, y)); c.stroke();
};
const solid = (c: Ctx, points: number[][], fill: string) => { c.fillStyle = fill; c.beginPath(); points.forEach(([x, y]) => c.lineTo(x, y)); c.fill(); };

/** A white ceramic package with a gold ring round its well. */
function ceramic(c: Ctx, [x, y, w, h]: number[], [a, b, q, p]: number[], t: number) {
  block(c, x + 1, y + h - 1, w, t + 2, "#070a28");
  block(c, x, y + h - 3, w, t + 2, "#a59f97");
  for (let i = x + 1; i < x + w; i += 1.6) block(c, i, y + h - 0.4, 0.6, t - 0.6, "#55536a");
  c.beginPath(); c.roundRect(x, y, w, h, 2.6);
  c.fillStyle = CERAMIC; c.fill();
  c.strokeStyle = "#3b3a58"; c.lineWidth = 0.6; c.stroke();
  for (let i = 0; i < 5; i++) line(c, x + 1.8 + i * 0.9, y + h * (0.2 + i * 0.1), x + 1.8 + i * 0.9, y + h - 3, "rgba(60,56,90,.3)", 0.4);
  c.beginPath(); c.roundRect(a - 2.4, b - 2.4, q + 4.8, p + 4.8, 2); c.fillStyle = GOLD; c.fill();
  line(c, a - 1.6, b - 1.9, a + q + 1.6, b - 1.9, GOLD_LIGHT, 0.7);
  block(c, a, b, q, p, PIT);
  block(c, a, b, q, 2.2, "#05071f");
  block(c, a, b, 1.6, p, "#05071f");
}

/** A part that stands on the silicon: lit along its upper left, dark along its lower right, with a shadow beside it. */
function raised(c: Ctx, x: number, y: number, w: number, h: number, fill: string, lift = 1) {
  block(c, x + 0.8 * lift, y + lift, w, h, "rgba(4,6,30,.6)");
  block(c, x, y, w, h, fill);
  block(c, x, y, w, 0.5, "rgba(255,255,255,.6)"); block(c, x, y, 0.5, h, "rgba(255,255,255,.4)");
  block(c, x, y + h - 0.5, w, 0.5, "rgba(6,8,40,.6)"); block(c, x + w - 0.5, y, 0.5, h, "rgba(6,8,40,.5)");
}

/** Two rows of fingers that reach between each other: a matched pair of transistors, seen from above. */
function comb(c: Ctx, x: number, y: number, w: number, h: number, a: string, b: string, pitch = 2.4) {
  raised(c, x, y, w, h, "#141a55", 1.3);
  for (let i = 0, q = x + 1.1; q < x + w - 0.8; q += pitch, i++) {
    block(c, q, y + (i % 2 ? 1 : 3), pitch * 0.55, h - 4, i % 2 ? a : b);
    block(c, q, y + (i % 2 ? 1 : 3), 0.4, h - 4, "rgba(255,255,255,.4)");
  }
  raised(c, x, y, w, 1.5, a, 0.5);
  raised(c, x, y + h - 1.5, w, 1.5, b, 0.5);
}

/** A gold wire arching from pad to pad, over its own shadow. */
function bond(c: Ctx, a: number, b: number, x: number, y: number, lift = 2, width = 0.8, colour = GOLD) {
  c.lineCap = "round";
  for (const [o, s, k] of [[1.4, "rgba(4,6,30,.7)", width + 0.3], [-lift, colour, width], [-lift - 0.25, "#fff3cf", width * 0.35]] as const) {
    c.strokeStyle = s; c.lineWidth = k;
    c.beginPath(); c.moveTo(a, b); c.quadraticCurveTo((a + x) / 2, (b + y) / 2 + o, x, y); c.stroke();
  }
  c.lineCap = "butt";
}

// ── Front ends ───────────────────────────────────────────────

const onBoard = (c: Ctx, L: Layout, i: number, draw: () => void) => {
  c.save(); c.translate(L.bx, L.row[i] - 26.5 * L.bs); c.scale(L.bs, L.bs); draw(); c.restore();
};

/** What each signal needs before anything else can be done with it. */
const AMPLIFY: ((c: Ctx, a: string, b: string) => void)[] = [
  // Brain: two matched halves about one gold line, so what both hear cancels out.
  (c, a, b) => { comb(c, 14, 11.5, 28, 13, a, b); comb(c, 14, 28.5, 28, 13, a, b); line(c, 11, 26.5, 45, 26.5, GOLD_LIGHT, 1); },
  // Pressure: a thin silicon skin over a port, with a gauge on each side.
  (c, a) => {
    raised(c, 13, 11.5, 30, 30, "#b4bacd", 1.4);
    solid(c, [[13, 11.5], [43, 11.5], [36, 18.5], [20, 18.5]], "#d6dae6");
    solid(c, [[13, 41.5], [43, 41.5], [36, 34.5], [20, 34.5]], "#5d6488");
    block(c, 20, 18.5, 16, 16, "#9aa1bb");
    c.fillStyle = PIT; c.beginPath(); c.arc(28, 26.5, 3.2, 0, 7); c.fill();
    c.strokeStyle = "#fff"; c.lineWidth = 0.7; c.stroke();
    for (const [x, y, w, h] of [[24, 14, 8, 2], [24, 37, 8, 2], [15.5, 22.5, 2, 8], [38.5, 22.5, 2, 8]]) block(c, x, y, w, h, a);
  },
  // Heart: one large pair, with a gold return to the body.
  (c, a, b) => {
    comb(c, 16, 11, 26, 23, a, b, 2.9);
    trace(c, [[42, 24], [45, 24], [45, 40], [12.5, 40], [12.5, 33]], GOLD_LIGHT, 1.5);
  },
  // Skin: one very long folded resistor.
  (c, a) => {
    const fold = [[14, 12.5]];
    for (let i = 0; i < 7; i++) { const y = 12.5 + i * 4.6; fold.push([i % 2 ? 14 : 43, y], [i % 2 ? 14 : 43, y + 4.6]); }
    fold.pop();
    trace(c, fold.map(([x, y]) => [x + 0.8, y + 1]), "rgba(4,6,30,.7)", 1.9);
    trace(c, fold, a, 1.8);
    trace(c, fold.map(([x, y]) => [x, y - 0.5]), "rgba(255,255,255,.45)", 0.4);
  },
  // Oxygen: two lamp drivers, and an amplifier inside a guard ring. The lamps themselves are in the finger clip.
  (c, a, b) => {
    raised(c, 13.5, 11, 12, 9, DEEP[4], 1.3); block(c, 15, 12.5, 9, 2, a); block(c, 15, 16, 9, 1, GOLD_LIGHT);
    raised(c, 13.5, 33, 12, 9, "#3a46a6", 1.3); block(c, 15, 34.5, 9, 2, "#aab4f2"); block(c, 15, 38, 9, 1, "#aab4f2");
    c.strokeStyle = GOLD_LIGHT; c.lineWidth = 1.3; c.strokeRect(28.5, 13.5, 15, 26);
    comb(c, 31, 16, 10, 21, a, b, 2.3);
    line(c, 13, 26.5, 28, 26.5, a, 1);
  },
];

export function frontEnd(c: Ctx, L: Layout, i: number) {
  onBoard(c, L, i, () => {
    ceramic(c, [0, 1.5, 88, 50], [5, 5.5, 78, 42], 2.5);
    block(c, 11.5, 9.5, 66, 36, "rgba(3,5,24,.8)");
    block(c, 10.5, 8.5, 66, 36, SILICON);
    c.strokeStyle = LINE; c.lineWidth = 0.6; c.strokeRect(10.8, 8.8, 65.4, 35.4);
    // The way through: from the amplifier to the filter, and from there to every group of the converter.
    for (const o of [0, 1]) trace(c, [[44, 18 + o * 17], [46, 18 + o * 17], [46, 24.8 + o * 3.4], [50, 24.8 + o * 3.4]], LINE, 0.6);
    trace(c, [[59, 26.5], [62.2, 26.5]], LINE, 0.7);
    line(c, 62.2, 13, 62.2, 38.5, LINE, 0.7);
    for (const y of [13.2, 18.2, 23.2, 29.7, 38.5]) line(c, 62.2, y, 64.5, y, LINE, 0.6);
    AMPLIFY[i](c, INK[i], DEEP[i]);
    // Filter: gold capacitors, zigzag resistors, one small amplifier.
    for (const y of [11, 36.5]) for (const x of [48, 54.5]) {
      raised(c, x, y, 5.3, 5.3, GOLD_DARK); raised(c, x + 1, y + 1, 3.3, 3.3, GOLD, 0.4);
    }
    for (const y of [20, 33]) {
      const zig = [[48, y], ...[0, 1, 2, 3, 4, 5].map((q) => [49 + q * 2, y + (q % 2 ? -1.5 : 1.5)]), [60.5, y]];
      trace(c, zig.map(([x, v]) => [x + 0.5, v + 0.8]), "rgba(4,6,30,.7)", 1);
      trace(c, zig, "#c3c9f4", 0.8);
    }
    raised(c, 50, 23.5, 9, 6, "#0a0e38"); block(c, 51.5, 25, 1, 1, LINE);
    // Digitise: one, two, four and eight cells, all alike, and the comparator that reads them.
    for (let q = 0; q < 4; q++) for (let n = 0; n < 2 ** q; n++) {
      const wide = Math.min(4, 2 ** q);
      raised(c, 69.9 - wide * 1.45 + (n % 4) * 2.9, 12 + q * 5 + Math.floor(n / 4) * 3, 2.3, 2.3, COTTON, 0.6);
    }
    raised(c, 64.5, 36, 10.8, 5.6, "#0a0e38");
    for (let n = 0; n < 4; n++) block(c, 66 + n * 2.4, 37.6, 1.2, 2.4, GOLD);
  });
}
export function goldWires(c: Ctx, L: Layout, i: number) {
  onBoard(c, L, i, () => {
    for (const y of i === 1 || i === 3 ? [27] : [15, 27, 39]) bond(c, 7.5, y, 12, y, 1.6, 0.8, y === 27 ? INK[i] : GOLD);
    for (const y of [13, 20, 27, 34, 41]) bond(c, 75.5, y, 80.5, y, 1.6);
  });
}

// ── The large processor ──────────────────────────────────────

/** Draws in the die's own u and v. */
export function onDie(c: Ctx, L: Layout, draw: () => void) {
  c.save();
  c.translate(L.well[0], L.well[1]);
  if (L.die.turned) { c.translate(L.die.V, 0); c.rotate(Math.PI / 2); }
  draw();
  c.restore();
}
/** Puts a line on whole pixels of the screen, so that fine ones stay sharp. `px` is one of them, in units. */
function pixels(c: Ctx) {
  const m = c.getTransform(), flat = Math.abs(m.a) > 1e-6;
  const [a, e, d, f] = flat ? [m.a, m.e, m.d, m.f] : [m.b, m.f, m.c, m.e];
  return { px: 1 / Math.abs(a), u: (q: number) => (Math.round(q * a + e) - e) / a, v: (q: number) => (Math.round(q * d + f) - f) / d };
}
const usual = (L: Layout) => (L.die.z[1] + L.die.z[2]) / 2;

export function processor(c: Ctx, L: Layout) {
  const { U, V, z, lane, half, turned } = L.die;
  ceramic(c, L.chip, L.well, 4);
  onDie(c, L, () => {
    block(c, 4, 4, U - 8, V - 8, SILICON);
    c.strokeStyle = LINE; c.lineWidth = 0.6; c.strokeRect(4.5, 4.5, U - 9, V - 9);
    block(c, z[3], 5, U - z[3] - 5, V - 10, "#0f1446");
    // Supply rails on both sides of the die, tied down all the way along.
    for (const u of [2, U - 2]) {
      line(c, u, 5, u, V - 5, GOLD_DARK, 0.9);
      for (let v = 9; v < V - 6; v += 6) if (lane.every((q) => Math.abs(q - v) > 4)) block(c, u < 9 ? 1.4 : U - 5, v, 3.6, 1, GOLD_DARK);
    }
    between(c, L);
    for (const u of z.slice(1)) { line(c, u, 4, u, V - 4, "#070a28", 2.4); line(c, u, 4, u, V - 4, GOLD, 0.7); }

    const mid = usual(L), [fu, fv] = window_(L);
    lane.forEach((v, i) => {
      block(c, (z[1] + 4) / 2 + 1 - fu / 2, v - fv / 2, fu, fv, WINDOW);
      // The scale each reading is held against.
      const tall = turned ? 8 : 11, step = Math.abs(L.die.step) / 5;
      block(c, z[1] + 3, v - tall, z[2] - z[1] - 6, tall * 2, WINDOW);
      for (let q = -5; q <= 5; q++) line(c, mid + q * step, v + tall, mid + q * step, v + tall - (q % 5 ? 3 : 5), "rgba(247,242,230,.8)", 0.6);
      dial(c, L, v);
      const x = z[2] + (turned ? 16 : 36), h = (L.die.apart * (THREADS[i] + 1)) / 2 + 1;
      block(c, x, v - h, 2, 2 * h, GOLD_DARK);
      block(c, x + 0.3, v - h, 1.1, 2 * h, GOLD_LIGHT);
    });
  });
}
/** A feature window's size along u and v. */
const window_ = ({ die }: Layout): [number, number] => (die.turned ? [die.half * 2, Math.min(26, die.lane[1] - die.lane[0] - 2)] : [56, 40]);

/** What each zone keeps between its rows: the memory of the features, the ladder of the baseline, the switches of the weights. */
function between(c: Ctx, { die: { z, lane, half, turned } }: Layout) {
  for (let i = 0; i < 4; i++) {
    if (turned) {
      // A phone has room for the supply lines only.
      const v = (lane[i] + lane[i + 1]) / 2;
      for (const [a, b] of [[z[1] + 4, z[2] - 4], [z[2] + 4, z[3] - 4]])
        for (const o of [-1.3, 1.3]) {
          line(c, a, v + o, b, v + o, QUIET, 0.7);
          for (let u = a + 2; u < b; u += 5) block(c, u, v + o - 0.8, 1.2, 1.6, WIRE);
        }
      continue;
    }
    const a = lane[i] + half + 4, b = lane[i + 1] - half - 4;
    // Memory: two banks of cells either side of the strip that reads them, and the strip that picks a row.
    const end = b - 5;
    block(c, 7.5, a, 5, end - a, "#161c5a");
    for (let v = a + 0.6; v < end - 1; v += 1.9) { line(c, 8.2, v + 0.6, 11.8, v + 0.6, WIRE, 0.6); line(c, 12.5, v + 0.6, 62, v + 0.6, "#262f80", 0.35); }
    block(c, 36.6, a, 2.2, end - a, "#161c5a");
    for (let v = a + 0.6, n = i * 31; v < end - 1; v += 1.9)
      for (const from of [14, 40.2]) for (let q = 0; q < 11; q++) block(c, from + q * 2, v, 1.2, 1.2, ((n += 1) * n * 7) % 11 < 4 ? WIRE : QUIET);
    for (const [x, to, turn] of [[24, 31, 1], [37.7, 34.5, 2.2], [50, 38, 3.4]]) trace(c, [[x, end], [x, end + turn], [to, end + turn], [to, b + 4]], WIRE, 0.6);
    // Baseline: one folded resistor, tapped at every mark of the scale above it.
    const mid = (z[1] + z[2]) / 2, top = a + 3, low = b - 1, fold: number[][] = [];
    for (let q = -5; q <= 5; q++) {
      const x = mid + q * 5;
      line(c, x, lane[i] + 11.5, x, top, QUIET, 0.6);
      block(c, x - 0.7, top - 0.7, 1.4, 1.4, LINE);
      fold.push([x, top]);
      if (q < 5) fold.push([x, low], [x + 2.5, low], [x + 2.5, top]);
    }
    trace(c, fold, WIRE, 0.7);
    // Weights: lines that cross, joined at a few places that never change.
    const l = z[2] + 6, w = z[3] - 5, rows = Math.floor((b - a) / 4.4);
    for (let q = 0; q < 12; q++) line(c, l + q * 4.2, a, l + q * 4.2, b, QUIET, 0.6);
    for (let q = 0; q < rows; q++) {
      const v = a + 2.4 + q * 4.4;
      line(c, l - 2, v, w, v, WIRE, 0.6);
      for (const n of [(q * 5 + i) % 12, (q * 7 + i * 3 + 4) % 12]) { block(c, l + n * 4.2 - 1, v - 1, 2, 2, LINE); block(c, l + n * 4.2 - 0.4, v - 0.4, 0.8, 0.8, PIT); }
    }
    for (const o of [-1.6, 0, 1.6]) line(c, z[2] + 11 + o, lane[i] + 8, z[2] + 11 + o, a, WIRE, 0.5);
  }
}

/** A small brass dial with the draughtsman's stroke for "adjustable". It never moves. */
function dial(c: Ctx, L: Layout, v: number) {
  const x = L.die.z[2] + (L.die.turned ? 5 : 11), r = L.die.turned ? 4 : 7;
  const disc = (dx: number, dy: number, q: number, fill: string) => { c.fillStyle = fill; c.beginPath(); c.arc(x + dx, v + dy, q, 0, 7); c.fill(); };
  disc(0.8, 1.2, r + 0.8, "#070a28");
  disc(0, 0, r, GOLD);
  for (let a = 0; a < 24; a++) {
    const A = (a / 24) * Math.PI * 2;
    line(c, x + Math.cos(A) * r * 0.78, v + Math.sin(A) * r * 0.78, x + Math.cos(A) * r, v + Math.sin(A) * r, GOLD_DARK, 0.6);
  }
  disc(0, 0, r * 0.6, GOLD_LIGHT);
  for (const [s, w] of [[PIT, 1.4], [COTTON, 0.8]] as const) line(c, x - r * 1.2, v + r * 1.2, x + r * 1.3, v - r * 1.3, s, w);
}

/** The threads of row i as they can be drawn sharp on this screen: how many, how thick, and where each one runs and turns. */
function bundle(c: Ctx, { die: g }: Layout, i: number) {
  const p = pixels(c), wide = (THREADS[i] * g.tight) / p.px;
  // So many pixels from thread to thread, all but one of them bright.
  const pitch = wide / 3 >= 6 ? 3 : 2, count = Math.max(3, Math.floor(wide / pitch + 0.1)), thick = (pitch - 1) * p.px;
  const edge = p.u(g.U - 4 - BEFORE[i] * g.tight), gap = Math.max(pitch, Math.round((18 * (g.apart / 0.9)) / p.px / count)) * p.px;
  const first = p.v(g.lane[i] - ((count - 1) / 2) * gap - thick / 2) + thick / 2;
  return {
    count, thick, pitch: pitch * p.px,
    at(k: number) {
      const u = edge - k * pitch * p.px - thick / 2;
      return { u, v: first + k * gap, r: Math.min(7, Math.max(1, u - g.z[3] - 1)) };
    },
  };
}
const fan = (L: Layout) => L.die.z[2] + (L.die.turned ? 8 : 18);

// The weave: every colour crosses every other, warp over weft. Where it lies, in u and v.
function weave(L: Layout) {
  const { turned, U, V } = L.die, cell = turned ? 2.7 : 2.5, across = turned ? 10 : 20;
  /** Where the package ends, in v. */
  const rim = turned ? L.well[0] + V - L.chip[0] : L.chip[1] + L.chip[3] - L.well[1];
  return { cell, across, left: U - 4 - cell * across, wide: cell * across, top: L.weave, rows: Math.round((rim + 3 - L.weave) / cell), rim };
}
const cellColour = (i: number, j: number, across: number) => ((i + j) % 2 ? 4 - Math.floor((i / across) * 5) : Math.floor(j / 2) % 5);
/** The dark under the cloth, and the brass bar it ends in. */
export function weaveGround(c: Ctx, L: Layout) {
  const { left, wide, top, rows, cell, rim } = weave(L);
  onDie(c, L, () => {
    block(c, left + 1.2, L.die.V, wide + 1.2, rim - L.die.V, "rgba(40,30,60,.35)");
    block(c, left - 0.5, top, wide + 1, rows * cell, PIT);
    block(c, left - 2, rim + 2, wide + 4, 2.8, GOLD_DARK);
    block(c, left - 2, rim + 2, wide + 4, 2.2, GOLD);
    block(c, left - 2, rim + 2, wide + 4, 0.8, GOLD_LIGHT);
  });
}

/** On a phone: from the end of a wave down the side and across to the large processor. */
export function wayOut(L: Layout, i: number) {
  const y = L.row[i], side = L.w - 5 - i * 3.4, over = L.chip[1] - 3 - i * 3.2, x = L.well[0] + L.die.V - L.die.lane[i];
  return [[L.wx + L.ww + 2, y], [side, y], [side, over], [x, over], [x, L.well[1] + 4]];
}

/** All that belongs to one signal and stands still: its line from front end to loom, its threads, its share of the cloth. */
export function path(c: Ctx, L: Layout, i: number) {
  const g = L.die, y = L.row[i], v = g.lane[i], x0 = fan(L);
  line(c, L.bx + 88 * L.bs, y, L.wx - 3, y, INK[i], 1.2);
  if (!g.turned) {
    line(c, L.wx + L.ww + 2, y, L.chip[0], y, INK[i], 1.3);
    bond(c, L.chip[0] + 3, y, L.well[0] + 5, y, 2.5, 1.2, INK[i]);
    line(c, L.well[0] + 4, y, L.well[0] + 8, y, INK[i], 1.3);
  } else {
    // Down the side and across, each line outside the next, so none crosses another.
    c.lineJoin = "miter";
    trace(c, wayOut(L, i), INK[i], 1.3);
  }
  onDie(c, L, () => {
    line(c, g.z[1], v, x0, v, INK[i], 1.1);
    const b = bundle(c, L, i), w = weave(L), [near, far] = g.turned ? [4, 8] : [9, 18];
    for (const [stroke, width] of [[DEEP[i], b.pitch], [INK[i], b.thick]] as const) {
      c.strokeStyle = stroke; c.lineWidth = width; c.beginPath();
      for (let k = 0; k < b.count; k++) {
        const t = b.at(k);
        c.moveTo(x0, v);
        c.bezierCurveTo(x0 + near, v, x0 + near * 0.8, t.v, x0 + far, t.v);
        c.arcTo(t.u, t.v, t.u, t.v + t.r, t.r);
        c.lineTo(t.u, w.top + 1);
      }
      c.stroke();
    }
    for (let j = 0; j < w.rows; j++) for (let q = 0; q < w.across; q++) {
      if (cellColour(q, j, w.across) !== i) continue;
      const over = (q + j) % 2, x = w.left + q * w.cell, top = w.top + j * w.cell;
      block(c, x + (over ? 0.25 : 0), top + (over ? 0 : 0.25), w.cell - (over ? 0.5 : 0), w.cell - (over ? 0 : 0.5), INK[i]);
      if (!over) block(c, x, top + w.cell * 0.6, w.cell, w.cell * 0.18, "rgba(8,10,44,.35)");
    }
  });
}
/** Lines that lie on top of every row. */
export function usualLine(c: Ctx, L: Layout) {
  const u = usual(L);
  onDie(c, L, () => { line(c, u, 8, u, L.die.V - 8, "#070a28", 3); line(c, u, 8, u, L.die.V - 8, COTTON, 1.2); });
}

// ── What changes ─────────────────────────────────────────────

/** The reading against its usual level: a bar from the cotton line. `off` is its distance. */
export function slider(c: Ctx, L: Layout, i: number, off: number) {
  const g = L.die, mid = usual(L), d = off * g.step;
  onDie(c, L, () => block(c, Math.min(mid, mid + d), g.lane[i] - 2.2, Math.abs(d), 4.4, INK[i]));
}
/** The cotton diamond at its end. It lies over the line, so a reading close to the usual level is still seen whole. */
export function marker(c: Ctx, L: Layout, i: number, off: number) {
  const g = L.die, u = usual(L) + off * g.step, v = g.lane[i];
  const diamond = (q: number, fill: string) => solid(c, [[u, v - q], [u + q * 0.75, v], [u, v + q], [u - q * 0.75, v]], fill);
  onDie(c, L, () => { const q = g.turned ? 3.6 : 5; diamond(q + 1.5, "#070a28"); diamond(q, COTTON); });
}

/** The one thing taken from each signal, in its etched window. `m` is the state, `T` the moment it is read at. */
export function feature(c: Ctx, L: Layout, i: number, m: number, T: number, beats: Beat[]) {
  const { die: g } = L;
  const [fu, fv] = window_(L);
  const [W, H_] = g.turned ? [fv, fu] : [fu, fv];
  onDie(c, L, () => {
    c.translate((g.z[1] + 4) / 2 + 1, g.lane[i]);
    if (g.turned) c.rotate(-Math.PI / 2);
    c.beginPath(); c.rect(-W / 2, -H_ / 2, W, H_); c.clip();
    c.lineJoin = "round";
    DRAW[i](c, -W / 2 + 1, H_ / 2 - 3, W - 2, H_ - 7, m, T, beats);
  });
}

/** x and b: left end of the ground line. w and h: how far the drawing may reach. */
type Draw = (c: Ctx, x: number, b: number, w: number, h: number, m: number, T: number, beats: Beat[]) => void;
const ground = (c: Ctx, x: number, b: number, w: number) => line(c, x, b, x + w, b, "rgba(247,242,230,.7)", 0.7);
const DRAW: Draw[] = [
  // Two humps: calm waves pale, busy waves strong.
  (c, x, b, w, h, m) => {
    const X = (f: number) => x + ((f - 1) / 33) * w, Y = (f: number) => b - h * Math.min(1, Math.sqrt(spectrum(f, m)) / 8.2);
    for (const [from, to, a] of [[7.5, 13, 0.35], [13, 30, 0.9]]) {
      const o = [[X(from), b]];
      for (let f = from; f <= to; f += 0.5) o.push([X(f), Y(f)]);
      const was = c.globalAlpha;
      c.globalAlpha = was * a; solid(c, [...o, [X(to), b]], INK[0]); c.globalAlpha = was;
    }
    const o = [];
    for (let f = 1.6; f <= 34; f += 0.5) o.push([X(f), Y(f)]);
    trace(c, o, INK[0], 1.2);
    ground(c, x, b, w);
  },
  // The beats the cuff feels, the tallest marked.
  (c, x, b, w, h, m) => {
    const top = strongest(m), pitch = w / CUFF_BEATS;
    for (let k = 0; k < CUFF_BEATS; k++) {
      const v = h * 0.88 * cuffBeat(k, m);
      block(c, x + (k + 0.2) * pitch, b - v, pitch * 0.6, v, k === Math.floor(top) ? COTTON : INK[1]);
    }
    c.setLineDash([2, 1.6]); line(c, x + top * pitch, b - h - 3, x + top * pitch, b, COTTON, 0.8); c.setLineDash([]);
    ground(c, x, b, w);
  },
  // The gaps between the beats just drawn.
  (c, x, b, w, h, _m, T, beats) => {
    const seen = beats.filter((q) => q.r <= T).slice(-6), last = seen[seen.length - 1];
    if (!last) return;
    const k = w / 3.9, slide = (1 - ease((T - last.r) / 0.16)) * last.gap * k;
    const at = seen.map((q) => x + w - 3 - (last.r - q.r) * k + slide), top = b - h * 0.9;
    ground(c, x, b, w);
    at.forEach((p, j) => {
      trace(c, [[p - 3, b], [p - 1.5, b], [p, b - h * 0.62], [p + 1.5, b], [p + 3, b]], INK[2], 1.1);
      line(c, p, b - h * 0.68, p, b - h, COTTON, 0.6);
      if (!j) return;
      const a = at[j - 1];
      line(c, a + 0.5, top, p - 0.5, top, COTTON, 0.7);
      for (const [e, d] of [[a + 0.6, 1], [p - 0.6, -1]]) solid(c, [[e, top], [e + 2.8 * d, top - 1.5], [e + 2.8 * d, top + 1.5]], COTTON);
    });
  },
  // The level of the skin, and its rises above it.
  (c, x, b, w, h, m) => {
    const level = b - h * mix(0.2, 0.55, m), was = c.globalAlpha;
    c.globalAlpha = was * 0.38; block(c, x, level, w, b - level, INK[3]); c.globalAlpha = was;
    const o = [];
    for (let q = 0; q <= 1.001; q += 0.025) {
      let v = 0;
      for (const [at, tall] of [[0.06, 0.7], [0.36, 1], [0.66, 0.8]]) v += tall * skinShape((q - at) * 16);
      o.push([x + q * w, level - h * v * mix(0.05, 0.3, m)]);
    }
    trace(c, o, INK[3], 1.3);
    c.setLineDash([2, 1.6]); line(c, x, level, x + w, level, COTTON, 0.8); c.setLineDash([]);
    ground(c, x, b, w);
  },
  // The red pulse beside the infrared pulse. Between them they give the oxygen, so they hardly change.
  (c, x, b, w, h, m) => {
    const shrink = mix(1, 0.86, m);
    for (const [at, tall, colour] of [[x + 1, 0.46, "#ff6a78"], [x + w * 0.54, 0.95, INK[4]]] as const) {
      const o = [];
      for (let q = 0; q <= 1; q += 0.04) o.push([at + q * w * 0.44, b - h * tall * shrink * (ease(q / 0.24) * Math.exp(-Math.max(0, q - 0.2) * 3.1) + 0.12 * Math.exp(-(((q - 0.5) / 0.09) ** 2)))]);
      trace(c, o, colour, 1.3);
      line(c, at, b - h * tall * shrink * 0.99, at + w * 0.3, b - h * tall * shrink * 0.99, COTTON, 0.7);
    }
    ground(c, x, b, w);
  },
];

/** A strip of wave, x from 0 to 1 across it. */
export function strip(c: Ctx, L: Layout, i: number, xs: number[], ys: number[], pen: number | null, upTo: number) {
  const { wx, ww, wh } = L, mid = L.row[i], floor = mid + wh + 3;
  const Y = (v: number) => mid - wh * clamp(v, -1.2, 1.2);
  const was = c.globalAlpha;
  c.globalAlpha = was * 0.4; c.strokeStyle = INK[i]; c.lineWidth = 0.6; c.beginPath();
  for (let j = 0, next = 0; j < xs.length; j++)
    if (xs[j] * ww >= next - 1e-6 && xs[j] <= upTo) { c.moveTo(wx + xs[j] * ww, floor); c.lineTo(wx + xs[j] * ww, Y(ys[j])); next += 2.4; }
  c.stroke(); c.globalAlpha = was;
  line(c, wx - 2, floor, wx - 2 + (ww + 4) * upTo, floor, "rgba(247,242,230,.5)", 0.7);
  curve(c, L, xs, ys, mid, INK[i], L.phone ? 1.4 : 1.5, pen, upTo);
}
/** The line itself, with a small gap just ahead of the pen. */
export function curve(c: Ctx, { wx, ww, wh }: Layout, xs: number[], ys: number[], mid: number, stroke: string, width: number, pen: number | null, upTo: number) {
  c.strokeStyle = stroke; c.lineWidth = width; c.lineJoin = "round"; c.beginPath();
  let down = false;
  for (let j = 0; j < xs.length && xs[j] <= upTo; j++) {
    if (pen !== null && xs[j] > pen && xs[j] < pen + 5 / ww) { down = false; continue; }
    const x = wx + xs[j] * ww, y = mid - wh * clamp(ys[j], -1.2, 1.2);
    if (down) c.lineTo(x, y); else c.moveTo(x, y);
    down = true;
  }
  c.stroke();
}

/** The thread each running sample takes: never the one beside the last. */
const TAKES = [3, 0, 4, 1, 5, 2];
/** Short bright lengths that run down the threads while a value is on its way to the score, evenly spaced on one lap. */
export function samples(c: Ctx, L: Layout, i: number, T: number) {
  const g = L.die, from = g.z[2] + (g.turned ? 18 : 38), speed = g.turned ? 70 : 120, l = g.turned ? 4 : 6;
  onDie(c, L, () => {
    const b = bundle(c, L, i), lap = b.at(0).u - from + L.weave - g.lane[i], count = Math.min(6, Math.floor(lap / (l * 4.5)));
    c.lineCap = "round"; c.lineWidth = Math.max(b.thick, g.turned ? 0.8 : 1.1); c.strokeStyle = "#fffdf4"; c.beginPath();
    for (let q = 0; q < count; q++) {
      const t = b.at(TAKES[q] % b.count), turn = t.u - t.r - from;
      const p = ((T * speed) / lap + q / count + i * 0.13) % 1 * lap;
      if (p < turn - l) { c.moveTo(from + p, t.v); c.lineTo(from + p + l, t.v); }
      else { const v = t.v + t.r + p - turn - t.r; if (p > turn + t.r && v < L.weave) { c.moveTo(t.u, v); c.lineTo(t.u, Math.min(v + l, L.weave)); } }
    }
    c.stroke(); c.lineCap = "butt";
  });
}

const BENDS = 40;
/**
 * The edges between the strands of the cord that hangs from the weave to the scale, with the score at its end. Each edge
 * is its own curve: those on the inside of a bend turn early and tight, those outside late and wide, so none ever cross.
 * `run` is how much of its way it has come out of the bar, 0 to 1.
 */
export function strands(L: Layout, score: number, run = 1) {
  const { x0, x1, y } = L.scale, sx = mix(x0, x1, score / 100), w = weave(L), count = L.phone ? 10 : 20;
  const edges: number[][][] = [];
  for (let q = 0; q <= count; q++) {
    const o = q / count - 0.5;
    let p: number[][];
    if (L.phone) {
      // Out to the left, a little slack, then up to the scale from below.
      const x = L.chip[0] - 5, end = y + 7, v = L.well[1] + w.left + w.wide / 2 + o * 24, reach = x - sx, e = sx - o * 12;
      p = [[x, v], [x - reach * (0.42 + o * 0.16), v], [e, end + 32 + o * 26], [e, end]];
    } else {
      // Straight down out of the bar, over to the score, and straight down again.
      const a = L.well[0] + w.left + w.wide / 2, top = L.chip[1] + L.chip[3] + 5, end = y - 5, h = end - top - 5;
      const g = -clamp((sx - a) / 60, -1, 1) * o * 2, x = a + o * w.wide, e = sx + o * 27;
      p = [[x, top + 5], [x, top + 5 + h * (0.52 + 0.4 * g)], [e, end - h * (0.52 - 0.4 * g)], [e, end]];
      edges.push([[x, top]]);
    }
    const way = edges[q] ?? (edges[q] = []);
    for (let j = 0; j <= BENDS; j++) {
      const t = (run * j) / BENDS, u = 1 - t, k = [u ** 3, 3 * u * u * t, 3 * u * t * t, t ** 3];
      way.push([0, 1].map((n) => k.reduce((sum, f, m) => sum + f * p[m][n], 0)));
    }
  }
  return { sx, count, edges };
}

/** The finished cloth, let go to the scale. Its brass end points at the score. `run` is how much of it hangs, `row` how bright each colour is. */
export function cord(c: Ctx, L: Layout, score: number, run: number, row: number[]) {
  if (run <= 0) return;
  const { sx, count, edges } = strands(L, score, run), last = edges[0].length - 1;
  const was = c.globalAlpha, left = edges[0], right = edges[count];
  solid(c, [...left, ...[...right].reverse()], "#0a0d32");
  c.strokeStyle = "#0a0d32"; c.lineWidth = 1.6;
  for (const e of [left, right]) { c.beginPath(); for (let j = 0; j <= last; j++) c.lineTo(e[j][0], e[j][1]); c.stroke(); }
  for (let i = 0; i < 5; i++) {
    c.globalAlpha = was * row[i];
    c.fillStyle = INK[i]; c.beginPath();
    for (let q = i; q < count; q += 5) {
      const a = edges[q], b = edges[q + 1];
      const inset = (j: number, k: number) => [mix(a[j][0], b[j][0], k), mix(a[j][1], b[j][1], k)] as const;
      for (let j = 0; j <= last; j++) { if (j) c.lineTo(...inset(j, 0.16)); else c.moveTo(...inset(j, 0.16)); }
      for (let j = last; j >= 0; j--) c.lineTo(...inset(j, 0.84));
      c.closePath();
    }
    c.fill();
  }
  c.globalAlpha = was;
  if (L.phone) {
    if (run < 1) return;
    const top = L.scale.y + 4.5;
    block(c, sx - 8.5, top, 17, 2.8, GOLD_DARK); block(c, sx - 8.5, top, 17, 2.2, GOLD); block(c, sx - 8.5, top, 17, 0.8, GOLD_LIGHT);
    solid(c, [[sx - 3.5, top], [sx + 3.5, top], [sx, L.scale.y + 1.5]], GOLD_LIGHT);
    return;
  }
  // The brass end rides down on the cord and comes to rest on the scale.
  const [x1, y1] = left[last], [x2, y2] = right[last], half = Math.max(16, Math.hypot(x2 - x1, y2 - y1) / 2 + 2);
  c.save();
  c.translate((x1 + x2) / 2, (y1 + y2) / 2 - 2); c.rotate(Math.atan2(y2 - y1, x2 - x1));
  block(c, -half, 0, half * 2, 4, GOLD_DARK); block(c, -half, 0, half * 2, 3, GOLD); block(c, -half, 0, half * 2, 1, GOLD_LIGHT);
  solid(c, [[-4, 4], [4, 4], [0, 8]], GOLD_LIGHT);
  c.restore();
}

/** The same hardware as a draughtsman first sets it out: fine cotton outlines, before anything is filled in. */
export function draft(c: Ctx, L: Layout) {
  c.strokeStyle = COTTON; c.lineWidth = 0.8;
  const box = (x: number, y: number, w: number, h: number, q = 0) => { c.beginPath(); c.roundRect(x, y, w, h, q); c.stroke(); };
  for (let i = 0; i < 5; i++) onBoard(c, L, i, () => {
    box(0, 1.5, 88, 50, 2.6); box(2.6, 3.1, 82.8, 46.8, 2); box(10.8, 8.8, 65.4, 35.4);
    box(14, 12, 29, 29); for (const x of [48, 54.5]) for (const y of [11, 36.5]) box(x, y, 5.3, 5.3);
    box(50, 23.5, 9, 6); box(64.5, 12, 10.8, 20); box(64.5, 36, 10.8, 5.6);
  });
  const [x, y, w, h] = L.chip, [a, b, q, p] = L.well, { U, V, z, lane } = L.die, [fu, fv] = window_(L);
  box(x, y, w, h, 2.6); box(a - 2.4, b - 2.4, q + 4.8, p + 4.8, 2);
  onDie(c, L, () => {
    c.strokeStyle = COTTON; c.lineWidth = 0.8;
    box(4.5, 4.5, U - 9, V - 9);
    for (const u of z.slice(1)) line(c, u, 5, u, V - 5, COTTON, 0.8);
    const tall = L.die.turned ? 8 : 11;
    for (const v of lane) {
      box((z[1] + 4) / 2 + 1 - fu / 2, v - fv / 2, fu, fv);
      box(z[1] + 3, v - tall, z[2] - z[1] - 6, tall * 2);
      c.beginPath(); c.arc(z[2] + (L.die.turned ? 5 : 11), v, L.die.turned ? 4 : 7, 0, 7); c.stroke();
    }
  });
}

/** Lets one stage speak: the other three go quiet. `dim` is 0 to 1 for each. */
export function quietStages(c: Ctx, L: Layout, dim: number[]) {
  const { U, V, z } = L.die, w = weave(L);
  onDie(c, L, () => dim.forEach((d, i) => {
    if (d <= 0) return;
    const from = i ? z[i] : 2, to = i < 3 ? z[i + 1] : U - 2, shade = `rgba(13,17,64,${(0.6 * d).toFixed(3)})`;
    block(c, from, 2, to - from, V - 4, shade);
    // The cloth runs on over the edge of the package.
    if (i === 3) block(c, w.left, V - 2, w.wide, w.top + w.rows * w.cell - V + 2, shade);
  }));
}
