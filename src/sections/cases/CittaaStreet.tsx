/**
 * CITTAA: five stalls that look like one wall, until the visitor turns the street.
 *
 * Two numbers drive everything: `u` (0 = facing the wall, 1 = turned) and `f`, the
 * milliseconds of the sixth stall opening. One rAF loop writes them straight to
 * style, and only runs while something moves and the stage is on screen.
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent, PointerEvent } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { DESK, PHONE, camera, clamp, easeInOut, easeOut, lerp, reachDown, rowStall, rubber, settle, sixthStall, span, sway } from "./CittaaStreetGeometry";
import { NAMES, SIGN, Scene } from "./CittaaStreetScene";
import { awning, hungAt } from "./CittaaStreetStall";
import { COLOUR, loom } from "./CittaaStreetCloth";

const SWAYS = [1200, 5000];
const SWAY_MS = 1700;
const AUTO_MS = 10000;
const HOLD_MS = 900;
const OFFER_MS = 3900;
const FILL_MS = 3400;
const OVER = 1.045;

type Phase = "wait" | "front" | "drag" | "turn" | "rest" | "gap" | "fill" | "done" | "look" | "unfill";
type Step = { to: number; ms: number; ease: (t: number) => number };
type Sign = "start" | "wrong" | "gap" | "end";
type Shown = "front" | "gap" | "done";

const SAY: Record<Sign, [string, string]> = {
  start: ["No space from the front.", "Drag the street to look again."],
  wrong: ["Not from this side.", ""],
  gap: ["There it is.", "Space for one."],
  end: ["I compared five names.", "Early detection was the opening."],
};
const BUTTON: Record<Shown, string> = { front: "Show me", gap: "Unroll the cloth", done: "Start again" };

/** The paving sign holds its last line while the street is between two positions. */
function signFor(phase: Phase, then: Phase, u: number, f: number, now: Sign): Sign {
  if (f >= 3100) return "end";
  if (phase === "unfill" || (phase === "turn" && then === "front")) return "start";
  // the words land with the discovery, while the hand is still turning
  if (f > 0 || u > (now === "gap" ? 0.34 : 0.45)) return "gap";
  if (phase === "drag" && u < (now === "wrong" ? 0 : -0.05)) return "wrong";
  return "start";
}

