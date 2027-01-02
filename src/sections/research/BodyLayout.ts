/*
 * Where everything sits in the publication piece, for any width and height. Measured in units: one unit is one px on a
 * desktop, and `s` px when the piece has to be drawn larger or smaller. The body (SVG), the processors (canvas), the words
 * and the buttons all read their places from here.
 */

type Point = [x: number, y: number];
type Box = [x: number, y: number, w: number, h: number];

/** The box of the earlier drawing, BodyFigure.tsx, which is no longer used. */
export const FIGURE = { w: 312, h: 531 };

/** From 720px wide the large processor stands beside the waves. Below that it lies under them. */
const SIDE_BY_SIDE = 720;
/** The width the desktop picture is drawn for. Narrower, it is scaled; wider, the waves get the rest. */
const DESK = 792;
const FOOT = { side: 72, phone: 126 };
/** Lowest and tallest picture, in units. */
const LOW = 451, TALL = 588;
const PHONE_LOW = 450, PHONE_TALL = 534;

/** The silicon of the large processor. u runs from Features to Fusion, v across the five lanes. */
export interface Die {
  U: number;
  V: number;
  /** Where each of the four zones starts. */
  z: number[];
  lane: number[];
  /** Turned a quarter, so the lanes run downward. */
  turned: boolean;
  /** Half the height of a feature window. */
  half: number;
  /** Distance between threads once they have turned, and before. */
  tight: number;
  apart: number;
  /** Length of one step on the baseline scale. Negative: to the left. */
  step: number;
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
  /** The body: scale, and where its own 0,0 lies. */
  k: number;
  ox: number;
  oy: number;
  row: number[];
  /** Front ends: left edge and scale. */
  bx: number;
  bs: number;
  /** Waves: left edge, width, half height. */
  wx: number;
  ww: number;
  wh: number;
  names: { up: number; size: number };
  chip: Box;
  well: Box;
  die: Die;
  /** Middle of each stage name, or its left edge on a phone. */
  stages: Point[];
  stageSize: number;
  /** v at which the weave starts. */
  weave: number;
  scale: { x0: number; x1: number; y: number };
  number: { x: number; y: number; size: number };
  score: { x: number; y: number; size: number };
  sample: Point;
  /** "Amplify, filter, digitise". */
  lift: Point | null;
  small: number;
}

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const round = (v: number) => Math.round(v * 100) / 100;

/** How many px one unit takes in the stacked layout, given the height of its picture. */
const phoneScale = (W: number, H: number) => (W < 350 ? W / 350 : Math.max(1, Math.min(W / 406, H / 452)));

/** The height the piece takes, given its width and the room in the window. */
export function sheetHeight(W: number, room: number, natural: boolean) {
  if (W >= SIDE_BY_SIDE) {
    const s = Math.min(1, W / DESK);
    const least = Math.round(LOW * s) + FOOT.side;
    // Nothing smaller than 14px fits between the rows below this, so a very short window scrolls a little.
    return natural ? least : Math.round(clamp(Math.min(room, 660), least, TALL * s + FOOT.side));
  }
  const s = phoneScale(W, PHONE_LOW);
  const least = Math.round(PHONE_LOW * s) + FOOT.phone;
  return natural ? least : Math.round(Math.max(least, Math.min(room, 660, W < 406 ? PHONE_TALL * s + FOOT.phone : 660)));
}

export const layout = (W: number, box: number) => (W >= SIDE_BY_SIDE ? sideBySide(W, box) : stacked(W, box));

/** Each measure at a picture 451, 532 and 588 units high. Between them, in proportion. */
const SIDE = {
  k: [0.848, 1, 1.06], ox: [2, 0, -2], oy: [0, 0, 10],
  row: [50, 57, 64], gap: [61, 74, 84],
  bx: [318, 350, 368], bs: [0.8, 1, 1], wx: [400, 446, 464], ww: [112, 68, 54], wh: [15, 18, 20], up: [26, 31, 32],
  cy: [4, 4, 6], ch: [326, 398, 440], wy: [26, 26, 28], wv: [292, 364, 406], half: [16, 20, 22], weave: [282, 343, 389],
  scale: [388, 464, 512], ny: [438, 524, 576], n: [86, 104, 108], sy: [427, 505, 555], size: [18, 18, 19], sample: [445, 524, 576],
  lift: [333, 398, 446],
};

