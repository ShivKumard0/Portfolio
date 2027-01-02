import { CSSProperties, memo, useLayoutEffect, useRef } from "react";
import { DYE, rng } from "../../ui/weave";
import type { Dye } from "../../ui/weave";
import type { Street } from "./CittaaStreetGeometry";

export const COLOUR = {
  ...DYE,
  peri: "#626dc0",
  wood: "#b9793a",
  woodDark: "#8a5524",
  woodLight: "#d79a55",
  woodEnd: "#7d4b1f",
  post: "#6b3f19",
  string: "#c62a2a",
};
export type Colour = keyof typeof COLOUR;
export type StallDye = Dye | "peri";
type Motif = (x: number, y: number) => Colour | null;

const RATIO = 1.5;

/** Like `weave` in ui/weave, but sized in pixels, because a turned plane cannot be measured. */
function weavePx(canvas: HTMLCanvasElement, w: number, h: number, cell: number, motif: Motif, seed: number, feather: number) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.setTransform(RATIO, 0, 0, RATIO, 0, 0);
  const thread = Math.max(2.2, cell * 0.6);
  const random = rng(seed);
  let drift = 0;
  for (let i = 0; i < w / thread; i++) {
    drift = drift * 0.45 + (random() + random() + random() - 1.5) * cell * 1.9 * feather;
    const x = i * thread;
    let start = 0;
    let last: Colour | null = null;
    for (let y = 0; y <= h + 1; y++) {
      const c = y <= h ? motif(x + thread / 2, y + drift) : null;
      if (c === last) continue;
      if (last) {
        ctx.fillStyle = COLOUR[last];
        ctx.fillRect(x, start, thread + 0.4, y - start + 0.3);
        ctx.fillStyle = "rgba(6,6,36,.2)";
        ctx.fillRect(x + thread * 0.74, start, thread * 0.26, y - start);
      }
      start = y;
      last = c;
    }
  }
}

/** Cloths waiting to be woven, each exactly once. */
export const loom = new WeakMap<HTMLCanvasElement, () => void>();

