/**
 * Hero stage: a tangled sub-contracting process that pulls straight into a product.
 *
 * One number, `p` (0 = mess, 1 = finished), drives everything. The visitor holds
 * the loose end of the string; pulling it along the rail raises `p`. All motion is
 * written straight to transform / opacity / SVG `d` from a single rAF loop that
 * only runs while something is moving and the stage is on screen.
 *
 * Object colours live in OBJ (UntanglePapers.tsx); page chrome uses theme tokens.
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent, PointerEvent as RPointerEvent } from "react";
import { useReducedMotion } from "framer-motion";
import {
  CHUNK, LEAD, N_CHUNKS, N_SAMPLES, PER_SEG, SCRAPS, SLIPS, TAIL,
  buildString, clamp, cleanPin, easeInOut, easeOut, easeOutBack,
  geometry, lerp, looseSize, loosePos, pathThrough, span, tailPoint,
} from "./UntangleGeometry";
import type { Pt } from "./UntangleGeometry";
import { OBJ, PAPERS, STEPS, Scrap, StepCard, Tick } from "./UntanglePapers";

/* left alone, the handle asks to be pulled twice, then shows what pulling does */
const TUGS = [1800, 4500];
const TUG_MS = 850;
const TUG_P = 0.06;
const AUTO_MS = 8000;
const PLAY_MS = 6200;
const SPREAD = 1.5; // how far the first step runs ahead of the last
const FLOW_END = 0.87; // the rest of p is the payoff: metrics, stamp, status
const PEEK_MS = 2600;

/** Handle position while waiting: a quick pull, then it drops back with one small rebound. */
const tug = (t: number) => {
  const u = Math.max(...TUGS.map((at) => (t >= at && t < at + TUG_MS ? (t - at) / TUG_MS : 0)));
  const v = span(u, 0.35, 1);
  return TUG_P * easeOut(span(u, 0, 0.35)) * Math.exp(-4 * v) * Math.abs(Math.cos(v * Math.PI * 1.5));
};

const local = (t: number, q: number) => clamp(q * (1 + SPREAD) - t * SPREAD);

