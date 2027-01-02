import { rng } from "../weave";
import { Air, Box, Room, clamp, mod, sheet } from "./kit";

/*
 * Lint: loose cotton fibres, most of them fine. On finished cloth they lie still until the page moves, then the wind takes
 * them and they come down again. On the loom they only show while there is a wind. Every fibre keeps to
 * one patch of open ground, so none ever crosses words, a photo or a piece.
 */
export interface LintPlan {
  /** How many, on a desktop and on a phone. */
  n: [number, number];
  colours: string[];
  /** Lies on the cloth at rest. Without it the lint is only seen in a wind. */
  lies?: boolean;
  /** Never quite comes to rest. */
  drifts?: boolean;
  /** How much of a fibre is seen out of the light, 0 to 1. In the light side of a fold all of it is. */
  dark?: number;
}

interface Patch extends Box {
  /** Text arrives near here from below, so nothing shows until it has. */
  waits?: boolean;
}

interface Fibre {
  x: number;
  y: number;
  turn: number;
  spin: number;
  /** How near it is to the eye: the wind moves the near ones more. */
  deep: number;
  long: number;
  colour: string;
  shape: Path2D;
}

const AIR = 14;

/** The open ground of a section, in patches. */
export function patches(room: Room, kind: "landing" | "events" | "cloth" | "loom"): Patch[] {
  const { W, H, L, R, phone, things, head } = room;
  const out: Patch[] = [];
  const add = (x: number, y: number, right: number, foot: number, waits = false) => {
    if (right - x >= 26 && foot - y >= 22) out.push({ x, y, w: right - x, h: foot - y, waits });
  };
  const objects = things.filter((t) => !t.text && t.w > 150);

  if (kind === "landing") {
    const stage = things.find((t) => !t.text && t.w > 300 && t.h > 300);
    const words = things.filter((t) => t !== stage);
    if (!stage || !head) return out;
    const end = (list: Box[]) => Math.max(0, ...list.map((t) => t.x + t.w));
    const second = words.filter((t) => t.text && t.h > 40)[1];
    const buttons = words.filter((t) => !t.text && t.h < 70 && t.h > 40);
    const over = stage.x < 40;
    // The thread hangs down on the right, and its tangle fills the room beside the words it has most of.
    const right = over ? W - 26 : stage.x - 46;
    if (!over) add(6, 10, Math.min(...words.map((t) => t.x)) - AIR, H - 10);
    // Under the tangle: beside each line of the headline, if they are that close.
    if (second && over) second.lines?.forEach((l) => add(l.x + l.w + 10, l.y + 2, right, l.y + l.h));
    else if (second) {
      const x = second.x + second.w + 10;
      const next = Math.min(...words.filter((t) => t.y > second.y + 20).map((t) => t.y), H);
      if (right - x < 96) add(x, second.y + 8, right, next - 10);
    }
    if (buttons.length) add(end(buttons) + AIR, buttons[0].y - 8, right, buttons[0].y + buttons[0].h + 6);
    // Under the last words, down to the woven border.
    if (over) add(8, Math.max(...words.map((t) => t.y + t.h)) + 6, right, H - 4);
    return out;
  }

  if (kind === "events") {
    const first = things.find((t) => t.h > 120);
    if (head) add(head.x + head.w + (phone ? 16 : 40), 8, W - 12, (first?.y ?? head.y + head.h) - AIR);
    return out;
  }

  if (!phone) {
    add(8, 8, L - 18, H - 8);
    add(R + 18, 8, W - 8, H - 8);
  }
  if (head && (phone || kind === "loom")) {
    // Right of the heading, down to the first thing that stands there.
    const x = head.x + head.w + (phone ? 16 : 54);
    const under = objects.concat(phone ? things : []).filter((t) => t.y > head.y + head.h - 2 && t.x + t.w > x);
    const over = things.filter((t) => t.y + t.h <= head.y + 2 && t.x + t.w > x);
    const beside = things.some((t) => t.y < head.y + head.h && t.y + t.h > head.y && t.x > x - 40);
    const top = Math.max(6, ...over.map((t) => t.y + t.h + AIR));
    if (!beside) add(x, top, W - 8, Math.min(H - 8, ...under.map((t) => t.y - AIR)), true);
  }
  if (phone) {
    // Whole bands between one thing and the next.
    let y = 0;
    for (const t of [...things].sort((a, b) => a.y - b.y).concat({ x: 0, y: H, w: W, h: 0, text: false })) {
      add(10, y + AIR, W - 10, t.y - AIR, true);
      y = Math.max(y, t.y + t.h);
    }
  }
  return out;
}

export class Lint {
  canvas: HTMLCanvasElement;
  private fibres: Fibre[] = [];
  private top = -1;
  private ratio = 1;
  private blank = true;

