import { DYE, Dye, FOUR, rng } from "../weave";
import { clamp } from "./rope";

/*
 * The loose threads at a join that the shuttle crosses. The same cloth as in ui/scroll/Joins.tsx, thread for
 * thread, but here each loose thread is pulled straight by itself, as the shuttle goes by it.
 */
/** Which canvas of Joins this stands in for, how untidy it is and which dyes are in it. */
export const FRINGES: [index: number, mess: number, dyes: Dye[]][] = [
  [2, 0.7, ["lac"]],
  [3, 0.6, ["lac", "madder"]],
  [4, 0.5, ["lac", "madder", "leaf"]],
  [5, 0.4, FOUR],
  [6, 0.3, FOUR],
  [7, 0.18, FOUR],
  [8, 0.08, FOUR],
  [1, 0.85, []],
];
const CLEAR = 20;
const LEAST = 36;
const ease = (t: number) => 1 - (1 - t) ** 3;

/** `tight`: under a heading in a low window the padding is small, and the threads may come nearer to it. */
export const fringeDepth = (padding: number, wide: boolean, tight: boolean) => {
  const depth = Math.min(wide ? 92 : 56, Math.floor(padding) - (tight && padding < 56 ? 8 : CLEAR));
  return depth < LEAST ? 0 : depth;
};

export interface Fringe {
  width: number;
  depth: number;
  colour: string;
  mess: number;
  dyes: Dye[];
  threads: { x: number; tight: number; loose: number; tip: number; kink: number; limp: boolean }[];
  starts: number[];
  fine: number;
}

export function makeFringe(which: number, width: number, depth: number, colour: string): Fringe {
  const [index, mess, dyes] = FRINGES[which];
  const random = rng(31 + index * 17);
  const fine = Math.min(1, depth / 56);
  const threads: Fringe["threads"] = [];
  for (let x = 3 * fine; x < width + 6 * fine; x += 6 * fine) {
    const tight = 0.3 + 0.7 * random() * mess;
    const loose = 0.3 + 0.7 * random();
    const tip = (random() * 2 - 1) * 26 * fine;
    const kink = (random() * 2 - 1) * 9 * fine;
    threads.push({ x, tight, loose, tip, kink, limp: random() < 0.34 });
  }
  const picks = Math.floor((depth * 0.3) / (5 * fine));
  return { width, depth, colour, mess, dyes, threads, fine, starts: Array.from({ length: picks }, () => random() * 6) };
}

/** Draws the part between `a` and `b`. `pull(x)` is how far the thread at x has been pulled, 0 to 1. */
export function paintFringe(g: CanvasRenderingContext2D, f: Fringe, ratio: number, a: number, b: number, pull: (x: number) => number) {
  const { width, depth, dyes, fine, mess, starts } = f;
  const cloth = depth * 0.3;
  const thick = 5 * fine;
  const pitch = 6 * fine;
  const pick = 5 * fine;
  // Drawn upside down, from the edge up.
  g.setTransform(ratio, 0, 0, -ratio, 0, g.canvas.height);
  g.save();
  g.beginPath();
  g.rect(a, 0, b - a, depth);
  g.clip();
  g.clearRect(a, 0, b - a, depth);

  const plain = new Path2D();
  const dyed = dyes.map(() => new Path2D());
  f.threads.forEach(({ x, tight, loose, tip: lean, kink: bent, limp: weak }, i) => {
    if (x < a - 40 || x > b + 40) return;
    const t = ease(clamp(pull(x)));
    const slack = mess * (1 - 0.8 * t);
    const tip = lean * slack;
    const kink = bent * slack;
    const limp = weak ? slack * 0.42 : 0;
    const free = Math.max(cloth, depth * (loose + (tight - loose) * t) - thick / 2) - cloth;
    const path = dyes.length && i % 9 === 4 ? dyed[((i - 4) / 9) % dyed.length] : plain;
    path.moveTo(x, -1);
    path.lineTo(x, cloth * 0.8);
    path.bezierCurveTo(x, cloth + free * 0.3, x + kink - tip * 0.3, cloth + free * 0.6, x + tip * 0.5 + kink, cloth + free * 0.86);
    path.quadraticCurveTo(x + tip * 0.75 + kink, cloth + free, x + tip, cloth + free * (0.96 - limp));
  });

  const from = Math.max(0, Math.floor(a / 12) * 12);
  const weft = new Path2D();
  const over = new Path2D();
  const under = new Path2D();
  starts.forEach((start, k) => {
    const high = Math.max(0, k - starts.length + 3);
    for (let x = from; x <= Math.min(width, b) + 12; x += 12) {
      const slack = mess * (1 - 0.8 * ease(clamp(pull(x))));
      const y = (k + 0.5) * pick + high * high * 2.2 * slack + Math.sin(x / 31 + start) * high * 1.5 * slack;
      if (x === from) weft.moveTo(x, y);
      else weft.lineTo(x, y);
    }
    if (high) return;
    const shade = k % 2 ? over : under;
    shade.moveTo(0, (k + 0.5) * pick);
    shade.lineTo(width, (k + 0.5) * pick);
  });

  g.lineCap = "round";
  g.lineWidth = thick;
  g.strokeStyle = f.colour;
  g.stroke(plain);
  dyed.forEach((path, i) => {
    g.strokeStyle = DYE[dyes[i]];
    g.stroke(path);
  });
  g.lineCap = "butt";
  g.lineWidth = pick * 0.6;
  g.strokeStyle = f.colour;
  g.stroke(weft);
  g.strokeStyle = "rgb(98 109 192 / 0.38)";
  g.setLineDash([pitch, pitch]);
  g.stroke(over);
  g.lineDashOffset = pitch;
  g.stroke(under);
  g.setLineDash([]);
  g.lineDashOffset = 0;
  const melt = g.createLinearGradient(0, 0, 0, cloth * 0.7);
  melt.addColorStop(0, f.colour);
  melt.addColorStop(1, f.colour.replace("rgb(", "rgba(").replace(")", ", 0)"));
  g.fillStyle = melt;
  g.fillRect(a, 0, b - a, cloth * 0.7);
  g.restore();
}
