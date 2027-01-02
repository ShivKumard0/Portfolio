/** The medallion behind him, woven whole, and the two half cloths that make it. */
import { useEffect, useRef } from "react";
import { useCanvas } from "../../ui/Cloth";
import { DYE, Dye, fit, rng, weave } from "../../ui/weave";
import { KEEP } from "../../ui/revive";
import type { Box } from "./layout";

const RINGS: [Dye, number][] = [
  ["lac", 0.13], ["cotton", 0.03], ["deep", 0.03],
  ["sky", 0.13], ["cotton", 0.03], ["deep", 0.03],
  ["leaf", 0.13], ["cotton", 0.03], ["deep", 0.03],
  ["madder", 0.13], ["cotton", 0.03], ["deep", 0.06],
];
/** Medallion half width and half height, in units of `a`. */
const REACH = 1.3;
const TALL = 1.16;

/** Centred on his face, and sized by the photo. */
export const medallion = (photo: Box) => ({
  cx: photo.x + photo.w * 0.485,
  cy: photo.y + photo.h * 0.42,
  a: photo.w * 0.47,
});
export function sheetBox(photo: Box): Box {
  const { cx, cy, a } = medallion(photo);
  const w = Math.round(a * REACH * 2);
  const h = Math.round(a * REACH * TALL * 2);
  return { x: Math.round(cx - w / 2), y: Math.round(cy - h / 2), w, h };
}

function ring(dx: number, dy: number, a: number): Dye {
  let s = Math.abs(dx) / a + Math.abs(dy) / (a * TALL) - 0.5;
  if (s < 0) return "indigo";
  for (const [dye, w] of RINGS) {
    if (s < w) return dye;
    s -= w;
  }
  return "indigo";
}

/** The ground alone, thread for thread the same as under the medallion. */
export function paintGround(canvas: HTMLCanvasElement) {
  const { ctx, width, height } = fit(canvas);
  if (ctx) weave(ctx, { x: 0, y: 0, w: width, h: height }, 4, () => "indigo", undefined, 23, 0.7);
}

export function paintWhole(canvas: HTMLCanvasElement, photo: Box) {
  const { ctx, width, height } = fit(canvas);
  if (!ctx) return;
  const { cx, cy, a } = medallion(photo);
  weave(ctx, { x: 0, y: 0, w: width, h: height }, 4, (u, v) => ring(u * 4 - cx, v * 4 - cy, a), undefined, 23, 0.7);
}

/* ── woven before they are needed ──────────────────────────── */

interface Job { done: () => boolean; draw: () => void }
const jobs = new Set<Job>();
let asked = 0;
let hurry = false;

/** As useCanvas, but it can also be woven ahead, and is never woven twice at one size. */
export function useWoven(draw: (canvas: HTMLCanvasElement) => void) {
  const size = useRef("");
  const latest = useRef(draw);
  latest.current = draw;
  const now = (c: HTMLCanvasElement) => `${c.clientWidth}x${c.clientHeight}`;
  const once = (c: HTMLCanvasElement) => {
    if (!c.clientWidth || size.current === now(c)) return;
    size.current = now(c);
    latest.current(c);
  };
  const ref = useCanvas(once);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const job = { done: () => !c.clientWidth || size.current === now(c), draw: () => once(c) };
    jobs.add(job);
    return () => void jobs.delete(job);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return ref;
}

const waiting = () => [...jobs].find((j) => !j.done());
export const allWoven = () => !waiting();

/**
 * Weaves this section while the visitor is still on the landing page, one cloth at a time with a rest between,
 * so a cut to it finds it finished. `soon` is for a hand already on the link: then there are no rests.
 * Nothing is woven while the page scrolls. Returns the way to stop.
 */
export function weaveAhead(soon = false) {
  hurry ||= soon;
  clearTimeout(asked);
  let y = window.scrollY;
  const next = () => {
    const job = waiting();
    if (!job) return;
    if (hurry || y === window.scrollY) job.draw();
    y = window.scrollY;
    asked = window.setTimeout(next, hurry ? 0 : 220);
  };
  asked = window.setTimeout(next, 0);
  return () => {
    hurry = false;
    clearTimeout(asked);
  };
}

const THREAD = 2.4;

/**
 * Half a cloth: every second thread, running one way only, each dyed a little too far along its own
 * length. That is why one alone is blurred, and why the two together are not.
 */
export function paintHalf(canvas: HTMLCanvasElement, upright: boolean, a: number, ragged: number) {
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  const ratio = Math.min(1.5, window.devicePixelRatio || 1);
  canvas.width = Math.round(w * ratio);
  canvas.height = Math.round(h * ratio);
  const ctx = canvas.getContext("2d", KEEP);
  if (!ctx) return;
  // Drawn as if upright; the other cloth is the same drawing with its axes swapped.
  if (upright) ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  else ctx.setTransform(0, ratio, ratio, 0, 0, 0);
  const across = upright ? w : h;
  const along = upright ? h : w;
  const random = rng(upright ? 23 : 57);
  let drift = 0;
  for (let x = upright ? 0 : THREAD; x < across; x += THREAD * 2) {
    drift = drift * 0.45 + (random() + random() + random() - 1.5) * ragged * 0.9;
    const off = x + THREAD / 2 - across / 2;
    let start = 0;
    let last: Dye = "indigo";
    for (let y = 0; y <= along; y++) {
      const t = y - along / 2 + drift;
      const dye = y === along ? "indigo" : upright ? ring(off, t, a) : ring(t, off, a);
      if (dye === last) continue;
      if (last !== "indigo") {
        ctx.fillStyle = DYE[last];
        ctx.fillRect(x, start, THREAD, y - start + 0.3);
        ctx.fillStyle = "rgba(6,6,36,.24)";
        ctx.fillRect(x + THREAD * 0.74, start, THREAD * 0.26, y - start);
      }
      start = y;
      last = dye;
    }
  }
}
