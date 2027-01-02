/**
 * Hero stage. Put the crumpled paperwork in Shiv's shirt pocket, pull the cloth that
 * comes out, and it falls behind him as a wall of finished work.
 *
 * The photo is a plain <img> that is only ever placed and evenly scaled. Everything
 * that moves is drawn by PocketShow on canvases behind and in front of it.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { MouseEvent as RMouseEvent, PointerEvent as RPointerEvent } from "react";
import { motion, useReducedMotion, useScroll, useTransform } from "framer-motion";
import { DYE } from "../../ui/weave";
import { calm, lift, readyBall, wanted } from "../ending/carry";
import { weaveAhead } from "../ending/cloths";
import { DONE_LINE, GROUP_LABEL } from "./PocketData";
import { geometry, PHOTO } from "./PocketGeometry";
import type { Geo, Pt } from "./PocketGeometry";
import PocketProducts from "./PocketProducts";
import { PocketShow, START } from "./PocketShow";
import type { Look } from "./PocketShow";

const DEEP = DYE.deep;
const THREADS =
  "repeating-linear-gradient(90deg,rgba(150,84,0,.07) 0 1.2px,transparent 1.2px 4px),repeating-linear-gradient(rgba(255,255,255,.08) 0 1px,transparent 1px 4px)";
const GRAIN =
  "repeating-linear-gradient(1.2deg,rgba(90,50,15,.16) 0 1.5px,transparent 1.5px 9px,rgba(90,50,15,.1) 9px 10px,transparent 10px 23px)";

const line = (pts: Pt[]) => pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("");

export default function Pocket() {
  const reduce = !!useReducedMotion();
  const stage = useRef<HTMLDivElement>(null);
  const counter = useRef<HTMLDivElement>(null);
  const back = useRef<HTMLCanvasElement>(null);
  const mid = useRef<HTMLCanvasElement>(null);
  const front = useRef<HTMLCanvasElement>(null);
  const pocket = useRef<HTMLDivElement>(null);
  const handle = useRef<HTMLDivElement>(null);
  const show = useRef<PocketShow | null>(null);
  const [size, setSize] = useState({ w: 0, h: 0, compact: false });
  const [look, setLook] = useState<Look>(START);
  const [asked, setAsked] = useState(false);

  useLayoutEffect(() => {
    const el = stage.current;
    if (!el) return;
    const wide = window.matchMedia("(min-width: 1024px)");
    const read = () =>
      setSize((s) => {
        const next = { w: el.clientWidth, h: el.clientHeight, compact: !wide.matches };
        return s.w === next.w && s.h === next.h && s.compact === next.compact ? s : next;
      });
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const g = useMemo(() => (size.w ? geometry(size.w, size.h, size.compact) : null), [size]);

  useLayoutEffect(() => {
    if (!back.current || !mid.current || !front.current || !pocket.current || !handle.current) return;
    const s = new PocketShow(
      { back: back.current, mid: mid.current, front: front.current, pocket: pocket.current, handle: handle.current },
      setLook,
      reduce
    );
    show.current = s;
    return () => s.destroy();
  }, [reduce]);

  useLayoutEffect(() => {
    if (g) show.current?.measure(g);
  }, [g, reduce]);

  useEffect(() => {
    if (!stage.current || !counter.current) return;
    let all = false;
    let any = false;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.target === stage.current) any = e.isIntersecting;
          else all = e.intersectionRatio >= 0.9;
        }
        show.current?.seen(all, any);
      },
      { threshold: [0, 0.9] }
    );
    io.observe(stage.current);
    io.observe(counter.current);
    return () => io.disconnect();
  }, [reduce]);

  /* ── pointer ── */
  const at = (e: { clientX: number; clientY: number }): Pt => {
    const r = stage.current!.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };
  const press = useRef({ x: 0, y: 0, far: false, type: "mouse", t: 0, speed: 0 });
  const down = (e: RPointerEvent) => {
    const [x, y] = at(e);
    press.current = { x, y, far: false, type: e.pointerType, t: e.timeStamp, speed: 0 };
    return [x, y] as Pt;
  };

  // mouse and pen drag a paper; a finger only taps, so the page can still scroll
  const paper = (i: number) => ({
    onPointerEnter: (e: RPointerEvent) => e.pointerType !== "touch" && show.current?.hover(true),
    onPointerLeave: () => show.current?.hover(false),
    onPointerDown: (e: RPointerEvent) => {
      const [x, y] = down(e);
      if (e.pointerType === "touch" || e.button) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      show.current?.grab(i, x, y);
    },
    onPointerMove: (e: RPointerEvent) => {
      if (press.current.type === "touch" || !e.buttons) return;
      const [x, y] = at(e);
      if (Math.hypot(x - press.current.x, y - press.current.y) > 6) press.current.far = true;
      show.current?.drag(i, x, y);
    },
    onPointerUp: (e: RPointerEvent) => e.pointerType !== "touch" && show.current?.letGo(i, press.current.far),
    onPointerCancel: () => show.current?.letGo(i, true),
    onClick: () => {
      if (press.current.type !== "touch") return;
      show.current?.touch();
      show.current?.give(i);
    },
  });

  const cloth = {
    onPointerDown: (e: RPointerEvent) => {
      if (e.button) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      const [x, y] = down(e);
      show.current?.hold(x, y - 12);
    },
    onPointerMove: (e: RPointerEvent) => {
      if (!e.buttons) return;
      const [x, y] = at(e);
      const p = press.current;
      if (Math.hypot(x - p.x, y - p.y) > 6) p.far = true;
      p.speed = -e.movementY / Math.max(1, e.timeStamp - p.t);
      p.t = e.timeStamp;
      show.current?.tug(x, y - 12, p.speed);
    },
    onPointerUp: () => show.current?.release(!press.current.far),
    onPointerCancel: () => show.current?.release(false),
  };

  // Yours next hands over the blank ball. It is still a plain link: this only carries the paper along.
  const pressedBy = useRef("mouse");
  const warm = () => {
    if (reduce || !g || !wanted()) return;
    readyBall(g.paper.w);
    weaveAhead(true);
  };
  const yours = {
    onPointerEnter: warm,
    onFocus: warm,
    onPointerDown: (e: RPointerEvent) => {
      pressedBy.current = e.pointerType;
      warm();
    },
    onClick: (e: RMouseEvent) => {
      if (e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      if (e.detail) calm(e.timeStamp);
      if (reduce || !g || !stage.current || !front.current || !wanted()) return;
      e.preventDefault();
      const by = !e.detail ? "keys" : pressedBy.current === "touch" ? "touch" : "mouse";
      lift(stage.current, { ...g.blank, w: g.paper.w, by, painted: front.current });
    },
  };

  // While the visitor only looks at it, the page it leads to gets ready.
  useEffect(() => {
    if (!look.blank || reduce) return;
    let stop = () => {};
    const id = setTimeout(() => {
      if (wanted()) stop = weaveAhead();
    }, 400);
    return () => {
      clearTimeout(id);
      stop();
    };
  }, [look.blank, reduce]);

  // the wall hangs further back than he does, so it leaves a little slower
  const { scrollY } = useScroll();
  const drift = useTransform(scrollY, [0, 600], [0, reduce || size.compact ? 0 : 60]);

  const { phase, moving, landed, blank, fed, self } = look;
  const c = size.compact;
  const waiting = phase === "stuffed" || (phase === "pulling" && !moving);
  const button = reduce
    ? phase === "done" ? "Show the mess" : "Show the products"
    : moving ? (c ? "Skip" : "Skip to the end")
    : phase === "done" ? (self ? "Now you try" : "Stuff it back")
    : waiting ? "Pull it out"
    : "Hand it over";

  return (
    <div
      ref={stage}
      role="group"
      aria-label={GROUP_LABEL}
      className="absolute inset-0 select-none overflow-hidden"
      style={{ backgroundColor: DYE.turmeric, backgroundImage: THREADS, color: DEEP, ["--focus" as string]: "27 33 96" }}
    >
      <motion.div className="absolute inset-0" style={{ y: drift }}>
        <canvas ref={back} aria-hidden className="pointer-events-none absolute left-0 top-0" style={g ? { width: g.W, height: g.floor } : undefined} />
        {g && <PocketProducts g={g} on={landed} />}
      </motion.div>
      {g && (
        <img
          src={PHOTO.src}
          width={PHOTO.w}
          height={PHOTO.h}
          alt="Shiv Kumar"
          draggable={false}
          {...{ fetchpriority: "high" }}
          className="pointer-events-none absolute max-w-none"
          style={{ willChange: "transform", left: g.photo.x, top: g.photo.y, width: g.photo.w, height: g.photo.h }}
        />
      )}
      <canvas ref={mid} aria-hidden className="pointer-events-none absolute left-0 top-0" style={g ? { width: g.W, height: g.H } : undefined} />
      {/* the same photo, clipped to the pocket: papers go in behind it */}
      <div
        ref={pocket}
        aria-hidden
        className="pointer-events-none absolute"
        style={g ? {
          left: g.photo.x, top: g.photo.y, width: g.photo.w, height: g.photo.h,
          background: `url(${PHOTO.src}) 0 0 / 100% 100% no-repeat`,
          clipPath: "polygon(59.21% 89.98%, 77.53% 90.6%, 77.53% 100%, 59.21% 100%)",
        } : undefined}
      />

      <div
        ref={counter}
        className="pointer-events-none absolute inset-x-0 bottom-0"
        style={g ? {
          height: g.counter.h,
          background: `${GRAIN} 0 ${g.counter.top + 3}px / 100% 100% no-repeat, linear-gradient(#e9b77a 0 ${g.counter.top}px, #8f5426 ${g.counter.top}px ${g.counter.top + 3}px, #c98b4b ${g.counter.top + 3}px)`,
        } : { height: 58 }}
      />
      {g && <Plate g={g} />}
      {g && <Cue g={g} pull={waiting} more={fed > 0} on={(phase === "idle" || phase === "stuffed") && !moving} />}
      <canvas ref={front} aria-hidden className="pointer-events-none absolute left-0 top-0" style={g ? { width: g.W, height: g.H } : undefined} />

      {g && phase === "idle" && g.heap.map((p, i) => !(fed & (1 << i)) && (
        <div
          key={i}
          aria-hidden
          data-paper={i}
          className="absolute cursor-grab active:cursor-grabbing"
          style={{
            left: p.x - g.paper.w * 0.46, top: p.y - g.paper.h * 0.46,
            width: g.paper.w * 0.92, height: g.paper.h * 0.92,
            touchAction: "manipulation",
            zIndex: i % 2 && i < 5 ? 1 : 2, // the back row
          }}
          {...paper(i)}
        />
      ))}
      <div
        ref={handle}
        aria-hidden
        data-corner
        className="absolute left-0 top-0 z-[3] cursor-grab active:cursor-grabbing"
        style={{ width: 0, height: 0, visibility: waiting ? "visible" : "hidden" }}
      >
        <div className="absolute" style={{ left: -32, top: -36, width: 64, height: 64, touchAction: "none" }} {...cloth} />
      </div>

      {g && (
        <a
          href="#contact"
          {...yours}
          className="group absolute z-[3] flex items-end whitespace-nowrap font-semibold"
          style={{
            // the paper ball is part of the link
            right: g.W - g.blank.x - g.paper.w * 0.42,
            top: g.blank.y - g.paper.h * 0.42,
            height: g.floor + (c ? -1 : 2) - (g.blank.y - g.paper.h * 0.42),
            paddingRight: g.paper.w * 0.86,
            visibility: blank ? "visible" : "hidden",
            opacity: blank ? 1 : 0,
            transition: blank ? "opacity .2s" : "none",
          }}
        >
          <span
            className="decoration-2 underline-offset-[3px] underline group-hover:decoration-4"
            style={{
              background: DYE.cotton, color: DYE.indigo,
              fontSize: c ? 15 : 18, lineHeight: 1.2, padding: c ? "6px 9px 5px" : "8px 13px 6px",
              boxShadow: "0 2px 0 rgba(60,30,8,.45)",
            }}
          >
            Yours next
          </span>
        </a>
      )}
      {g && (
        <button
          type="button"
          onClick={() => {
            setAsked(true);
            show.current?.press();
          }}
          onFocus={(e) => e.currentTarget.matches(":focus-visible") && show.current?.touch()}
          className="absolute z-[4] flex items-center justify-center whitespace-nowrap font-semibold transition-transform hover:-translate-y-0.5"
          style={{
            right: c ? 12 : 26,
            top: g.floor + g.counter.top + (c ? -1 : (g.counter.h - g.counter.top - 48) / 2 + 1),
            width: c ? (reduce ? 156 : 132) : reduce ? 178 : 160, height: c ? 44 : 48,
            background: DYE.indigo, color: DYE.cotton, borderRadius: 3,
            fontSize: c ? 16 : 17, touchAction: "manipulation",
            boxShadow: "0 3px 0 rgba(60,30,8,.5)",
          }}
        >
          {button}
        </button>
      )}
      <span className="sr-only" role="status" aria-live="polite">
        {phase === "done" && (asked || !reduce) ? DONE_LINE : ""}
      </span>
    </div>
  );
}

