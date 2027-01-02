/**
 * The results as one folded paper strip with four pull tabs.
 *
 * Every panel has its own `p` (0 = before, 1 = after). Pull a ribbon and the paper
 * scene above it acts out the number; let go and it falls back. One rAF loop moves
 * all four, writes straight to the DOM and sleeps as soon as nothing moves.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { PointerEvent as RPointerEvent, ReactNode } from "react";
import { useReducedMotion } from "framer-motion";
import { clamp, easeInOut, easeOut, lerp, span } from "../hero/UntangleGeometry";
import { Bin } from "./Bin";
import { Folder } from "./Folder";
import { Hands } from "./Hands";
import { RIBBON, Ribbon } from "./Ribbon";
import { Road } from "./Road";
import { BOARD, DYES, PANELS } from "./kit";
import type { Draw } from "./kit";

const SCENES = [Road, Bin, Hands, Folder];
const STORY = [
  "Picture for 40%: a crumpled six-part road goes flat and a parcel rolls from request to closure.",
  "Picture for 35%: offcuts and a count sheet come back out of the waste bin and are used. Some waste stays.",
  "Picture for ₹30L: many hands already hold up a coin marked 30 lakh rupees a month. One more hand, my sprints, joins them.",
  "Picture for 1: a patent filing stands up from the IEEE paper it is based on.",
];

/* left alone, each ribbon tugs once and then shows what pulling does */
const TUG_AT = 500;
const TUG_MS = 500;
const SELF_AT = 1400;
const SELF_GAP = 300;
const PULL_MS = 1100;
const DROP_MS = 650;
const KICK_MS = 450;
const SETTLE = 0.35;
const DIP = 4; // px the ribbon drops under the mouse

/** Panels lean alternately toward and away from the eye, like a folded leaflet. */
const FOLD = 8;
const panelClip = (odd: boolean) =>
  odd
    ? `polygon(0 ${FOLD}px, 100% 0, 100% 100%, 0 calc(100% - ${FOLD}px))`
    : `polygon(0 0, 100% ${FOLD}px, 100% calc(100% - ${FOLD}px), 0 100%)`;

const newTab = (pulled: boolean) => ({
  p: pulled ? 1 : 0,
  v: 0,
  target: pulled ? 1 : 0,
  mode: "idle" as "idle" | "queue" | "play" | "spring" | "drag",
  t: 0,
  from: 0,
  dur: PULL_MS,
  stretch: 0,
  hover: 0,
  hoverTo: 0,
  tug: 0,
  kick: 0, // strength of the last knock
  kickT: KICK_MS,
  demo: !pulled, // still waiting to show itself
  self: false, // the demo is pulling right now
  waited: 0,
  seen: false,
});

/** keeps "sub-contracting" and the like on one line */
const whole = (text: string) => text.split(/(\S+-\S+)/).map((t, i) => (i % 2 ? <span key={i} className="whitespace-nowrap">{t}</span> : t));

interface Item {
  value: number;
  label: string;
  prefix?: string;
  suffix: string;
}

