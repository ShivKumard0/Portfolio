// One thing on the desk: pick it up, throw it, tap it over.
import { KeyboardEvent, PointerEvent, ReactNode, useEffect, useRef } from "react";
import { animate, motion, MotionValue, useMotionValue, useTransform } from "framer-motion";
import { C } from "./DeskObjects";

export interface Spot {
  /** centre, in stage px */
  cx: number;
  cy: number;
  /** drawing scale */
  k: number;
  /** resting tilt, degrees */
  r: number;
}

export interface ItemSpec {
  w: number;
  h: number;
  home: Spot;
  /** where it goes when it is turned over; omitted parts stay put */
  open: Partial<Spot>;
  /** entrance offset */
  from: { x: number; y: number; r: number };
  delay: number;
  z: number;
  /** parallax travel in px */
  depth: number;
  /** snaps back instead of landing where it is thrown */
  tethered?: boolean;
  /** swings from its top edge */
  hangs?: boolean;
}

export interface Rect {
  l: number;
  t: number;
  r: number;
  b: number;
}

interface Props {
  spec: ItemSpec;
  label: string;
  story: string;
  front: ReactNode;
  back: ReactNode;
  flipped: boolean;
  onFlip: () => void;
  onMoved: () => void;
  /** claims the top of the pile and returns the z-index to use */
  lift: () => number;
  tidy: number;
  go: boolean;
  still: boolean;
  stage: { w: number; h: number; scale: number };
  face: Rect;
  px: MotionValue<number>;
  py: MotionValue<number>;
  /** shared with the lanyard straps */
  x?: MotionValue<number>;
  y?: MotionValue<number>;
  hintId: string;
}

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
  const ownX = useMotionValue(0);
  const ownY = useMotionValue(0);
  const x = p.x ?? ownX;
  const y = p.y ?? ownY;
  const r = useMotionValue(home.r);
  const k = useMotionValue(home.k);
  const turn = useMotionValue(0);
  const swing = useMotionValue(0);
  const rotate = useTransform([r, swing], ([a, b]: number[]) => a + b);
  const lx = useTransform(p.px, (v) => -v * spec.depth);
  const ly = useTransform(p.py, (v) => -v * spec.depth * 0.6);

  const wrap = useRef<HTMLDivElement>(null);
  const rest = useRef({ x: 0, y: 0, r: home.r });
  const drag = useRef<Grab | null>(null);
  const swallowClick = useRef(false);

  const go = (mv: MotionValue<number>, to: number, velocity = 0, opts: object = SPRING) => {
    if (still) mv.set(to);
    else animate(mv, to, { ...opts, velocity });
  };
  const layer = (z: number) => {
    if (wrap.current) wrap.current.style.zIndex = String(z);
  };

  // turn over / turn back
  const wasFlipped = useRef(false);
  useEffect(() => {
    if (wasFlipped.current === flipped) return;
    wasFlipped.current = flipped;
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

  // hanging things swing a little when the pointer sweeps past
  useEffect(() => {
    if (!spec.hangs || still) return;
    let last = p.px.get();
    let kicked = 0;
    return p.px.on("change", (v) => {
      const d = v - last;
      last = v;
      const now = performance.now();
      if (Math.abs(d) < 0.012 || now - kicked < 260) return;
      kicked = now;
      animate(swing, 0, { type: "spring", stiffness: 60, damping: 3.2, velocity: clamp(d * 1500, -70, 70) });
    });
  }, [spec.hangs, still, p.px, swing]);

  useEffect(
    () => () => {
      [x, y, r, k, turn, swing].forEach((mv) => mv.stop());
    },
    [x, y, r, k, turn, swing]
  );

  /** Where a throw comes down: inside the stage and never on his face. */
  const land = (tx: number, ty: number) => {
    const hw = (w * home.k) / 2;
    const hh = (h * home.k) / 2;
    const f = p.face;
    const cx = clamp(home.cx + tx, hw - 14, stage.w - hw + 14);
    const cy = clamp(home.cy + ty, hh - 10, stage.h - hh + 10);
    if (cx + hw > f.l && cx - hw < f.r && cy + hh > f.t && cy - hh < f.b) {
      const spots = [
        [f.l - hw, cy],
        [f.r + hw, cy],
        [cx, f.b + hh],
      ]
        .filter(([a, b]) => a >= hw - 24 && a <= stage.w - hw + 24 && b <= stage.h - hh + 14)
        .sort((a, b) => Math.hypot(a[0] - cx, a[1] - cy) - Math.hypot(b[0] - cx, b[1] - cy));
      if (!spots.length) return { x: 0, y: 0 };
      return { x: spots[0][0] - home.cx, y: spots[0][1] - home.cy };
    }
    return { x: cx - home.cx, y: cy - home.cy };
  };

  const settle = (tx: number, ty: number, vx = 0, vy = 0) => {
    const to = spec.tethered ? { x: 0, y: 0 } : land(tx, ty);
    const spring = spec.tethered
      ? { type: "spring", stiffness: 210, damping: 9 }
      : { type: "spring", stiffness: 95, damping: 13 };
    rest.current = { ...to, r: spec.tethered ? home.r : home.r + clamp(vx / 160, -7, 7) };
    go(x, to.x, vx, spring);
    go(y, to.y, vy, spring);
    go(r, rest.current.r, clamp(vx / 4, -260, 260), { type: "spring", stiffness: 80, damping: 9 });
    go(k, home.k);
    if (to.x || to.y) p.onMoved();
    else layer(spec.z);
  };

  const onPointerDown = (e: PointerEvent) => {
    swallowClick.current = false;
    if (e.button !== 0 || flipped) return;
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
      d.on = true;
      swallowClick.current = true;
      e.currentTarget.setPointerCapture(e.pointerId);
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
    // the lanyard is elastic: it follows, but not all the way
    const give = spec.tethered ? 0.62 : 1;
    x.set(d.ox + dx * give);
    // and it can't be lifted past the collar it hangs from
    y.set(Math.max(d.oy + dy * give, spec.hangs ? -h * home.k * 0.2 : -Infinity));
    if (!still) r.set(r.get() * 0.82 + clamp(home.r * 0.5 + d.vx / 70, -20, 20) * 0.18);
  };
  const onPointerEnd = (e: PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    if (!d || !d.on) return;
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
      style={{ left: home.cx - w / 2, top: home.cy - h / 2, width: w, height: h, x: lx, y: ly, zIndex: spec.z }}
    >
      <motion.div
        className="h-full w-full"
        initial={still ? false : { x: spec.from.x, y: spec.from.y, rotate: spec.from.r, opacity: 0 }}
        animate={p.go ? { x: 0, y: 0, rotate: 0, opacity: 1 } : undefined}
        transition={{
          delay: spec.delay,
          type: "spring",
          stiffness: 105,
          damping: spec.hangs ? 8 : 14,
          opacity: { delay: spec.delay, duration: 0.12 },
        }}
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
          className="pointer-events-auto block h-full w-full cursor-grab touch-pan-y select-none rounded-lg outline-none [perspective:1100px] focus-visible:shadow-[0_0_0_var(--ring)_#fff] focus-visible:[outline-offset:var(--ring)] focus-visible:[outline:var(--ring)_solid_var(--ring-ink)] active:cursor-grabbing"
          style={{ ["--ring" as string]: `${ring}px`, ["--ring-ink" as string]: C.ink, x, y, rotate, scale: k, originX: 0.5, originY: spec.hangs ? 0 : 0.5 }}
        >
          <motion.span
            aria-hidden
            className="relative block h-full w-full [transform-style:preserve-3d]"
            whileHover={still || flipped ? undefined : { y: -7, rotate: home.r > 0 ? -1.6 : 1.6 }}
            transition={{ type: "spring", stiffness: 380, damping: 16 }}
            style={{ rotateY: turn }}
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
