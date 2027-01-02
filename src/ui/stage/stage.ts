import { useSyncExternalStore } from "react";
import { covered, lastScroll, reducedMotion } from "../scroll/page";

/*
 * How much of the window an interactive piece may fill, and a way to glide it fully into view when
 * someone starts to play. Two size observers do the watching, so nothing runs while nothing changes.
 */

export interface Room {
  /** Window height in px. On a phone, the height left while the browser's bars are showing. */
  window: number;
  /** Bottom edge of the site header and its hem, px. */
  head: number;
  /** The tallest a piece may be, px: what is left under the header, less the air above and below. */
  room: number;
  /** The window is too short to hold a piece. Lay it out at its natural height and let the page scroll. */
  natural: boolean;
}

/** Kept clear above and below a piece, px. */
export const AIR = 8;
const NATURAL_BELOW = 560;

let now: Room | null = null;
let probe: HTMLElement | null = null;
let watched: Element | null = null;
const readers = new Set<() => void>();
const sizes = new ResizeObserver(() => refresh());

function headerBottom() {
  const hem = document.querySelector("[data-hem]");
  // The hem hangs below the header's own box, and has a 1px line under it.
  if (hem) return Math.ceil(hem.getBoundingClientRect().bottom) + 1;
  return window.matchMedia("(min-width: 768px)").matches ? 81 : 71; // before the header has mounted
}

function refresh() {
  if (!probe) {
    // Measures svh, which stays put while a phone's address bar slides in and out.
    probe = document.createElement("div");
    probe.setAttribute("aria-hidden", "true");
    probe.style.cssText = "position:fixed;top:0;left:0;width:0;height:100vh;height:100svh;visibility:hidden;pointer-events:none";
    document.body.append(probe);
    sizes.observe(probe);
  }
  const hem = document.querySelector("[data-hem]");
  if (hem !== watched) {
    [watched, watched?.parentElement].forEach((n) => n && sizes.unobserve(n));
    [hem, hem?.parentElement].forEach((n) => n && sizes.observe(n));
    watched = hem;
  }
  const height = probe.offsetHeight;
  const head = headerBottom();
  if (now && now.window === height && now.head === head) return;
  now = { window: height, head, room: height - head - 2 * AIR, natural: height < NATURAL_BELOW };
  readers.forEach((tell) => tell());
}

/** The room right now, for use outside a render. */
export function readRoom(): Room {
  if (!now) refresh();
  return now!;
}

const watch = (tell: () => void) => {
  readers.add(tell);
  refresh();
  return () => void readers.delete(tell);
};

/** The room, kept up to date. Renders again only when the window's height or the header's changes. */
export const useRoom = () => useSyncExternalStore(watch, readRoom);

// ── Gliding ──────────────────────────────────────────────────

/** Pieces that have had their glide. Each gets another once a good part of it has been out of the window again. */
const spent = new WeakSet<Element>();
const gone = new IntersectionObserver(
  (entries) =>
    entries.forEach((e) => {
      if (e.intersectionRatio >= 0.8) return;
      spent.delete(e.target);
      gone.unobserve(e.target);
    }),
  { threshold: [0, 0.8] }
);
let stop = () => {};

/** How far the page must scroll to show all of `piece`, px. 0 if it shows already, or never could. */
function shortfall(piece: Element) {
  const { top, bottom, height } = piece.getBoundingClientRect();
  const head = headerBottom();
  const foot = window.innerHeight;
  if (!height || height > foot - head || (top >= head - 1 && bottom <= foot + 1)) return 0;
  const air = Math.min(AIR, (foot - head - height) / 2);
  return top < head ? top - head - air : bottom - foot + air;
}

/**
 * Call when someone starts to play. If part of `piece` is out of sight, the page glides the shortest way
 * that shows all of it. Any wheel, touch or key stops it, and it never starts while the page is moving.
 */
