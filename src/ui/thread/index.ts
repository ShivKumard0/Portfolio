import { Page, covered, onPageMeasure, onPageScroll, reducedMotion } from "../scroll/page";
import { onRevive } from "../revive";
import { Band } from "./band";
import { Pt, Snip, clamp, cut, fall, fray, hole, makeShuttle, part, rope, scatter, smooth } from "./rope";
import { STOPS, Stop } from "./stops";
import { Tangle, makeTangle, pulled } from "./tangle";

/*
 * One red thread, from the mess beside his headline to behind his shoulder at Contact.
 * It hangs in the margins, behind everything. At the joins a shuttle carries it across and weaves it into a
 * border (band.ts), and it comes out again on the other side. All of it follows the scroll position alone, both ways.
 *
 * Draws on scroll, and for a second after it. Nothing here takes the pointer, adds height or wraps an element.
 */

/** The thread ends, and a crossing starts, this far down the window. */
const LINE = 0.82;
/** How much scroll, in windows, a crossing takes, and then the thread needs to catch the line again. */
const SPAN = 0.36;
const CATCH = 0.2;
const STEP = 160;
const WAVE = 520;
/** A canvas this many windows away gives its memory back. */
const FAR = 0.35;
/** How near the cursor must be before the thread gives way, how far it gives before it slips past, px, and how long it rings, s. */
const REACH = 70;
const GIVE = 34;
const RING = 1.25;
/** Out of a pluck one wave runs up the thread and one down it, as far as the frayed end: how fast, px/s, and how long it is, px. */
const RUN = 1150;
const LONG = 95;

interface Lane {
  stop: Stop;
  el: HTMLElement;
  host: HTMLElement;
  canvas: HTMLCanvasElement;
  top: number;
  height: number;
  /** Document y where its section ends. The pinned box rides on after its own height. */
  foot: number;
  x: number;
  /** Where the crossing at its head lets go, and where the one at its foot takes over. */
  since: number;
  to: number;
  /** The crossing that brings the thread here. */
  from?: Crossing;
  /** The buttonhole where it goes under the cloth, and the one where it comes up again if there is room for it to be seen. */
  holes?: [number, number?];
  key: string;
  /** What was drawn last: everything but the tip, and the tip. */
  shape: string;
  tip: number;
}

/** When a shuttle crosses, by how far the edge has come up the window. */
interface Crossing {
  edge: number;
  start: number;
  span: number;
}

/** The first crossing comes in from the landing page, under its own woven border. The others weave theirs. */
interface Pass extends Crossing {
  canvas: HTMLCanvasElement;
  /** y of the canvas in the page. */
  top: number;
  height: number;
  /** The thread's own height in the canvas. */
  y: number;
  a: number;
  b: number;
  /** Where its cut ends come to lie, in the canvas. */
  floor: number;
  /** What was drawn last: how far across, and from where to where there were cut ends. */
  seen: { c: number; x: number; lo: number; hi: number } | null;
  last: number | null;
  thrown: number;
  snips: Snip[];
  key: string;
}

const topOf = (el: HTMLElement) => {
  let y = 0;
  for (let e: HTMLElement | null = el; e; e = e.offsetParent as HTMLElement | null) y += e.offsetTop;
  return y;
};
const px = (v: string) => parseFloat(v) || 0;

/** The words themselves, not the box they sit in. */
const words = (el: Element) => {
  const all = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const r = document.createRange();
  const out: DOMRect[] = [];
  while (all.nextNode()) {
    r.selectNodeContents(all.currentNode);
    out.push(...r.getClientRects());
  }
  return out;
};

