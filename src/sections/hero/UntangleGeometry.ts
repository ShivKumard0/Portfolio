/** Layout and string maths for <Untangle />. Pure functions, no React. */

export type Pt = [number, number];

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const span = (v: number, a: number, b: number) => clamp((v - a) / (b - a));
export const easeInOut = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
export const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
export const easeOutBack = (t: number) =>
  1 + 2.4 * Math.pow(t - 1, 3) + 1.4 * Math.pow(t - 1, 2);

/** Size and resting place of a loose paper. Position is a fraction of the desk. */
interface Loose {
  /** [width, height] when roomy / compact */
  d: Pt;
  m: Pt;
  at: Pt;
  atM: Pt;
  rot: number;
}

/** The six papers that become the six steps, in process order. */
export const SLIPS: (Loose & { pin: Pt })[] = [
  { d: [184, 176], m: [134, 116], at: [0.185, 0.2], atM: [0.187, 0.18], rot: -9, pin: [0.1, -0.4] },
  { d: [262, 154], m: [172, 108], at: [0.71, 0.17], atM: [0.7, 0.16], rot: 5, pin: [-0.4, -0.4] },
  { d: [156, 156], m: [98, 98], at: [0.49, 0.47], atM: [0.52, 0.46], rot: -7, pin: [0.04, -0.4] },
  { d: [214, 142], m: [130, 98], at: [0.205, 0.632], atM: [0.215, 0.63], rot: 9, pin: [0.42, -0.4] },
  { d: [168, 206], m: [114, 134], at: [0.815, 0.62], atM: [0.81, 0.61], rot: 8, pin: [0.3, -0.42] },
  { d: [256, 132], m: [190, 92], at: [0.42, 0.868], atM: [0.43, 0.875], rot: -4, pin: [-0.475, -0.4] },
];

/** Everything else on the desk. Each scrap is swept into the step it belonged to. */
export const SCRAPS: (Loose & { id: string; to: number })[] = [
  { id: "approved", d: [178, 44], m: [134, 32], at: [0.205, 0.425], atM: [0.2, 0.43], rot: 5, to: 1 },
  { id: "version", d: [148, 44], m: [108, 32], at: [0.86, 0.365], atM: [0.83, 0.345], rot: -6, to: 1 },
  { id: "stores", d: [116, 112], m: [88, 74], at: [0.593, 0.682], atM: [0.515, 0.68], rot: 13, to: 2 },
  { id: "ref", d: [172, 40], m: [112, 30], at: [0.82, 0.93], atM: [0.815, 0.945], rot: -7, to: 5 },
  { id: "pending", d: [168, 58], m: [106, 40], at: [0.427, 0.28], atM: [0.36, 0.33], rot: -14, to: 0 },
];

interface Rect { x: number; y: number; w: number; h: number }

export interface Geo {
  W: number;
  H: number;
  /** tight window: narrow or short. The papers only shrink when it is narrow. */
  compact: boolean;
  /** narrow: small papers, no step descriptions */
  phone: boolean;
  /** the smaller set of papers and its own string: a phone, or a narrow column */
  small: boolean;
  /** grows type and hardware on big stages; 1 everywhere else */
  z: number;
  /** scale applied to loose papers */
  ms: number;
  win: Rect;
  head: number;
  /** x of the straightened string */
  gx: number;
  rows: Rect[];
  met: Rect;
  rail: { y: number; x0: number; x1: number };
  btn: { w: number; h: number };
  bead: number;
  /** height of the area above the rail */
  desk: number;
}

export function geometry(W: number, H: number): Geo {
  const phone = W < 470;
  const small = W < 580;
  const compact = phone || H < 540;
  const z = compact ? 1 : clamp(Math.min(W / 650, H / 680), 1, 1.35);
  const desk = H - (compact ? 54 : 60 * z);
  const win = { x: 3, y: 3, w: W - 6, h: desk - 3 };
  const head = compact ? 42 : 58 * z;
  const pad = compact ? 8 : 12 * z;
  const metH = phone ? 96 : compact ? 66 : 88 * z;
  const gut = compact ? 34 : 52 * z;
  const gap = compact ? 4 : 6 * z;
  const btn = phone ? { w: 128, h: 44 } : { w: 156 * z, h: 46 * z };
  const bead = compact ? 40 : 44 * z;
  const gx = win.x + gut / 2 + (compact ? 0 : 1);
  const pitch = (win.h - head - metH - pad * 2 + gap) / 6;
  const x = win.x + gut;
  const w = win.w - gut - pad;
  return {
    W, H, compact, phone, small, z, btn, bead, win, head, gx, desk,
    rows: Array.from({ length: 6 }, (_, k) => ({ x, y: win.y + head + k * pitch, w, h: pitch - gap })),
    // the lower bounds keep the smallest writing on the papers at 14px
    ms: small ? clamp(Math.min(W / 350, desk / 430), 1, 1.35) : clamp(Math.min(W / 600, desk / 546), 0.88, 1.5),
    met: { x, y: win.y + win.h - pad - metH, w, h: metH },
    rail: { y: desk + (compact ? 30 : 34 * z), x0: gx + (compact ? 10 : 6), x1: W - btn.w - bead / 2 - (phone ? 14 : 24) },
  };
}

