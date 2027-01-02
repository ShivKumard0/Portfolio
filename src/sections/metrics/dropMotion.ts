import { Plan, Spot, reachOf } from "./dropPlan";

/*
 * One bay: the things in it, where each one is, and what the number under them says.
 * The number is a cushion. Press it and the plank sinks with all it carries; let go and everything jumps.
 * It counts what is on the pile, and what has jumped is still on its way back, so it still counts.
 * Times are in seconds and distances in px. An offset is how far a thing is from its own place.
 */

const GRAVITY = 5200;
/** How far off its place a thing must be before it stops counting. */
export const OFF = 6;
/** Time between two landings. */
const GAP = { parcels: 0.13, offcuts: 0.09, coins: 0.034, papers: 0.22 };
/**
 * The picture waits as it was before: this many of each are there already, and only what was gained comes in.
 * The offcuts are all there too, but still in the bin.
 */
const BEFORE = { parcels: 5, offcuts: 0, coins: 18, papers: 1 };
const ARRIVE_GAP = { parcels: 0.16, offcuts: 0.06, coins: 0.045, papers: 0 };
const ARRIVE_HOP = 0.38;
/** The parcels gained come down in this time, press the pile this much, and jump back up this far. */
const PARCEL = { time: 0.42, press: 7, jump: 8 };
const LEAVE_GAP = { parcels: 0.06, offcuts: 0.045, coins: 0.014, papers: 0.06 };
const PRESS = { parcels: 6, offcuts: 3, coins: 1.2, papers: 6 };
const LAST_PRESS = 12;
const LEAVE = 0.26;
const HOP = 0.32;
const SLIDE = 0.16;
/** Turns a press in px into the push that makes the spring sink by that much. */
const PUSH = 35.3;

/** A thrown pile falls back slower than a dropped one, so it can be watched. */
const AIR = 2600;
/** A finger sinks the cushion this far at once and this much more while it stays, against the 1536 window. */
const SINK = { first: 6, more: 5, time: 0.35, ease: 0.045 };
/** Speed of the top thing after a light and after a full press, px/s. The lowest gets this share of it. */
const THROW = { light: 420, full: 340, low: { parcels: 0.62, offcuts: 0.62, coins: 0.42, papers: 0.6 }, wait: 0.03 };
/** A finger stays at least this long, s, so that a quick tap is seen to go in. A tap of a fingertip throws at least this hard. */
const TOUCH = { time: 0.13, depth: 0.5 };
/** What hits the oak comes back with this much of its speed. */
const BACK = 0.28;
/** A harder hit than this is felt by the whole cabinet, px/s. */
const KNOCK = 150;
/** The cushion comes back up with this much speed of its own, px/s. */
const REBOUND = 190;
/** How far the plank rises when all of its load is in the hand. */
const LIGHTER = 4;
/** The last coin rocks from this many degrees to rest. */
const RATTLE = { turn: 7, time: 0.62 };
/** The heartbeat on the paper is drawn in this time. */
const BEAT = 0.7;
/** How far the pile opens under the mouse. Coins open wider, so the face below can be read. */
const PART = { parcels: 15, offcuts: 10, coins: 14, papers: 6 };
const TILT = 8;

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const out3 = (u: number) => 1 - (1 - u) ** 3;
const smooth = (u: number) => u * u * (3 - 2 * u);

type Mode = "rest" | "held" | "away" | "fly";
interface Flight {
  type: "leave" | "fall" | "hop" | "bounce" | "thrown";
  wait: number;
  t: number;
  /** How long it takes, and how long it would take by gravity alone. */
  span: number;
  natural: number;
  x0: number;
  y0: number;
  r0: number;
  x1: number;
  y1: number;
  r1: number;
  v0: number;
  arc: number;
  /** It meets the oak on its way: when, how fast, and how long the way down takes by gravity alone. */
  roof?: { at: number; speed: number; down: number };
}
export interface Thing {
  x: number;
  y: number;
  /** Turn, degrees. */
  r: number;
  mode: Mode;
  fly: Flight | null;
  /** Counts toward the figure. */
  on: boolean;
  /** Raised by the mouse passing over it. */
  hover: number;
  /** Rocking on its edge after a landing, degrees, and how far that has run, 0 to 1. */
  rattle: number;
  rattled: number;
}

