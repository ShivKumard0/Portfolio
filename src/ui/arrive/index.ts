import { useEffect } from "react";
import { Page, covered, onPageMeasure, onPageScroll } from "../scroll/page";
import { Dye } from "../weave";
import { NEVER, PLAN } from "./plan";
import { twist, yarn } from "./yarn";

/*
 * What is still below the window when this starts arrives as it is scrolled to: headings take dye, text
 * rises, lines are sewn. Each thing arrives once and then has no style of ours left, except the sewn thread.
 * Nobody is left with half of it: when the scroll stops, whatever is on its way finishes by itself.
 */
interface Item {
  el: HTMLElement;
  /** The line that is sewn and the text it belongs to are two items on one element. */
  kind: "dye" | "rise" | "sew";
  /** Document y that decides when it starts. */
  y: number;
  /** Its place among its neighbours in a row. */
  col: number;
  p: number;
  time: number;
  /** How long it takes by itself, ms. */
  span: number;
  live: boolean;
  held: boolean;
  /** Reads where things stand, each time the layout changes. */
  look?: () => void;
  aim: (p: Page, it: Item) => number;
  draw: (p: number, it: Item) => void;
  done: () => void;
}

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (t: number) => t * t * (3 - 2 * t);
/** The scroll counts as stopped after this long, ms. What is still at the very bottom edge waits a moment longer. */
const IDLE = 130;
const PATIENT = 150;
const CALM = "(prefers-reduced-motion: reduce), (prefers-contrast: more), (forced-colors: active)";

/** Where it stands in the document. Not getBoundingClientRect, which would include the rise itself. */
function topOf(el: HTMLElement | null) {
  let y = 0;
  for (; el; el = el.offsetParent as HTMLElement | null) y += el.offsetTop;
  return y;
}

/** Left edge of the words from the left of their box, and their width. */
function wordsOf(el: HTMLElement) {
  const range = document.createRange();
  range.selectNodeContents(el);
  const words = range.getBoundingClientRect();
  return { left: words.left - el.getBoundingClientRect().left, width: words.width };
}

function dyeing(el: HTMLElement, dye: Dye, loud: boolean | undefined, stop: HTMLElement): Item {
  const { raw, image, wet } = yarn(el, dye, !!loud);
  const s = el.style;
  s.webkitTextFillColor = raw;
  let words = { left: 0, width: 0 };
  let box = { left: 0, top: 0, bottom: 0, air: "0px" };
  let begun = false;
  const shuttle = stop.parentElement?.id === "work" && stop === stop.parentElement.firstElementChild;
  const events = stop.id === "gallery";
  return {
    el, kind: "dye", y: 0, col: 0, p: 0, time: 0, live: false, held: false,
    span: shuttle ? 860 : loud ? 800 : 600,
    // All the reading of the layout happens here, never while it plays.
    look() {
      words = wordsOf(el);
      const top = topOf(stop);
      const air = begun ? box.air : getComputedStyle(el).marginBottom;
      box = { left: el.getBoundingClientRect().left, top, bottom: top + stop.offsetHeight, air };
    },
    aim({ y, vh }, it) {
      if (shuttle) {
        // Right behind the shuttle that crosses under the heading. The same sums as in the thread and the grounds.
        const lane = clamp(box.left * 0.48, 9, 110);
        const at = (box.bottom - y) / vh;
        const x = lane + (document.documentElement.clientWidth - 2 * lane) * smooth(clamp((0.82 - at) / 0.36));
        const front = (x - (box.left < 48 ? 25 : 46) - box.left) / (words.width + wet);
        // A phone is narrower than the heading and its dye together, so the last of it sinks in as the scroll goes on.
        return at < 0.82 ? Math.max(0.001, front + clamp((0.52 - at) / 0.14)) : 0;
      }
      if (events) return (0.95 - (box.top - y) / vh) / 0.5;
      const at = (it.y - y) / vh;
      return loud ? (0.9 - at) / 0.42 : (0.92 - at) / 0.32;
    },
    draw(p) {
      if (!begun) {
        begun = true;
        // Room for the tail of a "p", which hangs below the box the colour is painted in.
        Object.assign(s, {
          paddingBottom: ".2em",
          marginBottom: `calc(${box.air} - .2em)`,
          backgroundImage: image,
          backgroundRepeat: "repeat-y, no-repeat, no-repeat",
          webkitBackgroundClip: "text",
          backgroundClip: "text",
          webkitTextFillColor: "transparent",
        });
      }
      const x = Math.round(words.left + p * (words.width + wet) - wet);
      s.backgroundPosition = `${x}px 0, 0 0, 0 0`;
      s.backgroundSize = `${wet}px 128px, ${Math.max(0, x + 1)}px 100%, 100% 100%`;
    },
    done() {
      for (const name of ["-webkit-text-fill-color", "padding-bottom", "margin-bottom", "background", "-webkit-background-clip"])
        s.removeProperty(name);
    },
  };
}

