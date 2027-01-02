// One thing on the desk: pick it up, throw it, tap it over.
import { KeyboardEvent, PointerEvent, ReactNode, useEffect, useRef } from "react";
import { animate, motion, MotionValue, useMotionValue, useTransform } from "framer-motion";
import { C, DRIFT, FOLLOW } from "./DeskObjects";

export interface Spot {
  /** centre, in stage px */
  cx: number;
  cy: number;
  /** drawing scale */
  k: number;
  /** resting tilt, degrees */
  r: number;
}

type Side = "left" | "right" | "top" | "bottom";

export interface ItemSpec {
  w: number;
  h: number;
  home: Spot;
  /** where it goes when it is turned over; omitted parts stay put */
  open: Partial<Spot>;
  /** the side it comes in from, with the words to its left or with nothing beside it, and its tilt on the way */
  from: { beside: Side; alone: Side; r: number };
  delay: number;
  z: number;
  /** parallax travel in px */
  depth: number;
  /** snaps back instead of landing where it is thrown */
  tethered?: boolean;
  /** how it answers the cursor; left out, it lifts and tips */
  hover?: { x?: number; y?: number; rotate?: number };
}

export interface Rect {
  l: number;
  t: number;
  r: number;
  b: number;
}

interface Props {
  spec: ItemSpec;
  /** how far off, in stage px, it starts */
  enter: { x: number; y: number; r: number };
  label: string;
  story: string;
  front: ReactNode;
  back: ReactNode;
  flipped: boolean;
  onFlip: () => void;
  onMoved: () => void;
  /** it has been let go: where it will come down, and how fast it is going */
  onLand: (cx: number, cy: number, speed: number) => void;
  /** hands over the function that jolts this thing when something lands beside it */
  joltable: (kick: Kick) => () => void;
  /** claims the top of the pile and returns the z-index to use */
  lift: () => number;
  tidy: number;
  go: boolean;
  /** the keyboard has come in: whatever is still on its way is down at once */
  hurry: boolean;
  /** goes up when this one is to lift its corner, to show that it has a back */
  peek: number;
  still: boolean;
  stage: { w: number; h: number; scale: number };
  face: Rect;
  px: MotionValue<number>;
  py: MotionValue<number>;
  hintId: string;
}

export type Kick = (cx: number, cy: number, speed: number) => void;

interface Grab {
  id: number;
  sx: number;
  sy: number;
  ox: number;
  oy: number;
  t: number;
  lx: number;
  ly: number;
  vx: number;
  vy: number;
  on: boolean;
}

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const SPRING = { type: "spring", stiffness: 170, damping: 17 };

