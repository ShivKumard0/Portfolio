import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Page, onPageMeasure, onPageScroll, reducedMotion } from "../../ui/scroll/page";
import { readRoom } from "../../ui/stage/stage";

/*
 * The three lines fill in the order he lived them, lowest first, and the bold date climbs with them to
 * the job he is in now. After that the bold date belongs to whichever role is pointed at or being read.
 * One clock moves the lines. Scrolling can only hurry it, so the ending is never lost under the header.
 */

/** waiting: thin line. filling: the thick line is on its way. still: it is there. */
export type Phase = "waiting" | "filling" | "still";

/** Between one line and the next, ms. */
const STEP = 130;
/** How long a line takes to fill, ms. Today's job lands more slowly. */
const FILL = 420;
const FILL_NOW = 560;
/** How long the ending is left alone before the cursor may move the bold date, ms. */
const HOLD = 500;
/** A line counts as seen this far above the bottom of the window, px. */
const FOOT = 12;
/** A title is gone once its line is this far above the header, px. */
const TITLE = 66;
/** The lines are full by the time the top one is this close to the header, however fast the page moves, px. */
const CLEAR = 110;
/** The clock covers what the scroll is ahead by in about this long, so a turn of the wheel never makes a line snap, ms. */
const CATCH = 35;
/** The clock moves on by no more than this in one frame, so a page that froze plays on instead of leaping, ms. */
const FRAME = 60;

const NONE = -1;
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const inOut = (x: number) => (x < 0.5 ? 4 * x ** 3 : 1 - (2 - 2 * x) ** 3 / 2);
/** Quick away, soft at the end. */
const land = (x: number) => 1 - (1 - x) ** 3 * (1 + 2 * x);

/** Lines that fill together, the first to start first. */
interface Run {
  ids: number[];
  /** Its clock, ms. */
  t: number;
  /** Where its top line stood when it began, px down the window. */
  from: number;
  /** It ends on today's job, and carries the bold date up with it. */
  climbs: boolean;
}

