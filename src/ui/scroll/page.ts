import { ComponentType, useSyncExternalStore } from "react";
import { caseStudies, projects, research, skillGroups, timeline } from "../../data/content";
import { DYE, Dye } from "../weave";
import { cutTo, dropCut, readyCut } from "./cut";

/*
 * The page as one list of stops. The joins, the hem, the menu and the palette all read it from here,
 * and there is one scroll listener for all of them.
 */

const COTTON = "#f1f3fa";
const LAC = "#5c1230";

export interface Stop {
  id: string;
  name: string;
  /** One line that says what is there. Always words the page already uses. */
  line: string;
  /** The colours its patch is woven in on the hem and in the menu. */
  ground: string;
  dyes: Dye[];
}

const cs = (id: string) => caseStudies.find((c) => c.id === id)!;
const sentence = (s: string) => s[0].toUpperCase() + s.slice(1);
const SHOWN = 3;

export const STOPS: Stop[] = [
  { id: "top", name: "Start", line: "Give me the mess. I'll hand you the product.", ground: DYE.indigo, dyes: ["turmeric"] },
  { id: "work", name: "Work", line: "Problems I solved", ground: COTTON, dyes: ["sky"] },
  { id: "case-sel", name: "SEL", line: cs("sel").result, ground: DYE.indigo, dyes: ["lac"] },
  { id: "case-lnt", name: "L&T", line: cs("lnt").result, ground: COTTON, dyes: ["madder"] },
  { id: "case-onc", name: "ONC", line: sentence(cs("onc").impact[2].detail), ground: DYE.indigo, dyes: ["leaf"] },
  { id: "case-cittaa", name: "CITTAA", line: cs("cittaa").result, ground: COTTON, dyes: ["sky"] },
  { id: "about", name: "About", line: "I write the spec, then build the first version.", ground: DYE.indigo, dyes: ["turmeric"] },
  { id: "thinking", name: "How I decide", line: "You be the PM.", ground: COTTON, dyes: ["madder"] },
  {
    id: "projects",
    name: "Projects",
    line: `${projects.slice(0, SHOWN).map((p) => p.name).join(", ")} and ${projects.length - SHOWN} more`,
    ground: COTTON,
    dyes: ["lac"],
  },
  { id: "research", name: "Research", line: research.patent, ground: DYE.indigo, dyes: ["sky"] },
  { id: "journey", name: "Journey", line: `${timeline[0].title}, ${timeline[0].org}`, ground: COTTON, dyes: ["leaf"] },
  { id: "gallery", name: "Events", line: "HackNight '25, RASCADE, IEEE RAS", ground: LAC, dyes: ["turmeric"] },
  { id: "skills", name: "Skills", line: skillGroups.map((g) => g.title).join(", "), ground: COTTON, dyes: ["sky"] },
  { id: "faq", name: "Questions", line: "The move to product", ground: COTTON, dyes: ["madder"] },
  { id: "contact", name: "Contact", line: "Send me the mess.", ground: DYE.indigo, dyes: ["lac", "sky", "leaf", "madder"] },
];

/** A sheet or a large photo lies over the page. Whatever moves behind it may wait. */
export function covered() {
  // Asked many times a second: a live list costs nothing, where a search would walk the whole page each time.
  for (const d of sheets) if (d.open) return true;
  return palette;
}
const sheets = document.getElementsByTagName("dialog");
let palette = false;
/** The command palette is not a <dialog>, so it says itself when it lies over the page. */
export const cover = (on: boolean) => void (palette = on);
export const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export interface Page {
  /** Scroll position and window height, px. */
  y: number;
  vh: number;
  /** Document height, px. */
  height: number;
  /** Top of each stop from the top of the document, px, in the order of STOPS. */
  tops: number[];
  /** Where the reader is, 0 to 1 of the document height. */
  at: number;
  /** Index into STOPS. */
  current: number;
}

const page: Page = { y: 0, vh: 0, height: 1, tops: STOPS.map(() => 0), at: 0, current: 0 };
const scrollers = new Set<(p: Page) => void>();
const measurers = new Set<(p: Page) => void>();
const watchers = new Set<() => void>();
const LINE = 0.4;
let started = false;
let observed: HTMLElement | null = null;
const sizes = new ResizeObserver(() => measure());
let frame = 0;
let moved = -1e4;
/** When the page last scrolled, on the clock of performance.now(). */
export const lastScroll = () => moved;

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));

