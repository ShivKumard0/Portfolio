// "The desk": a hand-assembled magazine cover of the things Shiv has made,
// with Shiv cut out and standing in the middle of it.
// Colours of physical things live in one block, C, at the top of DeskObjects.tsx.
import { ReactNode, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  motion, MotionValue, useInView, useMotionValue, useReducedMotion, useSpring, useTransform,
} from "framer-motion";
import {
  BadgeBack, BadgeFront, C, CardBack, CardFront, Draw, PaperBack, PaperFront, SpecBack, SpecFront,
  STORY, StripBack, StripFront, TicketBack, TicketFront, torn,
} from "./DeskObjects";
import { DeskItem, ItemSpec, Rect } from "./DeskItem";

type Id = keyof typeof STORY;
const SRC = "/shiv-cutout.webp";
const PW = 890; // cut-out pixel size
const PH = 808;
/** Scissor line around him, traced from the cut-out's own alpha. */
const SCISSOR =
  "M-7 860L-7 807L3 763L24 730L30 681L52 648L73 567L97 531L154 495L284 443L314 423L330 389L310 347L289 330L281 292L281 238L295 222L282 154L282 109L293 73L323 39L366 12L395 5L462 6L504 18L568 72L574 87L568 208L580 223L588 303L582 318L563 332L539 386L567 434L723 500L776 536L795 566L834 662L855 686L866 736L898 807L898 860Z";
/** Head and collar, in cut-out px: laid over the straps so they go under his collar. */
const COLLAR =
  "polygon(260px 0,610px 0,600px 440px,570px 440px,583px 541px,535px 503px,488px 535px,445px 590px,400px 545px,362px 503px,303px 543px,318px 440px,270px 420px)";

interface Layout {
  w: number;
  h: number;
  poster: Rect;
  /** portrait display width and left edge; it always stands on the poster's foot */
  man: { w: number; l: number };
  /** masthead: box it must fit, and the smaller line above it */
  type: { max: number; y: number; kick: number; kickY: number };
  items: Record<Id, ItemSpec>;
}

const WIDE: Layout = {
  w: 600,
  h: 620,
  poster: { l: 34, t: 22, r: 566, b: 606 },
  man: { w: 500, l: 57 },
  type: { max: 129, y: 38, kick: 19, kickY: 30 },
  items: {
    spec: { w: 206, h: 262, home: { cx: 113, cy: 294, k: 1, r: -7 }, open: { k: 1.04, r: -2 }, from: { x: -420, y: 60, r: -38 }, delay: 0.75, z: 10, depth: 11 },
    paper: { w: 200, h: 262, home: { cx: 486, cy: 291, k: 1, r: 6 }, open: { k: 1.04, r: 2 }, from: { x: 420, y: -60, r: 40 }, delay: 0.9, z: 11, depth: 13 },
    strip: { w: 584, h: 66, home: { cx: 300, cy: 412, k: 1, r: -2.5 }, open: { cy: 462, r: -1 }, from: { x: -700, y: 30, r: 0 }, delay: 1.1, z: 13, depth: 17, tethered: true },
    ticket: { w: 230, h: 122, home: { cx: 126, cy: 540, k: 1, r: -8 }, open: { cx: 172, cy: 512, k: 1.36, r: -2 }, from: { x: -260, y: 330, r: -80 }, delay: 1.95, z: 30, depth: 30 },
    card: { w: 216, h: 136, home: { cx: 481, cy: 532, k: 1, r: 8 }, open: { cx: 440, cy: 506, k: 1.36, r: 2 }, from: { x: 280, y: 330, r: 90 }, delay: 2.1, z: 31, depth: 34 },
    badge: { w: 98, h: 128, home: { cx: 306, cy: 560, k: 0.9, r: 0 }, open: { cy: 478, k: 1.62, r: 0 }, from: { x: 0, y: -420, r: 24 }, delay: 1.65, z: 25, depth: 23, tethered: true, hangs: true },
  },
};

