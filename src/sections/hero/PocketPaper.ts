/** Crumpled paperwork, drawn once into small canvases and then only moved about. */
import { rng } from "../../ui/weave";
import { HAND, SCRAP_WORDS } from "./PocketData";
import type { PaperDef } from "./PocketData";

const INK = "#1b2160";
const canvasOf = (w: number, h: number) => {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
};

/**
 * Lights a flat print as if the sheet had been crushed and opened again.
 * Each fold tilts the paper on either side of a line, and stops at a second line,
 * so creases meet and end the way they do in real paper.
 */
function crumple(print: HTMLCanvasElement, seed: number, folds: number, strength: number, dome: number) {
  const { width: W, height: H } = print;
  const src = print.getContext("2d", { willReadFrequently: true })!.getImageData(0, 0, W, H);
  const out = new ImageData(W, H);
  const r = rng(seed);
  const F = Array.from({ length: folds }, () => {
    const a = r() * 6.283;
    const b = r() * 6.283;
    return {
      c: Math.cos(a), s: Math.sin(a), d: (r() - 0.5) * 1.6,
      w: (0.3 + r() * 0.7) * (r() < 0.5 ? 1 : -1),
      soft: 5 + r() * r() * 60,
      gc: Math.cos(b), gs: Math.sin(b), gd: (r() - 0.5) * 1.1,
    };
  });
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      const x = (i / W) * 2 - 1;
      const y = (j / H) * 2 - 1;
      let gx = 0;
      let gy = 0;
      let crease = 0;
      for (const f of F) {
        const gate = x * f.gc + y * f.gs - f.gd;
        if (gate < 0) continue;
        const e = x * f.c + y * f.s - f.d;
        const k = Math.max(-1, Math.min(1, e * f.soft)) * f.w * Math.min(1, gate * 5);
        gx += k * f.c;
        gy += k * f.s;
        if (f.soft > 18 && Math.abs(e) < 0.016) crease += f.w * 0.16;
      }
      gx *= strength;
      gy *= strength;
      const q = (x * x + y * y) * dome;
      const nx = -gx + x * q * 1.6;
      const ny = -gy + y * q * 1.6;
      const lit = (nx * -0.52 + ny * -0.62 + 0.6) / Math.hypot(nx, ny, 1);
      const sh = Math.min(1.08, 0.46 + 0.92 * Math.max(-0.12, lit) + crease);
      const u = Math.max(0, Math.min(W - 1, Math.round(i + gx * W * 0.035)));
      const v = Math.max(0, Math.min(H - 1, Math.round(j + gy * H * 0.035)));
      const p = (v * W + u) * 4;
      const o = (j * W + i) * 4;
      // shaded paper goes cooler and a little richer, not grey
      out.data[o] = src.data[p] * sh;
      out.data[o + 1] = src.data[p + 1] * (sh * 0.96 + 0.035);
      out.data[o + 2] = src.data[p + 2] * (sh * 0.86 + 0.13);
      out.data[o + 3] = 255;
    }
  return out;
}

function print(def: PaperDef, W: number, H: number, px: number, lines: string[], seed: number, turn: number) {
  const c = canvasOf(W, H);
  const k = c.getContext("2d", { willReadFrequently: true })!;
  k.fillStyle = `rgb(${def.rgb})`;
  k.fillRect(0, 0, W, H);
  k.strokeStyle = "rgba(27,33,96,.26)";
  k.lineWidth = Math.max(1, W / 130);
  k.beginPath();
  if (def.print !== "none") for (let y = H * 0.16; y < H; y += H * 0.135) (k.moveTo(0, y), k.lineTo(W, y));
  if (def.print === "grid") for (let x = W * 0.2; x < W; x += W * 0.27) (k.moveTo(x, H * 0.16), k.lineTo(x, H));
  k.stroke();
  const r = rng(seed);
  k.fillStyle = INK;
  k.textAlign = "center";
  k.textBaseline = "middle";
  k.font = `700 ${px}px ${HAND}`;
  k.translate(W / 2, H * 0.55); // clear of the folded corner
  k.rotate((r() - 0.5) * turn);
  lines.forEach((t, i) => {
    const wide = Math.min(1, (W * (W / px < 5 ? 0.9 : 0.76)) / k.measureText(t).width);
    k.save();
    k.translate((r() - 0.5) * W * 0.05, (i - (lines.length - 1) / 2) * px * 1.16);
    k.scale(wide, wide);
    k.fillText(t, 0, 0);
    k.restore();
  });
  return c;
}

