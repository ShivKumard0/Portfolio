import { Fragment, PointerEvent, useLayoutEffect, useRef, useState } from "react";
import { request } from "../../data/content";
import { reducedMotion } from "../../ui/scroll/page";
import { rng } from "../../ui/weave";

/*
 * A vague request on one sheet of paper. Shaken, its filler comes loose letter by letter and lies in a
 * heap, and the words that matter close up into one clear sentence. Every resting place is worked out
 * beforehand, so it always ends the same.
 */

const FILLER = request.before.split(" ");
const KEPT = request.kept.split(" ");
const BEFORE = `${request.before} ${request.kept}`;

const READ = 3200; // still, so it can be read before anything falls
const SHAKE = 780; // five dying swings, so the last letters are still being shaken off
const LEAVING = 640;
const BACK = 380;
const TOSS = 200; // the same, when it is thrown back by hand
const AGAIN = 700;
const G = 0.0022; // px per ms², the site's own fall
const FIRST = 300; // when the first words leave
const SLIDE = 420;
const LEAN = 1; // how the sheet hangs at rest, degrees
const PALE = 0.5; // dark ink stays, pale ink goes
const HOP = 180;

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (v: number) => (v < 0.5 ? 4 * v ** 3 : 1 - (2 - 2 * v) ** 3 / 2);
const part = (v: number, a: number, b: number) => {
  const u = clamp((v - a) / (b - a));
  return u * u * (3 - 2 * u);
};

interface Loose {
  el: HTMLElement;
  /** Centre of the ink on the line, px on the sheet, and its size. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** From there to its place in the heap. */
  dx: number;
  dy: number;
  turn: number;
  leave: number;
  /** How long it falls, and how much of its speed the first bounce keeps. */
  time: number;
  bounce: number;
  /** How freely it slides when the sheet tips: the top of the heap more than the bottom. */
  give: number;
  /** Where a mouse has pushed it since, where to, and the hop it is in. */
  nx: number;
  to: number;
  ny: number;
  hop: number;
  high: number;
}
/** A useful word: left edge and middle on its line, and the way to its place in the sentence. */
interface Kept {
  el: HTMLElement;
  x: number;
  y: number;
  w: number;
  h: number;
  dx: number;
  dy: number;
}

/** How far across and how far up at `v` of the slide. */
type Path = (v: number) => [number, number];
const PATHS: Path[] = [
  (v) => [part(v, 0, 1), part(v, 0, 1)],
  (v) => [part(v, 0.25, 1), part(v, 0, 0.75)],
  (v) => [part(v, 0, 0.75), part(v, 0.25, 1)],
  (v) => [part(v, 0.4, 1), part(v, 0, 0.6)],
  (v) => [part(v, 0, 0.6), part(v, 0.4, 1)],
  // Through the gap between two lines.
  ...[0, 0.06].map((later): Path => (v) => [part(v, 0.24 + later, 0.78), 0.45 * part(v, 0, 0.42) + 0.55 * part(v, 0.68, 1)]),
];
/** Words that share their old line and their new one travel together. */
interface Group {
  words: Kept[];
  leave: number;
  path: Path;
}