export class Bay {
  things: Thing[];
  /** How far the plank has sunk into the number, and how far it has risen with less to carry. */
  sunk = 0;
  rise = 0;
  /** What a finger does to the number: how deep, 0 to 1, and where, px in the bay. */
  dent = 0;
  dentX = 0;
  dentY = 0;
  /** How much of the heartbeat is drawn, 0 to 1. */
  beat = 1;
  /** How much of each hint can be seen, 0 to 1. */
  hints = { lift: 1, press: 1 };
  /** The pile is open for its caption. */
  apart = false;
  /** Somebody has pressed a number, so nobody need say so any more. */
  learned = false;
  /** And somebody has lifted a thing. */
  lifted = false;
  /** How hard something has just hit the oak, px/s. Whoever shakes the cabinet for it sets it back to 0. */
  knock = 0;
  /** Turn of the plank, degrees. Only the narrow 1 lets its plank rock. */
  rock = 0;
  /** How open each hand is, 0 to 1, and the squeeze they give together. */
  open = [1, 1, 1, 1];
  squeeze = 0;
  /** 1 when the figure is down to one digit, and what stood beside the other has closed up. */
  alone = 0;
  state: "waiting" | "arriving" | "live" = "waiting";
  /** Reduced motion: things are in one place or the other, with no travel. */
  still = false;

  /** Time a finger has been on the number, s, or -1. */
  private pressed = -1;
  /** A press without a finger: how long it still has, how deep it goes, and how fast it throws. */
  private auto: { left: number; deep: number; speed: number } | null = null;
  private dentWant = 0;
  private sinkSpeed = 0;
  private rockSpeed = 0;
  private squeezeTime = 1;
  private hovered = -1;
  private later: { wait: number; run: () => void } | null = null;
  private grip: { from: number; x: number; y: number; at: Spot; age: number; lag: number } | null = null;
  private trail: { t: number; y: number }[] = [];

  constructor(public plan: Plan) {
    this.things = plan.homes.map(() => ({ x: 0, y: 0, r: 0, mode: "away" as Mode, fly: null, on: false, hover: 0, rattle: 0, rattled: 1 }));
    this.asBefore();
  }

  /** A new window size. Anything in the air is put in its place. */
  resize(plan: Plan) {
    this.plan = plan;
    if (this.state === "waiting") this.asBefore();
    else this.settle();
  }

  get holding() {
    return !!this.grip;
  }
  get pressing() {
    return this.pressed >= 0;
  }
  /** How far the plank is from its place, px. */
  get seat() {
    return this.sunk - this.rise;
  }

  /** The figure. True until a visitor lifts something. */
  value() {
    const all = this.state !== "live";
    return this.things.reduce((sum, t, k) => sum + (all || t.on ? this.plan.worth(k) : 0), 0);
  }

  // ── The cushion ────────────────────────────────────────────

  /** A finger on the number. */
  press(x: number, y: number) {
    if (this.state === "waiting") this.arrive(0);
    this.auto = null;
    this.pressed = 0;
    this.sinkSpeed = 0;
    this.finger(x, y);
    this.dentWant = 1;
    if (this.still) {
      this.sunk = this.deep(SINK.time);
      this.dent = 1;
    }
  }

  /** Where the finger is now. */
  finger(x: number, y: number) {
    this.dentX = x;
    this.dentY = y;
  }

  /** The mouse is over the number, or has left it. */
  hover(x: number, y: number, on: boolean) {
    if (this.pressing || this.still) return;
    this.dentWant = on ? 0.25 : 0;
    if (on) this.finger(x, y);
  }

  /** The finger goes: everything jumps, the higher the longer it was held. */
  letUp(touch = false) {
    if (!this.pressing) return;
    const depth = Math.max(touch ? TOUCH.depth : 0, Math.min(1, this.pressed / SINK.time));
    const speed = THROW.light + THROW.full * depth;
    const left = TOUCH.time - this.pressed;
    if (left > 0 && !this.still) return void (this.auto = { left, deep: 0, speed });
    this.spring();
    this.throw(speed);
  }

  /** The finger was the start of a scroll: the cushion comes back and nothing flies. */
  cancel() {
    if (!this.pressing) return;
    this.pressed = -1;
    this.dentWant = 0;
    this.auto = null;
    if (this.still) this.sunk = this.dent = 0;
  }

  /** A press without a finger: from the keyboard, from a click on a thing, or the one it makes by itself. */
  tap(x: number, y: number, how: { time?: number; deep?: number; speed?: number; dent?: boolean } = {}) {
    this.press(x, y);
    if (how.dent === false) this.dentWant = this.dent = 0;
    this.auto = { left: how.time ?? 0.12, deep: how.deep ?? 0, speed: how.speed ?? THROW.light + THROW.full * 0.55 };
  }

  private deep(t: number) {
    return this.plan.q * (this.auto?.deep || SINK.first + SINK.more * Math.min(1, t / SINK.time));
  }

  private spring() {
    this.pressed = -1;
    this.dentWant = 0;
    this.auto = null;
    if (this.still) this.sunk = this.dent = 0;
    else this.sinkSpeed = -REBOUND * this.plan.q;
  }

