/** Where everything on the hero stage sits. Pure numbers from the stage size, no DOM. */
export type Pt = [number, number];
export interface Box { x: number; y: number; w: number; h: number }
/** x and y are the centre of the paper */
export interface Rest { x: number; y: number; rot: number }

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const span = (v: number, a: number, b: number) => clamp((v - a) / (b - a));
export const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
export const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/** The photo file, in its own pixels. */
export const PHOTO = { src: "/shiv-cutout.webp", w: 890, h: 808 };
/** Nothing is ever drawn over this part of the photo: the face. */
const FACE = { x0: 290, x1: 580, y1: 440 };
const POCKET = { x0: 527, x1: 690, y0: 727, y1: 732 };

export interface Geo {
  W: number;
  H: number;
  compact: boolean;
  /** phones around 640px tall, where every pixel of a patch counts */
  short: boolean;
  s: number;
  photo: Box;
  counter: { h: number; top: number };
  floor: number;
  headL: number;
  headR: number;
  /** right ear plus a margin: cloth stays to the right of this */
  ear: number;
  chin: number;
  shoulder: number;
  /** the plain, stepped opening the wall leaves around his head */
  arch: { x: number; tip: number; base: number; half: number };
  face: Box;
  mouth: { x: number; y: number; w: number };
  /** pocket outline, for the stitch line and the clipped front */
  pocket: Pt[];
  panels: Box[];
  paper: { w: number; h: number };
  heap: Rest[];
  blank: Rest;
  /** where the cloth corner waits to be pulled */
  corner: Pt;
  ribbon: { atPocket: number; open: number; zone: number };
}

export function geometry(W: number, H: number, compact: boolean): Geo {
  const short = compact && H < 420;
  const Ch = compact ? 58 : Math.round(clamp(H * 0.135, 84, 108));
  const top = compact ? 14 : 22;
  const floor = H - Ch;
  // whole pixels, so the browser never has a reason to redraw the photo half a pixel over
  const s = Math.floor(PHOTO.w * (compact
    ? Math.min(W / PHOTO.w, (floor - 6) / PHOTO.h)
    : Math.min(0.96, (floor - H * 0.06) / PHOTO.h, W / 940))) / PHOTO.w;
  const px = Math.round(W / 2 - 435 * s);
  const py = Math.round(floor + (compact ? 4 : 8) - PHOTO.h * s);
  const X = (v: number) => px + v * s;
  const Y = (v: number) => py + v * s;

  const side = compact ? 7 : 22;
  const headL = X(297) - side;
  const headR = X(573) + side;
  const shoulder = Y(compact ? 505 : 500);
  const hair = Y(18);
  const wide = (headR - headL) / 2;
  const arch = { x: (headL + headR) / 2, tip: Math.max(compact ? 9 : 14, hair - wide * 0.8), base: hair + wide * 0.18, half: wide };

  // where each product is sewn on; the nav's fringe hangs over the first few pixels
  const pad = compact ? 4 : clamp(W * 0.022, 14, 26);
  const lid = compact ? 8 : 16;
  const half = shoulder / 2;
  const panels: Box[] = [];
  for (const right of [false, true])
    for (const row of [0, 1]) {
      const x = right ? headR : 0;
      const w = right ? W - headR : headL;
      const y = row ? half + pad * 0.6 : lid;
      panels.push({ x: x + pad, y, w: w - pad * 2, h: (row + 1) * half - y - pad * (row ? 0.9 : 0.4) });
    }

  const size = compact ? 1 : clamp(H / 652, 0.9, 1.32);
  const paper = compact ? (W >= 600 ? { w: 98, h: 82 } : { w: short ? 65 : 72, h: short ? 50 : 60 }) : { w: 112 * size, h: 96 * size };
  const mouth = { x: X((POCKET.x0 + POCKET.x1) / 2), y: Y(730), w: (POCKET.x1 - POCKET.x0) * s };
  const ground = floor + top * 0.6 - paper.h / 2;
  const x0 = (compact ? 4 : 18) + paper.w / 2;
  const x1 = X(POCKET.x0) - (compact ? 8 : 12) - paper.w / 2;
  const step = (x1 - x0) / 2;
  const up = paper.h * (compact ? 0.86 : 0.7);
  const rightX = Math.min(W - paper.w * 0.56, (X(POCKET.x1) + W) / 2 + (compact ? 4 : 8));
  // 1 and 3 are the back row
  const heap: Rest[] = [
    { x: x0, y: ground, rot: -9 },
    { x: x0 + step * 0.48, y: ground - up, rot: 12 },
    { x: x0 + step * 0.96, y: ground + 1, rot: 5 },
    { x: x0 + step * 1.5, y: ground - up * 0.92, rot: -12 },
    { x: x1, y: ground, rot: 9 },
    { x: rightX, y: ground, rot: -7 },
  ];

  return {
    W, H, compact, short, s,
    photo: { x: px, y: py, w: PHOTO.w * s, h: PHOTO.h * s },
    counter: { h: Ch, top },
    floor, headL, headR,
    ear: X(573) + 12,
    chin: Y(436),
    shoulder, arch,
    face: { x: X(FACE.x0), y: py, w: (FACE.x1 - FACE.x0) * s, h: FACE.y1 * s },
    mouth,
    pocket: [[X(527), Y(727)], [X(690), Y(732)], [X(690), Y(808)], [X(527), Y(808)]],
    panels, paper, heap,
    blank: { x: rightX, y: ground + paper.h * 0.1, rot: 6 },
    corner: [mouth.x + (compact ? 6 : 12), mouth.y - (compact ? 40 : 62)],
    ribbon: compact ? { atPocket: 34, open: 78, zone: 84 } : { atPocket: 56 * size, open: 164 * size, zone: 142 * size },
  };
}