function update() {
  const { vh, height, tops } = page;
  const y = (page.y = Math.max(0, window.scrollY));
  // The reading line sits 40% down the window. It eases in over the first screen and out over the last,
  // so the hem starts empty, ends full, and changes block at the moment the menu changes name.
  const lead = LINE * clamp(y / vh) + (1 - LINE) * clamp((y - (height - 2 * vh)) / vh);
  const reading = y + vh * lead;
  page.at = clamp(reading / height);
  let current = 0;
  tops.forEach((top, i) => {
    if (top <= reading + 1) current = i;
  });
  const changed = current !== page.current;
  page.current = current;
  scrollers.forEach((cb) => cb(page));
  if (changed) watchers.forEach((cb) => cb());
}

function measure() {
  const y = window.scrollY;
  page.vh = document.documentElement.clientHeight;
  page.height = Math.max(page.vh, document.documentElement.scrollHeight);
  let last = 0;
  page.tops = STOPS.map(({ id }) => {
    const el = document.getElementById(id);
    if (el) last = el.getBoundingClientRect().top + y;
    return last;
  });
  measurers.forEach((cb) => cb(page));
  update();
}

function start() {
  const main = document.getElementById("main");
  if (!main) return;
  if (main !== observed) {
    sizes.disconnect();
    sizes.observe(main);
    observed = main;
  }
  if (started) return;
  started = true;
  const onScroll = () => {
    moved = performance.now();
    if (!frame)
      frame = requestAnimationFrame(() => {
        frame = 0;
        update();
      });
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", measure);
  // The rupee sign is in a file of its own, one for each weight, and the browser asks for it when the first price is built:
  // in the middle of a scroll, and then every word of the page is set again. So it comes with the other letters.
  // Asked for by a letter that is in that file only: the rupee itself would bring the large Devanagari file too.
  for (const weight of [500, 600, 700]) document.fonts?.load(`${weight} 18px Mukta`, "\u0100").catch(() => {});
  document.fonts?.ready.then(measure);
  document.addEventListener("click", onLink);
  (["pointerover", "pointerdown", "focusin"] as const).forEach((h) => document.addEventListener(h, onHint, { passive: true }));
  window.addEventListener("popstate", onBack);
  window.addEventListener("pagehide", keepPlace);
  measure();
  openAtHash();
}

/** Runs `cb` now and then at most once a frame while the page scrolls. Returns the way to stop. */
export function onPageScroll(cb: (p: Page) => void) {
  scrollers.add(cb);
  start();
  cb(page);
  return () => void scrollers.delete(cb);
}

/** Runs `cb` now and each time the page's layout changes, always before the scroll callbacks. */
export function onPageMeasure(cb: (p: Page) => void) {
  measurers.add(cb);
  start();
  cb(page);
  return () => void measurers.delete(cb);
}

const watch = (cb: () => void) => {
  watchers.add(cb);
  start();
  return () => void watchers.delete(cb);
};
const snapshot = () => page.current;

/** Where a stop's block starts and ends on the hem, as parts of its width. */
export function blockOf(i: number): [number, number] {
  const { tops, height } = page;
  return [i ? tops[i] / height : 0, i + 1 < STOPS.length ? tops[i + 1] / height : 1];
}

/** The stop the reader is at. Re-renders only when that changes. */
export function usePage() {
  return { current: STOPS[useSyncExternalStore(watch, snapshot)] };
}

// ── Jumping ──────────────────────────────────────────────────

const HANDS = ["wheel", "touchstart", "pointerdown", "keydown"] as const;
let stopWatching = () => {};
let landing: HTMLElement | null = null;
/** What was pressed for each jump, so that Back can give the keyboard its place again. The entry keeps the number. */
const pressed: HTMLElement[] = [];

/** Where a jump to a section comes to rest. */
function placeOf(id: string) {
  const section = document.getElementById(id);
  if (!section) return null;
  // In a low window the heading over the cases would push half of the first one out of sight, so there the case itself is the place.
  const low = id === "work" && window.innerWidth >= 1024 && window.innerHeight <= 860;
  const place = (low && document.getElementById("case-sel")) || section;
  return { place, title: () => place.querySelector<HTMLElement>(low ? "h3" : "h1, h2, h3") };
}

/** Follows a landing for a moment. If something above it loads and pushes it away, puts it back. */
function holdLanding(goal: () => number, span = 600, times = 1) {
  stopWatching();
  let aim = goal();
  let last = -1;
  let still = 0;
  let landed = 0;
  let id = 0;
  const begun = performance.now();
  const stop = () => {
    cancelAnimationFrame(id);
    HANDS.forEach((h) => window.removeEventListener(h, stop));
    stopWatching = () => {};
  };
  const tick = (now: number) => {
    if (!landed) {
      still = window.scrollY === last ? still + 1 : 0;
      last = window.scrollY;
      if (still > 5 || now - begun > 2000) landed = now;
    } else if (now - landed > span) return stop();
    if (landed && Math.abs(goal() - window.scrollY) > 8) {
      // Landed well, and the section has not moved since, so the reader has: a scrollbar drag, say. Leave them be.
      if (landed !== now && Math.abs(goal() - aim) <= 8) return stop();
      aim = goal();
      window.scrollTo({ top: aim, behavior: "instant" });
      if (!--times) return stop();
    }
    id = requestAnimationFrame(tick);
  };
  // A frame late, or the very key press that asked for the jump would count as the reader taking over.
  id = requestAnimationFrame((now) => {
    HANDS.forEach((h) => window.addEventListener(h, stop, { passive: true }));
    tick(now);
  });
  stopWatching = stop;
}

const goalOf = (target: HTMLElement, air = 0) => () => {
  const root = document.documentElement;
  const pad = parseFloat(getComputedStyle(root).scrollPaddingTop) || 0;
  const top = target.getBoundingClientRect().top + window.scrollY - pad - air;
  return Math.round(clamp(top, 0, root.scrollHeight - root.clientHeight));
};

/** Tells the pieces that load late (Near.tsx) that the reader is on the way to this section. */
const callAhead = (id: string) => window.dispatchEvent(new CustomEvent("near", { detail: id }));

/** The first sign that a link will be pressed: its section's late pieces are fetched, so they are here on landing. */
function onHint(e: Event) {
  const link = (e.target as Element | null)?.closest?.('a[href^="#"]');
  if (!link) return;
  window.dispatchEvent(new CustomEvent("near-soon", { detail: link.getAttribute("href")!.slice(1) }));
  readyCut();
}

const PLACE = "place";
/** Written down as the page goes, for a reload or a way back to it. */
function keepPlace() {
  try {
    sessionStorage.setItem(PLACE, JSON.stringify({ y: window.scrollY, at: location.pathname }));
  } catch {
    // No storage here: the page then opens at the top.
  }
}
/** After a reload the reader is where they were. The browser tries by itself, but before React has made the page tall enough. */
function stayPut() {
  let y = 0;
  try {
    const kept = JSON.parse(sessionStorage.getItem(PLACE) ?? "null");
    if (kept?.at === location.pathname) y = Number(kept.y) || 0;
  } catch {
    return;
  }
  if (y < 1) return;
  const root = document.documentElement;
  const goal = () => Math.min(y, root.scrollHeight - root.clientHeight);
  window.scrollTo({ top: goal(), behavior: "instant" });
  holdLanding(goal, 600, 3);
}

/** A shared link such as /#contact. The browser looks for the section before React has made it. */
function openAtHash() {
  const [visit] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
  if (visit && visit.type !== "navigate") return stayPut();
  const id = location.hash.slice(1);
  const target = placeOf(id)?.place;
  if (!target) return;
  callAhead(target.id);
  const goal = goalOf(target);
  window.scrollTo({ top: goal(), behavior: "instant" });
  holdLanding(goal, 2500, 6);
}

/**
 * Takes the reader to a section. Near ones scroll, far ones cut, and focus follows to the heading.
 * `heading` aims at one h3 inside the section by its text. `replace` takes over the history entry we are
 * on, when that one is only what was left of something open over the page. `cut` draws a cloth across the
 * window on a long way (cut.ts). `from` is what was pressed.
 */
export function jump(id: string, { heading, replace, cut, from }: { heading?: string; replace?: boolean; cut?: boolean; from?: HTMLElement } = {}) {
  const found = placeOf(id);
  if (!found) return false;
  const section = found.place;
  callAhead(section.id);
  const inner =
    heading && [...section.querySelectorAll<HTMLElement>("h3")].find((h) => h.textContent?.trim() === heading);
  const target = inner || section;
  // Leaves a little air above a heading; a section brings its own.
  const air = inner ? 32 : 0;
  const goal = goalOf(target, air);

  // Left on the old entry before the move, so Back returns to this spot. The browser's own memory
  // of it is not reliable once an entry has a hash.
  if (replace) history.replaceState(null, "", `#${id}`);
  else if (location.hash !== `#${id}`) {
    history.replaceState({ ...history.state, y: window.scrollY, pressed: from ? pressed.push(from) - 1 : undefined }, "");
    history.pushState(null, "", `#${id}`);
  }
  const far = Math.abs(goal() - window.scrollY) > 1.5 * window.innerHeight;
  const land = () => {
    // "auto" takes smooth or not from index.css, which honours reduced motion.
    window.scrollTo({ top: goal(), behavior: far ? "instant" : "auto" });
    // Two frames on, because the palette gives focus back to where it was as it closes.
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        const title = inner || found.title();
        if (!title) return;
        landing = title;
        title.tabIndex = -1;
        title.focus({ preventScroll: true });
      })
    );
    holdLanding(goal);
  };
  // The cloth has the name that was pressed, and the colour of the place where the reader comes out.
  const named = STOPS.find((s) => s.id === id);
  const stop = named && { ...named, ground: (STOPS.find((s) => s.id === section.id) ?? named).ground };
  stopWatching();
  if (cut && far && stop && !reducedMotion()) cutTo(stop, goal() > window.scrollY, section, land);
  else {
    dropCut();
    land();
  }
  return true;
}