  /** Everything that stands on the plank flies up, the top fastest, and comes back lowest first. */
  throw(speed: number) {
    if (this.still || this.grip) return;
    const { k: size, kind } = this.plan;
    const n = this.things.length;
    const low = THROW.low[kind];
    const { air } = this.plan;
    let before = 0;
    for (let k = 0; k < n; k++) {
      const t = this.things[k];
      const free = t.mode === "rest" || t.fly?.type === "bounce" || t.fly?.type === "thrown";
      // What is in the bin stays there, and nothing flies into a thing that is on its way somewhere else.
      if (!free) {
        if (this.plan.bin) continue;
        break;
      }
      const high = Math.max(0, -t.y) / (170 * size);
      const v0 = -speed * Math.sqrt(size) * (low + ((1 - low) * k) / (n - 1)) * Math.max(0.35, 1 - high);
      const left = Math.max(0, air + Math.min(0, t.y));
      const spare = v0 * v0 - 2 * AIR * left;
      let natural = (-v0 + Math.sqrt(v0 * v0 - 2 * AIR * Math.min(0, t.y))) / AIR;
      let roof: Flight["roof"];
      if (spare > 0) {
        const speed = Math.sqrt(spare);
        const at = (-v0 - speed) / AIR;
        const down = (-BACK * speed + Math.sqrt((BACK * speed) ** 2 + 2 * AIR * air)) / AIR;
        roof = { at, speed, down };
        // It may not be home before the one under it.
        natural = Math.max(at + down, before + 0.006);
      }
      before = natural;
      const turn = kind === "coins" ? 2 : kind === "papers" ? 7 : 5;
      this.launch(k, { type: "thrown", v0, natural, wait: THROW.wait, arc: turn, roof });
    }
  }

  // ── What a visitor can do ──────────────────────────────────

  /** Everything that can move leaves, then comes back one at a time. */
  toss() {
    this.begin();
    this.letGo();
    const { first, kind, bin } = this.plan;
    const count = this.things.length;
    if (this.still) {
      for (let k = first; k < count; k++) this.putAway(k);
      this.later = { wait: 0.7, run: () => this.settle() };
      return;
    }
    let turn = 0;
    // What stays must be down before anything lands on it.
    let end = Math.max(0, ...this.things.slice(0, first).map(({ fly }) => (fly ? fly.wait + fly.span - fly.t : 0)));
    for (let k = count - 1; k >= first; k--) {
      const t = this.things[k];
      if (t.mode === "away" || t.fly?.type === "leave" || (bin && t.fly?.type === "hop" && t.fly.x1 !== 0)) {
        if (t.fly) end = Math.max(end, t.fly.wait + t.fly.span - t.fly.t);
        continue;
      }
      const wait = turn++ * LEAVE_GAP[kind];
      const to = this.away(k);
      if (bin) this.hop(k, to, wait);
      else this.launch(k, { type: "leave", wait, span: LEAVE, x1: this.wobble(k) * 6, y1: to.y });
      end = Math.max(end, wait + (bin ? HOP : LEAVE));
    }
    this.later = { wait: end + (bin ? 0.12 : 0.02), run: () => this.comeBack(first, GAP[kind]) };
  }

  /** Picks up thing `from` and everything above it. */
  grab(from: number) {
    this.begin();
    const j = Math.max(from, 0);
    this.later = null;
    // Things still in the bin or above the frame come to the hand, or go home if they lie lower.
    this.things.forEach((t, k) => {
      if (k >= j) {
        this.take(k);
        t.rattle = 0;
        t.mode = "held";
      } else if ((t.mode === "away" || t.fly?.type === "leave" || t.fly?.type === "hop")) this.goHome(k, k * 0.03);
    });
    this.cancel();
    if (this.plan.kind === "papers" && j === 1) this.trace();
    const t = this.things[j];
    this.grip = { from: j, x: t.x, y: t.y, at: { x: t.x, y: t.y }, age: 0, lag: 0 };
    this.grip.lag = Math.min(0.022, 0.26 / Math.max(1, this.things.length - j));
    this.trail = [];
  }

  /** Moves the hand to `dx, dy` from where it picked up. */
  move(dx: number, dy: number, time: number) {
    const g = this.grip;
    if (!g) return;
    g.x = g.at.x + dx;
    g.y = g.at.y + dy;
    this.trail.push({ t: time, y: g.y });
    while (this.trail.length > 1 && time - this.trail[0].t > 80) this.trail.shift();
    const { air } = this.plan;
    const last = this.things[g.from].y;
    const [a] = this.trail;
    if (g.y < -air && last > 1 - air && time > a.t) this.hit(((a.y - g.y) / (time - a.t)) * 600);
    this.limit();
    if (this.still) this.follow(1);
  }

  /** Lets go. `time` is now; without it nothing is thrown. */
  release(time?: number) {
    const g = this.grip;
    if (!g) return;
    let v0 = 0;
    const [a] = this.trail;
    const b = this.trail[this.trail.length - 1];
    if (time !== undefined && a && b && b.t > a.t && time - b.t < 60) v0 = clamp(((b.y - a.y) / (b.t - a.t)) * 1000, -1117, 0);
    this.letGo(v0);
  }

