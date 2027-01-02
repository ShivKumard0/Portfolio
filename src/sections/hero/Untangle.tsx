/**
 * A tangled sub-contracting process that pulls straight into a product.
 *
 * One number, `p` (0 = mess, 1 = finished), drives everything. The visitor holds
 * the loose end of the string; pulling it along the rail raises `p`. All motion is
 * written straight to transform / opacity / SVG `d` from a single rAF loop that
 * only runs while something is moving and the stage is on screen.
 *
 * Object colours live in OBJ (UntanglePapers.tsx); page chrome uses theme tokens.
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent, PointerEvent as RPointerEvent, ReactNode } from "react";
import { useReducedMotion } from "framer-motion";
import {
  CHUNK, LEAD, N_CHUNKS, N_SAMPLES, PER_SEG, SCRAPS, SLIPS, TAIL,
  buildString, clamp, cleanPin, easeInOut, easeOut, easeOutBack,
  geometry, lerp, looseSize, loosePos, pathThrough, span, tailPoint,
} from "./UntangleGeometry";
import type { Geo, Pt } from "./UntangleGeometry";
import { useRest } from "../cases/rest";
import { OBJ, PAPERS, STEPS, Scrap, StepCard, Tick } from "./UntanglePapers";

/* left alone, the handle asks to be pulled twice, then shows what pulling does */
const TUGS = [1800, 4500];
const TUG_MS = 850;
const TUG_P = 0.06;
const AUTO_MS = 8000;
/** just past the second tug: anyone moving over the papers holds the clock here */
const HOLD_MS = TUGS[1] + TUG_MS + 50;
const PLAY_MS = 6200;
const SPREAD = 1.5; // how far the first step runs ahead of the last
const FLOW_END = 0.87; // the rest of p is the payoff: the count, stamp, status
const PEEK_MS = 2600;
const ARRIVE_MS = 1900;
/** The papers lie there from the start. What comes in is the last scraps, and the string that ties it all together. */
const LAID = 0.36;
const LATE_SCRAPS = 2;
const PLUCK_MS = 700;
const FLUFF = 10;
/** how far along the story is: still a tangle, papers turning into steps, all six steps in place */
export type Stage = 0 | 1 | 2;
/** from here on every paper is a step, so letting go carries the string the rest of the way */
const NEARLY = 0.84;
const stageAt = (p: number): Stage => (p < 0.3 ? 0 : p < NEARLY ? 1 : 2);

/** Handle position while waiting: a quick pull, then it drops back with one small rebound. */
const tug = (t: number) => {
  const u = Math.max(...TUGS.map((at) => (t >= at && t < at + TUG_MS ? (t - at) / TUG_MS : 0)));
  const v = span(u, 0.35, 1);
  return TUG_P * easeOut(span(u, 0, 0.35)) * Math.exp(-4 * v) * Math.abs(Math.cos(v * Math.PI * 1.5));
};

const local = (t: number, q: number) => clamp(q * (1 + SPREAD) - t * SPREAD);

/** the barcode at the end of the gate step, and the same while nobody has counted there: grey like the other empty boxes */
const BARCODE = "[&>div>span:last-child>span]:transition-opacity [&>div>span:last-child>span]:duration-300";
const UNREAD = "[&>div>span:last-child>span]:opacity-[.16]";

interface Props {
  /** something is in the finished flow: its status and closing stamp replace the usual ones */
  held?: { status: string; bad?: boolean; stamp?: string; notes?: Record<number, string>; uncounted?: boolean; blank?: number[] } | null;
  /** what the button does once the string is straight. Without it, it tangles again. */
  next?: { label: string; busy?: boolean; go: () => void } | null;
  /** drawn over the finished flow */
  overlay?: (g: Geo) => ReactNode;
  /** the foot of the finished window */
  strip?: (g: Geo) => ReactNode;
  onDone?: (done: boolean) => void;
  onStage?: (stage: Stage) => void;
  onPeek?: (peeking: boolean) => void;
  /** someone has started to play */
  onPlay?: () => void;
}