export function CittaaStreet() {
  const reduce = !!useReducedMotion();
  const outer = useRef<HTMLDivElement>(null);
  const slider = useRef<HTMLDivElement>(null);
  const parts = useRef(new Map<string, HTMLElement>());
  /** what each part was last told, so a still part costs nothing */
  const told = useRef(new Map<string, string>());
  const [width, setWidth] = useState(0);
  const [sign, setSign] = useState<Sign>(reduce ? "end" : "start");
  const [shown, setShown] = useState<Shown>(reduce ? "done" : "front");

  const g = width >= 900 ? DESK : PHONE;
  // a tablet gets the tall drawing, as large as its screen can show at once
  const scale = g.phone && width > 500 ? Math.min(width / g.W, Math.max(1.3, (window.innerHeight - 230) / g.H)) : width / g.W;

  const built = useMemo(() => {
    const six = sixthStall(g);
    const boxes = NAMES.map((_, i) => rowStall(g, i));
    return { six, roof: awning(six), boxes, row: boxes.map(awning) };
  }, [g]);

  const sim = useRef({
    u: reduce ? 1 : 0,
    f: reduce ? FILL_MS : 0,
    phase: (reduce ? "done" : "wait") as Phase,
    t: 0,
    from: 0,
    steps: [] as Step[],
    then: "front" as Phase,
    target: 0,
    /** the button or the wait is playing it through, so the pause at the gap is short */
    solo: false,
    /** how far the hanging cloth swings, in degrees, and how fast */
    swing: 0,
    push: 0,
    nap: 0,
    seen: false,
    onScreen: false,
    raf: 0,
    last: 0,
    sign,
    shown,
  });

  /* ── one frame ─────────────────────────────────────────── */
  const draw = useCallback(() => {
    const s = sim.current;
    const { u, f, phase } = s;
    const set = (id: string, prop: "transform" | "visibility" | "clipPath", value: string) => {
      const key = prop + id;
      const n = parts.current.get(id);
      if (!n || told.current.get(key) === value) return;
      told.current.set(key, value);
      n.style[prop] = value;
    };
    const move = (id: string, transform: string) => set(id, "transform", transform);
    const show = (id: string, on: boolean) => set(id, "visibility", on ? "visible" : "hidden");

    const cam = camera(g, u);
    move("world", cam);
    move("ground", cam);
    move("basket", `rotateY(${(g.turn * u).toFixed(2)}deg)`);
    move("top", `translate3d(0,${(-150 * easeInOut(span(u, 0.05, 0.25))).toFixed(1)}px,0)`);

    // turned the wrong way, hairline joints open between the near stalls: no light may leak there
    show("light", u > 0);

    /* seen from the front the two far counters reach as low as the near ones */
    const flush = 1 - easeInOut(span(Math.abs(u), 0.05, 0.5));
    built.boxes.forEach((b, i) => {
      const extra = reachDown(g, i) * flush;
      if (i > 2) {
        move(`stall${i}-base`, `translate3d(0,${b.ct}px,0) scale3d(1,${(1 - extra / b.ct).toFixed(4)},1)`);
        // its shadow waits behind the counter meanwhile
        move(`stall${i}-shade`, `translate3d(0,-0.5px,${-b.depth}px) rotateX(90deg) scale3d(1,${(1 - 0.5 * flush).toFixed(3)},1)`);
        move(`stall${i}-posts`, `translate3d(0,${b.bt}px,0) scale3d(1,${(1 - extra / b.bt).toFixed(4)},1)`);
      }
      if (g.phone) move(`stall${i}-name`, `${hungAt(b)} rotateY(${(g.turn * u).toFixed(2)}deg) rotateZ(${(s.swing * 0.35).toFixed(2)}deg)`);
      move(`stall${i}-hang`, `translate3d(${b.w * 0.04}px,${b.bb}px,${-b.depth * 0.55}px) skewX(${s.swing.toFixed(2)}deg)`);
    });

    /* the roll runs up the street and leaves the runner behind it */
    const r = g.roll.h / 2;
    const run = easeInOut(span(f, 150, 1100));
    const dist = g.roll.z - g.sixth.z;
    const hop = phase === "gap" ? Math.sin(Math.PI * span(s.t, HOLD_MS, HOLD_MS + 320)) * (g.phone ? 6 : 10) : 0;
    const k = lerp(1, 0.28, run);
    move("roll", `translate3d(${g.sixth.x - g.runner / 2}px,0,${(g.roll.z - dist * run).toFixed(1)}px)`);
    move("roll-tube", `translate3d(0,${(-r * 1.04 * k - hop).toFixed(2)}px,0) scale3d(1,${k.toFixed(3)},${k.toFixed(3)})`);
    move("roll-turn", `rotateX(${((run * dist * 57.3) / (r * 0.62)).toFixed(1)}deg)`);
    show("roll", f < 1250);
    show("roll-light", f < 150);
    const slip = span(f, 0, 250);
    [0, 1].forEach((i) => {
      const side = i ? 1 : -1;
      move(`string${i}`, `translate3d(${(side * 34 * slip).toFixed(1)}px,${(r * 1.5 * slip * slip).toFixed(1)}px,${(r * 2.4 * easeOut(slip)).toFixed(1)}px) rotateZ(${(side * 14 * slip).toFixed(1)}deg)`);
      show(`string${i}`, f < 250);
    });
    show("runner", f > 150);
    set("runner", "clipPath", run < 1 ? `inset(${((1 - run) * 100).toFixed(2)}% 0 0 0)` : "none");

    /* the sixth stall: frame, then awning, then name */
    const { six, roof } = built;
    show("sixth", f > 950);
    show("sixth-awning", f > 1250);
    show("sixth-board", f > 1800);
    move("sixth-shade", `translate3d(0,-0.5px,${-six.depth}px) rotateX(90deg) scale3d(1,${span(f, 950, 1300).toFixed(3)},1)`);
    move("sixth-body", `scale3d(1,${lerp(0.02, 1, settle(span(f, 950, 1550))).toFixed(4)},1)`);
    move("sixth-awning", `${roof.at} rotateX(${roof.pitch}deg) scale3d(1,${lerp(0.02, 1, settle(span(f, 1250, 1950))).toFixed(4)},1)`);
    const b = span(f, 1800, 2200);
    move("sixth-board", `translate3d(${six.w / 2}px,${((1 - settle(b, 0.12)) * -40).toFixed(1)}px,0) rotateZ(${(Math.sin(b * Math.PI * 2) * 2 * (1 - b)).toFixed(2)}deg) translate3d(${-six.w / 2}px,0,0)`);

    /* morning */
    const day = 1 - easeInOut(span(f, 1700, 2800));
    move("dawn", `translate3d(0,${(day * (g.horizon + 40)).toFixed(1)}px,0)`);
    move("sun", `translate3d(0,${((1 - settle(span(f, 2100, 2750), 0.05)) * (g.horizon - g.sun.y + g.sun.r + 10)).toFixed(1)}px,0)`);
    g.offices.forEach(([, y], i) => move(`office${i}`, `translate3d(0,${((1 - settle(span(f, 2180 + i * 70, 2720 + i * 70), 0.03)) * (g.horizon - y + 10)).toFixed(1)}px,0)`));
    NAMES.forEach((_, i) => {
      const far = [2, 1, 0, 0, 1][i];
      const at = 2300 + far * 70;
      const a = built.row[i];
      move(`stall${i}-awning`, `${a.at} rotateX(${(a.pitch + 4 * Math.sin(Math.PI * span(f, at, at + 300))).toFixed(2)}deg)`);
    });
    move("target", `translate3d(0,${((settle(span(f, 2900, 3300), 0.06) - 1) * 150).toFixed(1)}px,0)`);

    /* words */
    const next = signFor(phase, s.then, u, f, s.sign);
    if (next !== s.sign) setSign((s.sign = next));
    const stage: Shown = phase === "done" || phase === "look" || phase === "unfill" ? "done" : phase === "fill" ? "done" : phase === "gap" ? "gap" : "front";
    if (stage !== s.shown) setShown((s.shown = stage));

    const n = slider.current;
    if (n) {
      const say = (name: string, value: string) => n.getAttribute(name) !== value && n.setAttribute(name, value);
      say("aria-valuenow", String(Math.round(clamp(u) * 100)));
      say(
        "aria-valuetext",
        f >= FILL_MS ? "Sixth stall open: early detection" : u > 0.98 ? "A space between two stalls" : phase !== "wait" && u > 0.02 ? "Turning" : "Front view, five stalls, no space"
      );
      n.style.cursor = phase === "drag" || phase === "look" ? "grabbing" : phase === "gap" ? "pointer" : "grab";
    }
  }, [g, built]);
  const latest = useRef(draw);
  latest.current = draw;

  /* ── the loop ──────────────────────────────────────────── */
  const wake = useCallback(() => {
    const s = sim.current;
    if (s.raf || !s.onScreen) return;
    s.last = performance.now();
    const frame = (now: number) => {
      const gap = now - s.last;
      const dt = clamp(gap, 0, 48);
      s.last = now;
      const before = s.u;
      let busy = true;
      switch (s.phase) {
        case "wait": {
          busy = s.seen;
          if (!s.seen) break;
          s.t += clamp(gap, 0, 300);
          s.u = SWAYS.reduce((u, at) => u + sway(clamp((s.t - at) / SWAY_MS)), 0);
          if (s.t >= AUTO_MS) turn("gap", true);
          else if (!SWAYS.some((at) => s.t >= at && s.t < at + SWAY_MS)) {
            // nothing moves until the next sway, so sleep on a timer
            const nap = Math.max(16, ([...SWAYS, AUTO_MS].find((at) => at > s.t) ?? AUTO_MS) - s.t);
            busy = false;
            window.clearTimeout(s.nap);
            s.nap = window.setTimeout(() => {
              if (s.phase !== "wait" || !s.seen) return;
              s.t += nap;
              wake();
            }, nap);
          }
          break;
        }
        case "turn": {
          const step = s.steps[0];
          s.t += dt;
          const v = clamp(s.t / step.ms);
          s.u = lerp(s.from, step.to, step.ease(v));
          if (v < 1) break;
          s.steps.shift();
          s.t = 0;
          s.from = s.u;
          if (!s.steps.length) s.phase = s.then;
          break;
        }
        case "drag":
        case "look":
          s.u += (s.target - s.u) * (1 - Math.exp(-dt / 38));
          busy = Math.abs(s.target - s.u) > 0.0004;
          break;
        case "gap":
          s.t += dt;
          if (s.t >= (s.solo ? HOLD_MS : OFFER_MS)) s.phase = "fill";
          break;
        case "fill":
          s.f = Math.min(FILL_MS, s.f + dt);
          if (s.f >= FILL_MS) s.phase = "done";
          break;
        case "unfill":
          s.f = Math.max(0, s.f - (dt * FILL_MS) / 700);
          if (!s.f) turn("front", false);
          break;
        default:
          busy = false;
      }
      /* the hanging cloth lags behind the turn, then swings to rest */
      const h = dt / 1000;
      s.push += -(s.u - before) * 620 - (s.swing * 150 + s.push * 7) * h;
      s.swing = clamp(s.swing + s.push * h, -9, 9);
      if (Math.abs(s.swing) + Math.abs(s.push) < 0.12) s.swing = s.push = 0;
      else busy = true;
      latest.current();
      s.raf = busy && s.onScreen ? requestAnimationFrame(frame) : 0;
    };
    s.raf = requestAnimationFrame(frame);
    // `turn` only touches refs
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const go = (steps: Step[], then: Phase) => {
    const s = sim.current;
    s.phase = "turn";
    s.t = 0;
    s.from = s.u;
    s.steps = steps;
    s.then = then;
    wake();
  };
  function turn(to: "front" | "gap", solo: boolean) {
    const s = sim.current;
    s.solo = solo;
    if (to === "front") return go([{ to: 0, ms: s.u > 0.5 ? 700 : 500, ease: easeInOut }], "front");
    const ms = solo ? Math.max(500, 1500 * (1 - s.u)) : 700;
    go([{ to: OVER, ms, ease: solo ? easeInOut : easeOut }, { to: 1, ms: 260, ease: easeInOut }], "gap");
  }
  const fill = () => {
    const s = sim.current;
    if (s.phase !== "gap") return;
    s.phase = "fill";
    wake();
  };

  /* ── size, visibility, weaving ─────────────────────────── */
  useLayoutEffect(() => {
    const n = outer.current;
    if (!n) return;
    const measure = () => setWidth(n.clientWidth);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(n);
    return () => ro.disconnect();
  }, []);

  const ready = width > 0;
  // no deps on purpose: a re-render must never leave a stale inline style behind
  useLayoutEffect(() => {
    if (!outer.current || !ready) return;
    told.current.clear();
    parts.current = new Map([...outer.current.querySelectorAll<HTMLElement>("[data-id]")].map((n) => [n.dataset.id!, n]));
    draw();
  });

  useEffect(() => {
    const n = outer.current;
    const s = sim.current;
    if (!n || !ready) return;
    const waiting = [...n.querySelectorAll("canvas")].filter((c) => loom.has(c));
    let idle = 0;
    const later = window.requestIdleCallback
      ? (fn: () => void) => window.requestIdleCallback(fn, { timeout: 120 })
      : (fn: () => void) => window.setTimeout(fn, 16);
    const weaveNext = () => {
      idle = 0;
      const canvas = waiting.shift();
      if (!canvas) return;
      loom.get(canvas)?.();
      idle = later(weaveNext);
    };
    const near = new IntersectionObserver(([e]) => e.isIntersecting && !idle && weaveNext(), { rootMargin: "800px" });
    const here = new IntersectionObserver(
      ([e]) => {
        s.onScreen = e.isIntersecting;
        s.seen = e.intersectionRatio >= 0.6;
        window.clearTimeout(s.nap);
        if (!s.onScreen) return;
        waiting.splice(0).forEach((c) => loom.get(c)?.());
        wake();
      },
      { threshold: [0, 0.6] }
    );
    near.observe(n);
    here.observe(n);
    return () => {
      near.disconnect();
      here.disconnect();
      if (idle) (window.cancelIdleCallback ?? window.clearTimeout)(idle);
      s.onScreen = false;
      window.clearTimeout(s.nap);
      cancelAnimationFrame(s.raf);
      s.raf = 0;
    };
  }, [ready, g, wake]);

  /* ── hands and keys ────────────────────────────────────── */
  const stopWaiting = () => {
    const s = sim.current;
    if (s.phase === "wait") turn("front", false);
  };

  const hand = useRef<{ id: number; x: number; u: number; open: boolean; moved: boolean; vx: number; px: number; pt: number } | null>(null);
  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const s = sim.current;
    stopWaiting();
    hand.current = { id: e.pointerId, x: e.clientX, u: s.u, open: s.phase === "gap", moved: false, vx: 0, px: e.clientX, pt: e.timeStamp };
  };
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const h = hand.current;
    const s = sim.current;
    if (h?.id !== e.pointerId) return;
    if (!h.moved) {
      if (Math.abs(e.clientX - h.x) < 6 || s.phase === "fill" || s.phase === "unfill") return;
      h.moved = true;
      h.x = e.clientX;
      h.u = s.u;
      s.phase = s.f ? "look" : "drag";
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    const dt = e.timeStamp - h.pt;
    if (dt > 0) {
      h.vx = lerp(h.vx, (e.clientX - h.px) / dt, 0.6);
      h.px = e.clientX;
      h.pt = e.timeStamp;
    }
    const raw = h.u - (e.clientX - h.x) / ((g.phone ? 170 : 340) * scale);
    s.target = s.phase === "look" ? clamp(1 + (raw - 1) * 0.35, 0.92, 1.05) : rubber(g, raw);
    wake();
  };
  const onUp = (e: PointerEvent<HTMLDivElement>) => {
    const h = hand.current;
    const s = sim.current;
    if (h?.id !== e.pointerId) return;
    hand.current = null;
    if (!h.moved) {
      if (e.type === "pointercancel") return;
      if (s.phase === "gap") fill();
      else if (s.phase === "front" || (s.phase === "turn" && s.then === "front" && s.u < 0.02))
        go(
          [
            { to: 0.05, ms: 260, ease: easeInOut },
            { to: -0.03, ms: 320, ease: easeInOut },
            { to: 0, ms: 260, ease: easeInOut },
          ],
          "front"
        );
      return;
    }
    if (s.phase === "look") return go([{ to: 1, ms: 450, ease: easeOut }], "done");
    if (s.phase !== "drag") return;
    const still = e.timeStamp - h.pt > 90;
    const flick = still ? 0 : h.vx;
    // a third of the way is enough, in either direction
    const far = s.target >= (h.open ? 0.7 : 0.3);
    const forward = e.type === "pointercancel" ? h.open : flick < 0.45 && (far || flick < -0.45);
    turn(forward ? "gap" : "front", false);
  };

  const onKey = (e: KeyboardEvent) => {
    const s = sim.current;
    const by: Record<string, number> = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 };
    if (!(e.key in by) && !["Home", "End", "Enter", " "].includes(e.key)) return;
    // the picture is finished: going back starts again, every other key belongs to the page
    if (s.phase === "done" && e.key !== "Home" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    if (s.phase === "done") return again();
    if (s.phase === "wait") s.phase = "front";
    if (["fill", "unfill", "look"].includes(s.phase)) return;
    if (e.key === "End") turn("gap", false);
    else if (e.key === "Home") turn("front", false);
    else if (e.key in by) {
      const goal = s.phase === "turn" && s.steps.length ? s.steps[s.steps.length - 1].to : s.u;
      const to = clamp(goal + (by[e.key] * 4) / g.turn);
      s.solo = false;
      go([{ to, ms: 180, ease: easeOut }], to >= 1 ? "gap" : to <= 0 ? "front" : "rest");
    } else if (s.phase === "gap") fill();
  };

  const again = () => {
    sim.current.phase = "unfill";
    wake();
  };
  const press = () => {
    const s = sim.current;
    if (reduce) {
      const open = s.f > 0;
      s.u = open ? 0 : 1;
      s.f = open ? 0 : FILL_MS;
      s.phase = open ? "front" : "done";
      return draw();
    }
    if (s.phase === "gap") fill();
    else if (s.phase === "done" || s.phase === "look" || s.phase === "fill") {
      // a double click on "Unroll the cloth" must not roll it straight back
      if (s.f > 600) again();
    } else if (s.phase !== "unfill" && !(s.phase === "turn" && s.solo)) turn("gap", true);
  };

  // drawn smaller on narrow screens, but never set smaller than 14px on the glass
  const type = (px: number) => Math.max(px, 14.4 / scale);
  const [line1, line2] = reduce && sign === "start" ? [SAY.start[0]] : SAY[sign];
  // the same promise for the names, which also shrink with distance once the street has turned
  const enlarge = Math.round(Math.max(1, (g.phone ? 0.93 : 1) / scale) * 50) / 50;
  const board = type(18) * 23.1;
  const paving = (sign === "wrong" ? 200 : 266) * Math.max(1, type(17) / 18);
  const hung = (x: number, y: number, w: number, h: number, size: number) => ({ ...SIGN, left: x, top: y, width: w, height: h, fontSize: type(size) });
  const cords = (y: number) => (
    <>
      {["8%", "92%"].map((left) => (
        <i key={left} className="absolute w-[3px]" style={{ left, bottom: "100%", height: y + 150, background: COLOUR.string }} />
      ))}
    </>
  );
  const banner = g.phone ? hung(104, 10, 238, 42, 15) : hung(1226 - board, 50, board, 42, 18);

  return (
    <div className="drawn">
      <p className="mb-3.5">
        <strong className="font-bold">Five established names were already in this market.</strong>{" "}
        <span className="text-ink-dim">I compared what each one offers and how it sells to companies.</span>
      </p>
      <p className="sr-only">
        A street of five cloth stalls named Amaha, YourDOST, Lissun, Wysa and Lyra Health. From the front they look like one wall. Turned, there is a space. A sixth stall
        opens in it: CITTAA, early detection. Behind it are offices with a banner: First target, Hyderabad's global capability centres.
      </p>
      <div ref={outer} className="relative" style={{ height: ready ? g.H * scale : 540 }}>
        {ready && (
          <div
            key={g.phone ? "phone" : "desk"}
            className="absolute top-0 select-none overflow-hidden"
            style={{ width: g.W, height: g.H, left: (width - g.W * scale) / 2, transform: `scale(${scale})`, transformOrigin: "0 0" }}
          >
            <Scene g={g} enlarge={enlarge} />
            <div aria-hidden className="pointer-events-none absolute inset-0">
              <div data-id="top" style={g.phone ? hung(70, 12, 210, 46, 15) : hung(390, 24, 460, 46, 20)}>
                {cords(g.phone ? 12 : 24)}
                <span>Five names, side by side. {g.phone && <br />}Room for one more?</span>
              </div>
              <div data-id="target" style={{ ...banner, transform: "translate3d(0,-150px,0)" }}>
                {cords(g.phone ? 10 : 50)}
                <span>
                  First target: Hyderabad's {g.phone && <br />}
                  global capability centres
                </span>
              </div>
              <motion.div
                key={sign}
                initial={reduce ? false : { rotateX: -84 }}
                animate={{ rotateX: 0 }}
                transition={{ duration: 0.32, ease: "easeOut" }}
                style={{ ...(g.phone ? hung(10, 404, 330, 50, 16) : hung((scale < 0.9 ? 1236 : 1230) - paving, 446, paving, 58, 17)), transformPerspective: 500 }}
              >
                <span>
                  {line1}
                  {line2 && (sign === "gap" ? " " : <br />)}
                  {line2}
                </span>
              </motion.div>
            </div>
            {!reduce && (
              <div
                ref={slider}
                role="slider"
                tabIndex={0}
                aria-label="Turn the street"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={0}
                className="absolute inset-0 cursor-grab focus-visible:!outline-[#ffc63d] focus-visible:!outline-offset-[-4px]"
                style={{ touchAction: "pan-y" }}
                onPointerDown={onDown}
                onPointerMove={onMove}
                onPointerUp={onUp}
                onPointerCancel={onUp}
                onFocus={stopWaiting}
                onKeyDown={onKey}
              />
            )}
          </div>
        )}
      </div>
      <div className="mt-3.5 flex flex-col gap-3 md:flex-row md:items-center md:gap-6">
        <button type="button" onClick={press} className="sewn w-full shrink-0 whitespace-nowrap md:w-auto md:min-w-[14rem]">
          {reduce ? (shown === "done" ? "See it from the front" : "See the finished street") : BUTTON[shown]}
        </button>
        <p className="text-base leading-snug text-ink-dim">A drawing of what I found, not a chart. Where a stall stands says nothing about the company.</p>
      </div>
      <p aria-live="polite" className="sr-only">
        {!reduce && (sign === "gap" || sign === "end") && SAY[sign].join(" ")}
      </p>
    </div>
  );
}