export function PullTabs({ items }: { items: Item[] }) {
  const reduce = !!useReducedMotion();
  const root = useRef<HTMLDivElement>(null);
  const [geo, setGeo] = useState({ w: 0, cols: 4 });
  const [pulled, setPulled] = useState([reduce, reduce, reduce, reduce]);
  const [canDrag] = useState(() => typeof CSS !== "undefined" && CSS.supports("touch-action", "pan-down"));

  const tabs = useRef(items.map(() => newTab(reduce)));
  const loop = useRef({ raf: 0, last: 0, visible: false });
  const scenes = useRef<(Draw | null)[]>([]);
  const ribbons = useRef<(HTMLSpanElement | null)[]>([]);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);

  const wide = geo.w >= 290;
  const s = wide ? Math.min(geo.w / 310, 1.2) : Math.min(geo.w / 175, 1.35);
  const size = wide ? RIBBON.wide : RIBBON.tight;
  const [bw, bh] = wide ? BOARD.wide : BOARD.tight;
  const height = Math.round((wide ? 176 : 140) * s);

  // tall enough for the ribbon to end beside it, narrow enough for ₹30L to stay clear of the ribbon
  const narrow = geo.w > 0 && geo.w < 172;
  const number = wide
    ? { fontSize: "clamp(4.9rem,6vw,5.4rem)", paddingTop: 18 }
    : narrow
      ? { fontSize: geo.w * 0.24, paddingTop: 58 - geo.w * 0.24 }
      : { fontSize: geo.cols === 4 ? "clamp(3rem,6vw,5.4rem)" : 44, paddingTop: 14 };

  /* ── draw one tab ────────────────────────────────────────── */
  const shown = useCallback((i: number) => {
    const r = tabs.current[i];
    const p = clamp(r.p);
    return p + (1 - p) * Math.max(r.tug, (r.hover * DIP) / size.travel);
  }, [size]);

  const draw = useCallback((i: number) => {
    const r = tabs.current[i];
    const p = shown(i);
    const u = r.kickT / KICK_MS;
    const kick = u < 1 ? r.kick * Math.sin(u * Math.PI * 3) * (1 - u) * (1 - u) : 0;
    scenes.current[i]?.(p, kick);
    const n = ribbons.current[i];
    if (n) n.style.transform = `translate3d(0,${(p * size.travel + r.stretch - size.travel - size.stretch).toFixed(2)}px,0)`;
  }, [shown, size]);
  const drawRef = useRef(draw);
  drawRef.current = draw;

  /* ── moving a tab ────────────────────────────────────────── */
  const mark = (i: number, on: boolean) => setPulled((o) => (o[i] === on ? o : o.map((v, k) => (k === i ? on : v))));

  /** Takes the tab as it looks right now, so nothing jumps when somebody grabs it. */
  const grab = useCallback((i: number) => {
    const r = tabs.current[i];
    r.p = shown(i);
    r.demo = r.self = false;
    r.tug = r.hover = r.v = 0;
  }, [shown]);

  const wake = useCallback(() => {
    const l = loop.current;
    if (l.raf || !l.visible) return;
    l.last = performance.now();
    const knock = (i: number, strength: number) => {
      tabs.current[i].kick = strength;
      tabs.current[i].kickT = 0;
    };
    const step = (now: number) => {
      const gap = now - l.last;
      const dt = clamp(gap, 0, 48);
      l.last = now;
      let any = false;
      tabs.current.forEach((r, i) => {
        let busy = false;
        if (r.demo && r.seen && r.mode === "idle") {
          busy = true;
          r.waited += clamp(gap, 0, 300); // real time, so slow frames at load don't stretch the wait
          const u = span(r.waited, TUG_AT, TUG_AT + TUG_MS);
          r.tug = 0.23 * (u < 0.35 ? easeOut(u / 0.35) : 1 - easeInOut(span(u, 0.35, 1)));
          const cols = getCols.current;
          if (r.waited >= SELF_AT + (i % cols) * SELF_GAP) {
            grab(i);
            r.self = true;
            Object.assign(r, { mode: "play", t: 0, from: r.p, target: 1, dur: PULL_MS });
            mark(i, true);
          }
        } else if (r.mode === "queue") {
          busy = true;
          r.t -= dt;
          if (r.t <= 0) {
            grab(i);
            Object.assign(r, { mode: "play", t: 0, from: r.p });
          }
        } else if (r.mode === "play") {
          busy = true;
          r.t += dt;
          const u = clamp(r.t / r.dur);
          r.p = lerp(r.from, r.target, r.target ? easeInOut(u) : easeOut(u));
          if (u >= 1) {
            r.mode = "idle";
            r.self = false;
            knock(i, 1);
          }
        } else if (r.mode === "spring") {
          busy = true;
          const h = dt / 1000;
          const before = r.p;
          r.v += (170 * (r.target - r.p) - 22 * r.v) * h;
          r.p += r.v * h;
          r.stretch *= Math.exp(-dt / 60);
          if (r.kickT >= KICK_MS && (before - r.target) * (r.p - r.target) <= 0 && before !== r.target) knock(i, 1);
          if (Math.abs(r.target - r.p) < 0.002 && Math.abs(r.v) < 0.02 && r.stretch < 0.1) {
            r.p = r.target;
            r.v = r.stretch = 0;
            r.mode = "idle";
            if (r.kickT >= KICK_MS && Math.abs(before - r.target) > 0.0001) knock(i, 0.6);
          }
        } else if (r.mode === "drag") busy = true;
        if (r.hover !== r.hoverTo) {
          busy = true;
          const d = r.hoverTo - r.hover;
          r.hover = Math.abs(d) < 0.02 ? r.hoverTo : r.hover + d * (1 - Math.exp(-dt / 70));
        }
        if (r.kickT < KICK_MS) {
          busy = true;
          r.kickT += dt;
        }
        if (busy) drawRef.current(i);
        any ||= busy;
      });
      l.raf = any && l.visible ? requestAnimationFrame(step) : 0;
    };
    l.raf = requestAnimationFrame(step);
  }, [grab]);
  const getCols = useRef(4);
  getCols.current = geo.cols;

  const go = (i: number, to: number, delay = 0) => {
    const r = tabs.current[i];
    if (reduce) {
      Object.assign(r, { p: to, target: to, demo: false });
    } else {
      if (!delay) grab(i);
      else r.demo = r.self = false;
      const far = Math.abs(to - r.p);
      Object.assign(r, { mode: delay ? "queue" : "play", t: delay, from: r.p, target: to, dur: Math.max(260, (to ? PULL_MS : DROP_MS) * far) });
      wake();
    }
    mark(i, !!to);
  };

  const all = pulled.every(Boolean);
  const toggleAll = () => {
    let n = 0;
    tabs.current.forEach((r, i) => {
      if (all || r.target !== 1 || r.mode === "drag") go(i, all ? 0 : 1, n++ * (all ? 90 : 200));
    });
  };

  /* ── size, visibility ────────────────────────────────────── */
  useLayoutEffect(() => {
    const n = root.current;
    if (!n) return;
    const measure = () => {
      const w = buttons.current[0]?.getBoundingClientRect().width ?? 0;
      const cols = Math.max(1, Math.round(n.clientWidth / (w || 1)));
      setGeo((o) => (o.w === w && o.cols === cols ? o : { w, cols }));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(n);
    return () => ro.disconnect();
  }, []);

  // no deps on purpose: a React re-render must never leave a stale inline style behind
  useLayoutEffect(() => items.forEach((_, i) => draw(i)));

  useEffect(() => {
    const l = loop.current;
    const n = root.current;
    if (!n) return;
    const row = new IntersectionObserver(([e]) => {
      l.visible = e.isIntersecting;
      if (l.visible) wake();
    });
    row.observe(n);
    // the wait only counts while the panel can be seen
    const each = new IntersectionObserver(
      (list) => {
        list.forEach((e) => {
          const i = buttons.current.indexOf(e.target as HTMLButtonElement);
          if (i >= 0) tabs.current[i].seen = e.intersectionRatio >= 0.79;
        });
        wake();
      },
      { threshold: [0, 0.8] }
    );
    buttons.current.forEach((b) => b && each.observe(b));
    return () => {
      row.disconnect();
      each.disconnect();
      l.visible = false;
      cancelAnimationFrame(l.raf);
      l.raf = 0;
    };
  }, [wake]);

  /* ── hands on ────────────────────────────────────────────── */
  const drag = useRef<{ id: number; i: number; y: number; live: boolean; from: number; was: number } | null>(null);
  const dragged = useRef(false);

  const onDown = (i: number) => (e: RPointerEvent<HTMLButtonElement>) => {
    dragged.current = false;
    if (reduce || e.button !== 0) return;
    // a finger on the picture may be scrolling the page, so touch can only drag the ribbon itself
    if (e.pointerType === "touch" && !(canDrag && (e.target as Element).closest("[data-ribbon]"))) return;
    drag.current = { id: e.pointerId, i, y: e.clientY, live: false, from: 0, was: tabs.current[i].target };
  };
  const onMove = (i: number) => (e: RPointerEvent<HTMLButtonElement>) => {
    const r = tabs.current[i];
    if (!e.buttons) drag.current = null; // let go somewhere else
    if (e.pointerType === "mouse" && !reduce && !drag.current && r.hoverTo !== 1) {
      r.hoverTo = 1;
      wake();
    }
    const d = drag.current;
    if (d?.id !== e.pointerId || d.i !== i) return;
    if (!d.live) {
      if (Math.abs(e.clientY - d.y) < 4) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      d.live = dragged.current = true;
      grab(i);
      d.from = r.p;
      r.mode = "drag";
      r.hoverTo = 0;
    }
    const raw = d.from + (e.clientY - d.y) / size.travel;
    r.p = clamp(raw);
    r.stretch = raw > 1 ? size.stretch * (1 - Math.exp(-((raw - 1) * size.travel) / 14)) : 0;
    wake();
  };
  const settle = (i: number, to: number) => {
    const r = tabs.current[i];
    if (r.p === to && r.stretch) {
      // sprung back from being overstretched: a harder knock
      r.kick = 1 + r.stretch / size.stretch;
      r.kickT = 0;
    }
    Object.assign(r, { mode: "spring", target: to, v: 0 });
    mark(i, !!to);
    wake();
  };
  const onUp = (i: number) => (e: RPointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    if (d?.id !== e.pointerId) return;
    drag.current = null;
    if (!d.live) return;
    const { p } = tabs.current[i];
    settle(i, d.was ? (1 - p >= SETTLE ? 0 : 1) : p >= SETTLE ? 1 : 0);
  };
  // the finger was scrolling the page, not pulling: put it back
  const onCancel = (i: number) => (e: RPointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    if (d?.id !== e.pointerId) return;
    drag.current = null;
    if (d.live) settle(i, d.was);
  };
  const onLeave = (i: number) => () => {
    tabs.current[i].hoverTo = 0;
    wake();
  };
  const onClick = (i: number) => (e: { detail: number }) => {
    // the click that ends a drag is not a second pull
    if (dragged.current && e.detail) {
      dragged.current = false;
      return;
    }
    const r = tabs.current[i];
    if (r.self) r.self = false; // it was already on its way down
    else go(i, r.target ? 0 : 1);
  };

  return (
    <div>
      <div ref={root} className="grid grid-cols-2 gap-y-6 lg:grid-cols-4">
        {items.map((m, i) => {
          const Scene = SCENES[i];
          const odd = i % 2 === 1;
          const clip = panelClip(odd);
          const first = i % geo.cols === 0;
          const last = i % geo.cols === geo.cols - 1;
          const picture: ReactNode = geo.w > 0 && (
            <span className="absolute block" style={{ left: (geo.w - bw * s) / 2, top: (height - bh * s) / 2 }}>
              <Scene wide={wide} s={s} bind={(d) => void (scenes.current[i] = d)} />
            </span>
          );
          return (
            <div key={m.label} className="relative">
              <button
                type="button"
                ref={(n) => (buttons.current[i] = n)}
                aria-label={`${pulled[i] ? "Fold." : "Pull."} ${STORY[i]}`}
                onPointerDown={onDown(i)}
                onPointerMove={onMove(i)}
                onPointerUp={onUp(i)}
                onPointerCancel={onCancel(i)}
                onPointerLeave={onLeave(i)}
                onClick={onClick(i)}
                className={`relative block w-full select-none focus-visible:z-20 ${reduce ? "cursor-pointer" : "cursor-grab active:cursor-grabbing"}`}
                style={{ height, touchAction: "pan-y", WebkitTapHighlightColor: "transparent" }}
              >
                {/* the sheet, and its shadow on the ground */}
                {[10, 5].map((d) => (
                  <span key={d} aria-hidden className="absolute inset-0 block" style={{ transform: `translateY(${d}px)`, clipPath: clip, background: "rgba(27,33,96,.1)" }} />
                ))}
                <span aria-hidden className="absolute inset-y-0 block" style={{ left: first ? 0 : -0.5, right: last ? 0 : -0.5, clipPath: clip, background: PANELS[i] }}>
                  {odd && <span className="absolute inset-0 block" style={{ background: "rgba(31,29,26,.05)" }} />}
                  {!last && <span className="absolute inset-y-0 right-0 block w-[14px]" style={{ background: odd ? "linear-gradient(270deg,rgba(255,255,255,.3),transparent)" : "linear-gradient(270deg,rgba(31,29,26,.14),transparent)" }} />}
                  {!first && <span className="absolute inset-y-0 left-0 block w-[14px]" style={{ background: odd ? "linear-gradient(90deg,rgba(255,255,255,.3),transparent)" : "linear-gradient(90deg,rgba(31,29,26,.14),transparent)" }} />}
                </span>
                {/* the arms come from below the panel, so that picture is cut along its edge */}
                {i === 2 ? <span className="absolute inset-0 block" style={{ clipPath: clip }}>{picture}</span> : picture}
                <Ribbon wide={wide} right={narrow ? 4 : size.right} dye={DYES[i]} pulled={pulled[i]} canDrag={canDrag && !reduce} tilt={((odd ? 1 : -1) * Math.atan(FOLD / (geo.w || 300)) * 180) / Math.PI} body={(n) => (ribbons.current[i] = n)} />
              </button>
              <p className="font-display font-bold leading-none" style={number}>
                {m.prefix}
                {m.value}
                {m.suffix}
              </p>
              <p className={`mt-2 text-balance text-ink-dim ${wide ? "pr-7 text-[18px] leading-snug" : "pr-3 text-[16px] leading-[1.32]"}`}>{whole(m.label)}</p>
            </div>
          );
        })}
      </div>
      <div className="mt-5 flex justify-end">
        <button type="button" onClick={toggleAll} className="sewn sewn-plain w-full shrink-0 !min-h-[48px] md:w-auto">
          {all ? "Fold them all" : "Pull all four"}
        </button>
      </div>
    </div>
  );
}
