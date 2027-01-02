import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { CSSProperties, FocusEvent, KeyboardEvent, MouseEvent, PointerEvent } from "react";
import { useReducedMotion } from "framer-motion";
import { onRevive } from "../../ui/revive";
import { AIR, glideIntoView, readRoom, useRoom } from "../../ui/stage/stage";
import { passing, useRest, whenResting } from "../cases/rest";
import { Bay } from "./dropMotion";
import { Art, drawBay, drawFrame, drawWall, makeArt, prepare } from "./dropArt";
import { Cushion, Type } from "./cushion";
import { bring, sheetsFor } from "./load";
import { Plan, makePlan } from "./dropPlan";

/*
 * Four numbers in an oak cabinet, sewn from cotton and stuffed, each carrying on its head the things it
 * counts. Press a number and it sinks; let go and everything on it jumps. Lift things off and it counts what
 * is left. Let go, they drop back, and it is true again. The words under a number lead to where it comes from.
 *
 * One loop moves all four bays. It redraws only those that changed and stops when nothing moves.
 */

interface Item {
  value: number;
  prefix?: string;
  suffix: string;
  label: string;
  /** Where the number comes from, and the words in the label that lead there. */
  to: string;
  door: string;
}

const NAMES = [
  "Press the number and seven parcels jump. There were five before. Arrow keys lift them.",
  "Press the number and seven saved pieces of steel jump. Arrow keys lift them.",
  "Press the number and thirty coins of one lakh rupees jump, held by four people. Arrow keys lift them.",
  "Press the number and the patent filing jumps off the IEEE paper under it. Arrow keys lift them.",
];

/** How a pile opens when its caption is pointed at: from which thing up, how far, and how long it takes. */
function opening(p: Plan) {
  const { kind, phone } = p;
  if (kind === "parcels") return { from: 5, up: p.pitch * 0.5, x: 0, r: 0, time: 0.18 };
  if (kind === "offcuts") return { from: 4, up: 13 * p.k, x: 0, r: 0, time: 0.16 };
  // There is little wall above the coins, so the upper ones are also set aside, away from the words.
  if (kind === "coins") return { from: 13, up: phone ? 6 : 10, x: phone ? -6 : -10, r: -2.5, time: 0.2 };
  // The folder goes up as far as there is wall over it, and the heartbeat on the paper is drawn again.
  return { from: 1, up: Math.max(8, Math.min(34 * p.k, p.shelf + p.homes[1].y - p.folder.h - 8)), x: 0, r: -1.5, time: 0.3 };
}

/** A bay whose pile also opens for its caption. Nothing opens while something is still on its way down. */
class Pile extends Bay {
  asked = false;
  private over = false;
  /** How far it has opened for the caption, 0 to 1. */
  private part = 0;
  /** What each thing and hand had of its own, before the opening was added. */
  private own: number[] = [];
  private grips: number[] = [];

  get resting() {
    return this.state === "live" && !this.holding && !this.pressing && this.things.every((t) => t.mode === "rest");
  }
  /** Its caption is pointed at, and nothing is in the way of opening. */
  private get wanted() {
    return this.asked && !this.over && !this.still && this.resting;
  }
  get parted() {
    return this.part > 0;
  }

  point(k: number) {
    this.over = k >= 0 && this.resting;
    super.point(this.over ? k : -1);
  }

  settle() {
    super.settle();
    this.part = 0;
    this.apart = false;
    this.asked = this.over = false;
    this.own = [];
    this.grips = [];
  }

