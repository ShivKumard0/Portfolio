// "The desk": a hand-assembled magazine cover of the things Shiv has made,
// with Shiv cut out and standing in the middle of it.
// Colours of physical things live in one block, C, at the top of DeskObjects.tsx.
import { FocusEvent, memo, ReactNode, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  motion, MotionValue, useInView, useMotionValue, useReducedMotion, useTransform,
} from "framer-motion";
import {
  C, CardBack, CardFront, Draw, DRIFT, FOLLOW, HackBack, HackFront, PaperBack, PaperFront, RasBack, RasFront, SpecBack, SpecFront,
  STORY, StripBack, StripFront, TicketBack, TicketFront, torn,
} from "./DeskObjects";
import { DeskItem, ItemSpec, Kick, Rect } from "./DeskItem";
import { onPageMeasure, onPageScroll, STOPS } from "../../ui/scroll/page";
import { AIR, glideIntoView, readRoom } from "../../ui/stage/stage";
import { whenResting } from "../cases/rest";

type Id = keyof typeof STORY;
const SRC = "/shiv-cutout.webp";
const PW = 890; // cut-out pixel size
const PH = 808;
/** Scissor line around him, traced from the cut-out's own alpha. */
const SCISSOR =
  "M-7 860L-7 807L3 763L24 730L30 681L52 648L73 567L97 531L154 495L284 443L314 423L330 389L310 347L289 330L281 292L281 238L295 222L282 154L282 109L293 73L323 39L366 12L395 5L462 6L504 18L568 72L574 87L568 208L580 223L588 303L582 318L563 332L539 386L567 434L723 500L776 536L795 566L834 662L855 686L866 736L898 807L898 860Z";
/** The sheet's room on the page, px: its own size, and how far it is to where things can come from unseen. */
interface Box {
  w: number;
  h: number;
  /** the words stand to its left, so nothing may arrive across them */
  beside: boolean;
  left: number;
  right: number;
  top: number;
  bottom: number;
}
/** Entrance offset, in stage px, that puts a thing just out of sight on its own side. */
function entrance({ w, h, home, from }: ItemSpec, L: Layout, box: Box, scale: number) {
  const reach = (Math.hypot(w, h) / 2) * home.k + 40;
  const padX = (box.w - L.w * scale) / 2;
  const padY = (box.h - L.h * scale) / 2;
  const side = box.beside ? from.beside : from.alone;
  return {
    x: side === "left" ? -((box.left + padX) / scale + home.cx + reach) : side === "right" ? (box.right + padX) / scale + L.w - home.cx + reach : 0,
    y: side === "top" ? -((box.top + padY) / scale + home.cy + reach) : side === "bottom" ? (box.bottom + padY) / scale + L.h - home.cy + reach : 0,
    r: from.r,
  };
}

interface Layout {
  w: number;
  h: number;
  poster: Rect;
  /** portrait display width and left edge; it always stands on the poster's foot */
  man: { w: number; l: number };
  /** masthead: largest type size, and its top edge */
  type: { max: number; y: number };
  /** how much of the poster the green sheet across its foot covers */
  foot: number;
  items: Record<Id, ItemSpec>;
}