  /** From the keyboard: keeps the top `count` things in the air. */
  lift(count: number) {
    const from = this.things.length - count;
    const was = this.grip?.from ?? this.things.length;
    if (!count) return this.letGo();
    if (this.grip && from > was) {
      for (let k = was; k < from; k++) this.fall(k, 0, 0);
      this.grip.from = from;
    } else {
      this.grab(from);
    }
    const g = this.grip!;
    const up = -Math.min(clamp(this.plan.shelf * 0.1, 18, 44), this.plan.air);
    g.at = { x: 0, y: up };
    g.x = 0;
    g.y = up;
    this.limit();
    if (this.still) this.follow(1);
  }

  /** The mouse is over thing `k`, or -1 for none. */
  point(k: number) {
    this.hovered = this.still ? -1 : k;
  }

  /** The first arrival: what was gained lands on what was there before. */
  arrive(delay: number) {
    if (this.state !== "waiting") return;
    if (this.still) return this.settle();
    this.state = "arriving";
    const { kind } = this.plan;
    this.comeBack(BEFORE[kind], ARRIVE_GAP[kind], delay, { hop: ARRIVE_HOP, fall: kind === "parcels" ? PARCEL.time : undefined });
  }

  /** The number presses itself once, and its things hop: what a finger on it would do. */
  nudge() {
    if (this.still || this.grip || this.pressing || this.things.some((t) => t.mode !== "rest")) return;
    const { homes, figure, kind, q } = this.plan;
    this.tap(homes[0].x - (kind === "papers" ? 0 : 26 * q), figure.base - figure.rest * 0.5, { time: 0.14, deep: 8.5, speed: 410 });
  }

  /** Draws the heartbeat on the paper once more, from left to right. */
  trace() {
    if (!this.still) this.beat = 0;
  }

  /** Straight to the finished picture. */
  settle() {
    this.state = "live";
    this.later = null;
    this.grip = null;
    this.things.forEach((t) => Object.assign(t, { x: 0, y: 0, r: 0, mode: "rest", fly: null, on: true, hover: 0, rattle: 0, rattled: 1 }));
    this.open = [0, 0, 0, 0];
    this.beat = 1;
    this.pressed = -1;
    this.auto = null;
    this.dent = this.dentWant = this.rise = 0;
    this.hints = { lift: this.lifted ? 0 : 1, press: this.learned ? 0 : 1 };
    this.knock = 0;
    this.sunk = this.sinkSpeed = this.rock = this.rockSpeed = this.squeeze = 0;
    this.squeezeTime = 1;
    this.alone = 0;
    this.hovered = -1;
  }

  // ── Time ───────────────────────────────────────────────────

  /** Moves everything on by `dt`. Returns whether anything is still to come. */
  step(dt: number) {
    let busy = false;
    if (this.later) {
      busy = true;
      this.later.wait -= dt;
      if (this.later.wait <= 0) {
        const { run } = this.later;
        this.later = null;
        run();
      }
    }
    if (this.grip && !this.still) busy = this.follow(dt) || busy;
    this.things.forEach((t, k) => {
      if (t.fly) {
        busy = true;
        this.flyOn(t, k, dt);
      }
      const want = this.hovered >= 0 && k >= this.hovered && t.mode === "rest" ? PART[this.plan.kind] : 0;
      if (t.hover !== want) {
        busy = true;
        t.hover += (want - t.hover) * (1 - Math.exp(-dt / (want ? 0.028 : 0.044)));
        if (Math.abs(want - t.hover) < 0.08) t.hover = want;
      }
      if (t.rattled < 1) {
        busy = true;
        t.rattled = Math.min(1, t.rattled + dt / RATTLE.time);
        t.rattle = RATTLE.turn * 1.4 * (1 - t.rattled) ** 2 * Math.sin(t.rattled * 22);
      }
    });
    // A thing cannot sink into the one under it while that one is still bouncing.
    for (let k = 1; k < this.things.length; k++) {
      const under = this.things[k - 1];
      const t = this.things[k];
      if (under.fly?.type === "thrown" && t.fly && t.fly.type !== "hop" && t.fly.type !== "leave") t.y = Math.min(t.y, under.y);
      else if (under.fly?.type === "bounce" && (t.mode === "rest" || t.fly?.type === "bounce")) t.y = Math.min(t.fly ? t.y : 0, under.y);
      else if (t.mode === "rest") t.y = 0;
    }
    busy = this.cushion(dt) || busy;
    busy = this.fades(dt) || busy;
    return this.springs(dt) || busy;
  }