export default function Untangle({ held = null, next = null, overlay, strip, onDone, onStage, onPeek, onPlay }: Props) {
  const reduce = !!useReducedMotion();
  const root = useRef<HTMLDivElement>(null);
  const rail = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [done, setDone] = useState(reduce);
  const [stage, setStage] = useState<Stage>(reduce ? 2 : 0);
  const [peeked, setPeeked] = useState(-1);

  const slipA = useRef<(HTMLDivElement | null)[]>([]);
  const slipB = useRef<(HTMLDivElement | null)[]>([]);
  const slots = useRef<(HTMLDivElement | null)[]>([]);
  const scraps = useRef<(HTMLDivElement | null)[]>([]);
  const pins = useRef<(HTMLDivElement | null)[]>([]);
  const nodes = useRef<(HTMLDivElement | null)[]>([]);
  const chunks = useRef<(SVGGElement | null)[]>([]);
  const fluff = useRef<(HTMLElement | null)[]>([]);
  const strands = useRef<(SVGPathElement | null)[][]>([[], [], []]);
  const drawn = useRef(new WeakMap<SVGPathElement, string>());
  const els = useRef<Record<string, HTMLElement | null>>({});
  const el = (k: string) => (n: HTMLElement | null) => {
    els.current[k] = n;
  };

  const sim = useRef({
    p: reduce ? 1 : 0,
    target: reduce ? 1 : 0,
    mode: (reduce ? "idle" : "auto") as "auto" | "play" | "idle",
    arrived: reduce ? 1 : LAID, // to 1
    here: false, // enough of the stage has been on screen to arrive
    pluckT: PLUCK_MS, pluckY: 0, pluckS: 1, pluckA: 0,
    waited: 0, // ms the rail has been on screen untouched
    railSeen: false,
    playFrom: 0,
    playTo: 1,
    playT: 0,
    playDur: PLAY_MS,
    visible: false,
    raf: 0,
    last: 0,
    // pointer: papers shy away from it a little
    mx: -999, my: -999, push: 0, pushTo: 0,
    peek: -1, peekLeft: 0, peekV: [0, 0, 0, 0, 0, 0],
    done: reduce,
    stage: (reduce ? 2 : 0) as Stage,
    tight: reduce,
  });

  const g = useMemo(() => (size.w ? geometry(size.w, size.h) : null), [size]);
  const model = useMemo(() => (g ? buildString(g) : null), [g]);

  const snapRef = useRef(() => {});

  /* ── draw one frame ──────────────────────────────────────── */
  const draw = useCallback(() => {
    if (!g || !model) return;
    const s = sim.current;
    const { p } = s;
    const q = clamp(p / FLOW_END);
    const R = g.phone ? 60 : 105;

    const nudge = (x: number, y: number, amt: number): Pt => {
      if (s.push < 0.01 || amt < 0.01) return [0, 0];
      const dx = x - s.mx;
      const dy = y - s.my;
      const d = Math.hypot(dx, dy) || 1;
      const f = Math.exp(-(d * d) / (2 * R * R)) * (g.phone ? 9 : 17) * s.push * amt;
      return [(dx / d) * f, (dy / d) * f];
    };

    /* papers: fly to their row and turn over to show the finished card */
    SLIPS.forEach((slip, k) => {
      const a = slipA.current[k];
      const b = slipB.current[k];
      if (!a || !b) return;
      const l = local(k / 5, q);
      const e = easeInOut(l);
      const [mw, mh] = looseSize(slip, g);
      const [mx, my] = loosePos(slip, g);
      const row = g.rows[k];
      const n = nudge(mx, my, 1 - e);
      const pk = easeInOut(s.peekV[k]);
      const lift = Math.sin(Math.PI * e);
      // the first paper lies right under the line above the picture, so it dips as it leaves instead
      const rise = k ? (g.compact ? 12 : 22) : g.compact ? -14 : -5;
      let x = lerp(mx, row.x + row.w / 2, e) + n[0];
      const y = lerp(my, row.y + row.h / 2, e) + n[1] - lift * rise;
      const flip = pk > 0 ? 180 * (1 - pk) : 180 * easeInOut(span(l, 0.3, 0.72));
      const rot = pk > 0 ? (k % 2 ? 5 : -5) * pk : slip.rot * (1 - easeOut(span(l, 0, 0.8)));
      const land = Math.sin(span(l, 0.72, 1) * Math.PI) * 0.025;
      const showA = flip < 90;
      const sA = g.ms * (1 + lift * 0.1 + pk * 0.04);
      const wB = lerp((mw * g.ms * 1.25) / row.w, 1, easeOut(span(flip, 90, 180)));
      const half = showA ? (mw * sA) / 2 : (row.w * wB) / 2;
      if (!showA) x = clamp(x, half + 4, g.W - half - 4);
      a.style.transform = `translate3d(${(x - mw / 2).toFixed(2)}px,${(y - mh / 2).toFixed(2)}px,0) perspective(900px) rotateZ(${rot.toFixed(2)}deg) rotateX(${(-flip).toFixed(2)}deg) scale(${sA.toFixed(4)})`;
      a.style.opacity = showA ? "1" : "0";
      b.style.transform = `translate3d(${(x - row.w / 2).toFixed(2)}px,${(y - row.h / 2).toFixed(2)}px,0) perspective(900px) rotateZ(${rot.toFixed(2)}deg) rotateX(${(180 - flip).toFixed(2)}deg) scale(${(wB + land).toFixed(4)},${(1 + lift * 0.12 + land).toFixed(4)})`;
      b.style.opacity = showA ? "0" : "1";
      const z = pk > 0.02 ? 80 : l >= 1 ? 6 : l > 0.02 ? 62 : 30 + k;
      a.style.zIndex = b.style.zIndex = String(z);
      const slot = slots.current[k];
      if (slot) slot.style.opacity = String(span(p, 0.1, 0.25) * (1 - span(l, 0.8, 1)));
    });

    /* scraps get swept into their step */
    SCRAPS.forEach((sc, i) => {
      const n = scraps.current[i];
      if (!n) return;
      const l = clamp(local(sc.to / 5, q) * 1.25);
      const e = easeInOut(l);
      const [w, h] = looseSize(sc, g);
      const [mx, my] = loosePos(sc, g);
      const row = g.rows[sc.to];
      const nd = nudge(mx, my, 1.5 * (1 - e));
      const after = LAID + (i - LATE_SCRAPS) * 0.06;
      const c0 = i < LATE_SCRAPS ? 1 : span(s.arrived, after, after + 0.2);
      const high = 1 - easeOut(c0);
      const x = lerp(mx, row.x + row.w * 0.6, e) + nd[0];
      const y = lerp(my, row.y + row.h / 2, e) + nd[1] - Math.sin(Math.PI * e) * 30 - high * 60;
      n.style.transform = `translate3d(${(x - w / 2).toFixed(2)}px,${(y - h / 2).toFixed(2)}px,0) rotate(${(sc.rot + e * (i % 2 ? 70 : -70)).toFixed(2)}deg) scale(${(g.ms * lerp(1, 0.15, e) * (1 + high * 0.4)).toFixed(4)})`;
      n.style.opacity = ((1 - span(l, 0.45, 0.8)) * span(c0, 0, 0.4)).toFixed(3);
    });

    /* the string */
    const pts: Pt[] = [];
    const knobX = lerp(g.rail.x0, g.rail.x1, p);
    const amp = g.compact ? 4 : 7;
    const body = N_SAMPLES - TAIL;
    // a finished string can be plucked: it swings where it was touched and settles
    const hum = s.pluckT < PLUCK_MS ? s.pluckA * Math.sin(s.pluckT / 19) * Math.exp(-s.pluckT / 170) : 0;
    for (let i = 0; i < body; i++) {
      const l = local(model.t[i], q);
      const e = easeInOut(l);
      const m = model.mess[i];
      const c = model.clean[i];
      const nd = nudge(m[0], m[1], 1 - e);
      // twang as it goes taut
      const ring = Math.sin(span(l, 0.55, 1) * Math.PI) * amp * Math.sin(i * 0.5 + l * 26);
      pts.push([
        lerp(m[0], c[0], e) + nd[0] + ring + (hum && l >= 1 ? hum * Math.exp(-(((c[1] - s.pluckY) / s.pluckS) ** 2)) : 0),
        lerp(m[1], c[1], e) + nd[1],
      ]);
    }
    const from = pts[body - 1];
    for (let i = 1; i <= TAIL; i++) pts.push(tailPoint(i, from, knobX, g));
    const tied = span(s.arrived, LAID, 1) * N_CHUNKS;
    // Straight and still, it crosses nothing, so one piece draws the whole outline and no joint shows.
    const host = p >= 1 && !hum ? Math.max(0, model.behind.indexOf(true)) : -1;
    for (let c = 0; c < N_CHUNKS; c++) {
      const a = c * CHUNK;
      const b = Math.min(N_SAMPLES - 1, a + CHUNK);
      const fill = pathThrough(pts, Math.max(0, a - 1), b);
      const piece = chunks.current[c];
      if (piece) piece.style.visibility = c < tied || tied >= N_CHUNKS ? "visible" : "hidden";
      // string that is lying still costs nothing to repaint
      const edge = strands.current[0][c];
      const key = host < 0 ? fill : `${c === host}${fill}`;
      if (!edge || drawn.current.get(edge) === key) continue;
      drawn.current.set(edge, key);
      // the outline starts a hair early, so no seam shows between two pieces while they move
      const [x1, y1] = pts[a];
      const [x0, y0] = pts[Math.max(0, a - 1)];
      const far = (Math.hypot(x1 - x0, y1 - y0) || 1) / 0.3;
      edge.setAttribute("d", host >= 0 ? (c === host ? pathThrough(pts, 0, N_SAMPLES - 1) : "") : `M${(x1 - (x1 - x0) / far).toFixed(2)} ${(y1 - (y1 - y0) / far).toFixed(2)}L${pathThrough(pts, a, b).slice(1)}`);
      strands.current[1][c]?.setAttribute("d", fill);
      strands.current[2][c]?.setAttribute("d", fill);
    }

    /* pins become timeline nodes */
    for (let k = 0; k < 6; k++) {
      const at = pts[LEAD + PER_SEG * k];
      const l = local(k / 5, q);
      const pushed = s.arrived < 1 ? easeOutBack(span(tied, ((LEAD + PER_SEG * k) / CHUNK) - 1, (LEAD + PER_SEG * k) / CHUNK + 5)) : 1;
      const tr = `translate3d(${at[0].toFixed(2)}px,${at[1].toFixed(2)}px,0)`;
      const pin = pins.current[k];
      const node = nodes.current[k];
      // a paper is unpinned first, then it moves. The first one waits until a tug is clearly a pull.
      // It is in or it is out: the head pops in its own time, so a slow pull never leaves half a pin.
      const head = pin?.firstElementChild as HTMLElement | null;
      if (pin) pin.style.transform = `${tr} scale(${pushed.toFixed(3)})`;
      if (head) head.style.transform = l > (k ? 0.05 : 0.2) ? "translateY(-12px) scale(0)" : "none";
      if (node) node.style.transform = `${tr} scale(${(l > 0.72 ? easeOutBack(span(l, 0.72, 1)) : 0).toFixed(3)})`;
    }

    /* window, payoff, rail */
    const set = (k: string, opacity: number, transform?: string) => {
      const n = els.current[k];
      if (!n) return;
      n.style.opacity = opacity.toFixed(3);
      if (transform) n.style.transform = transform;
    };
    const w = easeOut(span(p, TUG_P, 0.28));
    set("win", w, `translate3d(0,${((1 - w) * 26).toFixed(1)}px,0) scale(${lerp(0.94, 1, w).toFixed(4)})`);
    const h = easeOut(span(p, 0.14, 0.32));
    set("head", h, `translate3d(0,${((1 - h) * 10).toFixed(1)}px,0)`);
    const v = span(p, 0.8, 0.94);
    set("strip", easeOut(span(v, 0, 0.5)), `translate3d(0,${((1 - (v > 0 ? easeOutBack(v) : 0)) * 34).toFixed(1)}px,0)`);
    set("metSlot", span(p, 0.1, 0.25) * (1 - span(p, 0.84, 0.9)));
    const st = span(p, 0.93, 0.99);
    set("stamp", st > 0 ? 1 : 0, `rotate(-7deg) scale(${lerp(1.8, 1, st * st * st).toFixed(3)})`);
    // the stamp is on the last card, so it goes when that card turns over
    set("stampBox", 1 - span(s.peekV[5], 0, 0.06));
    // the new word covers the old one, so the corner is never blank
    const shut = span(p, 0.965, 0.97);
    set("open", shut < 1 ? 1 : 0);
    set("closed", shut);
    set("knob", span(s.arrived, 0.9, 1), `translate3d(${knobX.toFixed(2)}px,${g.rail.y}px,0) rotate(${(p * 720).toFixed(1)}deg)`);
    // the bead pushes its label along, so a tug never covers it
    set("pull", span(s.arrived, 0.9, 1) * (1 - span(p, TUG_P + 0.01, 0.15)), `translate3d(${(knobX - g.rail.x0).toFixed(1)}px,0,0)`);

    const slider = els.current.slider;
    if (slider) {
      const inPlace = STEPS.filter((_, k) => local(k / 5, q) >= 0.99).length;
      slider.setAttribute("aria-valuenow", String(Math.round(p * 100)));
      slider.setAttribute(
        "aria-valuetext",
        p < 0.02 ? "Tangled process" : p > 0.99 ? "Finished product, all six steps in order" : `${inPlace} of 6 steps in place`
      );
      slider.style.opacity = String(span(s.arrived, 0.9, 1));
      slider.style.transform = `translate3d(${knobX.toFixed(2)}px,${g.rail.y}px,0)`;
    }
    const now = stageAt(p);
    if (now !== s.stage) {
      s.stage = now;
      setStage(now);
    }
    const tight = p >= FLOW_END;
    if (tight !== s.tight) {
      s.tight = tight;
      if (tight) snapRef.current();
    }
    const isDone = p > 0.995;
    if (isDone !== s.done) {
      s.done = isDone;
      setDone(isDone);
      if (!isDone) {
        s.peek = -1;
        setPeeked(-1);
      }
    }
  }, [g, model]);

  /* ── the loop ────────────────────────────────────────────── */
  const drawRef = useRef(draw);
  drawRef.current = draw;

  const rest = useRest(root);
  /** Between two tugs nothing moves, so nothing is drawn. The wait still counts, unless it is broken off. */
  const nap = useRef({ timer: 0, from: 0 });
  const wakeUp = useCallback((counts: boolean) => {
    const n = nap.current;
    if (!n.from) return;
    window.clearTimeout(n.timer);
    if (counts) sim.current.waited += performance.now() - n.from;
    n.from = 0;
  }, []);
  const wake = useCallback(() => {
    const s = sim.current;
    wakeUp(s.visible && s.railSeen);
    if (s.raf || !s.visible) return;
    s.last = performance.now();
    const step = (now: number) => {
      const gap = now - s.last;
      if (rest.hold(wake)) return void (s.raf = 0);
      const dt = clamp(gap, 0, 300); // real time: a slow machine skips frames, it does not play slower
      s.last = now;
      let busy = false;
      let asleep = false;
      if (s.arrived < 1 && s.here) {
        busy = true;
        // someone who is already pulling does not have to wait for the desk to be laid
        s.arrived = clamp(s.arrived + (dt / ARRIVE_MS) * (s.mode === "auto" ? 1 : 6));
      }
      if (s.pluckT < PLUCK_MS) {
        busy = true;
        s.pluckT += dt;
      }
      if (s.mode === "auto" && s.railSeen && s.arrived >= 1) {
        s.waited += dt;
        if (s.pushTo > 1) s.waited = Math.min(s.waited, HOLD_MS); // a finger is resting on the papers
        s.p = tug(s.waited);
        if (s.waited >= AUTO_MS) s.mode = "play";
        asleep = s.mode === "auto" && !s.p;
        busy ||= !asleep;
      } else if (s.mode === "play") {
        busy = true;
        const u = (s.playT = clamp(s.playT + dt / s.playDur));
        // gentle start and stop, constant pull in between
        const k = 0.14;
        const v = 1 / (1 - k);
        const y = u < k ? (v * u * u) / (2 * k) : u > 1 - k ? 1 - (v * (1 - u) * (1 - u)) / (2 * k) : v * (u - k / 2);
        s.p = s.target = u >= 1 ? s.playTo : lerp(s.playFrom, s.playTo, y);
        if (u >= 1) s.mode = "idle";
      } else if (Math.abs(s.target - s.p) > 0.0004) {
        busy = true;
        s.p += (s.target - s.p) * (1 - Math.exp(-dt / 85));
      } else {
        s.p = s.target;
      }
      if (Math.abs(s.pushTo - s.push) > 0.005) {
        busy = true;
        s.push += (s.pushTo - s.push) * (1 - Math.exp(-dt / 110));
      }
      if (s.peek >= 0) {
        busy = true;
        s.peekLeft -= dt;
        if (s.peekLeft <= 0) {
          s.peek = -1;
          setPeeked(-1);
        }
      }
      s.peekV.forEach((v, k) => {
        const to = s.peek === k ? 1 : 0;
        if (v === to) return;
        busy = true;
        const by = reduce ? 1 : dt / 420;
        s.peekV[k] = to ? Math.min(1, v + by) : Math.max(0, v - by);
      });
      drawRef.current();
      if (s.pluckT < PLUCK_MS) busy = true; // it went tight in this very frame
      s.raf = busy && s.visible ? requestAnimationFrame(step) : 0;
      if (asleep && !s.raf && s.visible) {
        const next = [...TUGS, AUTO_MS].find((at) => at > s.waited) ?? AUTO_MS;
        nap.current = { from: now, timer: window.setTimeout(wake, next - s.waited + 1) };
      }
    };
    s.raf = requestAnimationFrame(step);
  }, [reduce, rest, wakeUp]);

  useLayoutEffect(() => {
    const n = root.current;
    if (!n) return;
    const measure = () => {
      const w = n.clientWidth;
      const h = n.clientHeight;
      setSize((o) => (o.w === w && o.h === h ? o : { w, h }));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(n);
    return () => ro.disconnect();
  }, []);

  // no deps on purpose: a React re-render must never leave a stale inline style behind
  useLayoutEffect(() => draw());

  useEffect(() => {
    const n = root.current;
    const s = sim.current;
    if (!n) return;
    const io = new IntersectionObserver(
      ([e]) => {
        s.visible = e.isIntersecting;
        if (!s.visible) wakeUp(false);
        if (e.intersectionRatio >= 0.15) s.here = true;
        if (s.visible) wake();
      },
      { threshold: [0, 0.15] }
    );
    io.observe(n);
    return () => {
      io.disconnect();
      s.visible = false;
      wakeUp(false);
      cancelAnimationFrame(s.raf);
      s.raf = 0;
    };
  }, [wake, wakeUp]);

  // the wait only counts while the handle can be seen
  const ready = !!g;
  useEffect(() => {
    const s = sim.current;
    if (!rail.current || s.mode !== "auto") return;
    const io = new IntersectionObserver(
      ([e]) => {
        s.railSeen = e.intersectionRatio >= 0.9;
        if (s.railSeen) wake();
        else wakeUp(false);
      },
      { threshold: 0.9 }
    );
    io.observe(rail.current);
    return () => io.disconnect();
  }, [ready, wake, wakeUp]);

  // told before the frame is painted, so the words and the button never lag the picture
  const told = useRef({ onDone, onStage, onPeek });
  told.current = { onDone, onStage, onPeek };
  useLayoutEffect(() => told.current.onDone?.(done), [done]);
  useLayoutEffect(() => told.current.onStage?.(stage), [stage]);
  useLayoutEffect(() => told.current.onPeek?.(peeked >= 0), [peeked]);

  const pluck = useCallback((y: number, spread: number, amp: number) => {
    const s = sim.current;
    if (reduce) return;
    Object.assign(s, { pluckT: 0, pluckY: y, pluckS: spread, pluckA: amp });
    wake();
  }, [reduce, wake]);

  /* the moment it goes tight: the whole string hums and sheds a little of its own fluff */
  snapRef.current = () => {
    if (!g || reduce) return;
    pluck(g.win.y + g.win.h / 2, g.win.h, g.compact ? 4 : 6);
    const [y0, y1] = [cleanPin(0, g)[1], cleanPin(5, g)[1]];
    fluff.current.forEach((n, i) => {
      if (!n?.animate) return;
      const y = lerp(y0 - 14, y1 + 14, (i + 0.5) / FLUFF);
      const out = (i % 2 ? 1 : -1) * (15 + ((i * 37) % 24));
      const turn = ((i * 71) % 180) - 90;
      const at = (dx: number, dy: number, r: number) => `translate3d(${g.gx + dx}px,${y + dy}px,0) rotate(${r}deg)`;
      n.animate(
        [
          { transform: at(0, 0, turn), opacity: 1, easing: "cubic-bezier(.1,.7,.4,1)" },
          { transform: at(out, -8, turn + out * 4), opacity: 1, offset: 0.3, easing: "cubic-bezier(.4,0,.8,1)" },
          { transform: at(out * 1.25, 34 + ((i * 13) % 20), turn + out * 9), opacity: 0 },
        ],
        { duration: 1000 + ((i * 53) % 350) }
      );
    });
  };

  /* a parcel runs the finished route, once. After that the brackets do the travelling. */
  const idle = !held;
  const sent = useRef(false);
  const parcel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!idle) sent.current = true;
    const n = parcel.current;
    const box = root.current;
    if (!n || !box || !g || !done || sent.current || reduce || !n.animate) return;
    const from = cleanPin(0, g);
    const to = cleanPin(5, g);
    const at = ([x, y]: Pt, sc: number) => `translate3d(${x}px,${y}px,0) scale(${sc})`;
    const anim = n.animate(
      [
        { transform: at(from, 0), opacity: 0, offset: 0 },
        { transform: at(from, 1), opacity: 1, offset: 0.12, easing: "cubic-bezier(.5,0,.4,1)" },
        { transform: at(to, 1), opacity: 1, offset: 0.88 },
        { transform: at(to, 0), opacity: 0, offset: 1 },
      ],
      { duration: 2900, delay: 900 }
    );
    anim.onfinish = () => (sent.current = true);
    const io = new IntersectionObserver(([e]) => {
      if (anim.playState === "finished") return; // play() would start it over
      e.isIntersecting ? anim.play() : anim.pause();
    });
    io.observe(box);
    return () => {
      io.disconnect();
      anim.cancel();
    };
  }, [done, g, reduce, idle]);

  /* ── controls ────────────────────────────────────────────── */
  const stopWaiting = () => {
    const s = sim.current;
    if (s.mode !== "auto") return;
    s.mode = "idle"; // target is still 0, so a half-made tug eases back
    wake();
  };
  const goTo = (v: number) => {
    const s = sim.current;
    s.mode = "idle";
    s.target = clamp(v);
    if (reduce) s.p = s.target;
    wake();
  };
  const play = (to: number) => {
    const s = sim.current;
    if (reduce) return goTo(to);
    s.mode = "play";
    s.playFrom = s.p;
    s.playTo = s.target = to;
    s.playT = 0;
    s.playDur = Math.max(500, (to ? 5000 : 1900) * Math.abs(to - s.p));
    wake();
  };
  const toggle = () => {
    onPlay?.();
    play(sim.current.done ? 0 : 1);
  };
  const press = () => {
    if (!done || !next) return toggle();
    if (next.busy) return;
    onPlay?.();
    // the run needs the whole picture, so an opened step turns back first
    sim.current.peek = -1;
    setPeeked(-1);
    wake();
    next.go();
  };

  const drag = useRef<{ id: number; off: number; from: number } | null>(null);
  const railP = (clientX: number, off: number) => {
    if (!g || !root.current) return 0;
    return (clientX - root.current.getBoundingClientRect().left - off - g.rail.x0) / (g.rail.x1 - g.rail.x0);
  };
  const onDown = (e: RPointerEvent<HTMLDivElement>) => {
    if (!g || !root.current || (e.pointerType === "mouse" && e.button !== 0)) return;
    onPlay?.();
    const x = e.clientX - root.current.getBoundingClientRect().left;
    const kx = lerp(g.rail.x0, g.rail.x1, sim.current.p);
    const off = Math.abs(x - kx) < g.bead / 2 + 14 ? x - kx : 0;
    drag.current = { id: e.pointerId, off, from: sim.current.mode === "auto" ? 0 : sim.current.p };
    e.currentTarget.setPointerCapture(e.pointerId);
    goTo(railP(e.clientX, off));
  };
  const onMove = (e: RPointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse" || Math.abs(e.movementX) + Math.abs(e.movementY) > 0) stopWaiting();
    if (drag.current?.id === e.pointerId) goTo(railP(e.clientX, drag.current.off));
  };
  const onUp = (e: RPointerEvent<HTMLDivElement>) => {
    if (drag.current?.id !== e.pointerId) return;
    drag.current = null;
    const t = sim.current.target;
    if (t > NEARLY) goTo(1);
    else if (t < 0.06) goTo(0);
  };
  // the finger was scrolling the page, not pulling: put the string back
  const onCancel = (e: RPointerEvent<HTMLDivElement>) => {
    if (drag.current?.id !== e.pointerId) return;
    goTo(drag.current.from);
    drag.current = null;
  };
  const onKey = (e: KeyboardEvent) => {
    stopWaiting();
    const t = sim.current.mode === "play" ? sim.current.p : sim.current.target;
    const keys: Record<string, number> = {
      ArrowRight: t + 0.1, ArrowUp: t + 0.1, ArrowLeft: t - 0.1, ArrowDown: t - 0.1,
      PageUp: t + 0.25, PageDown: t - 0.25, Home: 0, End: 1,
    };
    if (e.key in keys) {
      e.preventDefault();
      onPlay?.();
      const to = keys[e.key];
      goTo(to > NEARLY ? (to > t ? 1 : 0.8) : to);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      toggle();
    }
  };
  const onHover = (e: RPointerEvent) => {
    if (reduce || !root.current || !g || (e.pointerType !== "mouse" && e.type === "pointermove" && !sim.current.pushTo)) return;
    const s = sim.current;
    // it only plays itself when it is left alone. A page scrolling under a still cursor is not a hand.
    if (s.mode === "auto" && (e.type === "pointerdown" || e.movementX || e.movementY)) s.waited = Math.min(s.waited, HOLD_MS);
    s.pushTo = s.p > 0.9 ? 0 : e.pointerType === "mouse" ? 1 : 1.6; // a finger hides what it touches, so it pushes harder
    const r = root.current.getBoundingClientRect();
    const [x, y] = [e.clientX - r.left, e.clientY - r.top];
    const crossed = e.type === "pointerdown" ? Math.abs(x - g.gx) < 20 : (s.mx - g.gx) * (x - g.gx) < 0 && Math.abs(s.mx - x) < 120;
    if (s.done && crossed && y > g.rows[0].y && y < g.win.y + g.win.h) pluck(y, 70, x > s.mx ? 10 : -10);
    s.mx = x;
    s.my = y;
    wake();
  };
  const onLeave = () => {
    sim.current.pushTo = 0;
    wake();
  };
  const peek = (k: number) => {
    onPlay?.();
    const s = sim.current;
    s.peek = s.peek === k ? -1 : k;
    s.peekLeft = PEEK_MS;
    setPeeked(s.peek);
    wake();
  };

  const { compact: c, phone, z } = g ?? { compact: false, phone: false, z: 1 };
  const act = done ? next : null;
  const u = OBJ.ui;
  const sw = phone ? 3.6 : 5 * z;
  const round = c ? 9 : 12 * z;
  const box = c ? 14 : 20 * z;
  const dash = 170 * z; // the rail starts after the words on it
  const strandGroup = (behind: boolean) => (
    <svg className="pointer-events-none absolute inset-0 h-full w-full overflow-visible" style={{ zIndex: behind ? 5 : 50 }} aria-hidden>
      {Array.from({ length: N_CHUNKS }, (_, i) =>
        model!.behind[i] !== behind ? null : (
          <g key={i} ref={(n) => (chunks.current[i] = n)} fill="none">
            <path ref={(n) => (strands.current[0][i] = n)} stroke={OBJ.string.edge} strokeWidth={sw + (phone ? 1.6 : 2.2 * z)} />
            <path ref={(n) => (strands.current[1][i] = n)} stroke={OBJ.string.core} strokeWidth={sw} strokeLinecap="round" />
            <path ref={(n) => (strands.current[2][i] = n)} stroke={OBJ.string.twist} strokeWidth={sw * 0.7} strokeDasharray={phone ? "1.2 3.2" : `${1.6 * z} ${4.4 * z}`} strokeOpacity={0.6} />
          </g>
        )
      )}
    </svg>
  );

  return (
    <div
      ref={root}
      role="group"
      aria-label="Interactive: a tangled sub-contracting process becomes one clean flow, from request to closure"
      className="relative isolate h-full w-full select-none"
      onPointerMove={onHover}
      onPointerDown={onHover}
      onPointerUp={(e) => e.pointerType !== "mouse" && onLeave()}
      onPointerCancel={onLeave}
      onPointerLeave={onLeave}
    >
      {g && (
        <>
          {/* the product, waiting underneath */}
          <div
            ref={el("win")}
            aria-hidden
            className="absolute"
            style={{ left: g.win.x, top: g.win.y, width: g.win.w, height: g.win.h, zIndex: 1, borderRadius: c ? 14 : 18 * z, background: u.window, border: `1px solid ${u.border}`, boxShadow: "0 24px 44px -22px rgba(20,14,8,.55)" }}
          />
          <div ref={el("head")} className="absolute flex items-center justify-between" style={{ left: g.win.x, top: g.win.y, width: g.win.w, height: g.head, zIndex: 3, padding: c ? "0 8px 0 14px" : `0 ${12 * z}px 0 ${20 * z}px` }}>
            <div className="font-display font-semibold tracking-tight" style={{ color: u.text, fontSize: c ? 20 : 27 * z }}>
              Sub-contracting
            </div>
            <div className="relative font-sans font-medium" style={{ width: c ? 90 : 104 * z, height: c ? 26 : 30 * z, fontSize: 14 * z }}>
              <span ref={el("open")} className="absolute inset-0 flex items-center justify-center rounded-md" style={{ background: u.open.bg, color: u.open.fg }}>
                In progress
              </span>
              <span ref={el("closed")} className="absolute inset-0 flex items-center justify-center rounded-md" style={{ background: u.tints[1], color: OBJ.ink }}>
                Complete
              </span>
              {held && (
                <span className="absolute inset-0 flex items-center justify-center rounded-md" style={held.bad ? { background: OBJ.red, color: "#fff" } : { background: u.open.bg, color: u.open.fg }}>
                  {held.status}
                </span>
              )}
            </div>
          </div>
          {g.rows.map((r, k) => (
            <div
              key={k}
              ref={(n) => (slots.current[k] = n)}
              aria-hidden
              className="absolute"
              style={{ left: r.x, top: r.y, width: r.w, height: r.h, zIndex: 2, borderRadius: round, border: "1.5px dashed rgba(60,48,30,.3)" }}
            />
          ))}

          <div
            ref={el("metSlot")}
            aria-hidden
            className="absolute"
            style={{ left: g.met.x, top: g.met.y, width: g.met.w, height: g.met.h, zIndex: 2, borderRadius: round, border: "1.5px dashed rgba(60,48,30,.3)" }}
          />

          {strandGroup(true)}

          {/* six papers, each with its finished self on the back */}
          {SLIPS.map((s, k) => {
            const [w, h] = looseSize(s, g);
            const Paper = PAPERS[k];
            const r = g.rows[k];
            return (
              <div key={k} aria-hidden className="contents">
                <div ref={(n) => (slipA.current[k] = n)} className="pointer-events-none absolute left-0 top-0 will-change-transform" style={{ width: w, height: h }}>
                  <Paper c={g.small} />
                </div>
                <div ref={(n) => (slipB.current[k] = n)} className={`pointer-events-none absolute left-0 top-0 will-change-transform ${k === 3 ? BARCODE : ""} ${k === 3 && held?.blank?.includes(3) ? UNREAD : ""}`} style={{ width: r.w, height: r.h }}>
                  <StepCard k={k} g={g} note={held?.notes?.[k]} mark={held ? (held.bad ? "cross" : "empty") : "tick"} blank={held?.blank?.includes(k)} />
                </div>
              </div>
            );
          })}
          {SCRAPS.map((s, i) => {
            const [w, h] = looseSize(s, g);
            return (
              <div key={s.id} ref={(n) => (scraps.current[i] = n)} aria-hidden className="pointer-events-none absolute left-0 top-0 will-change-transform" style={{ width: w, height: h, zIndex: 40 + i }}>
                <Scrap id={s.id} c={g.small} />
              </div>
            );
          })}

          {strandGroup(false)}

          {SLIPS.map((_, k) => {
            const d = phone ? 13 : 19 * z;
            const nd = phone ? 18 : 26 * z;
            const col = OBJ.pins[k];
            return (
              <div key={k} aria-hidden className="contents">
                <div ref={(n) => (nodes.current[k] = n)} className="pointer-events-none absolute left-0 top-0" style={{ zIndex: 55 }}>
                  <div className="absolute grid place-items-center rounded-full" style={{ opacity: held?.uncounted && k > 1 ? 0 : 1, width: nd, height: nd, left: -nd / 2, top: -nd / 2, background: u.card, border: `${phone ? 2 : 3}px solid ${OBJ.string.core}` }}>
                    <Tick s={nd / 2} w={2.1} />
                  </div>
                </div>
                <div ref={(n) => (pins.current[k] = n)} className="pointer-events-none absolute left-0 top-0" style={{ zIndex: 63 }}>
                  <div className="absolute rounded-full" style={{ transition: reduce ? "none" : "transform .22s cubic-bezier(.6,-.5,.8,.5)", width: d, height: d, left: -d / 2, top: -d / 2, background: `radial-gradient(circle at 34% 28%, #fff 0 9%, ${col} 34%, ${col} 62%, rgba(0,0,0,.55) 130%)`, boxShadow: "2px 5px 5px rgba(20,14,8,.45)" }} />
                </div>
              </div>
            );
          })}
          <div ref={parcel} aria-hidden className="pointer-events-none absolute left-0 top-0 opacity-0" style={{ zIndex: 56 }}>
            <div className="absolute" style={{ width: box, height: box, left: -box / 2, top: -box / 2, borderRadius: 3, background: `linear-gradient(90deg, transparent 42%, ${OBJ.bead.light} 42% 58%, transparent 58%), ${OBJ.bead.mid}`, border: `1.5px solid ${OBJ.bead.ink}` }} />
          </div>

          {Array.from({ length: FLUFF }, (_, i) => (
            <i key={i} ref={(n) => (fluff.current[i] = n)} aria-hidden className="pointer-events-none absolute left-0 top-0 block opacity-0" style={{ zIndex: 58, width: 12 + (i % 3) * 2, height: 7, borderRadius: "50%", borderTop: `2.2px solid ${OBJ.string.core}` }} />
          ))}

          {/* closing stamp */}
          <div ref={el("stampBox")} aria-hidden className="pointer-events-none absolute flex items-center" style={{ zIndex: 57, right: g.W - g.rows[5].x - g.rows[5].w + (phone ? 9 : 16 * z), top: g.rows[5].y, height: g.rows[5].h }}>
            {held?.stamp && (
              <div className="absolute right-0 whitespace-nowrap font-bold" style={{ fontFamily: OBJ.typed, background: u.dark, color: "#FF9A8E", border: `${c ? 2 : 3}px solid #FF9A8E`, borderRadius: c ? 4 : 5, padding: c ? "0 6px" : `1px ${8 * z}px`, fontSize: phone ? 15 : c ? 17 : 19 * z, lineHeight: 1.3, transform: "rotate(-7deg)" }}>
                {held.stamp}
              </div>
            )}
            {/* it leans from its right edge, so it is set a little high to sit whole on the dark card */}
            <div className="relative" style={{ top: phone ? -4 : -6 * z, transformOrigin: "right center", opacity: held ? 0 : 1, transform: held ? "scale(1.9)" : "none", transition: held || reduce ? "none" : "opacity .12s, transform .26s cubic-bezier(.6,0,.9,.5)" }}>
            <div ref={el("stamp")} className="font-bold" style={{ transformOrigin: "right center", fontFamily: OBJ.typed, color: u.stamp, border: `${c ? 2 : 3}px solid ${u.stamp}`, borderRadius: c ? 4 : 5, padding: c ? "0 6px" : `1px ${10 * z}px`, fontSize: phone ? 15 : c ? 17 : 20 * z, lineHeight: 1.3 }}>
              CLOSED
            </div>
            </div>
          </div>

          <div ref={el("strip")} aria-hidden className="absolute" style={{ left: g.met.x, top: g.met.y, width: g.met.w, height: g.met.h, zIndex: 7 }}>
            {strip?.(g)}
          </div>

          {/* the rail: hold the end of the string and pull */}
          <div
            ref={rail}
            className="absolute cursor-grab active:cursor-grabbing"
            style={{ left: 0, top: g.rail.y - 27 * z, width: g.rail.x1 + g.bead / 2 + 4, height: 54 * z, zIndex: 66, touchAction: "pan-y" }}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onCancel}
          />
          {!phone && <div aria-hidden className="absolute border-t-2 border-dashed border-ink-faint opacity-60" style={{ left: g.rail.x0 + dash, top: g.rail.y - 1, width: g.rail.x1 - g.rail.x0 - dash, zIndex: 0 }} />}
          <div
            ref={el("pull")}
            aria-hidden
            className="pointer-events-none absolute whitespace-nowrap font-sans font-medium text-ink"
            style={{ left: g.rail.x0 + g.bead / 2 + (c ? 10 : 13 * z), top: g.rail.y - 12, lineHeight: "24px", fontSize: phone ? 15 : 16 * z, zIndex: 51 }}
          >
            Pull the string
          </div>
          {/* wooden bead on the end of the string; it rolls as it is pulled */}
          <div ref={el("knob")} aria-hidden className="pointer-events-none absolute left-0 top-0" style={{ zIndex: 65 }}>
            <Bead d={g.bead} />
          </div>
          <div
            ref={el("slider")}
            role="slider"
            tabIndex={0}
            aria-label="Untangle the process"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={0}
            onKeyDown={onKey}
            onFocus={stopWaiting}
            className="pointer-events-none absolute grid place-items-center rounded-full outline-none ring-ink ring-offset-2 ring-offset-surface focus-visible:ring-2"
            style={{ zIndex: 66, width: g.bead, height: g.bead, left: -g.bead / 2, top: -g.bead / 2 }}
          >
              <svg width={20 * z} height={20 * z} viewBox="0 0 20 20" fill="none" stroke={OBJ.bead.ink} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M7 5.5L2.5 10 7 14.5M13 5.5L17.5 10 13 14.5" />
              </svg>
          </div>
          <div className="absolute" style={{ right: 3, top: g.rail.y - g.btn.h / 2, width: g.btn.w, height: g.btn.h, zIndex: 67 }}>
            <button
              type="button"
              data-go
              aria-disabled={act?.busy || undefined}
              onClick={press}
              onPointerMove={stopWaiting}
              onPointerDown={stopWaiting}
              onFocus={stopWaiting}
              className={`sewn h-full w-full !min-h-0 !translate-y-0 whitespace-nowrap !px-0 ${act?.busy ? "cursor-default" : "hover:brightness-105 active:brightness-95"}`}
              style={{ fontSize: phone ? 15 : 17 * z, ...(act?.busy ? { background: "rgb(var(--surface-line))" } : {}) }}
            >
              {act ? act.label : done ? "Tangle it" : "Untangle it"}
            </button>
          </div>
          {/* each finished step can show what it used to be */}
          {g.rows.map((r, k) => (
            <button
              key={k}
              type="button"
              aria-pressed={peeked === k}
              aria-label={`Step ${k + 1}, ${STEPS[k].name}: ${STEPS[k].sub}. Show the paper it replaced.`}
              onClick={() => peek(k)}
              className="absolute cursor-pointer outline-none"
              style={{ left: r.x, top: r.y, width: r.w, height: r.h, zIndex: 70, display: done ? "block" : "none", borderRadius: round }}
              onFocus={(e) => {
                if (e.currentTarget.matches(":focus-visible")) e.currentTarget.style.boxShadow = `inset 0 0 0 3px ${OBJ.string.core}`;
              }}
              onBlur={(e) => {
                e.currentTarget.style.boxShadow = "";
              }}
            />
          ))}
          {overlay?.(g)}
        </>
      )}
    </div>
  );
}

function Bead({ d }: { d: number }) {
  const { light, mid, dark } = OBJ.bead;
  return (
    <div
      className="absolute rounded-full"
      style={{
        width: d,
        height: d,
        left: -d / 2,
        top: -d / 2,
        background: `repeating-radial-gradient(ellipse 60% 130% at 20% 50%, transparent 0 4px, rgba(90,50,15,.16) 4px 5.5px), radial-gradient(circle at 50% 50%, ${light} 0 30%, ${mid} 78%, ${dark} 100%)`,
        boxShadow: "0 0 0 1px rgba(59,33,11,.5), 0 3px 8px rgba(20,14,8,.4)",
      }}
    />
  );
}
