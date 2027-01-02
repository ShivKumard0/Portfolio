import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";
import { covered, lastScroll } from "../../ui/scroll/page";

/* ── one intro at a time, in page order. Two side by side start together. ──
 * None plays while the page moves: drawing both at once halved the speed of the scroll. One that has begun stands
 * still for as long and then goes on from there.
 */

interface Intro {
  order: number;
  ready: boolean;
  done: boolean;
  play: () => void;
  end: () => void;
}
const intros = new Set<Intro>();
const running = new Set<Intro>();
/** The piece somebody put a hand on last, and when. */
let held: Intro | null = null;
let heldAt = -1e9;
let timer = 0;

const REST = 150; // the page has not moved for this long: it rests
const SETTLE = 200; // the page has stopped here
const BESIDE = 200; // the right-hand piece starts this long after the left
const HANDS = 4000; // beside a piece that is being played with, nothing starts for this long
const ELSEWHERE = 500; // and in another row for this long: whoever scrolls on has finished playing
const sameRow = (a: Intro, b: Intro) => window.matchMedia(TWO).matches && Math.ceil(a.order / 2) === Math.ceil(b.order / 2);

const freeAt = (i: Intro) => heldAt + (held && sameRow(held, i) ? HANDS : ELSEWHERE);

/** ms until the page rests, or 0. A page that lies under an open sheet does not count as resting. */
const restless = () => (covered() ? 300 : Math.max(0, lastScroll() + REST - performance.now()));

function pump() {
  window.clearTimeout(timer);
  const waiting = [...intros].filter((i) => i.ready && !i.done).sort((a, b) => a.order - b.order);
  if (!waiting.length) return;
  const wait = restless();
  if (wait) return later(wait + 20);
  const now = performance.now();
  const next = waiting.find((i) => freeAt(i) <= now);
  if (!next) return later(Math.min(...waiting.map(freeAt)) - now + 20);
  if ([...running].some((i) => !sameRow(i, next))) return;
  next.done = true;
  running.add(next);
  next.play();
  later(BESIDE);
}

function later(ms: number) {
  window.clearTimeout(timer);
  timer = window.setTimeout(pump, ms);
}

function stop(intro: Intro) {
  if (!running.delete(intro) && intro.done) return;
  intro.done = true;
  intro.end();
}

/* ── a piece that is far off screen is not drawn ───────────── */

/** How near the window a piece is drawn again, px. */
const NEAR = 400;
const far = new Set<HTMLElement>();
/** With the Tab key, or on paper, everything has to be there. */
let always = false;
const drawAll = () => {
  always = true;
  far.forEach((n) => n.style.removeProperty("content-visibility"));
};
window.addEventListener("keydown", (e) => e.key === "Tab" && drawAll(), true);
window.addEventListener("beforeprint", drawAll);

/**
 * The browser sorts the layers of these drawings on every frame, wherever on the page they are, and that slowed
 * the whole page down. Only for a piece whose height is set from outside (.pc): nothing moves when it is skipped.
 */
function skipWhenFar(node: HTMLElement) {
  if (!node.classList.contains("pc")) return () => {};
  const io = new IntersectionObserver(
    (entries) => {
      if (entries[entries.length - 1].isIntersecting) {
        far.delete(node);
        node.style.removeProperty("content-visibility");
      } else {
        far.add(node);
        if (!always) node.style.setProperty("content-visibility", "hidden");
      }
    },
    { rootMargin: `${NEAR}px` }
  );
  io.observe(node);
  return () => {
    io.disconnect();
    far.delete(node);
    node.style.removeProperty("content-visibility");
  };
}

/**
 * What every piece needs to know about its place on screen.
 * `play` starts the intro and must call `finished` when it is over; `end` jumps to its last frame.
 * A short one may call it early, with a shorter pause, so the next begins while it ends.
 * Touching the piece in any way ends the intro at once and keeps the others in its row quiet for a while.
 * A neighbour that is in view and still waiting for its turn goes to its last frame too, so it never sits half drawn.
 */