  /** The finger, if there is one, and the dent it makes. */
  private cushion(dt: number) {
    let busy = false;
    if (this.pressing) {
      this.pressed += dt;
      const to = this.deep(this.pressed);
      if (!this.still && Math.abs(to - this.sunk) > 0.04) {
        busy = true;
        this.sunk += (to - this.sunk) * (1 - Math.exp(-dt / SINK.ease));
      } else this.sunk = to;
      if (this.pressed < SINK.time) busy = true;
      if (this.auto) {
        busy = true;
        this.auto.left -= dt;
        if (this.auto.left <= 0) {
          const { speed } = this.auto;
          this.spring();
          this.throw(speed);
        }
      }
    }
    if (this.dent !== this.dentWant) {
      busy = true;
      this.dent += (this.dentWant - this.dent) * (1 - Math.exp(-dt / (this.dentWant > this.dent ? 0.028 : 0.06)));
      if (Math.abs(this.dentWant - this.dent) < 0.01) this.dent = this.dentWant;
    }
    // With less to carry the cushion fills out again. What only changed places on the plank weighs the same.
    const gone = this.things.filter((t) => t.mode === "held" || (!this.plan.bin && !t.on)).length;
    const rise = this.still ? 0 : (LIGHTER * this.plan.q * gone) / this.things.length;
    if (this.rise !== rise) {
      busy = true;
      this.rise += (rise - this.rise) * (1 - Math.exp(-dt / 0.06));
      if (Math.abs(rise - this.rise) < 0.03) this.rise = rise;
    }
    return busy;
  }

  /** The two hints, and the heartbeat. */
  private fades(dt: number) {
    let busy = false;
    const up = this.plan.kind === "papers" && (this.apart || -this.things[1].y > 6);
    for (const [hint, want, time] of [["lift", up || this.lifted ? 0 : 1, 0.12], ["press", this.learned ? 0 : 1, 0.3]] as const) {
      const has = this.hints[hint];
      if (has === want) continue;
      busy = true;
      this.hints[hint] = this.still ? want : clamp(has + (Math.sign(want - has) * dt) / time, 0, 1);
    }
    if (this.beat < 1) {
      busy = true;
      this.beat = Math.min(1, this.beat + dt / BEAT);
    }
    return busy;
  }

  /** Each hand opens or closes on what is at its height, as far as it gets in `dt`. Returns whether one moved. */
  private grasp(dt: number) {
    let busy = false;
    this.plan.hands.forEach((hand, i) => {
      // It holds on only while the tower is taller than its top finger, so it never lies across a coin's face.
      const { t, r, flat } = this.plan.coin;
      const level = hand.at * this.things.length + (21 * this.plan.k + r * flat) / t;
      const held = this.things[Math.min(this.things.length - 1, Math.floor(level))];
      const want = held.mode !== "away" && Math.hypot(held.x, held.y) <= OFF ? 0 : 1;
      if (this.open[i] === want) return;
      busy = true;
      this.open[i] = clamp(this.open[i] + (Math.sign(want - this.open[i]) * dt) / 0.14, 0, 1);
    });
    return busy;
  }

  private springs(dt: number) {
    let busy = false;
    if (!this.pressing && (this.sunk || this.sinkSpeed)) {
      busy = true;
      for (let left = dt; left > 0; left -= 0.004) {
        const d = Math.min(left, 0.004);
        this.sinkSpeed += (-420 * this.sunk - 18 * this.sinkSpeed) * d;
        this.sunk += this.sinkSpeed * d;
      }
      if (Math.abs(this.sunk) < 0.04 && Math.abs(this.sinkSpeed) < 2) this.sunk = this.sinkSpeed = 0;
    }
    if (this.rock || this.rockSpeed) {
      busy = true;
      for (let left = dt; left > 0; left -= 0.004) {
        const d = Math.min(left, 0.004);
        this.rockSpeed += (-440 * this.rock - 15 * this.rockSpeed) * d;
        this.rock += this.rockSpeed * d;
      }
      if (Math.abs(this.rock) < 0.02 && Math.abs(this.rockSpeed) < 0.6) this.rock = this.rockSpeed = 0;
    }
    const short = this.value() < 10 ? 1 : 0;
    if (!this.plan.alone && this.alone !== short) {
      busy = true;
      this.alone = clamp(this.alone + (short ? dt / 0.12 : -dt / 0.08), 0, 1);
    }
    busy = this.grasp(dt) || busy;
    if (this.squeezeTime < 1) {
      busy = true;
      this.squeezeTime = Math.min(1, this.squeezeTime + dt / 0.3);
      this.squeeze = Math.sin(this.squeezeTime * Math.PI) * 5 * this.plan.k;
      if (this.squeezeTime === 1) this.squeeze = 0;
    }
    return busy;
  }

