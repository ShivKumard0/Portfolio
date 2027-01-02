import { SIGNALS } from "./BodyWaves";
import { Layout } from "./WiredLayout";
import { COLOUR, COTTON, INK, NIGHT, blend, brass, cable, gradient, round, shadow } from "./WiredWear";

/*
 * The machines of the research piece: five wave windows, their cables, the board with its one CPU, the woven ribbon and
 * the monitor. Everything that stands still is drawn here once for each size; the engine lays the finished sheets down.
 */

type Pen = CanvasRenderingContext2D;
type Point = [x: number, y: number];

const DEEP = SIGNALS.map((s) => s.deep);

// ── From the windows to the CPU ──────────────────────────────

/** The cable of signal i from its window to the board. `to` is how far short of the board it stops. */
export function way(L: Layout, i: number, to = 0) {
  const y = L.row[i], x = L.lr[i], g = L.gut[i], [bx, by] = L.board;
  if (L.jack) {
    const end = bx + 3 - to, j = L.jack[i], r = 7;
    return i < 4 ? `M${x} ${y}H${g - r}Q${g} ${y} ${g} ${y + r}V${j - r}Q${g} ${j} ${Math.min(end, g + r)} ${j}H${end}` : `M${x} ${y}H${end}`;
  }
  const X = port(L, i), across = 292 + (4 - i) * 3.4;
  return `M${x} ${y}H${g - 4}Q${g} ${y} ${g} ${y + 5}V${across - 4}Q${g} ${across} ${g - 5} ${across}H${X + 5}Q${X} ${across} ${X} ${across + 5}V${by + 2 - to}`;
}
const port = ({ chip: [x, , a] }: Layout, i: number) => x + a - 16 - i * 15;
/** The same signal on the board, from its socket into the CPU. */
export function track(L: Layout, i: number, to = 0) {
  const [x, y, a] = L.chip, [bx, by] = L.board;
  if (!L.jack) return `M${port(L, i)} ${by + 2}V${y + 3 - to}`;
  const Y = y + 27 + (i * (a - 54)) / 4;
  return `M${bx + 19} ${L.jack[i]}H${bx + 30}L${x - 12} ${Y}H${x + 4 - to}`;
}

export const cableOut = (c: Pen, L: Layout, i: number) => cable(c, way(L, i), COLOUR[i], L.phone ? 2 : 3.4);

/** The dark window a wave is written in, with a brass peg at each end. */
export function slot(c: Pen, L: Layout, i: number) {
  const y = L.row[i], x0 = L.lx[i], x1 = L.lr[i], high = L.wh + 3, peg = L.phone ? 4 : 5.2;
  c.fillStyle = "#0b0f40";
  round(c, x0, y - high, x1 - x0, high * 2, 4);
  c.fill();
  c.strokeStyle = DEEP[i];
  c.lineWidth = 1;
  c.stroke();
  c.strokeStyle = "rgba(247, 242, 230, .16)";
  c.beginPath();
  c.moveTo(x0 + 6, y + 0.5);
  c.lineTo(x1 - 6, y + 0.5);
  c.stroke();
  brass(c, x0, y, peg, COLOUR[i]);
  brass(c, x1, y, peg, COLOUR[i]);
}

/** What joins the cable to the CPU: a brass socket and a fine wire. */
export function socket(c: Pen, L: Layout, i: number) {
  if (!L.jack) return cable(c, track(L, i), COLOUR[i], 1.8, false);
  const j = L.jack[i], x = L.board[0];
  cable(c, track(L, i), COLOUR[i], 2.2, false);
  shadow(c, 4, 1, 2.5, 0.6, () => {
    c.fillStyle = gradient(c, 0, j - 8, 0, j + 8, [[0, "#fff1c0"], [0.4, "#dca945"], [1, "#5d3c12"]]);
    round(c, x - 5, j - 8, 24, 16, 3);
    c.fill();
  });
  c.fillStyle = COLOUR[i];
  c.fillRect(x + 6, j - 8, 6, 16);
}

// ── The board and its CPU ────────────────────────────────────