const PHONE: Layout = {
  w: 350,
  h: 440,
  poster: { l: 12, t: 10, r: 338, b: 430 },
  man: { w: 306, l: 23 },
  type: { max: 92, y: 32, kick: 14, kickY: 17 },
  items: {
    spec: { w: 206, h: 236, home: { cx: 65, cy: 196, k: 0.56, r: -7 }, open: { cx: 77, cy: 246, k: 0.72, r: -2 }, from: { x: -240, y: 40, r: -38 }, delay: 0.75, z: 10, depth: 7 },
    paper: { w: 200, h: 236, home: { cx: 287, cy: 193, k: 0.56, r: 6 }, open: { cx: 274, cy: 246, k: 0.72, r: 2 }, from: { x: 240, y: -40, r: 40 }, delay: 0.9, z: 11, depth: 8 },
    strip: { w: 584, h: 66, home: { cx: 175, cy: 292, k: 0.58, r: -2.5 }, open: { cy: 326, r: -1 }, from: { x: -420, y: 20, r: 0 }, delay: 1.1, z: 13, depth: 10, tethered: true },
    ticket: { w: 230, h: 122, home: { cx: 75, cy: 386, k: 0.6, r: -8 }, open: { cx: 134, cy: 364, k: 1.04, r: -2 }, from: { x: -160, y: 200, r: -80 }, delay: 1.95, z: 30, depth: 16 },
    card: { w: 216, h: 136, home: { cx: 278, cy: 380, k: 0.6, r: 8 }, open: { cx: 222, cy: 362, k: 1.04, r: 2 }, from: { x: 160, y: 200, r: 90 }, delay: 2.1, z: 31, depth: 18 },
    badge: { w: 98, h: 128, home: { cx: 175, cy: 424, k: 0.55, r: 0 }, open: { cy: 362, k: 1.1, r: 0 }, from: { x: 0, y: -260, r: 24 }, delay: 1.65, z: 25, depth: 13, tethered: true, hangs: true },
  },
};

const OBJECTS: { id: Id; label: string; Front: (p: { d: Draw }) => JSX.Element; Back: (p: { d: Draw }) => JSX.Element }[] = [
  { id: "spec", label: "Marked-up spec page", Front: SpecFront, Back: SpecBack },
  { id: "paper", label: "IEEE paper with a patent-filing stamp", Front: PaperFront, Back: PaperBack },
  { id: "strip", label: "Stress-score monitor strip", Front: StripFront, Back: StripBack },
  { id: "badge", label: "Hack Club VIT badge from HackNight 25", Front: BadgeFront, Back: BadgeBack },
  { id: "ticket", label: "Sub-contracting flow ticket", Front: TicketFront, Back: TicketBack },
  { id: "card", label: "Prepaid expense card", Front: CardFront, Back: CardBack },
];

/** Smallest type in object px: 12px on screen, or as near as the drawings can hold on a small phone. */
const floor = (k: number) => Math.max(10.2 / k, Math.min(22, 12 / k));

const PLANE = "pointer-events-none absolute inset-0";
interface Pointer {
  px: MotionValue<number>;
  py: MotionValue<number>;
}

/** A sheet of glass at some depth; slides against the pointer. */
function Plane({ depth, z, px, py, children }: Pointer & { depth: number; z: number; children: ReactNode }) {
  const x = useTransform(px, (v) => -v * depth);
  const y = useTransform(py, (v) => -v * depth * 0.6);
  return (
    <motion.div className={PLANE} style={{ x, y, zIndex: z }}>
      {children}
    </motion.div>
  );
}

interface StrapProps {
  ax: number;
  ay: number;
  bx: number;
  by: number;
  x: MotionValue<number>;
  y: MotionValue<number>;
  width: number;
}
/** One side of the lanyard: anchored under the collar, stretched to the badge. */
function Strap({ ax, ay, bx, by, x, y, width }: StrapProps) {
  const base = Math.hypot(bx - ax, by - ay);
  const rotate = useTransform([x, y], ([dx, dy]: number[]) => (-Math.atan2(bx + dx - ax, by + dy - ay) * 180) / Math.PI);
  const scaleY = useTransform([x, y], ([dx, dy]: number[]) => Math.hypot(bx + dx - ax, by + dy - ay) / base);
  return (
    <motion.div
      className="absolute"
      style={{
        left: ax - width / 2,
        top: ay,
        width,
        height: base,
        rotate,
        originX: 0.5,
        originY: 0,
      }}
    >
      {/* stretched on its own element: framer applies scale after rotate, which would skew the aim */}
      <motion.div
        className="h-full w-full"
        style={{
          scaleY,
          originY: 0,
          background: `linear-gradient(90deg,rgba(0,0,0,.26),transparent 28% 72%,rgba(0,0,0,.26)),${C.pen}`,
          boxShadow: "0 3px 5px rgba(0,0,0,.4)",
        }}
      />
    </motion.div>
  );
}

