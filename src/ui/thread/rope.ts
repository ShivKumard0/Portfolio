/** How the thread, its shuttle and its cut ends are drawn. */
export type Pt = [number, number];

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const smooth = (t: number) => t * t * (3 - 2 * t);

const LAC = "#e0467f";
const SHADOW = "rgb(8 8 40 / 0.22)";

function trace(g: CanvasRenderingContext2D, p: Pt[]) {
  g.beginPath();
  p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
}

/** A twisted lac thread, `w` px thick. `from` is how much of it came before, so that the twist of a part fits the whole. */
export function rope(g: CanvasRenderingContext2D, p: Pt[], w: number, from = 0) {
  if (p.length < 2) return;
  const k = w / 6;
  g.lineJoin = "round";
  g.lineCap = "round";
  g.save();
  g.translate(2 * k, 3 * k);
  trace(g, p);
  g.strokeStyle = SHADOW;
  g.lineWidth = w;
  g.stroke();
  g.restore();
  trace(g, p);
  g.strokeStyle = "#6d1236";
  g.stroke();
  g.strokeStyle = LAC;
  g.lineWidth = w * 0.68;
  g.stroke();
  // Two rows of short pale marks, half a step apart: the twist.
  g.lineCap = "butt";
  g.lineWidth = w * 0.3;
  g.strokeStyle = "#ffb3cf";
  g.globalAlpha = 0.8;
  g.setLineDash([1.7 * k, 5.1 * k]);
  for (const side of [-1, 1]) {
    g.save();
    g.translate(side * w * 0.16, side * w * 0.16);
    g.lineDashOffset = from + (side > 0 ? 1.5 * k : 0);
    trace(g, p);
    g.stroke();
    g.restore();
  }
  g.setLineDash([]);
  g.globalAlpha = 1;
}

/** The open end of a hanging thread has come apart: how far to the side each fibre goes, and how far on. */
const FIBRES = [[-0.95, 2.1], [-0.45, 2.9], [0.05, 2.4], [0.5, 3.1], [1, 2]];
export function fray(g: CanvasRenderingContext2D, p: Pt[], w: number) {
  const [x, y] = p[p.length - 1] ?? [0, 0];
  let i = p.length - 2;
  while (i > 0 && Math.hypot(x - p[i][0], y - p[i][1]) < 3) i--;
  if (i < 0) return;
  g.save();
  g.translate(x, y);
  g.rotate(Math.atan2(y - p[i][1], x - p[i][0]));
  g.lineCap = "round";
  g.lineWidth = w * 0.34;
  FIBRES.forEach(([side, on], n) => {
    g.strokeStyle = n % 2 ? "#ff86b0" : LAC;
    g.beginPath();
    g.moveTo(-w * 0.3, side * w * 0.3);
    g.quadraticCurveTo(on * w * 0.5, side * w * 0.25, on * w, side * w);
    g.stroke();
  });
  g.restore();
}

/** The first `length` px of a line. */
export function cut(p: Pt[], length: number): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i < p.length; i++) {
    if (!i) {
      out.push(p[0]);
      continue;
    }
    const [ax, ay] = p[i - 1];
    const [bx, by] = p[i];
    const d = Math.hypot(bx - ax, by - ay);
    if (d >= length) {
      const t = d ? Math.max(0, length) / d : 0;
      out.push([ax + (bx - ax) * t, ay + (by - ay) * t]);
      break;
    }
    length -= d;
    out.push(p[i]);
  }
  return out;
}

/** The part of a line between `a` and `b` across the page, and how long the line is before it. */
export function part(p: Pt[], a: number, b: number): [Pt[], number] {
  const inside = ([x]: Pt) => x > a - 16 && x < b + 16;
  const i = p.findIndex(inside);
  if (i < 0) return [[], 0];
  let from = 0;
  for (let k = 1; k <= i; k++) from += Math.hypot(p[k][0] - p[k - 1][0], p[k][1] - p[k - 1][1]);
  let j = i;
  while (j < p.length && inside(p[j])) j++;
  return [p.slice(i, j), from];
}

/**
 * The boat shuttle, `L` by `H` px. Same from both ends, so it never has to turn round. It is drawn afresh each time:
 * a picture of it kept aside is gone for good when the browser, short of memory, throws its canvases away.
 */
