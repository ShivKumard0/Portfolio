/** Sizes and easings for the CITTAA comparison board. All px, from the top left of the piece. */

export const NAMES = ["Amaha", "YourDOST", "Lissun", "Wysa", "Lyra Health"];
export const HEADS = ["Offers mental-health support", "Sells to businesses"];
/** The dark rim of the hole. The banner fits inside it. */
export const WALL = 2;

export interface Sizes {
  name: number;
  head: number;
  early: number;
  ask: number;
  big: number;
  small: number;
  line: number;
  block: number;
}

export interface Layout {
  /** Line above, button under the board, narrow type. */
  phone: boolean;
  /** Narrow cut of the headline font. */
  drawn: boolean;
  W: number;
  /** Height of the whole piece, button included. The same in every state. */
  H: number;
  lineH: number;
  blockY: number;
  blockH: number;
  blockW: number;
  boardY: number;
  frame: number;
  lip: number;
  headH: number;
  row: number;
  /** Left edges: names, column 1, column 2, slot, lip. */
  x: number[];
  headY: number;
  rowsY: number;
  /** The slot under the names: its top and height. */
  runY: number;
  runH: number;
  boardH: number;
  inset: number;
  runInset: number;
  tick: number;
  /** Size of the back wall of the hole against its front edge: the further back, the smaller. */
  far: number;
  size: Sizes;
}

/** Name, column 1, column 2, slot. They share the width in these proportions. */
type Kind = Pick<Layout, "lineH" | "blockY" | "blockH" | "boardY" | "frame" | "lip" | "headH" | "row" | "runH" | "inset" | "runInset" | "tick" | "far" | "size"> & {
  cols: number[];
  minRow: number;
};

const DESK = { lineH: 54, blockY: 62, blockH: 44, boardY: 110, frame: 6, headH: 54, row: 50, minRow: 40, runH: 80, runInset: 18, far: 0.905 };
const HAND = { lineH: 52, blockY: 58, blockH: 40, boardY: 102, runInset: 10, runH: 74, minRow: 38, far: 0.91 };

const WIDE: Kind = {
  ...DESK, lip: 14, cols: [226, 180, 166, 194], inset: 18, tick: 34,
  size: { name: 26, head: 17, early: 34, ask: 24, big: 28, small: 17, line: 20, block: 24 },
};
const NARROW: Kind = {
  ...DESK, lip: 10, cols: [128, 112, 92, 122], inset: 10, tick: 28,
  size: { name: 18, head: 15, early: 26, ask: 20, big: 20, small: 15, line: 18, block: 20 },
};
const PHONE: Kind = {
  ...HAND, frame: 4, lip: 6, headH: 64, row: 42, cols: [80, 95, 73, 88], inset: 5, tick: 26,
  size: { name: 16, head: 14, early: 20, ask: 17, big: 17, small: 14, line: 19, block: 18 },
};
const SMALL: Kind = {
  ...HAND, far: 0.945, frame: 3, lip: 4, headH: 82, row: 42, cols: [77, 79, 74, 80], inset: 5, tick: 24,
  size: { name: 15, head: 14, early: 18, ask: 16, big: 17, small: 14, line: 18, block: 17 },
};
const TINY: Kind = {
  ...SMALL, cols: [71, 58, 71, 70], inset: 3, tick: 22,
  size: { name: 14, head: 14, early: 16, ask: 15, big: 16, small: 14, line: 17, block: 15 },
};

export function layout(host: number, room: number): Layout {
  const W = Math.min(host, 820);
  const phone = W < 440;
  const k = W < 312 ? TINY : W < 346 ? SMALL : phone ? PHONE : W < 660 ? NARROW : WIDE;
  const under = phone ? 66 : 0;
  const high = (row: number) => k.boardY + k.frame + k.headH + 2 + 5 * row + k.runH + k.frame + under;
  const row = Math.max(k.minRow, Math.min(k.row, k.row - Math.ceil((high(k.row) - room) / 5)));

  const free = W - 2 * k.frame - k.lip;
  const share = free / k.cols.reduce((a, b) => a + b);
  const x = [k.frame];
  k.cols.forEach((c, i) => x.push(i === 3 ? W - k.frame - k.lip : Math.round(x[i] + c * share)));

  const headY = k.boardY + k.frame;
  const rowsY = headY + k.headH + 2;
  const runY = rowsY + 5 * row;
  return {
    ...k, phone, drawn: W < 660, W, H: high(row), row, x, headY, rowsY, runY,
    boardH: runY + k.runH + k.frame - k.boardY,
    blockW: x[4] - x[3] - WALL,
  };
}

