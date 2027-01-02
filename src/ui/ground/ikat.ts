import { KEEP } from "../revive";
import { Dye, rng } from "../weave";
import { Air, Box, Room, dye, ink, rgb, sheet } from "./kit";

/*
 * Cloth still on the loom: tie-dyed warp. One canvas pixel is one thread, one knot long. The diamonds
 * stand in one pale tone, drawn once for a section. In the margin where the red thread does not hang there is
 * one column of dyed diamonds, and beside the heading one row, each on a small sheet of its own: scrolling pulls
 * their threads out of line, and so does the cursor. Every diamond is whole. One that has no room is left out.
 */
export interface IkatPlan {
  a: Dye;
  b: Dye;
  /** Strength of the dye, and on a phone if it has to work harder there. */
  k: number;
  kPhone?: number;
  /** Where dyed diamonds stand: the margin and beside the heading, or only the margin with nothing at all behind the words. */
  open: "edge" | "bare" | "none";
  rag: number;
  /** A pale diamond half the size, always or on a phone. */
  small?: boolean | "phone";
  /** The row by the heading goes across the whole strip, and takes its dye diamond by diamond behind the shuttle. */
  pass?: boolean;
}

/** Whole diamonds of one size, the two dyes in turn, side by side or one under the other. */
interface Patch {
  canvas: HTMLCanvasElement;
  image?: ImageData;
  px: Uint32Array;
  knots: Uint8Array;
  /** Knots before it repeats, and in all. */
  long: number;
  all: number;
  /** Its first thread and how many, and its first knot from the top of the section. */
  q0: number;
  n: number;
  from: number;
  /** Threads in one diamond. */
  P: number;
  /** How much of a pull it takes. Small diamonds would be torn by a big one. */
  give: number;
  column: boolean;
  r0: number;
  key: string;
}

const TONE = ink(rgb("#e6ebf8"), 1);
/** Nothing dyed comes nearer to words than this, px. */
const SIDE = 24;
/** Room above and below for threads that are pulled out of line, px. */
const PULL = 40;
/** How long one diamond takes to fill with dye behind the shuttle, s. */
const SOAK = 0.26;

/**
 * Two dyed diamonds of `P` threads by `tall` knots, side by side or one under the other, `pitch` knots apart.
 * 1 and 2 are the dyes, 3 the heart, 0 bare cloth.
 */
function dyedOf(P: number, tall: number, pitch: number, column: boolean) {
  const [wide, long] = column ? [P, 2 * pitch] : [2 * P, pitch];
  const knots = new Uint8Array(wide * long);
  for (let i = 0; i < wide; i++)
    for (let j = 0; j < long; j++) {
      const s = Math.abs((i % P) - P / 2 + 0.5) / (P / 2) + Math.abs((j % pitch) - pitch / 2 + 0.5) / (tall / 2);
      const dye = (column ? j < pitch : i < P) ? 1 : 2;
      knots[i * long + j] = s < 0.24 ? 3 : s < 0.4 ? 0 : s < 0.98 ? dye : 0;
    }
  return { knots, long };
}
const empty = (c: HTMLCanvasElement) => void (c.width = c.height = 0);

export class Ikat {
  private CW = 3;
  private CH = 2;
  /** Threads in the whole section. */
  private C = 0;
  private phone = false;
  /** Sheets of the last layout, to be used again. */
  private spare: HTMLCanvasElement[] = [];
  private lean: Int16Array = new Int16Array(0);
  private slack: Float32Array = new Float32Array(0);
  private pale: HTMLCanvasElement;
  /** Pale diamonds: where the middle is and how far it reaches, in threads and knots, and from where to where it has tone. */
  private rings: number[][] = [];
  private palePainted = false;
  private patches: Patch[] = [];
  private faded = 0;
  /** How far across the dye has come behind the shuttle, px. Never goes back. */
  dyed = -1e6;
  /** How full each diamond of the row by the heading is, 0 to 1, and where the shuttle has passed it. */
  private soaked: number[] = [];
  private ends: number[] = [];
  /** The cursor on the column: where, px from the left, and how far it pulls the threads there, px. */
  hand = { x: 0, pull: 0 };
  /** The column, px from the left and its width. */
  column?: [x: number, w: number];
  /** Something is drawn. */
  there = false;

  constructor(private host: HTMLElement, private plan: IkatPlan) {
    this.pale = sheet(host, "image-rendering:pixelated");
  }

