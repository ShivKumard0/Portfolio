/**
 * Runs the pocket: papers go in, cloth comes out, the wall falls.
 * One animation loop drives three canvases and stops whenever nothing moves,
 * the stage is off screen or the tab is hidden. React only hears about state changes.
 */
import { onRevive } from "../../ui/revive";
import { covered } from "../../ui/scroll/page"; // nothing plays behind a sheet that lies over the page
import { rng } from "../../ui/weave";
import { passing } from "../cases/rest";
import { PAPERS } from "./PocketData";
import { clamp, easeInOut, easeOut, lerp, span } from "./PocketGeometry";
import type { Geo, Pt, Rest } from "./PocketGeometry";
import { bakeClean, bakeMess, Curve, drawRibbon, FALL, LIFT, Wall } from "./PocketCloth";
import type { Ribbon } from "./PocketCloth";
import { bakeBall, bakeScraps, bakeSheet, MARGIN, withShadow } from "./PocketPaper";

export type Phase = "idle" | "giving" | "stuffed" | "pulling" | "running" | "falling" | "done" | "rewinding";
export interface Look {
  phase: Phase;
  /** playing by itself, so the button offers to skip */
  moving: boolean;
  /** the wall is down and the products can be read */
  landed: boolean;
  /** the blank paper is on the counter */
  blank: boolean;
  /** which papers have gone in by hand, one bit each */
  fed: number;
  /** this ending played by itself, so the next go is the visitor's */
  self: boolean;
}
export const START: Look = { phase: "idle", moving: false, landed: false, blank: false, fed: 0, self: false };

export interface Parts {
  back: HTMLCanvasElement;
  mid: HTMLCanvasElement;
  front: HTMLCanvasElement;
  pocket: HTMLElement;
  handle: HTMLElement;
}

/* ms */
const SCRUNCH = 160;
const FLIGHT = 400;
const FOLLOW = 110;
const BETWEEN = 90;
const BEAT = 350;
const CORNER = 350;
const PULL = 1100;
const RUN = 550;
const TAIL_AT = 290;
const HUSH = 200;
const LAND = FALL.lag + FALL.drop;
/** the bare cloth gets a moment to itself before anything is sewn on it */
const SHOWN = FALL.total - 60;
const SEWN = SHOWN + 620;
const SPIT = 520;
const HOPS = [1000, 2500];
const HOP = 700;
const SELF_PLAY = 3700;
const LEFT_ALONE = 2500;
/** after a paper goes in by hand, how long before the others follow it */
const THE_REST = 1400;
const POP = 430;
const REWIND_PAPERS = 740;
/** past this share of the way up, the cloth goes by itself */
const TIP_OVER = 0.45;

type Mode = "away" | "throw" | "rest" | "hop" | "drag" | "drop" | "fly" | "in" | "pop";
interface Paper {
  home: Rest;
  x: number;
  y: number;
  rot: number;
  scale: number;
  /** 0 open sheet, 1 crushed ball */
  ball: number;
  mode: Mode;
  t: number;
  from: { x: number; y: number; rot: number; ball: number };
}
interface Scrap {
  k: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vr: number;
  ground: number;
  bounced: boolean;
  still: boolean;
  fade: number;
}
interface Spring { x: number; y: number; vx: number; vy: number }

// once per page load, even if the hero is mounted again
let played = false;

export class PocketShow {
  look: Look = START;
  private g!: Geo;
  private ratio = 1;
  private jobs: { key: string; run: () => void }[] = [];
  private idleJob = 0;
  private sheets: HTMLCanvasElement[] = [];
  private balls: HTMLCanvasElement[] = [];
  private scrapArt: ReturnType<typeof bakeScraps> = [];
  private ribbon: Partial<Ribbon> = {};
  private wall!: Wall;

  private raf = 0;
  private last = 0;
  private now = 0;
  private pt = 0; // ms in this phase
  private onScreen = false;
  private counterSeen = false;
  private overPaper = false;
  private waitTimer = 0;
  private waited = 0;
  private asked = false; // someone has pressed something: never play by itself again
  private dead = false;
  private coverTimer = 0;
  /** The artwork was lost and is being made again. */
  private stale = false;
  private forget: () => void;

  private papers: Paper[] = [];
  private blank: Paper | null = null;
  private jerk = 0;
  private auto = false;
  private packedAt = -1;
  private curve = new Curve();
  private showCloth = false;
  private tip: Spring = { x: 0, y: 0, vx: 0, vy: 0 };
  private b: Spring = { x: 0, y: 0, vx: 0, vy: 0 };
  private c: Spring = { x: 0, y: 0, vx: 0, vy: 0 };
  private held = false;
  private hand: Pt = [0, 0];
  private flick = 0;
  private pullFrom = 0;
  private alone = 0;
  private quiet = 0;
  private midUsed = true;
  private frontUsed = true;
  private runFrom: Pt = [0, 0];
  private out = 0;
  private tail = 0;
  private scraps: Scrap[] = [];
  private shed = 0;
  private blown = false;
  private rand = rng(77);
  private backDrawn = "";
  /** 0 when frames arrive on time, towards 1 when they are late */
  private strain = 0;