  private flyOn(t: Thing, k: number, dt: number) {
    const f = t.fly!;
    if (f.wait > 0) {
      f.wait -= dt;
      if (f.wait > 0) return;
      dt = -f.wait;
      f.wait = 0;
    }
    if (f.type === "leave" || (f.type === "hop" && f.x1)) t.on = false;
    f.t = Math.min(f.span, f.t + dt);
    const u = f.t / f.span;
    if (f.type === "leave") {
      t.y = f.y0 + (f.y1 - f.y0) * u * u;
      t.x = f.x0 + (f.x1 - f.x0) * u;
      t.r = f.r0 + this.wobble(k) * 7 * u * u;
    } else if (f.type === "fall") {
      const s = u * f.natural;
      const g = (-2 * (f.y0 + f.v0 * f.natural)) / f.natural ** 2;
      const back = out3(Math.min(1, f.t / Math.min(f.span, SLIDE)));
      t.y = Math.min(0, f.y0 + f.v0 * s + (g * s * s) / 2 - f.arc * 4 * u * (1 - u));
      t.x = f.x0 * (1 - back);
      t.r = f.r0 * (1 - (f.span > 0.3 ? smooth(u) : back));
    } else if (f.type === "thrown") {
      if (f.roof && f.t > f.roof.at) {
        const { at, speed, down } = f.roof;
        if (f.t - dt <= at && k === this.things.length - 1) this.hit(speed);
        const s = ((f.t - at) * down) / (f.span - at);
        t.y = Math.min(0, -this.plan.air + BACK * speed * s + (AIR * s * s) / 2);
      } else t.y = Math.min(0, f.y0 + f.v0 * f.t + (AIR * f.t * f.t) / 2);
      t.x = f.x0 * (1 - u) + Math.sin(u * Math.PI) * this.wobble(k) * f.arc * 0.8 * this.plan.k;
      t.r = (f.r0 * (1 - u) + Math.sin(u * Math.PI) * this.wobble(k + 2) * f.arc) * (u < 1 ? 1 : 0);
    } else if (f.type === "bounce") {
      t.y = -f.arc * 4 * u * (1 - u);
    } else {
      this.arcOver(t, f, u);
    }
    if (u < 1) return;
    t.fly = null;
    t.x = f.x1;
    t.y = f.y1;
    t.r = f.r1;
    if (f.type === "leave" || (f.type === "hop" && f.x1)) {
      t.mode = "away";
      return;
    }
    t.mode = "rest";
    if (f.type !== "bounce") this.land(t, k, f);
  }

  /** Something has met the oak. */
  private hit(speed: number) {
    if (speed > KNOCK && !this.still) this.knock = Math.max(this.knock, speed);
  }

  /** Up out of the bin, over its rim and down on the other side. */
  private arcOver(t: Thing, f: Flight, u: number) {
    const { crate, homes } = this.plan;
    const rim = -crate.h - homes[0].y;
    const k = this.things.indexOf(t);
    const over = rim - (this.plan.phone ? 9 : 20) - homes[k].y;
    const top = Math.min(over, f.y0, f.y1);
    if (Math.abs(f.x1 - f.x0) < 4) {
      t.x = f.x1;
      t.y = f.y0 + (f.y1 - f.y0) * u * u;
      t.r = f.r0 + (f.r1 - f.r0) * u;
      return;
    }
    const up = Math.sqrt(f.y0 - top + 0.01);
    const down = Math.sqrt(f.y1 - top + 0.01);
    const peak = up / (up + down);
    t.y = u < peak ? top + (f.y0 - top) * (1 - u / peak) ** 2 : top + (f.y1 - top) * ((u - peak) / (1 - peak)) ** 2;
    // Sideways only while it is clear of the rim.
    const clear = rim - 4 - homes[k].y;
    const reach = Math.max(1, clear - top);
    const from = f.x0 < f.x1 || f.y0 > clear ? peak * (1 - Math.min(1, Math.sqrt(reach / Math.max(reach, f.y0 - top)))) : 0;
    const to = peak + (1 - peak) * Math.min(1, Math.sqrt(reach / Math.max(reach, f.y1 - top)));
    const s = smooth(clamp((u - from) / Math.max(0.01, to - from), 0, 1));
    t.x = f.x0 + (f.x1 - f.x0) * s;
    t.r = f.r0 + (f.r1 - f.r0) * s + Math.sin(s * Math.PI) * 9 * Math.sign(f.x1 - f.x0);
  }

