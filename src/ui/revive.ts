/*
 * When a laptop sleeps or its graphics driver restarts, every canvas in the page goes blank and
 * nobody draws it again. A picture that is drawn once is kept in plain memory (KEEP). What is drawn
 * per frame hears of it here and draws once more.
 */

/** For a canvas that is drawn once: its picture outlives a graphics reset. */
export const KEEP: CanvasRenderingContext2DSettings = { willReadFrequently: true };

const calls = new Set<() => void>();
const lost = new Set<Element>();
let hearing = false;
let timer = 0;

function back() {
  timer = 0;
  [...calls].forEach((cb) => {
    try {
      cb();
    } catch (error) {
      console.error(error);
    }
  });
  requestAnimationFrame(() => {
    lost.forEach((el) => el.removeAttribute("data-lost"));
    lost.clear();
  });
}

function hear() {
  hearing = true;
  document.addEventListener(
    "contextlost",
    (e) => {
      if (!(e.target instanceof HTMLCanvasElement)) return;
      e.target.setAttribute("data-lost", "");
      lost.add(e.target);
    },
    true
  );
  document.addEventListener(
    "contextrestored",
    () => {
      if (!timer) timer = window.setTimeout(back, 80);
    },
    true
  );
  // Sheets that are not in the page only tell themselves, so one hidden canvas in the page carries the news.
  const sentinel = document.createElement("canvas");
  sentinel.width = sentinel.height = 300;
  sentinel.style.display = "none";
  sentinel.setAttribute("aria-hidden", "true");
  sentinel.getContext("2d")?.fillRect(0, 0, 300, 300);
  document.body.append(sentinel);
}

/** Runs cb once after the graphics came back, so what is drawn per frame can be drawn again. Returns the way to stop. */
export function onRevive(cb: () => void): () => void {
  if (!hearing) hear();
  calls.add(cb);
  return () => {
    calls.delete(cb);
  };
}