  constructor(
    private parts: Parts,
    private tell: (look: Look) => void,
    private still: boolean
  ) {
    document.addEventListener("visibilitychange", this.wake);
    this.forget = onRevive(this.revive);
  }

  destroy() {
    this.dead = true;
    this.forget();
    clearTimeout(this.coverTimer);
    cancelAnimationFrame(this.raf);
    clearInterval(this.waitTimer);
    if ("cancelIdleCallback" in window) cancelIdleCallback(this.idleJob);
    else clearTimeout(this.idleJob);
    document.removeEventListener("visibilitychange", this.wake);
  }

  /* ── size and baking ─────────────────────────────────────── */

  /** Called on mount and on every resize: bakes again and settles in the nearest resting state. */
  measure(g: Geo) {
    const first = !this.g;
    this.g = g;
    this.ratio = Math.min(2, window.devicePixelRatio || 1);
    for (const c of [this.parts.back, this.parts.mid, this.parts.front]) {
      c.width = Math.round(g.W * this.ratio);
      c.height = Math.round((c === this.parts.back ? g.floor : g.H) * this.ratio);
    }
    this.backDrawn = "";
    this.midUsed = this.frontUsed = true;
    this.queueBaking();
    const { phase, moving } = this.look;
    const going = this.auto || (phase === "pulling" && moving);
    if (this.still) return first || phase === "done" ? this.finish() : this.reset();
    if (first) {
      this.papers = g.heap.map((home) => this.paper(home, "away"));
      this.enter();
    } else if (phase === "running" || phase === "falling" || phase === "done") this.finish();
    else if (phase === "giving" || phase === "stuffed" || phase === "pulling") {
      this.stuffed();
      if (going) this.pullItself();
    } else this.reset();
  }

  /** The graphics came back with empty canvases: everything is made again and the show stays where it was. */
  private revive = () => {
    if (this.dead || !this.g) return;
    this.queueBaking();
    this.stale = true;
    if (this.onScreen) this.restore();
  };

  /** Makes what this moment of the show needs, and draws it. */
  private restore() {
    const { phase, fed } = this.look;
    this.need(phase === "idle" ? (fed ? "balls" : "sheets") : phase === "giving" ? "balls" : phase === "stuffed" || phase === "pulling" ? "ribbon" : "wall");
    this.repaint();
  }

  private repaint() {
    this.stale = this.jobs.length > 0;
    this.backDrawn = "";
    this.midUsed = this.frontUsed = true;
    this.paint();
  }

  private queueBaking() {
    const { g } = this;
    // phones have dense screens but small papers; desktops the reverse
    const r = g.compact ? this.ratio : Math.min(2, this.ratio * 1.25);
    const px = g.compact ? (g.W >= 600 ? 18 : g.short ? 14 : 15) : clamp(g.paper.h * 0.195, 17, 23);
    const words = (i: number) => (g.compact ? PAPERS[i].linesPhone : PAPERS[i].lines);
    this.sheets = [];
    this.balls = [];
    this.ribbon = {};
    this.wall = new Wall(g, this.ratio);
    const ball = g.paper.w * 0.86;
    let clean: ReturnType<typeof bakeClean>;
    this.jobs = [
      ...PAPERS.map((p, i) => ({
        key: "sheets",
        run: () => void (this.sheets[i] = withShadow(bakeSheet(p, g.paper.w, g.paper.h, px, words(i), 31 + i * 17, r), r)),
      })),
      ...PAPERS.map((p, i) => ({
        key: "balls",
        run: () => void (this.balls[i] = withShadow(bakeBall(p, ball, px, words(i), 31 + i * 17, r), r)),
      })),
      {
        key: "balls",
        run: () => {
          const empty = { rgb: [228, 226, 217] as [number, number, number], lines: [], linesPhone: [], print: "none" as const };
          this.balls[6] = withShadow(bakeBall(empty, ball, px, [], 77, r, 0.27), r);
          this.sheets[6] = withShadow(bakeSheet(empty, g.paper.w, g.paper.h, px, [], 77, r), r);
          this.scrapArt = bakeScraps(PAPERS, g.compact ? 13 : 17, this.ratio);
        },
      },
      { key: "ribbon", run: () => void (clean = bakeClean(g, this.ratio)) },
      {
        key: "ribbon",
        run: () => void (this.ribbon = { clean: clean.tex, k: clean.k, mess: bakeMess(g, PAPERS, clean.k) }),
      },
      ...Array.from({ length: 6 }, () => ({ key: "wall", run: () => void this.wall.weaveNext() })),
    ];
    this.bakeSoon();
  }

  private bakeSoon = () => {
    if (this.dead) return;
    if (!this.jobs.length) {
      if (this.stale) this.repaint();
      return;
    }
    const next = () => {
      if (this.dead) return;
      this.jobs.shift()?.run();
      this.bakeSoon();
    };
    if ("requestIdleCallback" in window) this.idleJob = requestIdleCallback(next, { timeout: 160 });
    else this.idleJob = setTimeout(next, 24) as unknown as number;
  };