export function board(c: Pen, L: Layout) {
  const [bx, by, bw, bh] = L.board, [x, y, a] = L.chip;
  shadow(c, 18, 3, 10, 0.7, () => {
    c.fillStyle = "#123a4a";
    round(c, bx, by, bw, bh, 9);
    c.fill();
  });
  c.save();
  round(c, bx, by, bw, bh, 9);
  c.clip();
  c.fillStyle = gradient(c, bx, by, bx + bw, by + bh, [[0, "#1f5e63"], [0.5, "#154a55"], [1, "#0d3140"]]);
  c.fillRect(bx, by, bw, bh);
  // Copper under the lacquer.
  c.strokeStyle = "rgba(226, 178, 84, .34)";
  c.lineWidth = 1;
  const cx = x + a / 2, cy = y + a / 2;
  const trace = (...points: Point[]) => {
    c.beginPath();
    points.forEach(([X, Y], n) => (n ? c.lineTo(X, Y) : c.moveTo(X, Y)));
    c.stroke();
  };
  for (let i = -6; i <= 6; i++) {
    const t = (i * (a - 26)) / 12;
    trace([x + a, cy + t], [x + a + 12 + Math.abs(t) * 0.14, cy + t], [x + a + 26, cy + t * 1.28], [bx + bw, cy + t * 1.28]);
    trace([cx + t, y + a], [cx + t, y + a + 9], [cx + t * 1.3, y + a + 20], [cx + t * 1.3, by + bh]);
    if (L.jack) trace([cx + t, y], [cx + t, y - 8], [cx + t * 1.3, y - 18], [cx + t * 1.3, by]);
  }
  c.restore();
  c.strokeStyle = "rgba(190, 232, 220, .35)";
  round(c, bx + 0.5, by + 0.5, bw - 1, bh - 1, 9);
  c.stroke();
  if (L.phone) return;
  // The left screws stand clear of the sockets.
  for (const [X, Y] of [[bx + 34, by + 12], [bx + bw - 12, by + 12], [bx + 34, by + bh - 12], [bx + bw - 12, by + bh - 12]]) {
    brass(c, X, Y, 6.5);
    c.strokeStyle = "#5d3c12";
    c.lineWidth = 1.4;
    trace([X - 3, Y - 2], [X + 3, Y + 2]);
  }
  for (let i = 0; i < 4; i++) {
    const X = bx + bw - 31, Y = by + 44 + i * 33;
    shadow(c, 3, 0.8, 2, 0.6, () => {
      c.fillStyle = "#151a44";
      round(c, X, Y, 14, 20, 1.5);
      c.fill();
    });
    c.fillStyle = "rgba(255, 255, 255, .12)";
    c.fillRect(X + 1, Y + 1, 12, 1.4);
  }
}

/** The cut in the lid, where five threads become one cloth. */
export function loom({ chip: [x, y, a], phone }: Layout) {
  const m = phone ? 8 : 12, side = a - 2 * m;
  const X = x + m + (phone ? 6 : 9), Y = y + m + (phone ? 25 : 39);
  const w = side - (phone ? 12 : 18), h = side - (phone ? 31 : 48);
  return { x: X, y: Y, w, h, cut: w * 0.3, each: (h - 8) / 5 };
}
/** Where "CPU" is written. */
export const plate = ({ chip: [x, y], phone }: Layout) => (phone ? { x: x + 16, y: y + 27, size: 21 } : { x: x + 23, y: y + 42, size: 32 });

export function cpu(c: Pen, L: Layout) {
  const [x, y, a] = L.chip, ph = L.phone;
  shadow(c, 12, 2, 8, 0.75, () => {
    c.fillStyle = "#1b2152";
    round(c, x, y, a, a, 5);
    c.fill();
  });
  const pins = ph ? 15 : 22;
  for (let i = 0; i < pins; i++) {
    const t = 9 + (i * (a - 18)) / (pins - 1);
    c.fillStyle = i % 5 ? "#e3b04d" : "#fbe09a";
    c.fillRect(x + t - 1.4, y - 3.5, 2.8, 8);
    c.fillRect(x + t - 1.4, y + a - 4.5, 2.8, 8);
    c.fillRect(x - 3.5, y + t - 1.4, 8, 2.8);
    c.fillRect(x + a - 4.5, y + t - 1.4, 8, 2.8);
  }
  c.fillStyle = gradient(c, x, y, x + a, y + a, [[0, "#2c3686"], [1, "#141a4e"]]);
  round(c, x + 3, y + 3, a - 6, a - 6, 4);
  c.fill();
  // The lid: brushed nickel.
  const m = ph ? 8 : 12, X = x + m, Y = y + m, side = a - 2 * m;
  shadow(c, 7, 1, 4, 0.7, () => {
    c.fillStyle = gradient(c, X, Y, X + side, Y + side, [[0, "#fbf7ec"], [0.32, "#cfc8ba"], [0.52, "#f3eddf"], [0.8, "#b3aa98"], [1, "#8d8473"]]);
    round(c, X, Y, side, side, 7);
    c.fill();
  });
  c.save();
  round(c, X, Y, side, side, 7);
  c.clip();
  for (let i = 0; i < side; i++) {
    const dark = 0.03 + 0.04 * Math.abs(Math.sin(i * 12.9));
    c.fillStyle = i % 3 ? `rgba(255, 255, 250, ${dark})` : `rgba(40, 30, 40, ${dark})`;
    c.fillRect(X, Y + i, side, 0.6);
  }
  c.restore();
  c.fillStyle = "#5d3c12";
  c.beginPath();
  c.moveTo(X + side - 14, Y + 8);
  c.lineTo(X + side - 8, Y + 8);
  c.lineTo(X + side - 8, Y + 14);
  c.fill();
  const cut = loom(L);
  c.fillStyle = "#0a0d38";
  round(c, cut.x, cut.y, cut.w, cut.h, 4);
  c.fill();
  c.strokeStyle = "rgba(40, 30, 60, .65)";
  c.lineWidth = 1.2;
  c.stroke();
}

