import { reducedMotion } from "../../ui/scroll/page";
import { onRevive } from "../../ui/revive";
import { whenResting } from "../cases/rest";
import { FIGURE, HEART, Layout } from "./WiredLayout";
import { SIGNALS } from "./BodyWaves";
import { BASELINE, SCORE, SETTLED, STEADY, SWEEP, Tape, clamp, ease, mix } from "./LabSignals";
import { COTTON, DROPS, MODULE, WRIST, blend, drop, intoDark, leads, onFigure, over, under, wire } from "./WiredWear";
import {
  band, bead, board, cableOut, cpu, loom, monitor, nib, pointer, ribbon, ribbonBack, ribbonClamp, scoreCloth, slot, socket, thread, track, usual, wave, way,
} from "./WiredMachines";

/*
 * All that moves in the research piece. One clock drives the waves, the heart, the breath, the red of the muscles and the
 * score, so they agree at every moment, and it stops when the pen has finished a clean strip. Nothing runs off screen.
 *
 * What stands still is drawn once for each size on sheets of its own; a frame only lays sheets down and draws the lines
 * that live. Only when the piece is still out of sight are its sensors and threads taken off, to come on once.
 */

const ROWS = [0, 1, 2, 3, 4];
/** In this order the worn things lie on each other. */
const WORN = [0, 2, 1, 3, 4];
/** How much of the piece must show before the arrival starts. */
const SHOWING = 0.15;
/** After the arrival the pen runs this many strips at rest. */
const LIVE = 2;
/** How faint the other four go when one is chosen. */
const OTHERS = 0.28;
/** The red of the interview: how far it reaches from the heart, and its soft edge, px of the figure. */
const REACH = 1000, EDGE = 220;
/** The patch of it that answers each heartbeat. */
const PATCH = 125;
const HOT = "#ff7350";
/** Gap between the pen and what it wrote a strip ago, part of a strip. */
const GAP = 0.045;
/** The arrival, s: each signal starts this much after the one above it, and all is done by then. */
const STEP = 0.08, ARRIVES = 1.9;
/** A breath that stopped early: so long the red stands, s. The score stands as long, by its own place in the chain. */
const STANDS = 0.7;

export interface Wired {
  resize(layout: Layout): void;
  /** `again`: the breath stopped early. All of it stands a moment, then climbs from where it is. */
  press(busy: boolean, again?: boolean): void;
  /** The mouse has come: the pen writes one more strip. */
  stir(): void;
  /** Row 0 to 4, or the CPU. */
  look(row: number | null, cpu: boolean): void;
  stop(): void;
}
interface Hooks {
  /** Row `row` now reads as in the interview, or as at rest. */
  onTurn(row: number, busy: boolean): void;
  onSettle(busy: boolean): void;
}
interface Slide { from: number; to: number; at: number; span: number; how?: "soft" | "even" }
/** A canvas on the page, and where its corner lies in the piece, px. */
interface Layer { canvas: HTMLCanvasElement; x: number; y: number }
/** A finished drawing, and where it lies on its layer, in px of the canvas. */
interface Sheet { canvas: HTMLCanvasElement; x: number; y: number }
/** A line that can be drawn part of the way. */
interface Way { p: Path2D; long: number; width: number }
type Box = [x: number, y: number, w: number, h: number];
type Pen = CanvasRenderingContext2D;

/** What the arrival has brought so far, each 0 to 1. */
interface Shown {
  sensor(i: number): number;
  thin(i: number): number;
  lead(i: number): number;
  wave(i: number): number;
  out(i: number): number;
  cloth: number;
  ribbon: number;
  screen: number;
}