  /** Finish everything up to and including one kind of artwork, now. */
  private need(key: string) {
    let last = -1;
    this.jobs.forEach((j, i) => j.key === key && (last = i));
    this.jobs.splice(0, last + 1).forEach((j) => j.run());
  }

  /* ── state ───────────────────────────────────────────────── */

  private set(phase: Phase, more: Partial<Look> = {}) {
    if (phase !== this.look.phase) this.pt = 0;
    this.look = { ...this.look, phase, ...more };
    this.tell(this.look);
  }

  private paper(home: Rest, mode: Mode): Paper {
    return { home, x: home.x, y: home.y, rot: home.rot, scale: 1, ball: 0, mode, t: 0, from: { x: home.x, y: home.y, rot: home.rot, ball: 0 } };
  }

  private send(p: Paper, mode: Mode, delay = 0) {
    p.from = { x: p.x, y: p.y, rot: p.rot, ball: p.ball };
    p.mode = mode;
    p.t = -delay;
  }

  /** The papers land on the counter. */
  private enter() {
    const begin = () => {
      if (this.dead || this.look.phase !== "idle") return;
      if (covered()) return void (this.coverTimer = window.setTimeout(begin, 300));
      this.need("sheets");
      const { g } = this;
      this.papers.forEach((p, i) => {
        if (p.mode !== "away") return;
        const right = i === 5;
        p.x = right ? g.W + 70 : -90;
        p.y = g.floor - g.H * 0.34;
        p.rot = right ? 60 : -80;
        this.send(p, "throw", i * 70);
      });
      this.wake();
      this.listen();
    };
    setTimeout(begin, 300);
  }

  private clearStage() {
    this.showCloth = false;
    this.held = false;
    this.auto = false;
    this.scraps = [];
    this.shed = 0;
    this.blown = false;
    this.tail = 0;
    this.out = 0;
    this.jerk = 0;
    this.packedAt = -1;
    this.blank = null;
    this.quiet = 0;
  }

  /** Papers back on the counter. */
  private reset() {
    this.clearStage();
    this.need("balls");
    this.papers = this.g.heap.map((home) => this.paper(home, "rest"));
    this.set("idle", { moving: false, landed: false, blank: false, fed: 0, self: false });
    this.paint();
    this.listen();
  }

  private stuffed() {
    this.clearStage();
    this.need("ribbon");
    this.papers = this.g.heap.map((home) => this.paper(home, "in"));
    this.corner();
    this.set("stuffed", { moving: false, landed: false, blank: false, fed: 0 });
    this.alone = 0;
    this.wake();
  }

  /** Straight to the finished frame. */
  finish() {
    this.clearStage();
    this.need("wall");
    this.papers = this.g.heap.map((home) => this.paper(home, "in"));
    this.blank = { ...this.paper(this.g.blank, "rest"), ball: 1 };
    this.set("done", { moving: false, landed: true, blank: true, fed: 0, self: played && !this.asked });
    this.paint();
  }

  /** The one button. */
  press() {
    this.asked = true;
    const { phase, moving } = this.look;
    if (this.still) return phase === "done" ? this.reset() : this.finish();
    if (phase === "done") return this.rewind();
    if (phase === "rewinding") return this.reset();
    if (moving) return this.finish();
    if (phase === "idle") return this.giveAll(true);
    this.pullItself();
  }

  touch() {
    this.asked = true;
  }

  /* papers by hand */

  hover(on: boolean) {
    this.overPaper = on;
  }

  grab(i: number, x: number, y: number) {
    if (this.look.phase !== "idle") return;
    this.asked = true;
    const p = this.papers[i];
    if (p.mode === "in" || p.mode === "fly") return;
    this.need("balls");
    this.send(p, "drag");
    this.hand = [x, y];
    this.wake();
  }

  drag(i: number, x: number, y: number) {
    const p = this.papers[i];
    if (p?.mode !== "drag") return;
    this.hand = [x, y];
    const { mouth, compact } = this.g;
    if (Math.hypot(x - mouth.x, y - mouth.y) < (compact ? 64 : 120)) this.give(i);
    this.wake();
  }

  letGo(i: number, moved: boolean) {
    const p = this.papers[i];
    if (p?.mode !== "drag") return;
    if (moved) this.send(p, "drop");
    else this.give(i);
    this.wake();
  }

  /** One paper, by hand. The others wait a moment in case they are wanted by hand too. */
  give(i: number) {
    const p = this.papers[i];
    if (this.look.phase !== "idle" || p.mode === "in" || p.mode === "fly") return;
    if (this.still) return this.finish();
    this.need("balls");
    this.send(p, "fly");
    this.quiet = 0;
    this.overPaper = false;
    this.set("idle", { fed: this.look.fed | (1 << i) });
    this.wake();
  }