export const looseSize = (s: Loose, g: Geo): Pt => (g.small ? s.m : s.d);
export const loosePos = (s: Loose, g: Geo): Pt => {
  const [fx, fy] = g.small ? s.atM : s.at;
  return [fx * g.W, fy * g.desk];
};

/* ── The string ─────────────────────────────────────────────── */

export const LEAD = 20;
export const TAIL = 22;
export const PER_SEG = 46;
export const N_SAMPLES = LEAD + PER_SEG * 5 + 1 + TAIL;
/** samples per drawn chunk; chunks are painted in order so crossings read as over/under */
export const CHUNK = 5;
export const N_CHUNKS = Math.ceil((N_SAMPLES - 1) / CHUNK);

/**
 * Hand-laid route of the tangle, as fractions of the desk: the loose end, then the
 * waypoints between each pair of pins. It bunches up in the gaps between papers so
 * the writing on them stays readable.
 */
const LOOSE_END: Pt[] = [[0.024, 0.134], [0.009, 0.079], [0.044, 0.022], [0.098, 0.027], [0.091, 0.076], [0.053, 0.066], [0.078, 0.020], [0.144, 0.022]];
const ROUTE: Pt[][] = [
  [[0.267, 0.024], [0.350, 0.049], [0.428, 0.134], [0.394, 0.181], [0.350, 0.134], [0.394, 0.055], [0.461, 0.079], [0.456, 0.159], [0.400, 0.147], [0.417, 0.049], [0.483, 0.015]],
  [[0.589, 0.007], [0.767, 0.015], [0.950, 0.032], [0.976, 0.147], [0.956, 0.283], [0.844, 0.330], [0.733, 0.336], [0.650, 0.385], [0.658, 0.476], [0.709, 0.458], [0.694, 0.366], [0.633, 0.330], [0.556, 0.317]],
  [[0.422, 0.330], [0.333, 0.344], [0.300, 0.372], [0.350, 0.418], [0.373, 0.482], [0.328, 0.515], [0.296, 0.491], [0.333, 0.462], [0.380, 0.501]],
  [[0.413, 0.598], [0.439, 0.684], [0.480, 0.665], [0.456, 0.608], [0.413, 0.642], [0.447, 0.711], [0.498, 0.647], [0.567, 0.562], [0.661, 0.559], [0.691, 0.501], [0.647, 0.433], [0.667, 0.366], [0.713, 0.405], [0.678, 0.482], [0.653, 0.537], [0.702, 0.523], [0.733, 0.418], [0.833, 0.405]],
  [[0.972, 0.537], [0.987, 0.696], [0.956, 0.818], [0.856, 0.861], [0.750, 0.836], [0.678, 0.845], [0.664, 0.904], [0.733, 0.910], [0.750, 0.849], [0.678, 0.818], [0.642, 0.873], [0.622, 0.955], [0.456, 0.972], [0.289, 0.974], [0.194, 0.940], [0.184, 0.855]],
];