  private land(t: Thing, k: number, f: Flight) {
    const { kind, phone } = this.plan;
    const fresh = !t.on;
    const thrown = f.type === "thrown";
    t.on = true;
    const hit = f.type === "hop" ? 1 : thrown ? clamp(-f.v0 / 760, 0.3, 1) : clamp(((-f.y0 + 14) / f.span) / 500, 0.25, 1);
    const done = this.things.every((o) => o.on);
    const last = done && fresh;
    const gained = this.state === "arriving" && kind === "parcels";
    const amount = gained ? PARCEL.press : last ? LAST_PRESS : kind === "papers" && !k ? 2 : PRESS[kind] * (fresh ? 1 : 0.6);
    const scale = PUSH * this.plan.q;
    if (!this.pressing) this.sinkSpeed = Math.min(this.sinkSpeed + amount * scale * (0.4 + 0.6 * hit), LAST_PRESS * scale);
    if (kind === "papers") this.rockSpeed += (k ? 1.6 : 0.5) * 36 * hit;
    if (kind === "coins" && last) this.squeezeTime = 0;
    if (kind === "coins" && k === this.things.length - 1 && (last || thrown)) {
      t.rattled = thrown ? 0.3 : 0;
    }
    const high = (gained ? PARCEL.jump / hit : kind === "coins" ? 2.4 : 3) * hit * (phone ? 0.5 : 1);
    if (high > 0.6) this.launch(k, { type: "bounce", arc: high, span: 2 * Math.sqrt((2 * high) / GRAVITY) }, true);
    if (done && this.state === "arriving") this.state = "live";
  }

  // ── Holding ────────────────────────────────────────────────

  /** Keeps the held thing in its bay, above its place, and partly in sight. */
  private limit() {
    const g = this.grip!;
    const { homes, shelf, w, kind, phone, air } = this.plan;
    const reach = reachOf(this.plan, g.from);
    const home = homes[g.from];
    g.x = clamp(g.x, Math.min(0, reach.left + 3 - home.x), Math.max(0, w - reach.right - 3 - home.x));
    // A coin is thin and starts near the top, so less of it need stay in sight.
    const sight = kind === "coins" ? (phone ? 16 : 22) - reach.bottom : 24;
    g.y = clamp(g.y, Math.max(-air, Math.min(0, sight - shelf - home.y)), 0);
  }

  /** Each held thing follows the one under it, a moment late, so a tall pile bends. */
  private follow(dt: number) {
    const g = this.grip!;
    const { pitch, homes, w } = this.plan;
    let moving = false;
    g.age += dt;
    for (let k = g.from; k < this.things.length; k++) {
      const t = this.things[k];
      const lead = k === g.from;
      const to = lead ? g : this.things[k - 1];
      const lag = this.still ? 0 : lead ? 0.035 * (1 - Math.min(1, g.age / 0.16)) : g.lag + 0.05 * (1 - Math.min(1, g.age / 0.2));
      const near = lag > 0.001 ? 1 - Math.exp(-dt / lag) : 1;
      const reach = reachOf(this.plan, k);
      const wasX = t.x;
      const wasY = t.y;
      t.x += (to.x - t.x) * near;
      t.y += (to.y - t.y) * near;
      if (!lead) {
        const most = this.plan.kind === "coins" ? this.plan.coin.r * 0.2 : pitch * 0.5;
        t.x = clamp(t.x, to.x - most, to.x + most);
        // Nothing passes through the thing under it.
        if (g.age > 0.12) t.y = Math.min(t.y, to.y);
      }
      t.x = clamp(t.x, reach.left - homes[k].x, w - reach.right - homes[k].x);
      if (Math.abs(to.x - t.x) < 0.05) t.x = to.x;
      if (Math.abs(to.y - t.y) < 0.05) t.y = to.y;
      const speed = dt > 0 ? (t.x - wasX) / dt : 0;
      const lean = this.still ? 0 : clamp(lead ? -speed / 90 : (Math.atan2(t.x - to.x, pitch) * 180) / Math.PI / 1.5, -TILT, TILT);
      t.r += (lean - t.r) * (1 - Math.exp(-dt / 0.05));
      if (Math.abs(t.r) < 0.03 && Math.abs(lean) < 0.03) t.r = 0;
      t.on = Math.hypot(t.x, t.y) <= OFF;
      if (Math.abs(t.x - wasX) > 0.01 || Math.abs(t.y - wasY) > 0.01 || t.r) moving = true;
    }
    return moving;
  }

  private letGo(v0 = 0) {
    const g = this.grip;
    if (!g) return;
    this.grip = null;
    if (this.still) return this.settle();
    const count = this.things.length - g.from;
    const gap = Math.min(GAP[this.plan.kind], 0.6 / count);
    for (let k = g.from; k < this.things.length; k++) this.fall(k, v0, (k - g.from) * gap);
  }

  // ── Flights ────────────────────────────────────────────────

  private launch(k: number, f: Partial<Flight> & { type: Flight["type"] }, keep = false) {
    if (!keep) this.take(k);
    const t = this.things[k];
    t.mode = "fly";
    t.fly = { wait: 0, t: 0, span: f.natural ?? 0.1, natural: 0.1, x0: t.x, y0: t.y, r0: t.r, x1: 0, y1: 0, r1: 0, v0: 0, arc: 0, ...f };
  }