function rising(el: HTMLElement, small: boolean): Item {
  const s = el.style;
  const next = el.nextElementSibling;
  const over = !!next && /^H[1-3]$/.test(next.tagName);
  const draw = (p: number, it: Item) => {
    const far = (over ? 8 : small ? 28 : 40) + 16 * it.col;
    s.transform = `translateY(${(far * (1 - p) ** 3).toFixed(1)}px)`;
    s.opacity = (0.35 + 0.65 * clamp(p / 0.6)).toFixed(3);
  };
  return {
    el, kind: "rise", y: 0, col: 0, p: 0, time: 0, live: false, held: false, span: 520, draw,
    aim: ({ y, vh }, it) => (vh - (it.y - y)) / (0.2 * vh),
    done() {
      for (const name of ["transform", "opacity", "will-change"]) s.removeProperty(name);
    },
  };
}

function sewing(el: HTMLElement, dye: Dye, bottom: boolean, right: boolean): Item {
  const s = el.style;
  s[bottom ? "borderBottomColor" : "borderTopColor"] = "transparent";
  // A project row under the cursor draws a dark line of its own there, which would double the thread.
  if (bottom) s.boxShadow = "none";
  return {
    el, kind: "sew", y: 0, col: 0, p: 0, time: 0, live: false, held: false, span: 800,
    // A line under a row comes once the row has been read in, and the next row is nearly there.
    aim: ({ y, vh }, it) => ((bottom ? 0.87 : 0.97) - 0.05 * it.col - (it.y - y) / vh) / (bottom ? 0.3 : 0.34),
    draw(p) {
      if (!s.backgroundImage)
        Object.assign(s, {
          backgroundImage: twist(dye, right),
          backgroundRepeat: "no-repeat",
          backgroundOrigin: "border-box",
          backgroundPosition: `${right ? "100%" : "0"} ${bottom ? "100%" : "0"}`,
        });
      s.backgroundSize = `${(p * 100).toFixed(2)}% 4px`;
    },
    done() {},
  };
}