  /** `free` is the margin without the red thread. `foot` is kept clear for the woven border, px. */
  fit(room: Room, free: -1 | 1, foot: number) {
    const { W, H, L, R, phone, things, title: head } = room;
    const { plan } = this;
    this.phone = phone;
    this.spare = this.patches.map((p) => p.canvas);
    this.patches = [];
    const dpr = window.devicePixelRatio || 1;
    const CW = (this.CW = Math.round(3 * dpr) / dpr);
    const CH = (this.CH = Math.max(1, Math.round(2 * dpr)) / dpr);
    const C = (this.C = Math.floor(W / CW));

    const r = rng(7);
    this.lean = new Int16Array(C);
    this.slack = new Float32Array(C);
    let d = 0;
    for (let q = 0; q < C; q++) {
      d = d * 0.55 + (r() + r() + r() - 1.5);
      this.lean[q] = Math.round((d * 3.2 * plan.rag) / CH);
      this.slack[q] = (r() * 2 - 1) * 0.7 + Math.sin(q * 0.05) * 0.5;
    }
    this.column = undefined;
    this.ends = [];
    /** Where no pale diamond may reach, px. */
    const taken: Box[] = [];
    if (plan.open !== "none") this.dye(room, free, foot, taken);
    this.spare.forEach((c) => c.remove());

    const was = `${this.rings}`;
    this.rings = [];
    this.pales(room, free, foot, taken);
    // While a question folds open the section grows in every frame, and its diamonds stay as they are.
    if (was !== `${this.rings}`) this.palePainted = false;
  }

  /** Where the pale ones stand. */
  private pales({ W, H, L, R, phone }: Room, free: -1 | 1, foot: number, taken: Box[]) {
    const { plan, CW, CH } = this;
    // On a phone everything is behind words, so there the soft folds have it to themselves.
    if (phone && plan.open !== "none") return;
    const fits = (x: number, y: number, w: number, h: number) =>
      x >= 0 && x + w <= W && y >= 4 && y + h <= H - foot - 4 && !taken.some((t) => x < t.x + t.w && x + w > t.x && y < t.y + t.h && y + h > t.y);
    const ring = (x: number, y: number, w: number, h: number, from: number, to: number) => {
      // The threads lean a little, so it is taller than it is drawn.
      const [dx, dy] = [(w / 2) * to, (h / 2) * to + 8];
      if (fits(x - dx, y - dy, 2 * dx, 2 * dy)) this.rings.push([x / CW, y / CH, w / 2 / CW, h / 2 / CH, from, to]);
    };
    if (plan.open === "bare") {
      // Nothing at all behind a plain list. Behind the thread a column as wide as the dyed one across the page.
      const w = Math.min(W >= 1600 ? 150 : 112, L - SIDE - 16);
      if (L < 90) return;
      const pitch = w * 1.5;
      const count = Math.floor((H - foot - 40) / pitch);
      const x = free > 0 ? L / 2 : R + (W - R) / 2;
      const y = (H - foot - count * pitch) / 2;
      for (let i = 0; i < count; i++) ring(x, y + (i + 0.5) * pitch, w / 0.8, (w * 1.16) / 0.8, 0.36, 0.8);
      return;
    }
    // As many across as fill the window, so that none is cut by its edge. Counted from the top, so that a question
    // that is opened lower down leaves them where they are.
    const small = plan.small === true || (plan.small && phone);
    const P0 = (phone ? 162 : 240) * (small ? (phone ? 2 / 3 : 0.6) : 1);
    const across = Math.max(1, Math.round(W / P0));
    const P = W / across;
    const Q = small ? 128 : 256;
    for (let y = 0; y <= H; y += Q)
      for (let i = 0; i <= across; i++) {
        ring((i + 0.5) * P, y + Q / 2, P, Q, 0.36, 0.8);
        ring(i * P, y, P, Q, 0.28, 0.58);
      }
  }

