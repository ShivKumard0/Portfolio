import { CSSProperties, PointerEvent, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Page, onPageMeasure, onPageScroll } from "../../ui/scroll/page";
import { DYE } from "../../ui/weave";

/*
 * "Problems" comes in knocked crooked, in full ink from the first frame. The shuttle that crosses under the heading
 * stands each letter up as it passes. After that this is an ordinary heading, until a cursor or a
 * finger brushes it: then the letters of "Problems" are knocked crooked again, and put straight again.
 *
 * The real words are in the heading all the time, unseen until the letters are down. Every letter is laid over
 * its own place in them, so the last frame is the plain heading to the pixel, and it is read out as one phrase.
 */
const WORDS = "Problems I solved";
/** Turn in degrees, and how far down in em, of the letters of the first word. Chosen so that no two run into each other: it has to read at once. */
const KNOCKED = [[-14, 0.06], [12, -0.14], [-16, 0.1], [9, -0.08], [9, 0.1], [13, -0.14], [-10, 0.06], [14, -0.12]];

const STAND = { duration: 380, easing: "cubic-bezier(.3,0,.2,1.25)", fill: "both" } as const;
/** Two letters never start closer together than this, ms. */
const APART = 45;
/** When the scroll stops with some letters up, the others follow. With none up, they start by themselves. */
const FOLLOW = 150;
const ALONE = 120;
/** A knock: over in the first part of it, and back up in the rest. */
const KNOCK = { duration: 640, fill: "none" } as const;
/** The letters a finger knocks besides the one under it follow this far apart, ms. */
const SPREAD = 55;
const CALM = "(prefers-reduced-motion: reduce), (prefers-contrast: more), (forced-colors: active)";

interface Spot {
  x: number;
  y: number;
  w: number;
  h: number;
}

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (t: number) => t * t * (3 - 2 * t);

/** Where each letter of the heading is, from the heading's own corner. */
function placesOf(el: HTMLElement): Spot[] {
  const box = el.getBoundingClientRect();
  const range = document.createRange();
  return [...WORDS].map((_, i) => {
    range.setStart(el.firstChild!, i);
    range.setEnd(el.firstChild!, i + 1);
    const r = range.getBoundingClientRect();
    return { x: r.left - box.left, y: r.top - box.top, w: r.width, h: r.height };
  });
}

/** The letters that were brushed on the way from one point to the next. Only those of the first word can fall. */
function brushed(places: Spot[], from: number, to: number, y: number) {
  const [a, b] = from < to ? [from, to] : [to, from];
  return KNOCKED.map((_, i) => i).filter((i) => {
    const s = places[i];
    return s.x < b && s.x + s.w > a && y > s.y + s.h * 0.12 && y < s.y + s.h * 0.92;
  });
}

