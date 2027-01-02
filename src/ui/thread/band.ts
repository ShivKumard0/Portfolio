import { KEEP } from "../revive";
import { DYE, Dye, MOTIF, rng, weave } from "../weave";
import { Pt, clamp, makeShuttle, rope } from "./rope";

/*
 * The border between two sections. Ahead of the shuttle there is only bare warp, behind it there is finished
 * cloth, and once across the border stays. Everything is drawn once. The scroll only slides the pieces along,
 * so a crossing costs the page next to nothing.
 */

/** Warp: one thread every so many px, and how thick. */
const EVERY = 5;
const THICK = 1.6;
const BOW = 5;
/** Bare threads on dark ground and on light. */
const BARE = ["#b9c0ee", "#8b94cf"];
/** Behind the shuttle the cloth still stands open this far, px, until it is beaten shut. */
const OPEN = 34;
const BEAT = 90;
/** Cut ends that fly off behind the shuttle in one crossing. */
const ENDS = 7;
const FLIGHT = 400;

/** Two more edges of a Pochampally sari, in cells. `C` and `R` are all the columns and rows. */
const EDGES = {
  /** A row of temple towers in steps, with a seed of turmeric between each two. */
  temple: (x: number, y: number, _C: number, R: number, d: Dye[]): Dye => {
    const P = 14;
    const t = Math.floor((Math.abs((x % P) - P / 2) / (P / 2)) * 7) / 7;
    const up = 1 - y / R;
    const top = 0.94 - 0.92 * t;
    if (up < top - 0.24) return up < 0.3 - 0.9 * t ? "turmeric" : d[Math.floor(x / P) % d.length];
    if (up < top) return "cotton";
    return t + Math.abs(up - 0.68) * 2.2 > 0.94 && t > 0.5 && Math.abs(up - 0.68) < 0.17 ? "turmeric" : "indigo";
  },
  /** All the dyes one over the other, in zigzag. */
  zigzag: (x: number, y: number, _C: number, _R: number, d: Dye[]): Dye => {
    const s = y + Math.abs((x % 18) - 9) + 400;
    const r = s % 5;
    return r < 0.9 ? "deep" : r < 1.8 ? "cotton" : d[Math.floor(s / 5) % d.length];
  },
};
export type Edge = keyof typeof EDGES;

const ratioOf = () => Math.min(1.5, window.devicePixelRatio || 1);

function picture(w: number, h: number) {
  const c = document.createElement("canvas");
  const ratio = ratioOf();
  c.width = Math.round(w * ratio);
  c.height = Math.round(h * ratio);
  c.style.cssText = `position:absolute;left:0;top:0;max-width:none;width:${w}px;height:${h}px`;
  const g = c.getContext("2d", KEEP)!;
  g.scale(ratio, ratio);
  return { c, g };
}

export interface Place {
  /** Top of the border in the layer, and the page's width, px. */
  top: number;
  width: number;
  height: number;
  phone: boolean;
  /** The ground it lies on is dark. */
  dark: boolean;
  /** Where the thread comes from and goes to. */
  a: number;
  b: number;
}

export class Band {
  private box: HTMLDivElement;
  private clip: HTMLDivElement;
  private boat?: HTMLDivElement;
  private tail?: HTMLCanvasElement;
  private key = "";
  private last = -1;
  private thrown = 0;
  private on?: boolean;
  private timer = 0;
  private flying = new Set<Element>();
  private place!: Place;
  /** Waits to be woven. */
  bare = true;
  /** Where along the page the crossing is, for the thread itself. Set by index.ts. */
  edge = 0;
  start = 0;
  span = 1;

  constructor(private layer: HTMLElement, private dyes: Dye[], private seed: number, private edging?: Edge) {
    this.box = document.createElement("div");
    this.box.dataset.band = "";
    this.clip = document.createElement("div");
    this.clip.style.cssText = "position:absolute;inset:0;overflow:hidden";
    layer.append(this.box);
  }

  fit(place: Place) {
    this.place = place;
    const { top, width, height, phone, dark } = place;
    this.box.style.cssText = `position:absolute;left:0;top:${top}px;width:${width}px;height:${height}px;contain:layout size style`;
    this.on = undefined;
    const key = `${width} ${height} ${phone} ${dark} ${place.b > place.a} ${ratioOf()}`;
    if (key === this.key) return;
    this.key = key;
    this.bare = true;
    this.last = -1;
    this.box.replaceChildren();
  }