  /** The dyed diamonds: in the free margin, and beside the heading. */
  private dye({ W, H, L, R, phone, things, title: head }: Room, free: -1 | 1, foot: number, taken: Box[]) {
    const { plan, CW, CH, C } = this;
    const lay = (x: number, y: number, count: number, w: number, tall: number, pitch: number, column: boolean) => {
      const P = Math.max(6, 2 * Math.round(w / CW / 2));
      const step = Math.round(pitch / CH);
      const q0 = Math.max(0, Math.round(x / CW));
      const n = Math.min(C - q0, column ? P : count * P);
      const canvas = this.spare.shift() ?? sheet(this.host, "image-rendering:pixelated");
      Object.assign(canvas.style, { left: `${q0 * CW}px`, width: `${n * CW}px` });
      this.patches.push({
        canvas, px: new Uint32Array(0), ...dyedOf(P, tall / CH, step, column), all: (column ? count : 1) * step,
        q0, n, from: Math.round(y / CH), P, give: Math.min(1, tall / 230), column, r0: -1, key: "",
      });
      return P * CW;
    };

    // The margin.
    const wide = Math.min(W >= 1600 ? 150 : 112, L - SIDE - 16);
    if (!phone && !plan.pass && L >= 90) {
      const tall = wide * 1.16;
      const gap = Math.max(18, tall * 0.2);
      const room = H - foot - 2 * 30;
      const count = Math.floor((room + gap) / (tall + gap));
      if (count > 0) {
        const pitch = count > 1 ? Math.min(tall * 1.5, tall + (room - count * tall) / (count - 1)) : tall + gap;
        const x = free < 0 ? (L - wide) / 2 : R + (W - R - wide) / 2;
        lay(x, 30 - (pitch - tall) / 2, count, wide, tall, pitch, true);
        this.column = [x, wide];
        // No pale tone beside them, or each would seem to stand in pieces of another.
        taken.push({ x: x - 12, y: 0, w: wide + 24, h: H });
      }
    }

    // Beside the heading.
    if (!head || plan.open === "bare") return;
    const air = phone ? 12 : SIDE + 8;
    const low = head.y + head.h;
    const from = head.x + head.w + air;
    const beside = things.filter((t) => t.x > head.x + head.w && t.y < low && t.y + t.h > head.y);
    const to = Math.min(phone ? W - 8 : R, ...beside.map((t) => t.x - SIDE));
    if (to - from < (phone ? 72 : 90)) return;
    const over = things.filter((t) => t.x < to && t.x + t.w > from);
    const top = Math.max(8, head.y - (phone ? 14 : 30), ...over.filter((t) => t.y + t.h <= head.y + 4).map((t) => t.y + t.h + 10));
    const end = Math.min(H - foot - 6, low + (phone ? 14 : 30), ...over.filter((t) => t.y >= low - 4).map((t) => t.y - 12));
    let tall = Math.min(150, end - top);
    if (tall < 40) return;
    // A row of small ones belongs to the heading. Two or three big ones would stand there as something of their own.
    if (!phone) tall = Math.min(tall, Math.max(64, (to - from) / 4 / 0.87));
    const count = Math.floor((to - from) / (tall * 0.86));
    // One or two alone look like something that was forgotten there.
    if (count < (phone ? 1 : 3)) return;
    const w = Math.min((to - from) / count, tall * 0.98);
    const x = to - count * w;
    const y = (top + end - tall) / 2;
    const made = lay(x, y, count, w, tall, tall, false);
    taken.push({ x: x - 10, y: y - 10, w: count * made + 20, h: tall + 20 });
    if (plan.pass) {
      this.ends = Array.from({ length: count }, (_, n) => x + (n + 0.8) * made);
      if (this.soaked.length !== count) this.soaked = this.ends.map(() => 0);
    }
  }

  /** Lets the dye run into the diamonds that the shuttle has gone by. `dt` 0 fills them at once. True while one is filling. */
  soak(dt: number) {
    let busy = false;
    this.ends.forEach((x, n) => {
      const is = this.soaked[n];
      if (is >= 1 || this.dyed < x) return;
      this.soaked[n] = dt ? Math.min(1, is + dt / SOAK) : 1;
      busy ||= this.soaked[n] < 1;
    });
    return busy;
  }

  /** The pale ones: once, and then the browser only moves them along. */
  private tone() {
    this.palePainted = true;
    const { C, CW, CH, lean, pale } = this;
    if (!this.rings.length) return empty(pale);
    const rows = Math.ceil(Math.max(...this.rings.map(([, y, , h, , to]) => y + h * to)) + 8 / CH);
    const image = new ImageData(C, rows);
    const px = new Uint32Array(image.data.buffer);
    for (const [x, y, w, h, from, to] of this.rings) {
      const last = Math.min(C, Math.ceil(x + w * to));
      for (let q = Math.max(0, Math.floor(x - w * to)); q < last; q++) {
        const a = Math.abs(q + 0.5 - x) / w;
        const out = (to - a) * h;
        if (out <= 0) continue;
        const inn = (from - a) * h;
        const mid = y - lean[q];
        const end = Math.min(rows, Math.round(mid + out));
        for (let j = Math.max(0, Math.round(mid - out)); j < end; j++) if (Math.abs(j + 0.5 - mid) >= inn) px[j * C + q] = TONE;
      }
    }
    pale.width = C;
    pale.height = rows;
    Object.assign(pale.style, { width: `${C * CW}px`, height: `${rows * CH}px` });
    pale.getContext("2d", KEEP)!.putImageData(image, 0, 0);
  }

