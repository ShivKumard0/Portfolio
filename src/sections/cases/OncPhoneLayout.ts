/** Where everything stands in <OncPhone />, for any column. Pure numbers, no React. */
import { clamp, lerp } from "../hero/UntangleGeometry";
import type { Pt } from "./OncBillsArt";

export type Reg = (key: string) => (n: HTMLElement | SVGElement | null) => void;

interface Board { x: number; w: number; y: number; h: number }

export interface Plan {
  narrow: boolean;
  /** narrow, but standing beside the text: nothing may run off its sides */
  inside: boolean;
  /** size of the stage in its own units, and how much it is enlarged */
  W: number;
  H: number;
  z: number;
  /** wide columns: free space on the left */
  left: number;
  say: { y: number; w: number; size: number; line: number };
  btn: { x: number; y: number; w: number; h: number };
  device: {
    w: number; h: number; y: number;
    /** the lower bar of the screen */
    bar: number;
    /** centre x: before anything is touched, and as far as it goes */
    rest: number; max: number;
    /** centre and size at the end, and where it steps to while a bill is on show */
    end: { x: number; y: number; scale: number; aside: number };
    /** centre x that leaves the late slip in full view */
    clear: number;
  };
  /** the paper bills: scale, middle of the row, places and how near the phone has to come */
  bill: { sc: number; y: number; xs: number[]; near: number };
  /** the tidy slip, its top while it stands on the desk, and its own column */
  slip: { w: number; h: number; y: number; xs: number[]; peep: number; stand: number };
  desk: Board & { home: number };
  high: Board & { home: number; slip: number };
  stamp: { w: number; h: number };
  /** how wide the returning coin is */
  coin: number;
  card: {
    x: number; w: number; bw: number; cell: number;
    lip: number; foot: number;
    /** cloth as it is at the end; only its lower part shows before that */
    cloth: number;
    /** top of the lips and bottom of the card: while playing, and opened */
    top: number; base: number; openTop: number; openBase: number;
  };
  /** free space beside the card, where a bill comes to when its wallet is tapped */
  show: { x: number; y: number; sc: number };
}

/** Straight lines between the three heights it was drawn for. */
const at = (H: number, a: number, b: number, c: number) => Math.round(H < 603 ? lerp(a, b, (H - 523) / 80) : lerp(b, c, (H - 603) / 57));

export const TALLEST = 660;

export function plan(width: number, room: number, natural: boolean): Plan {
  return width >= 720 ? wide(width, natural ? 523 : clamp(room, 523, TALLEST)) : narrow(width, natural ? 571 : Math.min(room, TALLEST));
}

function wide(width: number, H: number): Plan {
  const W = Math.min(width, 840);
  const tight = W < 780;
  const bw = tight ? 108 : Math.min(120, 116 + Math.max(0, W - 792) / 6);
  const x = tight ? 28 : W - 168 - bw * 5;
  const xs = Array.from({ length: 5 }, (_, k) => x + (k + 0.5) * bw);
  const w = bw * 5;
  const right = x + w;
  const n = (a: number, b: number, c: number) => at(H, a, b, c);
  const device = { w: n(124, 128, 134), h: n(194, 212, 216), y: n(50, 52, 52) };
  const [lip, foot] = [n(36, 40, 42), n(56, 62, 66)];
  const openTop = n(146, 197, 230);
  const scale = Math.min(1.18, (W - right - 8) / (device.w + 4));
  // the waiting stamp stands at the far end, so the late slip never passes behind it
  const high = { x: right + 20, w: W - right - 24, y: n(214, 236, 244), h: n(22, 24, 26) };
  const end = { x: (right + W) / 2 + 2, y: openTop + 183, scale, aside: 0 };
  // the tapped bill hangs between the button and the phone
  const [free, over] = [end.y - (device.h / 2) * scale, 56];
  return {
    narrow: false, inside: false, W, H, z: 1, left: (width - W) / 2,
    say: { y: 7, w: W - 200, size: 26, line: 34 },
    btn: { x: W - 190, y: 0, w: 190, h: 48 },
    device: { ...device, bar: 28, rest: xs[0] - 40, max: xs[4] + 14, clear: xs[3] - 4, end },
    bill: { sc: n(78, 82, 86) / 100, y: n(134, 144, 145), xs, near: 24 },
    slip: { w: 96, h: n(74, 80, 84), y: n(240, 260, 264), xs, peep: 12, stand: n(76, 82, 86) },
    desk: { x: tight ? -14 : 0, w: right - (tight ? -14 : 0), y: n(314, 340, 348), h: n(22, 24, 26), home: tight ? 8 : 26 },
    high: { ...high, home: high.x + high.w - (tight ? 14 : 24), slip: high.x + (tight ? 46 : 50) },
    stamp: { w: 40, h: 54 },
    coin: 62,
    card: { x, w, bw, cell: bw / 27, lip, foot, cloth: 366 - lip - foot, top: n(350, 380, 392), base: H, openTop, openBase: openTop + 366 },
    show: { x: (right + W) / 2 + 2, y: (over + free - 6) / 2, sc: Math.min(1, (free - 6 - over) / 192, (W - right - 20) / 132) },
  };
}

