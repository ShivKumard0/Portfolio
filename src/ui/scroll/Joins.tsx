import { useEffect, useRef } from "react";
import { useReducedMotion } from "framer-motion";
import { DYE, Dye, FOUR, rng } from "../weave";
import { Page, onPageMeasure, onPageScroll } from "./page";

/*
 * Where the page changes ground, the lower cloth sends its loose threads up into the empty bottom
 * padding of the section above. Every join is straighter than the one before it, and each case
 * leaves its own dye in the ones that follow.
 */
interface Join {
  /** The section whose padding holds the threads. */
  into: string;
  /** The section whose ground they are made of. */
  from: string;
  mess: number;
  dyes: Dye[];
  hangs?: boolean;
}

const JOINS: Join[] = [
  { into: "#top ~ section", from: "#top", mess: 1, dyes: [], hangs: true },
  { into: "#work > :first-child", from: "#case-sel", mess: 0.85, dyes: [] },
  { into: "#case-sel", from: "#case-lnt", mess: 0.7, dyes: ["lac"] },
  { into: "#case-lnt", from: "#case-onc", mess: 0.6, dyes: ["lac", "madder"] },
  { into: "#case-onc", from: "#case-cittaa", mess: 0.5, dyes: ["lac", "madder", "leaf"] },
  { into: "#case-cittaa", from: "#about", mess: 0.4, dyes: FOUR },
  { into: "#about", from: "#thinking", mess: 0.3, dyes: FOUR },
  { into: "#projects", from: "#research", mess: 0.18, dyes: FOUR },
  { into: "#research", from: "#journey", mess: 0.08, dyes: FOUR },
  { into: "#faq", from: "#contact", mess: 0.04, dyes: FOUR },
];

const PITCH = 6;
const THICK = 5;
/** Distance between cross threads. */
const PICK = 5;
const SHADE = "rgb(98 109 192 / 0.38)";
const CLEAR = 20;
const LEAST = 36;

interface Live {
  canvas: HTMLCanvasElement;
  join: Join;
  seed: number;
  /** Document y of the edge the threads grow from. */
  edge: number;
  depth: number;
  width: number;
  colour: string;
  /** 0 loose, 1 pulled straight. Only ever goes up. */
  pulled: number;
  painted: string;
}

const ease = (t: number) => 1 - (1 - t) ** 3;

function paint(l: Live) {
  const { canvas, join, depth, width } = l;
  const key = `${width}x${depth}@${l.pulled.toFixed(3)}${l.colour}`;
  if (key === l.painted) return;
  l.painted = key;
  const ratio = Math.min(1.5, window.devicePixelRatio || 1);
  const w = Math.round(width * ratio);
  const h = Math.round(depth * ratio);
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.setTransform(ratio, 0, 0, join.hangs ? ratio : -ratio, 0, join.hangs ? 0 : h);
  ctx.clearRect(0, 0, width, depth);

  const random = rng(l.seed);
  const t = ease(l.pulled);
  // A shallow join has no room for loose ends once it is pulled: they would be stubs, like mown grass.
  // So it ends as a level woven edge.
  const shallow = depth < 56;
  const slack = join.mess * (1 - (shallow ? 1 : 0.8) * t);
  const cloth = depth * 0.3;
  // In a shallow join the threads are finer, or they would be stubs as wide as they are long.
  const fine = Math.min(1, depth / 56);
  const pitch = PITCH * fine;
  const thick = THICK * fine;
  const pick = PICK * fine;

  const plain = new Path2D();
  const dyed = join.dyes.map(() => new Path2D());
  for (let i = 0, x = pitch / 2; x < width + pitch; i++, x += pitch) {
    const tight = shallow ? 0.55 + 0.08 * random() : 0.3 + 0.7 * random() * join.mess;
    const loose = 0.3 + 0.7 * random();
    const tip = (random() * 2 - 1) * 26 * slack * fine;
    const kink = (random() * 2 - 1) * 9 * slack * fine;
    // One thread in three is too limp to hold itself up, so its end falls over.
    const limp = random() < 0.34 ? slack * 0.42 : 0;
    const length = Math.max(cloth, depth * (loose + (tight - loose) * t) - thick / 2);
    const free = length - cloth;
    const path = dyed.length && i % 9 === 4 ? dyed[((i - 4) / 9) % dyed.length] : plain;
    path.moveTo(x, -1);
    path.lineTo(x, cloth * 0.8);
    path.bezierCurveTo(x, cloth + free * 0.3, x + kink - tip * 0.3, cloth + free * 0.6, x + tip * 0.5 + kink, cloth + free * 0.86);
    path.quadraticCurveTo(x + tip * 0.75 + kink, cloth + free, x + tip, cloth + free * (0.96 - limp));
  }

  // The cross threads. The lowest are already beaten in; the last few ride high and wavy until the pull.
  const weft = new Path2D();
  const over = new Path2D();
  const under = new Path2D();
  const picks = Math.floor(cloth / pick);
  for (let k = 0; k < picks; k++) {
    const high = Math.max(0, k - picks + 3);
    const y = (k + 0.5) * pick + high * high * 2.2 * slack;
    const wave = high * 1.5 * slack;
    const start = random() * 6;
    weft.moveTo(0, y);
    for (let x = 0; x <= width + 12; x += 12) weft.lineTo(x, y + Math.sin(x / 31 + start) * wave);
    const shade = k % 2 ? over : under;
    if (wave < 0.6) {
      shade.moveTo(0, y);
      shade.lineTo(width, y);
    }
  }

  ctx.lineCap = "round";
  ctx.lineWidth = thick;
  ctx.strokeStyle = l.colour;
  ctx.stroke(plain);
  dyed.forEach((path, i) => {
    ctx.strokeStyle = DYE[join.dyes[i]];
    ctx.stroke(path);
  });
  ctx.lineCap = "butt";
  ctx.lineWidth = pick * 0.6;
  ctx.strokeStyle = l.colour;
  ctx.stroke(weft);
  // Every other crossing sits a shade lower, which is what makes it read as cloth.
  ctx.strokeStyle = SHADE;
  ctx.setLineDash([pitch, pitch]);
  ctx.stroke(over);
  ctx.lineDashOffset = pitch;
  ctx.stroke(under);
  ctx.setLineDash([]);
  ctx.lineDashOffset = 0;
  // The weave melts into the plain ground it belongs to, so there is no band across the page.
  const melt = ctx.createLinearGradient(0, 0, 0, cloth * 0.7);
  melt.addColorStop(0, l.colour);
  melt.addColorStop(1, l.colour.replace("rgb(", "rgba(").replace(")", ", 0)"));
  ctx.fillStyle = melt;
  ctx.fillRect(0, 0, width, cloth * 0.7);
}