/** The same for the smaller papers, where the papers sit closer and the gaps between them are elsewhere. */
const LOOSE_END_M: Pt[] = [[0.023, 0.072], [0.040, 0.026], [0.091, 0.017], [0.126, 0.043], [0.097, 0.068], [0.069, 0.047], [0.097, 0.017], [0.160, 0.017]];
const ROUTE_M: Pt[][] = [
  [[0.251, 0.030], [0.320, 0.021], [0.389, 0.055], [0.446, 0.098], [0.423, 0.140], [0.377, 0.115], [0.400, 0.068], [0.451, 0.026], [0.497, 0.019]],
  [[0.549, 0.015], [0.657, 0.015], [0.829, 0.030], [0.954, 0.043], [0.983, 0.128], [0.980, 0.245], [0.931, 0.298], [0.829, 0.296], [0.697, 0.298], [0.623, 0.285], [0.580, 0.311], [0.611, 0.336], [0.651, 0.315], [0.617, 0.289], [0.560, 0.304], [0.526, 0.332]],
  [[0.474, 0.347], [0.411, 0.345], [0.380, 0.379], [0.380, 0.436], [0.371, 0.481], [0.331, 0.511], [0.297, 0.494], [0.320, 0.472], [0.366, 0.485], [0.391, 0.523]],
  [[0.406, 0.596], [0.457, 0.604], [0.500, 0.587], [0.503, 0.557], [0.463, 0.545], [0.434, 0.566], [0.469, 0.598], [0.531, 0.587], [0.594, 0.566], [0.651, 0.532], [0.666, 0.481], [0.674, 0.434], [0.714, 0.404], [0.754, 0.421], [0.731, 0.447], [0.691, 0.434], [0.714, 0.404], [0.789, 0.402], [0.874, 0.426]],
  [[0.980, 0.511], [0.997, 0.564], [0.991, 0.681], [0.971, 0.783], [0.903, 0.834], [0.811, 0.855], [0.754, 0.847], [0.749, 0.813], [0.789, 0.800], [0.823, 0.826], [0.789, 0.855], [0.714, 0.860], [0.663, 0.877], [0.657, 0.928], [0.606, 0.966], [0.486, 0.979], [0.314, 0.987], [0.171, 0.994], [0.097, 0.962], [0.069, 0.894], [0.097, 0.826]],
];

/** Smooth curve through pts, resampled to n evenly spaced points (end excluded). */
function smooth(pts: Pt[], n: number): Pt[] {
  const fine: Pt[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    const f = (j: 0 | 1, u: number) =>
      0.5 * (2 * p1[j] + (p2[j] - p0[j]) * u + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * u * u + (3 * p1[j] - p0[j] - 3 * p2[j] + p3[j]) * u * u * u);
    for (let u = 0; u < 16; u++) fine.push([f(0, u / 16), f(1, u / 16)]);
  }
  fine.push(pts[pts.length - 1]);
  return resample(fine, n);
}

function resample(fine: Pt[], n: number): Pt[] {
  const len = [0];
  for (let i = 1; i < fine.length; i++) len.push(len[i - 1] + Math.hypot(fine[i][0] - fine[i - 1][0], fine[i][1] - fine[i - 1][1]));
  const total = len[len.length - 1];
  const out: Pt[] = [];
  for (let k = 0, i = 0; k < n; k++) {
    const want = (total * k) / n;
    while (i < len.length - 2 && len[i + 1] < want) i++;
    const u = (want - len[i]) / (len[i + 1] - len[i] || 1);
    out.push([lerp(fine[i][0], fine[i + 1][0], u), lerp(fine[i][1], fine[i + 1][1], u)]);
  }
  return out;
}

export interface StringModel {
  mess: Pt[];
  clean: Pt[];
  /** 0..1 position along the process; drives when each bit straightens */
  t: number[];
  /** which drawn chunks run underneath the papers */
  behind: boolean[];
}

/** Is this point on any loose paper (with a little margin)? */
function onPaper([x, y]: Pt, g: Geo): boolean {
  return [...SLIPS, ...SCRAPS].some((s) => {
    const [w, h] = looseSize(s, g);
    const [cx, cy] = loosePos(s, g);
    const a = (-s.rot * Math.PI) / 180;
    const dx = x - cx;
    const dy = y - cy;
    const m = 5;
    return (
      Math.abs(dx * Math.cos(a) - dy * Math.sin(a)) < (w * g.ms) / 2 + m &&
      Math.abs(dx * Math.sin(a) + dy * Math.cos(a)) < (h * g.ms) / 2 + m
    );
  });
}

/**
 * Weave the string: each unpinned pass across paper goes under it, bar every third.
 * Over/under only swaps on bare desk, so the string never looks cut.
 */
function weave(mess: Pt[], g: Geo): boolean[] {
  const last = mess.length - 1;
  const over = Array.from({ length: N_CHUNKS }, (_, c) => {
    for (let i = c * CHUNK; i <= (c + 1) * CHUNK && i <= last; i++) if (onPaper(mess[i], g)) return true;
    return false;
  });
  const pinned = (c: number) => {
    if ((c + 1) * CHUNK >= last || c * CHUNK <= LEAD) return true;
    for (let i = c * CHUNK; i <= (c + 1) * CHUNK; i++) if ((i - LEAD) % PER_SEG === 0) return true;
    return false;
  };
  const out: boolean[] = Array(N_CHUNKS).fill(false);
  let n = 0;
  for (let c = 0; c < N_CHUNKS; ) {
    if (!over[c]) {
      c++;
      continue;
    }
    let e = c;
    let pin = false;
    while (e < N_CHUNKS && over[e]) pin = pinned(e++) || pin;
    if (!pin && n++ % 3 !== 2) out.fill(true, c, e);
    c = e;
  }
  return out;
}

