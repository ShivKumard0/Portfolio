/**
 * The blank ball from the landing page. Yours next picks it up, the page cuts to Contact with the ball still
 * in the same place in the window, and it is tossed on to the card, where it opens into the letter.
 */
import { rng } from "../../ui/weave";
import { jump } from "../../ui/scroll/page";
import { KEEP, onRevive } from "../../ui/revive";
import { bakeBall } from "../hero/PocketPaper";
import { clamp, easeOut, lerp } from "../hero/PocketGeometry";
import { edge } from "./creases";
import { Box, Layout, ease, span } from "./layout";

const PICK = 100;
const TOSS = 640;
/** The ball flattens as it hits the card, then the paper opens. */
const SQUASH = 60;
const OPEN = 350;
/** The cloths behind him move only once the paper is mostly open. One thing at a time. */
const CLOTHS = 240;
/** Picked up longer ago than this, the moment has passed. */
const STALE = 1200;
const GROWN = 1.08;
/** How far it is lifted off the counter, px. */
const LIFTED = 7;
/** How large PocketShow paints a ball at rest. */
const AT_REST = 0.92;
/** How much nearer to you it is at the top of the throw. */
const SWELL = 0.35;

export type By = "mouse" | "touch" | "keys";
export interface Tossed {
  art: HTMLCanvasElement;
  shade: HTMLElement;
  /** Its centre in the window, px, and how it lies. */
  x: number;
  y: number;
  rot: number;
  /** Width of the paper at scale 1. */
  size: number;
  by: By;
}
interface Catcher {
  /** The letter is on the card and still blank. */
  ready: () => boolean;
  take: (t: Tossed) => boolean;
}

let catcher: Catcher | null = null;
export function catchBall(c: Catcher) {
  catcher = c;
  return () => void (catcher === c && (catcher = null));
}
export const wanted = () => !!catcher?.ready();

/* ── the second half of a double press ─────────────────────── */

let calmUntil = 0;
let calming = 0;
const CALMED = ["mousedown", "click", "dblclick"] as const;
const swallow = (e: MouseEvent) => {
  // A click with no count came from the keyboard.
  if (e.timeStamp > calmUntil || (e.type === "click" && !e.detail)) return;
  e.preventDefault();
  e.stopPropagation();
};
/** The page cuts under the finger, so the rest of a double press would land on whatever is there now. */
export function calm(pressed: number) {
  calmUntil = pressed + 550;
  if (!calming) CALMED.forEach((h) => window.addEventListener(h, swallow, true));
  clearTimeout(calming);
  // Long after, because a slow phone hands over its taps late. What counts is when they were made.
  calming = window.setTimeout(() => {
    calming = 0;
    CALMED.forEach((h) => window.removeEventListener(h, swallow, true));
  }, 2000);
}

/* ── picking it up ─────────────────────────────────────────── */

let baked: { w: number; art: HTMLCanvasElement } | null = null;
let hearing = false;
/** The ball PocketShow paints, from the same seed, sharp enough to come closer. Drawn on the first sign of a press. */
export function readyBall(w: number) {
  if (baked?.w === w) return baked.art;
  // After a graphics reset the waiting ball is empty. The next press bakes a new one.
  if (!hearing) onRevive(() => (baked = null));
  hearing = true;
  const d = w * 0.86;
  const ratio = Math.min(2.6 * Math.min(2, window.devicePixelRatio || 1), 440 / d);
  const empty = { rgb: [228, 226, 217] as [number, number, number], lines: [], linesPhone: [], print: "none" as const };
  const art = bakeBall(empty, d, 15, [], 77, ratio, 0.27);
  baked = { w, art };
  return art;
}