  /** Everything still on the counter, nearest to the pocket first. */
  private giveAll(auto: boolean) {
    if (this.still) return this.finish();
    this.need("balls");
    this.auto = auto;
    let k = 0;
    for (const j of [4, 5, 3, 2, 1, 0]) {
      const p = this.papers[j];
      if (p.mode !== "in" && p.mode !== "fly") this.send(p, "fly", k ? FOLLOW + BETWEEN * (k - 1) : 0), k++;
    }
    this.packedAt = -1;
    this.set("giving", { moving: true });
    this.wake();
  }

  /* cloth */

  private corner() {
    const { mouth, corner } = this.g;
    this.showCloth = true;
    this.tail = 0;
    this.tip = { x: mouth.x, y: mouth.y + 6, vx: 0, vy: 0 };
    const [b, c] = this.middle();
    this.b = { x: b[0], y: b[1], vx: 0, vy: 0 };
    this.c = { x: c[0], y: c[1], vx: 0, vy: 0 };
    this.hand = corner;
  }

  /** Where the free end may go: up and to the right, clear of his ear. */
  private lane(y: number) {
    const { g } = this;
    const clear = Math.min(g.W - g.ribbon.open * 0.42, g.ear + g.ribbon.open / 2 + 6);
    const k = easeInOut(span(g.mouth.y - y, g.mouth.y * 0.08, g.mouth.y * 0.36));
    return { min: lerp(g.mouth.x - g.mouth.w * 0.6, clear, k), mid: lerp(g.corner[0], clear + 8, k) };
  }

  private middle(): [Pt, Pt] {
    const { mouth } = this.g;
    const { x, y } = this.tip;
    const dy = mouth.y - y;
    return [
      [mouth.x + 0.16 * (x - mouth.x) + 0.23 * dy, mouth.y - 0.42 * dy],
      [x + 0.13 * dy, y + 0.36 * dy],
    ];
  }

  hold(x: number, y: number) {
    const { phase, moving } = this.look;
    if ((phase !== "stuffed" && phase !== "pulling") || moving) return;
    this.asked = true;
    this.held = true;
    this.hand = [x, y];
    this.flick = 0;
    if (phase === "stuffed") this.set("pulling", { moving: false });
    this.wake();
  }

  /** `speed` is upward px per ms */
  tug(x: number, y: number, speed: number) {
    if (!this.held) return;
    this.hand = [x, y];
    this.flick = speed;
  }

  /** `tapped` runs the whole pull. */
  release(tapped: boolean) {
    if (!this.held) return;
    this.held = false;
    this.alone = 0;
    if (tapped) return this.pullItself();
    if (this.flick > 0.5) return this.run();
    // it droops and hangs there, half paper and half cloth
    const [x, y] = this.hand;
    const dy = this.g.mouth.y - y;
    const drop = Math.max(0, dy - 60) * 0.14;
    this.hand = [x + drop * 0.5, y + drop];
  }

  private pullItself() {
    this.held = false;
    this.auto = true;
    this.pullFrom = clamp((this.g.corner[1] - this.tip.y) / this.g.corner[1]);
    this.set("pulling", { moving: true });
    this.pt = 0;
    this.wake();
  }

  private run() {
    this.held = false;
    this.runFrom = [this.tip.x, this.tip.y];
    this.set("running", { moving: true });
    this.wake();
  }

  private rewind() {
    this.set("rewinding", { moving: true, landed: false, blank: false });
    this.need("wall");
    this.papers = this.g.heap.map((home) => this.paper(home, "in"));
    this.corner();
    this.tip.y = -this.g.ribbon.open;
    this.tip.x = this.lane(0).mid;
    const [b, c] = this.middle();
    Object.assign(this.b, { x: b[0], y: b[1] });
    Object.assign(this.c, { x: c[0], y: c[1] });
    this.tail = 1e6; // still out of sight
    if (this.blank) this.send(this.blank, "fly", -SCRUNCH);
    this.shed = 1e6; // nothing sheds on the way back
    this.wake();
  }

  /* ── waiting to play by itself ───────────────────────────── */

  seen(counter: boolean, any: boolean) {
    this.counterSeen = counter;
    this.onScreen = any;
    if (any && this.stale) this.restore();
    this.wake();
    this.listen();
  }

  private listen() {
    clearInterval(this.waitTimer);
    this.waitTimer = 0;
    if (this.still || played || this.asked || !this.counterSeen || this.look.phase !== "idle") return;
    this.waitTimer = window.setInterval(() => {
      if (this.asked || this.look.phase !== "idle") return clearInterval(this.waitTimer);
      if (document.hidden || covered() || this.overPaper || this.papers.some((p) => p.mode === "away")) return;
      const was = this.waited;
      this.waited += 100;
      if (HOPS.some((at) => was < at && this.waited >= at)) {
        this.send(this.papers[4], "hop");
        this.wake();
      }
      if (this.waited >= SELF_PLAY) {
        played = true;
        clearInterval(this.waitTimer);
        this.giveAll(true);
      }
    }, 100);
  }

  /* ── loop ────────────────────────────────────────────────── */