/** Beside the words: a landscape sheet, so the whole of it stands in one window. */
const WIDE: Layout = {
  w: 700,
  h: 600,
  poster: { l: 40, t: 8, r: 660, b: 538 },
  man: { w: 492, l: 104 },
  type: { max: 111, y: -3 },
  foot: 0.61,
  items: {
    spec: { w: 206, h: 226, home: { cx: 124, cy: 212, k: 1, r: -5 }, open: { cx: 136, cy: 232, k: 1.18, r: -2 }, from: { beside: "top", alone: "left", r: -16 }, delay: 0.05, z: 10, depth: 11 },
    paper: { w: 206, h: 226, home: { cx: 574, cy: 212, k: 1, r: 5 }, open: { cx: 562, cy: 232, k: 1.18, r: 2 }, from: { beside: "right", alone: "right", r: 26 }, delay: 0.16, z: 11, depth: 13 },
    strip: { w: 670, h: 66, home: { cx: 350, cy: 341, k: 1, r: -2.5 }, open: { cy: 400, r: -1 }, from: { beside: "right", alone: "left", r: 0 }, delay: 0.3, z: 13, depth: 17, tethered: true, hover: { x: 7 } },
    ticket: { w: 230, h: 122, home: { cx: 134, cy: 432, k: 1, r: -6 }, open: { cx: 174, cy: 440, k: 1.36, r: -2 }, from: { beside: "bottom", alone: "left", r: -70 }, delay: 0.85, z: 30, depth: 24 },
    card: { w: 216, h: 136, home: { cx: 570, cy: 424, k: 1, r: 6 }, open: { cx: 532, cy: 434, k: 1.36, r: 2 }, from: { beside: "bottom", alone: "right", r: 70 }, delay: 0.96, z: 31, depth: 26 },
    hack: { w: 268, h: 96, home: { cx: 172, cy: 543, k: 1, r: -1.6 }, open: { cx: 184, cy: 522, k: 1.25, r: -1 }, from: { beside: "bottom", alone: "left", r: -24 }, delay: 0.65, z: 32, depth: 18 },
    ras: { w: 268, h: 96, home: { cx: 528, cy: 543, k: 1, r: 1.4 }, open: { cx: 516, cy: 522, k: 1.25, r: 1 }, from: { beside: "bottom", alone: "right", r: 24 }, delay: 0.75, z: 33, depth: 20 },
  },
};

/** In a narrow column: an upright sheet, the same things in the same places. */
const TALL: Layout = {
  w: 350,
  h: 552,
  poster: { l: 12, t: 8, r: 338, b: 452 },
  man: { w: 320, l: 15 },
  type: { max: 96, y: 22 },
  foot: 0.4,
  items: {
    spec: { w: 206, h: 262, home: { cx: 64, cy: 190, k: 0.6, r: -6 }, open: { cx: 175, cy: 422, k: 0.72, r: -1.4 }, from: { beside: "top", alone: "left", r: -16 }, delay: 0.05, z: 10, depth: 7 },
    paper: { w: 206, h: 262, home: { cx: 286, cy: 188, k: 0.6, r: 6 }, open: { cx: 175, cy: 422, k: 0.72, r: 1.4 }, from: { beside: "right", alone: "right", r: 26 }, delay: 0.16, z: 11, depth: 8 },
    strip: { w: 584, h: 70, home: { cx: 175, cy: 297, k: 0.59, r: -2.5 }, open: { cy: 346, r: -1 }, from: { beside: "right", alone: "left", r: 0 }, delay: 0.3, z: 13, depth: 10, tethered: true, hover: { x: 7 } },
    ticket: { w: 230, h: 128, home: { cx: 80, cy: 388, k: 0.64, r: -8 }, open: { cx: 142, cy: 402, k: 1.16, r: -2 }, from: { beside: "bottom", alone: "left", r: -70 }, delay: 0.85, z: 30, depth: 14 },
    card: { w: 216, h: 136, home: { cx: 273, cy: 384, k: 0.66, r: 8 }, open: { cx: 214, cy: 406, k: 1.16, r: 2 }, from: { beside: "bottom", alone: "right", r: 70 }, delay: 0.96, z: 31, depth: 15 },
    hack: { w: 268, h: 128, home: { cx: 89, cy: 497, k: 0.63, r: -2.5 }, open: { cx: 144, cy: 472, k: 1.02, r: -1 }, from: { beside: "bottom", alone: "left", r: -24 }, delay: 0.65, z: 32, depth: 12 },
    ras: { w: 268, h: 128, home: { cx: 261, cy: 499, k: 0.63, r: 2 }, open: { cx: 206, cy: 472, k: 1.02, r: 1 }, from: { beside: "bottom", alone: "right", r: 24 }, delay: 0.75, z: 33, depth: 13 },
  },
};

