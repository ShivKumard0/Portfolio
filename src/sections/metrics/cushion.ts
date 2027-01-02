import type { Sheets } from "./load";
import { CAP, display, type Plan } from "./dropPlan";

/*
 * The number: digits sewn from cotton and stuffed. Those of one bay are joined on a strip, which is drawn
 * again only when a digit changes. Pressed, the strip is lower and wider. A finger pinches it.
 */

type Ctx = CanvasRenderingContext2D;
/** Room over the head of a digit and under its foot, px at full size. */
const OVER = 14;
const UNDER = 14;
/** How much wider a cushion gets for each part of its height that is pressed out of it. */
const SPREAD = 0.3;
const PICTURES: Record<string, string> = { "%": "pc", "₹": "rs" };
/** Widths of the digits at a cap height of 84, as they were cut. */
const WIDE: Record<string, number> = { "0": 80, "1": 48.2, "2": 65.2, "3": 67.3, "4": 74.9, "5": 71.9, "6": 76.1, "7": 64.6, "8": 76.6, "9": 76.1, "%": 103.1, "₹": 68.4, L: 66.5 };
const GAP = 1.2;

export const sheet = (w: number, h: number) => {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
};

interface Glyph {
  img: HTMLCanvasElement;
  shade: HTMLCanvasElement;
  wide: number;
  w: number;
  h: number;
}

/** The characters at the size of this window, each made when it is first needed. */
export class Type {
  private made = new Map<string, Glyph>();
  constructor(
    private sheets: Sheets,
    readonly nk: number,
    private ratio: number,
    private phone: boolean
  ) {}

  of(ch: string): Glyph {
    const has = this.made.get(ch);
    if (has) return has;
    const { nk, ratio, sheets, phone } = this;
    const size = 131.25 * nk;
    const cell = sheets.map.cells[`${phone ? "np" : "n"}_${PICTURES[ch] ?? ch}`];
    const c = sheet(1, 1);
    let g = c.getContext("2d")!;
    g.font = display(size);
    const wide = (WIDE[ch] ?? g.measureText(ch).width / nk) * nk;
    const w = wide + 28 * nk;
    const h = (CAP + OVER + UNDER) * nk;
    c.width = Math.ceil(w * ratio);
    c.height = Math.ceil(h * ratio);
    g = c.getContext("2d")!;
    g.scale(ratio, ratio);
    g.imageSmoothingQuality = "high";
    if (cell && sheets.real) {
      const [x, y, cw, chigh, fx, fy] = cell;
      const s = nk / sheets.map.scale;
      g.drawImage(sheets.img, x, y, cw, chigh, w / 2 - fx * nk, (CAP + OVER) * nk - fy * nk, cw * s, chigh * s);
    } else {
      // Until the cushions are here, or for a character that was never sewn: flat cotton of the same size.
      g.font = display(size);
      g.textAlign = "center";
      const face = g.createLinearGradient(0, OVER * nk, 0, h);
      face.addColorStop(0, "#FBF9F2");
      face.addColorStop(1, "#DAD5C8");
      g.fillStyle = face;
      g.fillText(ch, w / 2, (CAP + OVER) * nk);
    }
    // Its shadow: close under it, and softer further off.
    const half = ratio / 2;
    const shade = sheet((w + 50 * nk) * half, (h + 40 * nk) * half);
    const d = shade.getContext("2d")!;
    for (const [dx, dy, blur, a] of [[13, 7, 5, 0.42], [3, 3, 2, 0.42]]) {
      d.shadowColor = `rgba(4,6,31,${a})`;
      d.shadowBlur = blur * 2 * nk * half;
      d.shadowOffsetX = shade.width * 2 + dx * nk * half;
      d.shadowOffsetY = dy * nk * half;
      d.drawImage(c, -shade.width * 2 + 16 * nk * half, 12 * nk * half, w * half, h * half);
    }
    const glyph = { img: c, shade, wide, w, h };
    this.made.set(ch, glyph);
    return glyph;
  }
}

