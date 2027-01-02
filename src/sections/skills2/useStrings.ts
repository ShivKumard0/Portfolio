import { RefObject, useEffect, useRef } from "react";
import { FOUR } from "../../ui/weave";
import { onPageScroll } from "../../ui/scroll/page";
import { glideIntoView, readRoom } from "../../ui/stage/stage";
import { OVER, RIBBON, STRIP, Span, TALL, THREAD, ribbonPicture, threadPicture } from "./band";

/*
 * Each list hangs from a string. Touch the list and its string swings, its words dip, and the first time
 * the string weaves itself into ribbon. When all four are ribbon they join into one band. The first string
 * weaves by itself once the list comes to rest, and leaves the others for the cursor. Without a mouse all
 * of them weave as the page scrolls past them, and a tap plucks. Frames run only while something moves.
 */

// All times in ms, all distances in CSS px.
const RUN = 420;
const STAGGER = 80;
const TIGHT = 260;
const PULL = 26;
const SWING = 520;
/** A string takes a new stroke this soon after the last, so it can be strummed. */
const AGAIN = 70;
/** While the last stroke dies away under it. */
const YIELD = 70;
/** Its words wait longer, so the list never shivers. */
const WORDS = 560;
const WEAVE_FROM = 80;
const WEAVE_FOR = 420;
/** A string that weaves by itself goes the whole way from its left end, so it takes a little longer. */
const WEAVE_ALONE = 640;
/** The width over which a thread fattens into ribbon. */
const FRONT = 20;
const JOIN_AFTER = 140;
/** Two threads meet across each gap, then fatten into ribbon. */
const MEET_FOR = 170;
const JOIN_FOR = 430;
const SWELL_FOR = 800;
const SWELL_HIGH = 9.5;
const SWELL = 100;
/** Once joined, each stroke also runs out along the band, both ways, and fades. */
const RIPPLE_FOR = 800;
const RIPPLE_HIGH = 7;
const RIPPLE = 60;
/** How fast it runs, px per ms: from one end of the band to the other in its time. */
const RIPPLE_RUN = 1.8;
const ROLL_FOR = 650;
/** How long a tap waits for the page to glide its string into view. */
const WAIT = 800;
/** The list has come to rest once the page has been still for this long. */
const REST = 350;
/** Looks again this long after the threads are first drawn, in case the page was too busy to hear them called. */
const AGAIN_LOOK = [350, 1500];
const DIP: Keyframe[] = [
  { transform: "none" },
  { transform: "translateY(3px)", easing: "ease-in-out" },
  { transform: "translateY(-1px)", easing: "ease-in-out" },
  { transform: "none" },
];

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const out = (t: number) => 1 - (1 - clamp(t)) ** 3;
const inOut = (t: number) => 0.5 - Math.cos(Math.PI * clamp(t)) / 2;

/** The shape of a plucked string: still at both ends, highest at `peak`, and round over most of its height. */
function bow(u: number, peak: number) {
  const v = clamp(u < peak ? u / peak : (1 - u) / (1 - peak));
  const q = (v - 0.4) / 0.6;
  return (q > 0 ? 0.4 + 0.6 * (q - (q * q) / 2) : v) / 0.7;
}

/** Pulled aside in the first moment, then let go. */
function swing(t: number) {
  if (t <= 0 || t >= SWING) return 0;
  if (t < PULL) return 9 * Math.sin((Math.PI / 2) * (t / PULL));
  const free = t - PULL;
  return 9 * Math.exp(-free / 150) * Math.cos(2 * Math.PI * 0.006 * free) * (1 - (t / SWING) ** 4);
}

/** The height of a ripple `off` px beyond the end of its own string, `t` ms after the stroke. */
function ripple(t: number, off: number) {
  if (t <= 0 || t >= RIPPLE_FOR) return 0;
  const gone = RIPPLE_RUN * t - 60;
  const near = (off - gone) / RIPPLE;
  return RIPPLE_HIGH * Math.exp(-near * near - Math.max(0, gone) / 520) * Math.min(1, t / 90) * (1 - (t / RIPPLE_FOR) ** 4);
}