  private wake = () => {
    if (this.raf || this.dead || !this.g || !this.onScreen || document.hidden) return;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  };

  private frame = (time: number) => {
    this.raf = 0;
    if (this.dead || !this.onScreen || document.hidden) return;
    if (covered()) {
      clearTimeout(this.coverTimer);
      this.coverTimer = window.setTimeout(this.wake, 300);
      return;
    }
    if (passing()) {
      clearTimeout(this.coverTimer);
      this.coverTimer = window.setTimeout(this.wake, 60);
      return;
    }
    const dt = clamp(time - this.last, 1, 50);
    this.last = time;
    this.strain = lerp(this.strain, dt > 27 ? 1 : 0, 0.12);
    this.step(dt);
    this.paint();
    if (this.busy() && !this.raf) this.raf = requestAnimationFrame(this.frame);
  };

  private busy() {
    const { phase } = this.look;
    if ((phase !== "idle" && phase !== "done") || this.look.fed) return true;
    return this.jerk > 0 || this.papers.some((p) => !["rest", "in", "away"].includes(p.mode));
  }

  step(dt: number) {
    this.now += dt;
    this.pt += dt;
    this.jerk = Math.max(0, this.jerk - dt / 170);
    for (const p of this.papers) this.movePaper(p, dt);
    if (this.blank) this.movePaper(this.blank, dt);
    this.moveScraps(dt);
    const { phase, moving } = this.look;

    if (phase === "idle" && this.look.fed) {
      const waiting = this.papers.some((p) => p.mode !== "in");
      if (this.papers.some((p) => !["in", "rest"].includes(p.mode))) this.quiet = 0;
      else this.quiet += this.overPaper ? dt * 0.25 : dt;
      if (this.quiet > (waiting ? THE_REST : 0)) this.giveAll(false);
    } else if (phase === "giving") {
      if (this.packedAt < 0 && this.papers.every((p) => p.mode === "in")) this.packedAt = this.pt;
      if (this.packedAt >= 0) {
        const t = this.pt - this.packedAt;
        if (t > BEAT && !this.showCloth) {
          this.need("ribbon");
          this.corner();
          this.jerk = 1;
        }
        if (t > BEAT + CORNER) {
          if (this.auto) this.pullItself();
          else {
            this.alone = 0;
            this.set("stuffed", { moving: false });
          }
        }
      }
    } else if (phase === "stuffed" || phase === "pulling") {
      if (moving) {
        // a testing tug, a breath, then the real pull
        const u = clamp(this.pt / PULL);
        const e = u < 0.22 ? easeOut(u / 0.22) * 0.16 : u < 0.36 ? 0.16 - 0.03 * span(u, 0.22, 0.36) : 0.13 + 0.55 * easeInOut(span(u, 0.36, 1.12));
        const y = this.g.corner[1] * (1 - Math.max(this.pullFrom, e));
        this.hand = [this.lane(y).mid, y];
        if (u >= 1) this.run();
      } else if (!this.held) {
        this.alone += dt;
        if (this.alone > LEFT_ALONE) this.pullItself();
      } else if ((this.g.mouth.y - this.tip.y) / this.g.mouth.y > TIP_OVER) this.run();
    }
    if (this.showCloth) this.moveCloth(dt);

    if (this.look.phase === "running" && this.pt > RUN) {
      this.showCloth = false;
      this.need("wall");
      this.set("falling");
      this.pt = -HUSH;
    }
    if (this.look.phase === "falling") {
      if (this.pt > LAND - 40 && !this.blown) this.blow();
      if (this.pt > SHOWN && !this.look.landed) this.set("falling", { landed: true });
      if (this.pt > SEWN && !this.blank) {
        const { mouth } = this.g;
        this.jerk = 1;
        this.blank = { ...this.paper(this.g.blank, "pop"), ball: 1, x: mouth.x, y: mouth.y };
        this.send(this.blank, "pop");
      }
      if (this.pt > SEWN + SPIT) this.finish();
    }
    if (this.look.phase === "rewinding") {
      if (this.pt > REWIND_PAPERS && this.papers[0].mode === "in") {
        const { mouth } = this.g;
        this.showCloth = false;
        this.papers.forEach((p, i) => {
          Object.assign(p, { x: mouth.x, y: mouth.y + 14, ball: 1, rot: 0 });
          this.send(p, "pop", [5, 4, 3, 2, 1, 0].indexOf(i) * 60);
        });
      }
      if (this.pt > REWIND_PAPERS + 300 + POP) this.reset();
    }
  }

