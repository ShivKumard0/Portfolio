// Drawing kit for every textile on the site. Text never sits directly on cloth.
import { KEEP } from "./revive";

export const DYE = {
  lac: "#e0467f",
  sky: "#3f93e6",
  leaf: "#1fa070",
  madder: "#ee6a35",
  turmeric: "#ffc63d",
  cotton: "#f7f5ee",
  indigo: "#1b2160",
  deep: "#12164a",
} as const;
export type Dye = keyof typeof DYE;
export const FOUR: Dye[] = ["lac", "sky", "leaf", "madder"];

type MotifFn = (x: number, y: number, cols: number, rows: number, dyes: Dye[]) => Dye;

export const rng = (seed: number) => () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

export function fit(canvas: HTMLCanvasElement) {
  const { width, height } = canvas.getBoundingClientRect();
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  const ctx = canvas.getContext("2d", KEEP);
  ctx?.scale(ratio, ratio);
  return { ctx, width, height };
}

/** Stepped ikat diamond. x and y are in cells; P and Q are the repeat. */
export function diamond(x: number, y: number, P: number, Q: number, dye: Dye): Dye {
  const dx = Math.abs((x % P) - P / 2);
  const dy = Math.abs((((y % Q) + Q) % Q) - Q / 2);
  const s = dx / (P / 2) + dy / (Q / 2);
  if (s < 0.14) return "turmeric";
  if (s < 0.26) return "deep";
  if (s < 0.44) return "cotton";
  if (s < 0.52) return "deep";
  if (s < 0.84) return dye;
  if (s < 0.95) return "cotton";
  if (s < 1.12) return "deep";
  if (s > 1.74) return "turmeric";
  if (s > 1.6) return "deep";
  if (s > 1.4) return dye;
  return "indigo";
}

const BARS = [0.3, 0.36, 0.34, 0.45, 0.42, 0.52, 0.5, 0.6, 0.58, 0.92, 0.66, 0.7];

export const MOTIF = {
  chevron: (x, y, _c, R, d) => {
    if (y < 1 || y >= R - 1) return d[1];
    const k = (y + Math.abs((x % 16) - 8)) % R;
    return k < 2 ? "cotton" : k < R * 0.42 ? d[0] : k < R * 0.55 ? "deep" : k < R * 0.72 ? d[1] : "indigo";
  },
  diamonds: (x, y, C, R, d) => {
    const P = Math.max(18, C / Math.max(1, Math.round(C / R)));
    return diamond(x, y, P, R, d[Math.floor(x / P) % d.length]);
  },
  /** One overstocked bar stands out from the rest. */
  bars: (x, y, C, R) => {
    const w = C / BARS.length;
    const i = Math.min(BARS.length - 1, Math.floor(x / w));
    const h = BARS[i] * (R - 8);
    const up = R - 4 - y;
    if (y >= R - 3) return "turmeric";
    if (x % w <= 1 || x % w >= w - 1 || up > h || up < 0) return "indigo";
    if (h - up < 2) return "cotton";
    return i === 9 ? "madder" : "sky";
  },
  heat: (x, y, C, R) => {
    const w = 6;
    const i = Math.floor(x / w);
    const j = Math.floor(y / w);
    if (x % w < 0.8 || y % w < 0.8) return "deep";
    const q = (i / (C / w)) * 0.55 + (1 - j / (R / w)) * 0.6;
    return q < 0.25 ? "indigo" : q < 0.5 ? "sky" : q < 0.68 ? "cotton" : q < 0.9 ? "turmeric" : "madder";
  },
  pulse: (x, y, _c, R, d) => {
    const lane = R / 5;
    const k = Math.min(4, Math.floor(y / lane));
    const p = (x + k * 7) % 26;
    let v = 0.62;
    if (p > 8 && p <= 11) v = 0.62 - (p - 8) * 0.17;
    else if (p > 11 && p <= 15) v = 0.11 + (p - 11) * 0.19;
    else if (p > 15 && p <= 17) v = 0.87 - (p - 15) * 0.125;
    const off = Math.abs(y - k * lane - v * lane);
    return off < 1.6 ? d[k % d.length] : off < 2.4 || y - k * lane < 1 ? "deep" : "indigo";
  },
} satisfies Record<string, MotifFn>;
export type Motif = keyof typeof MOTIF;

/** Every warp thread carries its own dye offset, which feathers the edges like real ikat. */
export function weave(
  ctx: CanvasRenderingContext2D,
  box: { x: number; y: number; w: number; h: number },
  cell: number,
  motif: MotifFn,
  dyes: Dye[] = FOUR,
  seed = 7,
  feather = 1
) {
  const thread = Math.max(2.2, cell * 0.6);
  const count = Math.ceil(box.w / thread);
  const random = rng(seed);
  let drift = 0;
  ctx.save();
  ctx.beginPath();
  ctx.rect(box.x, box.y, box.w, box.h);
  ctx.clip();
  for (let i = 0; i < count; i++) {
    drift = drift * 0.45 + (random() + random() + random() - 1.5) * cell * 1.9 * feather;
    const col = ((i + 0.5) * thread) / cell;
    const left = box.x + i * thread;
    let start = 0;
    let last: Dye | null = null;
    for (let y = 0; y <= box.h + 1; y++) {
      const dye = y <= box.h ? motif(col, (y + drift) / cell, box.w / cell, box.h / cell, dyes) : null;
      if (dye === last) continue;
      if (last) {
        ctx.fillStyle = DYE[last];
        ctx.fillRect(left, box.y + start, thread + 0.4, y - start + 0.3);
      }
      start = y;
      last = dye;
    }
    ctx.fillStyle = "rgba(6,6,36,.24)";
    ctx.fillRect(left + thread * 0.74, box.y, thread * 0.26, box.h);
    ctx.fillStyle = "rgba(255,255,255,.13)";
    ctx.fillRect(left + thread * 0.12, box.y, thread * 0.26, box.h);
  }
  ctx.fillStyle = "rgba(6,6,36,.13)";
  for (let y = 2; y < box.h; y += 3) ctx.fillRect(box.x, box.y + y, box.w, 1);
  ctx.restore();
}