function start() {
  const main = document.getElementById("main");
  if (!main) return () => {};
  const still = reducedMotion();
  const made: HTMLElement[] = [];
  const add = <K extends "div" | "canvas">(tag: K, to: HTMLElement, css: string) => {
    const el = document.createElement(tag);
    el.setAttribute("aria-hidden", "true");
    el.style.cssText = `position:absolute;pointer-events:none;${css}`;
    to.append(el);
    made.push(el);
    return el as HTMLElementTagNameMap[K];
  };
  /** A layer inside a section: behind its content, in front of its ground. */
  const host = (el: HTMLElement, z: number) => {
    if (getComputedStyle(el).position === "static") el.style.position = "relative";
    el.style.isolation = "isolate";
    const h = add("div", el, `inset:0;overflow:clip;z-index:${z}`);
    h.dataset.thread = "";
    return h;
  };
  const sheet = (to: HTMLElement) => {
    // A layer of its own: moved along without one, it makes the browser sort every layer of the page anew.
    const c = add("canvas", to, "left:0;top:0;max-width:none;will-change:transform");
    c.width = 0;
    return c;
  };

  const layer = add("div", main, "left:0;top:0;width:100%;height:0;z-index:6;overflow-x:clip");
  layer.dataset.thread = "";

  let W = 0;
  /** Window height as Contact.tsx takes it. Asked for once, because asking makes the browser lay out. */
  let tall = 0;
  let phone = false;
  let ratio = 1;
  let thick = 6;
  let shuttle = makeShuttle(112, 16);
  let lanes: Lane[] = [];
  let pass: Pass | null = null;
  const bands = new Map<Stop, Band>();

  const top = document.getElementById("top");
  const mess = top && { host: host(top, -1), canvas: null as HTMLCanvasElement | null, shape: null as Tangle | null, tail: 0, x: 0, w: 0, h: 0, top: 0, key: "" };
  if (mess) mess.canvas = sheet(mess.host);
  const contact = document.getElementById("contact");
  const end = contact && { host: host(contact, 1), canvas: null as HTMLCanvasElement | null, path: null as Pt[] | null, top: 0, tall: 0, x: 0, h: 0, key: "" };
  if (end) end.canvas = sheet(end.host);

  /** Sizes a canvas only when it has to, clears it, and puts 0,0 at the section's or the page's own corner. */
  const ready = (c: HTMLCanvasElement, x: number, y: number, w: number, h: number) => {
    const [cw, ch] = [Math.round(w * ratio), Math.round(h * ratio)];
    if (c.width !== cw || c.height !== ch) {
      c.width = cw;
      c.height = ch;
      c.style.width = `${cw / ratio}px`;
      c.style.height = `${ch / ratio}px`;
    }
    place(c, x, y);
    const g = c.getContext("2d")!;
    g.setTransform(ratio, 0, 0, ratio, 0, 0);
    g.clearRect(0, 0, w + 1, h + 1);
    g.translate(-x, -y);
    return g;
  };
  const placed = new WeakMap<HTMLCanvasElement, string>();
  const place = (c: HTMLCanvasElement, x: number, y: number) => {
    const at = `translate(${x}px,${y}px)`;
    if (placed.get(c) === at) return;
    placed.set(c, at);
    c.style.transform = at;
  };
  const drop = (c: HTMLCanvasElement | null | undefined) => {
    if (c?.width) c.width = 0;
  };
  /** Opens a part of a canvas for drawing again and leaves the rest as it is. `x`, `y` are the canvas's own corner. */
  const redo = (c: HTMLCanvasElement, x: number, y: number, [a, b, w, h]: number[]) => {
    const g = c.getContext("2d")!;
    // On whole dots, or a faint line stays where the part ends.
    const [l, t] = [Math.floor((a - x) * ratio), Math.floor((b - y) * ratio)];
    const [r, u] = [Math.ceil((a + w - x) * ratio), Math.ceil((b + h - y) * ratio)];
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.save();
    g.beginPath();
    g.rect(l, t, r - l, u - t);
    g.clip();
    g.clearRect(l, t, r - l, u - t);
    g.setTransform(ratio, 0, 0, ratio, -x * ratio, -y * ratio);
    return g;
  };

  // ── Where everything is ────────────────────────────────────

  function measure(p: Page) {
    W = main!.clientWidth;
    tall = window.innerHeight;
    phone = W < 768;
    const dpr = window.devicePixelRatio || 1;
    ratio = Math.min(phone ? 1.5 : 1.25, dpr);
    thick = phone ? 4 : 6;
    shuttle = phone ? makeShuttle(60, 11) : makeShuttle(112, 16);
    const wrap = main!.querySelector<HTMLElement>("#work .wrap");
    const G = wrap ? (W - wrap.offsetWidth) / 2 : 20;
    const lane = clamp(G * 0.48, 9, 110);
    const sideX = (side: number) => (side < 0 ? lane : W - lane);
    const base = main!.getBoundingClientRect().top + window.scrollY;

    // The mess beside the headline.
    let tail = W - lane;
    if (top && mess) {
      const o = top.getBoundingClientRect();
      const stage = top.querySelector(".hero-stage")?.getBoundingClientRect();
      const title = top.querySelector("h1");
      const size = title ? px(getComputedStyle(title).fontSize) * 0.96 : 60;
      const lines: { y: number; right: number }[] = [];
      for (const r of title ? words(title) : []) {
        const y = r.top + r.height / 2 - size / 2 - o.top;
        const same = lines.find((l) => Math.abs(l.y - y) < size / 2);
        if (same) same.right = Math.max(same.right, r.right - o.left);
        else lines.push({ y, right: r.right - o.left });
      }
      const beside = stage && stage.left > W * 0.3;
      tail = beside ? stage.left - o.left - 20 : W - 10;
      const right = beside ? tail + 3 : W - 9;
      let best = [right - 40, 20, 40, 60];
      lines.forEach((_, i) =>
        lines.slice(i).forEach((low, n) => {
          const x = Math.max(...lines.slice(i, i + n + 1).map((l) => l.right)) + (phone ? 16 : 24);
          // Under a longer line it keeps its distance.
          const y = i ? lines[i].y + (phone ? 8 : 14) : Math.max(phone ? 10 : 23, lines[i].y + 2);
          const w = Math.min(right - x, 300);
          const h = Math.min(low.y + size - y - (phone ? 8 : 0), 250);
          if (Math.min(w, 190) * Math.min(h, 200) > Math.min(best[2], 190) * Math.min(best[3], 200)) best = [right - w, y, w, h];
        })
      );
      mess.h = top.offsetHeight;
      mess.top = topOf(top);
      mess.tail = tail;
      mess.shape = makeTangle(best, tail, mess.h + 4);
      mess.x = Math.floor(best[0] - 10);
      mess.w = Math.ceil(Math.max(tail, best[0] + best[2]) + 12 - mess.x);
      mess.key = "";
    }

    const canvases = new Map(lanes.map((l) => [l.el, l]));
    lanes = [];
    const was = pass;
    pass = null;
    const found = STOPS.flatMap((stop) => {
      const el = main!.querySelector<HTMLElement>(stop.at);
      return el ? [{ stop, el }] : [];
    });

    let arriving: Crossing | undefined;
    found.forEach(({ stop, el }, i) => {
      if (stop.at === "#contact") return; // It has its own way in, below.
      const was2 = canvases.get(el);
      const h = was2?.host ?? host(el, -1);
      const style = getComputedStyle(el);
      const top = topOf(el);
      const l: Lane = {
        stop, el, host: h, canvas: was2?.canvas ?? sheet(h),
        top, height: el.offsetHeight, foot: top + el.offsetHeight, x: sideX(stop.side), since: 0, to: el.offsetHeight, from: arriving, key: "", shape: "", tip: 0,
      };
      // In a narrow margin there is only the padding, above the first line of text. Below the last it stays under the
      // cloth until the border: a stump of thread down there would look like a speck of dirt.
      if (stop.under) l.holes = G < 50 ? [30] : [50, l.height - 120];
      arriving = undefined;
      lanes.push(l);

      if (!i) {
        const pad = px(style.paddingTop);
        const height = phone ? pad : pad + 20;
        pass = {
          canvas: was?.canvas ?? sheet(layer), snips: was?.snips ?? [], seen: null, last: null, thrown: 0, key: "",
          edge: l.top, top: l.top - base, height, y: phone ? 16 : 20, a: tail, b: l.x, start: 0.97, span: 0.33, floor: pad - 5,
        };
        l.from = pass;
        l.since = height;
      }
      const next = found[i + 1];
      if (!stop.weaves || !next) return;
      const pad = px(style.paddingBottom);
      const high = stop.low && pad < 60 ? 36 : Math.min(phone ? 30 : 40, Math.floor(pad) - 16);
      if (high < 20) return;
      let band = bands.get(stop);
      if (!band) bands.set(stop, (band = new Band(layer, stop.weaves, 7 + i * 5, stop.motif)));
      // Never short of the next ground, and on a whole dot of the screen: in between, a light hairline shows.
      const edge = Math.ceil((el.getBoundingClientRect().bottom + window.scrollY) * dpr - 0.01) / dpr;
      band.fit({
        top: edge - high - base, width: W, height: high, phone, a: l.x, b: sideX(next.stop.side),
        dark: px(getComputedStyle(el).backgroundColor.slice(4)) < 128,
      });
      arriving = Object.assign(band, { edge: l.top + l.height, start: LINE, span: SPAN });
      // The thread goes in under the border, and the next one comes out from under it.
      l.to = l.height - high + 5;
    });
    weaveAhead();

    if (end && contact) {
      const photo = contact.querySelector<HTMLElement>(".end-photo");
      end.top = topOf(contact);
      end.tall = contact.offsetHeight;
      end.path = null;
      end.key = "";
      if (photo?.offsetWidth) {
        const x0 = W - lane;
        const sx = photo.offsetLeft + photo.offsetWidth * 0.86;
        const sy = photo.offsetTop + photo.offsetHeight * 0.8;
        end.path = [];
        for (let i = 0; i <= 60; i++) {
          const t = i / 60;
          const u = 1 - t;
          const mix = (a: number, b: number, c: number, d: number) => u ** 3 * a + 3 * u * u * t * b + 3 * u * t * t * c + t ** 3 * d;
          end.path.push([mix(x0, x0 + 4, x0 - 2, sx), mix(-4, sy * 0.45, sy * 0.95, sy)]);
        }
        end.x = Math.floor(sx - 12);
        end.h = Math.ceil(sy + 16);
      }
    }
  }

  // ── Drawing ────────────────────────────────────────────────

  /** 0 loose, 1 pulled taut by the scrolling. Let go, it swings past loose and back a few times. */
  let taut = 0;
  let swing = 0;
  let tugged = -1e4;
  /** Frames in a row that took too long to draw. After many of them the slack is left out. */
  let slow = 0;
  let less = false;

  const along = (q: Crossing, p: Page) => (still ? 1 : smooth(clamp((q.start - (q.edge - p.y) / p.vh) / q.span)));
  /** How far the thread has gone on after a crossing. */
  const after = (q: Crossing, p: Page) => (still ? 1 : smooth(clamp((q.start - q.span - (q.edge - p.y) / p.vh) / CATCH)));

  /** The cursor on a hanging thread. It pushes the thread ahead of it until the thread slips past and rings. */
  const pluck = { lane: null as Lane | null, x: 0, y: 0, tx: 0, ty: 0, on: false, side: 1, speed: 0, at: 0, out: 0, hitY: 0, hit: -1e4, amp: 0 };
  const near = (e: PointerEvent) => {
    const k = pluck;
    if (e.pointerType !== "mouse" || still || phone) return;
    const [x, y] = [e.pageX, e.pageY];
    const l = e.type === "pointermove" ? lanes.find((l) => y > l.top && y < l.foot && Math.abs(x - l.x) < REACH + 34 && Math.min(l.x, W - l.x) > 40) : undefined;
    if (!l && !k.on) return;
    if (l && l !== k.lane) Object.assign(k, { lane: l, x, y, out: 0, side: x < l.x ? 1 : -1 });
    k.speed = Math.abs(x - k.tx) / Math.max(0.004, (e.timeStamp - k.at) / 1000);
    Object.assign(k, { tx: x, ty: y, at: e.timeStamp, on: !!l });
    if (!plucked) next(0);
  };
  let plucked = false;
  /** Moves the hand on. True while the thread is still on its way somewhere. */
  function touch(now: number, dt: number) {
    const k = pluck;
    const l = k.lane;
    if (!l) return false;
    k.x += (k.tx - k.x) * (1 - Math.exp(-dt / 0.03));
    k.y += (k.ty - k.y) * (1 - Math.exp(-dt / 0.03));
    const rest = restOf(l, k.y - l.top);
    // Kept this far off the thread's own side of the hand.
    let out = k.on ? k.side * clamp(20 - k.side * (rest - k.x), 0, 99) : 0;
    // Asked of the hand itself and not of its slow follower, which a quick hand leaves behind.
    if (k.side * (k.tx - restOf(l, k.ty - l.top)) > GIVE) {
      Object.assign(k, { hit: now, hitY: k.ty - l.top, amp: k.side * (16 + 18 * clamp(k.speed / 900)), side: -k.side });
      out = 0;
    }
    k.out += (Math.max(-GIVE, Math.min(GIVE, out)) - k.out) * (1 - Math.exp(-dt / (out ? 0.03 : 0.07)));
    const busy = now - k.hit < RING * 1000 || Math.abs(k.tx - k.x) + Math.abs(k.ty - k.y) > 0.5 || Math.abs(out - k.out) > 0.4;
    if (!busy) {
      k.out = Math.max(-GIVE, Math.min(GIVE, out));
      k.amp = 0;
      if (!k.on) k.lane = null;
    }
    return busy;
  }
  /** How far the hand has the thread out of its place at this height. */
  const moved = (l: Lane, y: number, now: number) => {
    const k = pluck;
    if (k.lane !== l) return 0;
    let by = k.out ? k.out * Math.exp(-(((y + l.top - k.y) / 70) ** 2)) : 0;
    const t = (now - k.hit) / 1000;
    if (k.amp && t < RING) {
      const d = Math.hypot(y - k.hitY, 30) - 30;
      const out = clamp((RING - t) / 0.2);
      // It rings where it was hit, and a wave runs off both ways. The wave keeps its height until it has run out of thread.
      by += k.amp * 0.8 * Math.exp(-t / 0.2) * Math.cos(t * 34) * Math.exp(-((d / 120) ** 2)) * out;
      const far = (d - t * RUN) / LONG;
      by += k.amp * clamp(t / 0.09) * Math.exp(-far * far) * Math.cos(far * 2.2) * Math.exp(-t / 1.1) * out;
    }
    return by;
  };
  let slack = 0;
  const restOf = (l: Lane, y: number) => l.x + slack * Math.sin(((y + l.top) / WAVE) * Math.PI * 2);

  function drawLane(l: Lane, p: Page, now: number) {
    const h = Math.min(l.height, p.vh + 2 * STEP);
    const at = clamp(Math.round((p.y - STEP - l.top) / STEP) * STEP, 0, l.height - h);
    const line = p.y + LINE * p.vh - l.top;
    let tip = line;
    if (still) tip = l.height;
    else if (l.from) tip = line * after(l.from, p);
    const reach = tip;
    tip = Math.min(tip, l.to, at + h + 20);
    const wide = phone ? 2 : Math.min(34, l.x < W / 2 ? l.x * 0.48 : (W - l.x) * 0.48);
    const loose = Math.round(wide * Math.min(1.25, 1 - 0.8 * taut) * 2) / 2;
    // A buttonhole opens as the thread gets to it, and the lower one only as the thread comes out of it.
    const open = (l.holes ?? []).map((y, i) => clamp((reach - y! + (i ? 0 : 20)) / (i ? 14 : 30)));
    slack = l.holes ? 0 : loose;
    const hand = pluck.lane === l && (pluck.out || pluck.amp) ? now : 0;
    const shape = `${at}|${h}|${loose}|${open}|${hand}`;
    const key = `${shape}|${tip.toFixed(1)}`;
    if (key === l.key) return;
    // Room for its own loops and for what a hand does to it.
    const half = wide * 1.25 + (phone ? 12 : 52);
    const x = Math.floor(l.x - half);
    let [a, b] = [at - 20, at + h + 20];
    let g: CanvasRenderingContext2D;
    if (l.key && shape === l.shape) {
      // Only the tip has moved on, as on most frames of a scroll.
      a = Math.min(tip, l.tip) - thick * 2;
      b = Math.max(tip, l.tip) + thick * 4;
      g = redo(l.canvas, x, at, [x, a, half * 2 + 2, b - a]);
    } else {
      g = ready(l.canvas, x, at, Math.ceil(half * 2), h);
      g.save();
    }
    Object.assign(l, { key, shape, tip });
    const gaps = !l.holes ? [[l.since, l.to]] : l.holes[1] === undefined ? [[0, l.holes[0]]] : [[0, l.holes[0]], [l.holes[1], l.to]];
    l.holes?.forEach((y, i) => open[i] && hole(g, l.x, y!, thick * open[i]));
    for (const [from, to] of gaps) {
      const stop = Math.min(tip, to);
      const line: Pt[] = [];
      // Counted from the top each time, so that the twist stays where it is on the thread.
      let [before, was] = [0, l.x];
      for (let y = from; y <= stop; y = y < stop ? Math.min(stop, y + 9) : stop + 1) {
        const calm = l.holes ? 0 : smooth(clamp(Math.min(y - from, to - y) / 110));
        const is = l.x + loose * calm * Math.sin(((y + l.top) / WAVE) * Math.PI * 2) + (hand ? moved(l, y, now) * clamp(Math.min(y - from, to - y) / 60) : 0);
        if (y > b + 9) break;
        if (y > a - 9) line.push([is, y]);
        else before += Math.hypot(9, is - was);
        was = is;
      }
      rope(g, line, thick, before);
      if (!still && stop === reach && stop < to) fray(g, line, thick);
    }
    g.restore();
  }

  /** The whole way across: down the margin, round the corner, along, and down into the next section. */
  function way(q: Pass, xe: number, glide: number): { path: Pt[]; lead: number } {
    const d = Math.sign(q.b - q.a);
    const r1 = Math.min(26, q.y + 4);
    const r2 = Math.min(26, q.height - q.y);
    const path: Pt[] = [[q.a, -6], [q.a, q.y - r1]];
    for (let i = 1; i <= 6; i++) {
      const a = (i / 6) * (Math.PI / 2);
      path.push([q.a + d * r1 * (1 - Math.cos(a)), q.y - r1 + r1 * Math.sin(a)]);
    }
    const lead = path[1][1] - path[0][1] + r1 * 0.57;
    const last = (q.b - q.a) * d - r2;
    for (let s = r1 + 8; s < last; s += 8) {
      const x = q.a + d * s;
      const behind = (xe - x) * d;
      const ripple = behind > 0 ? glide * 4 * Math.exp(-behind / 110) * Math.sin(behind / 17) : 0;
      path.push([x, q.y + 1.3 * Math.sin(x / 80) + ripple]);
    }
    for (let i = 0; i <= 6; i++) {
      const a = (i / 6) * (Math.PI / 2);
      path.push([q.b - d * r2 * (1 - Math.sin(a)), q.y + r2 * (1 - Math.cos(a))]);
    }
    path.push([q.b, q.height + 4]);
    return { path, lead };
  }

  function drawPass(q: Pass, p: Page, jumped: boolean) {
    const c = along(q, p);
    const more = after(q, p);
    const d = Math.sign(q.b - q.a);
    const x = q.a + (q.b - q.a) * c;

    // Cut ends fly off behind the shuttle, a few in one crossing.
    const moved = q.last === null || jumped ? 0 : x - q.last;
    q.last = x;
    if (moved && c > 0 && c < 1) {
      const every = Math.abs(q.b - q.a) / 7;
      q.thrown += Math.abs(moved);
      if (q.thrown > every) {
        q.thrown = 0;
        q.snips.push({
          x: x - Math.sign(moved) * (phone ? 26 : 50), y: q.y - 2,
          vx: -Math.sign(moved) * (60 + 100 * Math.random()), vy: -Math.min(40 + 70 * Math.random(), 56),
          turn: Math.random() * 6, spin: (Math.random() - 0.5) * 14, long: 9 + 10 * Math.random(), bend: (Math.random() - 0.5) * 1.3, age: 0,
        });
      }
    }

    if (q.edge < p.y - 60 || q.edge - q.height > p.y + p.vh + STEP) {
      q.snips.length = 0;
      if (q.canvas.width && (q.edge < p.y - FAR * p.vh || q.edge > p.y + (1 + FAR) * p.vh)) {
        drop(q.canvas);
        q.seen = null;
        q.key = "";
      }
      return;
    }

    const key = `${c.toFixed(5)}|${more.toFixed(3)}|${q.snips.length ? performance.now() : ""}`;
    if (key === q.key && q.canvas.width) return;
    q.key = key;
    const back = phone ? 25 : 46;
    const shown = c > 0 && c < 1 ? Math.min(1, c / 0.025, (1 - c) / 0.025) : 0;
    const xe = x - d * back * clamp((1 - c) / 0.05);
    const { path, lead } = way(q, xe, shown);
    const run = lead + (xe - q.a) * d;
    const length = c >= 1 ? run + more * 400 : c > 0 ? run : 0;
    const line = c >= 1 && more >= 0.25 ? path : length > 0 ? cut(path, length) : [];
    const ends = q.snips.map((s) => s.x);
    const [lo, hi] = [Math.min(...ends) - 14, Math.max(...ends) + 14];
    const was = q.seen;
    q.seen = { c, x, lo, hi };
    let g: CanvasRenderingContext2D;
    if (was && q.canvas.width && (shown ? was.c > 0 && was.c < 1 : was.c === c)) {
      // Half way across, only what is round the shuttle has changed since the last time. Before and after, only a corner.
      const from = d > 0 ? Math.min(x, was.x) : Math.max(x, was.x);
      const front = d > 0 ? Math.max(x, was.x) : Math.min(x, was.x);
      const all = shown ? [from - d * 420, front + d * 76] : [x - 70, x + 70];
      const a = clamp(Math.min(...all, lo, was.lo), 0, W);
      const b = clamp(Math.max(...all, hi, was.hi), 0, W + 1);
      g = redo(q.canvas, 0, 0, [a, 0, b - a, q.height + 4]);
      const [piece, before] = part(line, a, b);
      rope(g, piece, thick, before);
    } else {
      // A little over the edge, where the next section takes the thread over.
      g = ready(q.canvas, 0, q.top, W, q.height + 2);
      g.translate(0, q.top);
      g.save();
      rope(g, line, thick);
    }
    if (c < 0.03) fray(g, line, thick);
    if (shown) {
      g.globalAlpha = shown;
      shuttle(g, x, q.y);
      g.globalAlpha = 1;
    }
    if (q.snips.length) scatter(g, q.snips);
    g.restore();
  }

  /** Weaves the borders one by one while nothing else is going on, the nearest first. */
  let weaving = 0;
  function weaveAhead() {
    if (weaving) return;
    const far = (b: Band) => Math.abs(b.edge - window.scrollY - tall);
    const next = [...bands.values()].filter((b) => b.bare).sort((a, b) => far(a) - far(b))[0];
    if (!next) return;
    const go = () => {
      weaving = 0;
      if (!layer.isConnected) return;
      next.make();
      if (page) next.show(along(next, page), true);
      weaveAhead();
    };
    weaving = "requestIdleCallback" in window ? requestIdleCallback(go, { timeout: 3000 }) : (setTimeout(go, 200) as unknown as number);
  }

  let swayFrom = 0;
  /** When the page was first seen. The thread then winds itself up into the mess. */
  let opened = 0;
  /** The cursor among the loops: where it is, where it is going, and how much of it is felt. They give way to it. */
  const hand = { x: 0, y: 0, tx: 0, ty: 0, on: 0, felt: 0 };
  const feel = (e: PointerEvent) => {
    if (e.pointerType !== "mouse" || !mess?.shape || still) return;
    const [x, y] = [e.pageX, e.pageY - mess.top];
    const on = e.type === "pointermove" && x > mess.x - 50 && x < mess.x + mess.w + 50 ? 1 : 0;
    if (!on && !hand.on) return;
    if (!hand.felt) Object.assign(hand, { x, y });
    Object.assign(hand, { tx: x, ty: y, on });
    if (!feeling) next(0);
  };
  let feeling = false;
  /** Draws the mess. Gives back how soon it wants to be drawn again, ms, or -1. */
  function drawMess(p: Page, now: number, dt: number) {
    feeling = false;
    if (!mess?.shape || !mess.canvas || !top) return -1;
    if (p.y > mess.h + 200) {
      if (p.y > mess.h + FAR * p.vh) drop(mess.canvas);
      mess.key = "";
      opened = opened || 1;
      hand.felt = hand.on = 0;
      return -1;
    }
    if (!opened && !document.hidden) opened = p.y > 20 ? 1 : now;
    const winding = still || !opened ? 0 : 1 - clamp((now - opened - 250) / 1700);
    const pull = still ? 1 : clamp(p.y / ((phone ? 0.2 : 0.3) * p.vh)); // On a phone it is soon under the menu.
    const t = Math.max(pull, smooth(winding));
    if (t) swayFrom = now;
    const age = (now - swayFrom) / 1000;
    const swaying = !t && age < 12;
    const sway = swaying ? (phone ? 3 : 5) * Math.sin((age / 6) * Math.PI * 2) * clamp(age / 0.6) : 0;
    if (hand.on || hand.felt) {
      hand.felt += (hand.on - hand.felt) * (1 - Math.exp(-dt / 0.13));
      hand.x += (hand.tx - hand.x) * (1 - Math.exp(-dt / 0.05));
      hand.y += (hand.ty - hand.y) * (1 - Math.exp(-dt / 0.05));
      feeling = Math.abs(hand.on - hand.felt) > 0.01 || Math.hypot(hand.tx - hand.x, hand.ty - hand.y) > 0.5;
      if (!feeling) hand.felt = hand.on;
    }
    const key = `${t.toFixed(4)}|${sway.toFixed(1)}|${hand.felt && [hand.felt.toFixed(2), hand.x.toFixed(0), hand.y.toFixed(0)]}`;
    if (key !== mess.key || !mess.canvas.width) {
      mess.key = key;
      const line: Pt[] = still ? [[mess.tail, -10], [mess.tail, mess.h + 4]] : pulled(mess.shape, t, sway);
      if (hand.felt)
        for (const at of line) {
          const [dx, dy] = [at[0] - hand.x, at[1] - hand.y];
          const far = Math.hypot(dx, dy);
          const push = (26 * hand.felt * Math.exp(-far * far / 4200)) / (far + 9);
          // Never nearer to the words or over his picture.
          at[0] = clamp(at[0] + dx * push, Math.min(at[0], mess.x + 8), Math.max(at[0], mess.tail + 4));
          at[1] += dy * push;
        }
      rope(ready(mess.canvas, mess.x, 0, mess.w, mess.h), line, thick);
    }
    return winding || feeling ? 0 : swaying ? 33 : -1;
  }

  function drawEnd(p: Page) {
    if (!end?.path || !end.canvas || !contact) return;
    const away = end.top - p.y - p.vh;
    if (away > 200) {
      if (away > FAR * p.vh) drop(end.canvas);
      end.key = "";
      return;
    }
    const most = Math.min(end.tall, tall - 72);
    const shown = tall - (end.top - p.y);
    const bottom = p.y + tall >= p.height - 2 && shown > most * 0.5;
    const t = still || bottom ? 1 : smooth(clamp((shown / most - 0.58) / 0.34));
    const key = t.toFixed(4);
    if (key === end.key && end.canvas.width) return;
    end.key = key;
    const g = ready(end.canvas, end.x, 0, W - end.x, end.h);
    const n = Math.round(t * 60);
    if (n) rope(g, end.path.slice(0, n + 1), thick);
  }

  // ── The clock ──────────────────────────────────────────────

  let page: Page | null = null;
  let id = 0;
  let asleep = 0;
  let last = 0;
  let lastY = -1;
  let scrolled = 0;

  function draw(now: number) {
    if (!page) return;
    const p = page;
    const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
    const jumped = lastY >= 0 && Math.abs(p.y - lastY) > 1.5 * p.vh;
    if (!still && !less) {
      const speed = lastY < 0 || !dt ? 0 : Math.abs(p.y - lastY) / Math.max(dt, 0.008);
      // Any real scroll pulls it quite taut, and it stays so until the scrolling ends: steady, it need not be drawn again.
      if (speed > 180) tugged = now;
      const want = now - tugged < 90 ? 1 : 0;
      if (jumped) taut = swing = 0;
      else if (want) {
        taut = taut > 0.96 ? 1 : taut + (1 - taut) * 0.3;
        swing = 0;
      } else {
        swing = (swing - 100 * taut * dt) * Math.exp(-5.6 * dt);
        taut += swing * dt;
      }
      if (!want && Math.abs(taut) < 0.03 && Math.abs(swing) < 0.3) taut = swing = 0;
    } else taut = 0;
    last = now;
    lastY = p.y;
    const begun = performance.now();

    plucked = touch(now, dt);
    for (const l of lanes) {
      const near = l.top < p.y + p.vh + STEP && l.foot > p.y - STEP;
      if (near) drawLane(l, p, now);
      else if (l.canvas.width && (l.top > p.y + (1 + FAR) * p.vh || l.foot < p.y - FAR * p.vh)) {
        drop(l.canvas);
        l.key = "";
      }
    }
    let flying = false;
    if (pass) {
      if (jumped) pass.snips.length = 0;
      if (pass.snips.length) pass.snips = fall(pass.snips, dt, pass.floor);
      drawPass(pass, p, jumped || still);
      flying = pass.snips.length > 0;
    }
    for (const b of bands.values()) {
      const near = b.edge > p.y - 40 && b.edge < p.y + p.vh * 1.4;
      b.seen(near);
      if (near) b.show(along(b, p), jumped || still);
    }
    const wait = drawMess(p, now, dt);
    drawEnd(p);

    // Its own drawing only. Too slow for too long, and the slack is left out.
    slow = performance.now() - begun > 4 ? slow + 1 : 0;
    if (slow > 20) {
      less = true;
      slow = 0;
    }
    if (still || document.hidden) return;
    if (taut || flying || plucked) next(0);
    else if (wait >= 0) next(wait);
  }
  /** One more frame, `wait` ms from now at the earliest. */
  function next(wait: number) {
    cancelAnimationFrame(id);
    clearTimeout(asleep);
    const due = performance.now() + wait - 4;
    const tick = (now: number) => {
      if (now < due) return void (id = requestAnimationFrame(tick));
      // While the page scrolls, its own callback draws. Asking for scrollY here would make the browser lay out twice.
      if (now - scrolled < 40) id = requestAnimationFrame(tick);
      else if (covered()) asleep = window.setTimeout(() => next(0), 300);
      else draw(now);
    };
    id = requestAnimationFrame(tick);
  }

  /** Draws everything in view from nothing. */
  function again() {
    for (const l of lanes) l.key = "";
    if (pass) Object.assign(pass, { key: "", seen: null });
    if (mess) mess.key = "";
    if (end) end.key = "";
    draw(performance.now());
  }

  const offs = [
    onRevive(again),
    onPageMeasure((p) => {
      measure(p);
      page = p;
      lastY = -1;
    }),
    onPageScroll((p) => {
      page = p;
      // His photo comes late.
      if (end && !end.path && p.y + 2.5 * p.vh > end.top && contact!.querySelector(".end-photo")) measure(p);
      scrolled = performance.now();
      draw(scrolled);
    }),
  ];
  const awake = () => {
    if (document.hidden) return cancelAnimationFrame(id);
    last = performance.now();
    draw(last);
  };
  document.addEventListener("visibilitychange", awake);
  top?.addEventListener("pointermove", feel, { passive: true });
  top?.addEventListener("pointerleave", feel);
  main.addEventListener("pointermove", near, { passive: true });
  main.addEventListener("pointerleave", near);

  return () => {
    offs.forEach((off) => off());
    document.removeEventListener("visibilitychange", awake);
    top?.removeEventListener("pointermove", feel);
    top?.removeEventListener("pointerleave", feel);
    main.removeEventListener("pointermove", near);
    main.removeEventListener("pointerleave", near);
    cancelAnimationFrame(id);
    clearTimeout(asleep);
    bands.forEach((b) => b.remove());
    made.forEach((el) => {
      if (el instanceof HTMLCanvasElement) el.width = 0;
      el.remove();
    });
  };
}

/** Lays the thread through the page. Gives back the way to take it out again. */
export function mount() {
  let stop = start();
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
  const again = () => {
    stop();
    stop = start();
  };
  calm.addEventListener("change", again);
  return () => {
    calm.removeEventListener("change", again);
    stop();
  };
}