/** The red banner, filling the hole: down from the top of the board, then left under the names. */
export interface Strip {
  /** The upright part, corner included. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** The part under the names: its left end, its top, its height, and its length up to the corner. */
  runX: number;
  runY: number;
  runH: number;
  runW: number;
}
export function strip({ x, boardY, boardH, frame, runY }: Layout): Strip {
  const floor = boardY + boardH - frame;
  const top = runY + WALL - 2;
  return { x: x[3] + WALL, y: boardY, w: x[4] - x[3] - WALL, h: floor - boardY, runX: x[0] + WALL, runY: top, runH: floor - top, runW: x[3] - x[0] };
}

/**
 * The hole, seen in depth. Every side is worked out from where the eye is, so it is exact in any browser:
 * a point on the back wall moves towards the eye by the same share as the wall is smaller.
 * A side that faces away from the eye comes back empty.
 */
export interface Hole {
  slotLeft: string;
  right: string;
  runLeft: string;
  roof: string;
  floor: string;
  /** The stretch of floor the banner's shadow lies on: under the slot first, then on to the left. */
  under: string;
}
/** The front outline: open at the top, where the banner comes in. */
export const outline = ({ x, boardY, runY, boardH, frame }: Layout) => {
  const [top, floor] = [runY - 2, boardY + boardH - frame];
  return [[x[3], boardY], [x[3], top], [x[0], top], [x[0], floor], [x[4], floor], [x[4], boardY]];
};
/** The shadow's soft end, px. */
const SOFT = 16;
export function hole(g: Layout, eyeX: number, eyeY: number, far: number, along: number): Hole {
  const [a, b, c, d, e, f] = outline(g);
  const back = ([x, y]: number[]) => [eyeX + (x - eyeX) * far, eyeY + (y - eyeY) * far];
  const side = (p: number[], q: number[], seen: boolean) =>
    seen && far < 1 ? [p, q, back(q), back(p)].map((v) => v.map((n) => n.toFixed(2)).join()).join(" ") : "";
  const dark = a[0] - SOFT;
  return {
    slotLeft: side(a, b, eyeX > a[0]),
    right: side(f, e, true),
    runLeft: side(c, d, true),
    roof: side(c, b, eyeY > b[1]),
    floor: side(d, e, eyeY < d[1]),
    under: side([dark + (d[0] - dark) * along, d[1]], e, eyeY < d[1]),
  };
}

/** The block's place runs 0, 1, 2: column 1, column 2, the slot. So it survives a change of size. */
function centre(g: Layout, i: number) {
  const left = i === 2 ? g.x[3] + WALL : Math.round((g.x[i + 1] + g.x[i + 2] - g.blockW) / 2);
  return left + g.blockW / 2;
}
export function toPx(g: Layout, at: number) {
  const i = at < 1 ? 0 : 1;
  return centre(g, i) + (centre(g, i + 1) - centre(g, i)) * (at - i);
}
export function toAt(g: Layout, px: number) {
  const i = px < centre(g, 1) ? 0 : 1;
  return clamp(i + (px - centre(g, i)) / (centre(g, i + 1) - centre(g, i)), 0, 2);
}

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
/** How far `t` is between `a` and `b`, 0 to 1. */
export const span = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
export const easeOut = (p: number) => 1 - (1 - p) ** 3;
export const easeInOut = (p: number) => (p < 0.5 ? 4 * p ** 3 : 1 - (2 - 2 * p) ** 3 / 2);
/** Up and back, once. */
export const bump = (p: number) => Math.sin(Math.PI * p);
