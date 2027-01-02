import { useEffect, useState, type RefObject } from "react";
import { onPageScroll } from "../../ui/scroll/page";

/*
 * What plays by itself waits while the page runs past. Drawing a scene and moving the page in the same frame
 * was more than a small laptop could do: two frames in three came late. A slow, steady scroll holds nothing up.
 */

/** Faster than this the page is being moved through, not read, px/ms. */
const FAST = 0.35;
/** So long after the last fast step it counts as resting, ms. */
const SETTLED = 150;

let on = false;
let fast = -1e4;
let y = 0;
let at = 0;

function watch() {
  on = true;
  y = window.scrollY;
  onPageScroll((page) => {
    const now = performance.now();
    const far = Math.abs(page.y - y);
    if (far > FAST * Math.min(50, Math.max(8, now - at))) fast = now;
    y = page.y;
    at = now;
  });
}

const left = () => {
  if (!on) watch();
  return SETTLED - (performance.now() - fast);
};
export const passing = () => left() > 0;

/** Runs `cb` once the page rests, at once if it does. Returns the way to stop. */
export function whenResting(cb: () => void) {
  let timer = 0;
  const look = () => {
    const ms = left();
    if (ms > 0) timer = window.setTimeout(look, ms + 4);
    else cb();
  };
  look();
  return () => window.clearTimeout(timer);
}

/**
 * For a piece with its own loop. `hold(go)` is asked before each step: true means stop now, and `go` is called
 * when the page rests. Once somebody has put a hand on the piece it never holds again.
 */
export function useRest(ref: RefObject<HTMLElement>) {
  const [rest] = useState(() => {
    let touched = false;
    let stop = () => {};
    return {
      hold(go: () => void) {
        if (touched || !passing()) return false;
        stop();
        stop = whenResting(go);
        return true;
      },
      touch: () => void (touched = true),
      stop: () => stop(),
    };
  });
  useEffect(() => {
    const node = ref.current;
    const hands = ["pointerdown", "keydown", "click"] as const;
    hands.forEach((h) => node?.addEventListener(h, rest.touch, true));
    return () => {
      hands.forEach((h) => node?.removeEventListener(h, rest.touch, true));
      rest.stop();
    };
  }, [ref, rest]);
  return rest;
}