/** Takes the painted ball off the counter. Its shadow stays. Returns the way to put it back. */
function takeOff(c: HTMLCanvasElement, art: HTMLCanvasElement, x: number, y: number, rot: number, size: number) {
  const ctx = c.getContext("2d");
  const k = c.width / c.clientWidth;
  const copy = document.createElement("canvas");
  const side = (copy.width = copy.height = Math.ceil(size * 1.5 * k));
  const [left, top] = [Math.round(x * k - side / 2), Math.round(y * k - side / 2)];
  if (!ctx || !side) return () => {};
  copy.getContext("2d", KEEP)?.drawImage(c, -left, -top);
  ctx.save();
  ctx.setTransform(k, 0, 0, k, x * k, y * k);
  ctx.rotate((rot * Math.PI) / 180);
  ctx.globalCompositeOperation = "destination-out";
  ctx.drawImage(art, -size / 2, -size / 2, size, size);
  ctx.restore();
  const was = c.width;
  return () => {
    if (c.width !== was) return;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(left, top, side, side);
    ctx.drawImage(copy, left, top);
    ctx.restore();
  };
}

const place = (x: number, y: number, sx: number, sy: number, rot: number) =>
  `translate(${x.toFixed(2)}px,${y.toFixed(2)}px) scale(${sx.toFixed(4)},${sy.toFixed(4)}) rotate(${rot.toFixed(2)}deg)`;

/** The shadow never turns with the ball. `up` is how high the ball is, 0 on the card and 1 at the top of the throw. */
function shadow(x: number, y: number, size: number, s: number, up: number) {
  const wide = s * lerp(1, 1.24, up);
  return { transform: place(x, y + size * s * 0.05 + lerp(4, 26, up), wide, wide * 0.96, 0), opacity: lerp(0.42, 0.18, up) };
}
/** In the hand, just off the counter. */
const LOW = 0.2;

let lifting = false;
/** `x` and `y` are the centre of the painted ball inside `host`, `w` is the width of its sheet, `painted` is where it is painted. */
export function lift(
  host: HTMLElement,
  { x, y, rot, w, by, painted }: { x: number; y: number; rot: number; w: number; by: By; painted: HTMLCanvasElement }
) {
  if (lifting) return;
  lifting = true;
  const art = readyBall(w);
  baked = null;
  const size = w * 0.86 * AT_REST;
  const shade = document.createElement("i");
  for (const [el, name] of [[shade, "end-ball-shade"], [art, "end-ball"]] as const) {
    el.setAttribute("aria-hidden", "true");
    el.setAttribute("class", name);
    Object.assign(el.style, { width: `${size}px`, height: `${size}px`, left: `${-size / 2}px`, top: `${-size / 2}px` });
  }
  const up = y - LIFTED;
  const held = place(x, up, GROWN, GROWN, rot);
  const under = shadow(x, up, size, GROWN, LOW);
  art.style.transform = held;
  Object.assign(shade.style, { transform: under.transform, opacity: `${under.opacity}` });
  const putBack = takeOff(painted, art, x, y, rot, size);
  host.append(shade, art);
  const how = { duration: PICK, easing: "ease-out" };
  art.animate([{ transform: place(x, y, 1, 1, rot) }, { transform: held }], how);
  shade.animate([{ ...shadow(x, y, size, 1, 0), opacity: 0 }, under], how);
  const begun = performance.now();
  setTimeout(() => {
    lifting = false;
    const r = host.getBoundingClientRect();
    if (!jump("contact")) location.hash = "#contact";
    putBack();
    // The page has already moved, so the ball changes pages and keeps its place in the same frame.
    const t = { art, shade, x: r.left + x, y: r.top + up, rot, size, by };
    if (performance.now() - begun > STALE || !catcher?.take(t)) [art, shade].forEach((el) => el.remove());
  }, PICK);
}

/* ── the toss ──────────────────────────────────────────────── */

interface Pt { x: number; y: number }
interface Way {
  from: Pt;
  s0: number;
  /** When it leaves the hand, when it is at the top, and how high both are. Times are parts of the toss. */
  go: number;
  goY: number;
  top: number;
  topY: number;
  /** How fast the hand is rising as it lets go. */
  speed: number;
}