interface PortraitProps extends Pointer {
  z: number;
  depth: number;
  go: boolean;
  still: boolean;
  /** distance from the stage foot to the poster foot, where he is cut off */
  clip: number;
  l: number;
  t: number;
  s: number;
  /** the whole cut-out on its cream backing; without it, only head and collar */
  backing?: boolean;
}
function Portrait({ z, depth, px, py, go, still, clip, l, t, s, backing }: PortraitProps) {
  const x = useTransform(px, (v) => -v * depth);
  const y = useTransform(py, (v) => Math.max(-6, -v * depth * 0.6));
  return (
    <div className="pointer-events-none absolute overflow-hidden" style={{ zIndex: z, top: 0, bottom: clip, left: -40, right: -40 }}>
      <motion.div className="absolute" style={{ x, y, left: l + 40, top: t }}>
        <motion.div
          initial={still ? false : { y: PH * s * 1.15, rotate: 5 }}
          animate={go ? { y: 0, rotate: 0 } : undefined}
          transition={{ delay: 1.2, type: "spring", stiffness: 120, damping: 20 }}
          style={{ width: PW * s, height: PH * s }}
        >
          <div className="relative origin-top-left" style={{ width: PW, height: PH, transform: `scale(${s})` }}>
            {backing && (
              <svg
                aria-hidden
                width={PW}
                height={PH}
                className="absolute inset-0 overflow-visible"
                style={{ filter: "drop-shadow(0 16px 20px rgba(20,14,4,.45))" }}
              >
                <path d={SCISSOR} fill={C.paper} />
              </svg>
            )}
            <img
              src={SRC}
              width={PW}
              height={PH}
              alt={backing ? "Shiv Kumar" : ""}
              aria-hidden={!backing}
              draggable={false}
              className="absolute inset-0 max-w-none"
              style={backing ? undefined : { clipPath: COLLAR }}
            />
          </div>
        </motion.div>
      </motion.div>
    </div>
  );
}

