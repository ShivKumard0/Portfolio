/** The two pieces of cloth: the ribbon that leaves the pocket and the wall that falls behind him. */
import { DYE, diamond, rng, weave } from "../../ui/weave";
import type { Dye } from "../../ui/weave";
import { HAND, SCRAP_WORDS } from "./PocketData";
import type { PaperDef } from "./PocketData";
import { clamp, lerp } from "./PocketGeometry";
import type { Geo, Pt } from "./PocketGeometry";

/** madder RBL Bank, sky SEL, lac CITTAA, leaf Stress Score */
const DYES: Dye[] = ["madder", "sky", "lac", "leaf"];
const TAU = Math.PI * 2;

const canvasOf = (w: number, h: number) => {
  const c = document.createElement("canvas");
  c.width = Math.round(w);
  c.height = Math.round(h);
  return c;
};

/* ── ribbon ─────────────────────────────────────────────────── */

export interface Ribbon {
  clean: HTMLCanvasElement;
  mess: HTMLCanvasElement;
  /** texture pixels per CSS pixel */
  k: number;
}

/**
 * Gathers a flat cloth into soft lengthwise folds. For each row the fold's height gives
 * both the light and how much width each thread takes up, so the pattern bunches where
 * the cloth turns away and opens where it faces us.
 */
function gather(flat: HTMLCanvasElement, W: number, deep: number) {
  const { width: FW, height: H } = flat;
  const src = flat.getContext("2d", { willReadFrequently: true })!.getImageData(0, 0, FW, H).data;
  const out = new ImageData(W, H);
  const M = 72;
  const at = new Float32Array(M + 1);
  const slope = new Float32Array(M + 1);
  const lift = new Float32Array(M + 1);
  for (let y = 0; y < H; y++) {
    const v = (y / H) * TAU; // every term repeats after one texture length
    const a1 = 0.62 + 0.24 * Math.sin(v + 1);
    const a2 = 0.34 + 0.2 * Math.sin(2 * v + 4);
    const p1 = 1.5 * Math.sin(v) + 0.5 * Math.sin(3 * v + 2);
    const p2 = 1.9 * Math.sin(v + 2.2) + 0.6 * Math.sin(2 * v);
    let sum = 0;
    for (let i = 0; i <= M; i++) {
      const q = i / M;
      const z = a1 * Math.cos(TAU * 1.55 * q + p1) * 1.55 + a2 * Math.cos(TAU * 3.3 * q + p2) * 3.3;
      slope[i] = z * deep;
      lift[i] = a1 * Math.sin(TAU * 1.55 * q + p1) + a2 * Math.sin(TAU * 3.3 * q + p2);
      at[i] = sum;
      sum += Math.max(0.13, 1 / Math.sqrt(1 + slope[i] * slope[i] * 1.5));
    }
    const total = at[M];
    let i = 0;
    for (let x = 0; x < W; x++) {
      const want = (x / (W - 1)) * total;
      while (i < M - 1 && at[i + 1] < want) i++;
      const f = clamp((want - at[i]) / (at[i + 1] - at[i]));
      const q = (i + f) / M;
      const z = lerp(slope[i], slope[i + 1], f);
      const l = lerp(lift[i], lift[i + 1], f);
      // light from the upper left; valleys sit in shade
      const n = 1 / Math.sqrt(1 + z * z);
      let sh = 0.3 + 0.62 * n + 0.42 * -z * n + 0.2 * l;
      const edge = Math.min(x, W - 1 - x) / W;
      if (edge < 0.05) sh *= 0.62 + edge * 7.6;
      const gloss = Math.max(0, sh - 1.02) * 150;
      const sy = (((y + Math.round(l * W * 0.045)) % H) + H) % H;
      const s = (sy * FW + Math.min(FW - 1, Math.round(q * (FW - 1)))) * 4;
      const o = (y * W + x) * 4;
      const c = Math.min(1.06, Math.max(0.2, sh));
      out.data[o] = src[s] * c + gloss;
      out.data[o + 1] = src[s + 1] * c + gloss;
      out.data[o + 2] = src[s + 2] * (c * 0.92 + 0.08) + gloss;
      out.data[o + 3] = 255;
    }
  }
  // one spare strip repeats the start, so a slice can run over the join
  const c = canvasOf(W, H + 24);
  const g = c.getContext("2d")!;
  g.putImageData(out, 0, 0);
  g.putImageData(out, 0, H, 0, 0, W, 24);
  return c;
}