const OBJECTS: { id: Id; label: string; Front: (p: { d: Draw }) => JSX.Element; Back: (p: { d: Draw }) => JSX.Element }[] = [
  { id: "spec", label: "Marked-up spec page", Front: SpecFront, Back: SpecBack },
  { id: "paper", label: "IEEE paper with a patent-filing stamp", Front: PaperFront, Back: PaperBack },
  { id: "strip", label: "Stress-score monitor strip", Front: StripFront, Back: StripBack },
  { id: "ticket", label: "Sub-contracting flow ticket", Front: TicketFront, Back: TicketBack },
  { id: "card", label: "Prepaid expense card", Front: CardFront, Back: CardBack },
  { id: "hack", label: "Embroidered patch: Vice President, Hack Club VIT Chennai", Front: HackFront, Back: HackBack },
  { id: "ras", label: "Embroidered patch: Ex Vice President, Advisory, IEEE Robotics and Automation Society", Front: RasFront, Back: RasBack },
];

/** The order they come in, so the order they are made in. */
const QUEUE: Id[] = ["spec", "paper", "strip", "hack", "ras", "ticket", "card"];
const whenIdle = (cb: () => void, timeout: number) => {
  if (!("requestIdleCallback" in window)) {
    const id = setTimeout(cb, 40);
    return () => clearTimeout(id);
  }
  const id = requestIdleCallback(cb, { timeout });
  return () => cancelIdleCallback(id);
};
const ABOUT = STOPS.findIndex((s) => s.id === "about");

/** Smallest type in object px: 14px on screen at whatever size the thing is being shown. */
const floor = (k: number) => 14.05 / k;

/** Above everything that has been picked up: the way to undo is never buried. */
const TOP = 1e6;

/**
 * He stands there from the first frame, and comes up the last stretch as the sheet comes into the window: how far
 * below his place he starts, stage px, and between which shares of the sheet on screen he rises.
 */
const RISE = { from: 60, compact: 36, at: [0.15, 0.65] };

/** The marks on the papers wait this long, s: until everything is down, the tape too, and has lain still for a moment. */
const LANDED = 2.3;
/**
 * On a touch screen one thing then shows that it has a back: the card, right after its own mark. This long after
 * everything is down, ms.
 */
const PEEK = { id: "card" as Id, after: 2150 };

const PLANE = "pointer-events-none absolute inset-0";
interface Pointer {
  px: MotionValue<number>;
  py: MotionValue<number>;
}

/** A sheet of glass at some depth; slides against the pointer. */
function Plane({ depth, z, px, py, children }: Pointer & { depth: number; z: number; children: ReactNode }) {
  const x = useTransform(px, (v) => -v * depth);
  const y = useTransform(py, (v) => -v * depth * 0.3);
  return (
    <motion.div className={PLANE} style={{ x, y, zIndex: z, transition: DRIFT }}>
      {children}
    </motion.div>
  );
}

interface PortraitProps extends Pointer {
  z: number;
  depth: number;
  still: boolean;
  /** how far below his place he is, stage px */
  rise: MotionValue<number>;
  /** distance from the stage foot to the poster foot, where he is cut off */
  clip: number;
  l: number;
  t: number;
  s: number;
}
function Portrait({ z, depth, px, py, still, rise, clip, l, t, s }: PortraitProps) {
  const x = useTransform(px, (v) => -v * depth);
  const y = useTransform(py, (v) => Math.max(-6, -v * depth * 0.3));
  return (
    <div className="pointer-events-none absolute overflow-hidden" style={{ zIndex: z, top: 0, bottom: clip, left: -40, right: -40 }}>
      <motion.div className="absolute" style={{ x, y, left: l + 40, top: t, transition: DRIFT }}>
        <motion.div style={{ width: PW * s, height: PH * s, y: rise, transition: still ? undefined : FOLLOW }}>
          <div className="relative origin-top-left" style={{ width: PW, height: PH, transform: `scale(${s})` }}>
            <svg
              aria-hidden
              width={PW}
              height={PH}
              className="absolute inset-0 overflow-visible"
              style={{ filter: "drop-shadow(0 16px 20px rgba(20,14,4,.45))" }}
            >
              {/* He stops the pointer, so what is behind him does not stir when it is on him. */}
              <path d={SCISSOR} fill={C.paper} style={{ pointerEvents: "fill" }} />
            </svg>
            <img
              src={SRC}
              width={PW}
              height={PH}
              alt="Shiv Kumar"
              draggable={false}
              className="absolute inset-0 max-w-none"
            />
          </div>
        </motion.div>
      </motion.div>
    </div>
  );
}