export function useJourney(count: number, now: number) {
  const list = useRef<HTMLOListElement>(null);
  const [phases, setPhases] = useState<Phase[]>(() => Array(count).fill("still"));
  const [bold, setBold] = useState(now);
  const start = useRef(phases);

  // Finished is the default. It waits only if there is an arrival to see, decided before the first paint.
  useLayoutEffect(() => {
    const below = list.current!.closest("section")!.getBoundingClientRect().top >= window.innerHeight;
    const waits = below && !reducedMotion();
    start.current = Array(count).fill(waits ? "waiting" : "still");
    setPhases(start.current);
    setBold(waits ? NONE : now);
  }, [count, now]);

  useEffect(() => {
    const ol = list.current!;
    const items = [...ol.children] as HTMLElement[];
    const state = [...start.current];
    const wide = window.matchMedia("(min-width: 1024px)");
    const mouse = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    let lines: number[] = [];
    let page: Page | null = null;
    let runs: Run[] = [];
    let frame = 0;
    let time = 0;
    let hold = 0;
    let arriving = false;
    let pointed = NONE;
    let offs: (() => void)[] = [];

    const waits = (i: number) => state[i] === "waiting";
    const mark = (i: number, phase: Phase) => {
      state[i] = phase;
      setPhases([...state]);
    };

    /** The role being read on a touch screen: the last one whose line has passed 45% of the window. */
    const reading = () => {
      let role = now;
      if (page) for (let i = 0; i < count; i++) if (!waits(i) && lines[i] - page.y <= 0.45 * page.vh) role = i;
      return role;
    };
    const settle = () => {
      if (arriving) return;
      if (waits(now)) setBold(NONE);
      else if (mouse) setBold(pointed === NONE ? now : pointed);
      else setBold(reading());
    };

    // ── The lines ──────────────────────────────────────────────

    const lasts = (i: number) => (i === now ? FILL_NOW : FILL);
    /** Where a line stands in the window, from what is known already: asking the page on every frame is slow. */
    const topOf = (i: number) => lines[i] - (page?.y ?? 0);
    /** With a mouse the scroll is not needed any more once every line is there. */
    const rest = () => mouse && !runs.length && !state.some((_, i) => waits(i)) && offs.forEach((off) => off());
    const length = ({ ids }: Run) => Math.max(...ids.map((i, k) => k * STEP + lasts(i)));

    const play = (ready: number[]) => {
      const climbs = ready.includes(now);
      if (climbs) arriving = true;
      runs.push({ ids: [...ready].reverse(), t: 0, from: topOf(ready[0]), climbs });
      ready.forEach((i) => {
        items[i].style.setProperty("--fill", "0");
        mark(i, "filling");
      });
      if (frame) return;
      time = performance.now();
      frame = requestAnimationFrame(tick);
    };

    function tick(at: number) {
      const dt = Math.min(FRAME, Math.max(0, at - time));
      time = at;
      const goal = readRoom().head + CLEAR;
      for (const run of runs) {
        const before = run.t;
        const all = length(run);
        const top = topOf(run.ids[run.ids.length - 1]);
        const due = all * clamp((run.from - top) / Math.max(80, run.from - goal));
        run.t += dt;
        if (due > run.t) run.t += (due - run.t) * (1 - Math.exp(-dt / CATCH));
        // Close enough to have landed.
        if (due === all && all - run.t < 8) run.t = all;
        run.ids.forEach((i, k) => {
          const x = clamp((run.t - k * STEP) / lasts(i));
          if (run.climbs && run.t >= k * STEP && (before < k * STEP || !before)) setBold(i);
          // Left at 1 when it is done: the page draws "still" a moment after it is told.
          items[i].style.setProperty("--fill", (i === now ? land(x) : inOut(x)).toFixed(4));
          if (x === 1 && state[i] === "filling") mark(i, "still");
        });
        if (run.t >= all && run.climbs)
          hold = window.setTimeout(() => {
            arriving = false;
            settle();
          }, HOLD);
      }
      runs = runs.filter((run) => run.t < length(run));
      frame = runs.length ? requestAnimationFrame(tick) : 0;
      rest();
    }

    const measure = () => {
      lines = items.map((li) => li.getBoundingClientRect().top + window.scrollY);
    };
    const scroll = (p: Page) => {
      // A copy, because the page keeps one record and writes over it.
      page = { ...p };
      const { head } = readRoom();
      const at = (i: number) => lines[i] - p.y;
      lines.forEach((_, i) => {
        if (waits(i) && at(i) < head - TITLE) mark(i, "still");
      });
      const waiting = lines.map((_, i) => i).filter(waits);
      if (waiting.length && !wide.matches) {
        // One column is read a role at a time, so each line fills as it comes in. Today's waits until it is where the eye is.
        const ready = waiting.filter((i) => at(i) <= p.vh * (i === now ? 0.7 : 0.85));
        if (ready.length) play(ready);
      } else if (waiting.length) {
        // Side by side, the whole list plays at once, so the order is always the one he lived. It starts when
        // the lowest line is in view, or, when the type is so large that it never is, before the top one leaves.
        if (at(waiting[waiting.length - 1]) <= p.vh - FOOT || at(waiting[0]) <= head + CLEAR) play(waiting);
      }
      settle();
      rest();
    };
    if (!mouse || waits(now)) offs = [onPageMeasure(measure), onPageScroll(scroll)];

    // ── The cursor ─────────────────────────────────────────────

    let last = { x: NaN, y: NaN };
    const point = (role: number) => {
      if (role === pointed) return;
      pointed = role;
      settle();
    };
    /** Only a hand on the mouse points at a role. A page that scrolls under a resting cursor does not. */
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "touch" || (e.clientX === last.x && e.clientY === last.y)) return;
      const first = Number.isNaN(last.x);
      last = { x: e.clientX, y: e.clientY };
      if (!first) point(items.findIndex((li) => li.contains(e.target as Node)));
    };
    /** The role under the cursor changed. If the cursor is where it was, the page did it, and the pointing is over. */
    const onEnter = (e: PointerEvent) => {
      if (e.clientX === last.x && e.clientY === last.y) point(NONE);
    };
    const onLeave = () => point(NONE);
    if (mouse) {
      window.addEventListener("pointermove", onMove, { passive: true });
      items.forEach((li) => li.addEventListener("pointerenter", onEnter));
      ol.addEventListener("pointerleave", onLeave);
    }

    return () => {
      offs.forEach((off) => off());
      cancelAnimationFrame(frame);
      window.clearTimeout(hold);
      items.forEach((li) => {
        li.style.removeProperty("--fill");
        li.removeEventListener("pointerenter", onEnter);
      });
      window.removeEventListener("pointermove", onMove);
      ol.removeEventListener("pointerleave", onLeave);
    };
  }, [count, now]);

  return { list, phases, bold };
}