function Plate({ g }: { g: Geo }) {
  const c = g.compact;
  return (
    <div
      className="absolute"
      style={{
        left: c ? 12 : 26,
        top: g.floor + g.counter.top + (c ? 4 : (g.counter.h - g.counter.top - 56) / 2 + 1),
        padding: c ? "2px 9px 1px" : "5px 16px 4px",
        background: DYE.cotton, color: DYE.indigo, borderRadius: 2,
        boxShadow: "0 2px 0 rgba(60,30,8,.45)",
      }}
    >
      <b className="block" style={{ fontSize: c ? 15 : 18, lineHeight: c ? "17px" : "24px" }}>Shiv Kumar</b>
      <span className="block" style={{ fontSize: c ? 14 : 15.5, lineHeight: c ? "17px" : "22px", letterSpacing: c ? "-.015em" : undefined, whiteSpace: "nowrap" }}>
        Business Analyst at OpenDhi
      </span>
    </div>
  );
}

/** The spoken line, its arrow, and the stitching that points out the pocket. */
function Cue({ g, pull, more, on }: { g: Geo; pull: boolean; more: boolean; on: boolean }) {
  const { compact: c, W, H, mouth, headR } = g;
  const x = headR + (c ? 3 : 14);
  const y = c ? (g.short ? 12 : 26) : H * 0.12;
  const size = c ? (g.short ? 18 : 20) : Math.min(36, W * 0.046);
  const lines = pull ? ["Now pull."] : more ? ["And the rest."] : c ? ["Go on.", "Put it in", "my pocket."] : ["Go on. Put it", "in my pocket."];
  const y0 = y + lines.length * size * 1.08 + (c ? 8 : 16);
  const x0 = x + size * (c ? 2.4 : 2.9);
  const tip: Pt = pull
    ? [x + size * 1.6, y0]
    : [mouth.x + mouth.w * 0.28, mouth.y - (c ? 9 : 14)];
  const d = pull
    ? `M${g.corner[0] + (c ? 26 : 44)} ${g.corner[1] - 8}C${g.corner[0] + (c ? 62 : 110)} ${lerp(g.corner[1], y0, 0.3)} ${x + size * 3} ${lerp(g.corner[1], y0, 0.66)} ${tip[0]} ${tip[1]}`
    : `M${x0} ${y0}C${x0 + size * 2.3} ${lerp(y0, tip[1], 0.4)} ${tip[0] + size * 2.6} ${lerp(y0, tip[1], 0.72)} ${tip[0]} ${tip[1]}`;
  const a = c ? 9 : 14;
  // wings of the arrowhead, opened back along the last stretch of the line
  const back = pull ? Math.atan2(0.34, 0.12) : Math.atan2(-0.28 * (tip[1] - y0), size * 2.6);
  const wing = (t: number) => `${(tip[0] + a * Math.cos(back + t)).toFixed(1)} ${(tip[1] + a * Math.sin(back + t)).toFixed(1)}`;
  const head = `M${wing(0.55)}L${tip[0]} ${tip[1]}L${wing(-0.55)}`;
  const fade = { opacity: on ? 1 : 0, transition: on ? "opacity .2s" : "opacity .12s" };
  const [tl, tr, br, bl] = g.pocket;
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0" style={fade}>
      <svg className="absolute inset-0 h-full w-full" viewBox={`0 0 ${W} ${H}`}>
        {!pull && (
          <path
            d={line([[bl[0] - 2, g.floor], [tl[0] - 2, tl[1] - 2], [tr[0] + 2, tr[1] - 2], [br[0] + 2, g.floor]])}
            fill="none" stroke={DYE.turmeric} strokeWidth={c ? 2 : 2.6} strokeDasharray={c ? "5 4" : "7 5"}
          />
        )}
        {[[c ? 6 : 8, DYE.cotton], [c ? 2.8 : 3.6, DEEP]].map(([w, stroke]) => (
          <path key={stroke} d={d + head} fill="none" stroke={stroke as string} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />
        ))}
      </svg>
      <p className="absolute whitespace-nowrap font-display font-bold" style={{ left: x, top: y, margin: 0, fontSize: size, lineHeight: 1.08, fontStretch: "100%", color: DEEP }}>
        {lines.map((t) => <span key={t} className="block">{t}</span>)}
      </p>
    </div>
  );
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