/** Strokes add up. However hard it is strummed, a string stays inside its canvas. */
const hold = (y: number) => (Math.abs(y) <= SWELL_HIGH ? y : Math.sign(y) * (SWELL_HIGH + 2 * (1 - Math.exp((SWELL_HIGH - Math.abs(y)) / 2))));

interface Stroke {
  at: number;
  /** Where along the string, 0 to 1. */
  peak: number;
  /** Positive when the string is pushed down. 1 is a full stroke. */
  push: number;
  /** It runs on past the ends of its own string. */
  far: boolean;
}

interface Str {
  el: HTMLElement;
  items: HTMLElement[];
  line: Line;
  /** Edges on the canvas, in its own pixels. */
  a: number;
  b: number;
  /** The list's box from the corner of the whole block. */
  box: { left: number; top: number; right: number; bottom: number };
  arrival: "waiting" | "coming" | "here";
  cameAt: number;
  strokes: Stroke[];
  struckAt: number;
  dippedAt: number;
  wovenAt: number;
  wovenFrom: number;
  wovenFor: number;
  woven: boolean;
  moved: boolean;
}

interface Line {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D | null;
  strs: Str[];
  thread: HTMLCanvasElement | null;
  ribbon: HTMLCanvasElement | null;
  /** The whole line was moving in the last frame, gaps and all. */
  moved: boolean;
}