function sideBySide(W: number, box: number): Layout {
  const H = box - FOOT.side;
  const s = Math.min(1, W / DESK);
  const w = W / s;
  const h = H / s;
  const at = clamp(h, LOW, TALL);
  const [i, t] = at < 532 ? [0, (at - LOW) / (532 - LOW)] : [1, (at - 532) / (TALL - 532)];
  const m = Object.fromEntries(Object.entries(SIDE).map(([key, v]) => [key, round(v[i] + (v[i + 1] - v[i]) * t)])) as Record<keyof typeof SIDE, number>;
  const more = w - DESK;
  const row = [0, 1, 2, 3, 4].map((r) => m.row + m.gap * r);
  const wx = 532 + more;
  return {
    phone: false, W, box, H, s, w, h, k: m.k, ox: m.ox, oy: m.oy, row,
    bx: m.bx, bs: m.bs, wx: m.wx, ww: m.ww + more, wh: m.wh,
    names: { up: m.up, size: 15.5 },
    chip: [524 + more, m.cy, 264, m.ch],
    well: [wx, m.wy, 248, m.wv],
    die: { U: 248, V: m.wv, z: [0, 65, 129, 190], lane: row.map((y) => y - m.wy), turned: false, half: m.half, tight: 0.5, apart: 0.9, step: 25 },
    stages: [567, 629, 692, 751].map((x): Point => [x + more, m.cy + 16]),
    stageSize: Math.max(14, 14 / s),
    weave: m.weave,
    scale: { x0: 636 + more, x1: 784 + more, y: m.scale },
    number: { x: 620 + more, y: m.ny, size: m.n },
    score: { x: 636 + more, y: m.sy, size: m.size },
    sample: [636 + more, m.sample],
    lift: [m.bx, m.lift],
    small: Math.max(14, 14 / s),
  };
}

function stacked(W: number, box: number): Layout {
  const H = box - FOOT.phone;
  const s = phoneScale(W, H);
  const w = W / s;
  const h = H / s;
  /** What this piece has beyond the 358 by 452 it is drawn for. */
  const wide = w - 358;
  const tall = clamp(h - 452, 0, 90);
  const grow = clamp(wide * 0.35, 0, 60);
  const row = [0, 1, 2, 3, 4].map((i) => 33 + tall * 0.02 + (55 + tall * 0.13) * i);
  const small = Math.max(14, 14 / s);
  /** On the smallest phones the words are large for the picture, and the chip gives them room. */
  const tight = clamp((small - 15.5) / 2, 0, 1);
  const cx = 120 + Math.max(0, wide - grow) + 6 * tight;
  const cy = row[4] + 59;
  const chip: Box = [cx, cy, w - 4 - cx, h - 4 - cy];
  const U = chip[3] - 12;
  const V = 152 + grow - 16 * tight;
  const more = U - 124;
  const f = U / 124;
  const well: Box = [cx + 6, cy + 6, V, U];
  const reach = Math.max(0, wide - grow);
  const left = 10 - 8 * tight;
  const ny = 82 + more * 0.72;
  return {
    phone: true, W, box, H, s, w, h, k: 0.55 + tall * 0.0009, ox: -8, oy: 2 + tall * 0.02, row,
    bx: 208, bs: 0.62, wx: 272, ww: 61 + wide, wh: 13.5 + tall * 0.03,
    names: { up: 20.5, size: Math.max(14.5, small) },
    chip, well,
    die: {
      U, V, z: [0, 40 * f, 68 * f, 90 * f], lane: [0, 1, 2, 3, 4].map((i) => ((17 + 27.4 * i) * V) / 152), turned: true, half: 16 * f,
      tight: 0.27, apart: 0.62, step: -11 * f,
    },
    // Each name lies inside its own button (`zones` in BodyPiece.tsx).
    stages: [13.5, 54, 79, 108].map((u): Point => [well[0] + V + 8, well[1] + u * f + 5]),
    stageSize: small,
    weave: V - 17,
    scale: { x0: 20, x1: 82 + reach * 0.75, y: cy + 96 + more * 0.9 },
    number: { x: left - 2, y: cy + ny, size: Math.min(78, (ny - 40) / 0.72) },
    score: { x: left, y: cy + 17, size: Math.max(16, small) },
    sample: [left, cy + 34],
    lift: null,
    small,
  };
}