  /** About 10 ms of work, done in a quiet moment or just before it is seen. */
  make() {
    if (!this.bare) return;
    this.bare = false;
    const { width: W, height: H, phone, dark, a, b } = this.place;
    const warp = picture(W, H);
    const r = rng(this.seed);
    warp.g.globalAlpha = 0.7;
    warp.g.lineWidth = THICK;
    warp.g.strokeStyle = BARE[dark ? 0 : 1];
    warp.g.beginPath();
    for (let x = EVERY / 2; x < W; x += EVERY) {
      const bow = (r() - 0.5) * BOW;
      warp.g.moveTo(x, 0);
      warp.g.quadraticCurveTo(x + bow, H * (0.35 + r() * 0.3), x, H);
    }
    warp.g.stroke();

    const cloth = picture(W, H);
    weave(cloth.g, { x: 0, y: 0, w: W, h: H }, phone ? 2 : 2.4, this.edging ? EDGES[this.edging] : MOTIF.diamonds, this.dyes, this.seed, 0.16);
    cloth.g.fillStyle = DYE.turmeric;
    cloth.g.fillRect(0, 0, W, 1.5);
    cloth.g.fillRect(0, H - 1.5, W, 1.5);

    const d = Math.sign(b - a);
    const [long, high] = phone ? [60, 11] : [112, 16];
    const pad = 8;
    const boat = (this.boat = document.createElement("div"));
    boat.style.cssText = `position:absolute;left:0;top:${H / 2 - high / 2 - pad}px;will-change:transform`;
    const ship = picture(long + 2 * pad, high + 2 * pad);
    makeShuttle(long, high)(ship.g, long / 2 + pad, high / 2 + pad);
    ship.c.style.left = `${-long / 2 - pad}px`;

    // The thread it has just laid, in the gap that is not beaten shut yet.
    const back = long / 2 - 6;
    const reach = back + OPEN + (phone ? 20 : 60);
    const gap = picture(reach, 12);
    const at = (s: number) => (d > 0 ? reach - s : s);
    gap.g.fillStyle = "rgb(8 10 44 / 0.75)";
    gap.g.beginPath();
    gap.g.moveTo(at(back - 8), 2.5);
    gap.g.quadraticCurveTo(at(back + OPEN * 0.5), 3, at(reach), 6);
    gap.g.quadraticCurveTo(at(back + OPEN * 0.5), 9, at(back - 8), 9.5);
    gap.g.fill();
    const line: Pt[] = [];
    for (let s = reach - 4; s > back - 10; s -= 6) line.push([at(s), 6 + Math.sin(s / 9) * 0.7]);
    rope(gap.g, line, phone ? 3 : 4);
    this.tail = gap.c;
    Object.assign(gap.c.style, { left: `${d > 0 ? -reach : 0}px`, top: `${high / 2 + pad - 6}px`, transition: `transform ${BEAT}ms ease-in, opacity ${BEAT}ms` });
    boat.append(gap.c, ship.c);

    this.clip.replaceChildren(cloth.c);
    this.box.replaceChildren(warp.c, this.clip, boat);
    this.last = -1;
  }

  /** `c` is how far across the shuttle is, 0 to 1. `quiet`: the page was moved here in one go. */
  show(c: number, quiet: boolean) {
    if (c === this.last) return;
    this.make();
    const { width: W, a, b, phone } = this.place;
    const d = Math.sign(b - a);
    const span = Math.abs(b - a);
    const lane = d > 0 ? a : W - a;
    const gone = this.last < 0 || quiet ? 0 : (c - this.last) * span;
    const begun = this.last > 0 && this.last < 1;
    this.last = c;
    const x = a + (b - a) * c;
    // The cloth starts and ends at the window's own edges, outside the margins the thread hangs in.
    const end = (lane2: number, t: number) => lane2 * clamp(t / 0.06);
    const woven = c <= 0 ? 0 : c >= 1 ? W : c * span + end(lane, c) + end(W - span - lane, c - 0.94);
    const slide = Math.round((woven - W) * d * 2) / 2;
    this.clip.style.transform = `translateX(${slide}px)`;
    (this.clip.firstElementChild as HTMLElement).style.transform = `translateX(${-slide}px)`;
    const boat = this.boat!;
    const out = c > 0 && c < 1;
    // On their own layers only during the crossing: then the graphics card slides them and nothing is painted again.
    for (const el of [this.clip, this.clip.firstElementChild as HTMLElement]) el.style.willChange = out ? "transform" : "";
    boat.style.visibility = out ? "" : "hidden";
    if (!out) return;
    boat.style.transform = `translateX(${x.toFixed(1)}px)`;
    boat.style.opacity = String(Math.min(1, c / 0.02, (1 - c) / 0.02));

    // Beaten shut as soon as the shuttle rests.
    const tail = this.tail!;
    const far = c * span > (phone ? 90 : 190);
    const near = far ? "1" : "0";
    if (tail.style.opacity !== near) tail.style.opacity = near;
    if (tail.style.transform) tail.style.transform = "";
    clearTimeout(this.timer);
    this.timer = window.setTimeout(() => (tail.style.transform = "scaleY(0.25)"), 80);

    if (!gone || !begun) return;
    this.thrown += Math.abs(gone) / span;
    if (this.thrown < 1 / ENDS) return;
    this.thrown = 0;
    // In a quick crossing there is no time to see more than a few.
    if (this.flying.size > 2) return;
    this.throwEnd(x - Math.sign(gone) * (phone ? 26 : 50), -Math.sign(gone));
  }

  /** One cut end of red thread: up out of the cloth, over, and down. */
  private throwEnd(x: number, way: number) {
    const { height: H } = this.place;
    const end = document.createElement("i");
    const long = 10 + Math.random() * 9;
    end.style.cssText = `position:absolute;left:0;top:${H / 2}px;width:${long}px;height:2.5px;border-radius:2px;background:${DYE.lac}`;
    const turn = Math.random() * 180;
    const [far, high] = [way * (24 + Math.random() * 40), 14 + Math.random() * 14];
    const at = (k: number, y: number) => `translate(${(x + far * k).toFixed(0)}px, ${y.toFixed(0)}px) rotate(${(turn + k * 150 * way).toFixed(0)}deg)`;
    this.box.append(end);
    this.flying.add(end);
    const go = end.animate(
      [
        { transform: at(0, 0), easing: "cubic-bezier(.2,.7,.6,1)" },
        { transform: at(0.45, -high), offset: 0.42, opacity: 1, easing: "cubic-bezier(.5,0,.9,.6)" },
        { transform: at(1, H / 2 - 4), opacity: 0 },
      ],
      { duration: FLIGHT }
    );
    go.onfinish = () => {
      end.remove();
      this.flying.delete(end);
    };
  }

  /** Out of sight the browser need not think of it at all. */
  seen(on: boolean) {
    if (on === this.on) return;
    this.on = on;
    this.box.style.visibility = on ? "" : "hidden";
  }

  remove() {
    clearTimeout(this.timer);
    this.box.remove();
  }
}