/** Signal i inside the CPU: its thread, as thick as its weight, and its stripe of the cloth over and under the cotton. */
export function thread(c: Pen, L: Layout, i: number) {
  const { x, y, w, h, cut, each } = loom(L);
  c.save();
  round(c, x + 0.6, y + 0.6, w - 1.2, h - 1.2, 3.4);
  c.clip();
  const top = y + 4 + each * i, pick = each / 3, step = 2.9;
  c.strokeStyle = COLOUR[i];
  c.lineWidth = 1 + SIGNALS[i].weight * 1.9;
  c.beginPath();
  c.moveTo(x, top + each / 2);
  c.lineTo(x + cut, top + each / 2);
  c.stroke();
  for (let k = 0; k < 3; k++) {
    const Y = top + pick * (k + 0.5);
    c.fillStyle = COLOUR[i];
    c.fillRect(x + cut, Y - pick * 0.44, w, pick * 0.88);
    for (let n = 0; cut + n * step < w; n++) {
      const X = x + cut + n * step;
      if ((n + k + i * 3) % 2 === 0) {
        c.fillStyle = "#f4ecd8";
        c.fillRect(X + 0.3, Y - pick * 0.5, step - 0.9, pick);
      } else {
        c.fillStyle = "rgba(8, 8, 40, .22)";
        c.fillRect(X + step - 0.9, Y - pick * 0.5, 0.9, pick);
      }
    }
  }
  c.restore();
}

// ── The ribbon ───────────────────────────────────────────────

/** From the CPU to the monitor: where it starts and ends, and the width of one of its five stripes. */
export function band({ chip: [x, y, a], mon: [mx, my, mw, mh], phone }: Layout) {
  return phone ? { across: y + a / 2 - 12, from: x + 3, to: mx + mw - 4, stripe: 5 } : { across: x + a / 2 - 15, from: y + 8, to: my + mh, stripe: 6 };
}
/** What it hangs on: the two brass posts under the monitor, its shadow. */
export function ribbonBack(c: Pen, L: Layout) {
  const { across, from, to } = band(L);
  if (L.phone) {
    shadow(c, 5, 2, 4, 0.6, () => {
      c.fillStyle = NIGHT;
      c.fillRect(to, across - 1, from - to, 27);
    });
    return;
  }
  const [mx, , mw] = L.mon;
  for (const p of [mx + 54, mx + mw - 54]) {
    c.fillStyle = gradient(c, p - 5, 0, p + 5, 0, [[0, "#6e4716"], [0.35, "#ffe9ac"], [1, "#7a4f18"]]);
    c.fillRect(p - 5, to, 10, L.board[1] - to + 8);
    // A collar where it leaves the case, and a foot on the board.
    for (const [y, h] of [[to - 1, 6], [L.board[1] + 3, 7]]) {
      shadow(c, 3, 0.6, 1.8, 0.55, () => {
        c.fillStyle = gradient(c, p - 10, 0, p + 10, 0, [[0, "#6e4716"], [0.35, "#ffe9ac"], [0.7, "#b98a35"], [1, "#5d3c12"]]);
        round(c, p - 10, y, 20, h, 2);
        c.fill();
      });
    }
  }
  shadow(c, 7, 3, 5, 0.65, () => {
    c.fillStyle = NIGHT;
    c.fillRect(across - 1, to, 32, from - to);
  });
}
export function ribbon(c: Pen, L: Layout, i: number) {
  const { across, from, to, stripe } = band(L), long = from - to, at = across + i * stripe;
  c.fillStyle = COLOUR[i];
  if (L.phone) c.fillRect(to, at, long, stripe);
  else c.fillRect(at, to, stripe, long);
  c.fillStyle = "rgba(10, 8, 40, .28)";
  for (let k = (i % 2) * 2; k < long; k += 4) {
    if (L.phone) c.fillRect(to + k, at, 1.6, stripe);
    else c.fillRect(at, to + k, stripe, 1.6);
  }
}
/** The clamp that holds it to the CPU. */
export function ribbonClamp(c: Pen, L: Layout) {
  if (L.phone) return;
  const { across, from, to } = band(L);
  // One at the CPU, one in the foot of the monitor.
  for (const y of [from - 7, to - 2]) {
    c.fillStyle = "#fbf0d2";
    round(c, across - 4, y, 38, y < from - 7 ? 7 : 10, 2);
    c.fill();
    c.fillStyle = "#b98a35";
    c.fillRect(across - 4, y + (y < from - 7 ? 5 : 6), 38, 2.5);
  }
}