/** A digit goes down in this time, and comes back up as the next one, a little too far, in this. */
const DOWN = 0.05;
const UP = 0.13;
const LOW = 0.55;
/** Changes that come faster than this are made at once. */
const QUICK = 0.09;

export interface Dent {
  x: number;
  y: number;
  /** 0 to 1. */
  deep: number;
}

export class Cushion {
  /** What it shows, and what it should. */
  private shown = -1;
  private want = -1;
  /** Time since the change began, and since the one before it, s. */
  private t = -1;
  private since = 1;
  /** The digits that are changing. */
  private turning = new Set<number>();
  /** The first digit last shown. Under ten it is this one that goes: a number never begins with 0. */
  private first = "";
  private key = "";
  private strip: HTMLCanvasElement | null = null;
  private shade: HTMLCanvasElement | null = null;
  /** The strip as numbers, for the finger. */
  private cloth: ImageData | null = null;
  private clothOf = "";
  /** Ends of the cloth in the strip, px. */
  private from = 0;
  private to = 0;

  constructor(
    private prefix: string,
    private suffix: string,
    private digits: number
  ) {}

  /** Moves the change of a digit on. Returns whether one is under way. */
  step(dt: number, value: number, still: boolean) {
    this.since += dt;
    if (value !== this.want) {
      const quick = still || this.shown < 0 || this.since < QUICK;
      this.want = value;
      this.since = 0;
      if (quick) {
        this.shown = value;
        this.t = -1;
      } else {
        const was = this.text(this.shown);
        this.turning = new Set([...this.text(value)].map((ch, n) => (was[n] === ch ? -1 : n)));
        if (this.t < 0 || this.t > DOWN) this.t = 0;
      }
      return true;
    }
    if (this.t < 0) return false;
    this.t += dt;
    if (this.t >= DOWN) this.shown = this.want;
    if (this.t >= DOWN + UP) this.t = -1;
    return true;
  }

  /** Height of a digit that is changing, against its own. */
  private get tall() {
    if (this.t < 0) return 1;
    if (this.t < DOWN) return 1 - (1 - LOW) * (this.t / DOWN);
    const u = (this.t - DOWN) / UP;
    return u < 0.6 ? LOW + (1.06 - LOW) * Math.sin((u / 0.6) * (Math.PI / 2)) : 1.06 - 0.06 * ((u - 0.6) / 0.4);
  }

  /** New sizes or new pictures: the strip is made again. */
  forget() {
    this.key = "";
    this.strip = this.shade = this.cloth = null;
  }

  private text(value: number) {
    const text = String(Math.max(0, value));
    if (text.length < this.digits) return (this.first || "0") + text;
    this.first = text[0];
    return text;
  }