  /** Falls home from where it is. Things higher up take a little longer, so they land one after another. */
  private fall(k: number, v0: number, extra: number) {
    const t = this.things[k];
    this.take(k);
    // Thrown by hand, it gets no further than the oak.
    v0 = Math.max(v0, -Math.sqrt(2 * GRAVITY * Math.max(0, this.plan.air + t.y)));
    const top = -t.y + (v0 * v0) / (2 * GRAVITY);
    const natural = Math.max(0.09, -v0 / GRAVITY + Math.sqrt((2 * top) / GRAVITY));
    // Dragged out sideways without being lifted, it hops back on instead of sliding.
    const arc = -t.y < 24 ? Math.min(22, Math.abs(t.x) * 0.2) : 0;
    this.launch(k, { type: "fall", v0, natural, span: Math.max(natural, Math.abs(t.x) > 3 ? SLIDE : 0.09) + extra, arc });
  }

  private hop(k: number, to: Spot, wait: number, span = HOP) {
    this.things[k].rattle = 0;
    this.launch(k, { type: "hop", wait, span, x1: to.x, y1: to.y, r1: to.r ?? 0 });
  }

  private goHome(k: number, wait: number) {
    if (this.plan.bin) return this.hop(k, { x: 0, y: 0 }, wait);
    this.fall(k, 0, wait);
  }

  /** Things from `first` up land one after another, lowest first. */
  private comeBack(first: number, gap: number, delay = 0, time: { hop?: number; fall?: number } = {}) {
    const { bin } = this.plan;
    let landing = delay;
    for (let k = first; k < this.things.length; k++) {
      const i = k - first;
      if (bin) {
        this.hop(k, { x: 0, y: 0 }, delay + i * gap, time.hop);
        continue;
      }
      this.putAway(k);
      const t = this.things[k];
      t.x = this.wobble(k) * 5;
      t.r = this.wobble(k) * 6;
      const span = time.fall ?? Math.sqrt((-2 * t.y) / GRAVITY);
      if (!i) landing += span;
      this.launch(k, { type: "fall", natural: span, span, wait: Math.max(0, landing + i * gap - span) });
    }
  }

  private begin() {
    // Someone started before the things had arrived. Let the ones that stay put come in as they were.
    if (this.state === "waiting") this.arrive(0);
    this.state = "live";
  }

  private take(k: number) {
    const t = this.things[k];
    t.y -= t.hover;
    t.hover = 0;
    t.fly = null;
  }

  private away(k: number): Spot {
    const { bin, homes, shelf, kind, coin } = this.plan;
    if (bin) return { x: bin[k].x - homes[k].x, y: bin[k].y - homes[k].y, r: bin[k].r };
    return { x: 0, y: -(shelf + homes[k].y) - (kind === "coins" ? coin.r * coin.flat : 0) - 30 * this.plan.k };
  }

  private putAway(k: number) {
    Object.assign(this.things[k], { r: 0, ...this.away(k), mode: "away", fly: null, on: false, hover: 0, rattle: 0, rattled: 1 });
  }

  /** Waiting to be seen: what was there before stands in its place, and the rest is out of sight or in the bin. */
  private asBefore() {
    this.settle();
    this.state = "waiting";
    for (let k = BEFORE[this.plan.kind]; k < this.things.length; k++) this.putAway(k);
    this.grasp(1);
  }

  /** A small fixed difference for each thing, -1 to 1. */
  private wobble(k: number) {
    return Math.sin(k * 12.9 + 4) * (this.plan.kind === "papers" ? 0.35 : 1);
  }

  // ── Touching ───────────────────────────────────────────────

  /** The thing at a point in the bay, or -1 for the wall and the bin. A finger may miss by `slack`. */
  at(x: number, y: number, slack = 0) {
    const { homes, shelf, crate, bin } = this.plan;
    const over = bin && Math.abs(x - crate.x) < crate.w / 2 && y > shelf - crate.h;
    for (const [crown, miss] of slack && !over ? [[0, 0], [1, 0], [1, slack]] : [[0, 0], [1, 0]])
      for (let k = this.things.length - 1; k >= 0; k--) {
        const t = this.things[k];
        if (t.mode === "away") continue;
        const reach = reachOf(this.plan, k);
        const dx = x - homes[k].x - t.x;
        const dy = y - shelf - homes[k].y - t.y;
        const top = crown ? Math.max(reach.top, reach.crown + reach.top) : reach.top;
        if (dx >= -reach.left - miss && dx <= reach.right + miss && dy <= reach.bottom + miss && dy >= -top - miss) return k;
      }
    return -1;
  }
}

export const inBin = (bay: Bay, k: number) => {
  const { bin, homes, crate } = bay.plan;
  const t = bay.things[k];
  return !!bin && Math.abs(homes[k].x + t.x - bin[k].x) < 6 && homes[k].y + t.y > -crate.h;
};