  /** Out of `turn` only what has come into the window is drawn. */
  draw(top: number, air: Air, turn: boolean) {
    if (!this.C) return;
    this.there = true;
    if (!this.palePainted) this.tone();
    const { CW, CH, plan, lean, slack } = this;
    const slip = Math.abs(air.slip) < 0.5 ? 0 : Math.round(air.slip) / CH;
    const faded = Math.round(air.rush * 6) / 20;
    if (faded !== this.faded) {
      this.faded = faded;
      this.patches.forEach((p) => (p.canvas.style.opacity = String(1 - faded)));
    }
    const { x: hx, pull } = this.hand;
    for (const p of this.patches) {
      const pad = Math.ceil(PULL / CH);
      const all = p.all + 2 * pad;
      const first = p.from - pad;
      // No taller than the window and a little more; it moves along in steps, and is drawn anew in the same frame.
      const step = Math.ceil(160 / CH);
      const R = Math.min(all, Math.ceil((air.vh + 320) / CH));
      const r0 = first + (R === all ? 0 : Math.max(0, Math.min(all - R, Math.floor(((air.y + air.lead - top) / CH - first - step / 2) / step) * step)));
      if (top + (r0 + R) * CH < air.y - 60 || top + r0 * CH > air.y + air.vh + 120) continue;
      const moved = r0 !== p.r0 || !p.image || p.image.height !== R;
      if (!moved && !turn) continue;
      const tug = p.column ? pull : 0;
      const key = `${slip} ${p.column ? "" : this.soaked.map((v) => v.toFixed(2))} ${tug.toFixed(1)} ${tug && hx.toFixed(0)}`;
      if (!moved && key === p.key) continue;
      p.key = key;
      if (!p.image || p.image.height !== R || p.canvas.width !== p.n) {
        p.canvas.width = p.n;
        p.canvas.height = R;
        p.canvas.style.height = `${R * CH}px`;
        p.image = new ImageData(p.n, R);
        p.px = new Uint32Array(p.image.data.buffer);
      }
      if (r0 !== p.r0) p.canvas.style.transform = `translateY(${r0 * CH}px)`;
      p.r0 = r0;
      const k = (this.phone && plan.kPhone) || plan.k;
      const full = [0, ink(dye(plan.a), k), ink(dye(plan.b), k), ink(rgb("#ffc63d"), k * 0.85)];
      const plain = [0, TONE, TONE, 0];
      const { px, n, long, knots, P } = p;
      const wide = knots.length / long;
      for (let t = 0; t < n; t++) {
        const q = p.q0 + t;
        const col = (t % wide) * long;
        // Under the cursor the threads are dragged along, each its own way.
        const drag = tug ? (tug / CH) * Math.exp(-(((q * CW - hx) / 44) ** 2)) * (0.72 + 0.28 * slack[q]) : 0;
        const o = r0 - p.from + Math.round(lean[q] * p.give * 0.6 + slack[q] * slip * p.give - drag);
        // It fills from the foot up, as cloth does that stands in the dye.
        const wet = !p.column && this.ends.length ? p.from + p.all * (1 - this.soaked[Math.floor(t / P)]) - r0 : -1;
        for (let j = 0, i = t; j < R; j++, i += n) {
          const at = j + o;
          px[i] = at < 0 || at >= p.all ? 0 : (j >= wet ? full : plain)[knots[col + (at % long)]];
        }
      }
      p.canvas.getContext("2d")!.putImageData(p.image, 0, 0);
    }
  }

  /** The dyed ones again, whatever was there. The pale sheet outlives a graphics reset. */
  again() {
    this.patches.forEach((p) => Object.assign(p, { r0: -1, key: "" }));
  }

  release() {
    // Asked of every far section in every frame, and each write would make the browser work out styles again.
    if (!this.there) return;
    this.there = this.palePainted = false;
    empty(this.pale);
    for (const p of this.patches) {
      empty(p.canvas);
      Object.assign(p, { image: undefined, px: new Uint32Array(0), r0: -1, key: "" });
    }
  }
}