function narrow(width: number, room: number): Plan {
  const short = room < 571;
  const z = short ? 1 : Math.max(1, Math.min(width / 350, room / 571, 1.4));
  const W = width / z;
  const H = Math.max(531, room / z);
  const t = clamp((H - 571) / 89);
  const lost = Math.max(0, 571 - H);
  const n = (a: number, b: number) => Math.round(lerp(a, b, t));
  const f = W / 350;
  // the first lies under the waiting phone; the other four show an equal piece of themselves beside it
  const xs = [80, 150, 217, 260, 302].map((v) => v * f);
  const bw = W / 5;
  const slips = Array.from({ length: 5 }, (_, k) => (k + 0.5) * bw);
  const [lip, foot, top, openTop] = [n(40, 42), n(50, 54), n(340, 368), n(285, 310)];
  const inside = width > 440;
  const side = inside ? 16 : 20;
  const base = top + lip + n(80, 132) - lost + foot;
  const device = { w: n(128, 140), h: n(204, 224), y: 34 };
  return {
    narrow: true, inside, W, H, z, left: 0,
    say: { y: 0, w: W, size: W < 340 ? 18 : 20, line: 28 },
    btn: { x: 0, y: H - 48, w: W, h: 48 },
    device: { ...device, bar: 26, rest: Math.max(xs[0] - 41, device.w / 2 - 17), max: xs[4], clear: 262 * f, end: { x: W / 2, y: 37 + device.h * 0.42, scale: 0.84, aside: W - 62 } },
    bill: { sc: n(75, 82) / 100, y: n(123, 133), xs, near: 18 },
    slip: { w: Math.min(66, bw - 3), h: n(68, 72), y: n(236, 256), xs: slips, peep: 8, stand: n(68, 72) },
    desk: { x: -side, w: W + side * 2, y: n(304, 328), h: n(22, 24), home: inside ? -2 : -50 },
    high: { x: -side, w: 150 + side, y: n(196, 208), h: 22, home: 22, slip: 96 },
    stamp: { w: 28, h: 42 },
    coin: 46,
    card: { x: 0, w: W, bw, cell: bw / 27, lip, foot, cloth: base - foot - openTop - lip, top, base, openTop, openBase: base },
    show: { x: 111 * f, y: n(123, 133), sc: n(82, 92) / 100 },
  };
}

/** Middle of the slip on the approver's desk, on the taller desk and in its wallet. */
export const onDesk = (p: Plan, k: number): Pt => [p.slip.xs[k], p.slip.y + p.slip.h / 2];
export const onHigh = (p: Plan): Pt => [p.high.slip, p.high.y - p.slip.h / 2];

/** The late slip's way up, from one desk to the next. */
export function climb(p: Plan, k: number, t: number): Pt {
  const [x0, y0] = onDesk(p, k);
  const [x1, y1] = onHigh(p);
  // on a phone it first runs along the desk, clear of the parked phone, then up
  const [cx, cy] = p.narrow ? [x1 + 30, y0 + 22] : [lerp(x0, x1, 0.35), y1 - 34];
  const u = 1 - t;
  return [u * u * x0 + 2 * u * t * cx + t * t * x1, u * u * y0 + 2 * u * t * cy + t * t * y1];
}
