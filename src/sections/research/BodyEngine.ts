import { reducedMotion } from "../../ui/scroll/page";
import { onRevive } from "../../ui/revive";
import { Layout } from "./BodyLayout";
import { SIGNALS } from "./BodyWaves";
import { arteries } from "./LabArtery";
import { cord, curve, draft, feature, frontEnd, goldWires, marker, path, processor, quietStages, samples, slider, strip, usualLine, wayOut, weaveGround } from "./LabChips";
import { BASELINE, FEATURE, LATE, SETTLED, STEADY, SWEEP, Tape, ease, mix } from "./LabSignals";

/*
 * All that moves in the publication piece. One clock drives the waves, the heart, the breath and the score, so they agree at
 * every moment, and it stops when the pen has finished a clean strip. Nothing runs off screen or once all is settled.
 *
 * The finished picture is what stands on the page. Only when the piece is still out of sight is it taken apart, to be put
 * together once as the reader arrives.
 */

const COUNT = SIGNALS.length;
const ROWS = [0, 1, 2, 3, 4];
/** How much of the piece must show before the arrival starts. */
const SHOWING = 0.15;
/** Where the arrival starts, s: the skeleton, the heart, the sensors and the hardware stand already. */
const BEGUN = 1.3;
/** After it, the pen runs this many strips at rest. */
const LIVE = 2;
/** How faint the other rows and stages go when one is chosen, and how strong the raw signal shows. */
const OTHERS = 0.25;
const RAW = 0.45;
/** Not quite unseen, so that the browser has it ready before it is needed. */
const faint = (v: number) => Math.max(0.002, v).toFixed(3);

export interface Lab {
  resize(layout: Layout): void;
  press(busy: boolean): void;
  look(row: number | null, stage: number | null): void;
  stop(): void;
}
interface Hooks {
  /** Row `row` now reads as in the interview, or as at rest. */
  onTurn(row: number, busy: boolean): void;
  onSettle(busy: boolean): void;
}
interface Parts { draft: HTMLCanvasElement; fronts: HTMLCanvasElement; wires: HTMLCanvasElement; chip: HTMLCanvasElement; ground: HTMLCanvasElement; rows: HTMLCanvasElement[]; blood: HTMLCanvasElement }
interface Slide { from: number; to: number; at: number; span: number; soft?: boolean }

