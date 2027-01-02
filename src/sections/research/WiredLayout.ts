/*
 * Where everything stands in the research piece. One drawing in units, scaled as a whole: one unit is `s` px. What a wider
 * piece has beyond the drawing goes to the waves. Canvases, words, buttons and targets all read their places from here.
 */

type Box = [x: number, y: number, w: number, h: number];

/** The figure's own pixels, in which everything it wears is measured (WiredWear.ts). */
export const FIGURE = { w: 909, h: 1093 };
/** The heart in them. The red of the interview starts here. */
export const HEART: [number, number] = [455, 470];

/** From here on the machines stand beside the body, px. Narrower, they stand under the waves. */
const SIDE_BY_SIDE = 690;
const DESK = { w: 812, h: 531, foot: 72 };
const PHONE = { w: 358, h: 450, foot: 126 };

/** Inside the monitor: its glass, and what stands on it. */
export interface Screen {
  glass: Box;
  /** The line between the score and the five readings, across on a desktop, down on a phone. */
  split: number;
  meter: Box;
  /** Middle of each of the five lines. */
  lines: number[];
  tag: number;
  /** The small waves: from, to, half height. Null where the words need the room. */
  mini: [x0: number, x1: number, amp: number] | null;
  /** Where each signal stands against its usual level. Desktop only. */
  gauge: { x0: number; x1: number; mid: number } | null;
}

export interface Layout {
  phone: boolean;
  W: number;
  /** Height of everything, and of the picture without the sentence and the button, px. */
  box: number;
  H: number;
  s: number;
  w: number;
  h: number;
  /** The figure: scale, and where its own 0,0 lies. */
  k: number;
  ox: number;
  oy: number;
  /** The wave windows: middles, left and right ends, half height. */
  row: number[];
  lx: number[];
  lr: number[];
  wh: number;
  /** How far a name stands above the middle of its window. Oxygen's stands below on a desktop, clear of the cables. */
  up: number;
  below: number;
  /** Where each cable turns down to the board. */
  gut: number[];
  /** Height of each brass socket. On a phone the cables go in at the top of the board. */
  jack: number[] | null;
  board: Box;
  /** The CPU: a square. */
  chip: [x: number, y: number, a: number];
  mon: Box;
  screen: Screen;
  small: number;
  name: number;
  /** The smallest phones, where the words are large for the picture. */
  tight: boolean;
}

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

const deskScale = (W: number, room: number, natural: boolean) =>
  natural ? Math.min(0.849, W / DESK.w) : clamp(Math.min((room - DESK.foot) / DESK.h, W / DESK.w), 0.73, 1.1);
const phoneScale = (W: number, room: number, natural: boolean) =>
  Math.min(W / PHONE.w, natural ? 1.5 : clamp((room - PHONE.foot) / PHONE.h, 0.8, 1.5));

/** The height the piece takes, given its width and the room in the window. */
export const sheetHeight = (W: number, room: number, natural: boolean) =>
  W >= SIDE_BY_SIDE
    ? Math.round(DESK.h * deskScale(W, room, natural)) + DESK.foot
    : Math.round(PHONE.h * phoneScale(W, room, natural)) + PHONE.foot;

export const layout = (W: number, box: number) => (W >= SIDE_BY_SIDE ? desktop(W, box) : stacked(W, box));

function desktop(W: number, box: number): Layout {
  const H = box - DESK.foot;
  const s = H / DESK.h;
  const more = W / s - DESK.w;
  const along = (list: number[]) => list.map((v) => v + more);
  const small = Math.max(14, 14 / s);
  const mon: Box = [544 + more, 2, 268, 304];
  const glass: Box = [mon[0] + 12, 14, 244, 262];
  const [x, y, w, h] = glass;
  const split = y + 112;
  const g0 = x + w - 78, g1 = x + w - 12;
  return {
    phone: false, W, box, H, s, w: W / s, h: DESK.h, k: 0.491, ox: -36, oy: 0,
    row: [56, 138, 220, 318, 478],
    lx: [276, 292, 328, 366, 424],
    lr: along([500, 500, 500, 500, 526]),
    wh: 15, up: 25, below: 4,
    gut: along([532, 524, 516, 508, 0]),
    jack: [354, 384, 414, 446, 478],
    board: [544 + more, 330, 268, 201],
    chip: [632 + more, 360, 142],
    mon,
    screen: {
      glass, split,
      meter: [x + 128, y + 62, w - 142, 15],
      lines: [0, 1, 2, 3, 4].map((i) => split + 40 + (i * (h - 160)) / 4.4),
      tag: x + 12,
      mini: [x + 56, g0 - 12, 9.3],
      gauge: { x0: g0, x1: g1, mid: (g0 + g1) / 2 },
    },
    small,
    name: Math.max(15.5, 14.6 / s),
    tight: false,
  };
}

function stacked(W: number, box: number): Layout {
  const H = box - PHONE.foot;
  const s = H / PHONE.h;
  const more = Math.max(0, W / s - PHONE.w);
  const along = (list: number[]) => list.map((v) => v + more);
  /** In a wide one the body stands a little further in. */
  const lean = more * 0.3;
  const small = Math.max(14.4, 14 / s);
  /** The small waves make way for the words. */
  const tight = small > 15.6;
  const mon: Box = [0, 310, 222 + more, 140];
  const glass: Box = [7, 317, mon[2] - 14, 112];
  const [x, y, w, h] = glass;
  const split = x + (tight ? 56 : 104 + more * 0.5);
  const x0 = split + 8, x1 = x + w - 8;
  return {
    phone: true, W, box, H, s, w: W / s, h: PHONE.h, k: 0.276, ox: lean - 7, oy: 0,
    row: [30, 88, 146, 204, 262],
    lx: [216, 216, 216, 222, 250].map((v) => v + lean),
    lr: along([340, 340, 340, 340, 340]),
    wh: 11, up: 18, below: -1,
    gut: along([355, 352, 349, 346, 343]),
    jack: null,
    board: [232 + more, 318, 126, 132],
    chip: [247 + more, 336, 96],
    mon,
    screen: {
      glass, split,
      meter: [x0, y + 71, x1 - x0, 8],
      lines: [0, 1, 2, 3, 4].map((i) => y + 1 + ((h - 2) / 5) * (i + 0.5)),
      tag: x + 6,
      mini: tight ? null : [x + 46, split - 7, 7.9],
      gauge: null,
    },
    small,
    name: Math.max(14.8, 14.2 / s),
    tight,
  };
}