export function bakeClean(g: Geo, ratio: number) {
  const k = g.compact ? Math.min(2, ratio) : Math.min(1.5, ratio + 0.25);
  const W = Math.round(g.ribbon.open * k);
  const cell = (g.compact ? 2.1 : 3.3) * k;
  const Q = 26;
  const flat = canvasOf(W * 1.75, Q * 8 * cell);
  const c = flat.getContext("2d", { willReadFrequently: true })!;
  const cols = flat.width / cell;
  weave(c, { x: 0, y: 0, w: flat.width, h: flat.height }, cell, (x, y) => {
    const rim = Math.min(x, cols - x);
    if (rim < 1.6) return "lac";
    if (rim < 2.6) return "turmeric";
    if (rim < 3.6) return "deep";
    return diamond(x, y, Q, Q, DYES[(((Math.floor(y / Q) % 4) + 4) % 4)]);
  }, undefined, 9, 0.42);
  return { tex: gather(flat, W, 0.72), k };
}

export function bakeMess(g: Geo, papers: PaperDef[], k: number) {
  const W = Math.round(g.ribbon.open * k);
  const H = Math.round((g.compact ? 240 : 440) * k);
  const flat = canvasOf(W * 1.5, H);
  const c = flat.getContext("2d", { willReadFrequently: true })!;
  const r = rng(12);
  c.fillStyle = "#f6f3e6";
  c.fillRect(0, 0, flat.width, H);
  const px = (g.compact ? 15 : 25) * k;
  // paste papers over each other, wrapping at the end so the texture repeats
  for (let i = 0; i < 26; i++) {
    const x = r() * flat.width;
    const y = r() * H;
    const w = flat.width * (0.3 + r() * 0.3);
    const h = px * (1.8 + r() * 1.4);
    const turn = (r() - 0.5) * 0.9;
    const word = SCRAP_WORDS[Math.floor(r() * SCRAP_WORDS.length)];
    for (const dy of [-H, 0, H]) {
      c.save();
      c.translate(x, y + dy);
      c.rotate(turn);
      c.fillStyle = "rgba(20,12,50,.25)";
      c.fillRect(-w / 2 + 2 * k, -h / 2 + 2 * k, w, h);
      c.fillStyle = `rgb(${papers[i % papers.length].rgb})`;
      c.fillRect(-w / 2, -h / 2, w, h);
      c.fillStyle = "#1b2160";
      c.font = `700 ${px}px ${HAND}`;
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText(word, 0, 0);
      c.restore();
    }
  }
  return gather(flat, W, 0.62);
}

/** A cubic from the pocket to the free end, measured so slices can be even. */
export class Curve {
  pts: Pt[] = [];
  at: number[] = [];
  length = 0;
  set(a: Pt, b: Pt, c: Pt, d: Pt) {
    const N = 48;
    this.length = 0;
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      const u = 1 - t;
      const p: Pt = [0, 1].map(
        (q) => u * u * u * a[q] + 3 * u * u * t * b[q] + 3 * u * t * t * c[q] + t * t * t * d[q]
      ) as Pt;
      if (i) this.length += Math.hypot(p[0] - this.pts[i - 1][0], p[1] - this.pts[i - 1][1]);
      this.pts[i] = p;
      this.at[i] = this.length;
    }
  }
  /** position and direction at a distance from the pocket */
  sample(s: number): [number, number, number] {
    const N = this.at.length - 1;
    let i = Math.min(N - 1, Math.max(0, Math.floor((s / (this.length || 1)) * N)));
    while (i > 0 && this.at[i] > s) i--;
    while (i < N - 1 && this.at[i + 1] < s) i++;
    const f = (s - this.at[i]) / (this.at[i + 1] - this.at[i] || 1);
    const [a, b] = [this.pts[i], this.pts[i + 1]];
    const before = this.pts[Math.max(0, i - 1)];
    const after = this.pts[Math.min(N, i + 2)];
    const d0 = Math.atan2(b[1] - before[1], b[0] - before[0]);
    let d1 = Math.atan2(after[1] - a[1], after[0] - a[0]);
    if (d1 - d0 > Math.PI) d1 -= TAU;
    if (d0 - d1 > Math.PI) d1 += TAU;
    return [lerp(a[0], b[0], f), lerp(a[1], b[1], f), lerp(d0, d1, clamp(f))];
  }
}

const hash = (n: number) => {
  const v = Math.sin(n * 127.1) * 43758.5453;
  return v - Math.floor(v);
};

