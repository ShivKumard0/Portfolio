/**
 * The Same Patch: one piece of cloth, woven from five body readings, sewn onto two
 * people's cloths. It breaks the pattern of the person it is unusual for, and
 * disappears into the cloth of the person it is normal for.
 *
 * One rAF loop moves everything through transforms and only runs while something is
 * moving on screen. A cloth is redrawn only when what it shows has changed.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { MouseEvent, PointerEvent } from "react";
import { useReducedMotion } from "framer-motion";
import { CLIMB, COPY, GAP, NAMES, SCORE, SIGNALS, counting, sentence, spoken } from "./patchModel";
import type { Who } from "./patchModel";
import { DYE } from "../../ui/weave";
import {
  buildLoom, clamp, easeInOut, easeOut, geometry, lerp, paintCloth, paintPatch, paintShade, slotCentre,
} from "./patchCloth";
import type { Loom, Look } from "./patchCloth";

/* left alone, a copy of the patch leans towards the first cloth once, then sews itself on */
const NUDGE_AT = 1800;
const NUDGE_MS = 800;
const DEMO_AT = 5500;
const CARRY_MS = 800;
const SNAP_MS = 240;
const HOLD_MS = 900;
const HOME_MS = 350;
const STRIPE_MS = 300; // long enough to see each signal move the score
const SIDES_MS = 480;
const ENCORE_AT = 1500;
const REST_TILT = -2;

const N = SIGNALS.length;
const WHO: Who[] = [0, 1];
const HOME = -1;

interface Side {
  phase: "empty" | "coming" | "sewing" | "sewn";
  /** ms into the sewing */
  t: number;
  /** 0 to 1: how far a sewn patch has settled into the cloth */
  settled: number;
  /** stitches left behind for a moment after the patch is lifted */
  trail: number;
  lift: number;
  hover: boolean;
  /** the mouse has not left the cloth since the patch went on, so the patch must stay flat and disappear */
  fresh: boolean;
  hot: number;
  sway: number;
  swayV: number;
  shown: number;
  drawn: string;
}

interface Flight {
  x: number;
  y: number;
  rot: number;
  up: number;
  toX: number;
  toY: number;
  toRot: number;
  toUp: number;
  arc: number;
  t: number;
  ms: number;
  end: () => void;
}

/** A copy of the patch in the air. */
interface Copy {
  live: boolean;
  held: boolean;
  to: number;
  x: number;
  y: number;
  rot: number;
  rotV: number;
  up: number;
  lastX: number;
  flight: Flight | null;
}

const side = (sewn: boolean, who: Who): Side => ({
  phase: sewn ? "sewn" : "empty",
  t: 0, settled: sewn ? 1 : 0, trail: 0, lift: 0, hover: false, fresh: false, hot: 0, sway: 0, swayV: 0,
  shown: sewn ? SCORE[who] : CLIMB[who][0],
  drawn: "",
});
const copy = (): Copy => ({
  live: false, held: false, to: HOME, x: 0, y: 0, rot: 0, rotV: 0, up: 0, lastX: 0, flight: null,
});

const near = (v: number, to: number, dt: number, tau: number) => {
  const next = v + (to - v) * (1 - Math.exp(-dt / tau));
  return Math.abs(next - to) < 0.004 ? to : next;
};