/** How far the hand may swing down before it throws, px. */
const DIP = 42;

/** Steady through the air: quick away from the hand, and hardly slower over the card. */
function across(u: number) {
  const gone = (a: number) => {
    const start = Math.min(a, 0.12);
    const last = Math.max(0, a - 0.85);
    return a - (0.12 * start - start ** 2 / 2) * 5 - (last ** 2 / 2) * 3.4;
  };
  return gone(u) / gone(1);
}
function when(k: number) {
  let [a, b] = [0, 1];
  for (let i = 0; i < 20; i++) {
    const m = (a + b) / 2;
    if (across(m) < k) a = m;
    else b = m;
  }
  return a;
}

/** One throw. Up to the top and down again is a true fall, so the last stretch down is the fastest. */
function throwBall(from: Pt, to: Pt, s0: number, go: number, goY: number, topY: number): Way {
  const q = Math.sqrt(Math.max(0, goY - topY) / Math.max(1, to.y - topY));
  const top = (go + q) / (1 + q);
  const rise = from.y - goY;
  let speed = (2 * (goY - topY) * go) / Math.max(0.01, top - go);
  while (speed > 2 * rise && (speed - 2 * rise) ** 2 > 4 * DIP * (speed - rise)) speed *= 0.96;
  return { from, s0, go, goY, top, topY, speed };
}

function along(w: Way, to: Pt, s1: number, u: number) {
  const x = lerp(w.from.x, to.x, across(u));
  let y: number;
  let up = 0;
  if (u < w.go) {
    // The hand swings it low past him, and is moving just as fast as the ball when it lets go.
    const v = u / w.go;
    const rise = w.from.y - w.goY;
    y = w.from.y - (2 * rise - w.speed) * v - (w.speed - rise) * v * v;
  } else {
    const t = u < w.top ? (w.top - u) / (w.top - w.go) : (u - w.top) / (1 - w.top);
    up = 1 - t * t;
    y = lerp(w.topY, u < w.top ? w.goY : to.y, t * t);
  }
  const near = w.top ? span(u, w.go * 0.7, w.top) : 1;
  const s = lerp(w.s0, s1, near * near * (3 - 2 * near)) * (1 + SWELL * up);
  return { x, y, s, up, high: u < w.top ? lerp(LOW, 1, up) : up };
}

const hits = (x: number, y: number, r: number, b: Box) =>
  Math.hypot(x - clamp(x, b.x, b.x + b.w), y - clamp(y, b.y, b.y + b.h)) < r;

/** A way to the letter that keeps the ball and its shadow off his face, and on a phone below the top of the card. */
function path(from: Pt, to: Pt, size: number, s1: number, g: Layout): Way {
  const clear = (w: Way) => {
    for (let i = 0; i <= 40; i++) {
      const { x, y, s, high } = along(w, to, s1, i / 40);
      const r = (size / 2) * s;
      if (g.phone ? y - r < g.card.y + 2 : hits(x, y, r + 8, g.face) || hits(x, y + lerp(4, 26, high), r * 1.3, g.face)) return false;
      if (y + r > g.stage + 20) return false;
    }
    return true;
  };
  const big = (size / 2) * s1 * (1 + SWELL);
  if (g.phone) {
    for (const over of [34, 24, 14]) {
      const topY = Math.max(to.y - over, g.card.y + 4 + big);
      if (from.y < topY + 12 || topY > to.y - 8) continue;
      const w = throwBall(from, to, GROWN, 0, from.y, topY);
      if (clear(w)) return w;
    }
    // The landing page was scrolled. In from the side, at the height of the card.
    return throwBall({ x: -big, y: to.y + 4 }, to, s1 * 0.9, 0, to.y + 4, Math.max(to.y - 14, g.card.y + 4 + big));
  }
  const r = (size / 2) * 1.2;
  const chin = g.face.y + g.face.h;
  for (const over of [62, 48, 34])
    for (const more of [0, 14, 28, 42, 60]) {
      const go = when((from.x - (g.face.x - 12 - r)) / (from.x - to.x));
      const goY = Math.max(chin + 12 + r + more, to.y - over + 30);
      if (!(go > 0.05 && go < 0.8) || goY > from.y) continue;
      const w = throwBall(from, to, GROWN, go, goY, to.y - over);
      if (clear(w)) return w;
    }
  // The landing page was scrolled, and from there it would cross his face. Straight down the letter's own column.
  return { from: { x: to.x, y: -big }, s0: s1, go: 0, goY: -big, top: 0, topY: -big, speed: 0 };
}

