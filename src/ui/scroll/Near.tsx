import { ComponentType, startTransition, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Safe } from "../Safe";
import { lastScroll } from "./page";

/*
 * A piece that is fetched and built only when the reader is getting near it. Until then its box stands
 * empty at exactly the height the piece will have, so the page never grows or jumps when it arrives.
 *
 *   <Near height="100%" load={() => import("./hero/Desk")} />
 *   <Near height={(width) => sheetHeight(width, room)} load={() => import("./X").then((m) => ({ default: m.X }))} />
 */

type Load<P> = () => Promise<{ default: ComponentType<P> }>;

type Props<P> = {
  /** Height in px, "100%" of the parent, or worked out from the width the box turns out to have. */
  height: number | "100%" | ((width: number) => number);
  load: Load<P>;
} & ({} extends P ? { props?: P } : { props: P });

/** How far outside the window a piece is built, px. */
const AHEAD = 1200;
/** Nearer than this a piece is built even while the page moves, px. Further off it waits for a pause. */
const AT_ONCE = 300;
const PAUSE = 150;
/** A built piece further away than this is not painted, px. Its box has its height either way. */
const SEEN = 500;
/** A file that did not come is asked for once more after this, ms. */
const AGAIN = 2000;

interface Item {
  box: HTMLElement;
  fetch: () => Promise<unknown>;
  /** Puts the piece on the page. Ready once its code is here. */
  build?: (now: boolean) => void;
  near: boolean;
  built: boolean;
  /** The fetch on its way, or done. */
  asked?: Promise<void>;
  failed: boolean;
}

const items = new Set<Item>();

const off = ({ box }: Item) => {
  const { top, bottom } = box.getBoundingClientRect();
  return Math.max(0, top - window.innerHeight, -bottom);
};
const nearest = (list: Item[]) => list.sort((a, b) => off(a) - off(b))[0] as Item | undefined;

const whenIdle = (cb: () => void, timeout: number) =>
  "requestIdleCallback" in window ? void requestIdleCallback(cb, { timeout }) : void setTimeout(cb, 60);

// ── The queue: one small job for each quiet moment ───────────

let waiting = false;

const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));

function ask(item: Item) {
  item.failed = false;
  return (item.asked ??= item.fetch().catch(() => pause(AGAIN).then(item.fetch)).then(next, () => {
    // The box stays empty at its full height. Coming near it again, or a jump to it, tries again.
    item.asked = undefined;
    item.failed = true;
  }));
}

function next() {
  if (waiting || !open) return;
  const left = [...items].filter((i) => !i.built);
  if (!left.some((i) => (i.build ? i.near : !i.asked && !i.failed))) return;
  waiting = true;
  whenIdle(work, 400);
}

function work() {
  waiting = false;
  const left = [...items].filter((i) => !i.built);
  const ready = nearest(left.filter((i) => i.near && i.build));
  if (ready) {
    // Building takes a few frames. In the middle of a scroll they would all be seen to be missing.
    const near = matchMedia("(pointer: coarse)").matches ? window.innerHeight / 2 : AT_ONCE;
    if (performance.now() - lastScroll() < PAUSE && off(ready) > near) {
      waiting = true;
      setTimeout(() => {
        waiting = false;
        next();
      }, PAUSE);
      return;
    }
    ready.build!(false);
  }
  else {
    const wanted = left.filter((i) => !i.build && !i.asked && !i.failed);
    const first = nearest(wanted);
    if (first) ask(first);
  }
  next();
}

/** Builds a piece without waiting for a turn. */
function now(item: Item) {
  if (item.built) return;
  if (item.build) item.build(true);
  else ask(item).then(() => item.build?.(true));
}

// ── The gate: nothing is built while the landing picture still has the window to itself ──

let open = false;
let started = false;

