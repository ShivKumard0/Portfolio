import { copied, letGo } from "./hang";
import { carry, drop, forget, grasp, lay, reach } from "./tools";

/*
 * Words and buttons keep the system pointer and answer with red thread instead. It starts where the pointer
 * came in and leaves where it goes out. The thread is the element's own ::before and ::after (answers.css),
 * so it scrolls with it and works inside dialogs; all that is set here is two attributes and a few lengths.
 */
type Way = "line" | "ring";
interface Answer {
  /** What has to be pointed at. */
  on: string;
  way: Way;
  /** Which part of it is sewn, when it is not all of it. */
  part?: string;
  /** Distance of the ring from the edge of the element, px. */
  inset?: number;
}

const ANSWERS: Answer[] = [
  { on: ".link, header nav a[href^='#']", way: "line" },
  { on: "header button[aria-expanded]", way: "line", part: "span" },
  { on: "#jump-panel :is(a, button)", way: "line", part: ".decoration-lime" },
  { on: ".sewn, #top button.absolute", way: "ring", inset: 5 },
  { on: ".photo", way: "ring", inset: 10 },
];
const ANY = ANSWERS.map((a) => a.on).join();
const LEAVES = "[target=_blank], [href^='mailto:'], [href^='tel:']";

/** How thick the thread is, px. The same number is in answers.css. */
const THREAD = 4;
/** A seam pulled out at the other end is gone after this, ms. */
const OUT = 200;
/** The last place outside counts as the way in for this long, ms. */
const RECENT = 120;

interface Spot {
  x: number;
  y: number;
}
interface Sewn {
  from: Element;
  host: HTMLElement;
  way: Way;
  inset: number;
  full: number;
  /** Where the words start in the element, and how wide they are, px. */
  ux: number;
  uw: number;
}

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const set = (el: HTMLElement, lengths: Record<string, number>) => {
  for (const name in lengths) el.style.setProperty(`--${name}`, `${lengths[name].toFixed(1)}px`);
};

/** The point a ring starts from or goes back to, and how far its last corner is. */
function round(host: HTMLElement, box: DOMRect, px: number, py: number, inset: number) {
  const [x, y] = [clamp(px, 0, box.width), clamp(py, 0, box.height)];
  set(host, { mx: x - inset, my: y - inset, far: Math.hypot(Math.max(x, box.width - x), Math.max(y, box.height - y)) });
}

let pen: CanvasRenderingContext2D | null = null;
/** The last line of the words in an element, and the height at which a line under them belongs. */
function wordsOf(el: HTMLElement) {
  const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, (n) => (n.nodeValue!.trim() ? 1 : 2));
  const range = document.createRange();
  let first = true;
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    if (first) range.setStart(n, 0);
    range.setEnd(n, n.nodeValue!.length);
    first = false;
  }
  if (first) return null;
  const lines = [...range.getClientRects()].filter((r) => r.width);
  if (!lines.length) return null;
  const bottom = Math.max(...lines.map((r) => r.bottom));
  const last = lines.filter((r) => bottom - r.bottom < 6);
  const style = getComputedStyle(el);
  pen ??= document.createElement("canvas").getContext("2d")!;
  pen.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  return {
    left: Math.min(...last.map((r) => r.left)),
    right: Math.max(...last.map((r) => r.right)),
    y: bottom - pen.measureText("g").fontBoundingBoxDescent + (parseFloat(style.textUnderlineOffset) || THREAD + 1),
  };
}

