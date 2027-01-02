import { rng } from "../../ui/weave";
import { KEEP } from "../../ui/revive";

/**
 * The edge of that sheet, clockwise from the top left. `x` and `y` are parts of its width and height,
 * `dx` and `dy` how far in the edge is pulled there while the paper is still crushed, px.
 */
export function edge() {
  const r = rng(5);
  const at = (x: number, y: number, inX: number, inY: number, most: number) => {
    const d = (0.1 + 0.9 * r()) * most;
    return { x, y, dx: inX * d, dy: inY * d };
  };
  const run = (n: number, f: (t: number) => ReturnType<typeof at>) =>
    Array.from({ length: n }, (_, i) => f((i + 1 + (r() - 0.5) * 0.7) / (n + 1)));
  return [
    at(0, 0, 1, 0.6, 5), ...run(9, (t) => at(t, 0, 0, 1, 4)),
    at(1, 0, -0.5, 1, 5), ...run(3, (t) => at(1, t, -1, 0, 4.5)),
    at(1, 1, -1, -0.6, 5), ...run(9, (t) => at(1 - t, 1, 0, -1, 4)),
    at(0, 1, 0.6, -1, 5), ...run(3, (t) => at(0, 1 - t, 1, 0, 4.5)),
  ];
}

/**
 * A sheet that has been crushed and opened out again. Each fold bends the paper for a short way on both
 * sides of one line, so one side catches the light and the other falls into shade, and it stops where it
 * meets another fold.
 */
export function bakeCreases(w: number, h: number, seed: number, folds: number) {
  const canvas = document.createElement("canvas");
  // As sharp as the screen, up to twice.
  const scale = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
  const W = (canvas.width = Math.round(w * scale));
  const H = (canvas.height = Math.round(h * scale));
  const ctx = canvas.getContext("2d", KEEP);
  if (!ctx) return canvas;
  const out = ctx.createImageData(W, H);
  const r = rng(seed);
  const lines = Array.from({ length: folds }, () => {
    const a = r() * Math.PI;
    const b = a + Math.PI / 2 + (r() - 0.5) * 1.2;
    const x = r() * W;
    const y = r() * H;
    const c = Math.cos(a);
    const s = Math.sin(a);
    // Light comes from the upper left, so a fold shows by how far it faces that way.
    const facing = c * 0.62 + s * 0.78;
    return {
      c, s, d: x * c + y * s,
      gc: Math.cos(b), gs: Math.sin(b), gd: x * Math.cos(b) + y * Math.sin(b),
      long: (0.25 + r() * 0.75) * H * 1.5,
      wide: (5 + r() * r() * 34) * scale,
      deep: (0.06 + r() * 0.16) * (facing < 0 ? -1 : 1) * (0.45 + Math.abs(facing) * 0.6) * (r() < 0.5 ? 1 : -1),
    };
  });
  const lit = new Float32Array(W * H);
  // e to the minus k/64, looked up because it is needed about a million times.
  const fade = Float32Array.from({ length: 258 }, (_, k) => Math.exp(-k / 64));
  for (const f of lines) {
    const reach = f.wide * 4;
    for (let y = 0; y < H; y++) {
      // Only the stretch of this row that the fold bends.
      const mid = f.d - y * f.s;
      const a = (mid - reach) / f.c;
      const b = (mid + reach) / f.c;
      const to = Math.min(W - 1, Math.max(a, b));
      for (let x = Math.max(0, Math.ceil(Math.min(a, b))); x <= to; x++) {
        const along = Math.abs(x * f.gc + y * f.gs - f.gd) / f.long;
        if (along > 1) continue;
        const e = x * f.c - mid;
        // Light turns to shade across one pixel, not at a hard step.
        lit[y * W + x] -= Math.max(-1, Math.min(1, e)) * f.deep * fade[(Math.abs(e) / f.wide * 64) | 0] * Math.min(1, (1 - along) * 3);
      }
    }
  }
  for (let i = 0; i < lit.length; i++) {
    const v = 0.95 + Math.max(-0.29, Math.min(0.05, lit[i]));
    // Shade on paper is cooler than the paper.
    out.data[i * 4] = 252 * v;
    out.data[i * 4 + 1] = 250 * (v * 0.97 + 0.03);
    out.data[i * 4 + 2] = 242 * (v * 0.84 + 0.16);
    out.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(out, 0, 0);
  return canvas;
}