/** A sheet that has been scrunched and dropped: four bent sides, ragged nicks, one corner folded over. */
export function bakeSheet(def: PaperDef, w: number, h: number, px: number, lines: string[], seed: number, ratio: number) {
  const W = Math.round(w * ratio);
  const H = Math.round(h * ratio);
  const flat = print(def, W, H, px * ratio, lines, seed, 0.16);
  const c = canvasOf(W, H);
  const k = c.getContext("2d")!;
  k.putImageData(crumple(flat, seed, 17, 0.27, 0.12), 0, 0);

  const r = rng(seed + 5);
  const j = (n: number) => (r() - 0.5) * n;
  const inset = 0.055;
  const corners = [[inset, inset], [1 - inset, inset], [1 - inset, 1 - inset], [inset, 1 - inset]].map(([x, y]) => [
    (x + j(0.09)) * W, (y + j(0.1)) * H,
  ]);
  const bent = Math.floor(r() * 2); // which top corner is folded over
  const shape = new Path2D();
  const fold: number[][] = [];
  corners.forEach((a, i) => {
    const b = corners[(i + 1) % 4];
    const before = corners[(i + 3) % 4];
    if (i === bent) {
      const f = 0.25 + r() * 0.1;
      const p = [a[0] + (before[0] - a[0]) * f * 1.1, a[1] + (before[1] - a[1]) * f * 1.1];
      const q = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
      fold.push(p, q, a);
      shape[i ? "lineTo" : "moveTo"](p[0], p[1]);
      shape.lineTo(q[0], q[1]);
    } else shape[i ? "lineTo" : "moveTo"](a[0], a[1]);
    const nx = (b[1] - a[1]) / Math.hypot(b[0] - a[0], b[1] - a[1]);
    const ny = -(b[0] - a[0]) / Math.hypot(b[0] - a[0], b[1] - a[1]);
    const bow = j(0.07) * W;
    for (let t = i === bent ? 0.42 : 0.12; t < 0.95; t += 0.09 + r() * 0.1) {
      const nick = r() < 0.22 ? -W * 0.028 : j(0.014) * W;
      const d = Math.sin(t * Math.PI) * bow + nick;
      shape.lineTo(a[0] + (b[0] - a[0]) * t + nx * d, a[1] + (b[1] - a[1]) * t + ny * d);
    }
  });
  shape.closePath();
  k.globalCompositeOperation = "destination-in";
  k.fill(shape);
  k.globalCompositeOperation = "source-atop";
  k.strokeStyle = "rgba(255,255,255,.6)";
  k.lineWidth = ratio * 1.6;
  k.stroke(shape);
  k.globalCompositeOperation = "source-over";
  // the folded corner: mirror the lost tip across the fold line
  const [p, q, tip] = fold;
  const len2 = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2;
  const m = ((tip[0] - p[0]) * (q[0] - p[0]) + (tip[1] - p[1]) * (q[1] - p[1])) / len2;
  const back = [2 * (p[0] + m * (q[0] - p[0])) - tip[0], 2 * (p[1] + m * (q[1] - p[1])) - tip[1]];
  const flap = (x: number, y: number) => {
    k.beginPath();
    k.moveTo(p[0], p[1]);
    k.lineTo(q[0], q[1]);
    k.lineTo(back[0] + x, back[1] + y);
    k.closePath();
  };
  k.fillStyle = "rgba(20,12,40,.3)";
  flap(ratio * 2, ratio * 3);
  k.fill();
  const [R, G, B] = def.rgb.map((v) => Math.round(v * 0.8 + 38));
  k.fillStyle = `rgb(${Math.min(255, R)},${Math.min(255, G)},${Math.min(255, B)})`;
  flap(0, 0);
  k.fill();
  return c;
}