export const Woven = memo(function Woven({
  w,
  h,
  cell,
  motif,
  seed = 7,
  feather = 0.4,
  flat,
  id,
  style,
}: {
  w: number;
  h: number;
  cell: number;
  motif: Motif;
  seed?: number;
  feather?: number;
  /** shown until the cloth is woven */
  flat?: string;
  id?: string;
  style?: CSSProperties;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const woven = useRef(false);
  useLayoutEffect(() => {
    const canvas = ref.current;
    if (!canvas || woven.current) return;
    loom.set(canvas, () => {
      woven.current = true;
      loom.delete(canvas);
      weavePx(canvas, w, h, cell, motif, seed, feather);
    });
  }, [w, h, cell, motif, seed, feather]);
  return (
    <canvas
      ref={ref}
      data-id={id}
      width={Math.round(w * RATIO)}
      height={Math.round(h * RATIO)}
      style={{ width: w, height: h, background: flat, ...style }}
    />
  );
});

const mod = (v: number, n: number) => ((v % n) + n) % n;

/** The site's ikat diamond, measured in pixels. */
export function diamond(x: number, y: number, P: number, Q: number, dye: Colour): Colour {
  const s = Math.abs(mod(x, P) - P / 2) / (P / 2) + Math.abs(mod(y, Q) - Q / 2) / (Q / 2);
  if (s < 0.14) return "turmeric";
  if (s < 0.26) return "deep";
  if (s < 0.44) return "cotton";
  if (s < 0.52) return "deep";
  if (s < 0.84) return dye;
  if (s < 0.95) return "cotton";
  if (s < 1.12) return "deep";
  if (s > 1.74) return "turmeric";
  if (s > 1.6) return "deep";
  if (s > 1.4) return dye;
  return "indigo";
}

const zigzag = (x: number) => (Math.abs((x % 84) - 42) / 42) * 18;

export function nightMotif(g: Street): Motif {
  const P = g.phone ? 58 : 124;
  const Q = g.phone ? 58 : 88;
  return (x, y) => {
    if (y < Q) {
      const s = Math.abs((x % P) - P / 2) + Math.abs(((y + 10) % Q) - Q / 2);
      if (s < 5) return "turmeric";
      if (s < 11) return "cotton";
    }
    const small = Math.abs(((x + P / 2) % P) - P / 2) + Math.abs(y - Q * 0.95);
    if (small < 5) return "cotton";
    return (y + zigzag(x)) % 60 < 30 ? "indigo" : "deep";
  };
}

/** Bands of first light. Its top edge is cut in a zigzag, so it never reads as a panel. */
export const lightMotif: Motif = (x, y) => {
  const t = y + (Math.abs((x % 84) - 42) / 42) * 16;
  return t < 14 ? null : t < 20 ? "deep" : t < 44 ? "lac" : t < 56 ? "cotton" : t < 104 ? "madder" : "turmeric";
};

/** The dawn cloth starts above the stage, so its cut top edge is only seen as it is drawn up. */
export const DAWN_HEM = 36;
export function dawnMotif(g: Street): Motif {
  return (x, y) => {
    const hem = y + zigzag(x);
    if (hem < 22) return null;
    if (hem < 30) return "cotton";
    const t = (hem - DAWN_HEM) / g.floor;
    if (t < 0.19) return "sky";
    if (t < 0.22) return "cotton";
    if (t < 0.4) return "lac";
    if (t < 0.43) return "cotton";
    return t < 0.6 ? "madder" : "turmeric";
  };
}

export function sunMotif(r: number): Motif {
  const c = r + 6;
  return (x, y) => {
    const d = Math.hypot(x - c, y - c);
    if (d > c) return null;
    if (d > r) return "deep";
    return d > r * 0.62 && d < r * 0.72 ? "madder" : "turmeric";
  };
}

export function borderMotif(h: number): Motif {
  return (x, y) => {
    if (y < 2 || y > h - 2) return "turmeric";
    const k = mod(y + Math.abs((x % 28) - 14), 24);
    return k < 4 ? "cotton" : k < 12 ? "lac" : k < 15 ? "deep" : "indigo";
  };
}

export function runnerMotif(w: number, phone: boolean): Motif {
  const edge = phone ? 10 : 14;
  const P = w / (phone ? 1 : 2);
  return (x, y) => {
    if (x < 8 || x > w - 8) return "deep";
    if (x < edge || x > w - edge) return "cotton";
    return diamond(x, y, P, P, "turmeric");
  };
}

/** Stripes on the slope, one row of diamonds along the front edge. */
export function awningMotif(w: number, len: number, dye: StallDye, phone: boolean): Motif {
  const n = phone ? 3 : 5;
  const stripe = w / (n * 2 + 1);
  return (x, y) => {
    if (y <= len * 0.6) return Math.floor(x / stripe) % 2 ? "cotton" : dye;
    return y < len * 0.63 ? "turmeric" : diamond(x, y - len * 0.63, w / n, len * 0.37, dye);
  };
}

/** Four lengths of cloth per stall. The mix differs so no stall is a copy; the weaves mean nothing. */
type Weave = "bands" | "diamonds" | "chevrons" | "pinstripe" | "checks" | "steps";
const HANGING: [weave: Weave, length: number][][] = [
  [["bands", 0.86], ["diamonds", 1], ["steps", 0.8], ["diamonds", 0.93]],
  [["chevrons", 1], ["pinstripe", 0.82], ["diamonds", 0.95], ["bands", 0.88]],
  [["diamonds", 0.9], ["steps", 1], ["pinstripe", 0.84], ["chevrons", 0.96]],
  [["pinstripe", 0.94], ["diamonds", 0.84], ["chevrons", 1], ["checks", 0.86]],
  [["checks", 0.84], ["chevrons", 0.96], ["bands", 0.86], ["diamonds", 1]],
  [["diamonds", 1], ["bands", 0.86], ["chevrons", 0.94], ["diamonds", 1]],
];
export function hangingMotif(w: number, h: number, dye: StallDye, phone: boolean, kind: number): Motif {
  const P = w / 4;
  const wide = P * 0.8;
  return (x, y) => {
    const i = clampStrip(Math.floor(x / P));
    const r = x - i * P - P * 0.1;
    if (r < 0 || r > wide) return null;
    const [weave, length] = HANGING[kind][i];
    const end = phone ? h : h * length;
    if (y > end) return null;
    if (phone) return Math.floor((y + kind * 7) / 9) % 4 ? dye : "cotton";
    if (y > end - 5) return Math.floor(r / 4) % 2 ? "cotton" : null;
    if (y > end - 9) return "turmeric";
    const off = Math.abs(r - wide / 2);
    switch (weave) {
      case "diamonds":
        return diamond(r, y, wide, wide, dye);
      case "chevrons": {
        const t = mod(y + off * 0.9, 27);
        return t < 5 ? "cotton" : t < 8 ? "deep" : dye;
      }
      case "pinstripe": {
        const t = mod(r, wide / 4);
        return t < 3 ? "cotton" : dye;
      }
      case "checks":
        return (Math.floor(r / (wide / 4)) + Math.floor(y / (wide / 4))) % 2 ? dye : "cotton";
      case "steps": {
        const up = end - 9 - y;
        return up < 22 - off * 0.9 ? "cotton" : up < 28 - off * 0.9 ? "deep" : dye;
      }
      default:
        return Math.floor(y / 11) % 4 ? dye : "cotton";
    }
  };
}
const clampStrip = (i: number) => Math.min(3, Math.max(0, i));

/** Marigolds and mango leaves: what a new shop hangs over its door on opening day. */
export function garlandMotif(w: number, phone: boolean): Motif {
  const swag = w / (phone ? 3 : 4);
  const r = phone ? 5 : 7;
  const step = swag / (phone ? 5 : 6);
  const deep = phone ? 9 : 15;
  return (x, y) => {
    const at = Math.round(x / swag) * swag;
    // a leaf hangs where two swags meet
    const leaf = Math.abs(x - at) / (phone ? 4 : 5.5) + Math.abs(y - (phone ? 13 : 21)) / (phone ? 10 : 15);
    for (let n = Math.floor(x / step); n <= Math.floor(x / step) + 1; n++) {
      const cx = n * step;
      const t = mod(cx, swag) / swag;
      const d = Math.hypot(x - cx, y - (r + 1 + deep * 4 * t * (1 - t)));
      if (d < r) return d > r * 0.8 ? "deep" : n % 2 ? "turmeric" : "madder";
    }
    return leaf < 1 ? (Math.abs(x - at) < 1.2 ? "cotton" : "leaf") : null;
  };
}

export function counterMotif(w: number, h: number, dye: StallDye, phone: boolean): Motif {
  const P = (w * 0.86) / (phone ? 2 : 4);
  return (x, y) => {
    if (y < h * 0.08) return "woodDark";
    const inside = x > w * 0.07 && x < w * 0.93 && y > h * 0.2 && y < h * 0.86;
    return inside ? diamond(x - w * 0.07, y - h * 0.2, P, h * 0.66, dye) : "wood";
  };
}

/** A length of striped cloth on the outer wall. */
export function wallMotif(w: number, h: number, dye: StallDye): Motif {
  return (x, y) => {
    if (x < 3 || x > w - 3) return "deep";
    if (y > h - 12) return Math.floor(x / 5) % 2 ? "cotton" : "deep";
    const t = y % 34;
    return t < 6 ? "cotton" : t < 9 ? "deep" : t > 18 && t < 22 ? "turmeric" : dye;
  };
}

/** A cane basket of dyed thread, all five dyes together. */
export const BASKET = { w: 158, h: 104 };
const BALLS: [x: number, y: number, r: number, dye: StallDye][] = [
  [58, 42, 21, "peri"],
  [101, 41, 21, "leaf"],
  [30, 38, 20, "sky"],
  [80, 24, 22, "lac"],
  [129, 37, 20, "madder"],
];
export const basketMotif: Motif = (x, y) => {
  const { w, h } = BASKET;
  const taper = 6 + Math.max(0, y - 52) * 0.3;
  if (y > 52) {
    if (x < taper || x > w - taper) return null;
    if (y < 60) return "woodLight";
    if (y > h - 5) return "woodDark";
    const row = Math.floor((y - 60) / 8);
    return Math.floor(x / 11 + row) % 2 ? "wood" : (y - 60) % 8 < 2 ? "woodEnd" : "woodDark";
  }
  for (const [cx, cy, r, dye] of BALLS) {
    const d = Math.hypot(x - cx, y - cy);
    if (d > r) continue;
    if (d > r - 2.4) return "deep";
    // wound two ways, like a real ball of thread
    const wound = (x - cx) * 0.5 + (y - cy) > 2 ? x * 0.9 - y * 0.5 : x * 0.35 + y;
    return mod(wound + cx, 6.4) < 1.7 ? "deep" : dye;
  }
  return null;
};

/** What lies on the counter: folded piles, and one stack of rolled cloth seen end on. */
const PILES: [at: number, size: number, folds: number][][] = [
  [[0.06, 0.25, 4], [0.37, 0.24, 2], [0.68, 0.24, 0]],
  [[0.07, 0.24, 0], [0.4, 0.25, 3], [0.7, 0.24, 2]],
  [[0.05, 0.25, 2], [0.38, 0.24, 0], [0.69, 0.25, 4]],
  [[0.08, 0.25, 3], [0.38, 0.24, 4], [0.7, 0.24, 0]],
  [[0.06, 0.24, 0], [0.38, 0.25, 2], [0.69, 0.25, 4]],
  [[0.07, 0.25, 4], [0.39, 0.24, 0], [0.69, 0.25, 3]],
];
export function pilesMotif(w: number, h: number, dye: StallDye, kind: number): Motif {
  const fold = h / 4;
  const R = h * 0.265;
  return (x, y) => {
    for (const [at, size, folds] of PILES[kind]) {
      const r = (x / w - at) / size;
      if (r < 0 || r > 1) continue;
      const up = h - y;
      if (!folds) {
        const mid = (at + size / 2) * w;
        for (const [cx, cy] of [[mid - R, R], [mid + R, R], [mid, R * 2.73]]) {
          const d = Math.hypot(x - cx, up - cy) / R;
          if (d < 1) return d > 0.84 ? "deep" : d > 0.6 ? dye : d > 0.4 ? "cotton" : d > 0.2 ? dye : "deep";
        }
        return null;
      }
      const n = Math.floor(up / fold);
      if (n >= folds) return null;
      if (up % fold < 2) return "deep";
      return (n + folds) % 3 === 0 ? "cotton" : dye;
    }
    return null;
  };
}