export default function SamePatch() {
  const reduce = !!useReducedMotion();
  const root = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [ratio, setRatio] = useState(1);
  const [close, setClose] = useState(false);
  /** Which patches are on now, which the sentence has caught up with, and which cloth is being sewn. */
  const [view, setView] = useState({ on: [reduce, reduce], said: [reduce, reduce], calm: true, sewing: -1 });
  const [pick, setPick] = useState(-1);
  const [peek, setPeek] = useState(-1);
  // a signal picked while the needle is busy is kept, and shown as soon as it stops
  const chosen = pick >= 0 ? pick : peek;
  const focus = view.calm ? chosen : -1;

  const loom = useRef<Loom | null>(null);
  const cloths = useRef<(HTMLCanvasElement | null)[]>([]);
  const scores = useRef<(HTMLSpanElement | null)[]>([]);
  const states = useRef<(HTMLSpanElement | null)[]>([]);
  const threads = useRef<(HTMLSpanElement | null)[]>([]);
  const rises = useRef<(HTMLSpanElement | null)[]>([]);
  const table = useRef<HTMLCanvasElement>(null);
  const tableShade = useRef<HTMLCanvasElement>(null);
  const flyers = useRef<(HTMLDivElement | null)[]>([]);

  const sim = useRef({
    sides: WHO.map((w) => side(reduce, w)),
    copies: [copy(), copy(), copy()],
    dims: SIGNALS.map(() => 0),
    focus: -1,
    tableDrawn: "",
    waiting: !reduce,
    waited: 0,
    plan: -1, // ms until the next cloth is sewn for you, or -1
    demo: false, // the plan started by itself
    encore: reduce ? -1 : 0, // ms since both were sewn, or -1 once it has been shown
    seen: false,
    visible: false,
    raf: 0,
    last: 0,
    view,
  });
  const press = useRef<{ id: number; from: number; x: number; y: number; offX: number; offY: number; touch: boolean; copy: Copy | null } | null>(null);
  const dragged = useRef(false);

  const g = width ? geometry(width) : null;

  /* ── draw ────────────────────────────────────────────────── */
  const draw = useCallback(() => {
    const s = sim.current;
    const l = loom.current;
    s.sides.forEach((c, w) => {
      const score = scores.current[w];
      const text = String(Math.round(c.shown));
      if (score && score.textContent !== text) score.textContent = text;
      const rise = rises.current[w];
      if (rise) rise.style.clipPath = `inset(0 ${(100 - 2 * (c.shown - 50)).toFixed(1)}% 0 0)`;
      // while it is being sewn, name the signal that is moving the score
      const state = states.current[w];
      const word =
        c.phase === "sewing" ? SIGNALS[Math.min(N - 1, Math.floor(c.t / STRIPE_MS))].name
        : s.focus >= 0 ? `Usual ${SIGNALS[s.focus].read[w + 1]}`
        : c.phase === "sewn" ? COPY.sewn[w]
        : COPY.empty[w];
      if (state && state.textContent !== word) state.textContent = word;
    });
    const glow = SIGNALS.map(() => 0);
    s.sides.forEach((c, w) => {
      const canvas = cloths.current[w];
      if (!canvas || !l) return;
      const sewing = c.phase === "sewing";
      const on = sewing || c.phase === "sewn";
      const at = Math.min(N - 1, Math.floor(c.t / STRIPE_MS));
      const u = clamp((c.t - at * STRIPE_MS) / STRIPE_MS);
      const bright = sewing && c.t < N * STRIPE_MS ? Math.sin(Math.PI * Math.min(1, u * 1.15)) : 0;
      glow[at] = Math.max(glow[at], bright);
      const lifted = clamp(c.lift / 5);
      const flat = lerp(1, GAP[w], easeInOut(c.settled));
      const look: Look = {
        patch: on,
        shade: Math.max(flat, lifted),
        hush: sewing ? clamp(c.t / 200) : on ? Math.max(flat, lifted) : c.trail * GAP[w],
        lift: c.lift,
        top: sewing ? Math.min(N, at + easeInOut(u) * 0.5 + u * 0.5) : N,
        rest: sewing ? easeInOut(clamp((c.t - N * STRIPE_MS) / SIDES_MS)) : 1,
        thread: on ? Math.max(lerp(0.4, 1, flat), lifted) : c.trail,
        needle: sewing,
        glow: bright,
        glowAt: at,
        chalk: on ? 0 : (0.8 + 0.2 * c.hot) * (1 - c.trail),
        dims: s.dims,
      };
      const key = JSON.stringify(look, (_, v) => (typeof v === "number" ? Math.round(v * 200) / 200 : v));
      if (key !== c.drawn) {
        c.drawn = key;
        paintCloth(canvas, l, w, look);
      }
      canvas.style.transform = `rotate(${c.sway.toFixed(3)}deg)`;
    });
    threads.current.forEach((n, i) => {
      if (n) n.style.transform = `scaleY(${(1 + glow[i] * 1.2).toFixed(2)}) scaleX(${(1 + glow[i] * 0.8).toFixed(2)})`;
    });
    const key = s.dims.map((d) => d.toFixed(2)).join();
    if (l && table.current && key !== s.tableDrawn) {
      s.tableDrawn = key;
      paintPatch(table.current, l, s.dims);
    }
    s.copies.forEach((c, i) => {
      const n = flyers.current[i];
      if (!n || !l) return;
      n.style.visibility = c.live ? "visible" : "hidden";
      if (!c.live) return;
      const [w, h] = [l.slot.w / l.r, l.slot.h / l.r];
      n.style.transform = `translate3d(${(c.x - w / 2).toFixed(2)}px,${(c.y - h / 2).toFixed(2)}px,0) rotate(${c.rot.toFixed(2)}deg) scale(${(1 + 0.05 * c.up).toFixed(4)})`;
      const shadow = n.firstElementChild as HTMLElement;
      shadow.style.transform = `translate3d(${(c.up * 5).toFixed(1)}px,${(4 + c.up * 15).toFixed(1)}px,0)`;
      shadow.style.opacity = (1 - c.up * 0.3).toFixed(2);
    });
  }, []);

  /** Tell React only when the picture has really changed. */
  const report = useCallback(() => {
    const s = sim.current;
    const on = s.sides.map((c) => c.phase === "sewn");
    const still = s.sides.every((c) => c.phase === "empty" || c.phase === "sewn") && !s.copies.some((c) => c.live && (c.held || c.flight));
    const said = still ? on : s.view.said;
    const next = { on, said, calm: still && s.plan < 0, sewing: s.sides.findIndex((c) => c.phase === "sewing") };
    if (JSON.stringify(next) === JSON.stringify(s.view)) return;
    s.view = next;
    setView(next);
  }, []);

  /* ── the loop ────────────────────────────────────────────── */
  const tick = useRef<(dt: number) => boolean>(() => false);

  const wake = useCallback(() => {
    const s = sim.current;
    if (s.raf || !s.visible || document.hidden) return;
    s.last = performance.now();
    const step = (now: number) => {
      const dt = clamp(now - s.last, 0, 48);
      s.last = now;
      s.raf = 0;
      const busy = tick.current(dt);
      draw();
      report();
      if (busy && s.visible && !document.hidden) s.raf = requestAnimationFrame(step);
    };
    s.raf = requestAnimationFrame(step);
  }, [draw, report]);

  /* ── moving a patch ──────────────────────────────────────── */
  const homeAt = () => {
    const l = loom.current!;
    return { x: l.geo.swatch.x + l.geo.sw * N / 2, y: l.geo.swatch.y + l.geo.slot.h / 2 };
  };

  const fly = (c: Copy, to: { x: number; y: number }, ms: number, o: { rot?: number; up?: number; arc?: number; end: () => void }) => {
    c.held = false;
    c.flight = {
      x: c.x, y: c.y, rot: c.rot, up: c.up,
      toX: to.x, toY: to.y, toRot: o.rot ?? 0, toUp: o.up ?? 0,
      arc: o.arc ?? 0, t: 0, ms, end: o.end,
    };
  };

  /** Put a flying copy down now, wherever it was going. */
  const finish = (c: Copy) => {
    while (c.live && c.flight) {
      const f = c.flight;
      Object.assign(c, { x: f.toX, y: f.toY, rot: f.toRot, up: f.toUp, flight: null });
      f.end();
    }
    c.live = c.held = false;
  };

  const take = (at: { x: number; y: number }, rot: number): Copy => {
    const s = sim.current;
    let c = s.copies.find((m) => !m.live);
    if (!c) {
      c = s.copies.find((m) => !m.held) ?? s.copies[0];
      finish(c);
    }
    return Object.assign(c, copy(), { live: true, x: at.x, y: at.y, lastX: at.x, rot });
  };

  const sendHome = (c: Copy, ms = HOME_MS) => {
    c.to = HOME;
    const end = () => {
      c.live = false;
    };
    fly(c, homeAt(), ms, { rot: REST_TILT, arc: 10, end });
    if (reduce) finish(c);
  };

  const sewOn = (w: number) => {
    const s = sim.current;
    const c = s.sides[w];
    Object.assign(c, { t: 0, settled: 0, trail: 0, hot: 0, phase: "sewing" });
    if (reduce) Object.assign(c, { phase: "sewn", settled: 1, shown: SCORE[w] });
    else c.swayV += (w ? -1 : 1) * 0.011;
  };

  const snap = (c: Copy, w: number) => {
    sim.current.sides[w].phase = "coming";
    c.to = w;
    const end = () => {
      c.live = false;
      sewOn(w);
    };
    fly(c, slotCentre(loom.current!, w), SNAP_MS, { end });
    if (reduce) finish(c);
  };

  const launch = (w: number) => {
    const s = sim.current;
    if (!loom.current || s.sides[w].phase !== "empty") return;
    s.copies.forEach((m) => m.live && !m.held && !m.flight && (m.live = false)); // a half-made nudge
    const c = take(homeAt(), REST_TILT);
    s.sides[w].phase = "coming";
    c.to = w;
    const over = slotCentre(loom.current, w);
    fly(c, { x: over.x, y: over.y - 5 }, CARRY_MS, { rot: 0, up: 1, arc: loom.current.geo.phone ? 0 : 38, end: () => snap(c, w) });
    if (reduce) finish(c);
    wake();
  };

  /** Lift a sewn patch off. The copy starts exactly where the patch was. */
  const peel = (w: number) => {
    const s = sim.current;
    const c = s.sides[w];
    const from = slotCentre(loom.current!, w);
    from.y -= c.lift;
    Object.assign(c, { phase: "empty", trail: reduce ? 0 : 1, lift: 0, hover: false, settled: 0 });
    if (reduce) c.shown = CLIMB[w][0];
    if (!reduce) s.encore = 0;
    return take(from, 0);
  };

  const unpick = () => {
    setPick(-1);
    setPeek(-1);
  };

  const settle = () => {
    if (reduce) {
      draw();
      report();
    }
    wake();
  };

  const stopWaiting = () => {
    const s = sim.current;
    if (s.demo) s.plan = -1;
    s.demo = false;
    if (!s.waiting) return;
    s.waiting = false;
    s.copies.forEach((c) => {
      if (c.live && !c.held && !c.flight) sendHome(c, 220);
    });
    wake();
  };

  tick.current = (dt) => {
    const s = sim.current;
    const l = loom.current;
    if (!l) return false;
    let busy = false;
    const inAir = s.copies.some((c) => c.live);
    const working = s.sides.some((c) => c.phase === "coming" || c.phase === "sewing");

    if (s.waiting && s.focus >= 0) s.copies[0].live = false; // someone is reading a signal: let them
    else if (s.waiting && s.seen) {
      busy = true;
      s.waited += dt;
      const u = (s.waited - NUDGE_AT) / NUDGE_MS;
      const c = s.copies[0];
      if (u > 0 && u < 1) {
        const home = homeAt();
        const lean = u < 0.45 ? easeOut(u / 0.45) : 1 - easeInOut((u - 0.45) / 0.55);
        const [dx, dy] = l.geo.phone ? [3, -14] : [-18, -5];
        Object.assign(c, { live: true, x: home.x + dx * lean, y: home.y + dy * lean, rot: REST_TILT - 2.5 * lean, up: lean });
      } else c.live = false;
      if (s.waited >= DEMO_AT) {
        s.waiting = false;
        s.demo = true;
        s.plan = 0;
      }
    }

    if (s.plan >= 0) {
      busy = true;
      if (!inAir && !working) s.plan = Math.max(0, s.plan - dt);
      if (s.plan === 0 && !inAir && !working) {
        const next = s.sides.findIndex((c) => c.phase === "empty");
        s.plan = next < 0 ? -1 : HOLD_MS;
        if (next >= 0) launch(next);
      }
    }

    /* copies in the air */
    let pull = [0, 0];
    let hot = -1;
    s.copies.forEach((c) => {
      if (!c.live) return;
      const f = c.flight;
      if (f) {
        busy = true;
        f.t = Math.min(f.ms, f.t + dt);
        const u = f.t / f.ms;
        const e = f.ms <= SNAP_MS ? easeOut(u) : easeInOut(u);
        c.x = lerp(f.x, f.toX, e);
        c.y = lerp(f.y, f.toY, e) - Math.sin(Math.PI * e) * f.arc;
        c.up = f.toUp > f.up ? lerp(f.up, f.toUp, easeOut(clamp((f.t / f.ms) * 4))) : lerp(f.up, f.toUp, u * u);
        const swing = f.ms > SNAP_MS ? clamp((f.toX - f.x) / 26, -7, 7) * Math.sin(Math.PI * e) : 0;
        c.rot = lerp(f.rot, f.toRot, e) + swing;
        if (u >= 1) {
          c.flight = null;
          f.end();
        }
      } else if (c.held) {
        const speed = dt ? (c.x - c.lastX) / dt : 0;
        c.up = near(c.up, 1, dt, 45);
        if (!reduce) {
          const lean = clamp(speed * 9, -9, 9);
          for (let left = dt; left > 0; left -= 8) {
            const h = Math.min(8, left) / 1000;
            c.rotV += ((lean - c.rot) * 210 - c.rotV * 17) * h;
            c.rot = clamp(c.rot + c.rotV * h, -9, 9);
          }
        } else c.rot = 0;
        if (c.up < 1 || Math.abs(c.rot) > 0.03 || Math.abs(c.rotV) > 0.2 || speed) busy = true;
        hot = target(c);
      }
      c.lastX = c.x;
      /* the nearest cloth leans towards a patch that is being carried */
      if ((c.held || c.to !== HOME) && c.up > 0.3 && !reduce) {
        const mid = WHO.map((w) => slotCentre(l, w));
        const w = Math.abs(c.x - mid[0].x) < Math.abs(c.x - mid[1].x) ? 0 : 1;
        const gap = c.x - mid[w].x;
        pull[w] = -clamp(gap / 60, -1, 1) * 1.2 * clamp(1 - Math.abs(gap) / 320);
      }
    });

    s.sides.forEach((c, w) => {
      if (c.phase === "sewing") {
        busy = true;
        c.t += dt;
        if (c.t >= N * STRIPE_MS + SIDES_MS) c.phase = "sewn";
      }
      if (c.phase === "sewn" && c.settled < 1) {
        busy = true;
        c.settled = Math.min(1, c.settled + dt / 700);
      }
      if (c.trail > 0) {
        busy = true;
        c.trail = Math.max(0, c.trail - dt / 120);
      }
      const goal =
        c.phase === "sewn" ? CLIMB[w][N] : c.phase === "sewing" ? CLIMB[w][Math.min(N, Math.floor(c.t / STRIPE_MS) + 1)] : CLIMB[w][0];
      if (Math.abs(c.shown - goal) > 0.05) {
        busy = true;
        c.shown = near(c.shown, goal, dt, 45);
      } else c.shown = goal;

      const hotTo = hot === w ? 1 : 0;
      if (c.hot !== hotTo) {
        busy = true;
        c.hot = reduce ? hotTo : clamp(c.hot + (hotTo ? dt : -dt) / 120);
      }

      /* a sewn patch rises a little under the mouse, and once by itself so you know it is there */
      let rise = c.phase === "sewn" && c.settled === 1 && c.hover && !reduce ? 4 : 0;
      if (w === 1 && s.encore >= 0 && s.sides.every((o) => o.phase === "sewn" && o.settled === 1)) {
        busy = true;
        s.encore += dt;
        const t = s.encore - ENCORE_AT;
        if (t > 0) rise = Math.max(rise, t < 760 ? 8 : 0);
        if (t > 1300) s.encore = -1;
      }
      if (c.lift !== rise) {
        busy = true;
        c.lift = near(c.lift, rise, dt, rise ? 60 : 95);
        if (Math.abs(c.lift - rise) < 0.05) c.lift = rise;
      }

      /* hung from the rod like a soft pendulum */
      if (!reduce) {
        for (let left = dt; left > 0; left -= 8) {
          const h = Math.min(8, left);
          c.swayV += ((pull[w] - c.sway) * 0.00016 - c.swayV * 0.0085) * h;
          c.sway += c.swayV * h;
        }
        if (Math.abs(c.sway - pull[w]) > 0.012 || Math.abs(c.swayV) > 0.0002) busy = true;
        else c.sway = pull[w];
      }
    });

    s.dims.forEach((d, i) => {
      const to = s.focus >= 0 && s.focus !== i ? 1 : 0;
      if (d === to) return;
      busy = true;
      s.dims[i] = reduce ? to : clamp(d + (to ? dt : -dt) / 160);
    });
    return busy;
  };

  /** The empty cloth a carried patch would land on, or -1. */
  const target = (c: Copy) => {
    const { geo } = loom.current!;
    let best = -1;
    WHO.forEach((w) => {
      if (sim.current.sides[w].phase !== "empty") return;
      const over = c.x > geo.x[w] - 40 && c.x < geo.x[w] + geo.cw + 40 && c.y > geo.top - 40 && c.y < geo.top + geo.ch + 40;
      const off = Math.abs(c.x - geo.x[w] - geo.cw / 2);
      if (over && (best < 0 || off < Math.abs(c.x - geo.x[best] - geo.cw / 2))) best = w;
    });
    return best;
  };

  /* ── size, weaving, visibility ───────────────────────────── */
  useLayoutEffect(() => {
    const n = root.current;
    if (!n) return;
    const measure = () => {
      setWidth(Math.min(640, n.clientWidth));
      setRatio(clamp(window.devicePixelRatio || 1, 1, 2));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(n);
    window.addEventListener("resize", measure);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, []);

  useLayoutEffect(() => {
    if (!width || !close) return;
    const s = sim.current;
    // a turned phone puts everything down first, so nothing is left hanging in the old layout
    press.current = null;
    s.copies.forEach((c) => (c.flight ? finish(c) : (c.live = c.held = false)));
    const l = (loom.current = buildLoom(geometry(width), ratio));
    s.sides.forEach((c) => (c.drawn = ""));
    s.tableDrawn = "";
    if (tableShade.current) paintShade(tableShade.current, l);
    flyers.current.forEach((n) => {
      if (!n) return;
      const [shade, face] = n.querySelectorAll("canvas");
      paintShade(shade, l);
      paintPatch(face, l, []);
      n.style.width = `${l.slot.w / l.r}px`;
      n.style.height = `${l.slot.h / l.r}px`;
    });
    draw();
    report();
    wake();
  }, [width, ratio, close]); // eslint-disable-line react-hooks/exhaustive-deps

  // no deps on purpose: a React re-render must never leave a stale inline style behind
  useLayoutEffect(() => draw());

  useEffect(() => {
    sim.current.focus = focus;
    wake();
  }, [focus, wake]);

  useEffect(() => {
    const n = root.current;
    const s = sim.current;
    if (!n) return;
    const weaveSoon = new IntersectionObserver(([e]) => e.isIntersecting && setClose(true), { rootMargin: "600px" });
    const watch = new IntersectionObserver(
      ([e]) => {
        s.visible = e.isIntersecting;
        s.seen = e.intersectionRatio >= 0.6;
        wake();
      },
      { threshold: [0, 0.6] }
    );
    weaveSoon.observe(n);
    watch.observe(n);
    document.addEventListener("visibilitychange", wake);
    return () => {
      weaveSoon.disconnect();
      watch.disconnect();
      document.removeEventListener("visibilitychange", wake);
      s.visible = false;
      cancelAnimationFrame(s.raf);
      s.raf = 0;
    };
  }, [wake]);

  /* ── hands ───────────────────────────────────────────────── */
  const inSlot = (e: PointerEvent, w: number) => {
    const l = loom.current;
    if (!l || !root.current) return false;
    const r = root.current.getBoundingClientRect();
    const at = slotCentre(l, w);
    return Math.abs(e.clientX - r.left - at.x) < l.geo.cw / 2 && Math.abs(e.clientY - r.top - at.y) < l.geo.slot.h / 2 + 8;
  };

  const onDown = (from: number) => (e: PointerEvent<HTMLButtonElement>) => {
    if (!loom.current || press.current?.copy || (e.pointerType === "mouse" && e.button !== 0)) return;
    if (from !== HOME && (sim.current.sides[from].phase !== "sewn" || !inSlot(e, from))) return;
    const at = from === HOME ? homeAt() : slotCentre(loom.current, from);
    const r = root.current!.getBoundingClientRect();
    press.current = {
      id: e.pointerId, from, x: e.clientX, y: e.clientY,
      offX: at.x + r.left - e.clientX, offY: at.y + r.top - e.clientY,
      touch: e.pointerType !== "mouse", copy: null,
    };
  };

  const onMove = (from: number) => (e: PointerEvent<HTMLButtonElement>) => {
    const s = sim.current;
    const p = press.current;
    if (from !== HOME && e.pointerType === "mouse" && !p) {
      if (s.sides[from].phase !== "sewn") s.sides[from].fresh = true;
      const over = s.sides[from].phase === "sewn" && !s.sides[from].fresh && inSlot(e, from);
      e.currentTarget.style.cursor = over ? "grab" : "";
      if (over !== s.sides[from].hover) {
        s.sides[from].hover = over;
        wake();
      }
    }
    if (!p || p.id !== e.pointerId || !loom.current) return;
    if (!p.copy) {
      const [dx, dy] = [e.clientX - p.x, e.clientY - p.y];
      // on a cloth, a finger going up or down is scrolling the page
      if (from !== HOME && p.touch ? Math.abs(dx) < 8 : Math.hypot(dx, dy) < 6) return;
      if (from !== HOME && s.sides[from].phase !== "sewn") {
        press.current = null;
        return;
      }
      e.currentTarget.setPointerCapture(e.pointerId);
      e.currentTarget.style.cursor = "grabbing";
      dragged.current = true;
      stopWaiting();
      s.plan = -1;
      unpick();
      s.copies.forEach((c) => c.live && !c.flight && (c.live = false));
      p.copy = from === HOME ? take(homeAt(), REST_TILT) : peel(from);
      p.copy.held = true;
    }
    const r = root.current!.getBoundingClientRect();
    p.copy.x = e.clientX - r.left + p.offX;
    p.copy.y = e.clientY - r.top + p.offY;
    if (reduce) draw();
    wake();
  };

  /** Let go: onto the cloth under it, back where it was, or home. */
  const release = (how: "drop" | "undo" | "home") => {
    const p = press.current;
    press.current = null;
    if (!p?.copy) return;
    const c = p.copy;
    c.held = false;
    const w = how === "drop" ? target(c) : -1;
    if (w >= 0) {
      sim.current.sides[w].fresh = !p.touch;
      snap(c, w);
    } else if (how === "undo" && p.from !== HOME && sim.current.sides[p.from].phase === "empty") {
      const from = p.from;
      sim.current.sides[from].phase = "coming";
      c.to = from;
      const end = () => {
        c.live = false;
        Object.assign(sim.current.sides[from], { phase: "sewn", settled: 0 });
      };
      fly(c, slotCentre(loom.current!, from), HOME_MS, { end });
      if (reduce) finish(c);
    } else sendHome(c);
    settle();
  };
  const onUp = (e: PointerEvent<HTMLButtonElement>) => {
    e.currentTarget.style.cursor = "";
    if (press.current?.id === e.pointerId) release("drop");
  };
  const onCancel = (e: PointerEvent<HTMLButtonElement>) => {
    e.currentTarget.style.cursor = "";
    if (press.current?.id === e.pointerId) release("undo");
  };
  const hands = (from: number) => ({
    onPointerDown: onDown(from),
    onPointerMove: onMove(from),
    onPointerUp: onUp,
    onPointerCancel: onCancel,
    onLostPointerCapture: onCancel,
    onPointerLeave: () => {
      if (from === HOME) return;
      sim.current.sides[from].fresh = false;
      if (!sim.current.sides[from].hover) return;
      sim.current.sides[from].hover = false;
      wake();
    },
  });

  // Escape works wherever the focus is while a patch is in the hand
  const letGo = useRef(() => {});
  letGo.current = () => {
    if (press.current?.copy) return release("home");
    const s = sim.current;
    s.copies.forEach((c) => {
      if (!c.live || !c.flight || c.to === HOME || s.sides[c.to].phase !== "coming") return;
      s.sides[c.to].phase = "empty";
      sendHome(c);
    });
    wake();
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && letGo.current();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  /** A click that ends a drag is not a tap. */
  const tap = (act: () => void) => (e: MouseEvent) => {
    const skip = dragged.current && e.detail > 0;
    dragged.current = false;
    if (skip || !loom.current) return;
    unpick();
    act();
    settle();
  };
  const takeOff = (w: number, ms = HOME_MS) => sendHome(peel(w), ms);
  const tapPatch = tap(() => {
    const s = sim.current;
    const next = s.sides.findIndex((c) => c.phase === "empty");
    s.plan = -1;
    if (next >= 0) launch(next);
    else if (!reduce && s.sides.every((c) => c.settled === 1)) s.encore = ENCORE_AT; // nothing left to sew: show where it went
  });
  const tapCloth = (w: number) =>
    tap(() => {
      const { phase } = sim.current.sides[w];
      sim.current.plan = -1;
      if (phase === "empty") launch(w);
      else if (phase === "sewn") takeOff(w);
    });
  const both = view.on[0] && view.on[1];
  const tapMain = tap(() => {
    const s = sim.current;
    if (s.sides.every((c) => c.phase === "sewn")) WHO.forEach((w) => takeOff(w, 500));
    else if (reduce) WHO.forEach(launch);
    else s.plan = 0;
  });

  /* ── layout ──────────────────────────────────────────────── */
  const phone = g?.phone;
  const slotW = g ? g.sw * N : 0;
  // while a signal is being compared, the middle only says what the chalk line is
  const hint =
    focus >= 0 && (view.on[0] || view.on[1]) ? COPY.chalk
    : both ? (phone ? COPY.hintDonePhone : COPY.hintDone)
    : phone ? COPY.hintPhone
    : COPY.hint;
  const tight = !!g && g.W - slotW < 208; // very small phones: the hint needs two lines

  return (
    <div
      ref={root}
      role="group"
      aria-label={COPY.group}
      className="drawn relative isolate h-[734px] w-full max-w-[640px] select-none font-sans min-[680px]:h-[604px]"
      style={g ? { height: g.under.H } : undefined}
      onPointerDownCapture={(e) => {
        // a touch drag ends without a click, so every new press starts clean
        dragged.current = false;
        // a finger that only scrolls past has not touched the piece
        if (e.pointerType === "mouse") stopWaiting();
      }}
      onPointerUpCapture={stopWaiting}
      onKeyDownCapture={stopWaiting}
      onFocusCapture={stopWaiting}
    >
      <p className="sr-only">{COPY.hidden}</p>
      {g && (
        <>
          <p className="font-display absolute left-0 top-0 whitespace-nowrap font-bold" style={{ fontSize: phone ? 20 : 22, lineHeight: phone ? "26px" : "30px" }}>
            {COPY.heading[both ? 1 : 0]}
          </p>

          {/* who, and their score */}
          {WHO.map((w) => (
            <div key={w} className="absolute" style={{ left: g.x[w], top: phone ? 56 : 40, width: g.cw, height: phone ? 62 : 52 }}>
              <span className="absolute left-0 font-semibold" style={{ top: phone ? 9 : 4, fontSize: 18, lineHeight: "24px" }}>
                {NAMES[w]}
              </span>
              <span
                ref={(n) => (states.current[w] = n)}
                className="absolute left-0 whitespace-nowrap text-ink-dim"
                style={{ top: phone ? 40 : 28, fontSize: phone ? 14 : 15, lineHeight: "20px" }}
              />
              <span
                ref={(n) => (scores.current[w] = n)}
                className="font-display absolute right-0 font-bold tabular-nums"
                style={{ top: phone ? 2 : 6, fontSize: phone ? 40 : 48, lineHeight: phone ? "40px" : "48px" }}
              />
              {/* 0 to 100 as one thread: a mark at 50, and gold for how far above it the score has gone */}
              <span aria-hidden className="absolute left-0 right-0 h-1" style={{ top: phone ? 65 : 60 }}>
                <span className="absolute inset-x-0 top-[1px] h-0.5 bg-ink/30" />
                <span ref={(n) => (rises.current[w] = n)} className="thread absolute left-1/2 right-0 top-0 !h-1" style={{ background: `repeating-linear-gradient(115deg, rgb(0 0 0 / .2) 0 1.5px, transparent 1.5px 5px), ${DYE.turmeric}` }} />
                <span className="absolute left-1/2 top-[-3px] h-2.5 w-0.5 -translate-x-1/2 bg-ink" />
              </span>
            </div>
          ))}
          {phone ? (
            <p className="absolute left-0 whitespace-nowrap text-ink-dim" style={{ top: 28, fontSize: 14, lineHeight: "20px" }}>
              {COPY.score}, {COPY.range}. {COPY.scale}.
            </p>
          ) : (
            <div className="absolute text-center" style={{ left: g.W / 2 - 116, top: 42, width: 232 }}>
              <p className="font-semibold" style={{ fontSize: 17, lineHeight: "24px" }}>{COPY.score}</p>
              <p className="text-ink-dim" style={{ fontSize: 15, lineHeight: "22px" }}>{COPY.range}. {COPY.scale}.</p>
            </div>
          )}

          {/* the rod, and the two cloths tied to it */}
          <div aria-hidden className="absolute" style={{ left: -7, right: -7, top: g.rod, height: 6, borderRadius: 3, background: `linear-gradient(#ffdc85, ${DYE.turmeric} 45%, #b9791a 60%)`, boxShadow: "0 3px 6px rgba(6,6,36,.45)" }}>
            {["left-[-3px]", "right-[-3px]"].map((at) => (
              <span key={at} className={`absolute top-[-3px] h-3 w-2.5 rounded-[4px] ${at}`} style={{ background: `linear-gradient(#ffdc85, ${DYE.turmeric} 45%, #b9791a 75%)` }} />
            ))}
          </div>
          {WHO.map((w) => (
            <canvas
              key={w}
              ref={(n) => (cloths.current[w] = n)}
              aria-hidden
              className="pointer-events-none absolute will-change-transform"
              style={{ left: g.x[w] - 20, top: g.rod - 3, transformOrigin: "50% 6px" }}
            />
          ))}

          {/* today's readings, as one loose piece */}
          <p
            aria-hidden
            className={`absolute text-ink-dim ${phone ? "" : "flex items-end justify-center text-center"} ${hint === COPY.hintPhone ? "" : "whitespace-pre"}`}
            style={phone ? { left: slotW + 16, right: 0, top: 434, fontSize: tight ? 14 : 15, lineHeight: "18px" } : { left: g.W / 2 - 90, top: 164, width: 180, height: 46, fontSize: 15, lineHeight: "21px" }}
          >
            {hint}
          </p>
          <button
            type="button"
            aria-label={both ? `${COPY.patch}. On both cloths.` : `${COPY.patch}. Sew onto the next cloth.`}
            className="absolute cursor-grab touch-none"
            style={{ left: g.swatch.x, top: g.swatch.y, width: slotW, height: g.slot.h, transform: `rotate(${REST_TILT}deg)` }}
            onClick={tapPatch}
            {...hands(HOME)}
          >
            <canvas ref={tableShade} aria-hidden className="pointer-events-none absolute left-[-20px] top-[-16px] max-w-none" />
            <canvas ref={table} aria-hidden className="pointer-events-none absolute left-0 top-0" />
            <Pin />
          </button>
          <p className="absolute whitespace-nowrap font-semibold" style={phone ? { left: slotW + 16, top: 409, fontSize: 17, lineHeight: "24px" } : { left: g.W / 2 - 90, top: 352, width: 180, textAlign: "center", fontSize: 17, lineHeight: "24px" }}>
            {focus >= 0 ? `Today ${SIGNALS[focus].read[0]}` : COPY.patch}
          </p>

          {WHO.map((w) => (
            <button
              key={w}
              type="button"
              aria-label={view.on[w] ? `Take the patch off ${NAMES[w]}'s cloth` : `Sew the patch onto ${NAMES[w]}'s cloth`}
              className="absolute z-[2] touch-pan-y"
              style={{ left: g.x[w], top: g.top, width: g.cw, height: g.ch }}
              onClick={tapCloth(w)}
              {...hands(w)}
            />
          ))}

          <button
            type="button"
            className="sewn absolute z-[2] whitespace-nowrap !px-0"
            style={phone ? { left: slotW + 16, right: 0, maxWidth: 200, top: 480, height: 54, fontSize: 17 } : { left: g.W / 2 - 90, top: 386, width: 180, height: 54 }}
            onClick={tapMain}
          >
            {both ? COPY.again : COPY.play}
          </button>

          {/* the live line keeps its last result while the needle runs, so each result is read out once */}
          <div className="absolute left-0 right-0 select-text" style={{ top: g.under.say, fontSize: phone ? 16 : 17, lineHeight: phone ? "24px" : "26px" }}>
            {view.sewing >= 0 && <p aria-hidden>{counting(view.sewing)}</p>}
            <p aria-live="polite" className={view.sewing >= 0 ? "sr-only" : ""}>
              {focus >= 0 ? SIGNALS[focus].say : sentence(view.said)}
              {focus >= 0 && <span className="sr-only">{spoken(SIGNALS[focus])}</span>}
            </p>
          </div>

          {/* the five signals: a caption for each stripe */}
          <div
            className={`absolute left-0 right-0 flex ${phone ? "flex-wrap" : "justify-between"}`}
            style={{ top: g.under.names, columnGap: tight ? 12 : 22 }}
            onPointerLeave={() => setPeek(-1)}
          >
            {SIGNALS.map((s, i) => (
              <button
                key={s.name}
                type="button"
                aria-pressed={pick === i}
                className={`relative flex h-11 items-center whitespace-nowrap font-medium transition-colors duration-150 ${chosen === i ? "text-ink" : "text-ink-dim"}`}
                style={{ fontSize: 15, lineHeight: "20px", paddingBottom: 8 }}
                onClick={() => setPick(pick === i ? -1 : i)}
                onPointerEnter={(e) => e.pointerType === "mouse" && setPeek(i)}
              >
                {s.name}
                <span aria-hidden className="absolute bottom-2 left-0 h-1 transition-[width] duration-200" style={{ width: chosen === i ? "100%" : 18 }}>
                  <span ref={(n) => (threads.current[i] = n)} className="thread block !h-1 w-full origin-left" style={{ background: `repeating-linear-gradient(115deg, rgb(0 0 0 / .2) 0 1.5px, transparent 1.5px 5px), ${DYE[s.dye]}` }} />
                </span>
              </button>
            ))}
          </div>
          <p className="absolute left-0 right-0 select-text text-ink-dim" style={{ top: g.under.note, fontSize: 14, lineHeight: "22px" }}>
            {phone ? COPY.notePhone : COPY.note} <span className="whitespace-nowrap">{COPY.noteEnd}</span>
          </p>

          {[0, 1, 2].map((i) => (
            <div key={i} ref={(n) => (flyers.current[i] = n)} aria-hidden className="pointer-events-none invisible absolute left-0 top-0 z-10 will-change-transform">
              <canvas className="absolute left-[-20px] top-[-20px] max-w-none" />
              <canvas className="absolute left-0 top-0" />
            </div>
          ))}
        </>
      )}
    </div>
  );
}

/** A dressmaker's pin holding the loose patch. */
function Pin() {
  return (
    <svg aria-hidden className="pointer-events-none absolute left-1/2 top-[-7px] overflow-visible" width="26" height="30" viewBox="0 0 26 30">
      <path d="M7 8.5 17 27" stroke="rgba(6,6,36,.5)" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M5 6 15 25" stroke="#dfe3f4" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="5" cy="6" r="5" fill={DYE.lac} stroke={DYE.deep} strokeWidth="1.4" />
      <circle cx="3.6" cy="4.6" r="1.3" fill="#fff" opacity=".8" />
    </svg>
  );
}
