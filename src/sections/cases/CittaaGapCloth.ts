/**
 * The folds in the red banner, painted as light and dark over a flat red.
 *
 * The banner is one strip that comes down and turns left. Every point has a lane (`a`, 0 at the inner edge
 * of the turn, 1 at the outer) and a distance along that lane (`s`), so a fold runs round the corner unbroken.
 *
 * Only soft light and dark is painted here. The crease itself is a clip edge, so it stays sharp at any size.
 */
import { KEEP } from "../../ui/revive";
import { Strip } from "./CittaaGapGeometry";

export interface Ripple {
  /** Where on the strip it started, px along it. */
  from: number;
  /** ms since it started, and how long it lives. */
  t: number;
  ms: number;
  size: number;
}

export interface Folds {
  /** 0.1 when still, up to 0.22 while moving. */
  depth: number;
  /** Slides the folds sideways while the cloth moves. 0 when still. */
  drift: number;
  /** How far the corner has been folded, 0 to 1. */
  fold: number;
  /** How far the part under the names still has to slide, px. Under 0 when it runs a little over. */
  short: number;
  ripples: Ripple[];
}

const DETAIL = 0.5;
/** The part under the names is this much longer than what shows, so it can run over without a gap. */
export const TUCK = 8;
const SPEED = 0.95;
const TAU = Math.PI * 2;

/** Distance along the strip at a point left of the corner. */
export const alongRun = (k: Strip, left: number) => k.h - k.runH + (k.runH + k.w) / 2 + left;

function light(a: number, s: number, f: Folds) {
  const folds = 0.62 * Math.sin(TAU * (1.35 * a + s / 1500 + f.drift)) + 0.38 * Math.sin(TAU * (2.9 * a - s / 980 + 1.6 * f.drift) + 1.1);
  let v = folds * f.depth;
  // The inner edge falls away into the board.
  if (a < 0.16) v -= 0.2 * (1 - a / 0.16) ** 2;
  for (const r of f.ripples) {
    const p = r.t / r.ms;
    const reach = r.t * SPEED;
    const near = (Math.abs(s + a * 26 - r.from) - reach) / 22;
    if (near < -2.6 || near > 2.6) continue;
    const crest = Math.exp(-near * near) * (1 - p) ** 0.9;
    // The wave pulls the long folds flat as it passes, so it reads as one ridge.
    v = v * (1 - 0.6 * crest) - near * crest * 2.3 * r.size;
  }
  return v;
}

function put(d: Uint8ClampedArray, i: number, v: number) {
  const up = v > 0;
  d[i] = up ? 255 : 58;
  d[i + 1] = up ? 214 : 2;
  d[i + 2] = up ? 232 : 30;
  d[i + 3] = Math.min(0.42, Math.abs(v)) * 255;
}

function sheet(c: HTMLCanvasElement, w: number, h: number) {
  const [cw, ch] = [Math.ceil(w * DETAIL), Math.ceil(h * DETAIL)];
  if (c.width !== cw || c.height !== ch) {
    c.width = cw;
    c.height = ch;
  }
  const ctx = c.getContext("2d", KEEP)!;
  return { ctx, img: ctx.createImageData(cw, ch), cw, ch };
}

export function paintUpright(c: HTMLCanvasElement, k: Strip, f: Folds) {
  const { ctx, img, cw, ch } = sheet(c, k.w, k.h);
  for (let y = 0, i = 0; y < ch; y++) {
    const py = ((y + 0.5) / ch) * k.h;
    // Until the corner is folded the loose end curls under.
    const curl = (1 - f.fold) * 0.34 * Math.exp((py - k.h) / 9);
    for (let x = 0; x < cw; x++, i += 4) put(img.data, i, light((x + 0.5) / cw, py, f) - curl);
  }
  ctx.putImageData(img, 0, 0);
}

/** The length under the names, and on under the fold as far as the outer side of the corner. */
export function paintRun(c: HTMLCanvasElement, k: Strip, f: Folds) {
  const long = k.runW + k.w + TUCK;
  const { ctx, img, cw, ch } = sheet(c, long, k.runH);
  for (let y = 0, i = 0; y < ch; y++) {
    const v = (y + 0.5) / ch;
    const start = k.h - k.runH + v * (k.runH + k.w);
    for (let x = 0; x < cw; x++, i += 4) {
      const px = ((x + 0.5) / cw) * long;
      put(img.data, i, light(v, start + k.runW - px - f.short, f) - 0.24 * Math.exp(-px / 7));
    }
  }
  ctx.putImageData(img, 0, 0);
}