function release(l: Live) {
  l.canvas.width = 0;
  l.painted = "";
}

export function Joins() {
  const layer = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();

  useEffect(() => {
    const canvases = [...layer.current!.children] as HTMLCanvasElement[];
    const live: Live[] = JOINS.map((join, i) => ({
      canvas: canvases[i], join, seed: 31 + i * 17, edge: 0, depth: 0, width: 0, colour: "", pulled: 0, painted: "",
    }));

    const place = () => {
      if (!layer.current) return;
      const base = layer.current.getBoundingClientRect();
      const most = window.matchMedia("(min-width: 768px)").matches ? 92 : 56;
      for (const l of live) {
        const into = document.querySelector<HTMLElement>(l.join.into);
        const from = document.querySelector<HTMLElement>(l.join.from);
        const style = into && getComputedStyle(into);
        const padding = style ? parseFloat(l.join.hangs ? style.paddingTop : style.paddingBottom) : 0;
        const depth = Math.min(most, Math.floor(padding) - CLEAR);
        if (!into || !from || depth < LEAST) {
          l.depth = 0;
          l.canvas.style.display = "none";
          continue;
        }
        const box = into.getBoundingClientRect();
        const edge = l.join.hangs ? box.top : box.bottom;
        l.depth = depth;
        l.width = Math.round(base.width);
        l.edge = edge + window.scrollY;
        l.colour = getComputedStyle(from).backgroundColor;
        // On a whole pixel, and never short of its own ground: between two pixels a light hairline shows.
        const snapped = l.join.hangs ? Math.floor(l.edge) : Math.ceil(l.edge) - depth;
        Object.assign(l.canvas.style, {
          display: "block",
          top: `${snapped - window.scrollY - base.top}px`,
          width: `${l.width}px`,
          height: `${depth}px`,
        });
      }
    };

    const scroll = ({ y, vh }: Page) => {
      for (const l of live) {
        if (!l.depth) continue;
        const at = l.edge - y;
        const pulled = reduce ? 1 : Math.min(1, Math.max(0, (0.96 * vh - at) / (0.38 * vh)));
        l.pulled = Math.max(l.pulled, pulled);
        if (at > -0.5 * vh && at < 1.5 * vh) paint(l);
        else if (l.painted && (at < -2 * vh || at > 3 * vh)) release(l);
      }
    };

    const offs = [onPageMeasure(place), onPageScroll(scroll)];
    return () => {
      offs.forEach((off) => off());
      live.forEach(release);
    };
  }, [reduce]);

  return (
    <div ref={layer} data-joins aria-hidden className="pointer-events-none absolute left-0 top-0 z-[5] h-0 w-full">
      {JOINS.map((j) => (
        <canvas key={j.into} className="absolute left-0 hidden" />
      ))}
    </div>
  );
}