/** The same sheet crushed tight. */
export function bakeBall(def: PaperDef, d: number, px: number, lines: string[], seed: number, ratio: number, depth = 0.44) {
  const N = Math.round(d * ratio);
  const flat = print(def, N, N, px * ratio, lines, seed, 0.8);
  const c = canvasOf(N, N);
  const k = c.getContext("2d")!;
  k.putImageData(crumple(flat, seed + 9, 24, depth, depth * 2.1), 0, 0);
  const r = rng(seed + 3);
  const spike = Math.floor(r() * 18);
  const shape = new Path2D();
  for (let i = 0; i < 18; i++) {
    const a = ((i + r() * 0.6) / 18) * 6.283;
    const rad = N * (i === spike ? 0.495 : r() < 0.2 ? 0.38 : 0.415 + r() * 0.055);
    shape.lineTo(N / 2 + Math.cos(a) * rad, N / 2 + Math.sin(a) * rad);
  }
  shape.closePath();
  k.globalCompositeOperation = "destination-in";
  k.lineJoin = "round";
  k.fill(shape);
  k.globalCompositeOperation = "source-over";
  return c;
}

/** Clear space around a sprite for its shadow, in CSS pixels. */
export const MARGIN = 12;
/** Bakes the shadow in: blurring one on every frame is what slows phones down. */
export function withShadow(art: HTMLCanvasElement, ratio: number) {
  const m = MARGIN * ratio;
  const c = canvasOf(art.width + m * 2, art.height + m * 2);
  const k = c.getContext("2d")!;
  k.shadowColor = "rgba(24,10,30,.42)";
  k.shadowBlur = 7 * ratio;
  k.shadowOffsetY = 2.5 * ratio;
  k.drawImage(art, m, m);
  return c;
}

/** Torn chips that shake loose as the cloth cleans up. */
export function bakeScraps(papers: PaperDef[], px: number, ratio: number) {
  const r = rng(41);
  return SCRAP_WORDS.concat("", "", "").map((word, i) => {
    const probe = canvasOf(1, 1).getContext("2d")!;
    probe.font = `700 ${px}px ${HAND}`;
    const w = word ? probe.measureText(word).width + px * 0.9 : px * (0.8 + r() * 0.7);
    const h = word ? px * 1.55 : px * (0.7 + r() * 0.4);
    const c = canvasOf(w * ratio, h * ratio);
    const k = c.getContext("2d")!;
    k.scale(ratio, ratio);
    k.beginPath();
    const n = 13;
    for (let q = 0; q < n; q++) {
      const a = (q / n) * 6.283;
      const cx = Math.max(-1, Math.min(1, Math.cos(a) * 1.35));
      const cy = Math.max(-1, Math.min(1, Math.sin(a) * 1.35));
      const f = 0.84 + r() * 0.16;
      k.lineTo(w / 2 + (cx * f * w) / 2, h / 2 + (cy * f * h) / 2);
    }
    k.closePath();
    k.fillStyle = `rgb(${papers[i % papers.length].rgb})`;
    k.fill();
    k.fillStyle = "rgba(20,12,60,.13)";
    k.save();
    k.clip();
    k.beginPath();
    k.moveTo(w * (0.3 + r() * 0.4), 0);
    k.lineTo(w, 0);
    k.lineTo(w, h);
    k.lineTo(w * (0.2 + r() * 0.3), h);
    k.fill();
    k.restore();
    k.fillStyle = INK;
    k.font = `700 ${px}px ${HAND}`;
    k.textAlign = "center";
    k.textBaseline = "middle";
    k.fillText(word, w / 2, h / 2);
    return { c, w, h };
  });
}