/* The masthead is one width of type in the tall sheet and another in the wide one. */
const TYPE = {
  tall: { fontStretch: "92%", letterSpacing: "-.05em" },
  wide: { fontStretch: "125%", letterSpacing: "-.03em" },
};
const SHIPPED = "Shipped".split("").map((c, i) => <span key={i} className="inline-block">{c}</span>);
type Widths = Record<keyof typeof TYPE, number>;
/** How wide the masthead is at a type size of 1px. Measured once in the page's own typeface, and then known. */
let known: Widths | null = null;
function measureType(): Widths {
  const size = 200;
  const probes = Object.values(TYPE).map((style) => {
    const box = document.createElement("div");
    box.className = "font-display";
    box.setAttribute("aria-hidden", "true");
    Object.assign(box.style, { position: "absolute", left: "0", top: "0", visibility: "hidden", whiteSpace: "nowrap", fontWeight: "700", lineHeight: "1", fontSize: `${size}px` }, style);
    for (const c of "Shipped") {
      const letter = document.createElement("span");
      letter.className = "inline-block";
      letter.textContent = c;
      box.append(letter);
    }
    document.body.append(box);
    return box;
  });
  const [tall, wide] = probes.map((box) => box.getBoundingClientRect().width / size);
  probes.forEach((box) => box.remove());
  return { tall, wide };
}

// In a quiet moment before the desk is built, so that the building does not have to wait for it.
document.fonts.ready.then(() => whenIdle(() => void (known ??= measureType()), 1000));

/** Masthead, sized to fill the poster whatever display face the theme uses. */
function Masthead({ width, max, type, per }: { width: number; max: number; type: keyof typeof TYPE; per: number }) {
  return (
    <div className="flex" style={{ justifyContent: type === "tall" ? "center" : "flex-start" }}>
      <div className="whitespace-nowrap font-display" style={{ fontSize: Math.min(max, width / per), fontWeight: 700, lineHeight: 1, ...TYPE[type] }}>
        {SHIPPED}
      </div>
    </div>
  );
}

interface ThingProps extends Pointer {
  id: Id;
  L: Layout;
  box: Box;
  scale: number;
  face: Rect;
  compact: boolean;
  landed: boolean;
  beat: number;
  flipped: boolean;
  tidy: number;
  go: boolean;
  hurry: boolean;
  peek: number;
  still: boolean;
  hintId: string;
  joltable: (kick: Kick) => () => void;
  lift: () => number;
  onFlip: (id: Id) => void;
  onMoved: () => void;
  onLand: (id: Id, cx: number, cy: number, speed: number) => void;
}
/** One of the things, with what is drawn on both its sides. Kept as it is while nothing about it changes. */
const Thing = memo(function Thing({ id, L, box, scale, face, compact, landed, beat, flipped, onFlip, onLand, ...rest }: ThingProps) {
  const { label, Front, Back } = OBJECTS.find((o) => o.id === id)!;
  const spec = L.items[id];
  const openK = spec.open.k ?? spec.home.k * 1.08;
  const draw = { compact, go: landed, still: rest.still };
  const front: Draw = { ...draw, beat, f: (n) => Math.max(n, floor(spec.home.k * scale)) };
  const back: Draw = { ...draw, beat: 0, f: (n) => Math.max(n, floor(openK * scale)) };
  return (
    <DeskItem
      {...rest}
      spec={spec}
      enter={entrance(spec, L, box, scale)}
      label={label}
      story={STORY[id]}
      front={<Front d={front} />}
      back={<Back d={back} />}
      flipped={flipped}
      onFlip={() => onFlip(id)}
      onLand={(cx, cy, speed) => onLand(id, cx, cy, speed)}
      stage={{ w: L.w, h: L.h, scale }}
      face={face}
    />
  );
});