  step(dt: number) {
    const { from, up, x, r, time } = opening(this.plan);
    const want = this.wanted;
    if (!want && this.part && this.plan.kind === "papers" && this.resting) {
      // Let go of, the folder falls back by its own weight.
      this.part = 0;
      this.own = [];
      this.grab(from);
      this.release();
    }
    // The opening comes off, everything moves on by itself, and the opening goes back on.
    this.own.forEach((hover, k) => this.things[k].mode === "rest" && Object.assign(this.things[k], { x: 0, r: 0, hover }));
    this.grips.forEach((open, i) => (this.open[i] = open));
    this.own = [];
    this.grips = [];
    const moving = super.step(dt);
    const was = this.part;
    if (want && !was && this.plan.kind === "papers") this.trace();
    this.part = Math.min(1, Math.max(0, was + (want ? dt : -dt) / time));
    this.apart = this.part > 0;
    if (this.part) {
      const u = 1 - (1 - this.part) ** 3;
      const lean = Math.sin((r * Math.PI) / 180) * this.plan.pitch;
      this.things.forEach((t, k) => {
        if (k < from || t.mode !== "rest") return;
        this.own[k] = t.hover;
        t.hover += up * u;
        t.x = (x + lean * (k - from)) * u;
        t.r = r * u;
      });
      // Hands on the part that moved let go of it.
      this.plan.hands.forEach((hand, i) => {
        if (hand.at * this.things.length < from) return;
        this.grips[i] = this.open[i];
        this.open[i] = Math.max(this.open[i], u);
      });
    }
    // Until it is where it should be there is more to come. Two frames can carry the same time, and nothing moves
    // between them; and the pile may have come to rest only now, with its caption still waiting.
    return moving || this.part !== was || this.part !== (this.wanted ? 1 : 0);
  }
}

/** In an ordinary window the cabinet stops this much short, so that its captions end above the foot of the window. */
const FOOT = 28;

/** The page sliding under a mouse that lies still sends moves as well. Only a hand on the mouse counts. */
const byHand = (e: PointerEvent) => e.pointerType === "mouse" && !!(e.movementX || e.movementY);

const WALL: CSSProperties = { background: "linear-gradient(#2F3892,#28307F)" };
const INDIGO = "#1B2160";
/** Width of the oak round and between the bays, px. Phones have none. */
const BAR = 8;

interface Layout {
  width: number;
  phone: boolean;
  /** Height of the picture and number, and of the caption strip under each bay. */
  stage: number;
  strips: number[];
  plans: Plan[];
}

interface Press {
  id: number;
  x: number;
  y: number;
  touch: boolean;
  /** Where in the bay it began. */
  at: { x: number; y: number };
  /** Where the pointer is now, in the window. */
  now: { x: number; y: number };
  dragging: boolean;
  /** It began on the number, so it presses and never lifts. */
  number: boolean;
}

/** Keeps "sub-contracting" on one line, and "my" with the word after it where the line has room for both. */
const whole = (text: string) =>
  text.split(/(\S+-\S+|\bmy \S+)/).map((t, i) => (i % 2 ? <span key={i} className={t.includes("-") ? "whitespace-nowrap" : "[@media(min-width:1340px)]:whitespace-nowrap"}>{t}</span> : t));

/** The words that lead on are underlined with a thread. It breaks around a "g", and its length is --sewn. */
const THREAD: CSSProperties = {
  backgroundImage: "linear-gradient(#FFC63D,#FFC63D)",
  backgroundRepeat: "no-repeat",
  backgroundPosition: "0 calc(1.13em + 4px)",
  backgroundSize: "var(--sewn, 0%) var(--thick, 2px)",
  textShadow: [-2, -1, 1, 2].map((x) => `${x}px 0 ${INDIGO}`).join(),
  transition: "background-size 120ms cubic-bezier(.22,1,.36,1)",
};

/** Runs `cb` when the browser has nothing better to do. Returns the way to stop. */
function atLeisure(cb: () => void) {
  if (window.requestIdleCallback) {
    const id = window.requestIdleCallback(cb, { timeout: 1500 });
    return () => window.cancelIdleCallback(id);
  }
  const id = window.setTimeout(cb, 60);
  return () => window.clearTimeout(id);
}

const fontsFor = () =>
  Promise.all([
    document.fonts.load('700 60px "Anek Latin"', "₹L IEEE paper 0123456789%"),
    document.fonts.load("700 18px Mukta", "Patent filing Waste Used"),
    document.fonts.load("400 17px Mukta", "abc"),
  ]);