  private movePaper(p: Paper, dt: number) {
    const { g } = this;
    if (p.mode === "rest" || p.mode === "in" || p.mode === "away") return;
    p.t += dt;
    const { from, home, t } = p;
    if (p.mode === "drag") {
      p.ball = Math.max(p.ball, span(t, 0, SCRUNCH));
      const k = 1 - Math.exp(-dt / 28);
      p.x = lerp(p.x, this.hand[0], k);
      p.y = lerp(p.y, this.hand[1], k);
      p.rot = lerp(p.rot, clamp((this.hand[0] - p.x) * 1.2, -40, 40), k);
      return;
    }
    if (t < 0) return;
    if (p.mode === "throw") {
      const u = clamp(t / 380);
      p.x = lerp(from.x, home.x, easeOut(u));
      const arc = Math.sin(Math.PI * u) * g.H * 0.05;
      p.y = lerp(from.y, home.y, u * u) - arc;
      p.rot = lerp(from.rot, home.rot, easeOut(u));
      if (u >= 1) {
        const v = span(t, 380, 540);
        p.y = home.y - Math.sin(Math.PI * v) * g.paper.h * 0.09;
        if (v >= 1) p.mode = "rest";
      }
    } else if (p.mode === "hop") {
      // jumps for the pocket, falls short, slides back
      const gap = (g.compact ? 0.34 : 0.4) * g.paper.w;
      const u = span(t, 0, HOP * 0.52);
      const v = easeInOut(span(t, HOP * 0.56, HOP));
      p.x = home.x + gap * (u - v);
      p.y = home.y - Math.sin(Math.PI * u) * g.paper.h * 0.62;
      p.rot = home.rot + 26 * easeOut(u) * (1 - v);
      if (t >= HOP) p.mode = "rest";
    } else if (p.mode === "drop") {
      const u = clamp(t / 420);
      p.x = lerp(from.x, home.x, easeOut(u));
      const fall = u < 0.62 ? (u / 0.62) ** 2 : 1 - Math.sin(Math.PI * span(u, 0.62, 1)) * 0.07;
      p.y = lerp(from.y, home.y, fall);
      p.rot = lerp(from.rot, home.rot, easeOut(u));
      p.ball = from.ball * (1 - easeOut(span(u, 0.55, 1)));
      if (u >= 1) p.mode = "rest";
    } else if (p.mode === "fly") {
      p.ball = Math.max(from.ball, easeInOut(span(t, 0, SCRUNCH)));
      const u = clamp((t - SCRUNCH) / FLIGHT);
      const w = u * 0.8 + 0.2 * u * u;
      const lift = Math.max(g.chin + g.paper.h * 0.3, g.mouth.y - g.H * 0.3);
      const y1 = Math.max(g.chin + g.paper.h * 0.3, Math.min(from.y, g.mouth.y) - g.H * 0.16);
      const bez = (a: number, b: number, c: number, d: number) =>
        (1 - w) ** 3 * a + 3 * (1 - w) ** 2 * w * b + 3 * (1 - w) * w * w * c + w ** 3 * d;
      p.x = bez(from.x, lerp(from.x, g.mouth.x, 0.3), g.mouth.x, g.mouth.x);
      p.y = bez(from.y, y1, lift, g.mouth.y + g.paper.h * 0.42);
      p.rot = from.rot + u * 150;
      p.scale = lerp(1, 0.6, span(u, 0.35, 0.95));
      if (u >= 1) {
        p.mode = "in";
        this.jerk = 1;
      }
    } else if (p.mode === "pop") {
      const keep = p === this.blank;
      const u = clamp(t / POP);
      p.x = lerp(from.x, home.x, easeOut(u) * 0.75 + u * 0.25);
      const top = g.H * 0.17;
      p.y = lerp(from.y, home.y, u * u) - Math.sin(Math.PI * Math.pow(u, 0.8)) * top;
      p.scale = lerp(0.55, 1, span(u, 0, 0.5));
      p.rot = lerp(from.rot - 160, home.rot, easeOut(u));
      if (!keep) p.ball = 1 - easeOut(span(u, 0.5, 0.95));
      if (u >= 1) {
        const v = span(t, POP, POP + 130);
        p.y = home.y - Math.sin(Math.PI * v) * g.paper.h * 0.08;
        if (v >= 1) p.mode = "rest";
      }
    }
  }