/**
 * `out` is how much cloth has left the pocket, so the pattern is fixed to the cloth and
 * travels with it. `tail` is how far the last end has risen from the pocket.
 */
export function drawRibbon(
  ctx: CanvasRenderingContext2D,
  ratio: number,
  art: Ribbon,
  g: Geo,
  curve: Curve,
  out: number,
  tail: number,
  time: number,
  /** 1 is full quality; slower machines get up to 2, which means half the slices */
  coarse: number
) {
  const { atPocket, open, zone } = g.ribbon;
  const len = curve.length;
  const { clean, mess, k } = art;
  const TW = clean.width;
  const TL = clean.height - 24;
  const ML = mess.height - 24;
  const step = (g.compact ? 6 : Math.max(4, len / 170)) * coarse;
  const cols = g.compact ? 5 : 15;
  const width = (a: number) => {
    const t = clamp(a / (zone * 0.8));
    const spread = t * (2 - t) * 0.6 + t * t * (3 - 2 * t) * 0.4;
    return lerp(atPocket, open, spread) * (1 + 0.17 * Math.sin((out - a) * 0.0125 + time * 0.0018));
  };

  // the outline: a square corner leads, and the last corner trails when it leaves the pocket
  const left: Pt[] = [];
  const right: Pt[] = [];
  for (let a = tail; ; a = Math.min(len, a + (out - a < open * 1.3 ? 6 : 14))) {
    const [x, y, dir] = curve.sample(a);
    const half = width(a) / 2;
    const d = out - a;
    const up = tail > 0 ? a - tail : 1e4;
    const l = Math.min(half, d * 1.25 + half * 0.1 * clamp(d / 20), up * 0.8);
    const r = Math.min(half, d * 0.62 + 1, up * 1.5);
    const nx = -Math.sin(dir);
    const ny = Math.cos(dir);
    left.push([x - nx * l, y - ny * l]);
    right.push([x + nx * r, y + ny * r]);
    if (a >= len) break;
  }
  const outline = (dx: number, dy: number) => {
    ctx.beginPath();
    for (const [x, y] of left) ctx.lineTo(x + dx, y + dy);
    for (let i = right.length - 1; i >= 0; i--) ctx.lineTo(right[i][0] + dx, right[i][1] + dy);
    ctx.closePath();
  };
  ctx.save();
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  // the shadow it throws, soft at the edge
  ctx.lineJoin = "round";
  outline(8, 6);
  ctx.fillStyle = "rgba(14,8,30,.16)";
  ctx.fill();
  for (const [grow, alpha] of [[8, 0.07], [18, 0.05]]) {
    ctx.strokeStyle = `rgba(14,8,30,${alpha})`;
    ctx.lineWidth = grow;
    ctx.stroke();
  }
  outline(0, 0);
  ctx.clip();

  const h = step + 2.6;
  for (let a = len; a > tail - step; a -= step) {
    const [x, y, dir] = curve.sample(Math.max(0, a));
    if (y < -open || y > g.H) continue;
    const w = width(a) + 2;
    const d = out - a;
    const cos = Math.cos(dir + Math.PI / 2);
    const sin = Math.sin(dir + Math.PI / 2);
    ctx.setTransform(ratio * cos, ratio * sin, -ratio * sin, ratio * cos, ratio * x, ratio * y);
    const v = (((d * k) % TL) + TL) % TL;
    if (a >= zone) ctx.drawImage(clean, 0, v, TW, h * k, -w / 2, -h / 2, w, h);
    else {
      const mv = (((d * k) % ML) + ML) % ML;
      for (let c = 0; c < cols; c++) {
        // each band of threads changes over at its own height, the way ikat dye bleeds along the yarn
        const turn = zone * (0.5 + 0.34 * hash(c * 3.7) + 0.1 * Math.sin(d * 0.07 + c * 2.3));
        const some = clamp((turn - a) / 8);
        const strip = (art: HTMLCanvasElement, from: number) =>
          ctx.drawImage(art, (c / cols) * TW, from, TW / cols, h * k, -w / 2 + (c / cols) * w, -h / 2, w / cols + 0.6, h);
        if (some < 1) strip(clean, v);
        if (some > 0) {
          ctx.globalAlpha = some;
          strip(mess, mv);
          ctx.globalAlpha = 1;
        }
      }
    }
    // slow light rolling along the cloth, and the dark where it leaves the pocket
    const roll = Math.sin(d * 0.021 + time * 0.0035) * 0.6 + Math.sin(d * 0.0083 - 1) * 0.5;
    const deep = tail > 0 ? 0 : clamp(1 - a / (zone * 0.22)) * 0.45;
    const dark = Math.max(0, -roll) * 0.3 + deep;
    if (dark < 0.03 && roll < 0.3) continue;
    ctx.fillStyle = dark >= 0.03 ? `rgba(8,6,40,${dark.toFixed(2)})` : `rgba(255,246,224,${(roll * 0.13).toFixed(2)})`;
    ctx.fillRect(-w / 2, -h / 2, w, h);
  }
  ctx.restore();
}