export default function Untangle() {
  const reduce = !!useReducedMotion();
  const root = useRef<HTMLDivElement>(null);
  const rail = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [done, setDone] = useState(reduce);
  const [peeked, setPeeked] = useState(-1);

  const slipA = useRef<(HTMLDivElement | null)[]>([]);
  const slipB = useRef<(HTMLDivElement | null)[]>([]);
  const slots = useRef<(HTMLDivElement | null)[]>([]);
  const scraps = useRef<(HTMLDivElement | null)[]>([]);
  const pins = useRef<(HTMLDivElement | null)[]>([]);
  const nodes = useRef<(HTMLDivElement | null)[]>([]);
  const strands = useRef<(SVGPathElement | null)[][]>([[], [], []]);
  const els = useRef<Record<string, HTMLElement | null>>({});
  const el = (k: string) => (n: HTMLElement | null) => {
    els.current[k] = n;
  };

  const sim = useRef({
    p: reduce ? 1 : 0,
    target: reduce ? 1 : 0,
    mode: (reduce ? "idle" : "auto") as "auto" | "play" | "idle",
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
  });

  const g = useMemo(() => (size.w ? geometry(size.w, size.h) : null), [size]);
  const model = useMemo(() => (g ? buildString(g) : null), [g]);

  /* ── draw one frame ──────────────────────────────────────── */
  const draw = useCallback(() => {
    if (!g || !model) return;
    const s = sim.current;
    const { p } = s;
    const q = clamp(p / FLOW_END);
    const R = g.compact ? 60 : 105;

    const nudge = (x: number, y: number, amt: number): Pt => {
      if (s.push < 0.01 || amt < 0.01) return [0, 0];
      const dx = x - s.mx;
      const dy = y - s.my;
      const d = Math.hypot(dx, dy) || 1;
      const f = Math.exp(-(d * d) / (2 * R * R)) * (g.compact ? 9 : 17) * s.push * amt;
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
      let x = lerp(mx, row.x + row.w / 2, e) + n[0];
      const y = lerp(my, row.y + row.h / 2, e) + n[1] - lift * (g.compact ? 12 : 22);
      const flip = pk > 0 ? 180 * (1 - pk) : 180 * easeInOut(span(l, 0.3, 0.72));
      const rot = pk > 0 ? (k % 2 ? 5 : -5) * pk : slip.rot * (1 - easeOut(span(l, 0, 0.8)));
      const land = Math.sin(span(l, 0.72, 1) * Math.PI) * 0.025;
      const showA = flip < 90;
      const sA = g.ms * (1 + lift * 0.1 + pk * 0.04);
      const wB = lerp((mw * g.ms * 1.25) / row.w, 1, easeOut(span(flip, 90, 180)));
      if (!showA) x = clamp(x, (row.w * wB) / 2 + 4, g.W - (row.w * wB) / 2 - 4);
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
      const x = lerp(mx, row.x + row.w * 0.6, e) + nd[0];
      const y = lerp(my, row.y + row.h / 2, e) + nd[1] - Math.sin(Math.PI * e) * 30;
      n.style.transform = `translate3d(${(x - w / 2).toFixed(2)}px,${(y - h / 2).toFixed(2)}px,0) rotate(${(sc.rot + e * (i % 2 ? 70 : -70)).toFixed(2)}deg) scale(${(g.ms * lerp(1, 0.15, e)).toFixed(4)})`;
      n.style.opacity = (1 - span(l, 0.45, 0.8)).toFixed(3);
    });

    /* the string */
    const pts: Pt[] = [];
    const knobX = lerp(g.rail.x0, g.rail.x1, p);
    const amp = g.compact ? 4 : 7;
    const body = N_SAMPLES - TAIL;
    for (let i = 0; i < body; i++) {
      const l = local(model.t[i], q);
      const e = easeInOut(l);
      const m = model.mess[i];
      const c = model.clean[i];
      const nd = nudge(m[0], m[1], 1 - e);
      // twang as it goes taut
      const ring = Math.sin(span(l, 0.55, 1) * Math.PI) * amp;
      pts.push([
        lerp(m[0], c[0], e) + nd[0] + ring * Math.sin(i * 0.5 + l * 26),
        lerp(m[1], c[1], e) + nd[1],
      ]);
    }
    const from = pts[body - 1];
    for (let i = 1; i <= TAIL; i++) pts.push(tailPoint(i, from, knobX, g));
    for (let c = 0; c < N_CHUNKS; c++) {
      const a = c * CHUNK;
      const b = Math.min(N_SAMPLES - 1, a + CHUNK);
      const fill = pathThrough(pts, Math.max(0, a - 1), b);
      strands.current[0][c]?.setAttribute("d", pathThrough(pts, a, b));
      strands.current[1][c]?.setAttribute("d", fill);
      strands.current[2][c]?.setAttribute("d", fill);
    }

    /* pins become timeline nodes */
    for (let k = 0; k < 6; k++) {
      const at = pts[LEAD + PER_SEG * k];
      const l = local(k / 5, q);
      const tr = `translate3d(${at[0].toFixed(2)}px,${at[1].toFixed(2)}px,0)`;
      const pin = pins.current[k];
      const node = nodes.current[k];
      if (pin) pin.style.transform = `${tr} scale(${(1 - easeInOut(span(l, 0.28, 0.5))).toFixed(3)})`;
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
    [0, 1].forEach((i) => {
      const v = span(p, 0.8 + i * 0.05, 0.93 + i * 0.05);
      const back = v > 0 ? easeOutBack(v) : 0;
      set(`met${i}`, easeOut(span(v, 0, 0.5)), `translate3d(0,${((1 - back) * 34).toFixed(1)}px,0) rotate(${((1 - easeOut(v)) * (i ? 5 : -5)).toFixed(2)}deg)`);
    });
    set("metSlot", span(p, 0.1, 0.25) * (1 - span(p, 0.84, 0.9)));
    const st = span(p, 0.93, 0.99);
    set("stamp", st > 0 ? 1 : 0, `rotate(-7deg) scale(${lerp(2.6, 1, st * st * st).toFixed(3)})`);
    set("open", 1 - span(p, 0.94, 0.96));
    set("closed", span(p, 0.96, 0.98));
    set("knob", 1, `translate3d(${knobX.toFixed(2)}px,${g.rail.y}px,0) rotate(${(p * 720).toFixed(1)}deg)`);
    // the bead pushes its label along, so a tug never covers it
    set("pull", 1 - span(p, TUG_P + 0.01, 0.15), `translate3d(${(knobX - g.rail.x0).toFixed(1)}px,0,0)`);

    const slider = els.current.slider;
    if (slider) {
      const inPlace = STEPS.filter((_, k) => local(k / 5, q) >= 0.99).length;
      slider.setAttribute("aria-valuenow", String(Math.round(p * 100)));
      slider.setAttribute(
        "aria-valuetext",
        p < 0.02 ? "Tangled process" : p > 0.99 ? "Finished product, all six steps in order" : `${inPlace} of 6 steps in place`
      );
      slider.style.transform = `translate3d(${knobX.toFixed(2)}px,${g.rail.y}px,0)`;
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

  const wake = useCallback(() => {
    const s = sim.current;
    if (s.raf || !s.visible) return;
    s.last = performance.now();
    const step = (now: number) => {
      const gap = now - s.last;
      const dt = clamp(gap, 0, 48);
      s.last = now;
      let busy = false;
      if (s.mode === "auto" && s.railSeen) {
        busy = true;
        s.waited += clamp(gap, 0, 300); // real time, so slow frames at load don't stretch the wait
        s.p = tug(s.waited);
        if (s.waited >= AUTO_MS) s.mode = "play";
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
      s.raf = busy && s.visible ? requestAnimationFrame(step) : 0;
    };
    s.raf = requestAnimationFrame(step);
  }, [reduce]);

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
    const io = new IntersectionObserver(([e]) => {
      s.visible = e.isIntersecting;
      if (s.visible) wake();
    });
    io.observe(n);
    return () => {
      io.disconnect();
      s.visible = false;
      cancelAnimationFrame(s.raf);
      s.raf = 0;
    };
  }, [wake]);

  // the wait only counts while the handle can be seen
  const ready = !!g;
  useEffect(() => {
    const s = sim.current;
    if (!rail.current || s.mode !== "auto") return;
    const io = new IntersectionObserver(
      ([e]) => {
        s.railSeen = e.intersectionRatio >= 0.9;
        if (s.railSeen) wake();
      },
      { threshold: 0.9 }
    );
    io.observe(rail.current);
    return () => io.disconnect();
  }, [ready, wake]);

  /* a parcel runs the finished route */
  const parcel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const n = parcel.current;
    const box = root.current;
    if (!n || !box || !g || !done || reduce || !n.animate) return;
    const [x, y0] = cleanPin(0, g);
    const y1 = cleanPin(5, g)[1];
    const at = (y: number, sc: number) => `translate3d(${x}px,${y}px,0) scale(${sc})`;
    const anim = n.animate(
      [
        { transform: at(y0, 0), opacity: 0, offset: 0 },
        { transform: at(y0, 1), opacity: 1, offset: 0.08, easing: "cubic-bezier(.5,0,.4,1)" },
        { transform: at(y1, 1), opacity: 1, offset: 0.6 },
        { transform: at(y1, 0), opacity: 0, offset: 0.68 },
        { transform: at(y1, 0), opacity: 0, offset: 1 },
      ],
      { duration: 4200, iterations: Infinity, delay: 700 }
    );
    const io = new IntersectionObserver(([e]) => (e.isIntersecting ? anim.play() : anim.pause()));
    io.observe(box);
    return () => {
      io.disconnect();
      anim.cancel();
    };
  }, [done, g, reduce]);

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
  const toggle = () => play(sim.current.done ? 0 : 1);

  const drag = useRef<{ id: number; off: number; from: number } | null>(null);
  const railP = (clientX: number, off: number) => {
    if (!g || !root.current) return 0;
    return (clientX - root.current.getBoundingClientRect().left - off - g.rail.x0) / (g.rail.x1 - g.rail.x0);
  };
  const onDown = (e: RPointerEvent<HTMLDivElement>) => {
    if (!g || !root.current || (e.pointerType === "mouse" && e.button !== 0)) return;
    const x = e.clientX - root.current.getBoundingClientRect().left;
    const kx = lerp(g.rail.x0, g.rail.x1, sim.current.p);
    const off = Math.abs(x - kx) < g.bead / 2 + 14 ? x - kx : 0;
    drag.current = { id: e.pointerId, off, from: sim.current.p };
    e.currentTarget.setPointerCapture(e.pointerId);
    goTo(railP(e.clientX, off));
  };
  const onMove = (e: RPointerEvent<HTMLDivElement>) => {
    stopWaiting();
    if (drag.current?.id === e.pointerId) goTo(railP(e.clientX, drag.current.off));
  };
  const onUp = (e: RPointerEvent<HTMLDivElement>) => {
    if (drag.current?.id !== e.pointerId) return;
    drag.current = null;
    const t = sim.current.target;
    if (t > 0.88) goTo(1);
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
    const next: Record<string, number> = {
      ArrowRight: t + 0.1, ArrowUp: t + 0.1, ArrowLeft: t - 0.1, ArrowDown: t - 0.1,
      PageUp: t + 0.25, PageDown: t - 0.25, Home: 0, End: 1,
    };
    if (e.key in next) {
      e.preventDefault();
      goTo(next[e.key]);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      toggle();
    }
  };
  const onHover = (e: RPointerEvent) => {
    if (e.pointerType !== "mouse" || reduce || !root.current) return;
    const s = sim.current;
    s.pushTo = s.p > 0.9 ? 0 : 1;
    const r = root.current.getBoundingClientRect();
    s.mx = e.clientX - r.left;
    s.my = e.clientY - r.top;
    wake();
  };
  const peek = (k: number) => {
    const s = sim.current;
    s.peek = s.peek === k ? -1 : k;
    s.peekLeft = PEEK_MS;
    setPeeked(s.peek);
    wake();
  };

  const { compact: c, phone, z } = g ?? { compact: false, phone: false, z: 1 };
  const u = OBJ.ui;
  const sw = c ? 3.4 : 5 * z;
  const round = c ? 9 : 12 * z;
  const type = phone ? 12 : 13 * z; // the smallest size used outside the papers
  const box = c ? 14 : 20 * z;
  const strandGroup = (behind: boolean) => (
    <svg className="pointer-events-none absolute inset-0 h-full w-full overflow-visible" style={{ zIndex: behind ? 5 : 50 }} aria-hidden>
      {Array.from({ length: N_CHUNKS }, (_, i) =>
        model!.behind[i] !== behind ? null : (
          <g key={i} fill="none">
            <path ref={(n) => (strands.current[0][i] = n)} stroke={OBJ.string.edge} strokeWidth={sw + (c ? 1.6 : 2.2 * z)} />
            <path ref={(n) => (strands.current[1][i] = n)} stroke={OBJ.string.core} strokeWidth={sw} strokeLinecap="round" />
            <path ref={(n) => (strands.current[2][i] = n)} stroke={OBJ.string.twist} strokeWidth={sw * 0.7} strokeDasharray={c ? "1.2 3.2" : `${1.6 * z} ${4.4 * z}`} strokeOpacity={0.6} />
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
      onPointerLeave={() => {
        sim.current.pushTo = 0;
        wake();
      }}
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
            <div className="relative font-sans font-medium" style={{ width: c ? 88 : 104 * z, height: c ? 25 : 30 * z, fontSize: 13 * z }}>
              <span ref={el("open")} className="absolute inset-0 flex items-center justify-center rounded-md" style={{ background: u.open.bg, color: u.open.fg }}>
                In progress
              </span>
              <span ref={el("closed")} className="absolute inset-0 flex items-center justify-center rounded-md" style={{ background: u.tints[1], color: OBJ.ink }}>
                Complete
              </span>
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
                  <Paper c={c} />
                </div>
                <div ref={(n) => (slipB.current[k] = n)} className="pointer-events-none absolute left-0 top-0 will-change-transform" style={{ width: r.w, height: r.h }}>
                  <StepCard k={k} g={g} />
                </div>
              </div>
            );
          })}
          {SCRAPS.map((s, i) => {
            const [w, h] = looseSize(s, g);
            return (
              <div key={s.id} ref={(n) => (scraps.current[i] = n)} aria-hidden className="pointer-events-none absolute left-0 top-0 will-change-transform" style={{ width: w, height: h, zIndex: 40 + i }}>
                <Scrap id={s.id} c={c} />
              </div>
            );
          })}

          {strandGroup(false)}

          {SLIPS.map((_, k) => {
            const d = c ? 13 : 19 * z;
            const nd = c ? 18 : 26 * z;
            const col = OBJ.pins[k];
            return (
              <div key={k} aria-hidden className="contents">
                <div ref={(n) => (nodes.current[k] = n)} className="pointer-events-none absolute left-0 top-0" style={{ zIndex: 55 }}>
                  <div className="absolute grid place-items-center rounded-full" style={{ width: nd, height: nd, left: -nd / 2, top: -nd / 2, background: u.card, border: `${c ? 2 : 3}px solid ${OBJ.string.core}` }}>
                    <Tick s={nd / 2} w={2.1} />
                  </div>
                </div>
                <div ref={(n) => (pins.current[k] = n)} className="pointer-events-none absolute left-0 top-0" style={{ zIndex: 63 }}>
                  <div className="absolute rounded-full" style={{ width: d, height: d, left: -d / 2, top: -d / 2, background: `radial-gradient(circle at 34% 28%, #fff 0 9%, ${col} 34%, ${col} 62%, rgba(0,0,0,.55) 130%)`, boxShadow: "2px 5px 5px rgba(20,14,8,.45)" }} />
                </div>
              </div>
            );
          })}
          <div ref={parcel} aria-hidden className="pointer-events-none absolute left-0 top-0 opacity-0" style={{ zIndex: 56 }}>
            <div className="absolute" style={{ width: box, height: box, left: -box / 2, top: -box / 2, borderRadius: 3, background: `linear-gradient(90deg, transparent 42%, ${OBJ.bead.light} 42% 58%, transparent 58%), ${OBJ.bead.mid}`, border: `1.5px solid ${OBJ.bead.ink}` }} />
          </div>

          {/* closing stamp */}
          <div aria-hidden className="pointer-events-none absolute flex items-center" style={{ zIndex: 57, right: g.W - g.rows[5].x - g.rows[5].w + (phone ? 9 : 16 * z), top: g.rows[5].y, height: g.rows[5].h }}>
            <div ref={el("stamp")} className="font-bold" style={{ fontFamily: OBJ.typed, color: u.stamp, border: `${c ? 2 : 3}px solid ${u.stamp}`, borderRadius: c ? 4 : 5, padding: c ? "0 6px" : `1px ${10 * z}px`, fontSize: phone ? 15 : c ? 17 : 20 * z, lineHeight: 1.3 }}>
              CLOSED
            </div>
          </div>

          {/* what it was worth */}
          <div className="absolute flex" style={{ left: g.met.x, top: g.met.y, width: g.met.w, height: g.met.h, zIndex: 7, gap: c ? 5 : 8 * z }}>
            {[
              { n: "40%", t: "better process efficiency", fl: phone ? 0.78 : 0.86 },
              { n: "35%", t: "less wastage and reconciliation effort", fl: 1 },
            ].map((m, i) => (
              <div key={m.n} ref={el(`met${i}`)} className={`flex min-w-0 ${phone ? "flex-col justify-center" : "items-center"}`} style={{ flex: `${m.fl} 1 0`, background: u.metric[i], color: OBJ.ink, borderRadius: round, padding: phone ? "0 4px 0 9px" : `0 ${(g.W < 540 ? 11 : 16) * z}px`, gap: phone ? 4 : g.W < 540 ? 9 : 12 * z }}>
                <span className="font-display font-semibold" style={{ fontSize: phone ? 27 : c ? 34 : clamp(g.W * 0.077, 36, 48) * z, lineHeight: 1, letterSpacing: "-.04em" }}>{m.n}</span>
                <span className="font-sans font-medium" style={{ fontSize: type, lineHeight: 1.2, textWrap: "balance" }}>{m.t}</span>
              </div>
            ))}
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
          <div aria-hidden className="absolute border-t-2 border-dashed border-ink-faint opacity-60" style={{ left: g.rail.x0 + (phone ? 128 : 170 * z), top: g.rail.y - 1, width: g.rail.x1 - g.rail.x0 - (phone ? 128 : 170 * z), zIndex: 0 }} />
          <div
            ref={el("pull")}
            aria-hidden
            className="pointer-events-none absolute whitespace-nowrap font-sans font-medium text-ink"
            style={{ left: g.rail.x0 + g.bead / 2 + (c ? 10 : 13 * z), top: g.rail.y - 12, lineHeight: "24px", fontSize: phone ? 13 : 15 * z, zIndex: 51 }}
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
          <button
            type="button"
            onClick={toggle}
            onPointerMove={stopWaiting}
            onPointerDown={stopWaiting}
            onFocus={stopWaiting}
            className={`absolute rounded-full border font-sans outline-none ring-ink ring-offset-2 ring-offset-surface transition-colors focus-visible:ring-2 ${
              done
                ? "border-surface-line bg-surface-card font-medium text-ink hover:border-ink-dim"
                : "border-transparent bg-lime font-semibold text-[rgb(var(--on-primary))] hover:border-ink"
            }`}
            style={{ right: 3, top: g.rail.y - g.btn.h / 2, width: g.btn.w, height: g.btn.h, fontSize: phone ? 13.5 : 15 * z, zIndex: 67 }}
          >
            {done ? "Tangle it" : "Untangle it"}
          </button>
          <div className="pointer-events-none absolute whitespace-nowrap font-sans text-ink-dim" style={{ left: g.rail.x0 - (c ? 14 : 18), top: g.rail.y + (c ? 20 : 25 * z), fontSize: type, lineHeight: `${16 * z}px` }}>
            {done && (peeked >= 0 ? "That was the old way" : "Tap any step to see the paper it replaced")}
          </div>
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