export function ProblemsTitle() {
  const title = useRef<HTMLHeadingElement>(null);
  const letters = useRef<(HTMLSpanElement | null)[]>([]);
  const [spots, setSpots] = useState<Spot[]>([]);
  const [plain, setPlain] = useState(() => window.matchMedia(CALM).matches);

  useLayoutEffect(() => {
    const el = title.current!;
    if (plain) return;
    const turn = window.innerWidth < 768 ? 0.7 : 1;
    const calm = window.matchMedia(CALM);
    const end = () => setPlain(true);

    /** From the top of the document: the strip's foot, where the shuttle runs, and the words themselves. */
    let foot = 0;
    let [top, bottom] = [0, 0];
    let left = 0;
    let places: Spot[] = [];
    let up = 0;
    let last = 0;
    let timer = 0;
    let finish = 0;

    const pose = (i: number) => {
      const [deg, down] = KNOCKED[i] ?? [0, 0];
      return `translateY(${(down * turn).toFixed(3)}em) rotate(${(deg * turn).toFixed(1)}deg)`;
    };
    const stand = (i: number) => {
      const node = letters.current[i];
      const now = performance.now();
      last = Math.max(now, last + APART);
      const delay = last - now;
      if (KNOCKED[i]) node?.animate?.({ transform: [pose(i), "none"] }, { ...STAND, delay });
      if (i === WORDS.length - 1) finish = window.setTimeout(end, delay + STAND.duration);
    };
    const rest = () => {
      while (up < WORDS.length) stand(up++);
    };

    const measure = () => {
      const box = el.getBoundingClientRect();
      const strip = el.closest(".ground")!.getBoundingClientRect();
      const y = window.scrollY;
      foot = strip.bottom + y;
      [top, bottom, left] = [box.top + y, box.bottom + y, box.left];
      const next = placesOf(el);
      const same = places.length && next.every((s, i) => Math.abs(s.x - places[i].x) + Math.abs(s.y - places[i].y) + Math.abs(s.h - places[i].h) < 0.1);
      if (same) return;
      // The window changed while the letters were on their way: no one wants to see them chase it.
      if (up) return end();
      places = next;
      setSpots(next);
    };

    const scrolled = (p: Page) => {
      const { y, vh } = p;
      window.clearTimeout(timer);
      if (up === WORDS.length) return;
      if (bottom < y + 40) return end(); // it went by, or the reader comes from below
      if (!letters.current[0]) return void (timer = window.setTimeout(() => scrolled(p), 50)); // not on the page yet
      const at = (foot - y) / vh;
      // Where the shuttle is now. The same sums as in ui/thread, which draws it.
      const lane = clamp(left * 0.48, 9, 110);
      const shuttle = lane + (document.documentElement.clientWidth - 2 * lane) * smooth(clamp((0.82 - at) / 0.36));
      const front = shuttle - (left < 48 ? 25 : 46) - left;
      while (up < WORDS.length && places[up].x + places[up].w / 2 <= front) stand(up++);
      if (up && up < WORDS.length) timer = window.setTimeout(rest, FOLLOW);
      else if (!up && (top + bottom) / 2 < y + 0.8 * vh) timer = window.setTimeout(rest, ALONE);
    };

    const offs = [onPageMeasure(measure), onPageScroll(scrolled)];
    calm.addEventListener("change", end);
    window.addEventListener("beforeprint", end);
    return () => {
      offs.forEach((off) => off());
      calm.removeEventListener("change", end);
      window.removeEventListener("beforeprint", end);
      window.clearTimeout(timer);
      window.clearTimeout(finish);
    };
  }, [plain]);

  // ── Brushed by a cursor or a finger ──
  const [hit, setHit] = useState(false);
  const brush = useRef({ places: [] as Spot[], x: NaN, due: [] as [number, number, number][], falling: new Set<number>() });

  const knock = () => {
    const b = brush.current;
    const ink = getComputedStyle(title.current!).color;
    b.due.splice(0).forEach(([i, side, delay]) => {
      const node = letters.current[i];
      if (!node?.animate) return;
      const [deg, down] = KNOCKED[i];
      const over = `translateY(${down.toFixed(2)}em) rotate(${(side * Math.abs(deg) * 1.15).toFixed(1)}deg)`;
      const fall = { transform: "none", color: ink, easing: "cubic-bezier(.2,.8,.3,1)" };
      const rise = { transform: over, color: DYE.lac, easing: "cubic-bezier(.3,0,.2,1.25)" };
      node.animate([{ ...fall, offset: 0 }, { ...rise, offset: 0.2 }, { ...rise, offset: 0.38 }, { transform: "none", color: ink, offset: 1 }], { ...KNOCK, delay })
        .onfinish = () => {
        b.falling.delete(i);
        if (!b.falling.size) setHit(false); // an ordinary heading again
      };
    });
  };
  const strike = (list: number[], side: number, apart = 0) => {
    const b = brush.current;
    const fresh = list.filter((i) => !b.falling.has(i));
    if (!fresh.length) return;
    fresh.forEach((i, n) => {
      b.falling.add(i);
      b.due.push([i, side, n * apart]);
    });
    if (hit) return knock();
    setSpots(b.places);
    setHit(true); // the letters are laid over the words, and then they can fall
  };
  useLayoutEffect(() => {
    if (hit) knock();
  }, [hit]);
  useEffect(() => {
    if (!hit) return;
    // the words have moved, or are to stand still: what lies over them is taken away
    const drop = () => {
      brush.current.falling.clear();
      brush.current.due = [];
      setHit(false);
    };
    const calm = window.matchMedia(CALM);
    window.addEventListener("resize", drop);
    window.addEventListener("beforeprint", drop);
    calm.addEventListener("change", drop);
    return () => {
      window.removeEventListener("resize", drop);
      window.removeEventListener("beforeprint", drop);
      calm.removeEventListener("change", drop);
    };
  }, [hit]);

  const spot = (e: PointerEvent) => {
    const b = brush.current;
    const box = title.current!.getBoundingClientRect();
    if (!hit) b.places = placesOf(title.current!);
    return { x: e.clientX - box.left, y: e.clientY - box.top };
  };
  const onMove = (e: PointerEvent) => {
    const b = brush.current;
    // not while the page moves under a still cursor, and not while the words are being selected
    if (!plain || e.pointerType !== "mouse" || e.buttons || !(e.movementX || e.movementY) || window.matchMedia(CALM).matches) return;
    const { x, y } = spot(e);
    const from = Number.isNaN(b.x) ? x : b.x;
    b.x = x;
    strike(brushed(b.places, from, x, y), x < from ? -1 : 1);
  };
  const onTap = (e: PointerEvent) => {
    if (!plain || e.pointerType === "mouse" || window.matchMedia(CALM).matches) return;
    const { x, y } = spot(e);
    const [i] = brushed(brush.current.places, x, x + 1, y);
    if (i !== undefined) strike([i, i - 1, i + 1].filter((k) => KNOCKED[k]), x % 2 < 1 ? 1 : -1, SPREAD);
  };

  const loose = (!plain || hit) && spots.length > 0;
  const turn = typeof window !== "undefined" && window.innerWidth < 768 ? 0.7 : 1;
  return (
    // "drawn" tells ui/arrive that this heading brings its own colour.
    <h2
      ref={title}
      id="work-title"
      className="h2 drawn relative"
      style={loose ? { WebkitTextFillColor: "transparent" } : undefined}
      onPointerMove={onMove}
      onPointerLeave={() => (brush.current.x = NaN)}
      onPointerUp={onTap}
    >
      {WORDS}
      {loose && (
        <span aria-hidden className="pointer-events-none absolute inset-0 select-none">
          {[...WORDS].map((letter, i) => {
            const { x, y, h } = spots[i];
            const [deg, down] = plain ? [0, 0] : KNOCKED[i] ?? [0, 0];
            const style: CSSProperties = {
              left: x, top: y, height: h, lineHeight: `${h}px`, transformOrigin: "50% 85%",
              WebkitTextFillColor: "currentcolor",
              transform: deg ? `translateY(${(down * turn).toFixed(3)}em) rotate(${(deg * turn).toFixed(1)}deg)` : undefined,
            };
            return <span key={i} ref={(n) => (letters.current[i] = n)} data-letter={letter} className="absolute whitespace-pre before:content-[attr(data-letter)]" style={style} />;
          })}
        </span>
      )}
    </h2>
  );
}