/* ── wall ───────────────────────────────────────────────────── */

const FRINGE = 13;

export class Wall {
  canvas: HTMLCanvasElement;
  private c: CanvasRenderingContext2D;
  done = 0;
  constructor(private g: Geo, private ratio: number) {
    this.canvas = canvasOf(g.W * ratio, (g.shoulder + FRINGE) * ratio);
    this.c = this.canvas.getContext("2d")!;
    this.c.setTransform(ratio, 0, 0, ratio, 0, 0);
  }
  /** Six short jobs, so nothing blocks. Returns false once the cloth is finished. */
  weaveNext(): boolean {
    const { g, c } = this;
    const i = this.done++;
    if (i < 4) {
      // each quarter runs in to the centre line, mirrored, so the two sides meet above his head
      const right = i > 1;
      const { x: mid } = g.arch;
      const half = g.shoulder / 2;
      const top = (i % 2) * half;
      const cell = g.compact ? 2.6 : clamp(g.W / 164, 4.2, 6.4);
      const dye = DYES[i];
      weave(c, { x: right ? mid : 0, y: top, w: right ? g.W - mid : mid + 0.5, h: half + 0.5 }, cell, (a, b) => {
        const d = right ? a * cell : mid - a * cell;
        const y = top + b * cell;
        let out = (d - opening(y, g, cell)) / cell;
        // over the steps, count upwards from the ledge below as well
        if (out > 0 && y < g.arch.base) for (let k = 1; k < 5; k++) out = Math.min(out, Math.max(k, (d - opening(y + k * cell, g, cell)) / cell));
        if (out < 0) return "turmeric";
        // a striped edge follows the opening
        const rim = g.compact ? out * 1.5 : out;
        if (rim < 0.9) return "deep";
        if (rim < 1.9) return "cotton";
        if (rim < 3.8) return "lac";
        if (rim < 4.7) return "deep";
        return diamond(d / cell + 9, b, 24, 24, dye);
      }, undefined, 5 + i, 0.42);
    } else if (i === 4) {
      // calm the plain cloth right behind his head
      const { x: mid } = g.arch;
      c.save();
      c.beginPath();
      const cell = g.compact ? 2.6 : 4.2;
      for (let y = 0; y <= g.shoulder; y += 2) {
        const w = Math.max(0, opening(y, g, cell) - 1.5);
        c.rect(mid - w, y, w * 2, 2.2);
      }
      c.clip();
      c.fillStyle = DYE.turmeric;
      c.fillRect(0, 0, g.W, g.shoulder);
      c.fillStyle = "rgba(150,84,0,.08)";
      for (let x = g.headL; x < g.headR; x += 4) c.fillRect(x, 0, 1.2, g.shoulder);
      c.restore();
    } else if (i === 5) {
      // hem and fringe
      const r = rng(8);
      const y = g.shoulder;
      c.fillStyle = DYE.deep;
      c.fillRect(0, y - 5, g.W, 5);
      c.fillStyle = DYE.cotton;
      c.fillRect(0, y - 3.5, g.W, 2);
      for (let x = 0; x < g.W; x += 3.1) {
        c.fillStyle = r() < 0.2 ? "#e4dcc4" : DYE.cotton;
        c.fillRect(x + r(), y, 1.7, FRINGE * (0.55 + r() * 0.42));
      }
      // it hangs in soft folds even at rest
      for (let x = 0; x < g.W; x += 3) {
        const f = hang(x, g);
        c.fillStyle = shade(f * 0.26, x, g);
        c.fillRect(x, 0, 3, g.shoulder + FRINGE);
      }
    }
    return this.done < 6;
  }
  get ready() {
    return this.done >= 6;
  }