export function Drop({ items }: { items: Item[] }) {
  const still = !!useReducedMotion();
  const { room, natural } = useRoom();
  const cabinet = useRef<HTMLDivElement>(null);
  const captions = useRef<(HTMLAnchorElement | null)[]>([]);
  const stages = useRef<(HTMLDivElement | null)[]>([]);
  const canvases = useRef<(HTMLCanvasElement | null)[]>([]);
  const walls = useRef<(HTMLCanvasElement | null)[]>([]);
  const frame = useRef<HTMLCanvasElement>(null);
  const [layout, setLayout] = useState<Layout | null>(null);
  const [fonts, setFonts] = useState(false);

  const bays = useRef<Pile[]>([]);
  const art = useRef<Art[]>([]);
  const numbers = useRef<Cushion[]>([]);
  const sewn = useRef<boolean[]>([]);
  /** When the latest thread began, ms. */
  const thread = useRef(0);
  const loop = useRef({ id: 0, last: 0, seen: false, dirty: new Set<number>() });
  const press = useRef<(Press | null)[]>([]);
  /** A drag and a press on a number end in a click too. This tells them from a click on a thing. */
  const spent = useRef(false);
  const lifted = useRef([0, 0, 0, 0]);
  const touched = useRef(false);
  const focused = useRef(0);

  // ── Sizes ──────────────────────────────────────────────────

  const arrange = useCallback(() => {
    const box = cabinet.current;
    if (!box) return;
    const phone = window.innerWidth < 768;
    const width = box.clientWidth;
    const w = stages.current[0]!.clientWidth;
    const strip = captions.current.map((n) => n!.offsetHeight);
    const strips = phone
      ? [0, 0, 2, 2].map((r) => Math.max(strip[r], strip[r + 1]))
      : strip.map(() => Math.max(...strip));
    const full = phone ? (natural ? 577 : Math.min(room, 660)) : Math.min((natural ? 523 : room) - FOOT, 660);
    // Narrow bays in a tall window are kept in proportion: the piles cannot grow with the wall above them.
    const stage = Math.floor(phone ? (full - 4 - strips[0] - strips[2]) / 2 : Math.min(full - 16 - strips[0], w * 1.95));
    const bay = { w, h: stage, phone };
    setLayout((was) => {
      if (was && was.width === width && was.stage === stage && was.phone === phone && was.strips.join() === strips.join() && was.plans[0].w === w) return was;
      return { width, phone, stage, strips, plans: items.map((_, i) => makePlan(i, bay, items)) };
    });
  }, [items, room, natural]);

  useLayoutEffect(() => {
    arrange();
    const sizes = new ResizeObserver(arrange);
    sizes.observe(cabinet.current!);
    return () => sizes.disconnect();
  }, [arrange]);

  useEffect(() => {
    let on = true;
    const ready = () => {
      if (!on) return;
      // The words are wider or narrower now, so everything measured from them is measured again.
      setLayout(null);
      setFonts(true);
    };
    const slow = window.setTimeout(ready, 2500);
    fontsFor().then(ready, ready).finally(() => window.clearTimeout(slow));
    return () => {
      on = false;
      window.clearTimeout(slow);
    };
  }, []);
  useLayoutEffect(() => {
    if (!layout) arrange();
  }, [layout, arrange]);

  // ── The loop ───────────────────────────────────────────────

  /**
   * Once a number has all it carries and has come back up under it, the thread under its caption is drawn,
   * one caption after another. Once, and then it stays.
   */
  const sew = useCallback((i: number) => {
    const link = captions.current[i];
    if (sewn.current[i] || !link) return;
    sewn.current[i] = true;
    link.style.setProperty("--sewn", "100%");
    const door = link.querySelector("[data-door]");
    if (bays.current[i].still || !door) return;
    const now = performance.now();
    thread.current = Math.max(now + 600, thread.current + 120);
    const long = [...door.getClientRects()].reduce((sum, line) => sum + line.width, 0);
    door.animate([{ backgroundSize: "0% var(--thick, 2px)" }, { backgroundSize: "100% var(--thick, 2px)" }], {
      delay: thread.current - now,
      duration: Math.min(600, Math.max(320, long * 2)),
      easing: "cubic-bezier(.45,0,.2,1)",
      fill: "backwards",
    });
  }, []);

  const paint = useCallback((i: number) => {
    const bay = bays.current[i];
    const canvas = canvases.current[i];
    if (!bay || !canvas || !art.current[i]) return;
    drawBay(canvas, bay, art.current[i], numbers.current[i], bay.parted);
    if (bay.state === "live") sew(i);
  }, [sew]);

  /** Something flew up against the oak: the whole cabinet feels it. */
  const shake = (speed: number) => {
    const a = Math.min(4, 1 + speed / 190);
    cabinet.current?.animate([0, -a, a * 0.55, -a * 0.3, a * 0.12, 0].map((y) => ({ transform: `translateY(${y}px)` })), { duration: 300, easing: "ease-out" });
  };

  const rest = useRest(cabinet);
  const wake = useCallback(() => {
    const l = loop.current;
    if (l.id || !l.seen) return;
    l.last = 0;
    const tick = (now: number) => {
      if (rest.hold(wake)) return void (l.id = 0);
      const dt = l.last ? Math.min(0.1, (now - l.last) / 1000) : 1 / 60;
      l.last = now;
      let busy = false;
      bays.current.forEach((bay, i) => {
        const changing = bay.step(dt);
        const moving = numbers.current[i].step(dt, bay.value(), bay.still) || changing;
        if (moving || l.dirty.has(i)) paint(i);
        l.dirty.delete(i);
        busy = busy || moving;
        if (bay.knock) shake(bay.knock);
        bay.knock = 0;
      });
      l.id = busy || l.dirty.size ? requestAnimationFrame(tick) : 0;
    };
    l.id = requestAnimationFrame(tick);
  }, [paint]);

  const stir = useCallback((i: number) => {
    loop.current.dirty.add(i);
    wake();
  }, [wake]);

  /** The pictures at the size of this window. Each bay can be made on its own. */
  const drawings = useCallback(({ plans, stage, strips }: Layout, i: number) => {
    const sheets = sheetsFor(plans[i].phone);
    if (!sheets) return;
    const ratio = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
    const canvas = canvases.current[i]!;
    const { w, h, nk, phone } = plans[i];
    if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) {
      canvas.width = Math.round(w * ratio);
      canvas.height = Math.round(h * ratio);
      canvas.style.width = `${canvas.width / ratio}px`;
      canvas.style.height = `${canvas.height / ratio}px`;
    }
    // All four numbers are the same size, so they share their digits.
    const same = art.current.find((a) => a && a.real === sheets.real && a.ratio === ratio && a.type.nk === nk);
    art.current[i] = makeArt(plans[i], sheets, ratio, same?.type ?? new Type(sheets, nk, ratio, phone));
    numbers.current[i].forget();
    drawWall(walls.current[i]!, plans[i], sheets, art.current[i], i);
    if (i === plans.length - 1 && !phone) {
      const box = cabinet.current!;
      // Worked out, not measured: with reduced motion the box still has its old height for a moment.
      const tall = stage + strips[0] + BAR * 2;
      const posts = stages.current.map((n) => n!.offsetLeft - BAR);
      drawFrame(frame.current!, box.clientWidth, tall, [...posts, box.clientWidth - BAR], BAR, sheets, ratio);
    }
    paint(i);
    // What it looks like at rest is put together now, and not in the middle of its arrival.
    const made = art.current[i];
    if (!made.real) return;
    atLeisure(() => {
      if (art.current[i] !== made) return;
      const ready = new Bay(plans[i]);
      ready.settle();
      prepare(ready, made, numbers.current[i]);
    });
  }, [paint]);

  // New sizes, new drawings. The things keep their places.
  useLayoutEffect(() => {
    if (!layout || !fonts) return;
    const { plans, phone } = layout;
    plans.forEach((plan, i) => {
      if (bays.current[i]) bays.current[i].resize(plan);
      else bays.current[i] = new Pile(plan);
      numbers.current[i] ??= new Cushion(items[i].prefix ?? "", items[i].suffix, String(items[i].value).length);
      numbers.current[i].step(1, bays.current[i].value(), true);
      press.current[i] = null;
      lifted.current[i] = 0;
    });
    art.current = [];
    let on = true;
    const stops: (() => void)[] = [];
    const all = () => on && plans.forEach((_, i) => drawings(layout, i));
    all();
    bring(phone, false).then(() => !art.current.length && all(), () => {});
    if (sheetsFor(phone)?.real) return () => void (on = false);
    // The full pictures take the place of the soft ones bay by bay, when the page is not on the move.
    const swap = (i: number) => {
      if (!on || i >= plans.length) return;
      stops.push(
        whenResting(() => {
          if (!on) return;
          drawings(layout, i);
          stops.push(atLeisure(() => swap(i + 1)));
        })
      );
    };
    const ask = () => {
      window.removeEventListener("scroll", ask);
      bring(phone, true).then(() => swap(0), () => {});
    };
    window.addEventListener("scroll", ask, { passive: true });
    stops.push(() => window.removeEventListener("scroll", ask));
    const loaded = () => stops.push(atLeisure(ask));
    if (window.scrollY > 0) ask();
    else if (document.readyState === "complete") loaded();
    else {
      window.addEventListener("load", loaded, { once: true });
      stops.push(() => window.removeEventListener("load", loaded));
    }
    return () => {
      on = false;
      stops.forEach((stop) => stop());
    };
  }, [layout, fonts, items, drawings]);

  // The graphics went away and came back: the same things in the same places, drawn again.
  useEffect(
    () =>
      onRevive(() => {
        if (!layout || !art.current.length) return;
        art.current = [];
        layout.plans.forEach((_, i) => drawings(layout, i));
      }),
    [layout, drawings]
  );

  useEffect(() => {
    if (!layout || !fonts) return;
    bays.current.forEach((bay, i) => {
      bay.still = still;
      if (still) {
        bay.settle();
        numbers.current[i].step(1, bay.value(), true);
        paint(i);
      }
    });
  }, [still, layout, fonts, paint]);

  // ── Coming into view ───────────────────────────────────────

  const ready = !!layout && fonts;
  const phone = !!layout?.phone;
  useEffect(() => {
    const box = cabinet.current;
    if (!ready || !box) return;
    const l = loop.current;
    let hint = 0;
    const rest = () => {
      cancelAnimationFrame(l.id);
      l.id = 0;
      bays.current.forEach((bay, i) => {
        if (bay.state === "waiting") return;
        bay.settle();
        numbers.current[i].step(1, bay.value(), true);
        lifted.current[i] = 0;
        press.current[i] = null;
        paint(i);
      });
    };
    const near = new IntersectionObserver(([e]) => {
      l.seen = e.isIntersecting;
      if (l.seen) {
        moved();
        wake();
      } else rest();
    });
    // What was there before is there from the start. What was gained lands on it, one bay after another.
    const go = (i: number) => {
      l.seen = true;
      bays.current[i].arrive((phone ? i % 2 : i) * 0.18);
      stir(i);
      if (i) return;
      // Left alone, the first number presses itself once, and then the one that says "Press me".
      const nudge = (i: number) => {
        if (touched.current || !l.seen || document.hidden || bays.current[i].asked) return;
        // One thing at a time: not while another bay is still filling.
        if (bays.current.some((bay) => bay.state === "arriving")) return void (hint = window.setTimeout(nudge, 1000, i));
        bays.current[i].nudge();
        stir(i);
        if (!i) hint = window.setTimeout(nudge, 2600, 3);
      };
      hint = window.setTimeout(nudge, 3200, 0);
    };
    let idle = 0;
    const look = (stopped: boolean) => {
      window.clearTimeout(idle);
      const { head } = readRoom();
      const foot = window.innerHeight;
      bays.current.forEach((bay, i) => {
        if (bay.state !== "waiting") return;
        const { top, bottom, height } = stages.current[i]!.getBoundingClientRect();
        const { shelf, plank, figure } = bay.plan;
        const shelfAt = top + shelf;
        const lands = shelfAt >= head && shelfAt + plank.t + Math.min(40, figure.cap) <= foot;
        // On a phone the bays come one row at a time. In a wide window they all wait for the plank, or for a stop short of it.
        const enough = (phone || stopped) && Math.min(bottom, foot) - Math.max(top, head) >= height * 0.4;
        if ((lands || enough) && (stopped || !passing())) go(i);
      });
      if (!bays.current.some((bay) => bay.state === "waiting")) return unwatch();
      if (!stopped) idle = window.setTimeout(() => look(true), 200);
    };
    // Measured only while some of the cabinet is in the window: further down the page every look would cost a layout.
    const moved = () => l.seen && look(false);
    const unwatch = () => {
      window.clearTimeout(idle);
      window.removeEventListener("scroll", moved);
      window.removeEventListener("resize", moved);
    };
    window.addEventListener("scroll", moved, { passive: true });
    window.addEventListener("resize", moved);
    moved();
    near.observe(box);
    const hide = () => document.hidden && rest();
    document.addEventListener("visibilitychange", hide);
    return () => {
      near.disconnect();
      unwatch();
      window.clearTimeout(hint);
      document.removeEventListener("visibilitychange", hide);
      cancelAnimationFrame(l.id);
      l.id = 0;
    };
  }, [ready, phone, wake, stir, paint]);

  // ── Hands on ───────────────────────────────────────────────

  const start = (glide = true) => {
    touched.current = true;
    if (glide) glideIntoView(cabinet.current);
  };
  /** Somebody knows now that a number can be pressed. */
  const learned = () => {
    const last = bays.current.length - 1;
    if (bays.current[last].learned) return;
    bays.current.forEach((bay) => (bay.learned = true));
    stir(last);
  };
  /** And that things can be lifted. */
  const lifting = () => {
    if (bays.current[0].lifted) return;
    bays.current.forEach((bay, i) => {
      bay.lifted = true;
      stir(i);
    });
  };
  const spot = (i: number, x: number, y: number) => {
    const box = stages.current[i]!.getBoundingClientRect();
    return { x: x - box.left, y: y - box.top };
  };
  /** Keeps the pile under the pointer. Measured inside the bay, so it holds while the page scrolls too. */
  const carry = (i: number, time: number) => {
    const p = press.current[i];
    if (!p?.dragging) return;
    const { x, y } = spot(i, p.now.x, p.now.y);
    bays.current[i].move(x - p.at.x, y - p.at.y, time);
    stir(i);
  };
  const release = (i: number, time?: number) => {
    const p = press.current[i];
    press.current[i] = null;
    if (!p?.dragging && !p?.number) return;
    if (!p.number) bays.current[i].release(time);
    // Without a time the finger was the start of a scroll, or went out of the window: nothing flies.
    else if (time === undefined) bays.current[i].cancel();
    else {
      spent.current = true;
      bays.current[i].letUp(p.touch);
      learned();
      start(false);
    }
    stir(i);
    // The page moves only now: under a held pile it would pull it out of the hand.
    if (time !== undefined) glideIntoView(cabinet.current);
  };

  const onDown = (i: number, e: PointerEvent<HTMLButtonElement>) => {
    spent.current = false;
    if (e.button || !e.isPrimary || !bays.current[i]) return;
    const touch = e.pointerType !== "mouse";
    if (!touch) e.currentTarget.setPointerCapture(e.pointerId);
    const at = spot(i, e.clientX, e.clientY);
    const number = at.y > bays.current[i].plan.zone;
    press.current[i] = { id: e.pointerId, x: e.clientX, y: e.clientY, touch, at, now: { x: e.clientX, y: e.clientY }, dragging: false, number };
    if (!number) return;
    bays.current[i].point(-1);
    bays.current[i].press(at.x, at.y);
    stir(i);
  };
  const onMove = (i: number, e: PointerEvent<HTMLButtonElement>) => {
    const bay = bays.current[i];
    if (!bay) return;
    const p = press.current[i];
    if (!p) {
      if (!byHand(e)) return;
      const { x, y } = spot(i, e.clientX, e.clientY);
      const number = y > bay.plan.zone;
      const k = number ? -1 : bay.at(x, y);
      e.currentTarget.style.cursor = number || (bay.plan.bin && k < 0) ? "pointer" : k < 0 ? "default" : "";
      bay.point(k);
      bay.hover(x, y, number);
      if (number) stir(i);
      else wake();
      return;
    }
    if (p.id !== e.pointerId) return;
    p.now = { x: e.clientX, y: e.clientY };
    if (p.number) {
      const { x, y } = spot(i, e.clientX, e.clientY);
      bay.finger(x, y);
      stir(i);
      return;
    }
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    if (!p.dragging) {
      if (p.touch ? Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(dy) : Math.hypot(dx, dy) < 4) return;
      // The wall and the bin are not things. A press there is a tap or nothing.
      const k = bay.at(p.at.x, p.at.y, p.touch ? 14 : 0);
      if (k < 0) return;
      p.dragging = spent.current = true;
      if (p.touch) e.currentTarget.setPointerCapture(e.pointerId);
      lifted.current[i] = 0;
      start(false);
      bay.point(-1);
      bay.grab(k);
      lifting();
    }
    carry(i, e.timeStamp);
  };
  const onClick = (i: number, e: MouseEvent) => {
    const done = spent.current;
    spent.current = false;
    const bay = bays.current[i];
    if ((done && e.detail) || !bay) return;
    start();
    lifted.current[i] = 0;
    bay.point(-1);
    const { figure, bin, homes } = bay.plan;
    // A click on the steel or its bin tells where the steel came from. Anywhere else, and from the keyboard, all of it jumps.
    if (bin && e.detail) bay.toss();
    else {
      bay.release();
      bay.tap(bin ? bay.plan.w / 2 : homes[0].x, figure.base - figure.rest * 0.5, { dent: !e.detail });
      learned();
    }
    stir(i);
  };
  const onKey = (i: number, e: KeyboardEvent) => {
    const bay = bays.current[i];
    if (!bay) return;
    if (e.key === "Enter" && e.repeat) return e.preventDefault();
    const step = { ArrowLeft: 1, ArrowRight: -1, Escape: -99 }[e.key];
    if (!step || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key !== "Escape") e.preventDefault();
    const want = Math.min(bay.things.length, Math.max(0, lifted.current[i] + step));
    if (want === lifted.current[i]) return;
    start();
    lifted.current[i] = want;
    bay.point(-1);
    bay.lift(want);
    lifting();
    stir(i);
  };
  /**
   * Brings all of the cabinet into the window, and says whether it had to. Unlike the glide for play, which
   * comes once a visit, it does so every time.
   */
  const show = () => {
    const { top, bottom, height } = cabinet.current!.getBoundingClientRect();
    const { head } = readRoom();
    const foot = window.innerHeight;
    const spare = foot - head - height;
    if (spare < 0 || (top >= head - 1 && bottom <= foot + 1) || (window.visualViewport?.scale ?? 1) > 1.01) return false;
    const air = Math.min(AIR, spare / 2);
    // "auto" takes smooth or not from index.css, which honours reduced motion.
    window.scrollTo({ top: window.scrollY + (top < head ? top - head - air : bottom - foot + air), behavior: "auto" });
    return true;
  };
  /** Reached by keyboard: once the page has come to rest here, show the whole cabinet. */
  const onFocus = (e: FocusEvent<HTMLElement>) => {
    window.clearTimeout(focused.current);
    if (!e.currentTarget.matches(":focus-visible")) return;
    let was = -1;
    let tries = 4;
    const wait = () => {
      // Looks again after each move: a quick second Tab can cut the first move short.
      if (window.scrollY === was && (!show() || !--tries)) return;
      was = window.scrollY;
      focused.current = window.setTimeout(wait, 120);
    };
    wait();
  };
  /** The caption is pointed at, or left: its pile opens or closes. */
  const hint = (i: number, on: boolean) => {
    const bay = bays.current[i];
    if (!bay || bay.asked === on) return;
    bay.asked = on;
    wake();
  };
  const drop = (i: number) => {
    window.clearTimeout(focused.current);
    if (!lifted.current[i]) return;
    lifted.current[i] = 0;
    bays.current[i].lift(0);
    stir(i);
  };

  // Once a pile is in the hand, the page must not scroll under it.
  useEffect(() => {
    const box = cabinet.current!;
    const hold = (e: TouchEvent) => e.cancelable && press.current.some((p) => p?.dragging) && e.preventDefault();
    const away = () => press.current.forEach((_, i) => release(i));
    // A hand on the page: whatever a focus was about to do is off.
    const hands = ["wheel", "touchstart", "keydown"] as const;
    const mine = () => window.clearTimeout(focused.current);
    hands.forEach((h) => window.addEventListener(h, mine, { passive: true, capture: true }));
    const scrolled = (e: Event) => press.current.forEach((_, i) => carry(i, e.timeStamp));
    window.addEventListener("scroll", scrolled, { passive: true });
    box.addEventListener("touchmove", hold, { passive: false });
    window.addEventListener("blur", away);
    return () => {
      window.removeEventListener("scroll", scrolled);
      hands.forEach((h) => window.removeEventListener(h, mine, { capture: true }));
      window.clearTimeout(focused.current);
      box.removeEventListener("touchmove", hold);
      window.removeEventListener("blur", away);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      ref={cabinet}
      data-cabinet
      className="relative grid grid-cols-2 gap-1 md:grid-cols-4 md:gap-2 md:p-2"
      style={{ background: INDIGO, "--focus": "var(--primary)" } as CSSProperties}
    >
      {items.map((item, i) => {
        const [before, after] = item.label.split(item.door);
        return (
          <div key={item.label} className="flex min-w-0 flex-col">
            <div
              ref={(n) => void (stages.current[i] = n)}
              className="relative overflow-hidden"
              style={{ ...WALL, height: layout?.stage ?? 440 }}
            >
              <canvas ref={(n) => void (walls.current[i] = n)} aria-hidden className="pointer-events-none absolute left-0 top-0" />
              <canvas ref={(n) => void (canvases.current[i] = n)} aria-hidden className="pointer-events-none absolute left-0 top-0" />
              <button
                type="button"
                aria-label={NAMES[i]}
                className="absolute inset-0 h-full w-full cursor-grab touch-pan-y select-none active:cursor-grabbing"
                style={{ outlineOffset: -6, WebkitTouchCallout: "none", WebkitTapHighlightColor: "transparent" }}
                onPointerDown={(e) => onDown(i, e)}
                onPointerMove={(e) => onMove(i, e)}
                onPointerUp={(e) => press.current[i]?.id === e.pointerId && release(i, e.timeStamp)}
                onPointerCancel={() => release(i)}
                onLostPointerCapture={() => release(i)}
                onPointerLeave={() => {
                  bays.current[i]?.point(-1);
                  bays.current[i]?.hover(0, 0, false);
                  wake();
                }}
                onContextMenu={(e) => (e.nativeEvent as globalThis.PointerEvent).pointerType !== "mouse" && e.preventDefault()}
                onClick={(e) => onClick(i, e)}
                onKeyDown={(e) => onKey(i, e)}
                onFocus={onFocus}
                onBlur={() => drop(i)}
              />
            </div>
            <div className="relative shrink-0" style={{ height: layout?.strips[i] }}>
              {/* The words and their box are as wide and tall as plain text. Only the area to press fills the strip. */}
              <a
                ref={(n) => void (captions.current[i] = n)}
                href={item.to}
                draggable={false}
                className="block px-1.5 pb-[5px] pt-1.5 text-center text-[15px] leading-[18.5px] after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:[--sewn:100%] focus-visible:[--thick:4px] focus-visible:after:outline focus-visible:after:outline-[3px] focus-visible:after:-outline-offset-[3px] focus-visible:after:outline-[#FFC63D] active:[--thick:4px] md:px-4 md:pb-2 md:pt-[9px] md:text-[16px] md:leading-[22px] [@media(hover:hover)]:hover:[--thick:4px] [@media(min-width:1100px)]:text-[17px]"
                style={{ color: "#D0D4F2", textWrap: "balance", WebkitTapHighlightColor: "transparent" } as CSSProperties}
                onPointerMove={(e) => byHand(e) && hint(i, true)}
                onPointerLeave={() => hint(i, false)}
                onFocus={(e) => {
                  onFocus(e);
                  if (e.currentTarget.matches(":focus-visible")) hint(i, true);
                }}
                onBlur={() => {
                  window.clearTimeout(focused.current);
                  hint(i, false);
                }}
                onClick={() => window.clearTimeout(focused.current)}
              >
                <span className="sr-only">
                  {item.prefix}
                  {item.value}
                  {item.suffix}{" "}
                </span>
                {whole(before)}
                <span data-door style={THREAD}>
                  {whole(item.door)}
                </span>
                {whole(after)}
              </a>
            </div>
          </div>
        );
      })}
      <canvas ref={frame} aria-hidden className="pointer-events-none absolute left-0 top-0 hidden md:block" />
    </div>
  );
}