export function DeskItem(p: Props) {
  const { spec, stage, still, tidy, flipped } = p;
  const { home, open, w, h } = spec;
  // White then dark, 3px each on screen: one of the two shows on any paper.
  const ring = 3 / ((flipped ? open.k ?? home.k : home.k) * stage.scale);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const r = useMotionValue(home.r);
  const k = useMotionValue(home.k);
  const turn = useMotionValue(0);
  const joltX = useMotionValue(0);
  const joltY = useMotionValue(0);
  const joltR = useMotionValue(0);
  const sum = ([a, b]: number[]) => a + b;
  const atX = useTransform([x, joltX], sum);
  const atY = useTransform([y, joltY], sum);
  const rotate = useTransform([r, joltR], sum);
  // Turned over, a thing is being read, so it stops sliding against the pointer.
  const loose = useMotionValue(1);
  const lx = useTransform([p.px, loose], ([v, on]: number[]) => -v * spec.depth * on);
  const ly = useTransform([p.py, loose], ([v, on]: number[]) => -v * spec.depth * 0.3 * on);

  // ── coming in ────────────────────────────────────────────
  const inX = useMotionValue(still ? 0 : p.enter.x);
  const inY = useMotionValue(still ? 0 : p.enter.y);
  const inR = useMotionValue(still ? 0 : p.enter.r);
  const here = useMotionValue(still ? 1 : 0);
  useEffect(() => {
    if (still || p.hurry) {
      [inX, inY, inR].forEach((mv) => mv.jump(0));
      here.jump(1);
      return;
    }
    if (!p.go) return;
    const { delay } = spec;
    const slide = { delay, type: "spring", stiffness: 125, damping: 20 } as const; // it stops where it belongs: a long slide must not run on over the words
    const runs = [
      animate(inX, 0, slide),
      animate(inY, 0, slide),
      animate(inR, 0, { ...slide, damping: 11 }),
      animate(here, 1, { delay, duration: 0 }), // it starts out of sight, so it never has to fade in
    ];
    return () => runs.forEach((run) => run.stop());
  }, [p.go, p.hurry, still, spec, inX, inY, inR, here]);

  const wrap = useRef<HTMLDivElement>(null);
  const rest = useRef({ x: 0, y: 0, r: home.r });
  const drag = useRef<Grab | null>(null);
  const swallowClick = useRef(false);

  const go = (mv: MotionValue<number>, to: number, velocity = 0, opts: object = SPRING) => {
    if (still) mv.set(to);
    else animate(mv, to, { ...opts, velocity });
  };
  const follow = still ? undefined : FOLLOW;
  const layer = (z: number) => {
    if (wrap.current) wrap.current.style.zIndex = String(z);
  };

  // turn over / turn back
  const wasFlipped = useRef(false);
  useEffect(() => {
    if (wasFlipped.current === flipped) return;
    wasFlipped.current = flipped;
    loose.set(flipped ? 0 : 1);
    go(turn, flipped ? 180 : 0, 0, { type: "spring", stiffness: 120, damping: 15 });
    if (flipped) {
      layer(p.lift());
      go(x, open.cx === undefined ? rest.current.x : open.cx - home.cx);
      go(y, open.cy === undefined ? rest.current.y : open.cy - home.cy);
      go(k, open.k ?? home.k * 1.08);
      go(r, open.r ?? home.r * 0.3);
    } else {
      go(x, rest.current.x);
      go(y, rest.current.y);
      go(k, home.k);
      go(r, rest.current.r);
      if (!rest.current.x && !rest.current.y) layer(spec.z);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flipped]);

  // its near edge comes up and goes down again, once
  useEffect(() => {
    if (!p.peek || still || wasFlipped.current || drag.current) return;
    animate(turn, [0, 46, 0], { duration: 1.1, times: [0, 0.45, 1], ease: "easeInOut" });
    animate(k, [home.k, home.k * 1.12, home.k], { duration: 1.1, times: [0, 0.45, 1], ease: "easeInOut" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.peek]);

  // everything back where it belongs
  useEffect(() => {
    if (!tidy) return;
    rest.current = { x: 0, y: 0, r: home.r };
    go(x, 0);
    go(y, 0);
    go(r, home.r);
    go(k, home.k);
    layer(spec.z);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tidy]);

  // something came down beside it: it is shoved away, and slides back
  const { joltable } = p;
  useEffect(() => {
    if (still) return;
    return joltable((cx, cy, speed) => {
      const dx = home.cx + rest.current.x - cx;
      const dy = home.cy + rest.current.y - cy;
      const far = Math.hypot(dx, dy) || 1;
      const push = clamp(speed * 0.9, 200, 900) * clamp(1.2 - far / 320, 0, 1);
      if (push < 12) return;
      const spring = { type: "spring", stiffness: 240, damping: 13, delay: 0.14 } as const;
      animate(joltX, 0, { ...spring, velocity: (dx / far) * push });
      animate(joltY, 0, { ...spring, velocity: (dy / far) * push * 0.6 });
      animate(joltR, 0, { ...spring, velocity: Math.sign(dx || 1) * push * 0.22 });
    });
  }, [still, joltable, home, joltX, joltY, joltR]);

  useEffect(
    () => () => {
      [x, y, r, k, turn, joltX, joltY, joltR].forEach((mv) => mv.stop());
    },
    [x, y, r, k, turn, joltX, joltY, joltR]
  );

  /** Where a throw comes down, lying at `tilt`: inside the stage to its last corner, and never on his face. */
  const land = (tx: number, ty: number, tilt: number) => {
    const a = (Math.abs(tilt) * Math.PI) / 180;
    const hw = (w * home.k) / 2;
    const hh = ((h * Math.cos(a) + w * Math.sin(a)) * home.k) / 2;
    const f = p.face;
    const cx = clamp(home.cx + tx, hw - 10, stage.w - hw + 10);
    const cy = clamp(home.cy + ty, hh, stage.h - hh);
    if (cx + hw > f.l && cx - hw < f.r && cy + hh > f.t && cy - hh < f.b) {
      const spots = [
        [f.l - hw, cy],
        [f.r + hw, cy],
        [cx, f.b + hh],
      ]
        .filter(([a, b]) => a >= hw - 24 && a <= stage.w - hw + 24 && b <= stage.h - hh)
        .sort((a, b) => Math.hypot(a[0] - cx, a[1] - cy) - Math.hypot(b[0] - cx, b[1] - cy));
      if (!spots.length) return { x: 0, y: 0 };
      return { x: spots[0][0] - home.cx, y: spots[0][1] - home.cy };
    }
    return { x: cx - home.cx, y: cy - home.cy };
  };

  const settle = (tx: number, ty: number, vx = 0, vy = 0) => {
    const tilt = spec.tethered ? home.r : home.r + clamp(vx / 160, -7, 7);
    const to = spec.tethered ? { x: 0, y: 0 } : land(tx, ty, tilt);
    const spring = spec.tethered
      ? { type: "spring", stiffness: 210, damping: 9 }
      : { type: "spring", stiffness: 95, damping: 13 };
    rest.current = { ...to, r: tilt };
    go(x, to.x, vx, spring);
    go(y, to.y, vy, spring);
    go(r, rest.current.r, clamp(vx / 4, -260, 260), { type: "spring", stiffness: 80, damping: 9 });
    go(k, home.k);
    p.onLand(home.cx + to.x, home.cy + to.y, Math.hypot(vx, vy));
    if (to.x || to.y) p.onMoved();
    else layer(spec.z);
  };

  const onPointerDown = (e: PointerEvent) => {
    swallowClick.current = false;
    if (e.button !== 0 || flipped) return;
    // Held from the press on, or a quick flick is off a small thing before it has been picked up.
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = {
      id: e.pointerId,
      sx: e.clientX,
      sy: e.clientY,
      ox: x.get(),
      oy: y.get(),
      t: e.timeStamp,
      lx: e.clientX,
      ly: e.clientY,
      vx: 0,
      vy: 0,
      on: false,
    };
  };
  const onPointerMove = (e: PointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    if (e.pointerType === "mouse" && !e.buttons) {
      drag.current = null;
      return;
    }
    const dx = (e.clientX - d.sx) / stage.scale;
    const dy = (e.clientY - d.sy) / stage.scale;
    if (!d.on) {
      if (Math.hypot(dx, dy) < 6) return;
      // A finger going up or down is scrolling the page, not picking this up.
      if (e.pointerType === "touch" && Math.abs(dy) > Math.abs(dx)) {
        drag.current = null;
        return;
      }
      d.on = true;
      swallowClick.current = true;
      layer(p.lift());
      go(k, home.k * 1.07);
      r.stop();
    }
    const dt = Math.max(1, e.timeStamp - d.t);
    d.vx = d.vx * 0.55 + (((e.clientX - d.lx) / stage.scale / dt) * 1000) * 0.45;
    d.vy = d.vy * 0.55 + (((e.clientY - d.ly) / stage.scale / dt) * 1000) * 0.45;
    d.t = e.timeStamp;
    d.lx = e.clientX;
    d.ly = e.clientY;
    // the strip is held behind him: it follows, but not all the way
    const give = spec.tethered ? 0.62 : 1;
    x.set(d.ox + dx * give);
    y.set(d.oy + dy * give);
    if (!still) r.set(r.get() * 0.82 + clamp(home.r * 0.5 + d.vx / 70, -20, 20) * 0.18);
  };
  const onPointerEnd = (e: PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    if (!d || !d.on) return;
    // The browser took the finger away to scroll: put it back where it was picked up.
    if (e.type === "pointercancel") return settle(d.ox, d.oy);
    const idle = e.timeStamp - d.t > 90;
    const vx = idle ? 0 : clamp(d.vx, -2600, 2600);
    const vy = idle ? 0 : clamp(d.vy, -2600, 2600);
    settle(x.get() + vx * 0.2, y.get() + vy * 0.2, vx, vy);
  };
  const onKeyDown = (e: KeyboardEvent) => {
    swallowClick.current = false;
    const steps: Record<string, number[]> = {
      ArrowLeft: [-28, 0],
      ArrowRight: [28, 0],
      ArrowUp: [0, -28],
      ArrowDown: [0, 28],
    };
    const step = steps[e.key];
    if (!step || flipped || spec.tethered) return;
    e.preventDefault();
    layer(p.lift());
    settle(rest.current.x + step[0], rest.current.y + step[1]);
  };

  return (
    <motion.div
      ref={wrap}
      className="pointer-events-none absolute"
      style={{ left: home.cx - w / 2, top: home.cy - h / 2, width: w, height: h, x: lx, y: ly, zIndex: spec.z, transition: still ? undefined : DRIFT }}
    >
      <motion.div
        className="h-full w-full"
        style={{ transition: follow, x: inX, y: inY, rotate: inR, opacity: here }}
      >
        <motion.button
          type="button"
          aria-label={flipped ? `${p.label}, turned over: ${p.story}` : `${p.label}. Turn it over`}
          aria-pressed={flipped}
          aria-describedby={p.hintId}
          onClick={() => {
            if (swallowClick.current) swallowClick.current = false;
            else p.onFlip();
          }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerEnd}
          onPointerCancel={onPointerEnd}
          onKeyDown={onKeyDown}
          whileHover={still || flipped ? undefined : "near"}
          className="pointer-events-auto block h-full w-full cursor-grab touch-pan-y select-none rounded-lg outline-none [perspective:1100px] focus-visible:shadow-[0_0_0_var(--ring)_#fff] focus-visible:[outline-offset:var(--ring)] focus-visible:[outline:var(--ring)_solid_var(--ring-ink)] active:cursor-grabbing"
          style={{ ["--ring" as string]: `${ring}px`, ["--ring-ink" as string]: C.ink, x: atX, y: atY, rotate, scale: k, transition: follow, originX: 0.5, originY: 0.5 }}
        >
          <motion.span
            aria-hidden
            className="relative block h-full w-full [transform-style:preserve-3d]"
            variants={{ near: spec.hover ?? { y: -7, rotate: home.r > 0 ? -1.6 : 1.6 } }}
            transition={{ type: "spring", stiffness: 380, damping: 16 }}
            style={{ rotateY: turn, transition: follow }}
          >
            <span className="absolute inset-0 block [backface-visibility:hidden]">{p.front}</span>
            <span className="absolute inset-0 block [backface-visibility:hidden] [transform:rotateY(180deg)]">
              {p.back}
            </span>
          </motion.span>
        </motion.button>
      </motion.div>
    </motion.div>
  );
}