  private moveCloth(dt: number) {
    const { g, pt } = this;
    const { phase } = this.look;
    const off = -g.ribbon.open;
    const lane = this.lane(0).mid;
    let follow = true;
    if (phase === "running") {
      const u = span(pt, 0, 230);
      this.tip.x = lerp(this.runFrom[0], lane, easeOut(u));
      this.tip.y = lerp(this.runFrom[1], off, u * u * 0.7 + u * 0.3);
      follow = false;
      const v = span(pt, TAIL_AT, RUN);
      if (v > 0 && this.tail === 0) this.jerk = 1;
      this.tail = v > 0 ? Math.max(1, this.curve.length * v * v) : 0;
    } else if (phase === "rewinding") {
      const u = easeOut(span(pt, 260, 490));
      const v = span(pt, 470, REWIND_PAPERS - 20);
      this.tip.y = lerp(off, g.mouth.y + 6, v * v);
      this.tip.x = lerp(this.lane(this.tip.y).mid, g.mouth.x, v * v);
      this.tail = this.curve.length * (1 - u);
      follow = false;
    }
    for (let left = dt; left > 0; left -= 8) {
      const h = Math.min(8, left) / 1000;
      if (follow) {
        const y = clamp(this.hand[1], g.H * 0.04, g.mouth.y - 18);
        const { min } = this.lane(this.tip.y);
        pull(this.tip, clamp(this.hand[0], min, g.W - 6), y, 180, 17, h);
        if (this.tip.x < min) this.tip.x = min;
      }
      const [b, c] = this.middle();
      const whip = phase === "running" ? Math.sin(pt * 0.026) * g.ribbon.open * 0.32 : 0;
      if (phase === "rewinding") {
        Object.assign(this.b, { x: b[0], y: b[1] });
        Object.assign(this.c, { x: c[0], y: c[1] });
        continue;
      }
      const k = follow ? 1 : 5;
      pull(this.b, b[0] + Math.abs(whip) * 0.5, b[1], 60 * k, 9 * Math.sqrt(k), h);
      pull(this.c, c[0] + whip, c[1], 60 * k, 9 * Math.sqrt(k), h);
    }
    this.curve.set([g.mouth.x, g.mouth.y + 4], [this.b.x, this.b.y], [this.c.x, this.c.y], [this.tip.x, this.tip.y]);
    const flow = g.H * 1.15;
    this.out = this.curve.length + (phase === "running" ? flow * Math.pow(span(pt, 190, RUN), 1.25) : phase === "rewinding" ? flow * (1 - span(pt, 240, REWIND_PAPERS)) : 0);
    this.dropScraps();
  }

  /* ── scraps ──────────────────────────────────────────────── */

  private dropScraps() {
    const { g } = this;
    const count = g.compact ? 18 : 36;
    const every = (g.H * 1.15 + g.mouth.y) / count;
    const { zone, open } = g.ribbon;
    while (this.shed < count && this.out - zone * 0.4 > (this.shed + 1) * every) {
      const [x, y] = this.curve.sample(Math.min(this.curve.length, this.tail + zone * 0.7));
      const side = this.rand() < 0.5 ? -1 : 1;
      this.scraps.push({
        k: this.shed % this.scrapArt.length,
        x: x + side * open * (0.3 + this.rand() * 0.25),
        y,
        vx: side * (50 + this.rand() * 250),
        vy: -(120 + this.rand() * 330),
        rot: this.rand() * 6.3,
        vr: (this.rand() - 0.5) * 14,
        ground: g.floor + (g.compact ? -4 + this.rand() * 5 : g.counter.top * (0.05 + this.rand() * 0.5)),
        bounced: false,
        still: false,
        fade: 1,
      });
      this.shed++;
    }
  }

  private moveScraps(dt: number) {
    const s = dt / 1000;
    for (const p of this.scraps) {
      if (p.still) continue;
      p.vy += 1800 * s;
      p.x += p.vx * s;
      p.y += p.vy * s;
      p.rot += p.vr * s;
      if (p.y < this.g.chin) p.x = Math.max(p.x, this.g.ear + 18);
      if (this.blown) p.fade -= dt / 520;
      else if (p.y > p.ground) {
        p.y = p.ground;
        if (p.bounced || p.vy < 200) p.still = true;
        p.bounced = true;
        p.vy *= -0.32;
        p.vx *= 0.45;
        p.vr *= 0.4;
      }
    }
    if (this.blown) this.scraps = this.scraps.filter((p) => p.fade > 0);
  }

  /** The air the wall pushes down clears the counter. */
  private blow() {
    this.blown = true;
    for (const p of this.scraps) {
      p.still = false;
      const side = p.x > this.g.mouth.x - 40 ? 1 : -1;
      p.vx = side * (380 + this.rand() * 700);
      p.vy = -(260 + this.rand() * 420);
      p.vr = side * (8 + this.rand() * 14);
    }
  }

  /* ── paint ───────────────────────────────────────────────── */

  paint() {
    const { g, ratio, parts } = this;
    if (!g) return;
    const { phase } = this.look;

    // back: the wall
    const wall = phase === "done" || (phase === "falling" && this.pt > 0) || (phase === "rewinding" && this.pt < LIFT);
    const state = !wall ? "none" : phase === "done" || (phase === "falling" && this.pt >= FALL.total) ? "still" : "moving";
    if (state === "moving" || state !== this.backDrawn) {
      const c = parts.back.getContext("2d")!;
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, parts.back.width, parts.back.height);
      if (phase === "rewinding" && wall) this.wall.lift(c, this.pt);
      else if (wall) this.wall.draw(c, state === "still" ? FALL.total : this.pt, 1 + this.strain);
      this.backDrawn = state;
    }