  /**
   * `t` is ms since the cloth was let go. It drops in thin strips, right side first,
   * then bounces on its own weight and the folds die away.
   */
  draw(ctx: CanvasRenderingContext2D, t: number, coarse: number) {
    const { g, ratio, canvas } = this;
    const h = g.shoulder + FRINGE;
    const still = t >= FALL.total;
    if (still) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(canvas, 0, 0);
      return;
    }
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    const sw = Math.round((g.compact ? 4 : 5) * coarse);
    const calm = clamp((t - FALL.lag - FALL.drop) / FALL.settle);
    const loose = Math.pow(1 - calm, 2);
    const amp = (g.compact ? 7 : 12) * loose;
    // the two side edges stay put, so no gap opens at the ends
    const bend = (x: number) => x + clamp(Math.min(x, g.W - x) / 50) * (amp * Math.sin(x * (g.compact ? 0.075 : 0.042) + t * 0.007) + amp * 0.5 * Math.sin(x * 0.019 - t * 0.004));
    for (let x = 0; x < g.W; x += sw) {
      const u = (t - FALL.lag * (1 - x / g.W)) / FALL.drop;
      if (u <= 0) continue;
      const after = (u - 1) * FALL.drop;
      const flutter = (g.compact ? 8 : 15) * loose * Math.sin(x * 0.027 + t * 0.009);
      const y = u < 1 ? -h * (1 - u * u) + flutter * u : 0;
      const over = u < 1 ? 0 : 24 * Math.exp(-after * 0.0085) * Math.sin(after * 0.021) + flutter * loose;
      // whole pixels, or a hairline shows between strips
      const a = Math.round(bend(x) * ratio) / ratio;
      const b = Math.round(bend(x + sw) * ratio) / ratio;
      const w = Math.max(1, b - a);
      ctx.drawImage(canvas, x * ratio, 0, Math.min(sw * ratio, canvas.width - x * ratio), h * ratio, a, y, w, h + over);
      const f = (bend(x + sw) - bend(x)) / sw - 1; // squeezed strips turn away from the light
      if (Math.abs(f) > 0.02) {
        ctx.fillStyle = shade(clamp(f * 0.9, -0.55, 0.65), x, g);
        ctx.fillRect(a, y, w, h + over - FRINGE);
      }
    }
  }

  /** Whisked back up out of sight. `t` runs 0 to LIFT ms. */
  lift(ctx: CanvasRenderingContext2D, t: number) {
    const { g, ratio, canvas } = this;
    const h = g.shoulder + FRINGE;
    const sw = 10;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    for (let x = 0; x < g.W; x += sw) {
      const u = clamp((t - 70 * Math.abs(x / g.W - 0.5) * 2) / (LIFT - 70));
      const y = -h * u * u;
      const f = Math.cos(x * 0.04 + t * 0.012) * u;
      ctx.drawImage(canvas, x * ratio, 0, Math.min(sw * ratio, canvas.width - x * ratio), h * ratio, x, y, sw + 0.6, h);
      ctx.fillStyle = shade(f * 0.4, x, g);
      ctx.fillRect(x, y, sw + 0.6, h - FRINGE);
    }
  }
}
export const LIFT = 350;

/** ms */
export const FALL = { lag: 190, drop: 540, settle: 560, total: 1290 };

const hang = (x: number, g: Geo) => {
  const f = g.compact ? 0.09 : 0.045;
  return Math.sin(x * f + 1) * 0.6 + Math.sin(x * f * 0.43 + 3) * 0.5;
};

/** Light on a fold, below 0 for shadow. On the plain cloth by his face it stays faint and warm, never brown. */
const shade = (f: number, x: number, g: Geo) => {
  const face = x > g.headL - 6 && x < g.headR + 2;
  const a = Math.abs(f) * (f < 0 ? 1 : 0.46) * (face ? 0.34 : 1);
  return `rgba(${f > 0 ? "255,250,235" : face ? "226,120,0" : "8,6,40"},${a.toFixed(3)})`;
};

/** Half the width of the plain opening at a height: steps up to a point over his hair, zigzags down the sides. */
const opening = (y: number, g: Geo, cell: number) => {
  const { tip, base, half } = g.arch;
  if (y < tip) return -1e3;
  const steps = g.compact ? 7 : 5;
  if (y < base) return half * (0.2 + (0.8 * Math.floor(((y - tip) / (base - tip)) * steps + 1)) / steps);
  return half + cell * 1.9 * (1 - Math.abs(((((y - base) / (cell || 1)) % 9) / 4.5) - 1));
};