export function runWired(root: HTMLElement, hooks: Hooks): Wired {
  const still = reducedMotion();
  const layer = (name: string): Layer => ({ canvas: root.querySelector<HTMLCanvasElement>(`canvas[data-layer="${name}"]`)!, x: 0, y: 0 });
  const back = layer("back"), red = layer("flush"), worn = layer("worn"), lines = layer("lines"), hard = layer("hard"), live = layer("live");
  const body = root.querySelector<HTMLElement>("[data-body]")!;
  const number = root.querySelector<SVGTextElement>("[data-score]")!;
  const words = [...root.querySelectorAll<SVGElement>("[data-late]")];

  let L: Layout | null = null;
  let ratio = 1;

  const tape = new Tape(2 * SWEEP);
  /** Seconds on the tape. Runs until `end`, which is always the end of a strip. */
  let T = 2 * SWEEP;
  let end = T;
  let settleAt = Infinity;
  let target: 0 | 1 = 0;
  const turned = ROWS.map(() => false);
  let chest: Slide = { from: 0, to: 0, at: 0, span: 1 };
  let after: Slide | null = null;
  let blood: Slide = { from: 0, to: 0, at: 0, span: 1 };
  /** How much of the quiet breathing shows. It makes way for the long breath out. */
  let sway = 1;
  /** 0 cotton, 1 red: the colour of the number. */
  let hot = 0;
  /** How busy the ribbon is, 0 to 1. */
  let fed = 0;
  let lastScore = -1;
  /** The bright pick through the CPU, 0 to 1. At 1 it is gone. */
  let pick = 1;

  const row = ROWS.map(() => 1);
  let looked: number | null = null;

  let arrival: "waiting" | "running" | "done" = "done";
  let t = 0;
  let seen = false;
  let frame = 0;
  let last = 0;

  // ── Sheets ─────────────────────────────────────────────────

  interface Finished {
    hose: Sheet;
    worn: Sheet[];
    outer: Sheet[];
    machines: Sheet;
    chip: Sheet;
    cables: Sheet[];
    slots: Sheet[];
    sockets: Sheet[];
    on: Way[][];
    hoseWay: Way[];
    out: Way[][];
    outs: Way[];
    /** The same, up to the brass, for what runs along them. */
    runs: Way[][];
    patch: HTMLCanvasElement;
  }
  let made: Finished | null = null;
  /** The worn things of each signal in three parts, for the arrival only. */
  let parts: { under: Sheet; leads: Sheet; over: Sheet }[] | null = null;

  const open = (c: Pen, { x, y }: Layer, dx = 0, dy = 0) => c.setTransform(ratio * L!.s, 0, 0, ratio * L!.s, -x * ratio - dx, -y * ratio - dy);
  const clean = ({ canvas }: Layer) => {
    const c = canvas.getContext("2d")!;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalAlpha = 1;
    c.clearRect(0, 0, canvas.width, canvas.height);
    return c;
  };
  /** Draws once what fills `box`, in units, on a sheet that will lie on `on`. */
  function sheet(on: Layer, [x, y, w, h]: Box, draw: (c: Pen) => void): Sheet {
    const f = ratio * L!.s;
    const X = Math.max(0, Math.floor(x * f - on.x * ratio)), Y = Math.max(0, Math.floor(y * f - on.y * ratio));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.min(on.canvas.width, Math.ceil((x + w) * f - on.x * ratio)) - X);
    canvas.height = Math.max(1, Math.min(on.canvas.height, Math.ceil((y + h) * f - on.y * ratio)) - Y);
    // Kept off the graphics card: all these drawings at once held it, and the scrolling page, up for half a second.
    const c = canvas.getContext("2d", { willReadFrequently: true })!;
    open(c, on, X, Y);
    draw(c);
    return { canvas, x: X, y: Y };
  }
  /** Lays it down, to the pixel, or `size` times as large about a point of the layer. */
  function lay(c: Pen, { canvas, x, y }: Sheet, alpha = 1, size = 1, [cx, cy] = [0, 0]) {
    if (alpha <= 0) return;
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalAlpha = alpha;
    c.drawImage(canvas, cx + (x - cx) * size, cy + (y - cy) * size, canvas.width * size, canvas.height * size);
    c.restore();
  }
  const ruler = document.createElementNS("http://www.w3.org/2000/svg", "path");
  const measure = (d: string, width: number): Way => {
    ruler.setAttribute("d", d);
    return { p: new Path2D(d), long: ruler.getTotalLength(), width };
  };
  /** As much of a sheet as lies under the first part of some lines. `share` says how much of each. */
  function drawn(c: Pen, on: Layer, whole: Sheet, lines: Way[], share: (n: number) => number, figure: boolean) {
    if (lines.every((_, n) => share(n) >= 1)) return lay(c, whole);
    if (lines.every((_, n) => share(n) <= 0)) return;
    const mask = document.createElement("canvas");
    mask.width = whole.canvas.width;
    mask.height = whole.canvas.height;
    const m = mask.getContext("2d")!;
    open(m, on, whole.x, whole.y);
    const trace = () =>
      lines.forEach(({ p, long, width }, n) => {
        if (share(n) <= 0) return;
        m.setLineDash([share(n) * long, long + 99]);
        m.lineWidth = width + (figure ? 12 : 8);
        m.stroke(p);
      });
    if (figure) onFigure(m, L!, trace);
    else trace();
    m.setTransform(1, 0, 0, 1, 0, 0);
    m.globalCompositeOperation = "source-in";
    m.drawImage(whole.canvas, 0, 0);
    lay(c, { ...whole, canvas: mask });
  }

  /** Around some points of the figure, in units, with room for shadows. */
  function around(points: number[][]): Box {
    const { k, ox, oy } = L!, air = 26 * k + 3;
    const xs = points.map((p) => ox + p[0] * k), ys = points.map((p) => oy + p[1] * k);
    const x = Math.min(...xs) - air, y = Math.min(...ys) - air;
    return [x, y, Math.max(...xs) + air - x, Math.max(...ys) + air - y];
  }
  const SPREAD: number[][][] = [
    [[300, -14], [575, 100]],
    [[140, 250], [345, 650]],
    [[256, 352], [620, 682]],
    [[724, 840], [820, 970]],
    [[800, 985], [870, 1112]],
  ];
  /** The middle of a sensor, px of the worn layer. */
  const middle = (i: number): [number, number] => {
    const [[x0, y0], [x1, y1]] = SPREAD[i], { k, ox, oy, s } = L!;
    return [((ox + ((x0 + x1) / 2) * k) * s - worn.x) * ratio, ((oy + ((y0 + y1) / 2) * k) * s - worn.y) * ratio];
  };
  const boxOf = (i: number) => {
    const { k, ox, oy, lx, row: y } = L!;
    const peg = [(lx[i] - ox) / k, (y[i] - oy) / k];
    return around(i === 1 ? SPREAD[1] : [...SPREAD[i], peg]);
  };

  function make() {
    const at = L!;
    const [bx, by] = at.board, [cx, cy, ca] = at.chip;
    const machineBox: Box = [Math.min(at.mon[0], bx) - 30, -14, at.w + 60, at.h + 40];
    const patch = document.createElement("canvas");
    made = {
      hose: sheet(back, around([[300, 230], [(at.lx[1] - at.ox) / at.k, Math.max(310, (at.row[1] - at.oy) / at.k)]]), (c) => wire(c, at, 1, "behind")),
      worn: ROWS.map((i) => sheet(worn, boxOf(i), (c) => { under(c, at, i); wire(c, at, i, "on"); over(c, at, i); })),
      outer: ROWS.map((i) => sheet(lines, boxOf(i), (c) => wire(c, at, i, "out"))),
      machines: sheet(hard, machineBox, (c) => { monitor(c, at); board(c, at); }),
      chip: sheet(hard, [Math.min(cx - 20, at.phone ? at.mon[0] + at.mon[2] - 10 : at.mon[0] + 40), (at.phone ? cy : band(at).to) - 20, at.w, at.h], (c) => {
        cpu(c, at);
        ribbonBack(c, at);
      }),
      cables: ROWS.map((i) => {
        const low = at.jack ? at.jack[i] : by + 8;
        const x = at.jack ? at.lr[i] : Math.min(at.lr[i], cx);
        return sheet(hard, [x - 8, Math.min(at.row[i], low) - 9, at.w - x + 16, Math.abs(low - at.row[i]) + 24], (c) => cableOut(c, at, i));
      }),
      slots: ROWS.map((i) => sheet(hard, [at.lx[i] - 12, at.row[i] - at.wh - 9, at.lr[i] - at.lx[i] + 24, at.wh * 2 + 20], (c) => slot(c, at, i))),
      sockets: ROWS.map((i) => sheet(hard, [bx - 12, at.jack ? by : by - 2, cx + ca - bx + 16, at.board[3]], (c) => socket(c, at, i))),
      on: ROWS.map((i) => leads(at, i, "on").map((l) => measure(l.d, l.width))),
      hoseWay: leads(at, 1, "behind").map((l) => measure(l.d, l.width)),
      out: ROWS.map((i) => leads(at, i, "out").map((l) => measure(l.d, l.width))),
      outs: ROWS.map((i) => measure(way(at, i), at.phone ? 2 : 3.4)),
      runs: ROWS.map((i) => [measure(way(at, i, at.phone ? 2 : 9), at.phone ? 2 : 3.4), measure(track(at, i, 4), 2)]),
      patch,
    };
    makePatch();
  }
  const flush = new Image();
  const ready = () => flush.complete && flush.naturalWidth > 0;
  /** The soft piece of red around the heart. */
  function makePatch() {
    if (!made || !ready()) return;
    const { patch } = made, f = L!.k * L!.s * ratio, r = PATCH * f;
    patch.width = patch.height = Math.ceil(2 * r);
    const c = patch.getContext("2d")!;
    c.setTransform(f, 0, 0, f, r - HEART[0] * f, r - HEART[1] * f);
    c.drawImage(flush, 0, 0, FIGURE.w, FIGURE.h);
    c.globalCompositeOperation = "destination-in";
    const g = c.createRadialGradient(...HEART, PATCH * 0.15, ...HEART, PATCH);
    g.addColorStop(0, "#000000");
    g.addColorStop(0.5, "rgba(0, 0, 0, .7)");
    g.addColorStop(1, "rgba(0, 0, 0, 0)");
    c.fillStyle = g;
    c.fillRect(HEART[0] - PATCH, HEART[1] - PATCH, 2 * PATCH, 2 * PATCH);
  }

  // ── The body ───────────────────────────────────────────────

  const at = (s: Slide) => {
    const p = clamp((T - s.at) / s.span);
    return s.from + (s.to - s.from) * (s.how === "soft" ? 0.5 - 0.5 * Math.cos(Math.PI * p) : s.how === "even" ? p : 1 - (1 - p) ** 3);
  };
  const squeeze = (x: number) => (x <= 0 || x >= 0.37 ? 0 : x < 0.11 ? ease(x / 0.11) : 1 - ease((x - 0.11) / 0.26));

  /** How full the chest is, and how much taller that makes him. */
  let air = 0;
  const RISE = 0.008;

  let redNow = "";
  function drawRed() {
    const far = at(blood);
    let q = 0;
    if (T < end) for (const b of tape.beats) q = Math.max(q, squeeze(T - b.r - 0.03));
    const key = `${far.toFixed(4)} ${q.toFixed(3)}`;
    if (key === redNow || !ready()) return;
    redNow = key;
    const c = clean(red);
    if (far > 0.001) {
      open(c, red);
      onFigure(c, L!, () => {
        c.drawImage(flush, 0, 0, FIGURE.w, FIGURE.h);
        if (far > 0.999) return;
        const r = far * REACH;
        const g = c.createRadialGradient(...HEART, Math.max(0, r - EDGE), ...HEART, r);
        g.addColorStop(0, "#000000");
        g.addColorStop(1, "rgba(0, 0, 0, 0)");
        c.globalCompositeOperation = "destination-in";
        c.fillStyle = g;
        c.fillRect(-200, -200, FIGURE.w + 400, FIGURE.h + 400);
        c.globalCompositeOperation = "source-over";
      });
    }
    if (q > 0 && made!.patch.width > 1) {
      const f = L!.s * ratio, r = PATCH * L!.k * f;
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.globalAlpha = q * mix(0.8, 1, far);
      c.drawImage(made!.patch, (L!.ox + HEART[0] * L!.k) * f - red.x * ratio - r, (L!.oy + HEART[1] * L!.k) * f - red.y * ratio - r);
    }
  }
  function breathe() {
    const busy = tape.state(2, T);
    /** One quiet breath to a strip, two in the interview. Both are out when a strip ends. */
    const quiet = (1 - Math.cos((2 * Math.PI * T) / SWEEP)) / 2, quick = (1 - Math.cos((4 * Math.PI * T) / SWEEP)) / 2;
    air = at(chest) + (T < end ? sway * mix(0.55 * quiet, 0.35 * quick, busy) : 0);
    const to = air > 0.0005 ? `scale(${(1 + 0.004 * air).toFixed(5)}, ${(1 + RISE * air).toFixed(5)})` : "none";
    if (body.style.transform !== to) body.style.transform = to;
  }

  // ── What runs along the cables ─────────────────────────────

  /** How strongly signal i is changing, and how lively a quiet one is. */
  const rush = (i: number) => (T >= end ? 0 : tape.flow(i, T + 0.45));
  const calmly = () => (T >= end || arrival !== "done" ? 0 : Math.min(1, (end - T) / 0.5));
  /** Cotton dashes, `k` px of the piece to one of the pen. */
  function dashes(c: Pen, lines: Way[], i: number, k: number, ink: string | CanvasGradient = COTTON) {
    const hard = rush(i), soft = calmly() * (1 - hard);
    c.save();
    c.strokeStyle = ink;
    c.lineCap = "round";
    for (const [strong, on, off, speed] of [[hard, 5, 12, 60], [soft * 0.85, 4, 44, 46]]) {
      if (strong <= 0.01) continue;
      c.globalAlpha = row[i] * strong;
      c.setLineDash([on / k, off / k]);
      c.lineDashOffset = ((-T * speed) % (on + off)) / k;
      for (const { p, width } of lines) {
        c.lineWidth = Math.max(1.1 / k, width * 0.5);
        c.stroke(p);
      }
    }
    c.restore();
  }

  function drawBack(shown?: Shown) {
    const c = clean(back);
    if (shown) return drawn(c, back, made!.hose, made!.hoseWay, () => shown.lead(1), true);
    const { canvas, x, y } = made!.hose, f = ratio * L!.s;
    c.setTransform(...bend(1));
    c.globalAlpha = row[1];
    c.drawImage(canvas, x, y);
    if (T >= end) return;
    c.transform(f, 0, 0, f, -back.x * ratio, -back.y * ratio);
    onFigure(c, L!, () => dashes(c, made!.hoseWay, 1, L!.k));
  }

  /** The head, the neck and the chest carry their end of a lead up as they breathe in. Its other end stays on the peg. */
  function bend(i: number): [number, number, number, number, number, number] {
    const from = i === 0 ? [569, 58] : i === 1 ? [350, 263] : i === 2 ? [467, 540] : null;
    if (!from || air < 0.0005) return [1, 0, 0, 1, 0, 0];
    const { k, ox, oy, s, h, lx } = L!, f = ratio * s;
    const peg = lx[i] * f - lines.x * ratio, x = (ox + from[0] * k) * f - lines.x * ratio;
    const slope = (RISE * air * (h - oy - from[1] * k) * f) / (peg - x);
    return [1, slope, 0, 1, 0, -slope * peg];
  }
  function drawLines(shown?: Shown) {
    const c = clean(lines);
    for (const i of ROWS) {
      if (i === 1) continue;
      const { canvas, x, y } = made!.outer[i];
      if (shown) {
        drawn(c, lines, made!.outer[i], made!.out[i], () => shown.lead(i), true);
        continue;
      }
      c.setTransform(...bend(i));
      c.globalAlpha = row[i];
      c.drawImage(canvas, x, y);
      if (T >= end) continue;
      const f = ratio * L!.s;
      c.transform(f, 0, 0, f, -lines.x * ratio, -lines.y * ratio);
      onFigure(c, L!, () => dashes(c, made!.out[i], i, L!.k));
    }
  }

  /** A small live trace on a worn screen, x and y in the pen's units. */
  function scope(c: Pen, i: number, x0: number, x1: number, y: number, high: number, seconds: number, n: number) {
    const from = T - seconds, when: number[] = [];
    for (let k = 0; k <= n; k++) when.push(from + (k / n) * seconds);
    if (i === 2) for (const b of tape.beats) for (const o of TIPS) if (b.r + o > from && b.r + o < T) when.push(b.r + o);
    when.sort((a, b) => a - b);
    c.beginPath();
    for (const u of when) c.lineTo(mix(x0, x1, (u - from) / seconds), y - clamp(tape.wave(i, u, 0), -1, 1) * high);
    c.strokeStyle = SIGNALS[i].colour;
    c.lineWidth = 2.6;
    c.lineJoin = "round";
    c.stroke();
  }
  function drawWorn(shown?: Shown) {
    const c = clean(worn);
    for (const i of WORN) {
      if (shown && parts) {
        const on = shown.sensor(i), size = 1.25 - 0.25 * on, p = parts[i];
        lay(c, p.under, on, size, middle(i));
        if (made!.on[i].length) drawn(c, worn, p.leads, made!.on[i], () => shown.thin(i), true);
        lay(c, p.over, on, size, middle(i));
      } else lay(c, made!.worn[i], row[i]);
    }
    open(c, worn);
    onFigure(c, L!, () => {
      if (!shown && T < end) for (const i of [1, 2, 3]) dashes(c, made!.on[i], i, L!.k, i === 1 ? intoDark(c) : COTTON);
      if (!shown || shown.sensor(2) >= 1) {
        c.globalAlpha = row[2];
        scope(c, 2, MODULE.x - 20, MODULE.x + 20, MODULE.y + 2, 9, 1.9, 24);
      }
      if (!shown || shown.sensor(3) >= 1) {
        c.globalAlpha = row[3];
        c.save();
        c.translate(WRIST.x, WRIST.y);
        c.rotate(WRIST.turn);
        scope(c, 3, -11, 11, 0, 9, SWEEP, 16);
        c.restore();
      }
      const wet = tape.state(3, T);
      if (wet > 0)
        DROPS.forEach(([x, y, r], n) => {
          const on = ease((wet - 0.1 - n * 0.12) / 0.3);
          if (on <= 0) return;
          c.globalAlpha = row[3] * on;
          drop(c, x, y, r * (0.7 + 0.7 * on));
        });
    });
  }

  // ── The machines ───────────────────────────────────────────

  function drawHard(shown?: Shown) {
    const c = clean(hard), m = made!;
    for (const i of [4, 3, 2, 1, 0]) {
      if (shown) drawn(c, hard, m.cables[i], [m.outs[i]], () => shown.out(i), false);
      else lay(c, m.cables[i], row[i]);
    }
    for (const i of ROWS) lay(c, m.slots[i], row[i]);
    lay(c, m.machines);
    for (const i of ROWS) lay(c, m.sockets[i], row[i]);
    lay(c, m.chip);
    open(c, hard);
    const cut = loom(L!), { across, from, to, stripe } = band(L!);
    const part = (share: number, box: Box, draw: () => void) => {
      if (share <= 0) return;
      c.save();
      c.beginPath();
      c.rect(...box);
      c.clip();
      draw();
      c.restore();
    };
    const woven = shown ? shown.cloth : 1, fed = shown ? shown.ribbon : 1;
    part(woven, [cut.x, cut.y, cut.w * woven, cut.h], () => ROWS.forEach((i) => { c.globalAlpha = row[i]; thread(c, L!, i); }));
    const long = (from - to) * fed;
    part(fed, L!.phone ? [from - long, across, long, 5 * stripe] : [across, from - long, 5 * stripe, long], () =>
      ROWS.forEach((i) => { c.globalAlpha = row[i]; ribbon(c, L!, i); }));
    c.globalAlpha = 1;
    ribbonClamp(c, L!);
  }

  // ── The waves ──────────────────────────────────────────────

  /** A heartbeat's tip is thinner than the grid: these points of it are always drawn, s from its middle. */
  const TIPS = [-0.027, -0.012, 0, 0.012, 0.026];
  let cells = 1;
  /** What each wave is at each place of its strip: with a little of the raw signal for the window, clean for the monitor. */
  let mixed: Float32Array[] = [], pure: Float32Array[] = [];
  /** Up to this moment they are worked out. */
  let penned = -Infinity;

  const strip = () => {
    const gone = T - Math.floor(T / SWEEP + 1e-6) * SWEEP, whole = gone < 1e-3;
    return { start: whole ? T - SWEEP : T - gone, tip: whole ? null : gone / SWEEP };
  };
  const both = (i: number, u: number, x: number) => 0.8 * tape.wave(i, u, x) + 0.2 * tape.raw(i, u, x);
  function write() {
    const { start, tip } = strip();
    for (let k = 0; k <= cells; k++) {
      const x = k / cells, u = start + x * SWEEP - (tip !== null && x > tip ? SWEEP : 0);
      if (u < penned - 1e-6) continue;
      for (const i of ROWS) {
        pure[i][k] = tape.wave(i, u, x);
        mixed[i][k] = both(i, u, x);
      }
    }
    penned = T;
  }
  /** Places on a strip for the tips of its beats. */
  function tips() {
    const { start, tip } = strip(), list: [x: number, u: number][] = [];
    for (const b of tape.beats)
      for (const o of TIPS) {
        const u = b.r + o;
        if (u <= T - SWEEP || u > T) continue;
        const x = (((u - start) / SWEEP) % 1 + 1) % 1;
        list.push([x, u]);
      }
    return { list: list.sort((a, b) => a[0] - b[0]), tip };
  }

  function drawWaves(c: Pen, upTo: (i: number) => number, screen: number) {
    const { tip } = strip(), beats = tips().list;
    const { mini, lines } = L!.screen;
    /** A wave of values `from` into a path. */
    const path = (i: number, from: Float32Array, stride: number, x0: number, w: number, y: number, high: number, most: number, exact: (u: number, x: number) => number) => {
      const p = new Path2D();
      let up = true, b = 0;
      const put = (x: number, v: number) => {
        if (x > most) return;
        if (tip !== null && x > tip && x < tip + GAP) return void (up = true);
        const X = x0 + x * w, Y = y - clamp(v, -1, 1.05) * high;
        if (up) p.moveTo(X, Y);
        else p.lineTo(X, Y);
        up = false;
      };
      for (let k = 0; k <= cells; k += stride) {
        const x = k / cells;
        if (i === 2) for (; b < beats.length && beats[b][0] < x; b++) put(beats[b][0], exact(beats[b][1], beats[b][0]));
        put(x, from[k]);
      }
      return p;
    };
    const stride = L!.phone ? 3 : 2;
    for (const i of ROWS) {
      c.globalAlpha = row[i];
      const y = L!.row[i], x0 = L!.lx[i] + 7, w = L!.lr[i] - L!.lx[i] - 14, most = upTo(i);
      if (most > 0) {
        wave(c, path(i, mixed[i], 1, x0, w, y, L!.wh, most, (u, x) => both(i, u, x)), i, L!.phone ? 1.8 : 2.3, [x0, x0 + w]);
        if (tip !== null) {
          c.globalAlpha = row[i] * Math.min(1, tip / 0.05, (1 - tip) / 0.05);
          nib(c, x0 + tip * w, y - clamp(both(i, T, tip), -1, 1.05) * L!.wh, i, L!.phone ? 1.9 : 2.4);
        }
      }
      if (mini && screen > 0) {
        c.globalAlpha = row[i] * screen;
        wave(c, path(i, pure[i], stride, mini[0], mini[1] - mini[0], lines[i], mini[2], 1, (u, x) => tape.wave(i, u, x)), i, L!.phone ? 1.4 : 1.7);
      }
    }
    c.globalAlpha = 1;
  }

  // ── What is alive ──────────────────────────────────────────

  /** `count` is null while the number has not come yet. */
  function drawLive(shown?: Shown) {
    const c = clean(live);
    write();
    open(c, live);
    const screen = shown ? shown.screen : 1;
    drawWaves(c, shown ? shown.wave : () => 1, screen);
    if (!shown && T < end)
      for (const i of ROWS) dashes(c, made!.runs[i], i, 1);
    const score = tape.score(T) * screen;
    if (screen > 0) {
      const [x, y, w, h] = L!.screen.meter;
      c.save();
      c.beginPath();
      c.rect(x, y, (w * score) / 100, h);
      c.clip();
      scoreCloth(c, L!);
      c.restore();
      pointer(c, L!, score);
      usual(c, L!);
      for (const i of ROWS) {
        c.globalAlpha = row[i] * Math.min(1, screen * 2);
        bead(c, L!, i, mix(...SIGNALS[i].gap, tape.state(i, T, BASELINE)) * screen);
      }
    }
    if (!shown) {
      runPick(c);
      runRibbon(c);
    }
    c.globalAlpha = 1;
    const text = screen > 0 ? String(Math.round(score)) : "";
    if (number.textContent !== text) number.textContent = text;
    const colour = blend(COTTON, HOT, hot);
    if (number.style.fill !== colour) number.style.fill = colour;
  }
  /** One bright cotton thread goes through the loom, all five at once, and out along the ribbon. */
  function runPick(c: Pen) {
    if (pick >= 1) return;
    const { x, y, w, h, each } = loom(L!), { across, from, to, stripe } = band(L!);
    const head = ease(pick / 0.68), on = Math.min(1, (1 - pick) / 0.15);
    c.save();
    c.beginPath();
    c.rect(x, y, w, h);
    c.clip();
    c.strokeStyle = "#ffffff";
    c.lineCap = "round";
    c.lineWidth = L!.phone ? 2.2 : 3.4;
    c.globalAlpha = on;
    for (const i of ROWS) {
      const Y = y + 4 + each * (i + 0.5);
      c.beginPath();
      c.moveTo(x + w * Math.max(0, head - 0.45), Y);
      c.lineTo(x + w * head, Y);
      c.stroke();
    }
    c.restore();
    const up = clamp((pick - 0.55) / 0.45);
    if (!up) return;
    c.globalAlpha = on;
    c.fillStyle = "#ffffff";
    const long = (from - to) * 0.4, a = from - up * (from - to - long * 0.4);
    if (L!.phone) c.fillRect(a, across, Math.min(long, from - a), 5 * stripe);
    else c.fillRect(across, a, 5 * stripe, Math.min(long, from - a));
  }
  /** While the score moves, picks of cotton climb the ribbon to the monitor. */
  function runRibbon(c: Pen) {
    if (fed <= 0) return;
    const { across, from, to, stripe } = band(L!);
    c.fillStyle = COTTON;
    c.globalAlpha = 0.9 * fed;
    for (let d = (T * 60) % 15; d < from - to - 2; d += 15) {
      if (L!.phone) c.fillRect(from - d - 2, across, 2.4, 5 * stripe);
      else c.fillRect(across, from - d - 2, 5 * stripe, 2.4);
    }
  }

  function drawMoving() {
    breathe();
    drawLive();
    drawWorn();
    drawLines();
    drawBack();
    drawRed();
  }
  function drawAll() {
    redNow = "";
    drawHard();
    drawMoving();
  }

  // ── Arrival ────────────────────────────────────────────────

  function prepare() {
    if (parts) return;
    parts = ROWS.map((i) => ({
      under: sheet(worn, boxOf(i), (c) => under(c, L!, i)),
      leads: sheet(worn, boxOf(i), (c) => wire(c, L!, i, "on")),
      over: sheet(worn, boxOf(i), (c) => over(c, L!, i)),
    }));
  }
  /** The picture as it stands `t` seconds into its arrival. The body and the machines stand there all the time. */
  function assemble() {
    const go = (from: number, span: number) => ease((t - from) / span);
    const from = (i: number) => 0.32 + i * STEP;
    const shown: Shown = {
      sensor: (i) => go(i * STEP, 0.22),
      thin: (i) => go(from(i), 0.22),
      lead: (i) => go(from(i) + 0.14, 0.24),
      wave: (i) => (t - from(i) - 0.34 <= 0 ? 0 : clamp((t - from(i) - 0.34) / 0.34)),
      out: (i) => go(from(i) + 0.6, 0.28),
      cloth: go(1.16, 0.34),
      ribbon: go(1.38, 0.2),
      screen: go(1.48, 0.4),
    };
    drawBack(shown);
    drawWorn(shown);
    drawLines(shown);
    drawHard(shown);
    drawLive(shown);
    for (const w of words) w.style.opacity = go(1.3, 0.25).toFixed(3);
  }
  function takeApart() {
    arrival = "waiting";
    t = 0;
    prepare();
    assemble();
  }
  function arrived() {
    if (arrival === "done") return;
    arrival = "done";
    parts = null;
    for (const w of words) w.style.opacity = "";
    drawAll();
  }

  // ── The clock ──────────────────────────────────────────────

  const toward = (v: number, goal: number, by: number) => (v < goal ? Math.min(goal, v + by) : Math.max(goal, v - by));
  function focus(by: number) {
    let changed = false;
    for (const i of ROWS) {
      const next = toward(row[i], looked === null || looked === i ? 1 : OTHERS, by);
      changed ||= next !== row[i];
      row[i] = next;
    }
    if (changed && L && arrival === "done") drawHard();
    return changed;
  }
  function report() {
    for (const i of ROWS) {
      const now = tape.state(i, T) > 0.5;
      if (now !== turned[i]) hooks.onTurn(i, (turned[i] = now));
    }
    if (T >= settleAt) {
      settleAt = Infinity;
      hooks.onSettle(!!target);
    }
  }
  /** Colours and strengths that follow the score in their own time. */
  function follow(dt: number) {
    const score = tape.score(T), before = hot + fed;
    hot = toward(hot, score > 55 ? 1 : 0, dt / 0.3);
    const feeding = T < end && ROWS.some((i) => { const v = tape.state(i, T, SCORE); return v > 0.01 && v < 0.99; }) && Math.abs(score - lastScore) > 1e-3;
    fed = toward(fed, feeding ? 1 : 0, dt / 0.2);
    lastScore = score;
    sway = toward(sway, target === 0 && T < settleAt && settleAt < Infinity ? 0 : 1, dt / 0.5);
    return hot + fed !== before;
  }

  function tick(now: number) {
    frame = 0;
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 1 / 60;
    last = now;
    if (!L) return;
    if (arrival === "running") {
      t += dt;
      if (t < ARRIVES) {
        assemble();
        return wake();
      }
      arrived();
      greeted = true;
      end = T + LIVE * SWEEP;
    }
    const fading = focus(dt / 0.16), picking = pick < 1;
    pick = Math.min(1, pick + dt / 0.9);
    const was = T;
    if (T < end) {
      T = Math.min(end, T + dt);
      tape.reach(T);
      if (after && T >= after.at) { chest = { ...after, from: at(chest) }; after = null; }
      report();
    }
    const turning = follow(dt);
    const more = fading || picking || turning;
    if (arrival === "done" && (more || was < end)) drawMoving();
    if (more || T < end) wake();
  }
  function wake() {
    if (frame || !seen || document.hidden) return;
    frame = requestAnimationFrame(tick);
  }
  function rouse() {
    if (!frame) last = 0;
    wake();
  }

  // ── Seen and unseen ────────────────────────────────────────

  let eye: IntersectionObserver | null = null;
  let unwait = () => {};
  /** Set when the piece has shown enough. The picture is waited for, a moment, and so is a page that runs past. */
  let called = false;
  let gone = false;
  /** The signals have run for the reader since the piece came into view. */
  let greeted = still;
  function greet() {
    if (greeted || arrival !== "done") return;
    greeted = true;
    unwait();
    unwait = whenResting(() => {
      if (!seen) return void (greeted = false);
      end = Math.max(end, T + LIVE * SWEEP);
      rouse();
    });
  }
  function call() {
    if (called || arrival !== "waiting") return;
    called = true;
    const figure = root.querySelector("img");
    const here = figure && !figure.complete ? figure.decode().catch(() => null) : null;
    Promise.race([Promise.resolve(here), new Promise((done) => setTimeout(done, 400))]).then(() => {
      if (gone) return;
      unwait = whenResting(() => {
        if (arrival !== "waiting") return;
        if (!seen) return void (called = false);
        arrival = "running";
        rouse();
      });
    });
  }
  function watch() {
    eye = new IntersectionObserver(
      ([e]) => {
        seen = e.isIntersecting;
        if (!seen) {
          cancelAnimationFrame(frame);
          frame = 0;
          // Scrolled straight past: it is whole when the reader comes back.
          if (arrival === "running" || called) arrived();
          // Each time it comes back into view it is alive again for a while.
          greeted = still;
          return;
        }
        const enough = Math.min(SHOWING, (0.7 * window.innerHeight) / e.boundingClientRect.height);
        if (e.intersectionRatio >= enough - 0.01) arrival === "waiting" ? call() : greet();
        if (arrival === "running" || T < end) rouse();
      },
      { threshold: [0, 0.05, 0.1, SHOWING, 0.25, 0.4, 0.6] }
    );
    eye.observe(root);
  }
  const shows = () => {
    if (!document.hidden && (arrival === "running" || T < end)) rouse();
  };
  // A jump from the menu lands on the finished picture.
  const jumped = (e: Event) => void ((e as CustomEvent<string>).detail === root.closest("section")?.id && arrived());
  document.addEventListener("visibilitychange", shows);
  window.addEventListener("near", jumped);
  // The graphics came back empty. Everything is drawn again as it stood; the clock is left alone.
  const revived = onRevive(() => {
    if (!L) return;
    make();
    if (arrival === "done") return drawAll();
    parts = null;
    prepare();
    assemble();
  });
  flush.onload = () => {
    makePatch();
    redNow = "";
    if (L) drawRed();
  };
  flush.src = "/research/flush.webp";

  // ── What the visitor does ──────────────────────────────────

  return {
    resize(next) {
      const first = !L;
      L = next;
      ratio = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
      const page = root.getBoundingClientRect(), { s } = next;
      const top = page.top + window.scrollY;
      /** On whole pixels of the screen, so that fine lines stay sharp. */
      const fit = (layer: Layer, x0: number, y0: number, x1: number, y1: number) => {
        layer.x = Math.round((page.left + x0 * s) * ratio) / ratio - page.left;
        layer.y = Math.round((top + y0 * s) * ratio) / ratio - top;
        const { canvas } = layer;
        canvas.width = Math.ceil((x1 * s - layer.x) * ratio);
        canvas.height = Math.ceil((y1 * s - layer.y) * ratio);
        Object.assign(canvas.style, { left: `${layer.x}px`, top: `${layer.y}px`, width: `${canvas.width / ratio}px`, height: `${canvas.height / ratio}px` });
      };
      const right = Math.max(...next.lx) + 6;
      for (const l of [back, red, worn, lines]) fit(l, next.ox - 4, -12, l === red ? next.ox + FIGURE.w * next.k : right, next.h + 22);
      for (const l of [hard, live]) fit(l, next.phone ? -18 : Math.min(...next.lx) - 12, -14, next.w + 20, next.h + 22);
      body.style.transformOrigin = `${(next.ox + 440 * next.k) * s}px ${next.h * s}px`;
      cells = Math.round(Math.max(...next.lr.map((v, i) => v - next.lx[i])) * 1.6);
      mixed = ROWS.map(() => new Float32Array(cells + 1));
      pure = ROWS.map(() => new Float32Array(cells + 1));
      penned = -Infinity;
      parts = null;
      make();
      const shown = Math.min(page.bottom, window.innerHeight) - Math.max(page.top, 0);
      // The reader may be on the way here from the menu: then it stands finished.
      const sent = location.hash === `#${root.closest("section")?.id}`;
      if (first && !still && !sent && shown < SHOWING * page.height) takeApart();
      else if (arrival === "done") drawAll();
      else { prepare(); assemble(); }
      if (first) watch();
    },

    press(go, again = false) {
      arrived();
      greeted = true;
      target = go ? 1 : 0;
      tape.turn(target, T);
      const held = at(chest), redness = at(blood);
      if (go) {
        chest = { from: held, to: 1, at: T + (again ? STANDS : 0), span: 0.9 };
        after = null;
        blood = { from: redness, to: 1, at: T + (again ? STANDS : 0.15), span: 1.5 };
      } else {
        // One last breath in, then all of it out. The red goes back to the heart as the button runs empty.
        chest = { from: held, to: held + 0.33, at: T, span: 0.4 };
        after = { from: 0, to: 0, at: T + 0.4, span: 2.2, how: "soft" };
        blood = { from: redness, to: 0, at: T, span: SETTLED[0], how: "even" };
      }
      settleAt = T + SETTLED[target];
      end = (Math.ceil((T + STEADY[target]) / SWEEP - 1e-6) + 1) * SWEEP;
      if (still) {
        T = end;
        tape.reach(T);
        chest = { from: 0, to: 0, at: 0, span: 1 };
        blood = { from: target, to: target, at: 0, span: 1 };
        after = null;
        hot = target;
        report();
        drawMoving();
        return;
      }
      rouse();
    },

    stir() {
      if (still || !L || arrival !== "done" || T < end) return;
      end = T + SWEEP;
      rouse();
    },

    look(r, middle) {
      looked = r;
      if (r !== null || middle) arrived();
      if (still) {
        focus(1);
        if (L) drawMoving();
        return;
      }
      if (middle) pick = 0;
      rouse();
    },

    stop() {
      gone = true;
      cancelAnimationFrame(frame);
      eye?.disconnect();
      unwait();
      flush.onload = null;
      document.removeEventListener("visibilitychange", shows);
      window.removeEventListener("near", jumped);
      revived();
    },
  };
}