/** Finds each group the earliest and plainest way that never crosses another word. */
function route(groups: Group[], grow: number, em: number) {
  const spot = (k: Kept, [across, up]: [number, number]) => {
    const size = 1 + (grow - 1) * across;
    const left = k.x + k.dx * across;
    return { left, right: left + k.w * size, mid: k.y + k.dy * up, half: em * 0.42 * size };
  };
  const still = groups.map((g) => g.words.map((k) => spot(k, [0, 0])));
  groups.forEach((g, n) => {
    const from = n ? groups[n - 1].leave : FIRST;
    let least = Infinity;
    let best = { leave: from, path: PATHS[0] };
    for (let wait = n ? 130 : 0; wait <= (n ? 430 : 0) && wait < least; wait += 20) {
      PATHS.forEach((path, p) => {
        let cost = wait + p * 18;
        for (let t = 0; t <= SLIDE && cost < least; t += 20) {
          const mine = g.words.map((k) => spot(k, path(t / SLIDE)));
          const meets = groups.some((o, m) => {
            if (m === n) return false;
            const at = m < n && o.path(clamp((from + wait + t - o.leave) / SLIDE));
            return (at ? o.words.map((k) => spot(k, at)) : still[m]).some((b) =>
              mine.some((a) => a.left < b.right + 1 && b.left < a.right + 1 && Math.abs(a.mid - b.mid) < a.half + b.half)
            );
          });
          if (meets) {
            // Only if nothing else can be found, and then as late as possible.
            cost += 9999 - t;
            break;
          }
        }
        if (cost < least) {
          least = cost;
          best = { leave: from + wait, path };
        }
      });
    }
    Object.assign(g, best);
  });
}

/** Gives every loose letter a place in the heap, in the order they land: deep in the middle, one deep at the ends. */
function pile(letters: Loose[], width: number, floor: number, side: number, em: number) {
  const random = rng(29);
  const CELL = 3;
  const heap = new Float32Array(Math.ceil(width / CELL) + 1);
  const mound = (x: number) => em * 2.5 * Math.cos(clamp(Math.abs(x - width / 2) / (width * 0.45)) * 1.5);
  const order = [...letters].sort((a, b) => a.leave - b.leave);
  order.forEach((l, n) => {
    l.turn = (random() * 2 - 1) * 70;
    l.bounce = n < 20 ? 0.29 : 0.18;
    const s = Math.abs(Math.sin((l.turn * Math.PI) / 180));
    const c = Math.cos((l.turn * Math.PI) / 180);
    const halfW = (l.w * c + l.h * s) / 2;
    const halfH = (l.h * c + l.w * s) / 2;
    const want = width / 2 + (l.x - width / 2) * 0.75 + (random() * 2 - 1) * width * 0.05;
    let best = { cost: Infinity, x: want, base: 0 };
    for (let k = -24; k <= 24; k++) {
      const x = clamp(want + k * 5, side + halfW, width - side - halfW);
      let base = 0;
      for (let i = Math.floor((x - halfW * 0.72) / CELL); i <= (x + halfW * 0.72) / CELL; i++) base = Math.max(base, heap[i]);
      const cost = base - mound(x) + Math.abs(k) * 0.5;
      if (cost < best.cost) best = { cost, x, base };
    }
    // Letters catch in each other a little.
    const top = best.base + halfH * 2 * 0.74;
    for (let i = Math.floor((best.x - halfW) / CELL); i <= (best.x + halfW) / CELL; i++) heap[i] = Math.max(heap[i], top);
    l.dx = best.x - l.x;
    l.dy = floor - best.base - halfH - l.y;
    l.time = Math.sqrt((2 * l.dy) / G);
    l.give = 0.65 + 0.35 * clamp(best.base / (em * 2));
  });
  // The whole heap lies under the middle of the sentence, not to one side.
  const at = letters.map((l) => l.x + l.dx);
  const aside = (Math.min(...at) + Math.max(...at) - width) / 2;
  letters.forEach((l) => (l.dx -= aside));
}