  private join(p: Plan, type: Type, ratio: number, alone: number) {
    const text = this.text(this.shown);
    const tall = this.tall;
    const key = `${text}|${tall.toFixed(3)}|${alone.toFixed(3)}`;
    if (key === this.key && this.strip) return;
    this.key = key;
    const nk = type.nk;
    const h = (CAP + OVER + UNDER) * nk;
    this.strip ??= sheet(p.w * ratio, h * ratio);
    this.shade ??= sheet((p.w * ratio) / 2, ((h + 40 * nk) * ratio) / 2);
    const c = this.strip.getContext("2d")!;
    const d = this.shade.getContext("2d")!;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, this.strip.width, this.strip.height);
    d.setTransform(1, 0, 0, 1, 0, 0);
    d.clearRect(0, 0, this.shade.width, this.shade.height);
    c.scale(ratio, ratio);
    d.scale(ratio / 2, ratio / 2);
    const chars = [
      ...[...this.prefix].map((ch) => ({ ch, room: 1, digit: -1 })),
      // One digit alone stands in the middle, and what is beside it closes up.
      ...[...text].map((ch, n) => ({ ch, room: this.digits > 1 && !n ? 1 - alone : 1, digit: n })),
      ...[...this.suffix].map((ch) => ({ ch, room: 1, digit: -1 })),
    ];
    const gap = GAP * nk;
    const all = chars.reduce((sum, { ch, room }) => sum + (type.of(ch).wide + gap) * room, 0);
    let x = (p.w - all) / 2;
    this.from = x;
    this.to = x + all;
    const foot = (CAP + OVER) * nk;
    for (const { ch, room, digit } of chars) {
      const g = type.of(ch);
      const mid = x + ((g.wide + gap) * room) / 2;
      x += (g.wide + gap) * room;
      if (room <= 0) continue;
      const sy = this.t >= 0 && this.turning.has(digit) ? tall : 1;
      const sx = (1 + (1 - sy) * SPREAD) * (0.5 + 0.5 * room);
      c.globalAlpha = d.globalAlpha = room ** 2;
      c.drawImage(g.img, mid - (g.w / 2) * sx, foot - foot * sy, g.w * sx, g.h * sy);
      const sh = (g.h + 40 * nk) * sy;
      d.drawImage(g.shade, mid - (g.w / 2 + 16 * nk) * sx, foot - foot * sy, (g.w + 50 * nk) * sx, sh);
    }
    c.globalAlpha = d.globalAlpha = 1;
    // The plank's shade on their heads, and the dark of the floor at their feet.
    c.globalCompositeOperation = "source-atop";
    const head = c.createLinearGradient(0, (OVER - 4) * nk, 0, (OVER + 20) * nk);
    head.addColorStop(0, "rgba(6,7,40,.46)");
    head.addColorStop(0.3, "rgba(6,7,40,.12)");
    head.addColorStop(1, "rgba(6,7,40,0)");
    c.fillStyle = head;
    c.fillRect(0, 0, p.w, (OVER + 20) * nk);
    const low = c.createLinearGradient(0, foot - 13 * nk, 0, foot + 2 * nk);
    low.addColorStop(0, "rgba(8,9,50,0)");
    low.addColorStop(1, "rgba(8,9,50,.30)");
    c.fillStyle = low;
    c.fillRect(0, foot - 13 * nk, p.w, 30 * nk);
    c.globalCompositeOperation = "source-over";
  }

  draw(c: Ctx, p: Plan, type: Type, ratio: number, alone: number, tall: number, dent: Dent) {
    this.join(p, type, ratio, alone);
    const nk = type.nk;
    const sy = tall / p.figure.cap;
    const sx = 1 + SPREAD * (1 - sy);
    const head = (CAP + OVER) * nk * sy;
    const h = (CAP + OVER + UNDER) * nk;
    const left = (p.w - p.w * sx) / 2;
    c.drawImage(this.shade!, left, p.figure.base - head, p.w * sx, (h + 40 * nk) * sy);
    const strip = dent.deep > 0 ? this.pinch(p, nk, ratio, sx, sy, dent) : this.strip!;
    c.drawImage(strip, left, p.figure.base - head, p.w * sx, h * sy);
  }

  /**
   * The cloth with a finger in it. Worked out point by point on a small patch: the cloth is drawn in and down
   * toward the finger, the near wall of the hollow turns from the lamp and the far wall toward it.
   */
  private pinch(p: Plan, nk: number, ratio: number, sx: number, sy: number, dent: Dent) {
    const src = this.strip!;
    if (!this.cloth || this.clothOf !== this.key) {
      reader.width = src.width;
      reader.height = src.height;
      const r = reader.getContext("2d", { willReadFrequently: true })!;
      r.clearRect(0, 0, src.width, src.height);
      r.drawImage(src, 0, 0);
      this.cloth = r.getImageData(0, 0, src.width, src.height);
      this.clothOf = this.key;
    }
    if (bent.width !== src.width || bent.height !== src.height) {
      bent.width = src.width;
      bent.height = src.height;
    }
    const c = bent.getContext("2d")!;
    c.globalCompositeOperation = "copy";
    c.drawImage(src, 0, 0);
    c.globalCompositeOperation = "source-over";

    const { data, width, height } = this.cloth;
    const unit = p.q * ratio;
    const foot = (CAP + OVER) * nk * ratio;
    const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
    const solid = (x: number, y: number) => data[(clamp(y | 0, 0, height - 1) * width + clamp(x | 0, 0, width - 1)) * 4 + 3] / 255;
    const fx = (p.w / 2 + (dent.x - p.w / 2) / sx) * ratio;
    const fy = clamp(foot - ((p.figure.base - dent.y) / sy) * ratio, (OVER + 20) * nk * ratio, foot - 18 * nk * ratio);
    // A finger beside the cloth or in the hole of a zero sinks into the nearest full part.
    let [cx, cy, best] = [fx, fy, -1e9];
    for (let b = -3; b <= 3; b++)
      for (let a = -9; a <= 9; a++) {
        const [x, y] = [clamp(fx, this.from * ratio, this.to * ratio) + a * 4 * unit, fy + b * 5 * unit];
        if (y < (OVER + 14) * nk * ratio || y > foot - 12 * nk * ratio) continue;
        const e = 6 * unit;
        const full = solid(x, y) * 2 + solid(x - e, y) + solid(x + e, y) + solid(x, y - e) + solid(x, y + e);
        const score = full - Math.hypot(x - fx, y - fy) / (9 * unit);
        if (score > best) [cx, cy, best] = [x, y, score];
      }

    // A narrow digit has less to give, so a finger goes less deep into it.
    let give = 0;
    for (let a = -40; a <= 40; a += 2) give += solid(cx + a * unit, cy) * 2;
    const far = Math.ceil(38 * unit);
    const wide = 12.5 * unit;
    const left = Math.round(cx) - far;
    const top = Math.round(cy) - far;
    const patch = c.createImageData(far * 2, far * 2);
    const out = patch.data;
    const deep = dent.deep * clamp(give / 46, 0.45, 1);
    for (let j = 0; j < far * 2; j++)
      for (let i = 0; i < far * 2; i++) {
        const dx = left + i - cx;
        const dy = top + j - cy;
        const r2 = (dx * dx + dy * dy) / (wide * wide);
        const g = Math.exp(-r2 / 2);
        const pull = 1 + 0.8 * deep * g;
        const x = cx + dx * pull;
        const y = cy + dy * pull - 8 * unit * deep * g;
        const x0 = Math.floor(x);
        const y0 = Math.floor(y);
        if (x0 < 0 || y0 < 0 || x0 >= width - 1 || y0 >= height - 1) continue;
        const u = x - x0;
        const v = y - y0;
        const at = (y0 * width + x0) * 4;
        const [wa, wb, wc, wd] = [(1 - u) * (1 - v), u * (1 - v), (1 - u) * v, u * v];
        const to = (j * far * 2 + i) * 4;
        // Folds run out from the finger, faint and uneven.
        const r = Math.sqrt(r2);
        const turn = Math.atan2(dy, dx);
        const fold = Math.sin(turn * 7 + 1.3 * Math.sin(turn * 2 + 0.6)) * Math.exp(-((r - 1.45) ** 2) * 3.2) * 0.1;
        const wall = (g * (dx * 0.62 + dy * 0.7)) / wide;
        const light = Math.max(0.34, 1 + deep * (wall * (wall > 0 ? 0.3 : 0.78) + fold - 0.24 * g * g));
        // The dark of a hollow in white cloth is blue, from the indigo round it.
        const cool = light < 1 ? light ** 0.62 : light;
        const a4 = data[at + 3] * wa + data[at + 7] * wb + data[at + width * 4 + 3] * wc + data[at + width * 4 + 7] * wd;
        if (a4 < 1) continue;
        for (let n = 0; n < 3; n++) {
          // Weighted by how solid each point is, so the edge of the cloth does not go dark.
          const sum =
            (data[at + n] * data[at + 3] * wa +
              data[at + 4 + n] * data[at + 7] * wb +
              data[at + width * 4 + n] * data[at + width * 4 + 3] * wc +
              data[at + width * 4 + 4 + n] * data[at + width * 4 + 7] * wd) / a4;
          out[to + n] = sum * (n === 2 ? cool : n ? light * 1.02 : light);
        }
        out[to + 3] = a4;
      }
    c.putImageData(patch, left, top);
    return bent;
  }
}

/** One sheet for every pinched strip: only one is drawn at a time. And one to read the cloth from. */
const bent = sheet(1, 1);
const reader = sheet(1, 1);
