import { useEffect, useRef } from "react";
import { KEEP, onRevive } from "../revive";
import { DYE, rng } from "../weave";
import { Page, STOPS, blockOf, onPageMeasure, onPageScroll } from "./page";

const THREAD = 2;

/** Width of the turmeric line, px. While Jump to is open it is thicker, with an ink edge on both sides. */
const LINE = 3;
const LINE_LIT = 9;

let pointed: number | null = null;
let lit = false;
let place = (_glide: boolean) => {};

/** Slides the turmeric line to the middle of a stop's block, or back to the reader with null. */
export function point(index: number | null) {
  if (index === pointed) return;
  pointed = index;
  // A frame late: going from one row to the next lets go of the first, and a press on a row moves the page.
  requestAnimationFrame(() => pointed === index && place(true));
}

/** While Jump to is open the whole strip shows its colours, read or not, because it is that list in small. */
export function show(open: boolean) {
  lit = open;
  if (!open) pointed = null;
  place(!open);
}

/** One woven block per stop, as wide as its share of the page. */
function draw(canvas: HTMLCanvasElement) {
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  const ratio = Math.min(1.5, window.devicePixelRatio || 1);
  canvas.width = Math.round(w * ratio);
  canvas.height = Math.round(h * ratio);
  const ctx = canvas.getContext("2d", KEEP);
  if (!ctx) return;
  ctx.scale(ratio, ratio);
  const random = rng(5);
  STOPS.forEach((stop, i) => {
    const [left, right] = blockOf(i).map((part) => part * w);
    ctx.fillStyle = stop.ground;
    ctx.fillRect(left, 0, right - left, h);
    // Whole diamonds only, so every block ends where a figure ends.
    const figures = Math.max(1, Math.round((right - left) / 14));
    const P = (right - left) / figures;
    for (let x = left; x < right; x += THREAD) {
      const k = (x - left + THREAD / 2) / P;
      const tall = (1 - Math.abs((k % 1) - 0.5) * 2) * h * 0.95 + (random() - 0.5) * 1.6;
      if (tall > 0.8) {
        ctx.fillStyle = DYE[stop.dyes[Math.floor(k) % stop.dyes.length]];
        ctx.fillRect(x, (h - tall) / 2, Math.min(THREAD, right - x), tall);
      }
      ctx.fillStyle = "rgba(6,6,36,.16)";
      ctx.fillRect(x + THREAD * 0.7, 0, THREAD * 0.3, h);
    }
  });
}

/**
 * The two parts that move have layers of their own. Without them the browser sorts every layer of the page anew
 * in each frame of a scroll.
 *
 * The header's bottom edge is the whole page in small. What you have read is woven,
 * the rest is still bare thread, and the turmeric line is you.
 */
export function Hem() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const cover = useRef<HTMLDivElement>(null);
  const line = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let last = -1;
    let drawn = "";
    let timer = 0;
    let width = 0;
    let page: Page;
    place = (glide) => {
      const parts = [cover.current, line.current];
      if (!parts[0] || !parts[1]) return;
      clearTimeout(timer);
      const pace = (transition: string) => parts.forEach((el) => el!.style.transition !== transition && (el!.style.transition = transition));
      pace(glide ? "transform 240ms cubic-bezier(.2,.8,.2,1)" : "");
      if (glide) timer = window.setTimeout(() => pace(""), 260);

      const wide = lit ? LINE_LIT : LINE;
      // The line stays in sight at both ends.
      let x = page.at * (width - wide);
      if (pointed !== null) {
        const [left, right] = blockOf(pointed);
        x = Math.min(width - wide, Math.max(0, ((left + right) / 2) * width - wide / 2));
      }
      parts[0].style.transform = `translateX(${(lit ? width : page.at * (width - LINE)).toFixed(2)}px)`;
      parts[1].style.transform = `translateX(${x.toFixed(2)}px)`;
      if (parts[1].hasAttribute("data-lit") !== lit) parts[1].toggleAttribute("data-lit", lit);
    };
    const offs = [
      onPageMeasure((p) => {
        const c = canvas.current;
        if (!c) return;
        const key = [c.clientWidth, c.clientHeight, ...p.tops.map((t) => Math.round((t / p.height) * c.clientWidth))].join();
        if (key !== drawn && c.clientWidth) draw(c);
        drawn = key;
        width = c.clientWidth;
      }),
      onPageScroll((p) => {
        page = p;
        const far = last >= 0 && Math.abs(p.at - last) * p.height > p.vh;
        last = p.at;
        place(far);
      }),
    ];
    const revived = onRevive(() => void (canvas.current?.clientWidth && draw(canvas.current)));
    return () => {
      revived();
      clearTimeout(timer);
      place = () => {};
      offs.forEach((off) => off());
    };
  }, []);

  return (
    <div
      data-hem
      aria-hidden
      className="pointer-events-none absolute inset-x-0 top-full h-1.5 overflow-hidden bg-white shadow-[0_1px_0_rgb(27_33_96/0.55)] md:h-2"
    >
      <canvas ref={canvas} className="block h-full w-full" />
      <div
        ref={cover}
        className="absolute inset-y-0 left-[3px] w-full bg-white will-change-transform bg-[repeating-linear-gradient(90deg,rgb(27_33_96/0.3)_0_1px,transparent_1px_4px)]"
      />
      <div
        ref={line}
        data-hem-line
        className="absolute inset-y-0 left-0 w-[3px] will-change-transform border-ink bg-[#ffc63d] data-[lit]:w-[9px] data-[lit]:border-x-2"
      />
    </div>
  );
}