export function glideIntoView(piece: Element | null) {
  if (!piece || spent.has(piece) || !shortfall(piece) || (window.visualViewport?.scale ?? 1) > 1.01) return;
  stop();
  let at = window.scrollY;
  let from = at;
  let to = at;
  let begun = 0;
  let id = 0;
  const halt = () => {
    cancelAnimationFrame(id);
    if (begun) gone.observe(piece);
    ["wheel", "touchstart", "keydown"].forEach((h) => window.removeEventListener(h, hand));
    stop = () => {};
  };
  // A key the piece itself used, an arrow on its slider say, is play and not a hand on the page.
  const hand = (e: Event) => !(e.type === "keydown" && e.defaultPrevented) && halt();
  const tick = (time: number) => {
    // The page is somewhere we did not put it: the reader is scrolling. Leave them be.
    if (Math.abs(window.scrollY - at) > 2) return halt();
    if (!begun) {
      const far = shortfall(piece);
      if (!far) return halt();
      begun = time;
      from = window.scrollY;
      to = from + far;
      spent.add(piece);
    }
    const p = reducedMotion() ? 1 : Math.min(1, (time - begun) / Math.min(640, 340 + Math.abs(to - from) * 0.6));
    const eased = p < 0.5 ? 4 * p ** 3 : 1 - (2 - 2 * p) ** 3 / 2;
    window.scrollTo({ top: from + (to - from) * eased, behavior: "instant" });
    at = window.scrollY;
    if (p < 1) id = requestAnimationFrame(tick);
    else halt();
  };
  // Two frames on, so the press that asked for the glide does not stop it, and a moving page shows itself.
  id = requestAnimationFrame(() => {
    ["wheel", "touchstart", "keydown"].forEach((h) => window.addEventListener(h, hand, { passive: true }));
    id = requestAnimationFrame(tick);
  });
  stop = halt;
}

// ── Settling, by touch ───────────────────────────────────────

const PIECES = "[data-case-stage], #projects [data-fit], #about .drawn, #thinking .drawn, [data-body-sheet]";
/** The page has to be still this long after the finger is gone, ms. */
const STILL = 140;
/** Only a piece that nearly fits already is moved, px and part of it in sight. */
const NEAR = 130;
const MOST = 0.65;
/** Faster than this, px/s, the reader is on the way somewhere else. */
const FLING = 1500;

/**
 * On a touch screen a piece that stops just short of fitting under the header slides the last bit by itself,
 * once for each visit. A finger on the screen stops it, and it never starts while one is there.
 */
export function startSettle() {
  const settled = new WeakSet<Element>();
  const away = new IntersectionObserver((entries) => entries.forEach((e) => !e.isIntersecting && settled.delete(e.target)));
  let fingers = 0;
  let timer = 0;
  let speed = 0;
  let y = 0;
  let at = 0;
  let began = 0;

  const look = () => {
    if (fingers || covered() || reducedMotion()) return;
    const rest = performance.now() - lastScroll();
    if (rest < STILL) return void (timer = window.setTimeout(look, STILL - rest + 10));
    // A tap is not a scroll, and a fling was meant for another place.
    if (speed > FLING || lastScroll() < began) return;
    const head = headerBottom();
    const foot = window.innerHeight;
    for (const piece of document.querySelectorAll<HTMLElement>(PIECES)) {
      const { top, bottom, height } = piece.getBoundingClientRect();
      if (!height || settled.has(piece)) continue;
      const seen = (Math.min(bottom, foot) - Math.max(top, head)) / height;
      const far = shortfall(piece);
      if (seen < MOST || !far || Math.abs(far) > NEAR) continue;
      settled.add(piece);
      away.observe(piece);
      spent.delete(piece);
      return glideIntoView(piece);
    }
  };
  const down = (e: TouchEvent) => {
    fingers = e.touches.length;
    clearTimeout(timer);
    stop();
    y = e.touches[0].clientY;
    at = e.timeStamp;
    began = performance.now();
    speed = 0;
  };
  const move = (e: TouchEvent) => {
    const dt = e.timeStamp - at;
    if (dt < 8) return;
    speed = (Math.abs(e.touches[0].clientY - y) / dt) * 1000;
    y = e.touches[0].clientY;
    at = e.timeStamp;
  };
  const up = (e: TouchEvent) => {
    fingers = e.touches.length;
    // A finger that rested before it left did not fling.
    if (e.timeStamp - at > 90) speed = 0;
    clearTimeout(timer);
    if (!fingers) timer = window.setTimeout(look, STILL);
  };
  const on: [string, (e: TouchEvent) => void][] = [["touchstart", down], ["touchmove", move], ["touchend", up], ["touchcancel", up]];
  on.forEach(([name, cb]) => window.addEventListener(name, cb as EventListener, { passive: true }));
  return () => {
    clearTimeout(timer);
    away.disconnect();
    on.forEach(([name, cb]) => window.removeEventListener(name, cb as EventListener));
  };
}