    const full = this.papers.length > 0 && this.papers.every((p) => p.mode === "in") && phase !== "done";
    const entering = (p: Paper) => (p.mode === "fly" && p.t > SCRUNCH + FLIGHT * 0.5) || (p.mode === "pop" && p.t < POP * 0.3);
    const all: [Paper, number][] = this.papers.map((p, i) => [p, i]);
    if (this.blank) all.push([this.blank, 6]);
    const some = full || this.showCloth || phase === "giving" || this.look.fed > 0 || all.some(([p]) => entering(p));
    if (some || this.midUsed) {
      this.midUsed = some;
      const mid = this.open(parts.mid);
      if (full || phase === "giving" || this.look.fed) {
        // the mouth of the pocket
        mid.fillStyle = "rgba(8,8,22,.72)";
        mid.beginPath();
        mid.ellipse(g.mouth.x, g.mouth.y + 1, g.mouth.w * 0.46, g.compact ? 2 : 3.4, 0.03, 0, 7);
        mid.fill();
      }
      for (const [p, i] of all) if (entering(p)) this.drawPaper(mid, p, i);
      if (this.showCloth && this.ribbon.clean) drawRibbon(mid, ratio, this.ribbon as Ribbon, g, this.curve, this.out, this.tail, this.now, 1 + this.strain);
      mid.restore();
    }

    const shown = this.scraps.length > 0 || all.some(([p]) => p.mode !== "in");
    if (shown || this.frontUsed) {
      this.frontUsed = shown;
      const front = this.open(parts.front);
      for (const i of [1, 3, 0, 2, 4, 5, 6]) {
        const p = i === 6 ? this.blank : this.papers[i];
        if (p && p.mode !== "drag" && !entering(p)) this.drawPaper(front, p, i);
      }
      const dragged = this.papers.findIndex((p) => p.mode === "drag");
      if (dragged >= 0) this.drawPaper(front, this.papers[dragged], dragged);
      for (const s of this.scraps) {
        const art = this.scrapArt[s.k];
        front.globalAlpha = clamp(s.fade);
        const cos = Math.cos(s.rot);
        const sin = Math.sin(s.rot);
        front.setTransform(ratio * cos, ratio * sin, -ratio * sin, ratio * cos, ratio * s.x, ratio * s.y);
        front.drawImage(art.c, -art.w / 2, -art.h / 2, art.w, art.h);
      }
      front.restore();
    }

    const j = this.jerk;
    parts.pocket.style.transform = j ? `translate(0,${(3 * j * Math.cos((1 - j) * 9)).toFixed(2)}px)` : "";
    parts.handle.style.transform = `translate(${this.tip.x.toFixed(1)}px,${(this.tip.y + (g.compact ? 14 : 20)).toFixed(1)}px)`;
  }

  /** Clears a canvas and fences off his face. Pair with restore(). */
  private open(canvas: HTMLCanvasElement) {
    const { g, ratio } = this;
    const c = canvas.getContext("2d")!;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, canvas.width, canvas.height);
    c.save();
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    c.beginPath();
    c.rect(0, 0, g.W, g.H);
    c.rect(g.face.x, g.face.y, g.face.w, g.face.h);
    c.clip("evenodd");
    return c;
  }

  private drawPaper(c: CanvasRenderingContext2D, p: Paper, i: number) {
    if (p.mode === "away" || p.mode === "in" || (p.t < 0 && (p.mode === "throw" || p.mode === "pop"))) return;
    const { g, ratio } = this;
    const a = (p.rot * Math.PI) / 180;
    const cos = Math.cos(a) * ratio;
    const sin = Math.sin(a) * ratio;
    const { w, h } = g.paper;
    const lying = p.mode === "rest" || p.mode === "hop" || p.mode === "throw" || p.mode === "drop" || p.mode === "pop";
    const ground = g.floor + g.counter.top * 0.62;
    if (lying && p.home.y > ground - h * 0.8) {
      const high = clamp((p.home.y - p.y) / g.H, 0, 1);
      c.setTransform(ratio, 0, 0, ratio, 0, 0);
      c.fillStyle = `rgba(48,22,6,${(0.34 * (1 - clamp(high * 5))).toFixed(3)})`;
      c.beginPath();
      c.ellipse(p.x + w * 0.05, ground - 1, w * lerp(0.46, 0.4, p.ball), h * 0.07, 0, 0, 7);
      c.fill();
    }
    c.setTransform(cos, sin, -sin, cos, p.x * ratio, p.y * ratio);
    const sheet = this.sheets[i];
    const ball = this.balls[i];
    if (p.ball < 1 && sheet) {
      const z = p.scale * lerp(1, 0.66, p.ball);
      c.globalAlpha = clamp(2 - p.ball * 2);
      const [sw, sh] = [(w + MARGIN * 2) * z, (h + MARGIN * 2) * z];
      c.drawImage(sheet, -sw / 2, -sh / 2, sw, sh);
    }
    if (p.ball > 0 && ball) {
      const d = (w * 0.86 + MARGIN * 2) * p.scale * lerp(1.12, i === 6 ? 0.92 : 0.78, p.ball);
      c.globalAlpha = clamp(p.ball * 2);
      c.drawImage(ball, -d / 2, -d / 2, d, d);
    }
    c.globalAlpha = 1;
  }
}

function pull(s: Spring, x: number, y: number, k: number, damp: number, h: number) {
  s.vx += ((x - s.x) * k - s.vx * damp) * h;
  s.vy += ((y - s.y) * k - s.vy * damp) * h;
  s.x += s.vx * h;
  s.y += s.vy * h;
}