  /** `shine` is how much light the cloth catches at a place in the section. */
  constructor(
    host: HTMLElement,
    private patch: Patch,
    private plan: LintPlan,
    count: number,
    seed: number,
    private shine?: (x: number, y: number) => number
  ) {
    this.canvas = sheet(host, `left:${patch.x}px;width:${patch.w}px`);
    const r = rng(seed);
    for (let i = 0; i < count; i++) {
      // One in six is near the eye: long and a little thick. The others are fine, and of any length.
      const near = i % 6 === 2;
      const l = near ? 20 + r() * 8 : 6 + r() * r() * 20;
      const w = (near ? 3 : 1.4 + r() * 0.8) * (plan.lies ? 1 : 1.35);
      // Nearly straight, now and then one that has curled.
      const c = (r() < 0.5 ? -1 : 1) * l * (i % 5 ? 0.06 + r() * 0.2 : 0.5);
      const e = (r() - 0.5) * l * 0.2;
      const shape = new Path2D();
      // Thick in the middle, and nothing at either end.
      shape.moveTo(-l / 2, 0);
      shape.quadraticCurveTo(0, c - w, l / 2, e);
      shape.quadraticCurveTo(0, c + w, -l / 2, 0);
      // One end has frayed.
      shape.moveTo(l * 0.12, c * 0.48);
      shape.quadraticCurveTo(l * 0.3, c * 0.5 - w * 1.2, l * 0.46, e - l * 0.13);
      shape.quadraticCurveTo(l * 0.3, c * 0.5 - w * 0.4, l * 0.12, c * 0.48);
      this.fibres.push({
        x: r() * patch.w,
        y: r() * 4000,
        turn: r() * 6.28,
        spin: (r() - 0.5) * 5,
        deep: near ? 1.3 : 0.65 + r() * 0.4,
        long: l,
        colour: plan.colours[i % plan.colours.length],
        shape,
      });
    }
  }

  /** Returns false once there is nothing left to move. */
  draw(top: number, air: Air, dt: number, half: boolean): boolean {
    const { patch, plan, fibres } = this;
    const show = plan.lies ? 1 : air.out;
    const at = top + patch.y - air.y;
    if (at > air.vh || at + patch.h < 0 || show < 0.01) {
      this.clear();
      return false;
    }
    const tall = Math.min(patch.h, air.vh + 160);
    const from = tall === patch.h ? 0 : clamp(Math.floor((air.y - top - patch.y - 40) / 80) * 80, 0, patch.h - tall);
    const ratio = Math.min(1.25, window.devicePixelRatio || 1);
    const w = Math.round(patch.w * ratio);
    const h = Math.round(tall * ratio);
    const { canvas } = this;
    const ctx = canvas.getContext("2d")!;
    if (canvas.width !== w || canvas.height !== h) {
      this.ratio = ratio;
      canvas.width = w;
      canvas.height = h;
      canvas.style.height = `${tall}px`;
      this.top = -1;
    }
    if (from !== this.top) canvas.style.transform = `translateY(${patch.y + (this.top = from)}px)`;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const drift = plan.drifts ? 7 : 0;
    const wind = air.wind * (plan.lies ? 1 : 1.5);
    const lit = plan.lies ? (plan.drifts ? 0.94 : 0.76) + 0.06 * air.lift : 0.9 * show;
    const edge = Math.min(16, tall / 6, patch.w / 6);
    const lift = plan.lies ? 1 + air.lift * 4 : 4;
    const shown: number[][] = [];
    for (let i = 0; i < fibres.length; i++) {
      if (half && i & 1) continue;
      const f = fibres[i];
      f.y += (wind + drift) * f.deep * dt;
      f.x += (Math.sin(f.y / 46 + f.spin) * (air.lift * 46 + drift) + wind * 0.05 * f.spin) * dt;
      f.turn += f.spin * (air.lift * 1.2 + drift * 0.02) * dt;
      const x = mod(f.x, patch.w);
      const y = mod(f.y - from, tall);
      let a = clamp((Math.min(x, patch.w - x, y, tall - y) - f.long * 0.3) / edge) * lit;
      if (patch.waits) a *= clamp((0.8 - (at + from + y) / air.vh) / 0.06);
      if (this.shine) a *= plan.dark! + (1 - plan.dark!) * clamp(this.shine(patch.x + x, patch.y + from + y) * 1.3);
      // Two never lie across each other.
      for (const [X, Y, l] of shown) a *= clamp((Math.hypot(x - X, y - Y) - (l + f.long) * 0.4) / 8);
      if (a < 0.03) continue;
      shown.push([x, y, f.long]);
      const c = Math.cos(f.turn) * this.ratio;
      const s = Math.sin(f.turn) * this.ratio;
      const lay = (by: number, colour: string, alpha: number) => {
        ctx.setTransform(c, s, -s, c, (x + by * 0.6) * this.ratio, (y + by) * this.ratio);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = colour;
        ctx.fill(f.shape);
      };
      lay(lift * f.deep, "#05062a", 0.3 * a);
      lay(0, f.colour, a);
    }
    this.blank = false;
    return drift > 0 || air.lift > 0 || show < 1;
  }

  clear() {
    if (this.blank) return;
    this.canvas.width = this.canvas.height = 0;
    this.blank = true;
  }
}