export function runLab(root: HTMLElement, hooks: Hooks): Lab {
  const still = reducedMotion();
  const one = <T extends Element>(what: string) => root.querySelector<T>(what)!;
  const all = <T extends Element>(what: string) => [...root.querySelectorAll<T>(what)];

  const [hard, paths, live] = all<HTMLCanvasElement>("canvas[data-layer]");
  const [calm, busy] = all<HTMLCanvasElement>("[data-arteries] canvas");
  const base = one<HTMLElement>("[data-base]");
  const baseIn = one<HTMLElement>("[data-base-in]");
  const ribs = all<HTMLElement>("[data-ribs]");
  const breath = one<SVGElement>("[data-breath]");
  const heart = one<HTMLElement>("[data-heart]");
  const heartBusy = one<HTMLElement>("[data-heart-busy]");
  const far = one<HTMLElement>("[data-far]");
  const pulse = one<SVGElement>("[data-pulse]");
  const pulseWay = pulse.querySelector("path")!;
  const sweat = all<SVGElement>("[data-sweat]");
  const sensors = all<SVGElement>("[data-sensor]");
  const leads = all<SVGElement>("[data-lead] > g");
  const cables = all<SVGElement>("[data-cable]");
  const words = all<SVGElement>("[data-word]");
  const number = one<SVGTextElement>("[data-score]");
  const rule = one<HTMLElement>("[data-rule]");

  let L: Layout | null = null;
  let ratio = 1;
  /** Left edge of the canvases in the piece, px. On a whole pixel of the screen, so that fine lines stay sharp. */
  let left = 0;
  /** Where along a strip the wave is worked out, 0 to 1. */
  let grid: number[] = [];

  const tape = new Tape(2 * SWEEP);
  /** Seconds on the tape. Runs until `end`, which is always the end of a strip. */
  let T = 2 * SWEEP;
  let end = T;
  let settleAt = Infinity;
  let target: 0 | 1 = 0;
  const turned = ROWS.map(() => false);
  let chest: Slide = { from: 0, to: 0, at: 0, span: 1 };
  let after: Slide | null = null;

  const row = ROWS.map(() => 1);
  const raw = ROWS.map(() => 0);
  const hush = [0, 0, 0, 0];
  let looked: number | null = null;
  let stage: number | null = null;

  let arrival: "waiting" | "running" | "done" = "done";
  let t = 0;
  /** How long it takes, s. On a phone the lines have further to run. */
  const arrives = () => (L!.phone ? 3.3 : 3.05);
  /** What the arrival puts together, each finished on a sheet of its own. */
  let parts: Parts | null = null;
  /** Layers that the arrival has finished with. */
  let hardDone = false, pathsDone = false, bloodAt = 1;
  let seen = false;
  let frame = 0;
  let last = 0;

  const pen = (canvas: HTMLCanvasElement) => {
    const c = canvas.getContext("2d")!;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, canvas.width, canvas.height);
    c.setTransform(ratio * L!.s, 0, 0, ratio * L!.s, -left * ratio, 0);
    return c;
  };
  const at = (s: Slide) => {
    const p = Math.min(1, Math.max(0, (T - s.at) / s.span));
    return s.from + (s.to - s.from) * (s.soft ? 0.5 - 0.5 * Math.cos(Math.PI * p) : 1 - (1 - p) ** 3);
  };

  // ── Hardware and paths ─────────────────────────────────────

  function drawHard() {
    const c = pen(hard);
    processor(c, L!);
    for (const i of ROWS) { frontEnd(c, L!, i); goldWires(c, L!, i); }
  }
  function drawPaths() {
    const c = pen(paths);
    weaveGround(c, L!);
    for (const i of [4, 3, 2, 1, 0]) { c.globalAlpha = row[i]; path(c, L!, i); }
    c.globalAlpha = 1;
  }

  // ── What is alive ──────────────────────────────────────────

  function drawLive(shown?: { wave(i: number): number; value(i: number): number; cord: number; count: number | null }) {
    const c = pen(live);
    const fr = T - Math.floor(T / SWEEP + 1e-6) * SWEEP;
    const whole = fr < 1e-3;
    const start = whole ? T - SWEEP : T - fr;
    const tip = whole ? null : fr / SWEEP;
    // As it arrives, the pointer comes down on 0 and the number climbs with it.
    const score = tape.score(T) * (shown ? shown.count ?? 0 : 1);
    /** How far reading i stands from its usual level. */
    const off = (i: number) => mix(...SIGNALS[i].gap, tape.state(i, T, BASELINE));
    for (const i of ROWS) {
      const upTo = shown ? shown.wave(i) : 1;
      c.globalAlpha = row[i];
      if (upTo > 0) {
        let xs = grid;
        if (i === 2) {
          // The tip of a heartbeat is thinner than the grid: give each its own points.
          xs = [...grid];
          for (const b of tape.beats) for (const o of [-0.027, -0.012, 0, 0.012, 0.026]) {
            const u = b.r + o;
            if (u > T - SWEEP && u < T) xs.push((((u - start) / SWEEP) % 1 + 1) % 1);
          }
          xs.sort((a, b) => a - b);
        }
        const when = (x: number) => start + x * SWEEP - (tip !== null && x > tip ? SWEEP : 0);
        if (raw[i] > 0) {
          c.globalAlpha = row[i] * raw[i] * RAW;
          const fine: number[] = [];
          for (let x = 0; x <= 1; x += 0.45 / L!.ww) fine.push(x);
          curve(c, L!, fine, fine.map((x) => tape.raw(i, when(x), x)), L!.row[i], "#f7f2e6", 0.8, tip, 1);
          c.globalAlpha = row[i];
        }
        strip(c, L!, i, xs, xs.map((x) => tape.wave(i, when(x), x)), tip, upTo);
      }
      const value = shown ? shown.value(i) : 1;
      if (value > 0) {
        c.globalAlpha = row[i] * value;
        feature(c, L!, i, tape.state(i, T, FEATURE), T - LATE[FEATURE], tape.beats);
        slider(c, L!, i, off(i) * value);
      }
      const flow = shown || T >= end ? 0 : tape.flow(i, T);
      if (flow > 0) { c.globalAlpha = row[i] * flow; samples(c, L!, i, T); }
    }
    c.globalAlpha = 1;
    if (!shown || shown.value(0) > 0) usualLine(c, L!);
    for (const i of ROWS) {
      const value = shown ? shown.value(i) : 1;
      if (value > 0) { c.globalAlpha = row[i] * value; marker(c, L!, i, off(i) * value); }
    }
    // When one stage speaks, the cord below the weave goes quiet with the others.
    c.globalAlpha = 1 - 0.55 * hush[3];
    cord(c, L!, score, shown ? shown.cord : 1, row);
    c.globalAlpha = 1;
    if (hush.some((v) => v > 0)) quietStages(c, L!, hush);
    const text = shown && shown.count === null ? "" : String(Math.round(score));
    if (number.textContent !== text) number.textContent = text;
  }

  const set = (el: HTMLElement | SVGElement, key: "transform" | "opacity" | "visibility", value: string) => {
    if (el.style[key] !== value) el.style[key] = value;
  };
  function squeeze(x: number) {
    const q = x <= 0 || x >= 0.37 ? 0 : x < 0.11 ? ease(x / 0.11) : 1 - ease((x - 0.11) / 0.26);
    return q;
  }
  function drawBody() {
    const { k, s } = L!;
    const px = k * s;
    const h = tape.state(2, T), p = tape.state(1, T), wet = tape.state(3, T), air = at(chest);
    const lift = air ? `translateY(${(-5 * air * px).toFixed(2)}px) scale(${(1 + 0.04 * air).toFixed(4)}, ${(1 + 0.012 * air).toFixed(4)})` : "none";
    ribs.forEach((g) => set(g, "transform", lift));
    set(breath, "transform", air ? `translateY(${(6 * air * px).toFixed(2)}px)` : "none");
    set(breath, "opacity", (0.55 + 0.25 * Math.min(1, air)).toFixed(3));
    set(busy, "opacity", p.toFixed(3));
    set(calm, "opacity", p > 0.98 ? "0" : "1");
    set(heartBusy, "opacity", h.toFixed(3));
    sweat.forEach((g, i) => set(g, "opacity", ease((wet - i * 0.25) / 0.5).toFixed(3)));
    let q = 0, run = -1;
    if (T < end) for (const b of tape.beats) {
      q = Math.max(q, squeeze(T - b.r - 0.03));
      const x = (T - b.r - 0.05) / 0.22;
      if (x > 0 && x < 1) run = x;
    }
    beat(1 + 0.07 * h, q);
    set(pulse, "visibility", run >= 0 ? "visible" : "hidden");
    if (run >= 0) pulseWay.setAttribute("stroke-dashoffset", (5 - run * 104).toFixed(1));
  }
  /** `rise` keeps its middle in place while it is still growing, px. */
  const beat = (size: number, q: number, rise = 0) =>
    set(heart, "transform", size === 1 && !q ? "none" : `translateY(${rise.toFixed(1)}px) scale(${(size * (1 - 0.045 * q)).toFixed(4)}, ${(size * (1 - 0.03 * q)).toFixed(4)}) rotate(${(1.5 * q).toFixed(2)}deg)`);

  /** The arteries at rest, or 1 for the interview. */
  function vessels(canvas: HTMLCanvasElement, i: number) {
    const c = canvas.getContext("2d")!, f = L!.k * L!.s * ratio;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, canvas.width, canvas.height);
    c.setTransform(f, 0, 0, f, 40 * f, 0);
    arteries(c, i ? 1.25 : 1, i ? "#e8354f" : "#b93450");
  }

  function drawAll() {
    drawHard();
    drawPaths();
    drawLive();
    drawBody();
  }

  // ── Arrival ────────────────────────────────────────────────

  const copy = (draw: (c: CanvasRenderingContext2D) => void) => {
    const sheet = document.createElement("canvas");
    sheet.width = hard.width; sheet.height = hard.height;
    draw(pen(sheet));
    return sheet;
  };
  /** Draws everything once, ahead of time, so that the arrival only has to lay finished sheets on each other. */
  function prepare() {
    if (parts || !L) return;
    const blood = document.createElement("canvas");
    blood.width = calm.width; blood.height = calm.height;
    vessels(blood, 0);
    parts = {
      draft: copy((c) => draft(c, L!)),
      fronts: copy((c) => ROWS.forEach((i) => frontEnd(c, L!, i))),
      wires: copy((c) => ROWS.forEach((i) => goldWires(c, L!, i))),
      chip: copy((c) => processor(c, L!)),
      ground: copy((c) => weaveGround(c, L!)),
      rows: ROWS.map((i) => copy((c) => path(c, L!, i))),
      blood,
    };
  }
  /** Lays part of a finished sheet where it belongs, to the pixel. Measures in units. */
  function lay(c: CanvasRenderingContext2D, sheet: HTMLCanvasElement, x: number, y: number, w: number, h: number, alpha = 1) {
    const f = ratio * L!.s, px = (v: number, most: number) => Math.min(most, Math.max(0, Math.round(v)));
    const a = px(x * f - left * ratio, sheet.width), b = px(y * f, sheet.height);
    const wide = px((x + w) * f - left * ratio, sheet.width) - a, high = px((y + h) * f, sheet.height) - b;
    if (wide <= 0 || high <= 0 || alpha <= 0) return;
    c.globalAlpha = alpha;
    c.drawImage(sheet, a, b, wide, high, a, b, wide, high);
    c.globalAlpha = 1;
  }
  const clean = (canvas: HTMLCanvasElement) => {
    const c = pen(canvas);
    c.setTransform(1, 0, 0, 1, 0, 0);
    return c;
  };
  /** As much of a line as a pen has drawn, 0 to 1. Its parts run straight across or straight down. */
  function drawn(c: CanvasRenderingContext2D, sheet: HTMLCanvasElement, points: number[][], share: number) {
    const long = (i: number) => Math.hypot(points[i + 1][0] - points[i][0], points[i + 1][1] - points[i][1]);
    let rest = share * points.slice(1).reduce((sum, _, i) => sum + long(i), 0);
    for (let i = 0; i < points.length - 1 && rest > 0; i++) {
      const q = Math.min(1, rest / long(i)), [a, b] = points[i], x = mix(a, points[i + 1][0], q), y = mix(b, points[i + 1][1], q);
      lay(c, sheet, Math.min(a, x) - 1, Math.min(b, y) - 1, Math.abs(x - a) + 2, Math.abs(y - b) + 2);
      rest -= long(i);
    }
  }
  /** Arteries grow outward from the heart: as much of them as lies within reach of it. */
  function grow(share: number) {
    if (share === bloodAt) return;
    bloodAt = share;
    const c = calm.getContext("2d")!, w = calm.width, h = calm.height;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, w, h);
    if (share <= 0) return;
    c.save();
    if (share < 1) { c.beginPath(); c.arc(0.47 * w, 0.38 * h, (share * 400 * w) / 392, 0, 7); c.clip(); }
    c.drawImage(parts!.blood, 0, 0);
    c.restore();
  }

  /** The picture as it stands `t` seconds into its arrival. */
  function assemble() {
    const { s, k, oy, row: y, bx, wx, ww, chip, well, die, phone, w, h } = L!;
    /** Where the cloth begins: a height, or on a phone a place from the left. */
    const woof = phone ? well[0] + die.V - L!.weave : well[1] + L!.weave;
    const go = (from: number, span: number) => ease((t - from) / span);

    // One cotton line travels down. Behind it stand the skeleton, and the outlines of all the hardware.
    const down = Math.min(1, t / 1.1), line = down * h * s;
    set(rule, "transform", `translateY(${line.toFixed(1)}px)`);
    set(rule, "opacity", t <= 0 ? "0" : String(1 - go(1.05, 0.2)));
    const full = 532 * k * s + 20, hidden = Math.round((full - Math.min(full, Math.max(0, line - oy * s + 20))) * ratio) / ratio;
    set(base, "transform", hidden ? `translateY(${-hidden}px)` : "");
    set(baseIn, "transform", hidden ? `translateY(${hidden}px)` : "");

    // The heart comes whole, from its own middle. Arteries grow outward from it.
    grow(go(0.55, 0.75));
    const born = go(0.42, 0.32);
    set(heart, "opacity", born > 0 ? "1" : faint(0));
    set(far, "opacity", faint(go(0.72, 0.25)));
    const size = 0.12 + 0.88 * born;
    beat(size, squeeze(t - 0.86) + squeeze(t - 1.82), 34 * (1 - size) * k * s);

    // Sensors settle on from head to finger, then their cables draw out.
    sensors.forEach((g) => {
      const on = go(Number(g.dataset.sensor), 0.2);
      set(g, "opacity", faint(on));
      set(g, "transform", on >= 1 ? "" : `scale(${(1.45 - 0.45 * on).toFixed(3)})`);
    });
    leads.forEach((g, n) => set(g, "opacity", faint(go(0.85 + n * 0.08, 0.25))));
    cables.forEach((g, i) => {
      const out = go(0.95 + i * 0.05, 0.36);
      g.style.strokeDasharray = "1 2";
      g.style.strokeDashoffset = (1 - out).toFixed(4);
      set(g, "visibility", out > 0 ? "visible" : "hidden");
    });

    // The finished hardware comes up inside its outlines, front ends first, row by row. The gold wires come last.
    const { draft: lines, fronts, wires, chip: large, ground, rows } = parts!;
    if (!hardDone) {
      const c = clean(hard);
      lay(c, lines, 0, 0, w, line / s, 0.75 * (1 - go(1.45, 0.3)));
      for (const i of ROWS) {
        const top = y[i] - 29 * L!.bs, high = 60 * L!.bs, wide = bx + 92 * L!.bs;
        lay(c, fronts, 0, top, wide, high, go(0.62 + i * 0.11, 0.35));
        lay(c, wires, 0, top, wide, high, go(1.2 + i * 0.06, 0.18));
      }
      lay(c, large, 0, 0, w + 4, h, go(1.05, 0.45));
      hardDone = t >= 1.75;
    }

    // One order for every row: its wave is written, only then does its line leave for the large processor, and only when
    // that has arrived do the stages answer and the threads run. Then the cloth is woven, and its cord comes down on the scale.
    const gone = (i: number) => 1.67 + i * 0.05;
    const wave = (i: number) => go(gone(i) - 0.32, 0.32);
    const loom = phone ? 2.4 : 2.12, woven = go(loom, 0.32), drop = loom + 0.3;
    if (!pathsDone) {
      const c = clean(paths);
      const cloth = (sheet: HTMLCanvasElement) =>
        phone ? lay(c, sheet, woof * (1 - woven), chip[1], woof * woven, h) : lay(c, sheet, bx, woof, w, woven * (h - woof));
      if (woven > 0) cloth(ground);
      for (const i of [4, 3, 2, 1, 0]) {
        // The short line from the front end to where its wave begins.
        lay(c, rows[i], bx, y[i] - 3, go(gone(i) - 0.42, 0.12) * (wx - bx), 6);
        if (phone) {
          drawn(c, rows[i], wayOut(L!, i), go(gone(i), 0.42));
          lay(c, rows[i], woof, well[1] - 1, w - woof, go(gone(i) + 0.38, 0.3) * (h - well[1]));
        } else if (wave(i) >= 1) {
          const end = wx + ww;
          lay(c, rows[i], end, 0, go(gone(i), 0.3) * (w - end), mix(y[i] + die.half + 2, woof, go(gone(i) + 0.17, 0.27)));
        }
        if (woven > 0) cloth(rows[i]);
      }
      pathsDone = woven >= 1;
    }
    if (t > 1.3)
      drawLive({ wave, value: (i) => go(gone(i) + (phone ? 0.42 : 0.1), 0.3), cord: go(drop, 0.22), count: t < drop + 0.22 ? null : go(drop + 0.22, 0.4) });
    else if (number.textContent) { pen(live); number.textContent = ""; }

    words.forEach((g) => set(g, "opacity", go(Number(g.dataset.word), 0.25).toFixed(3)));
  }
  function takeApart() {
    arrival = "waiting";
    t = BEGUN;
    prepare();
    for (const g of [base, baseIn, heart, ...sensors]) g.style.willChange = "transform, opacity";
    assemble();
  }
  function arrived() {
    if (arrival === "done") return;
    arrival = "done";
    grow(1);
    parts = null;
    for (const el of [base, baseIn, heart, far, rule, ...sensors, ...leads, ...words]) el.style.willChange = el.style.opacity = el.style.transform = "";
    // How faint a cable is belongs to the row that is chosen, so that is left alone.
    for (const el of cables) el.style.visibility = el.style.strokeDasharray = el.style.strokeDashoffset = "";
    rule.style.opacity = "0";
    if (!hardDone) drawHard();
    if (!pathsDone) drawPaths();
    drawLive();
    drawBody();
  }

  // ── The clock ──────────────────────────────────────────────

  function toward(list: number[], i: number, goal: number, by: number) {
    if (list[i] === goal) return false;
    list[i] = list[i] < goal ? Math.min(goal, list[i] + by) : Math.max(goal, list[i] - by);
    return true;
  }
  function focus(by: number) {
    let rows = false, other = false;
    for (let i = 0; i < COUNT; i++) {
      rows = toward(row, i, looked === null || looked === i ? 1 : OTHERS, by) || rows;
      other = toward(raw, i, looked === i ? 1 : 0, by) || other;
    }
    for (let i = 0; i < 4; i++) other = toward(hush, i, stage === null || stage === i ? 0 : 1, by) || other;
    if (rows && L) drawPaths();
    return rows || other;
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

  function tick(now: number) {
    frame = 0;
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 1 / 60;
    last = now;
    if (!L) return;
    if (arrival === "running") {
      t += dt;
      if (t < arrives()) {
        assemble();
        return wake();
      }
      arrived();
      end = T + LIVE * SWEEP;
    }
    const fading = focus(dt / 0.16);
    const was = T;
    if (T < end) {
      T = Math.min(end, T + dt);
      tape.reach(T);
      if (after && T >= after.at) { chest = { ...after, from: at(chest) }; after = null; }
      report();
    }
    if (fading || was < end) {
      drawLive();
      drawBody();
    }
    if (fading || T < end) wake();
  }
  function wake() {
    if (frame || !seen || document.hidden) return;
    frame = requestAnimationFrame(tick);
  }
  function rouse() {
    if (!frame) last = 0;
    wake();
  }

  function begin() {
    if (arrival !== "waiting") return;
    arrival = "running";
    rouse();
  }

  // ── Seen and unseen ────────────────────────────────────────

  let eye: IntersectionObserver | null = null;
  /** Fetches and unpacks the pictures two screens early, so the arrival never waits on an empty wall. */
  const scout = new IntersectionObserver(
    ([e]) => {
      if (!e.isIntersecting) return;
      scout.disconnect();
      for (const i of all<HTMLImageElement>("img")) {
        i.loading = "eager";
        i.decode().catch(() => null);
      }
    },
    { rootMargin: "200% 0px" }
  );
  scout.observe(root);
  /** Set when the piece has shown enough, so that pictures still on their way can be waited for, a moment. */
  let called = false;
  function call() {
    if (called || arrival !== "waiting") return;
    called = true;
    const pictures = all<HTMLImageElement>("img").map((i) => (i.complete ? null : i.decode().catch(() => null)));
    Promise.race([Promise.all(pictures), new Promise((done) => setTimeout(done, 300))]).then(begin);
  }
  function watch() {
    eye = new IntersectionObserver(
      ([e]) => {
        seen = e.isIntersecting;
        if (!seen) {
          cancelAnimationFrame(frame);
          frame = 0;
          // Scrolled straight past: it is whole when the reader comes back.
          if (arrival === "running") arrived();
          return;
        }
        const enough = Math.min(SHOWING, (0.7 * window.innerHeight) / e.boundingClientRect.height);
        if (e.intersectionRatio >= enough - 0.01) call();
        if (arrival === "running" || T < end) rouse();
      },
      { threshold: [0, 0.05, 0.1, SHOWING, 0.25, 0.4, 0.6] }
    );
    eye.observe(root);
  }
  const back = () => {
    if (!document.hidden && (arrival === "running" || T < end)) rouse();
  };
  // A jump from the menu lands on the finished picture.
  const jumped = (e: Event) => void ((e as CustomEvent<string>).detail === root.closest("section")?.id && arrived());
  document.addEventListener("visibilitychange", back);
  window.addEventListener("near", jumped);
  // The graphics came back empty. Everything is drawn again as it stood; the clock is left alone.
  const revived = onRevive(() => {
    if (!L) return;
    parts = null;
    vessels(busy, 1);
    if (arrival === "done") {
      vessels(calm, 0);
      drawAll();
      return;
    }
    hardDone = pathsDone = false;
    bloodAt = -1;
    prepare();
    assemble();
  });

  // ── What the visitor does ──────────────────────────────────

  return {
    resize(next) {
      const first = !L;
      L = next;
      ratio = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
      const page = root.getBoundingClientRect().left;
      left = Math.round((page + (L.phone ? 0 : L.bx - 4) * L.s) * ratio) / ratio - page;
      for (const canvas of [hard, paths, live]) {
        canvas.width = Math.ceil(((L.w + 4) * L.s - left) * ratio);
        canvas.height = Math.ceil(L.h * L.s * ratio);
        canvas.style.left = `${left}px`;
        canvas.style.width = `${canvas.width / ratio}px`;
        canvas.style.height = `${canvas.height / ratio}px`;
      }
      [calm, busy].forEach((canvas, i) => {
        const f = L!.k * L!.s * ratio;
        canvas.width = Math.ceil(392 * f);
        canvas.height = Math.ceil(532 * f);
        vessels(canvas, i);
      });
      const cells = Math.round(L.ww / 0.48);
      grid = Array.from({ length: cells + 1 }, (_, i) => i / cells);
      parts = null;
      hardDone = pathsDone = false;
      bloodAt = 1;
      drawAll();
      if (first) {
        const { top, bottom, height } = root.getBoundingClientRect();
        const shows = Math.min(bottom, window.innerHeight) - Math.max(top, 0);
        if (!still && shows < SHOWING * height) takeApart();
        watch();
      } else if (arrival !== "done") { prepare(); assemble(); }
    },

    press(go) {
      arrived();
      target = go ? 1 : 0;
      tape.turn(target, T);
      const held = at(chest);
      if (go) {
        chest = { from: held, to: 1, at: T, span: 0.9 };
        after = null;
      } else {
        // One last breath in, then all of it out.
        chest = { from: held, to: held + 0.33, at: T, span: 0.4 };
        after = { from: 0, to: 0, at: T + 0.4, span: 2.2, soft: true };
      }
      settleAt = T + SETTLED[target];
      end = (Math.ceil((T + STEADY[target]) / SWEEP - 1e-6) + 1) * SWEEP;
      if (still) {
        T = end;
        tape.reach(T);
        chest = { from: target, to: target, at: 0, span: 1 };
        after = null;
        report();
        drawLive();
        drawBody();
        return;
      }
      rouse();
    },

    look(r, s) {
      looked = r;
      stage = s;
      if (r !== null || s !== null) arrived();
      if (!still) return rouse();
      focus(1);
      if (L) drawLive();
    },

    stop() {
      cancelAnimationFrame(frame);
      eye?.disconnect();
      scout.disconnect();
      document.removeEventListener("visibilitychange", back);
      window.removeEventListener("near", jumped);
      revived();
    },
  };
}