interface Landing {
  root: HTMLElement;
  /** The letter, as it stands on the card. */
  paper: HTMLElement;
  g: Layout;
  /** The paper is mostly open. */
  landed: () => void;
  /** The letter is open. `by` is what the visitor did, if that is what ended it. */
  done: (by?: Event) => void;
}
const HANDS = ["keydown", "pointerdown", "touchstart", "wheel", "resize", "popstate"] as const;

/** Returns the way to end it at once, or null when there is no place to land. */
export function toss(t: Tossed, { root, paper, g, landed, done }: Landing) {
  const o = root.getBoundingClientRect();
  const r = paper.getBoundingClientRect();
  const middle = r.top + r.height / 2;
  if (!r.width || !r.height || middle < 0 || middle > window.innerHeight) return null;

  const { art, shade, size } = t;
  const to = { x: r.left - o.left + r.width / 2, y: middle - o.top };
  const s1 = (r.height * 0.66) / size;
  const way = path({ x: t.x - o.left, y: t.y - o.top }, to, size, s1, g);
  // A whole turn, so it lands the way it lay on the counter, lit from above like the letter.
  const rest = t.rot + (way.from.x > to.x ? -360 : 360);
  const frames: Keyframe[] = [];
  const shades: Keyframe[] = [];
  for (let i = 0; i <= 48; i++) {
    const at = along(way, to, s1, i / 48);
    frames.push({ transform: place(at.x, at.y, at.s, at.s, lerp(t.rot, rest, i / 48)) });
    shades.push(shadow(at.x, at.y, size, at.s, at.high));
  }

  root.dataset.flight = "air";
  root.append(shade, art);
  // The browser can run these without the page's own thread, so nothing that loads can hold them up.
  const fly = { duration: TOSS, fill: "forwards" } as const;
  const running = [art.animate(frames, fly), shade.animate(shades, fly)];
  const extra: HTMLElement[] = [shade, art];
  let cloths = 0;

  let over = false;
  const end = (by?: Event) => {
    if (over) return;
    // Enter held down on the link is still the press that began it, and so is the second half of a double press.
    if (by instanceof KeyboardEvent && by.repeat) return;
    if (by && /^(pointerdown|touchstart)$/.test(by.type) && by.timeStamp < calmUntil) return;
    over = true;
    clearTimeout(cloths);
    HANDS.forEach((h) => window.removeEventListener(h, end, true));
    document.removeEventListener("visibilitychange", end);
    running.forEach((a) => ((a.onfinish = null), a.cancel()));
    extra.forEach((el) => el.remove());
    delete root.dataset.flight;
    done(by);
  };
  HANDS.forEach((h) => window.addEventListener(h, end, { capture: true, passive: true }));
  document.addEventListener("visibilitychange", end);

  running[0].onfinish = () => {
    root.dataset.flight = "open";
    cloths = window.setTimeout(landed, CLOTHS);
    shade.remove();
    const slot = paper.parentElement!;
    const { width: w, height: h } = r;
    const ball = size * s1;

    // What it lands on: one soft shadow spreads from under it and is gone.
    const thud = document.createElement("i");
    thud.setAttribute("aria-hidden", "true");
    thud.className = "end-ball-shade";
    Object.assign(thud.style, { width: `${size}px`, height: `${size}px`, left: `${-size / 2}px`, top: `${-size / 2}px`, zIndex: "0" });
    slot.prepend(thud);
    // The flaps lean away from the light until they lie down.
    const flaps = ["sides", "ends"].map((which) => {
      const el = document.createElement("i");
      el.className = "end-flaps";
      el.dataset.which = which;
      return el;
    });
    (paper.querySelector(".end-leaf > i") ?? paper).append(...flaps);
    extra.push(thud, ...flaps);

    const open = { duration: OPEN, delay: SQUASH, fill: "backwards" } as const;
    const opening = paper.animate(unfold(w, h, ball), open);
    const creases = paper.querySelector(".end-leaf .end-creases");
    running.push(
      opening,
      thud.animate(
        [shadow(w / 2, h / 2, size, s1, 0), { ...shadow(w / 2, h / 2 + 4, size, s1 * 1.5, 0), opacity: 0 }],
        { duration: 190, easing: "ease-out", fill: "forwards" }
      ),
      art.animate(
        [
          { transform: place(to.x, to.y, s1, s1, rest), opacity: 1, easing: "ease-out" },
          { transform: place(to.x, to.y, s1 * 1.12, s1 * 0.86, rest), opacity: 1, offset: 0.58 },
          { transform: place(to.x, to.y, s1 * 1.34, s1 * 0.92, rest), opacity: 0 },
        ],
        { duration: SQUASH + 44, fill: "forwards" }
      ),
      ...flaps.map((el, i) => el.animate([{ opacity: 1 }, { opacity: 1, offset: 0.1 + i * 0.16 }, { opacity: 0, offset: 0.66 + i * 0.2 }, { opacity: 0 }], open)),
      // The words are read on an open sheet, not round the edge of a ball.
      ...[...paper.querySelectorAll(".end-row")].map((row) =>
        row.animate([{ opacity: 0 }, { opacity: 0, offset: 0.58 }, { opacity: 1 }], open)
      )
    );
    if (creases) running.push(creases.animate([{ opacity: 1 }, { opacity: getComputedStyle(creases).opacity }], open));
    opening.onfinish = () => end();
  };
  return end;
}