/** Reads the size of the ink of each letter, which the page itself cannot tell. */
function inkOf(el: HTMLElement) {
  const style = getComputedStyle(el);
  const ctx = document.createElement("canvas").getContext("2d")!;
  ctx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  const line = parseFloat(style.lineHeight);
  return (char: string) => {
    const m = ctx.measureText(char);
    const base = (line + m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2;
    return { mid: base - (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2, h: m.actualBoundingBoxAscent + m.actualBoundingBoxDescent };
  };
}

function start(sheet: HTMLElement, tell: (clear: boolean) => void) {
  const all = (q: string) => [...sheet.querySelectorAll<HTMLElement>(q)];
  const looseEls = all(".req-loose");
  const keptEls = all(".req-line .req-kept");
  const goals = all(".req-goal .req-kept");
  const small = sheet.querySelector<HTMLElement>(".req-small")!;
  const capital = sheet.querySelector<HTMLElement>(".req-capital")!;
  let loose: Loose[] = [];
  let groups: Group[] = [];
  let grow = 1;
  let end = 0;
  /** The words have all landed by `said`. The last letter lands at `knock` and jolts the heap around it. */
  let said = 0;
  let knock = { t: 0, x: 0 };
  let wide = 0;
  let floor = 0;

  let at: "before" | "falling" | "after" | "back" = reducedMotion() ? "after" : "before";
  let begun = 0;
  let frame = 0;
  let last = 0;
  let timer = 0;
  /** The sheet on its pin: degrees off rest, and the swing it is in. */
  let tilt = 0;
  let sway: { from: number; to: number; begun: number; span: number; times: number } | null = null;
  let held = false;
  /** How far the heap has slid to the low side, px. */
  let slip = 0;
  /** The letters were thrown back by a drag, so they fall again in the same one. */
  let byHand = false;

  const measure = () => {
    [sheet, ...looseEls, ...keptEls].forEach((el) => (el.style.transform = "none"));
    const box = sheet.getBoundingClientRect();
    wide = box.width;
    const lip = sheet.querySelector<HTMLElement>(".req-lip")!.offsetHeight;
    const em = parseFloat(getComputedStyle(looseEls[0]).fontSize);
    // The turned-up edge hides a little of the lowest letters, and next to nothing of small ones.
    floor = box.height - lip + clamp((em - 18) * 0.4, 1, 4.5);
    const ink = inkOf(looseEls[0]);
    loose = looseEls.map((el) => {
      const r = el.getBoundingClientRect();
      const { mid, h } = ink(el.textContent!);
      el.style.transformOrigin = `50% ${mid}px`;
      const x = r.left - box.left + r.width / 2;
      return { el, x, y: r.top - box.top + mid, w: r.width, h, dx: 0, dy: 0, turn: 0, leave: 0, time: 0, bounce: 0, give: 1, nx: 0, to: 0, ny: 0, hop: 0, high: 0 };
    });
    const random = rng(7);
    const edge = loose.map((l) => l.x);
    const first = Math.min(...edge);
    const span = Math.max(...edge) - first;
    loose.forEach((l) => (l.leave = LEAVING * (((l.x - first) / span) * 0.82 + random() * 0.18)));
    pile(loose, wide, floor, wide * 0.05, em);

    grow = parseFloat(getComputedStyle(goals[0]).fontSize) / em;
    groups = [];
    let line = "";
    keptEls.forEach((el, i) => {
      const a = el.getBoundingClientRect();
      const b = goals[i].getBoundingClientRect();
      const lines = `${Math.round(a.top)} ${Math.round(b.top)}`;
      if (lines !== line) groups.push({ words: [], leave: 0, path: PATHS[0] });
      line = lines;
      const y = a.top - box.top + a.height / 2;
      groups[groups.length - 1].words.push({
        el,
        x: a.left - box.left,
        y,
        w: a.width,
        h: a.height,
        dx: b.left - a.left,
        dy: b.top - box.top + b.height / 2 - y,
      });
    });
    route(groups, grow, em);
    said = groups[groups.length - 1].leave + SLIDE;
    const latest = loose.reduce((a, b) => (b.leave + b.time > a.leave + a.time ? b : a));
    knock = { t: latest.leave + latest.time, x: latest.x + latest.dx };
    end = Math.max(said, knock.t + HOP, ...loose.map((l) => l.leave + l.time * (1 + 2 * l.bounce)));
  };

  const putLoose = (l: Loose, x: number, y: number, turn: number, pale: number) => {
    l.el.style.transform = pale ? `translate(${x}px,${y}px) rotate(${turn}deg)` : "";
    l.el.style.opacity = pale ? `${1 - (1 - PALE) * clamp(pale)}` : "";
  };
  const capitalise = (on: boolean) => {
    small.style.opacity = on ? "0" : "";
    capital.style.opacity = on ? "1" : "";
  };
  const hang = () => (sheet.style.transform = `rotate(${LEAN + tilt}deg)`);

  /** The useful words, `t` ms after the fall began. */
  const say = (t: number) => {
    for (const g of groups) {
      const [across, up] = g.path(clamp((t - g.leave) / SLIDE));
      const size = 1 + (grow - 1) * across;
      for (const k of g.words)
        k.el.style.transform = across || up ? `translate(${k.dx * across}px,${k.dy * up - ((size - 1) * k.h) / 2}px) scale(${size})` : "";
    }
    capitalise(t > groups[0].leave + SLIDE / 2);
  };

  /** The fall, `t` ms after it began. */
  const fall = (t: number) => {
    const jolt = clamp((t - knock.t) / HOP);
    for (const l of loose) {
      const gone = t - l.leave;
      if (gone <= 0) {
        putLoose(l, 0, 0, 0, 0);
        continue;
      }
      const hop = gone - l.time;
      let y = (G * gone ** 2) / 2;
      if (hop >= 0) {
        y = Math.min(l.dy, l.dy - (l.bounce * G * l.time * hop - (G * hop ** 2) / 2));
        if (jolt < 1) y -= 3 * Math.sin(jolt * Math.PI) * Math.exp(-Math.abs(l.x + l.dx - knock.x) / 110);
      }
      const u = clamp(gone / (l.time * (1 + 2 * l.bounce)));
      const out = u * (2 - u);
      putLoose(l, l.dx * out + slip * l.give * clamp(hop / 80), y, l.turn * out, gone / 110);
    }
    say(t);
  };

  /** The heap as it lies, with whatever a hand has done to it. */
  const lie = () => loose.forEach((l) => putLoose(l, l.dx + l.nx + slip * l.give, l.dy + l.ny, l.turn + slip * 0.8, 1));

  /** Everything back to the lines. The filler lifts first, then the words go back the way they came. */
  const gather = (u: number) => {
    const left = 1 - ease(clamp(u / 0.85));
    for (const l of loose) putLoose(l, (l.dx + l.nx + slip * l.give) * left, (l.dy + l.ny) * left, l.turn * left, (1 - u) * 6);
    say(said - (said - FIRST) * clamp((u - 0.2) / 0.8));
  };

  /** Everything where it belongs, with nothing moving. */
  const rest = () => {
    hang();
    if (at === "after") {
      lie();
      say(said);
    } else if (at === "before") gather(1);
  };

  /** Letters a mouse has touched: they shift aside with a short hop. Says whether any still moves. */
  const settleTouched = (now: number, dt: number) => {
    let busy = false;
    for (const l of loose) {
      if (l.nx !== l.to) {
        l.nx += (l.to - l.nx) * (1 - Math.exp(-dt / 35));
        if (Math.abs(l.to - l.nx) < 0.1) l.nx = l.to;
        busy = true;
      }
      if (l.hop) {
        const v = clamp((now - l.hop) / HOP);
        l.ny = -l.high * 4 * v * (1 - v);
        if (v === 1) l.hop = l.ny = 0;
        busy = true;
      }
    }
    return busy;
  };

  const tick = (now: number) => {
    frame = 0;
    const dt = now - last > 120 ? 16 : Math.max(0, now - last);
    last = now;
    if (sway) {
      const u = clamp((now - sway.begun) / sway.span);
      const a = u * Math.PI * sway.times;
      tilt = sway.from * Math.cos(a) * (1 - u) ** 2 + sway.to * Math.sin(a) * (1 - u);
      if (u === 1) {
        sway = null;
        tilt = 0;
      }
    }
    hang();
    const low = clamp(tilt * 2.2, -10, 10);
    slip += (low - slip) * (1 - Math.exp(-dt / 70));
    let busy = Math.abs(low - slip) > 0.05;
    if (!busy) slip = low;
    const t = now - begun;
    if (at === "falling") {
      if (t < end) fall(Math.max(0, t));
      else {
        at = "after";
        rest();
        tell(true);
      }
    } else if (at === "back") {
      const span = byHand ? TOSS : BACK;
      if (t < span) gather(Math.max(0, t) / span);
      else {
        at = "before";
        loose.forEach((l) => (l.nx = l.to = l.ny = l.hop = 0));
        rest();
        timer = window.setTimeout(() => shake(byHand), byHand ? 90 : AGAIN);
      }
    } else if (at === "after") {
      busy = settleTouched(now, dt) || busy;
      lie();
    }
    if (at === "falling" || at === "back" || sway || busy) run();
  };
  const run = () => void (frame ||= requestAnimationFrame(tick));

  const swing = (from: number, to: number, span: number, times: number) => {
    sway = { from, to, begun: performance.now(), span, times };
    run();
  };

  /** Lets go of the letters. Unless the visitor is already doing the shaking, the sheet shakes itself. */
  const shake = (hand = false) => {
    clearTimeout(timer);
    at = "falling";
    byHand = false;
    begun = performance.now() + (hand ? 0 : 90);
    if (!hand) swing(0, -3.8, SHAKE, 5);
    run();
  };

  const putBack = (hand: boolean) => {
    at = "back";
    byHand = hand;
    begun = performance.now();
    tell(false);
    run();
  };

  const press = () => {
    clearTimeout(timer);
    if (reducedMotion()) {
      at = at === "before" ? "after" : "before";
      rest();
      tell(at === "after");
      return;
    }
    if (at === "before") shake();
    else if (at === "after") putBack(false);
  };

  // ── When it starts by itself ──
  let played = at === "after";
  const arrive = () => {
    if (played || at !== "before") return;
    // One thing at a time: a letter is opening beside it, or nobody is looking.
    if (document.hidden || held || document.querySelector(".faq-list [data-moving]")) {
      timer = window.setTimeout(arrive, 700);
      return;
    }
    played = true;
    shake();
  };
  const sight = new IntersectionObserver(
    (entries) => {
      const e = entries[entries.length - 1];
      const full = e.intersectionRatio >= 0.9 || e.intersectionRect.height > window.innerHeight * 0.75;
      if (!played) {
        clearTimeout(timer);
        if (full) timer = window.setTimeout(arrive, READ);
      }
      if (e.isIntersecting) return;
      // Out of sight, whatever was begun is finished.
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      frame = 0;
      sway = null;
      tilt = slip = 0;
      loose.forEach((l) => {
        l.nx = l.to;
        l.ny = l.hop = 0;
      });
      if (played && !reducedMotion()) {
        at = "after";
        tell(true);
      }
      rest();
    },
    { threshold: [0, 0.25, 0.5, 0.75, 0.9] }
  );

  const settle = () => {
    measure();
    rest();
  };
  settle();
  if (at === "after") tell(true);
  sight.observe(sheet.parentElement!);
  let alive = true;
  // The real letters may be another width than the stand-ins.
  document.fonts.ready.then(() => alive && settle());
  let size = `${sheet.offsetWidth}x${sheet.offsetHeight}`;
  const sizes = new ResizeObserver(() => {
    const next = `${sheet.offsetWidth}x${sheet.offsetHeight}`;
    if (next === size) return;
    size = next;
    settle();
  });
  sizes.observe(sheet);

  // ── Hands ──
  let from: { x: number; id: number } | null = null;
  let dragged = false;
  let shaken = false;
  return {
    click() {
      if (dragged) return void (dragged = false);
      played = true;
      press();
    },
    down(e: PointerEvent) {
      if (e.button || reducedMotion()) return;
      from = { x: e.clientX, id: e.pointerId };
      dragged = shaken = false;
    },
    move(e: PointerEvent) {
      if (from?.id === e.pointerId) {
        const dx = e.clientX - from.x;
        if (!held && Math.abs(dx) < 8) return;
        if (!held) sheet.setPointerCapture(e.pointerId);
        held = dragged = true;
        sway = null;
        // Hangs from the pin, so a pull to the right turns it the other way.
        const most = wide < 420 ? 5 : 9;
        tilt = clamp(-dx * 0.055, -most, most);
        if (!shaken && Math.abs(dx) > 30) {
          shaken = played = true;
          if (at === "before") shake(true);
          else if (at === "after") putBack(true);
          else if (at === "back") byHand = true;
        }
        run();
        return;
      }
      if (e.pointerType !== "mouse" || at !== "after" || reducedMotion()) return;
      const { offsetX: x, offsetY: y } = e.nativeEvent;
      for (const l of loose) {
        const ax = l.x + l.dx + l.nx - x;
        const ay = l.y + l.dy - y;
        const far = Math.hypot(ax, ay) || 1;
        if (far > 20) continue;
        const push = (20 - far) * 0.5;
        l.to = clamp(l.to + (ax / far) * push, -9, 9);
        if (!l.hop && push > 2) {
          l.hop = performance.now();
          l.high = push * 0.7;
        }
      }
      run();
    },
    up() {
      from = null;
      if (!held) return;
      held = false;
      swing(tilt, 0, 600, 3);
    },
    stop() {
      alive = false;
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      sight.disconnect();
      sizes.disconnect();
    },
  };
}

const Words = ({ first }: { first: React.ReactNode }) => (
  <>
    <span className="req-word">
      <span className="req-kept">{first}</span>
      <span className="req-kept">{KEPT[0].slice(1)}</span>
    </span>
    {KEPT.slice(1).map((w, i) => (
      <Fragment key={i}> <span className="req-kept">{w}</span></Fragment>
    ))}
  </>
);

export default function Request() {
  const sheet = useRef<HTMLButtonElement>(null);
  const hands = useRef<ReturnType<typeof start>>();
  const [clear, setClear] = useState(false);
  useLayoutEffect(() => {
    const h = (hands.current = start(sheet.current!, setClear));
    return h.stop;
  }, []);

  return (
    <div className="req">
      <button
        ref={sheet}
        type="button"
        className="req-paper"
        aria-label={`Sample request: “${BEFORE}” ${clear ? `Shaken down: “${request.after}”` : "Shake it."}`}
        onClick={() => hands.current?.click()}
        onPointerDown={(e) => hands.current?.down(e)}
        onPointerMove={(e) => hands.current?.move(e)}
        onPointerUp={() => hands.current?.up()}
        onPointerCancel={() => hands.current?.up()}
      >
        <span aria-hidden className="req-text req-line">
          {FILLER.map((w, i) => (
            <Fragment key={i}>
              <span className="req-word">
                {[...w].map((c, j) => <span key={j} className="req-loose">{c}</span>)}
              </span>{" "}
            </Fragment>
          ))}
          <Words
            first={
              <>
                <span className="req-small">{KEPT[0][0]}</span>
                <span className="req-capital">{request.after[0]}</span>
              </>
            }
          />
        </span>
        <span aria-hidden className="req-text req-goal"><Words first={request.after[0]} /></span>
        <span aria-hidden className="req-sample">Sample</span>
        <i aria-hidden className="req-lip" />
      </button>
      <i aria-hidden className="req-pin" />
      <p role="status" className="sr-only">{clear ? request.after : ""}</p>
    </div>
  );
}