export function mount(): () => void {
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
  const takeUp = lay();
  let sewn: Sewn | null = null;
  const emptied = new WeakMap<Element, number>();
  /** Where the pointer was last heard of, and when. */
  let was: Spot & { at: number } = { x: 0, y: 0, at: -1e9 };
  const note = (e: PointerEvent) => (was = { x: e.clientX, y: e.clientY, at: e.timeStamp });

  function undo(at: Spot | null) {
    if (!sewn) return;
    const { host, way, inset, full, ux, uw } = sewn;
    sewn = null;
    const now = performance.now();
    // A thread that got all the way round leaves at this side. One that did not goes back the way it came.
    if (at && now > full) {
      const box = host.getBoundingClientRect();
      if (way === "line") set(host, { ox: clamp(at.x - box.left - ux, 0, uw) });
      else round(host, box, at.x - box.left, at.y - box.top, inset);
    }
    host.removeAttribute("data-sew");
    emptied.set(host, now + OUT);
  }

  /** Starts a seam on whatever answers here, from `at`. The last one leaves towards `out`. The keyboard gives a side: -1 left, 1 right. */
  function sew(target: Element | null, at: Spot, out: Spot | null, side = 0) {
    const from = target?.closest(ANY) ?? null;
    if (from === sewn?.from || (!from && sewn?.from.matches(":focus-visible"))) return;
    undo(out);
    if (!from || from.matches(":disabled, [aria-disabled=true]")) return;
    const { way, part, inset = 0 } = ANSWERS.find((a) => from.matches(a.on))!;
    const host = part ? from.querySelector<HTMLElement>(part) : (from as HTMLElement);
    if (!host) return;
    const box = host.getBoundingClientRect();
    const again = (emptied.get(host) ?? 0) > performance.now();
    let [time, ux, uw] = [380, 0, 0];
    if (way === "line") {
      const words = wordsOf(host);
      if (!words) return;
      ux = words.left - box.left - host.clientLeft;
      uw = words.right - words.left;
      const leaves = from.matches(LEAVES);
      const x = side ? (side < 0 ? 0 : uw) : clamp(at.x - words.left, 0, uw);
      const right = leaves || x < uw / 2;
      time = clamp(160 + 0.6 * uw, 180, 320);
      set(host, { ux, uy: words.y - box.top - host.clientTop, uw, nx: x, fx: right ? uw : 0 });
      // Met again while it was still on its way out, it turns round where it is.
      if (!again) set(host, { ox: x });
      host.style.setProperty("--flip", right ? "1" : "-1");
      host.style.setProperty("--time", `${time.toFixed()}ms`);
      host.style.setProperty("--tug", String(1 - 6 / Math.max(uw, 40)));
      host.dataset.line = part ? "thin" : ""; // these have another line of words close below
      getComputedStyle(host, "::after").transform; // the first time, it needs a seam of no length to start from
      host.dataset.sew = leaves ? "out" : "in";
    } else {
      if (!again) round(host, box, side ? side * 1e4 : at.x - box.left, side ? box.height / 2 : at.y - box.top, inset);
      host.dataset.ring = "";
      getComputedStyle(host, "::before").clipPath;
      host.dataset.sew = "in";
    }
    sewn = { from, host, way, inset, full: performance.now() + time, ux, uw };
  }

  // ── The mouse ──
  /** The page moved under a hand that did not. Nothing answers until the hand moves. */
  let still = false;
  let scrolled = window.scrollY;
  const wait = (e: PointerEvent) => {
    // A finger that swipes is no hover. Asking where the page is, as below, would lay it out again at every move of it.
    if (e.pointerType === "touch" || (!e.movementX && !e.movementY)) return;
    stir();
    over(e);
  };
  const stir = () => {
    still = false;
    scrolled = window.scrollY;
    document.removeEventListener("pointermove", wait);
  };
  // Does not ask where the page is now: in the middle of a scroll that makes the browser lay it out once more.
  const onScroll = () => {
    if (still) return;
    still = true;
    document.addEventListener("pointermove", wait, { passive: true });
  };
  const over = (e: PointerEvent) => {
    if (e.pointerType === "touch") return;
    // Let go outside the window, where nobody was told.
    if (!e.buttons) drop();
    const target = e.target as Element;
    const here = { x: e.clientX, y: e.clientY };
    // What has come under the pointer is sometimes told before the scroll itself.
    if (window.scrollY !== scrolled) onScroll();
    if (still || e.buttons) {
      if (sewn && !sewn.from.contains(target)) undo(here);
      if (still) reach(null, true);
      return;
    }
    reach(target, calm.matches);
    const from = target.closest(ANY);
    // A quick hand is first seen well inside. It came from where it was seen before.
    let at: Spot = here;
    if (from && from !== sewn?.from && e.timeStamp - was.at < RECENT) {
      const box = from.getBoundingClientRect();
      if (was.x < box.left || was.x > box.right || was.y < box.top || was.y > box.bottom) at = was;
    }
    if (from || sewn) sew(target, at, here);
    note(e);
  };

  // ── A press ──
  let finger = 0;
  const down = (e: PointerEvent) => {
    letGo();
    note(e);
    grasp(e.target as Element, e.pointerType !== "touch" && !e.button);
    if (e.pointerType !== "touch") return;
    // Only a finger that stays: one that brushes past is scrolling.
    clearTimeout(finger);
    finger = window.setTimeout(() => sew(e.target as Element, was, null), 80);
  };
  const up = (e: PointerEvent) => {
    note(e);
    drop();
    if (e.pointerType !== "touch") return;
    clearTimeout(finger);
    finger = window.setTimeout(() => undo(null), 200);
  };
  const cancel = () => {
    clearTimeout(finger);
    drop();
    undo(null);
  };
  const away = (e: PointerEvent) => {
    if (e.pointerType === "touch") return;
    letGo(true);
    reach(null, true);
    if (sewn && !sewn.from.matches(":focus-visible")) undo({ x: e.clientX, y: e.clientY });
  };

  // ── The keyboard ──
  const forward = (a: Element | null, b: Element) => !a || !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
  const focus = (e: FocusEvent) => {
    const to = e.target as Element;
    if (to.matches("input, textarea")) letGo();
    if (to.matches(":focus-visible")) sew(to, was, null, forward(e.relatedTarget as Element | null, to) ? -1 : 1);
  };
  const blur = (e: FocusEvent) => {
    const from = e.target as Element;
    if (!sewn || sewn.from !== from || from.matches(":hover")) return;
    const box = from.getBoundingClientRect();
    const next = e.relatedTarget as Element | null;
    undo({ x: !next || forward(from, next) ? box.right : box.left, y: box.top + box.height / 2 });
  };

  const ears = new AbortController();
  const { signal } = ears;
  copied(() => (calm.matches ? null : was), signal);
  const on = <E extends Event>(target: EventTarget, name: string, cb: (e: E) => void, capture = false) =>
    target.addEventListener(name, cb as (e: Event) => void, { passive: true, capture, signal });
  on(document, "pointerover", over);
  // In the capture phase, because some pieces keep their presses to themselves.
  on(document, "pointerdown", down, true);
  on(document, "pointerup", up, true);
  on(document, "pointercancel", cancel, true);
  on(document, "gotpointercapture", carry);
  on(document, "focusin", focus);
  on(document, "focusout", blur);
  on(document, "scroll", onScroll, true);
  on(document.documentElement, "pointerleave", away);

  return () => {
    ears.abort();
    takeUp();
    stir();
    clearTimeout(finger);
    undo(null);
    letGo(true);
    forget();
  };
}
