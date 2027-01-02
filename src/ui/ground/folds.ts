import { rng } from "../weave";
import { Air, Room, clamp, covers, inView, ink, mod, sheet } from "./kit";

/*
 * Finished cloth, hanging in folds. The folds are baked into one strip, one pixel high. Each row of a
 * small canvas is that strip, pushed sideways, and the browser enlarges it smoothly.
 */
export interface FoldPlan {
  cloth: "indigo" | "lac" | "cotton";
  /** On a phone only. */
  phone?: boolean;
  /** Strength, 1 as designed. */
  k?: number;
  /** How far a fast scroll blows the folds sideways, px, on a desktop and on a phone. */
  bow: [number, number];
  /** Cloth that takes a second colour once, from the top down. */
  vat?: number[];
  /** A thing that no fold comes near. */
  clear?: string;
}

const CLOTH = {
  indigo: { light: [98, 109, 192], shade: [8, 10, 44], kl: 0.36, ks: 0.56, calm: 0.45 },
  // Light cloth hangs too, where there are no margins to show that it moves. Words on it keep 4.5 to 1.
  cotton: { light: [255, 255, 255], shade: [122, 138, 208], kl: 0.6, ks: 0.34, calm: 0.42 },
  lac: { light: [190, 104, 134], shade: [40, 4, 20], kl: 0.34, ks: 0.58, calm: 0.45 },
};
const SX = 4;
const SY = 8;
const WIDTHS = [110, 160, 210, 260, 140];
const PHONE = [70, 110, 150, 90];

function bake(widths: number[], light: number[], shade: number[], kl: number, ks: number, length: number) {
  const repeat = widths.reduce((a, b) => a + b);
  const strip = new Uint32Array(length + repeat);
  let x = 0;
  for (let i = 0; x < strip.length; i++) {
    const w = widths[i % widths.length];
    for (let q = 0; q < w && x < strip.length; q++) {
      const u = q / w;
      const t = (u - 0.22) / 0.78;
      const v = u < 0.22 ? Math.sin((u / 0.22) * Math.PI) : -(Math.sin(t * Math.PI) ** 0.8) * (1 - 0.5 * t);
      strip[x++] = v > 0 ? ink(light, v * kl) : ink(shade, -v * ks || 0);
    }
  }
  return strip;
}

export class Folds {
  canvas: HTMLCanvasElement;
  private cols = 0;
  private rows = 0;
  private r0 = -1;
  private R = 0;
  private repeat = 880;
  private strip = new Uint32Array(0);
  private second?: Uint32Array;
  private full = 1;
  private mask = new Uint8Array(0);
  /** How open the ground is, 0 at anything that stands there: only there the wet dye is bright. */
  private open = new Uint8Array(0);
  private edge = new Float32Array(0);
  private across = new Int32Array(0);
  private image?: ImageData;
  private px: Uint32Array = new Uint32Array(0);
  private painted = "";
  private view: number[] = [];
  private W = 0;
  dyed = -1e6;
  /** Folds pushed along by something other than the page, px. */
  slide = 0;
  /** 1 open, less when the cloth is gathered. */
  tight = 1;
  /** A gust, on top of what the page stirs up, px. */
  gust = 0;

  constructor(host: HTMLElement, private plan: FoldPlan) {
    this.canvas = sheet(host, "");
  }

  /** `right` is where the cloth ends, when something solid covers the rest. */
  fit({ W, H, phone, things }: Room, right = W) {
    const { plan } = this;
    const c = CLOTH[plan.cloth];
    const k = plan.k ?? 1;
    const widths = phone ? PHONE : WIDTHS;
    this.W = W;
    this.repeat = widths.reduce((a, b) => a + b);
    const long = Math.ceil(plan.cloth === "lac" ? W / 0.44 : W) + SX * 2;
    this.strip = bake(widths, c.light, c.shade, c.kl * k, c.ks * k, long);
    this.full = 255 * c.kl * k;
    this.second = plan.vat && bake(widths, plan.vat, c.shade, c.kl * 1.35, c.ks, long);
    const cols = (this.cols = plan.phone && !phone ? 0 : Math.ceil(right / SX));
    const rows = (this.rows = Math.ceil(H / SY));
    this.across = new Int32Array(cols);
    const r = rng(5);
    // Each bundle of threads takes the second colour in its own time, over half a window of scrolling.
    let pull = 0;
    this.edge = Float32Array.from({ length: cols }, (_, q) => {
      if (!(q % 5)) pull = (r() * 2 - 1) * 110;
      return pull + (r() * 2 - 1) * 14 + 70 * Math.sin(q / 23);
    });

    // Softer behind words, a little softer behind the pieces.
    const mask = (this.mask = new Uint8Array(cols * rows).fill(255));
    const open = (this.open = new Uint8Array(plan.vat ? cols * rows : 0).fill(255));
    const soften = (x: number, y: number, w: number, h: number, least: number, edge: number, mask: Uint8Array) => {
      for (let j = Math.max(0, Math.floor((y - edge) / SY)); j < Math.min(rows, (y + h + edge) / SY); j++)
        for (let q = Math.max(0, Math.floor((x - edge) / SX)); q < Math.min(cols, (x + w + edge) / SX); q++) {
          const X = q * SX;
          const Y = j * SY;
          const out = Math.hypot(Math.max(0, x - X, X - x - w), Math.max(0, y - Y, Y - y - h));
          const v = 255 * (least + (1 - least) * clamp(out / edge));
          const i = j * cols + q;
          if (v < mask[i]) mask[i] = v;
        }
    };
    for (const t of things) {
      if (t.text) soften(t.x, t.y, t.w, t.h, plan.phone ? 0.2 : c.calm, phone ? 24 : 40, mask);
      else if (plan.clear) soften(t.x - 24, t.y - 24, t.w + 48, t.h + 48, t.w > 300 ? 0 : c.calm, 40, mask);
      else soften(t.x, t.y, t.w, t.h, t.w > 300 ? 0.8 : c.calm, 32, mask);
      if (plan.vat) soften(t.x - 40, t.y - 40, t.w + 80, t.h + 80, 0, phone ? 20 : 36, open);
    }
    Object.assign(this.canvas.style, { width: `${cols * SX}px` });
    this.r0 = -1;
  }