/**
 * The letter as it opens. It starts as small and as round as the ball, with all its creases pressed together.
 * Both sides go out first and the top and bottom follow, each a hair too far and back.
 */
function unfold(w: number, h: number, ball: number) {
  const r = rng(8);
  const rays = edge().map(({ x, y }) => {
    const a = Math.atan2(y - 0.5, x - 0.5);
    return { x, y, c: Math.cos(a), s: Math.sin(a), rough: 0.84 + r() * 0.16, late: r() * 0.16 };
  });
  // It gives slowly at first, so the ball is gone before the sheet is much larger than it.
  const give = (t: number) => (ease(t) + easeOut(t)) / 2;
  const spring = (from: number, t: number) => (t < 0.7 ? lerp(from, 1.02, give(t / 0.7)) : lerp(1.02, 1, ease((t - 0.7) / 0.3)));
  return Array.from({ length: 21 }, (_, i) => {
    const t = i / 20;
    const sx = spring((ball * 0.96) / w, span(t, 0, 0.8));
    const sy = spring((ball * 0.8) / h, span(t, 60 / OPEN, 1));
    const points = rays.map((q) => {
      const e = ease(span(t, q.late * 0.6, 0.62 + q.late));
      // A little past the edge, so the shadow under the sheet comes out with it.
      const [ox, oy] = [q.x === 0 ? -22 : q.x === 1 ? 22 : 0, q.y === 0 ? -22 : q.y === 1 ? 22 : 0];
      const px = lerp(w / 2 + (q.c * w * q.rough) / 2, q.x * w + ox, e);
      const py = lerp(h / 2 + (q.s * h * q.rough) / 2, q.y * h + oy, e);
      return `${px.toFixed(1)}px ${py.toFixed(1)}px`;
    });
    return { clipPath: `polygon(${points.join(",")})`, transform: `scale(${sx.toFixed(4)},${sy.toFixed(4)})` };
  });
}