function onLink(e: MouseEvent) {
  if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const link = (e.target as Element | null)?.closest?.<HTMLAnchorElement>('a[href^="#"]');
  const id = link?.getAttribute("href")?.slice(1);
  if (id && jump(id, { cut: true, from: link! })) e.preventDefault();
}

/** Back and Forward cut to the old place. Left alone, the browser would smooth-scroll the whole page to it. */
function onBack(e: PopStateEvent) {
  const state = e.state as { y?: number; over?: number; plain?: string; pressed?: number } | null;
  dropCut();
  const depth = state?.over ?? 0;
  if (depth > overs.length) {
    // Forward, on to something that was open here and is not any more. Only the page is left.
    history.replaceState({ y: state?.y }, "", state?.plain);
  }
  while (overs.length > depth) overs.pop()!();
  stopWatching();
  if (landing && document.activeElement === landing) landing.blur();
  const root = document.documentElement;
  root.style.scrollBehavior = "auto";
  const y = state?.y;
  const place = () => y !== undefined && window.scrollTo({ top: y, behavior: "instant" });
  place();
  requestAnimationFrame(() => {
    place();
    requestAnimationFrame(() => (root.style.scrollBehavior = ""));
    if (state?.pressed === undefined || overs.length) return;
    // A row of Jump to is gone by now. The button that opens it stands in for it.
    const was = pressed[state.pressed];
    const there = was?.isConnected && was.offsetParent ? was : document.querySelector<HTMLElement>("header button[aria-expanded]");
    there?.focus({ preventScroll: true });
  });
}