  /** How far the strip is pushed along at this height. */
  private shift = (_Y: number) => 0;

  /** 0 to 1: how much light the cloth catches here. Dust is seen where it passes through it. */
  shine(x: number, Y: number) {
    const v = this.strip[Math.round(Math.max(0, x) / this.tight) + this.shift(Y)];
    return (v & 255) > 60 ? (v >>> 24) / this.full : 0;
  }

  /** Out of `turn` it is only drawn if the page has run past what is there. */
  draw(top: number, air: Air, phone: boolean, turn: boolean) {
    const { cols, rows, plan, repeat, across } = this;
    if (!cols || !rows || (!turn && this.canvas.width && covers(this.view, top, air))) return;
    const R = Math.min(rows, Math.ceil((air.vh + 320) / SY));
    const r0 = R === rows ? 0 : Math.max(0, Math.min(rows - R, Math.floor(((air.y + air.lead - top) / SY - 10) / 20) * 20));
    const bow = 6 + this.gust + air.blow * plan.bow[phone ? 1 : 0];
    // Light sections that follow on one another are one cloth, so its folds run on across the seam.
    const down = plan.phone ? top : 0;
    const slide = this.slide + (air.alive ? (air.y - top + down) * 0.2 : 0);
    const view = (this.view = inView(top, air));
    const key = `${view} ${bow.toFixed(1)} ${air.wave.toFixed(2)} ${Math.round(slide)} ${this.tight.toFixed(3)} ${this.second ? Math.round(Math.min(this.dyed, 1e5)) : 0}`;
    const fresh = r0 !== this.r0 || R !== this.R || !this.canvas.width;
    if (!fresh && key === this.painted) return;
    this.painted = key;
    const ctx = this.canvas.getContext("2d")!;
    if (this.canvas.width !== cols || this.canvas.height !== R) {
      this.canvas.width = cols;
      this.canvas.height = R;
      this.canvas.style.height = `${R * SY}px`;
      this.image = undefined;
    }
    if (!this.image) {
      this.image = ctx.createImageData(cols, R);
      this.px = new Uint32Array(this.image.data.buffer);
    }
    if (fresh) {
      this.r0 = r0;
      this.R = R;
      this.canvas.style.transform = `translateY(${r0 * SY}px)`;
    }
    // Gathered cloth shows more of itself in the same width, spread from the middle.
    const left = this.W / 2 - this.W / 2 / this.tight;
    for (let q = 0; q < cols; q++) across[q] = Math.round((q * SX) / this.tight);
    const { wave } = air;
    this.shift = (y) => {
      const Y = y + down;
      return Math.round(mod(left + slide + Y * 0.04 + bow * Math.sin(Y / 190 - wave) + 0.3 * bow * Math.sin(Y / 61 - wave * 1.7), repeat));
    };
    const { px, strip, second, open, mask, edge } = this;
    const lo = Math.max(0, Math.floor(view[0] / SY) - r0);
    const hi = Math.min(R, Math.ceil(view[1] / SY) - r0);
    for (let j = lo, i = lo * cols; j < hi; j++) {
      const Y = (r0 + j) * SY;
      const o = this.shift(Y);
      let m = (r0 + j) * cols;
      const front = second ? this.dyed - Y : 0;
      // Most rows are all of one colour.
      const plain = front > 290 ? second! : front < -190 || !second ? strip : undefined;
      for (let q = 0; q < cols; q++, i++, m++) {
        const v = (plain ?? (edge[q] < front ? second! : strip))[across[q] + o];
        let a = ((v >>> 24) * mask[m]) >> 8;
        // Where the dye is just sinking in, the light side shines and the shade is thin. Never behind words.
        if (!plain && edge[q] < front && front - edge[q] < 70) a *= 1 + ((v & 255) > 60 ? 0.0027 : -0.0016) * open[m];
        px[i] = (a << 24) | (v & 0xffffff);
      }
    }
    if (fresh) ctx.putImageData(this.image, 0, 0);
    else if (hi > lo) ctx.putImageData(this.image, 0, 0, 0, lo, cols, hi - lo);
  }

  /** Draws all of it again, whatever was there. */
  again() {
    this.r0 = -1;
    this.painted = "";
  }

  release() {
    // Asked of every far section in every frame, and each write would make the browser work out styles again.
    if (!this.canvas.width) return;
    this.canvas.width = this.canvas.height = 0;
    this.image = undefined;
    this.px = new Uint32Array(0);
    this.r0 = -1;
  }
}