// ── The monitor ──────────────────────────────────────────────

export function monitor(c: Pen, L: Layout) {
  const ph = L.phone, [x, y, w, h] = L.mon, { glass: [gx, gy, gw, gh], split, meter, lines, gauge } = L.screen;
  shadow(c, 22, 4, 12, 0.7, () => {
    c.fillStyle = gradient(c, x, y, x + w * 0.35, y + h, [[0, "#fffaf0"], [0.45, "#efe4cd"], [1, "#c3b495"]]);
    round(c, x, y, w, h, ph ? 11 : 15);
    c.fill();
  });
  c.strokeStyle = "rgba(255, 255, 255, .9)";
  c.lineWidth = 1;
  round(c, x + 1, y + 1, w - 2, h - 2, ph ? 10 : 14);
  c.stroke();
  c.fillStyle = "#6c5f45";
  round(c, gx - 2, gy - 2, gw + 4, gh + 4, 8);
  c.fill();
  c.fillStyle = gradient(c, gx, gy, gx + gw, gy + gh, [[0, "#151b55"], [1, "#0a0e38"]]);
  round(c, gx, gy, gw, gh, 6);
  c.fill();
  // On the case: a lamp, a knob, and the slots of a speaker where the words leave room for them.
  c.fillStyle = "#1f8a5a";
  c.beginPath();
  c.arc(gx + 7, y + h - (ph ? 10.5 : 15), 3.4, 0, 7);
  c.fill();
  if (!ph) {
    const X = x + w - 24, Y = y + h - 14;
    brass(c, X, Y, 8.5);
    c.strokeStyle = "#5d3c12";
    c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(X, Y - 6);
    c.lineTo(X, Y - 1);
    c.stroke();
    c.fillStyle = "rgba(70, 55, 35, .55)";
    if (L.small <= 15)
      for (let i = 0; i < 9; i++) {
        round(c, x + w - 118 + i * 7, y + h - 19, 2.6, 10, 1.3);
        c.fill();
      }
  }
  // On the glass.
  c.save();
  round(c, gx, gy, gw, gh, 6);
  c.clip();
  const rule = (x0: number, y0: number, x1: number, y1: number, colour: string) => {
    c.strokeStyle = colour;
    c.beginPath();
    c.moveTo(x0, y0);
    c.lineTo(x1, y1);
    c.stroke();
  };
  c.lineWidth = 1;
  if (ph) rule(split + 0.5, gy + 8, split + 0.5, gy + gh - 8, "rgba(247, 242, 230, .28)");
  else {
    for (let X = gx + 0.5; X < gx + gw; X += 13) rule(X, split, X, gy + gh, "rgba(140, 152, 230, .12)");
    for (let Y = split + 0.5; Y < gy + gh; Y += 13) rule(gx, Y, gx + gw, Y, "rgba(140, 152, 230, .12)");
    rule(gx, split, gx + gw, split, "rgba(247, 242, 230, .3)");
  }
  if (gauge) {
    c.lineWidth = 1.4;
    for (const Y of lines) rule(gauge.x0, Y, gauge.x1, Y, "#35409a");
  }
  c.fillStyle = "#2a3280";
  round(c, ...meter, 2);
  c.fill();
  // One soft window light.
  c.fillStyle = gradient(c, gx, gy, gx + gw * 0.6, gy + gh, [[0, "rgba(255, 255, 255, .10)"], [0.34, "rgba(255, 255, 255, .03)"], [0.345, "rgba(255, 255, 255, 0)"]]);
  c.fillRect(gx, gy, gw, gh);
  c.restore();
}