// ── Things that open over the page ───────────────────────────

/** How to close each thing that is open over the page, the top one last. */
const overs: (() => void)[] = [];

/**
 * Call as something opens over the page: a sheet, a large photo. Back then closes it, and the page stays
 * where it is. `close` only takes it off the screen; it is called once, whichever way the thing is closed.
 * `hash` is the address it has while it is open, such as "#short".
 *
 * `leave` is for its own Close button, Esc and a press outside. `leaveTo` closes it and goes to a section,
 * and Back from there leads to where the reader was, not to the thing again.
 */
export function openOver(close: () => void, hash?: string) {
  const plain = location.href;
  const y = window.scrollY;
  let leaving = false;
  const shut = () => close();
  history.replaceState({ ...history.state, y }, "");
  overs.push(shut);
  history.pushState({ over: overs.length, plain, y }, "", hash ?? plain);
  return {
    leave() {
      if (leaving || !overs.includes(shut)) return;
      leaving = true;
      history.back();
    },
    leaveTo(id: string) {
      if (leaving || !overs.includes(shut)) return;
      leaving = true;
      history.replaceState({ y: window.scrollY }, "", plain);
      overs.splice(overs.indexOf(shut)).reverse().forEach((f) => f());
      requestAnimationFrame(() => jump(id, { replace: true }));
    },
  };
}

/** What the one-minute sheet is given. `onClose` and `goTo` are all it needs; it leaves history alone. */
export interface ShortProps {
  onClose: () => void;
  goTo: (id: string) => void;
}

/** Fetches the one-minute sheet. Undefined while there is no such file, and then nothing offers it. */
export const loadShort = Object.values(
  import.meta.glob<{ default: ComponentType<ShortProps> }>("../../sections/short/Short.tsx")
)[0] as (() => Promise<{ default: ComponentType<ShortProps> }>) | undefined;

/** On the first sign of a press, so the sheet is here by the time it is wanted. */
export const warmShort = () => void loadShort?.().catch(() => {});
