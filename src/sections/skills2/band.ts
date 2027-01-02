import { DYE, Dye, weave } from "../../ui/weave";

/*
 * The two pictures the strings are made of: his twisted thread, and the ribbon it weaves itself into.
 * Each is drawn once per size, off screen, and the strings copy slices of it. All sizes here are CSS px.
 */

/** The canvas reaches this far above and below the 16px strip, so a string has room to swing. */
export const OVER = 12;
export const STRIP = 16;
export const TALL = STRIP + 2 * OVER;
export const THREAD = 8;
export const RIBBON = 16;

export interface Span {
  /** From the left edge of the line. */
  x0: number;
  x1: number;
  /** The thread's colour, as the page already shows it. */
  thread: string;
  dye: Dye;
}

function sheet(width: number, height: number, ratio: number) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  return { canvas, ctx: canvas.getContext("2d") };
}

const TWIST = (115 * Math.PI) / 180;

/** The same twist as `.thread` in index.css: a 1.5px dark line every 5px, sampled the way the browser samples it. */
function twist(width: number, height: number, w: number, h: number) {
  const image = new ImageData(w, h);
  const [dx, dy] = [Math.sin(TWIST), -Math.cos(TWIST)];
  const start = -(Math.abs(width * dx) + Math.abs(height * dy)) / 2;
  for (let y = 0, i = 3; y < h; y++)
    for (let x = 0; x < w; x++, i += 4) {
      const along = (((x + 0.5) * width) / w - width / 2) * dx + (((y + 0.5) * height) / h - height / 2) * dy - start;
      if (((along % 5) + 5) % 5 < 1.5) image.data[i] = 51;
    }
  return image;
}

/** The threads, and between each two the stretch they cross when they join, half in one colour and half in the next. */
export function threadPicture(width: number, ratio: number, spans: Span[]) {
  const { canvas, ctx } = sheet(width, THREAD, ratio);
  if (!ctx) return null;
  const h = canvas.height;
  const spin = (left: number, w: number, across: number) => {
    const lines = sheet(w, h, 1);
    lines.ctx?.putImageData(twist(across, THREAD, w, h), 0, 0);
    ctx.globalCompositeOperation = "source-atop";
    ctx.drawImage(lines.canvas, left, 0);
    ctx.globalCompositeOperation = "source-over";
  };
  spans.forEach(({ x0, x1, thread }, i) => {
    const left = Math.round(x0 * ratio);
    const w = Math.round(x1 * ratio) - left;
    if (w < 1) return;
    ctx.fillStyle = thread;
    ctx.beginPath();
    ctx.roundRect(left, 0, w, h, h / 2);
    ctx.fill();
    spin(left, w, x1 - x0);
    const next = spans[i + 1];
    if (!next) return;
    const a = left + w;
    const gap = Math.round(next.x0 * ratio) - a;
    if (gap < 1) return;
    const half = Math.round(gap / 2);
    ctx.fillRect(a, 0, half, h);
    ctx.fillStyle = next.thread;
    ctx.fillRect(a + half, 0, gap - half, h);
    spin(a, gap, next.x0 - x1);
  });
  return canvas;
}

const CELL = 2;
/** The width of one warp thread, as weave() cuts it at this cell size. */
const WARP = 2.2;
/** From the middle of one diamond to the next. */
const REPEAT = 28;
/** The stepped diamond, one entry for each pick out from its middle: how many threads it reaches each way. */
const COTTON = [4, 2, 0];
const TURMERIC = [1, 0, -1];
const ACROSS = 2 * COTTON[0] + 1;
/**
 * Where two dyes meet, these threads, counted out from the middle, take the other side's dye. Every second
 * one, then one in three: the same on both sides and at every join, so it reads as woven and not as chance.
 */
const SWAP = [1, 3, 5, 8];

/**
 * Every warp thread is a whole number of screen pixels wide, so all of them are equally wide and crisp.
 * Each ribbon is laid out from its own middle, and what is left over falls at its two ends.
 */
export function ribbonPicture(width: number, ratio: number, spans: Span[]) {
  const { canvas, ctx } = sheet(width, RIBBON, ratio);
  if (!ctx) return null;
  const warp = Math.max(2, Math.round(WARP * ratio));
  const edges = spans.map(({ x0, x1 }) => [Math.round(x0 * ratio), Math.round(x1 * ratio)]);

  /** Weaves `count` threads from pixel `from`, showing only what lies between `a` and `b`. */
  const cloth = (a: number, b: number, from: number, count: number, dyeAt: (thread: number, pick: number) => Dye) => {
    ctx.save();
    ctx.beginPath();
    ctx.rect(a, 0, b - a, canvas.height);
    ctx.clip();
    ctx.setTransform(warp / WARP, 0, 0, ratio, from, 0);
    weave(
      ctx,
      { x: 0, y: 0, w: count * WARP, h: RIBBON },
      CELL,
      // A little past the edge of the row, so a small drift does not bend the diamond.
      (col, row) => dyeAt(Math.floor((col * CELL) / WARP), Math.floor(Math.abs(row + 0.25 - RIBBON / CELL / 2))),
      [],
      5,
      0.05
    );
    ctx.restore();
  };

  spans.forEach(({ dye }, i) => {
    const [a, b] = edges[i];
    const count = Math.floor((b - a) / warp);
    const repeat = Math.round((REPEAT * ratio) / warp);
    const many = Math.max(1, Math.floor((count - ACROSS - 2) / repeat) + 1);
    const first = Math.floor((count - 1 - (many - 1) * repeat) / 2);
    // One thread more at each end, cut by the edge.
    const from = a + Math.floor((b - a - count * warp) / 2) - warp;
    cloth(a, b, from, count + 2, (thread, pick) => {
      const k = Math.min(many - 1, Math.max(0, Math.round((thread - 1 - first) / repeat)));
      const off = Math.abs(thread - 1 - first - k * repeat);
      if (pick > 2 || off > COTTON[pick]) return dye;
      return off > TURMERIC[pick] ? "cotton" : "turmeric";
    });
  });

  // No diamonds between two ribbons, so the join itself shows.
  spans.slice(1).forEach((next, i) => {
    const [a, b] = [edges[i][1], edges[i + 1][0]];
    const half = Math.floor((b - a) / 2 / warp);
    cloth(a, b, Math.round((a + b) / 2) - (half + 1) * warp, 2 * half + 2, (thread) => {
      const k = thread - half - 1;
      const out = k < 0 ? -k - 1 : k;
      return k >= 0 === (out < half && SWAP.includes(out)) ? spans[i].dye : next.dye;
    });
  });

  // A hard dark edge, top and bottom, holds the four colours together as one cloth.
  const edge = Math.round(CELL * ratio);
  ctx.fillStyle = DYE.deep;
  ctx.fillRect(0, 0, canvas.width, edge);
  ctx.fillRect(0, canvas.height - edge, canvas.width, edge);
  return canvas;
}