function start() {
  if (started) return;
  started = true;
  const unlock = () => {
    if (open) return;
    open = true;
    window.removeEventListener("scroll", onScroll);
    window.removeEventListener("keydown", unlock);
    window.removeEventListener("pointerdown", onPress);
    next();
  };
  const onScroll = () => void (window.scrollY > 40 && unlock());
  // A press on the landing picture itself is play, and must not hitch.
  const onPress = (e: Event) => void ((e.target as Element | null)?.closest?.("#top") || unlock());
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("keydown", unlock);
  window.addEventListener("pointerdown", onPress);
  const later = () => {
    // The first two are fetched already, so they are at hand when the scrolling starts. Only building them has to wait.
    window.setTimeout(() => whenIdle(() => [0, 1].forEach(() => {
      const first = nearest([...items].filter((i) => !i.build && !i.asked && !i.failed));
      if (!open && first) ask(first);
    }), 2000), 1200);
    window.setTimeout(() => whenIdle(unlock, 4000), 12000);
  };
  if (document.readyState === "complete") later();
  else window.addEventListener("load", later, { once: true });
  onScroll();

  // A jump, from page.ts. What is in the first window of that section is built before the reader lands.
  const inFirstWindow = (then: (item: Item) => void) => (e: Event) => {
    const section = document.getElementById((e as CustomEvent<string>).detail);
    if (!section) return;
    const end = section.getBoundingClientRect().top + window.innerHeight;
    items.forEach((i) => !i.built && section.contains(i.box) && i.box.getBoundingClientRect().top < end && then(i));
  };
  window.addEventListener("near", inFirstWindow(now));
  // A link to it is pointed at or touched: fetched, not built yet.
  window.addEventListener("near-soon", inFirstWindow(ask));
  window.addEventListener("beforeprint", () => items.forEach(now));
}

const sight = new IntersectionObserver(
  (entries) => {
    for (const e of entries)
      for (const i of items)
        if (i.box === e.target) {
          i.near = e.isIntersecting;
          if (i.near) i.failed = false;
        }
    next();
  },
  { rootMargin: `${AHEAD}px` }
);

/** Pieces that are built. The ones far outside the window are left out of every frame. */
const shown = new IntersectionObserver(
  (entries) => entries.forEach((e) => ((e.target as HTMLElement).style.contentVisibility = e.isIntersecting ? "" : "auto")),
  { rootMargin: `${SEEN}px` }
);

export function Near<P extends object>({ height, load, props }: Props<P>) {
  const box = useRef<HTMLDivElement>(null);
  const latest = useRef({ height, load });
  latest.current = { height, load };
  const [width, setWidth] = useState(0);
  const [Piece, setPiece] = useState<ComponentType<P> | null>(null);
  const byWidth = typeof height === "function";

  // Before the first paint, and before page.ts measures the page for a link such as /#contact.
  useLayoutEffect(() => {
    const el = box.current!;
    if (!byWidth) return;
    const measure = () => {
      const wide = el.clientWidth;
      const tall = latest.current.height;
      if (!wide || typeof tall !== "function") return;
      el.style.height = `${tall(wide)}px`;
      setWidth(wide);
    };
    measure();
    const sizes = new ResizeObserver(measure);
    sizes.observe(el);
    return () => sizes.disconnect();
  }, [byWidth]);

  useLayoutEffect(() => {
    const item: Item = {
      box: box.current!,
      near: false,
      built: false,
      failed: false,
      fetch: () =>
        latest.current.load().then(({ default: Loaded }) => {
          item.build = (urgent) => {
            if (item.built || !items.has(item)) return;
            item.built = true;
            sight.unobserve(item.box);
            const put = () => setPiece(() => Loaded);
            if (urgent) put();
            else startTransition(put);
          };
        }),
    };
    items.add(item);
    sight.observe(item.box);
    start();
    next();
    return () => {
      items.delete(item);
      sight.unobserve(item.box);
    };
  }, []);

  useEffect(() => {
    const el = box.current!;
    if (!Piece) return;
    shown.observe(el);
    return () => shown.unobserve(el);
  }, [Piece]);

  // Only while building the site: says so when a piece and its box are not the same height.
  useEffect(() => {
    if (!import.meta.env.DEV || !Piece) return;
    const id = setTimeout(() => {
      const inner = [...(box.current?.children ?? [])].find((c) => c.clientHeight);
      const gap = inner && Math.round(inner.getBoundingClientRect().height - box.current!.clientHeight);
      if (gap) console.warn(`Near: the piece is ${gap}px taller than its box`, box.current);
    }, 600);
    return () => clearTimeout(id);
  }, [Piece]);

  const tall = typeof height === "function" ? (width ? height(width) : undefined) : height;
  return (
    <div ref={box} data-near={Piece ? "here" : "waiting"} className="w-full min-w-0" style={{ height: tall }}>
      {Piece && (
        <Safe>
          <Piece {...((props ?? {}) as P)} />
        </Safe>
      )}
    </div>
  );
}