// ── What moves on the screen ─────────────────────────────────

/** The five-coloured cloth of the score, for a full meter. */
export function scoreCloth(c: Pen, { screen: { meter: [x, y, w, h] } }: Layout) {
  COLOUR.forEach((colour, i) => {
    c.fillStyle = colour;
    c.fillRect(x, y + (i * h) / 5, w, h / 5);
  });
  c.fillStyle = "rgba(247, 242, 230, .5)";
  for (let n = 0; n * 3 < w; n++) for (let k = 0; k < 5; k++) if ((n + k) % 2) c.fillRect(x + n * 3, y + (k * h) / 5, 1.5, h / 5);
}
/** The pointer on the score, 0 to 100. */
export function pointer(c: Pen, { screen: { meter: [x, y, w, h] } }: Layout, score: number) {
  c.fillStyle = COTTON;
  c.fillRect(x + (w * score) / 100 - 1.5, y - 5, 3, h + 10);
}
/** Where signal i stands against its usual level, -1 to 1. */
export function bead(c: Pen, { screen: { gauge, lines } }: Layout, i: number, off: number) {
  if (!gauge) return;
  const y = lines[i], x = gauge.mid + (off * (gauge.x1 - gauge.x0)) / 2.1;
  c.fillStyle = COLOUR[i];
  c.fillRect(Math.min(x, gauge.mid), y - 2.5, Math.abs(x - gauge.mid), 5);
  c.fillStyle = COTTON;
  c.beginPath();
  c.moveTo(x, y - 6.5);
  c.lineTo(x + 5, y);
  c.lineTo(x, y + 6.5);
  c.lineTo(x - 5, y);
  c.fill();
}
/** The usual level: one dashed line through all five. */
export function usual(c: Pen, { screen: { gauge, lines, split } }: Layout) {
  if (!gauge) return;
  c.save();
  c.strokeStyle = "rgba(247, 242, 230, .9)";
  c.lineWidth = 1.3;
  c.setLineDash([4, 3]);
  c.beginPath();
  c.moveTo(gauge.mid, split + 23);
  c.lineTo(gauge.mid, lines[4] + 10);
  c.stroke();
  c.restore();
}

/** How far from the ends of its window a wave fades in and out, so that nobody takes the way to the peg for a reading. */
const FADES = 9;
/**
 * One wave, in one path: shadow, colour, and a light along it. In its window it runs from `from` to `to` and fades at
 * both ends; on the monitor it has none of that.
 */
export function wave(c: Pen, p: Path2D, i: number, width: number, [from, to]: [from: number, to: number] | [] = []) {
  c.lineJoin = c.lineCap = "round";
  const deep = from !== undefined && to !== undefined;
  const faded = (colour: string) => {
    if (!deep) return colour;
    const part = FADES / (to - from), none = `${colour}00`;
    return gradient(c, from, 0, to, 0, [[0, none], [part, colour], [1 - part, colour], [1, none]]);
  };
  if (deep) {
    c.save();
    c.translate(0.8, 2.2);
    c.globalAlpha *= 0.7;
    c.strokeStyle = faded("#04061e");
    c.lineWidth = width + 0.3;
    c.stroke(p);
    c.restore();
  }
  c.strokeStyle = faded(COLOUR[i]);
  c.lineWidth = width;
  c.stroke(p);
  if (!deep) return;
  c.strokeStyle = faded(LIGHT[i]);
  c.lineWidth = 0.6;
  c.stroke(p);
}
const LIGHT = COLOUR.map((v) => blend(v, "#ffffff", 0.6));
/** The pen's own point: a small bright bead on the tip of a wave. */
export function nib(c: Pen, x: number, y: number, i: number, r: number) {
  c.fillStyle = blend(COLOUR[i], INK, 0.5);
  c.beginPath();
  c.arc(x, y, r + 1, 0, 7);
  c.fill();
  c.fillStyle = LIGHT[i];
  c.beginPath();
  c.arc(x, y, r, 0, 7);
  c.fill();
}