/** Starts it. The returned function takes every trace of it away. */
export function mount(): () => void {
  const calm = window.matchMedia(CALM);
  if (calm.matches) return () => {};

  const small = window.innerWidth < 768;
  const below = (el: HTMLElement) => topOf(el) > window.scrollY + window.innerHeight;
  const find = (stop: Element, what?: string) =>
    what ? [...stop.querySelectorAll<HTMLElement>(what)].filter((el) => !el.closest(NEVER) && below(el)) : [];
  let items: Item[] = [];
  for (const { at, dye, heads, loud, rise, sew, edge, dyes, wide } of PLAN) {
    if (wide && window.innerWidth < 640) continue;
    const stop = document.querySelector<HTMLElement>(at);
    if (!stop) continue;
    find(stop, heads).forEach((el) => items.push(dyeing(el, dye, loud, stop)));
    find(stop, rise).forEach((el) => items.push(rising(el, small)));
    find(stop, sew).forEach((el, i) => items.push(sewing(el, dyes?.[i % dyes.length] ?? dye, edge === "bottom", !!dyes && i % 2 === 0)));
  }
  const all = items;

  const finish = (gone: (it: Item) => boolean) => {
    items = items.filter((it) => {
      if (!gone(it)) return true;
      if (it.kind === "sew") it.draw(1, it);
      it.done();
      return false;
    });
  };

  let page: Page | null = null;
  let y = window.scrollY;
  let moved = 0;
  let last = 0;
  let frame = 0;
  let asleep = 0;

  const measure = () => {
    let before: Item | null = null;
    for (const it of items) {
      const top = topOf(it.el);
      const beside = before?.kind === it.kind && before.el.parentElement === it.el.parentElement && Math.abs(topOf(before.el) - top) < 3;
      it.col = beside && it.kind !== "dye" ? before!.col + 1 : 0;
      it.y = it.kind === "sew" && it.el.style.borderBottomColor ? top + it.el.offsetHeight : top;
      it.look?.();
      before = it;
    }
  };
  /** Sets off whatever has come into the window. */
  const wake = () => {
    if (!page) return false;
    const line = page.y + page.vh;
    let any = false;
    for (const it of items) {
      if (!it.live && it.y + (it.kind === "sew" ? 0 : 24) < line) {
        it.live = true;
        if (it.kind === "rise") it.el.style.willChange = "transform, opacity";
      }
      any ||= it.live;
    }
    return any;
  };
  /**
   * Moves everything on its way to where the scroll has it, or further if `step` ms by itself is further.
   * `rest` is how long the scroll has stood still. Says whether anything is on its way.
   */
  const advance = (step: number, rest: number) => {
    let any = false;
    for (const it of items) {
      if (!it.live || it.held) continue;
      const by = step / it.span;
      it.time += by;
      const aim = it.aim(page!, it);
      // A heading or a line first waits for its moment. A reader who stops short of it must not miss it.
      const wait = aim > 0 || it.p > 0 ? IDLE : PATIENT;
      const alone = it.kind === "rise" ? it.time : rest > wait ? it.p + by : 0;
      const p = clamp(Math.max(it.p, aim, alone));
      any ||= p !== it.p || it.kind === "rise";
      if (p !== it.p || !p) it.draw((it.p = p), it);
    }
    return any;
  };
  const tick = (now: number) => {
    frame = 0;
    if (covered()) return void (asleep = window.setTimeout(start, 300));
    const step = Math.min(50, Math.max(0, now - last));
    last = now;
    const rest = now - moved;
    const any = advance(step, rest);
    finish((it) => it.p >= 1);
    // Nothing is left to do but wait for a press to end: no frames.
    if ((any || !step || rest < 2 * PATIENT) && items.some((it) => it.live)) frame = requestAnimationFrame(tick);
  };
  const start = () => {
    if (frame || !wake()) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  };

  const onScroll = (p: Page) => {
    page = p;
    if (p.y !== y) moved = performance.now();
    // A jump: what was passed over is simply there, and so is the place it lands on.
    if (Math.abs(p.y - y) > 1.5 * p.vh) finish((it) => it.y < p.y + p.vh);
    y = p.y;
    // In the same frame as the scroll itself, or the dye would trail the shuttle by a whole step of the wheel.
    if (wake()) advance(0, 0);
    start();
  };

  // ── Hands on it ──
  const holds = (e: Event) => (it: Item) => it.live && it.el.contains(e.target as Node);
  // A press must not move what is under it, so it waits there and is finished once the click is through.
  const press = (e: Event) => items.filter(holds(e)).forEach((it) => (it.held = true));
  const release = () => items.some((it) => it.held) && setTimeout(() => finish((it) => it.held));
  const drop = () => {
    items.forEach((it) => (it.held = false));
    start();
  };
  const focus = (e: Event) => finish((it) => it.kind === "rise" && !it.held && it.el !== e.target && it.el.contains(e.target as Node));
  const select = () => {
    const words = getSelection();
    if (words && !words.isCollapsed) finish((it) => it.live && !it.held && words.containsNode(it.el, true));
  };

  const stop = () => {
    cancelAnimationFrame(frame);
    clearTimeout(asleep);
    offs.splice(0).forEach((off) => off());
    items = [];
    for (const { el, kind, done } of all) {
      done();
      if (kind === "sew")
        for (const name of ["background", "border-top-color", "border-bottom-color", "box-shadow"]) el.style.removeProperty(name);
      if (!el.getAttribute("style")) el.removeAttribute("style");
    }
  };
  const on = (target: EventTarget, name: string, cb: (e: Event) => void) => {
    target.addEventListener(name, cb, { passive: true });
    offs.push(() => target.removeEventListener(name, cb));
  };
  const offs: (() => void)[] = [];
  on(document, "pointerdown", press);
  on(document, "pointerup", release);
  on(document, "pointercancel", drop);
  on(document, "focusin", focus);
  on(document, "selectionchange", select);
  on(window, "beforeprint", stop);
  on(calm, "change", stop);
  offs.push(onPageMeasure(measure));
  // Lowered and pale before it is ever seen.
  for (const it of items) if (it.kind === "rise") it.draw(0, it);
  offs.push(onPageScroll(onScroll));
  return stop;
}

/** Put last in the page, so that everything it looks for is there. Draws nothing itself. */
export function Arrive() {
  useEffect(mount, []);
  return null;
}