export function usePiece<T extends HTMLElement>(order: number, play: () => void, end: () => void) {
  const reduce = !!useReducedMotion();
  const ref = useRef<T>(null);
  const [visible, setVisible] = useState(false);
  const calls = useRef({ play, end });
  calls.current = { play, end };
  const intro = useRef<Intro>();
  if (!intro.current) {
    intro.current = { order, ready: false, done: false, play: () => calls.current.play(), end: () => calls.current.end() };
  }

  useEffect(() => {
    const me = intro.current!;
    const node = ref.current;
    if (!node) return;
    if (reduce) stop(me);
    intros.add(me);
    const io = new IntersectionObserver(
      (entries) => {
        const e = entries[entries.length - 1];
        const ready = e.intersectionRatio >= 0.6 || e.intersectionRect.height >= window.innerHeight * 0.6;
        setVisible(e.isIntersecting);
        if (!e.isIntersecting && running.has(me)) stop(me);
        if (ready && !me.ready) later(SETTLE);
        me.ready = ready;
      },
      { threshold: [0, 0.2, 0.4, 0.6, 0.8] }
    );
    io.observe(node);
    const draw = skipWhenFar(node);
    return () => {
      io.disconnect();
      draw();
      intros.delete(me);
      running.delete(me);
    };
  }, [reduce]);

  const touch = useCallback(() => {
    held = intro.current!;
    heldAt = performance.now();
    running.forEach(stop);
    stop(intro.current!);
    intros.forEach((i) => i.ready && !i.done && stop(i));
    later(ELSEWHERE);
  }, []);
  const finished = useCallback((pause = 500) => {
    if (running.delete(intro.current!)) later(pause);
  }, []);

  /** For useLoop: how long the intro has to stand still yet. Never while somebody plays with the piece. */
  const hold = useCallback(() => (running.has(intro.current!) ? restless() : 0), []);

  return { ref, visible, reduce, finished, touch, hold, hands: { onPointerDownCapture: touch, onKeyDownCapture: touch, onFocusCapture: touch } };
}

/**
 * One rAF loop. `step` returns true while something still moves; the loop stops by itself and off screen.
 * `hold` says for how many ms the drawing has to wait. No frames are asked for in that time.
 */
export function useLoop(step: (dt: number) => boolean, visible: boolean, hold?: () => number) {
  const latest = useRef(step);
  latest.current = step;
  const raf = useRef(0);
  const last = useRef(0);
  const waits = useRef(hold);
  waits.current = hold;
  const pause = useRef(0);
  const seen = useRef(visible);
  seen.current = visible;

  const kick = useCallback(() => {
    window.clearTimeout(pause.current);
    if (raf.current || !seen.current) return;
    last.current = performance.now();
    const frame = (now: number) => {
      raf.current = 0;
      const wait = waits.current?.();
      if (wait) {
        window.clearTimeout(pause.current);
        pause.current = window.setTimeout(kick, wait + 10);
        return;
      }
      const dt = Math.min(50, Math.max(0, now - last.current));
      last.current = now;
      // The step may have asked for a frame itself; one loop is enough.
      if (latest.current(dt) && seen.current && !raf.current) raf.current = requestAnimationFrame(frame);
    };
    raf.current = requestAnimationFrame(frame);
  }, []);
  useEffect(() => {
    if (visible) kick();
    return () => {
      cancelAnimationFrame(raf.current);
      window.clearTimeout(pause.current);
      raf.current = 0;
    };
  }, [visible, kick]);
  return kick;
}

export function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return;
    const measure = () => setWidth(node.clientWidth);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(node);
    return () => ro.disconnect();
  }, []);
  return [ref, width] as const;
}

export function useMedia(query: string) {
  const [on, setOn] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const list = window.matchMedia(query);
    const change = () => setOn(list.matches);
    change();
    list.addEventListener("change", change);
    return () => list.removeEventListener("change", change);
  }, [query]);
  return on;
}
/* The same breakpoints are used in PIECE_CSS. */
/** Two pieces side by side. */
export const TWO = "(min-width: 1024px)";
export const PHONE = "(max-width: 639px)";
export const WIDE = "(min-width: 1280px)";
export const LOW = "(min-width: 1280px) and (max-height: 819px)";