/** Where the pin of paper k sits while the paper is loose. */
function messPin(k: number, g: Geo): Pt {
  const s = SLIPS[k];
  const [w, h] = looseSize(s, g);
  const [cx, cy] = loosePos(s, g);
  const a = (s.rot * Math.PI) / 180;
  const px = s.pin[0] * w * g.ms;
  const py = s.pin[1] * h * g.ms;
  return [cx + px * Math.cos(a) - py * Math.sin(a), cy + px * Math.sin(a) + py * Math.cos(a)];
}

export const cleanPin = (k: number, g: Geo): Pt => [g.gx, g.rows[k].y + g.rows[k].h / 2];

export function buildString(g: Geo): StringModel {
  const mess: Pt[] = [];
  const clean: Pt[] = [];
  const t: number[] = [];
  const px = ([x, y]: Pt): Pt => [x * g.W, y * g.desk];
  const c0 = cleanPin(0, g);
  mess.push(...smooth([...(g.small ? LOOSE_END_M : LOOSE_END).map(px), messPin(0, g)], LEAD));
  for (let i = 0; i < LEAD; i++) {
    const back = 1 - i / LEAD;
    clean.push([c0[0], c0[1] - back * (g.rows[0].h / 2 + (g.compact ? 6 : 9))]);
    t.push(0);
  }
  for (let k = 0; k < 5; k++) {
    mess.push(...smooth([messPin(k, g), ...(g.small ? ROUTE_M : ROUTE)[k].map(px), messPin(k + 1, g)], PER_SEG));
    const ca = cleanPin(k, g);
    const cb = cleanPin(k + 1, g);
    for (let i = 0; i < PER_SEG; i++) {
      const s = i / PER_SEG;
      clean.push([lerp(ca[0], cb[0], s), lerp(ca[1], cb[1], s)]);
      t.push((k + s) / 5);
    }
  }
  mess.push(messPin(5, g));
  clean.push(cleanPin(5, g));
  t.push(1);
  return { mess, clean, t, behind: weave(mess, g) };
}

/** The end you hold: from the last pin down to the rail, then along it to the knob. */
export function tailPoint(i: number, from: Pt, knobX: number, g: Geo): Pt {
  const drop = 13;
  const r = 14;
  const y = g.rail.y;
  if (i <= drop) {
    const s = i / drop;
    const q = 1 - s;
    const ey = y - r;
    const c1: Pt = [lerp(from[0], g.gx, 0.25), lerp(from[1], ey, 0.6)];
    const c2: Pt = [g.gx, lerp(from[1], ey, 0.55)];
    return [
      q * q * q * from[0] + 3 * q * q * s * c1[0] + 3 * q * s * s * c2[0] + s * s * s * g.gx,
      q * q * q * from[1] + 3 * q * q * s * c1[1] + 3 * q * s * s * c2[1] + s * s * s * ey,
    ];
  }
  const n = i - drop;
  if (n <= 4) {
    const s = n / 4;
    const q = 1 - s;
    return [g.gx + s * s * r, q * q * (y - r) + 2 * q * s * y + s * s * y];
  }
  const s = (n - 4) / (TAIL - drop - 4);
  return [lerp(g.gx + r, Math.max(g.gx + r, knobX), s), y];
}

/** Catmull-Rom through pts[a..b] as cubic béziers. Where a short piece meets a long one the handles are cut short, so it cannot kink. */
export function pathThrough(pts: Pt[], a: number, b: number): string {
  const f = (n: number) => n.toFixed(1);
  let d = `M${f(pts[a][0])} ${f(pts[a][1])}`;
  for (let i = a; i < b; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    const most = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) * 2.2;
    const h1 = 1 / Math.max(6, (6 * Math.hypot(p2[0] - p0[0], p2[1] - p0[1])) / (most || 1));
    const h2 = 1 / Math.max(6, (6 * Math.hypot(p3[0] - p1[0], p3[1] - p1[1])) / (most || 1));
    d += `C${f(p1[0] + (p2[0] - p0[0]) * h1)} ${f(p1[1] + (p2[1] - p0[1]) * h1)} ${f(p2[0] - (p3[0] - p1[0]) * h2)} ${f(p2[1] - (p3[1] - p1[1]) * h2)} ${f(p2[0])} ${f(p2[1])}`;
  }
  return d;
}