/** Masthead, sized to fill the poster whatever display face the theme uses. */
function Masthead({ width, max, go, still }: { width: number; max: number; go: boolean; still: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState(max * 0.9);
  useLayoutEffect(() => {
    let alive = true;
    const fit = () => {
      if (!alive || !ref.current) return;
      const now = parseFloat(getComputedStyle(ref.current).fontSize);
      setSize(Math.min(max, (now * width) / ref.current.offsetWidth));
    };
    fit();
    document.fonts?.ready.then(fit);
    return () => {
      alive = false;
    };
  }, [width, max]);
  return (
    <div className="flex justify-center">
      <div ref={ref} className="whitespace-nowrap font-display" style={{ fontSize: size, fontWeight: 700, lineHeight: 1, letterSpacing: "-.05em" }}>
        {"Shipped".split("").map((c, i) => (
          <motion.span
            key={i}
            className="inline-block"
            initial={still ? false : { scale: 1.9, opacity: 0, rotate: i % 2 ? 7 : -7 }}
            animate={go ? { scale: 1, opacity: 1, rotate: 0 } : undefined}
            transition={{ delay: 0.42 + i * 0.065, type: "spring", stiffness: 520, damping: 27 }}
          >
            {c}
          </motion.span>
        ))}
      </div>
    </div>
  );
}

export default function Desk() {
  const root = useRef<HTMLDivElement>(null);
  const still = !!useReducedMotion();
  const hintId = useId();
  const inView = useInView(root, { amount: 0.15 });
  const [seen, setSeen] = useState(false);
  const [box, setBox] = useState<{ w: number; h: number } | null>(null);
  const [flipped, setFlipped] = useState<Id | null>(null);
  const [moved, setMoved] = useState(false);
  const [tidy, setTidy] = useState(0);
  const top = useRef(40);

  useLayoutEffect(() => {
    const el = root.current!;
    const read = () => setBox({ w: el.clientWidth, h: el.clientHeight });
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (inView) setSeen(true);
  }, [inView]);

  const L = box && box.w < 500 ? PHONE : WIDE;
  const compact = L === PHONE;
  const scale = box ? Math.min(box.w / L.w, box.h / L.h) || 1 : 1;
  const go = seen && !!box;

  // ── parallax ─────────────────────────────────────────────
  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const px = useSpring(rawX, { stiffness: 70, damping: 16, mass: 0.6 });
  const py = useSpring(rawY, { stiffness: 70, damping: 16, mass: 0.6 });
  useEffect(() => {
    if (still || !inView) return;
    const n = (v: number) => Math.max(-1, Math.min(1, v));
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || !root.current) return;
      const b = root.current.getBoundingClientRect();
      rawX.set(n((e.clientX - b.left - b.width / 2) / (window.innerWidth / 2)));
      rawY.set(n((e.clientY - b.top - b.height / 2) / (window.innerHeight / 2)));
    };
    const leave = () => {
      rawX.set(0);
      rawY.set(0);
    };
    const doc = document.documentElement;
    window.addEventListener("pointermove", move, { passive: true });
    doc.addEventListener("pointerleave", leave);
    return () => {
      window.removeEventListener("pointermove", move);
      doc.removeEventListener("pointerleave", leave);
    };
  }, [still, inView, rawX, rawY]);

  // put a turned-over thing back with Escape, or by tapping anywhere else
  useEffect(() => {
    if (!flipped) return;
    const key = (e: KeyboardEvent) => e.key === "Escape" && setFlipped(null);
    const down = (e: PointerEvent) => {
      if (!(e.target as Element).closest?.("[data-desk] button")) setFlipped(null);
    };
    window.addEventListener("keydown", key);
    window.addEventListener("pointerdown", down);
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("pointerdown", down);
    };
  }, [flipped]);

  // ── him, and the lanyard round his neck ──────────────────
  const bx = useMotionValue(0);
  const by = useMotionValue(0);
  const ms = L.man.w / PW; // cut-out px → stage px
  const manT = L.poster.b + (compact ? 6 : 10) - PH * ms;
  const badge = L.items.badge;
  const clipX = badge.home.cx;
  const clipY = badge.home.cy - badge.h / 2 - 3; // it hangs, so scale leaves its top edge alone
  const face: Rect = { l: L.man.l + 283 * ms, r: L.man.l + 586 * ms, t: manT, b: manT + 432 * ms };
  const manProps = { px, py, go, still, depth: compact ? 10 : 20, clip: L.h - L.poster.b, l: L.man.l, t: manT, s: ms };
  const strap = { ay: manT + 488 * ms, by: clipY, x: bx, y: by, width: compact ? 7 : 12 };

  const pw = L.poster.r - L.poster.l;
  const ph = L.poster.b - L.poster.t;
  const sheets = useMemo(
    () => ({
      main: torn(pw, ph, 41, compact ? 3 : 5, "trbl", 7),
      under: torn(pw + 6, ph + 6, 1234, compact ? 4 : 6, "trbl", 5),
      foot: torn(pw + 20, ph * 0.4, 9, compact ? 6 : 10, "t", 8),
      footUnder: torn(pw + 20, ph * 0.4 + 4, 321, compact ? 6 : 10, "t", 5),
    }),
    [pw, ph, compact]
  );
  const draw: Omit<Draw, "f"> = { compact, go, live: inView && !still, still };

  return (
    <div
      ref={root}
      data-desk
      tabIndex={-1}
      role="group"
      aria-label="Things Shiv has made, laid out on a desk"
      className="relative flex h-full w-full items-center justify-center outline-none"
    >
      <p id={hintId} className="sr-only">
        Press Enter to turn it over, arrow keys to move it, Escape to put it back.
      </p>
      <p className="sr-only" aria-live="polite">
        {flipped ? STORY[flipped] : ""}
      </p>
      {box && (
        <div
          key={compact ? "phone" : "wide"}
          className="relative shrink-0"
          style={{ width: L.w, height: L.h, transform: `scale(${scale})`, color: C.ink }}
        >
          {/* ── poster ── */}
          <Plane depth={compact ? 2 : 4} z={1} px={px} py={py}>
            <motion.div
              className="absolute"
              style={{ left: L.poster.l, top: L.poster.t, width: pw, height: ph, filter: "drop-shadow(0 14px 20px rgba(20,14,4,.38))" }}
              initial={still ? false : { scale: 1.25, rotate: 9, opacity: 0 }}
              animate={go ? { scale: 1, rotate: -0.6, opacity: 1 } : undefined}
              transition={{ type: "spring", stiffness: 190, damping: 19, opacity: { duration: 0.15 } }}
            >
              {/* the pale fibre a real tear leaves behind */}
              <div className="absolute -inset-[3px]" style={{ clipPath: sheets.under, background: C.paper }} />
              <div className="absolute inset-0 overflow-hidden" style={{ clipPath: sheets.main, background: C.poster }}>
                <motion.div
                  className="absolute"
                  style={{ left: -10, bottom: -ph * 0.06, width: pw + 20, height: ph * 0.4, rotate: -7 }}
                  initial={still ? false : { x: -pw * 1.1 }}
                  animate={go ? { x: 0 } : undefined}
                  transition={{ delay: 0.35, duration: 0.5, ease: [0.2, 0.9, 0.25, 1] }}
                >
                  <div className="absolute inset-x-0 -top-1 bottom-0" style={{ background: C.paper, clipPath: sheets.footUnder }} />
                  <div className="absolute inset-0" style={{ background: C.second, clipPath: sheets.foot }} />
                </motion.div>
              </div>
            </motion.div>
          </Plane>

          {/* ── big type, stamped a letter at a time ── */}
          <Plane depth={compact ? 4 : 7} z={2} px={px} py={py}>
            <motion.div
              aria-hidden
              className="absolute font-display italic"
              style={{ left: L.poster.l + (compact ? 13 : 22), top: L.type.kickY, fontSize: L.type.kick, fontWeight: 600, lineHeight: 1.2 }}
              initial={still ? false : { opacity: 0 }}
              animate={go ? { opacity: 1 } : undefined}
              transition={{ delay: 0.5, duration: 0.3 }}
            >
              As-is → to-be →
            </motion.div>
            <div aria-hidden className="absolute" style={{ left: L.poster.l, width: pw, top: L.type.y }}>
              <Masthead width={pw - (compact ? 20 : 32)} max={L.type.max} go={go} still={still} />
            </div>
          </Plane>

          {/* ── him ── */}
          <Portrait {...manProps} z={20} backing />
          <Plane depth={manProps.depth} z={22} px={px} py={py}>
            <motion.div
              initial={still ? false : { opacity: 0 }}
              animate={go ? { opacity: 1 } : undefined}
              transition={{ delay: 1.75, duration: 0.15 }}
            >
              <Strap {...strap} ax={L.man.l + 334 * ms} bx={clipX - 3} />
              <Strap {...strap} ax={L.man.l + 555 * ms} bx={clipX + 3} />
            </motion.div>
          </Plane>
          <Portrait {...manProps} z={23} />

          {/* ── the work ── */}
          {OBJECTS.map(({ id, label, Front, Back }) => {
            const spec = L.items[id];
            const openK = spec.open.k ?? spec.home.k * 1.08;
            const front: Draw = { ...draw, f: (n) => Math.max(n, floor(spec.home.k * scale)) };
            const back: Draw = { ...draw, f: (n) => Math.max(n, floor(openK * scale)) };
            return (
              <DeskItem
                key={id}
                spec={spec}
                label={label}
                story={STORY[id]}
                front={<Front d={front} />}
                back={<Back d={back} />}
                flipped={flipped === id}
                onFlip={() => setFlipped((f) => (f === id ? null : id))}
                onMoved={() => setMoved(true)}
                lift={() => ++top.current}
                tidy={tidy}
                go={go}
                still={still}
                stage={{ w: L.w, h: L.h, scale }}
                face={face}
                px={px}
                py={py}
                x={id === "badge" ? bx : undefined}
                y={id === "badge" ? by : undefined}
                hintId={hintId}
              />
            );
          })}

          {/* ── strip of masking tape: how to play, then how to undo ── */}
          <Plane depth={compact ? 5 : 9} z={3} px={px} py={py}>
            <motion.div
              className="absolute font-sans"
              style={{
                right: L.w - L.poster.r - (compact ? 6 : 14),
                top: compact ? 12 : 15,
                rotate: 2.5,
                fontSize: Math.max(13, 12 / scale),
                fontWeight: 600,
                lineHeight: 1,
                filter: "drop-shadow(0 2px 2px rgba(20,14,4,.3))",
              }}
              initial={still ? false : { x: 120, opacity: 0 }}
              animate={go ? { x: 0, opacity: 1 } : undefined}
              transition={{ delay: 2.8, type: "spring", stiffness: 260, damping: 22 }}
            >
              <div
                style={{
                  background: C.tape,
                  padding: compact ? "6px 12px" : "8px 16px",
                  clipPath: "polygon(0 0,100% 0,98% 17%,100% 34%,98% 50%,100% 67%,98% 84%,100% 100%,0 100%,2% 84%,0 67%,2% 50%,0 34%,2% 17%)",
                }}
              >
                {moved ? (
                  <button
                    type="button"
                    className="pointer-events-auto cursor-pointer underline decoration-2 underline-offset-2 focus-visible:[outline:2px_solid_currentColor]"
                    onClick={() => {
                      setFlipped(null);
                      setMoved(false);
                      setTidy((n) => n + 1);
                      root.current?.focus({ preventScroll: true }); // this button is about to go
                    }}
                  >
                    Tidy the desk
                  </button>
                ) : (
                  <span aria-hidden>{compact ? "Tap to flip" : "Throw things. Tap to flip."}</span>
                )}
              </div>
            </motion.div>
          </Plane>
        </div>
      )}
    </div>
  );
}
