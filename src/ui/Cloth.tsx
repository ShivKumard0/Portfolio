import { useEffect, useRef } from "react";
import { DYE, Dye, FOUR, MOTIF, Motif, fit, weave } from "./weave";

// Weaving is slow, so waiting canvases take turns: one per idle slice, nearest to the viewport first.
const queue = new Map<HTMLCanvasElement, () => void>();
let waiting = false;

const distance = (canvas: HTMLCanvasElement) => {
  const { top, bottom } = canvas.getBoundingClientRect();
  return Math.max(0, top - window.innerHeight, -bottom);
};

function next() {
  waiting = false;
  const [canvas] = [...queue.keys()].sort((a, b) => distance(a) - distance(b));
  const paint = queue.get(canvas);
  queue.delete(canvas);
  schedule();
  paint?.();
}

function schedule() {
  if (waiting || !queue.size) return;
  waiting = true;
  if ("requestIdleCallback" in window) requestIdleCallback(next, { timeout: 100 });
  else setTimeout(next, 16);
}

/** Draws when the canvas comes near the viewport, and again only if its size changes. */
export function useCanvas(draw: (canvas: HTMLCanvasElement) => void) {
  const ref = useRef<HTMLCanvasElement>(null);
  const latest = useRef(draw);
  latest.current = draw;
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    let near = false;
    let drawn = "";
    const size = () => `${canvas.clientWidth}x${canvas.clientHeight}`;
    const stale = () => near && canvas.clientWidth > 0 && size() !== drawn;
    const paint = () => {
      if (!stale()) return;
      drawn = size();
      latest.current(canvas);
    };
    const request = () => {
      if (!stale()) return;
      queue.set(canvas, paint);
      schedule();
    };
    const phone = window.matchMedia("(max-width: 767px)");
    let io: IntersectionObserver | undefined;
    const watch = () => {
      io?.disconnect();
      io = new IntersectionObserver(
        (entries) => {
          near = entries[entries.length - 1].isIntersecting;
          request();
        },
        { rootMargin: phone.matches ? "400px" : "800px" }
      );
      io.observe(canvas);
    };
    // A fast scroll or a jump can beat the queue. Weave at once rather than show a blank canvas.
    const urgent = new IntersectionObserver(
      (entries) => {
        if (!entries[entries.length - 1].isIntersecting) return;
        near = true;
        paint();
      },
      { rootMargin: "160px" }
    );
    const ro = new ResizeObserver(request);
    watch();
    urgent.observe(canvas);
    phone.addEventListener("change", watch);
    ro.observe(canvas);
    return () => {
      io?.disconnect();
      urgent.disconnect();
      phone.removeEventListener("change", watch);
      ro.disconnect();
      queue.delete(canvas);
    };
  }, []);
  return ref;
}

export function Cloth({
  motif,
  dyes = FOUR,
  cell = 4,
  feather = 0.42,
  seed = 11,
  className = "",
}: {
  motif: Motif;
  dyes?: Dye[];
  cell?: number;
  feather?: number;
  seed?: number;
  className?: string;
}) {
  const ref = useCanvas((canvas) => {
    const { ctx, width, height } = fit(canvas);
    if (ctx) weave(ctx, { x: 0, y: 0, w: width, h: height }, cell, MOTIF[motif], dyes, seed, feather);
  });
  return <canvas ref={ref} aria-hidden className={`block w-full ${className}`} />;
}

/** The woven border used where the page changes ground. */
export function Border({ dyes = ["leaf", "turmeric"] as Dye[] }: { dyes?: Dye[] }) {
  return <Cloth motif="chevron" dyes={dyes} cell={2.6} feather={0.16} className="h-8 md:h-11" />;
}

/** `dyed` coloured threads out of `total`. */
export function ThreadCount({ dyed, total, dye }: { dyed: number; total: number; dye: Dye }) {
  const ref = useCanvas((canvas) => {
    const { ctx, width, height } = fit(canvas);
    if (!ctx) return;
    const pitch = width / total;
    for (let i = 0; i < total; i++) {
      const on = i < dyed;
      ctx.fillStyle = on ? DYE[dye] : "#cdd2ea";
      ctx.fillRect(i * pitch, 0, Math.max(pitch * 0.74, 1.1), height - (on ? 0 : 20 - ((i * 37) % 7)));
    }
    ctx.fillStyle = "rgba(241,243,250,.55)";
    for (let y = 5; y < height - 20; y += 6) ctx.fillRect(0, y, width, 1.1);
  });
  return <canvas ref={ref} aria-hidden className="block h-24 w-full md:h-36" />;
}
