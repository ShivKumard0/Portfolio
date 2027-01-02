import { rng } from "../weave";

/*
 * One picture turning into another the way ikat lines up: cut into upright threads, each slipping out
 * of line with the old picture on it and coming back into line with the new one.
 */

export type Picture = HTMLCanvasElement | HTMLImageElement | ImageBitmap;

export interface PullOptions {
  /** Width of one thread. */
  strip: number;
  /** The furthest a thread slips up or down. */
  amp: number;
  /** Where the change starts, from the left edge. Threads further away start later. */
  origin: number;
  seed?: number;
  /** Fills the gap a slipped thread leaves with its own end. Off for cut-outs, whose gaps stay clear. */
  fill?: boolean;
}

/** How late the furthest thread starts, as a part of the whole. */
const LAG = 0.35;
/** The part of a thread's own time it still carries the old picture. */
const OUT = 1 / 3;

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));

const sizeOf = (p: Picture) =>
  p instanceof HTMLImageElement ? [p.naturalWidth, p.naturalHeight] : [p.width, p.height];

/**
 * Draws moment `t` (0 to 1) of the change into a box of `w` by `h`. Work in whole canvas pixels, with no
 * scale set, or hairlines show between the threads. With no `from`, the new picture starts loose and
 * pulls straight.
 */
export function drawPull(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  from: Picture | null,
  to: Picture,
  t: number,
  { strip, amp, origin, seed = 5, fill = false }: PullOptions
) {
  ctx.clearRect(0, 0, w, h);
  const random = rng(seed);
  const reach = Math.max(origin, w - origin, 1);
  const step = Math.max(1, Math.round(strip));
  for (let x = 0; x < w; x += step) {
    const wide = Math.min(step, w - x);
    const slip = (random() < 0.5 ? -1 : 1) * amp * (0.3 + 0.7 * random());
    const wait = LAG * clamp(Math.abs(x + wide / 2 - origin) / reach);
    const k = clamp((t - wait) / (1 - LAG));
    const old = from && k < OUT;
    const pic = old ? from : to;
    const off = old ? slip * (k / OUT) ** 2 : -slip * (1 - (from ? (k - OUT) / (1 - OUT) : k)) ** 3;
    const [pw, ph] = sizeOf(pic);
    const sx = (x / w) * pw;
    const sw = (wide / w) * pw;
    ctx.drawImage(pic, sx, 0, sw, ph, x, off, wide, h);
    if (!fill || Math.abs(off) < 0.5) continue;
    if (off > 0) ctx.drawImage(pic, sx, 0, sw, 1, x, 0, wide, off + 0.5);
    else ctx.drawImage(pic, sx, ph - 1, sw, 1, x, h + off - 0.5, wide, 0.5 - off);
  }
}

/** Runs `frame` from `a` to `b` over `ms`, then `done`. Returns the way to stop it early. */
export function tween(ms: number, a: number, b: number, frame: (v: number) => void, done: () => void) {
  let id = 0;
  let begun = 0;
  const tick = (now: number) => {
    begun ||= now;
    const p = clamp((now - begun) / ms);
    frame(a + (b - a) * p);
    if (p < 1) id = requestAnimationFrame(tick);
    else done();
  };
  id = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(id);
}