export function useStrings(ref: RefObject<HTMLDivElement>, still: boolean) {
  /** What the visitor has woven so far. It outlives a resize. */
  const kept = useRef({ woven: [false, false, false, false], here: [false, false, false, false], joined: false });

  useEffect(() => {
    const list = ref.current;
    if (!list) return;
    const done = kept.current;
    const canvases = [...list.querySelectorAll<HTMLCanvasElement>(":scope > canvas")];
    const strs: Str[] = [...list.querySelectorAll<HTMLElement>(".skills-group")].map((el, i) => ({
      el,
      items: [...el.querySelectorAll("li")],
      line: null!,
      a: 0,
      b: 0,
      box: { left: 0, top: 0, right: 0, bottom: 0 },
      arrival: still || done.here[i] ? "here" : "waiting",
      cameAt: 0,
      strokes: [],
      struckAt: -Infinity,
      dippedAt: -Infinity,
      wovenAt: 0,
      wovenFrom: 0,
      wovenFor: WEAVE_FOR,
      woven: still || done.woven[i],
      moved: false,
    }));
    let lines: Line[] = [];
    let ratio = 1;
    let drawn = "";
    let near = false;
    let joined = still || done.joined;
    let joinAt = 0;
    let frame = 0;
    /** A tap whose string is still out of sight while the page glides to it. */
    let owed: { s: Str; at: number; until: number } | null = null;
    const dips = new Set<Animation>();
    const timers = new Set<number>();
    const touch = window.matchMedia("(hover: none)").matches;
    /** The first string has shown what strings do, or the visitor has. On a touch screen each shows it by itself. */
    let shown = still || touch || done.woven.some(Boolean);
    let resting = 0;

    // ── Drawing ────────────────────────────────────────────────

    /** A band is held at both its ends, and eases up from them. */
    const held = (l: Line, x: number) => inOut(x / ratio / 120) * inOut((l.canvas.width - x) / ratio / 120);

    const swellAt = (now: number, line: Line, x: number) => {
      const t = joinAt ? (now - joinAt - JOIN_FOR) / SWELL_FOR : -1;
      if (t <= 0 || t >= 1 || line.strs.length < 2) return 0;
      const width = line.canvas.width / ratio;
      const from = x / ratio;
      const off = (from - (-2 * SWELL + (width + 4 * SWELL) * t)) / SWELL;
      return SWELL_HIGH * Math.exp(-off * off) * held(line, x);
    };

    /** Everything that runs along a whole line at `x`: the swell, and ripples from strokes on any of its strings. */
    function along(now: number, l: Line, x: number) {
      let y = swellAt(now, l, x);
      for (const { strokes, a, b } of l.strs)
        for (const k of strokes)
          if (k.far) {
            y += k.push * held(l, x) * (ripple(now - k.at, (x - b) / ratio) + ripple(now - k.at, (a - x) / ratio));
          }
      return y;
    }

    /** Copies a stretch of a picture that lies still. */
    const lay = (l: Line, from: HTMLCanvasElement | null, x: number, w: number) => {
      if (from && l.ctx && w > 0) l.ctx.drawImage(from, x, 0, w, from.height, x, middle(l, from.height), w, from.height);
    };
    const middle = (l: Line, h: number) => Math.round((l.canvas.height - h) / 2);

    /**
     * Copies a stretch in narrow upright slices, each moved to the string's height there and slanted to meet
     * the next, so the curve is smooth. `tall` is the height to draw at, px, if not the picture's own.
     */
    function bend(
      l: Line,
      a: number,
      b: number,
      lift: (x: number) => number,
      pick: (x: number) => { from: HTMLCanvasElement | null; tall?: number }
    ) {
      const { ctx } = l;
      if (!ctx) return;
      const step = Math.max(1, Math.round(2 * ratio));
      let y = lift(a) * ratio;
      for (let x = a; x < b; x += step) {
        const w = Math.min(step, b - x);
        const next = lift(x + w) * ratio;
        const { from, tall } = pick(x + w / 2);
        if (from) {
          const h = tall ? tall * ratio : from.height;
          const top = tall ? (l.canvas.height - h) / 2 : middle(l, h);
          // A slant of exactly 0 would make the browser round the slice to a whole pixel.
          ctx.setTransform(1, (next - y) / w || 1e-4, 0, 1, x, top + y);
          ctx.drawImage(from, x, 0, w, from.height, 0, 0, w, h);
        }
        y = next;
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
    }

    /** The whole line moves, gaps and all. */
    const lively = (now: number, l: Line) =>
      (joinAt > 0 && l.strs.length > 1 && now > joinAt + JOIN_FOR) || l.strs.some((s) => s.strokes.some((k) => k.far));

    function paintString(s: Str, now: number) {
      const { line: l, a, b } = s;
      if (!l.ctx) return;
      l.ctx.clearRect(a, 0, b - a, l.canvas.height);
      if (s.arrival === "waiting") return;
      const since = s.arrival === "coming" ? now - s.cameAt : Infinity;
      if (since < RUN) {
        const w = out(since / RUN) * (b - a);
        if (since <= 0 || w < 1) return;
        const h = l.thread?.height ?? 0;
        l.ctx.save();
        l.ctx.beginPath();
        l.ctx.roundRect(a, Math.round((l.canvas.height - h) / 2), w, h, h / 2);
        l.ctx.clip();
        lay(l, l.thread, a, b - a);
        l.ctx.restore();
        return;
      }
      const tight = since < RUN + TIGHT ? (since - RUN) / TIGHT : 1;
      const pull = tight < 1 ? 3 * Math.sin(2 * Math.PI * tight) * (1 - tight) : 0;
      const hits = s.strokes
        .map((k, i) => {
          const next = s.strokes[i + 1];
          const left = next ? 1 - inOut((now - next.at) / YIELD) : 1;
          return { y: swing(now - k.at) * k.push * left, peak: k.peak };
        })
        .filter((k) => k.y);
      const weaving = s.wovenAt > 0;
      if (!hits.length && !pull && !weaving && !lively(now, l)) return lay(l, s.woven ? l.ribbon : l.thread, a, b - a);

      const p = weaving ? inOut((now - s.wovenAt - WEAVE_FROM) / s.wovenFor) : 0;
      const reach = FRONT * ratio;
      const from = a + s.wovenFrom * (b - a);
      const left = from - p * (from - a + reach);
      const right = from + p * (b - from + reach);
      bend(
        l,
        a,
        b,
        (x) => {
          const u = (x - a) / (b - a);
          return hold(hits.reduce((y, k) => y + k.y * bow(u, k.peak), pull * bow(u, 0.5) + along(now, l, x)));
        },
        (x) => {
          const k = s.woven ? 1 : p > 0 ? clamp((x < from ? x - left : right - x) / reach) : 0;
          return { from: k ? l.ribbon : l.thread, tall: k && k < 1 ? THREAD + (RIBBON - THREAD) * k : undefined };
        }
      );
    }

    /** The stretch between two ribbons: empty, closing from both sides, or cloth. */
    function paintGap(l: Line, i: number, now: number) {
      const a = l.strs[i].b;
      const b = l.strs[i + 1].a;
      if (!l.ctx) return;
      l.ctx.clearRect(a, 0, b - a, l.canvas.height);
      const since = joined ? Infinity : joinAt ? now - joinAt : 0;
      if (since <= 0) return;
      const lift = (x: number) => hold(along(now, l, x));
      if (since >= JOIN_FOR) {
        if (lively(now, l)) bend(l, a, b, lift, () => ({ from: l.ribbon }));
        else lay(l, l.ribbon, a, b - a);
        return;
      }
      const half = (b - a) / 2;
      const reach = FRONT * ratio;
      const nose = (THREAD / 2) * ratio;
      // How far in from each side the thread has come, and after it the cloth.
      const tip = out(since / MEET_FOR) * (half + nose);
      const front = inOut((since - MEET_FOR * 0.6) / (JOIN_FOR - MEET_FOR * 0.6)) * (half + reach);
      bend(l, a, b, lift, (x) => {
        const deep = Math.min(x - a, b - x);
        const k = clamp((front - deep) / reach);
        if (k) return { from: l.ribbon, tall: k < 1 ? THREAD + (RIBBON - THREAD) * k : undefined };
        const left = (tip - deep) / nose;
        if (left <= 0) return { from: null };
        return { from: l.thread, tall: left < 1 ? THREAD * Math.sqrt(1 - (1 - left) ** 2) : undefined };
      });
    }

    function paintAll(now = performance.now()) {
      for (const l of lines) {
        l.strs.forEach((s) => paintString(s, now));
        l.strs.slice(1).forEach((_, i) => paintGap(l, i, now));
      }
    }

    // ── Time ───────────────────────────────────────────────────

    const moving = (s: Str, now: number) => s.arrival === "coming" || s.wovenAt > 0 || s.strokes.length > 0 || lively(now, s.line);

    /** Moves everything whose time is up into its resting state. */
    function settle(now: number) {
      strs.forEach((s, i) => {
        if (s.arrival === "coming" && now >= s.cameAt + RUN + TIGHT) s.arrival = "here";
        if (s.strokes.length) s.strokes = s.strokes.filter((k) => now < k.at + (k.far ? RIPPLE_FOR : SWING));
        if (s.wovenAt && now >= s.wovenAt + WEAVE_FROM + s.wovenFor) {
          s.wovenAt = 0;
          s.woven = true;
        }
        if (still) return;
        done.here[i] ||= s.arrival === "here";
        done.woven[i] ||= s.woven;
      });
      if (!joined && !joinAt && strs.every((s) => s.woven)) {
        const wide = lines.filter((l) => l.strs.length > 1);
        if (wide.length) {
          // The join plays once, so it waits until it can be seen. `back` wakes it.
          if (wide.some((l) => inSight(l.strs[0]))) {
            joinAt = now + JOIN_AFTER;
            swell();
          }
        } else {
          joined = true;
          if (now < Infinity) roll(now);
        }
      }
      if (joinAt && now >= joinAt + JOIN_FOR + SWELL_FOR) {
        joinAt = 0;
        joined = true;
      }
      if (!still) done.joined ||= joined;
    }

    function tick(time: number) {
      const now = Math.max(time, 0);
      if (owed) {
        const { s, at, until } = owed;
        const seen = inSight(s);
        // The page did not bring the string into view, so it stays as it is for a press that can show it.
        if (seen || now > until) owed = null;
        if (seen) pluck(s, at);
      }
      settle(now);
      let busy = joinAt > 0 || !!owed;
      for (const l of lines) {
        for (const s of l.strs) {
          const on = moving(s, now);
          if (on || s.moved) paintString(s, now);
          s.moved = on;
          busy ||= on;
        }
        const all = joinAt > 0 || lively(now, l);
        if (all || l.moved) l.strs.slice(1).forEach((_, i) => paintGap(l, i, now));
        l.moved = all;
      }
      frame = busy ? requestAnimationFrame(tick) : 0;
    }
    const wake = () => {
      if (!frame && lines.length) frame = requestAnimationFrame(tick);
    };

    /** Ends every movement at once, in the state it was heading for. */
    function finish() {
      cancelAnimationFrame(frame);
      frame = 0;
      owed = null;
      dips.forEach((d) => d.cancel());
      dips.clear();
      strs.forEach((s) => {
        s.strokes = [];
        s.moved = false;
      });
      settle(Infinity);
      settle(Infinity);
      lines.forEach((l) => (l.moved = false));
      if (lines.length) paintAll();
    }

    // ── Words ──────────────────────────────────────────────────

    function dip(el: HTMLElement, delay: number) {
      const d = el.animate(DIP, { duration: 260, delay, composite: "add" });
      dips.add(d);
      d.onfinish = () => dips.delete(d);
    }

    /** All the words of a list dip, row by row. */
    function dipAll(s: Str, now: number, wait: number) {
      if (now - s.dippedAt < WORDS) return;
      s.dippedAt = now;
      const top = s.items[0]?.offsetTop ?? 0;
      const row = s.items.length > 1 ? s.items[1].offsetTop - top : 1;
      s.items.forEach((el) => dip(el, wait + (22 * (el.offsetTop - top)) / (row || 1)));
    }

    /** The band's one swell passes over every word, and each dips as it goes by. */
    function swell() {
      if (joinAt === Infinity) return;
      for (const l of lines) {
        if (l.strs.length < 2) continue;
        const edge = l.canvas.getBoundingClientRect();
        for (const s of l.strs)
          s.items.forEach((el) => {
            const x = el.getBoundingClientRect().left + 40 - edge.left;
            const passes = (x + 2 * SWELL) / (edge.width + 4 * SWELL);
            dip(el, JOIN_AFTER + JOIN_FOR + passes * SWELL_FOR - 60);
          });
      }
    }

    /**
     * One string to a line, as on a phone, and nothing to join: the last one woven sends the swell down the
     * lists on screen instead, each ribbon and then its words.
     */
    function roll(now: number) {
      const corner = list!.getBoundingClientRect().top;
      const shown: { y: number; go: (wait: number) => void }[] = [];
      for (const s of strs) {
        shown.push({ y: corner + s.box.top, go: (wait) => s.strokes.push({ at: now + wait, peak: 0.5, push: 0.8, far: false }) });
        s.items.forEach((el) => shown.push({ y: el.getBoundingClientRect().top, go: (wait) => dip(el, wait) }));
      }
      const { head, window: foot } = readRoom();
      const seen = shown.filter(({ y }) => y >= head && y < foot);
      const ys = seen.map(({ y }) => y);
      const [top, bottom] = [Math.min(...ys), Math.max(...ys)];
      seen.forEach(({ y, go }) => go((ROLL_FOR * (y - top)) / (bottom - top || 1)));
    }

    // ── Plucking ───────────────────────────────────────────────

    /** The string is clear of the header and inside the window, so what it does is seen. */
    function inSight(s: Str) {
      const top = list!.getBoundingClientRect().top + s.box.top;
      return top >= readRoom().head - 1 && top + STRIP <= window.innerHeight + 1;
    }

    /** `at` is where along the string, 0 to 1. `way` is 1 when it is pushed down. */
    function pluck(s: Str, at = 0.5, way: 1 | -1 = 1) {
      const now = performance.now();
      if (!lines.length || now - s.struckAt < AGAIN) return;
      strs.forEach((o) => {
        if (o.arrival === "here" || (o.arrival === "waiting" && o !== s)) return;
        o.arrival = "here";
      });
      // Every string and gap is painted once more, so one the browser has lost comes back.
      strs.forEach((o) => (o.moved = true));
      lines.forEach((l) => (l.moved = true));
      shown = true;
      s.struckAt = now;
      // It starts from wherever the last stroke has the string, so it never snaps.
      s.strokes.push({ at: now, peak: clamp(at, 0.25, 0.75), push: way, far: joined && s.line.strs.length > 1 });
      if (!s.woven && (!s.wovenAt || now < s.wovenAt + WEAVE_FROM)) {
        s.wovenAt = now;
        s.wovenFrom = clamp(at);
        s.wovenFor = WEAVE_FOR;
      }
      dipAll(s, now, 60);
      wake();
    }

    const share = (s: Str, x: number) => (x - s.box.left) / (s.box.right - s.box.left);
    const over = (x: number, y: number) =>
      strs.find(({ box }) => x >= box.left && x <= box.right && y >= box.top && y <= box.bottom);

    let last: { x: number; y: number; t: number } | null = null;
    let under: Str | undefined;

    /** Listens to the whole window, so it knows a cursor that moved from one that the page moved under. */
    function onMove(e: PointerEvent) {
      if (e.pointerType === "touch") return;
      const from = last;
      last = { x: e.clientX, y: e.clientY, t: e.timeStamp };
      if (!from || (from.x === last.x && from.y === last.y)) return;
      if (!(e.target instanceof Element) || !e.target.closest("#skills")) {
        under = undefined;
        return;
      }
      if (e.buttons) return;
      const corner = list!.getBoundingClientRect();
      const [x0, y0] = [from.x - corner.left, from.y - corner.top];
      const [x1, y1] = [last.x - corner.left, last.y - corner.top];
      const far = Math.hypot(x1 - x0, y1 - y0);
      // A fast sweep can step right over a list between two events, so walk the way it went.
      // After a pause and a leap the cursor has been outside the window, and there is no way to walk.
      const steps = far > 80 && last.t - from.t > 120 ? 1 : Math.ceil(far / 40);
      for (let i = 1; i <= steps; i++) {
        const [px, x] = [x0 + ((x1 - x0) * (i - 1)) / steps, x0 + ((x1 - x0) * i) / steps];
        const [py, y] = [y0 + ((y1 - y0) * (i - 1)) / steps, y0 + ((y1 - y0) * i) / steps];
        for (const s of strs) {
          const mid = s.box.top + STRIP / 2;
          if (steps === 1 && far > 80) break;
          if (py < mid === y < mid) continue;
          const cross = px + ((x - px) * (mid - py)) / (y - py);
          if (cross >= s.box.left && cross <= s.box.right && inSight(s)) pluck(s, share(s, cross), y > py ? 1 : -1);
        }
        const now = over(x, y);
        if (now && now !== under) {
          // With its string out of sight a list stays quiet, and answers once the string shows.
          if (!inSight(now)) {
            under = undefined;
            continue;
          }
          // Coming down onto the string from above, the stroke is the crossing that follows.
          if (py >= now.box.top || y >= now.box.top + STRIP / 2) pluck(now, share(now, x));
        }
        under = now;
      }
    }

    function onClick(e: MouseEvent) {
      const s = strs.find(({ el }) => el.contains(e.target as Node));
      if (!s) return;
      // A click without a pointer is Enter, Space or a screen reader.
      const byHand = e.detail > 0;
      if (byHand && !getSelection()?.isCollapsed) return;
      const at = byHand ? share(s, e.clientX - list!.getBoundingClientRect().left) : 0.5;
      glideIntoView(window.matchMedia("(min-width: 1024px)").matches ? list : s.el);
      if (inSight(s)) return pluck(s, at);
      // The string cannot be seen yet. The words answer the press at once, and the string plays if the page glides to it.
      dipAll(s, performance.now(), 0);
      owed = { s, at, until: performance.now() + WAIT };
      wake();
    }

    // ── Layout ─────────────────────────────────────────────────

    function build() {
      if (!near || !list) return;
      ratio = Math.min(2, window.devicePixelRatio || 1);
      const corner = list.getBoundingClientRect();
      const boxes = strs.map(({ el }) => {
        const r = el.getBoundingClientRect();
        return { left: r.left - corner.left, top: r.top - corner.top, right: r.right - corner.left, bottom: r.bottom - corner.top };
      });
      const key = `${ratio}|${boxes.map((b) => Object.values(b).map((n) => n.toFixed(1))).join("|")}`;
      if (key === drawn || !corner.width) return;
      const first = !drawn;
      drawn = key;
      const rows = new Map<number, number[]>();
      boxes.forEach((b, i) => {
        const top = Math.round(b.top);
        rows.set(top, [...(rows.get(top) ?? []), i]);
      });
      lines = [...rows.values()].map((members, n) => {
        const canvas = canvases[n];
        const { left, top } = boxes[members[0]];
        const width = boxes[members[members.length - 1]].right - left;
        const spans: Span[] = members.map((i) => ({
          x0: boxes[i].left - left,
          x1: boxes[i].right - left,
          thread: ink(strs[i].el),
          dye: FOUR[i],
        }));
        canvas.width = Math.round(width * ratio);
        canvas.height = Math.round(TALL * ratio);
        Object.assign(canvas.style, {
          display: "block",
          left: `${left}px`,
          top: `${top - OVER}px`,
          width: `${canvas.width / ratio}px`,
          height: `${canvas.height / ratio}px`,
        });
        const line: Line = {
          canvas,
          ctx: canvas.getContext("2d"),
          strs: members.map((i) => strs[i]),
          thread: threadPicture(width, ratio, spans),
          ribbon: ribbonPicture(width, ratio, spans),
          moved: false,
        };
        members.forEach((i, k) => {
          strs[i].line = line;
          strs[i].box = boxes[i];
          strs[i].a = Math.round(spans[k].x0 * ratio);
          strs[i].b = Math.round(spans[k].x1 * ratio);
        });
        return line;
      });
      canvases.slice(lines.length).forEach((c) => {
        c.width = 0;
        c.style.display = "none";
      });
      if (first) paintAll();
      else finish();
      // His own threads stay in the page until these are painted over them.
      if (lines.every((l) => l.ctx && l.thread && l.ribbon)) list.dataset.drawn = "";
      if (first) AGAIN_LOOK.forEach((ms) => later(ms, mend));
    }
    const later = (ms: number, run: () => void) => {
      const id = window.setTimeout(() => {
        timers.delete(id);
        run();
      }, ms);
      timers.add(id);
      return id;
    };

    const sizes = new ResizeObserver(build);
    sizes.observe(list);
    window.addEventListener("resize", build);

    const nearby = new IntersectionObserver(
      ([e]) => {
        near ||= e.isIntersecting;
        build();
        look();
      },
      { rootMargin: "800px" }
    );
    nearby.observe(list);

    /** Runs these threads out, left to right, one after the other. */
    function come(coming: Str[]) {
      if (coming.length) near = true;
      build();
      coming.forEach((s, i) => {
        s.arrival = "coming";
        s.cameAt = performance.now() + i * STAGGER;
      });
      wake();
    }

    /** This string weaves itself from its left end, as soon as its thread is there. Returns when, ms. */
    function weaveAlone(s: Str, wait = 0) {
      const ready = s.arrival === "coming" ? s.cameAt + RUN + TIGHT : 0;
      const from = Math.max(performance.now() + wait, ready);
      s.wovenAt = from - WEAVE_FROM;
      s.wovenFrom = 0;
      s.wovenFor = WEAVE_ALONE;
      wake();
      return from;
    }

    /** The first list answers once by itself, words and all. The others are left for the cursor. */
    function show() {
      if (shown || !lines.length || !inSight(strs[0])) return;
      shown = true;
      const now = performance.now();
      dipAll(strs[0], now, weaveAlone(strs[0]) - now);
    }

    // On a phone a title is never seen without its thread, so the thread starts as it enters.
    const enters = window.matchMedia("(min-width: 768px)").matches ? 0.88 : 1;
    /** Where the page is now decides which threads run out. It can be asked at any time, and misses none. */
    function look() {
      window.clearTimeout(resting);
      if (!near || still) return;
      const coming: Str[] = [];
      for (const s of strs) {
        if (s.arrival !== "waiting") continue;
        const top = s.el.getBoundingClientRect().top;
        // Gone by, or the reader comes up from below: it is simply there.
        if (top + STRIP < 0) {
          s.arrival = "here";
          s.moved = true;
          wake();
        } else if (top < window.innerHeight * enters) coming.push(s);
      }
      if (coming.length) come(coming);
      if (!shown && inSight(strs[0]) && strs[0].el.getBoundingClientRect().top < window.innerHeight * 0.6)
        resting = window.setTimeout(show, REST);
      if (shown && strs.every((s) => s.arrival !== "waiting")) unlook();
    }
    let unlook = () => {};

    function mend() {
      look();
      if (!frame && lines.length) paintAll();
    }

    /** The browser may take a picture back when the computer runs short. His own threads stand in until it is drawn again. */
    const lost = () => delete list.dataset.drawn;
    const restored = () => {
      drawn = "";
      build();
    };
    canvases.forEach((c) => {
      c.addEventListener("contextlost", lost);
      c.addEventListener("contextrestored", restored);
    });

    const stops: (() => void)[] = [];
    if (!still) {
      unlook = onPageScroll(look);

      // A plain list does not look touchable, and nobody can hover it, so each string weaves itself once as
      // its list reaches the middle of the window.
      if (touch) {
        const middle = new IntersectionObserver(
          (entries) => {
            const now = strs.filter(({ el }) => entries.some((e) => e.isIntersecting && e.target.parentElement === el));
            come(now.filter((s) => s.arrival === "waiting"));
            now.forEach((s, i) => {
              middle.unobserve(s.el.querySelector(".skills-strip")!);
              if (!s.woven && !s.wovenAt) weaveAlone(s, i * STAGGER);
            });
          },
          { rootMargin: `-${readRoom().head}px 0px -42% 0px`, threshold: 0.9 }
        );
        strs.forEach((s) => !s.woven && middle.observe(s.el.querySelector(".skills-strip")!));
        stops.push(() => middle.disconnect());
      }

      const seen = new IntersectionObserver(([e]) => {
        window.removeEventListener("pointermove", onMove);
        last = null;
        under = undefined;
        if (!e.isIntersecting) {
          if (frame) finish();
          return;
        }
        window.addEventListener("pointermove", onMove, { passive: true });
        later(REST, mend);
      });
      seen.observe(list);

      // All four were woven but the reader had moved on before they joined: they join on the way back.
      const back = new IntersectionObserver(() => !joined && strs.every((s) => s.woven) && wake(), {
        rootMargin: `-${readRoom().head}px 0px 0px 0px`,
        threshold: 1,
      });
      strs.forEach(({ el }) => back.observe(el.querySelector(".skills-strip")!));
      list.addEventListener("click", onClick);
      stops.push(
        () => unlook(),
        () => seen.disconnect(),
        () => back.disconnect(),
        () => window.removeEventListener("pointermove", onMove),
        () => list.removeEventListener("click", onClick)
      );
    }

    return () => {
      stops.forEach((stop) => stop());
      timers.forEach((id) => window.clearTimeout(id));
      window.clearTimeout(resting);
      cancelAnimationFrame(frame);
      dips.forEach((d) => d.cancel());
      sizes.disconnect();
      nearby.disconnect();
      window.removeEventListener("resize", build);
      delete list.dataset.drawn;
      canvases.forEach((c) => {
        c.style.display = "none";
        c.removeEventListener("contextlost", lost);
        c.removeEventListener("contextrestored", restored);
      });
    };
  }, [ref, still]);
}

/** The thread colour set on this list, as a colour a canvas can read. */
function ink(el: HTMLElement) {
  const thread = el.querySelector(".thread");
  const parts = thread ? getComputedStyle(thread).getPropertyValue("--c").trim().split(/\s+/) : [];
  return parts.length === 3 ? `rgb(${parts.join(",")})` : "rgb(27,33,96)";
}