export function makeShuttle(L: number, H: number) {
  const boat = new Path2D(
    `M${-L / 2} 0C${-L * 0.3} ${-H * 0.66} ${L * 0.3} ${-H * 0.66} ${L / 2} 0C${L * 0.3} ${H * 0.66} ${-L * 0.3} ${H * 0.66} ${-L / 2} 0Z`
  );
  const grain = new Path2D();
  for (const y of [-0.6, 0.6]) {
    grain.moveTo(-L * 0.42, 0);
    grain.quadraticCurveTo(0, H * y, L * 0.42, 0);
  }
  return (g: CanvasRenderingContext2D, x: number, y: number) => {
    const slot = (r: number, high: number, colour: string) => {
      g.beginPath();
      g.roundRect(-L * r, -H * high, L * 2 * r, H * 2 * high, H * high);
      g.fillStyle = colour;
      g.fill();
    };
    g.save();
    g.translate(x + 1, y + 5);
    g.fillStyle = "rgb(8 8 40 / 0.25)";
    g.fill(boat);
    g.translate(-1, -5);
    g.fillStyle = "#d6a062";
    g.fill(boat);
    g.save();
    g.clip(boat);
    g.fillStyle = "#ecc792";
    g.fillRect(-L / 2, -H / 2, L, H * 0.42);
    g.strokeStyle = "rgb(122 74 30 / 0.45)";
    g.lineWidth = 0.8;
    g.stroke(grain);
    g.fillStyle = "#ffc63d";
    g.fillRect(-L / 2, -H, L * 0.1, H * 2);
    g.fillRect(L * 0.4, -H, L * 0.1, H * 2);
    g.restore();
    g.strokeStyle = "#7a4a1e";
    g.lineWidth = 1.25;
    g.stroke(boat);
    slot(0.2, 0.24, "#5b3415");
    slot(0.15, 0.15, LAC);
    g.restore();
  };
}

/** A buttonhole in the cloth, where the thread goes under. */
export function hole(g: CanvasRenderingContext2D, x: number, y: number, w: number) {
  const [a, b] = [w * 1.5, w * 0.95];
  g.fillStyle = "#12164a";
  g.beginPath();
  g.ellipse(x, y, a, b, 0, 0, 7);
  g.fill();
  g.strokeStyle = "#8b93cf";
  g.lineWidth = w * 0.3;
  for (let i = 0; i < 16; i++) {
    const t = (i / 16) * Math.PI * 2;
    g.beginPath();
    g.moveTo(x + Math.cos(t) * a, y + Math.sin(t) * b);
    g.lineTo(x + Math.cos(t) * (a + w * 0.55), y + Math.sin(t) * (b + w * 0.55));
    g.stroke();
  }
}

/** A short cut end of thread, thrown by the shuttle. */
export interface Snip {
  x: number;
  y: number;
  vx: number;
  vy: number;
  turn: number;
  spin: number;
  long: number;
  bend: number;
  age: number;
}
export const SNIP = 0.5;
const GRAVITY = 260;

/** Moves the ends on by `dt` s. They come to lie on `floor`. Gives back those still to be seen. */
export function fall(all: Snip[], dt: number, floor: number) {
  for (const s of all) {
    s.age += dt;
    s.vy += GRAVITY * dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.turn += s.spin * dt;
    if (s.y > floor) {
      s.y = floor;
      s.vx *= 0.8;
      s.spin = 0;
    }
  }
  return all.filter((s) => s.age < SNIP);
}

export function scatter(g: CanvasRenderingContext2D, all: Snip[]) {
  g.lineCap = "round";
  g.lineWidth = 2.3;
  g.strokeStyle = LAC;
  for (const s of all) {
    const [ca, sa] = [(Math.cos(s.turn) * s.long) / 2, (Math.sin(s.turn) * s.long) / 2];
    g.globalAlpha = clamp((SNIP - s.age) / 0.4);
    g.beginPath();
    g.moveTo(s.x - ca, s.y - sa);
    g.quadraticCurveTo(s.x - sa * s.bend, s.y + ca * s.bend, s.x + ca, s.y + sa);
    g.stroke();
  }
  g.globalAlpha = 1;
}
