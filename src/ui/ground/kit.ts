import { DYE, Dye } from "../weave";

/** A box inside its section, px. */
export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface Words extends Box {
  /** Words, as against an object such as a photo or a piece that can be played. */
  text: boolean;
  /** The lines of a headline, each as wide as it is. */
  lines?: Box[];
}
export interface Room {
  W: number;
  H: number;
  /** Left and right edge of the column everything stands in. */
  L: number;
  R: number;
  phone: boolean;
  /** Everything that stands in the section. Nothing of ours comes near it. */
  things: Words[];
  /** The first heading, as wide as its words. */
  head?: Box;
  /** The same, but only if it is the heading of the whole section. */
  title?: Box;
}

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const smooth = (t: number) => t * t * (3 - 2 * t);
export const mod = (v: number, n: number) => ((v % n) + n) % n;
/** How far a value goes towards its aim in `dt` seconds. */
export const near = (dt: number, time: number) => 1 - Math.exp(-dt / time);

export const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
export const dye = (d: Dye) => rgb(DYE[d]);
/** One canvas pixel. */
export const ink = ([r, g, b]: number[], alpha: number) => ((Math.round(alpha * 255) << 24) | (b << 16) | (g << 8) | r) >>> 0;

/** Position from the layout, so that text which is on its way in does not count as moved. */
function at(el: HTMLElement, root: HTMLElement | null) {
  let x = 0;
  let y = 0;
  let n: HTMLElement | null = el;
  while (n && n !== root) {
    x += n.offsetLeft;
    y += n.offsetTop;
    n = n.offsetParent as HTMLElement | null;
  }
  return { x, y };
}
export const topOf = (el: HTMLElement) => at(el, null).y;

const TEXT = "h1 > span, h2, h3, h4, p";
const THING =
  "li, dl, summary, .sewn, .link, article header, .faq-list, .faq-sheet, .hero-stage, .photo, [data-case-stage], .drawn, [data-fit] > :last-child, [data-body-sheet]";

export function look(sec: HTMLElement): Room {
  const W = sec.clientWidth;
  const base = sec.getBoundingClientRect().left;
  const range = document.createRange();
  const things: Words[] = [];
  let head: Box | undefined;
  let title: Box | undefined;
  for (const el of sec.querySelectorAll<HTMLElement>(`${TEXT}, ${THING}`)) {
    if (!el.offsetWidth || !el.offsetHeight || el.closest("[aria-hidden=true], .skills-list, .journey-list")) continue;
    const text = el.matches(TEXT);
    const { x, y } = at(el, sec);
    const box: Words = { x, y, w: el.offsetWidth, h: el.offsetHeight, text };
    if (text) {
      // As wide as the words are, not as the box they sit in, nor as a drawing laid over them.
      let left = Infinity;
      let right = -Infinity;
      for (const node of el.childNodes) {
        if (node instanceof Element && node.getAttribute("aria-hidden") === "true") continue;
        range.selectNode(node);
        const r = range.getBoundingClientRect();
        if (!r.width) continue;
        left = Math.min(left, r.left);
        right = Math.max(right, r.right);
      }
      if (right > left) {
        box.x = left - base;
        box.w = right - left;
      }
      if (/H[1-3]|SPAN/.test(el.tagName)) head ??= box;
      if (el.tagName === "H2") title ??= box;
      if (el.tagName === "SPAN") {
        range.selectNodeContents(el);
        const all = [...range.getClientRects()];
        box.lines = all.map((r) => ({ x: r.left - base, y: y + r.top - all[0].top, w: r.width, h: r.height }));
      }
    }
    things.push(box);
  }
  const column = sec.querySelector<HTMLElement>(".wrap") ?? (sec.firstElementChild as HTMLElement);
  const L = column === sec ? 0 : at(column, sec).x;
  return { W, H: sec.offsetHeight, L, R: L + column.offsetWidth, phone: W < 768, things, head, title };
}

export function sheet(host: HTMLElement, css: string) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 0;
  // A layer of its own, so that drawing on it or moving it along never makes the browser paint the words again.
  canvas.style.cssText = `position:absolute;left:0;top:0;will-change:transform;${css}`;
  host.append(canvas);
  return canvas;
}

/** The part of a section that is in the window or about to be, px from its top. In steps, so that it seldom changes. */
export const inView = (top: number, { y, vh, lead }: Air) => [
  Math.floor((y + Math.min(0, lead) - top - 40) / 64) * 64,
  Math.ceil((y + vh + Math.max(0, lead) - top + 40) / 64) * 64,
];

/** Whether all that is in the window now lies within a part that has been drawn. */
export const covers = ([from, to]: number[], top: number, { y, vh }: Air) => from <= y - top && to >= y + vh - top;

/** What the scroll has stirred up. The same for every section. */
export interface Air {
  /** False when the reader has asked for less motion. */
  alive: boolean;
  y: number;
  vh: number;
  /** How far ahead of the scroll the canvases run, px, so a slow frame never shows their end. */
  lead: number;
  /** How far ikat threads are pulled out of line, px. */
  slip: number;
  /** -1 to 1: how hard the folds are blown, and which way. */
  blow: number;
  /** Runs on while they are, so the billow travels down the cloth. */
  wave: number;
  /** 0 to 1: how far up the lint is. */
  lift: number;
  /** px/s */
  wind: number;
  /** 0 to 1: how far the lint that only shows in a wind has come out. */
  out: number;
  /** 0 to 1, over 2,200 px/s the dye pales. */
  rush: number;
}