const same = (a: Box | null, b: Box) => !!a && (Object.keys(b) as (keyof Box)[]).every((k) => a[k] === b[k]);

export default function Desk() {
  const root = useRef<HTMLDivElement>(null);
  const still = !!useReducedMotion();
  const hintId = useId();
  // The sheet, its title and he are there from the start. The papers come in once a quarter of it shows.
  const inView = useInView(root, { amount: 0.1 });
  const near = useInView(root, { amount: 0.25 });
  const [arrived, setArrived] = useState(false);
  useEffect(() => {
    if (near && !arrived) return whenResting(() => setArrived(true));
  }, [near, arrived]);
  const [box, setBox] = useState<Box | null>(null);
  const [widths, setWidths] = useState<Widths | null>(known);
  const [flipped, setFlipped] = useState<Id | null>(null);
  const [moved, setMoved] = useState(false);
  const [turned, setTurned] = useState(false);
  const [tidy, setTidy] = useState(0);
  /** How many of the things are on the desk. First the sheet and he, then one thing in each quiet moment. */
  const [made, setMade] = useState(0);
  const [hurry, setHurry] = useState(false);
  const [peek, setPeek] = useState(0);
  const top = useRef(40);
  /** How often each thing has come to rest: its mark is made again every time. */
  const [beats, setBeats] = useState<Partial<Record<Id, number>>>({});
  const again = useCallback((id: Id) => setBeats((b) => ({ ...b, [id]: (b[id] ?? 0) + 1 })), []);
  const kicks = useRef(new Map<Id, Kick>());
  const joltable = useMemo(
    () =>
      Object.fromEntries(
        OBJECTS.map(({ id }) => [
          id,
          (kick: Kick) => {
            kicks.current.set(id, kick);
            return () => void kicks.current.delete(id);
          },
        ])
      ) as Record<Id, (kick: Kick) => () => void>,
    []
  );

  useLayoutEffect(() => {
    const el = root.current!;
    const read = () => {
      const b = el.getBoundingClientRect();
      const page = (el.closest("section") ?? el).getBoundingClientRect();
      // With reduced motion nothing comes in, so nothing may be missing when it is looked at.
      if (still && b.top < window.innerHeight && b.bottom > 0) setMade(QUEUE.length);
      const now: Box = {
        w: el.clientWidth,
        h: el.clientHeight,
        beside: window.matchMedia("(min-width: 1024px)").matches,
        left: b.left,
        right: window.innerWidth - b.right,
        top: b.top - page.top,
        bottom: page.bottom - b.bottom,
      };
      setBox((was) => (same(was, now) ? was : now));
    };
    // While the desk is still empty, so that the page is laid out once for all of this, and not again with the desk on it.
    let on = true;
    if (!known) {
      const sure = document.fonts.status === "loaded";
      const now = measureType();
      if (sure) known = now;
      else document.fonts.ready.then(() => on && setWidths((known = measureType())));
      setWidths(now);
    }
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => {
      on = false;
      ro.disconnect();
    };
  }, [still]);

  const ready = !!box && !!widths;
  useEffect(() => {
    if (!ready || made >= QUEUE.length) return;
    // Nor while the page runs past: making one costs a few frames, and nobody would see it come in.
    let stop = () => {};
    const rest = whenResting(() => (stop = whenIdle(() => setMade((n) => n + 1), 250)));
    return () => {
      rest();
      stop();
    };
  }, [ready, made]);

  const L = box && box.w < 575 ? TALL : WIDE;
  const compact = L === TALL;
  const scale = box ? Math.min(box.w / L.w, box.h / L.h) || 1 : 1;
  const go = arrived && !!box;
  const full = made >= QUEUE.length;
  const [landed, setLanded] = useState(still);
  useEffect(() => {
    if (!go || !full) return;
    const t = window.setTimeout(() => setLanded(true), LANDED * 1000);
    return () => window.clearTimeout(t);
  }, [go, full]);

  // On a touch screen there is no cursor to say that these can be picked up, so one of them says it, once.
  const idle = inView && landed && !flipped && !moved && !turned;
  useEffect(() => {
    if (!idle || still || peek || !window.matchMedia("(hover: none)").matches) return;
    const t = window.setTimeout(() => setPeek(1), PEEK.after);
    return () => window.clearTimeout(t);
  }, [idle, still, peek]);

  // ── the keyboard ─────────────────────────────────────────
  /*
   * The browser scrolls to where a thing is at that moment, and one that is still coming in is far outside the
   * sheet. So with the first Tab on to the desk everything is down, and the page goes to where all of it shows.
   */
  const settling = useRef(0);
  const show = (target: HTMLElement) => {
    const { top, bottom, height } = root.current!.getBoundingClientRect();
    const { head } = readRoom();
    const foot = window.innerHeight;
    const spare = foot - head - height;
    if (spare < 0) return target.scrollIntoView({ block: "nearest" });
    const air = Math.min(AIR, spare / 2);
    const far = top < head - 1 ? top - head - air : bottom > foot + 1 ? bottom - foot + air : 0;
    // "auto" takes smooth or not from index.css, which honours reduced motion. At 0 it only ends the browser's own way.
    window.scrollTo({ top: window.scrollY + far, behavior: far ? "auto" : "instant" });
  };
  const onFocus = (e: FocusEvent<HTMLElement>) => {
    const target = e.target as HTMLElement;
    window.clearTimeout(settling.current);
    if (target === root.current || !target.matches(":focus-visible")) return;
    setHurry(true);
    setMade(QUEUE.length);
    let was = -1;
    let tries = 4;
    const look = () => {
      if (window.scrollY === was || was < 0) {
        if (!tries--) return;
        show(target);
      }
      was = window.scrollY;
      settling.current = window.setTimeout(look, 120);
    };
    // A frame on: the things are down by then, and the browser's own scroll has begun and can be taken over.
    requestAnimationFrame(() => document.activeElement === target && look());
  };
  useEffect(() => {
    const mine = () => window.clearTimeout(settling.current);
    const hands = ["wheel", "touchstart", "keydown"] as const;
    hands.forEach((h) => window.addEventListener(h, mine, { passive: true, capture: true }));
    return () => {
      mine();
      hands.forEach((h) => window.removeEventListener(h, mine, { capture: true }));
    };
  }, []);

  // ── how much of it is on screen ──────────────────────────
  const seen = useMotionValue(1);
  const rise = useTransform(seen, RISE.at, [compact ? RISE.compact : RISE.from, 0]);
  useEffect(() => {
    if (still || !box) return;
    let [from, high] = [0, 1];
    const offs = [
      // From what is known already: asking the page here would have it laid out at once, with everything on the desk.
      onPageMeasure(({ tops }) => void ([from, high] = [tops[ABOUT] + box.top, box.h])),
      onPageScroll(({ y, vh }) => seen.set(Math.min(1, Math.max(0, (y + vh - from) / high)))),
    ];
    return () => offs.forEach((off) => off());
  }, [still, box, seen]);
  // The other sheet is a fresh one: nothing on it has been moved or turned over.
  useEffect(() => {
    setMoved(false);
    setFlipped(null);
  }, [compact]);

  // ── parallax ─────────────────────────────────────────────
  const px = useMotionValue(0);
  const py = useMotionValue(0);
  useEffect(() => {
    if (still || !inView) return;
    const n = (v: number) => Math.max(-1, Math.min(1, v));
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || !root.current) return;
      const b = root.current.getBoundingClientRect();
      px.set(n((e.clientX - b.left - b.width / 2) / (window.innerWidth / 2)));
      py.set(n((e.clientY - b.top - b.height / 2) / (window.innerHeight / 2)));
    };
    const leave = () => {
      px.set(0);
      py.set(0);
    };
    const doc = document.documentElement;
    window.addEventListener("pointermove", move, { passive: true });
    doc.addEventListener("pointerleave", leave);
    return () => {
      window.removeEventListener("pointermove", move);
      doc.removeEventListener("pointerleave", leave);
    };
  }, [still, inView, px, py]);

  // what was turned back face up has its mark made again
  const open = useRef<Id | null>(null);
  useEffect(() => {
    if (open.current && open.current !== flipped) {
      again(open.current);
      setTurned(true);
    }
    open.current = flipped;
  }, [flipped, again]);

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

  // ── him ──────────────────────────────────────────────────
  const ms = L.man.w / PW; // cut-out px → stage px
  const manT = L.poster.b + (compact ? 6 : 10) - PH * ms;
  const face = useMemo<Rect>(() => ({ l: L.man.l + 283 * ms, r: L.man.l + 586 * ms, t: manT, b: manT + 432 * ms }), [L, ms, manT]);
  const manProps = { px, py, still, rise, depth: compact ? 10 : 20, clip: L.h - L.poster.b, l: L.man.l, t: manT, s: ms };

  const pw = L.poster.r - L.poster.l;
  const ph = L.poster.b - L.poster.t;
  const sheets = useMemo(
    () => ({
      main: torn(pw, ph, 41, compact ? 3 : 5, "trbl", 7),
      under: torn(pw + 6, ph + 6, 1234, compact ? 4 : 6, "trbl", 5),
      foot: torn(pw + 20, ph * L.foot, 9, compact ? 6 : 10, "t", 8),
      footUnder: torn(pw + 20, ph * L.foot + 4, 321, compact ? 6 : 10, "t", 5),
    }),
    [pw, ph, L.foot, compact]
  );
  const lift = useCallback(() => ++top.current, []);
  const onMoved = useCallback(() => setMoved(true), []);
  const onFlip = useCallback((id: Id) => {
    setFlipped((f) => (f === id ? null : id));
    glideIntoView(root.current);
  }, []);
  const onLand = useCallback(
    (id: Id, cx: number, cy: number, speed: number) => {
      again(id);
      kicks.current.forEach((kick, other) => other !== id && kick(cx, cy, speed));
      glideIntoView(root.current);
    },
    [again]
  );

  return (
    <div
      ref={root}
      data-desk
      tabIndex={-1}
      role="group"
      aria-label="Things Shiv has made, laid out on a desk"
      onFocus={onFocus}
      className="relative flex h-full w-full items-center justify-center outline-none"
    >
      <p id={hintId} className="sr-only">
        Press Enter to turn it over, arrow keys to move it, Escape to put it back.
      </p>
      <p className="sr-only" aria-live="polite">
        {flipped ? STORY[flipped] : ""}
      </p>
      {box && widths && (
        <div
          key={compact ? "tall" : "wide"}
          className="relative shrink-0"
          style={{ width: L.w, height: L.h, transform: `scale(${scale})`, color: C.ink }}
        >
          {/* ── poster ── */}
          <Plane depth={compact ? 2 : 4} z={1} px={px} py={py}>
            <motion.div className="absolute" style={{ left: L.poster.l, top: L.poster.t, width: pw, height: ph, rotate: -0.6, filter: "drop-shadow(0 14px 20px rgba(20,14,4,.38))" }}>
              {/* the pale fibre a real tear leaves behind */}
              <div className="absolute -inset-[3px]" style={{ clipPath: sheets.under, background: C.paper }} />
              <div className="absolute inset-0 overflow-hidden" style={{ clipPath: sheets.main, background: C.poster }}>
                <motion.div className="absolute" style={{ left: -10, bottom: -ph * 0.06, width: pw + 20, height: ph * L.foot, rotate: -7 }}>
                  <div className="absolute inset-x-0 -top-1 bottom-0" style={{ background: C.paper, clipPath: sheets.footUnder }} />
                  <div className="absolute inset-0" style={{ background: C.second, clipPath: sheets.foot }} />
                </motion.div>
              </div>
            </motion.div>
          </Plane>

          {/* ── big type ── */}
          <Plane depth={compact ? 4 : 7} z={2} px={px} py={py}>
            <div aria-hidden className="absolute" style={{ left: L.poster.l + (compact ? 0 : 14), width: pw, top: L.type.y }}>
              <Masthead width={pw - (compact ? 24 : 120)} max={L.type.max} type={compact ? "tall" : "wide"} per={widths[compact ? "tall" : "wide"]} />
            </div>
          </Plane>

          {/* ── him ── */}
          <Portrait {...manProps} z={20} />
          {/* ── the work ── */}
          {OBJECTS.filter(({ id }) => QUEUE.indexOf(id) < made).map(({ id }) => (
            <Thing
              key={id}
              id={id}
              L={L}
              box={box}
              scale={scale}
              face={face}
              compact={compact}
              landed={landed}
              beat={beats[id] ?? 0}
              flipped={flipped === id}
              tidy={tidy}
              go={go}
              hurry={hurry}
              peek={id === PEEK.id ? peek : 0}
              still={still}
              hintId={hintId}
              joltable={joltable[id]}
              lift={lift}
              onFlip={onFlip}
              onMoved={onMoved}
              onLand={onLand}
              px={px}
              py={py}
            />
          ))}

          {/* ── strip of masking tape: how to play, then how to undo ── */}
          <Plane depth={compact ? 5 : 9} z={moved ? TOP : 3} px={px} py={py}>
            <motion.div
              className="absolute font-sans"
              style={{ right: L.w - L.poster.r - (compact ? 8 : 22), top: compact ? 0 : 20, rotate: compact ? 2.5 : 5, fontWeight: 600, lineHeight: 1, filter: "drop-shadow(0 2px 2px rgba(20,14,4,.3))", transition: still ? undefined : FOLLOW }}
              initial={still ? false : { x: 120, opacity: 0 }}
              animate={go ? { x: 0, opacity: 1 } : undefined}
              transition={{ delay: 1.4, type: "spring", stiffness: 260, damping: 22 }}
            >
              <div
                className="grid place-items-center text-center"
                style={{
                  background: moved ? C.tapeOver : C.tape, // nothing under it may show through the word
                  fontSize: Math.max(compact ? 14 : 15, 14.05 / scale),
                  width: compact ? 120 : 122,
                  height: compact ? 28 : 48,
                  lineHeight: 1.15,
                  clipPath: "polygon(0 0,100% 0,98% 17%,100% 34%,98% 50%,100% 67%,98% 84%,100% 100%,0 100%,2% 84%,0 67%,2% 50%,0 34%,2% 17%)",
                }}
              >
                {moved ? <span aria-hidden className="underline decoration-2 underline-offset-2">Tidy the desk</span> : <span aria-hidden className="whitespace-pre-line">{compact ? (turned ? "Now throw one" : "Tap to flip") : "Throw things.\nTap to flip."}</span>}
              </div>
              {moved && (
                <button
                  type="button"
                  aria-label="Tidy the desk"
                  className="pointer-events-auto absolute -inset-x-1 cursor-pointer rounded-sm focus-visible:[outline-offset:-6px] focus-visible:[outline:3px_solid_#17150F]"
                  style={{ top: "50%", height: 46 / scale, marginTop: -23 / scale }}
                  onClick={() => {
                    setFlipped(null);
                    setMoved(false);
                    setTidy((n) => n + 1);
                    root.current?.focus({ preventScroll: true }); // this button is about to go
                  }}
                />
              )}
            </motion.div>
          </Plane>
        </div>
      )}
    </div>
  );
}
