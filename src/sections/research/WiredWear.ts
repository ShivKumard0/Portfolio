import { SIGNALS } from "./BodyWaves";
import { FIGURE, Layout } from "./WiredLayout";

/*
 * What the figure wears: a net of cups on the head, a cuff, a chest band with its module, a wrist unit, a finger clip,
 * and the leads that run from them to the five wave windows. Measured in the figure's own pixels, 909 wide.
 */

type Pen = CanvasRenderingContext2D;
type Point = [x: number, y: number];

export const COTTON = "#f7f2e6";
export const NIGHT = "#0d1140";
export const INK = "#140a2a";
export const COLOUR = SIGNALS.map((s) => s.colour);
const [BRAIN, , HEART, SKIN, OXYGEN] = COLOUR;

// ── Shared tools ─────────────────────────────────────────────

/** A colour part of the way to another, both #rrggbb. */
export function blend(a: string, b: string, t: number) {
  const parts = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const to = parts(b);
  return `#${parts(a).map((v, i) => Math.round(v + (to[i] - v) * t).toString(16).padStart(2, "0")).join("")}`;
}
export function round(c: Pen, x: number, y: number, w: number, h: number, r: number | number[]) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
}
export function gradient(c: Pen, x0: number, y0: number, x1: number, y1: number, stops: [at: number, colour: string][]) {
  const g = c.createLinearGradient(x0, y0, x1, y1);
  for (const [at, colour] of stops) g.addColorStop(at, colour);
  return g;
}
const glow = (c: Pen, x: number, y: number, r0: number, x1: number, y1: number, r1: number, stops: [at: number, colour: string][]) => {
  const g = c.createRadialGradient(x, y, r0, x1, y1, r1);
  for (const [at, colour] of stops) g.addColorStop(at, colour);
  return g;
};
/** Whatever `draw` fills throws a soft shadow. Measures in the pen's own units. */
export function shadow(c: Pen, blur: number, x: number, y: number, dark: number, draw: () => void) {
  const { a, b } = c.getTransform();
  const unit = Math.hypot(a, b);
  c.save();
  c.shadowColor = `rgba(6, 8, 34, ${dark})`;
  c.shadowBlur = blur * unit;
  c.shadowOffsetX = x * unit;
  c.shadowOffsetY = y * unit;
  draw();
  c.restore();
}

/** A braided cable: its shadow, a dark edge, the colour, the braid, and the light along its top. */
export function cable(c: Pen, d: string, colour: string, width: number, throws = true) {
  const p = new Path2D(d);
  c.save();
  c.lineCap = c.lineJoin = "round";
  if (throws) {
    c.save();
    c.translate(1.2, 3);
    c.strokeStyle = "rgba(8, 8, 34, .42)";
    c.lineWidth = width + 2;
    c.stroke(p);
    c.restore();
  }
  c.strokeStyle = blend(colour, INK, 0.72);
  c.lineWidth = width + 1.5;
  c.stroke(p);
  c.strokeStyle = colour;
  c.lineWidth = width;
  c.stroke(p);
  if (width > 1.8) {
    c.lineCap = "butt";
    c.setLineDash([1.3, 2.4]);
    c.strokeStyle = blend(colour, INK, 0.38);
    c.globalAlpha = 0.75;
    c.lineWidth = width * 0.95;
    c.stroke(p);
    c.translate(-0.25, -width * 0.2);
    c.setLineDash([2.2, 1.5]);
    c.strokeStyle = blend(colour, "#ffffff", 0.62);
    c.globalAlpha = 0.85;
    c.lineWidth = width * 0.3;
    c.stroke(p);
  }
  c.restore();
}

const BRASS: [number, string][] = [[0, "#fff1c0"], [0.35, "#e6b655"], [0.8, "#9a6a22"], [1, "#5d3c12"]];
/** A brass stud, with a coloured bead in it if it has a cap. */
export function brass(c: Pen, x: number, y: number, r: number, cap?: string) {
  shadow(c, r * 0.9, r * 0.25, r * 0.45, 0.6, () => {
    c.fillStyle = glow(c, x - r * 0.4, y - r * 0.45, r * 0.1, x, y, r, BRASS);
    c.beginPath();
    c.arc(x, y, r, 0, 7);
    c.fill();
  });
  if (!cap) return;
  const q = r * 0.62;
  c.fillStyle = glow(c, x - q * 0.4, y - q * 0.5, 0, x, y, q, [[0, "#ffffff"], [0.6, cap], [1, blend(cap, INK, 0.45)]]);
  c.beginPath();
  c.arc(x, y, q, 0, 7);
  c.fill();
}

// ── Places ───────────────────────────────────────────────────

/** Opens the figure's own pixels. */
export function onFigure(c: Pen, { ox, oy, k }: Layout, draw: () => void) {
  c.save();
  c.translate(ox, oy);
  c.scale(k, k);
  draw();
  c.restore();
}
/** The peg at the left of a wave window, in the figure's pixels. */
const peg = (L: Layout, i: number): Point => [(L.lx[i] - L.ox) / L.k, (L.row[i] - L.oy) / L.k];

const CUPS: Point[] = [[326, 80], [372, 68], [424, 65], [471, 74], [360, 33], [420, 26], [458, 36]];
const PLUG: Point = [556, 58];
const PADS: Point[] = [[336, 368], [556, 362], [548, 660]];
const PALM: Point[] = [[768, 944], [801, 954]];
export const MODULE = { x: 432, y: 538, w: 74, h: 46 };
export const WRIST = { x: 762, y: 876, turn: -0.36 };
/** Sweat on the palm, in the order it comes. */
export const DROPS: [x: number, y: number, r: number][] = [
  [752, 962, 4.2], [786, 976, 4.6], [815, 938, 4], [746, 930, 3.4], [806, 990, 3.6], [778, 1004, 3.8],
];

/** Where a finger or a mouse finds each sensor. */
export const TOUCH: [row: number, x: number, y: number][] = [
  [0, 405, 55], [0, 556, 58], [1, 207, 570], [2, 336, 368], [2, 556, 362], [2, 432, 538], [2, 548, 660], [3, 762, 876], [3, 785, 950], [4, 832, 1030],
];

/**
 * The leads of each signal: on the body between its sensors, behind the neck, or out to its window. The last two hang
 * still while the chest moves, so that they never slip off their pegs.
 */
type Lies = "on" | "behind" | "out";
export const leads = (L: Layout, i: number, where: Lies) => all(L, i).filter((l) => (l.where ?? "on") === where);
function all(L: Layout, i: number): { d: string; width: number; where?: Lies }[] {
  const [x, y] = peg(L, i);
  if (i === 0) {
    const [px, py] = PLUG;
    return [
      ...CUPS.map(([a, b], n) => ({
        d: `M${a} ${b}C${a + 18} ${b - 34 - n * 3} ${510 + n * 4} ${8 + n * 3} ${px - 8} ${py - 6 + n * 2}`,
        width: 2.2,
      })),
      { where: "out", d: `M${px + 13} ${py + 2}C${px + (x - px) * 0.55} ${py + 4} ${px + (x - px) * 0.45} ${y} ${x} ${y}`, width: 5.5 },
    ];
  }
  if (i === 1)
    return [
      // One hose: it climbs over the shoulder, goes in behind the neck and comes out on the other side.
      { d: "M226 520C232 470 246 420 276 372C292 346 306 322 318 298C326 282 334 271 350 263", width: 9 },
      { where: "behind", d: `M350 263C366 255 384 251 405 251C470 250 500 268 560 280C${560 + (x - 560) * 0.45} 290 ${560 + (x - 560) * 0.6} ${y} ${x} ${y}`, width: 9 },
    ];
  if (i === 2)
    return [
      { d: "M412 522C384 486 350 440 336 370", width: 3.4 },
      { d: "M452 520C496 484 548 440 556 364", width: 3.4 },
      { d: "M456 552C500 590 548 600 548 656", width: 3.4 },
      { where: "out", d: `M467 540C540 560 600 548 668 528C${668 + (x - 668) * 0.5} 508 ${668 + (x - 668) * 0.45} ${y} ${x} ${y}`, width: 5.5 },
    ];
  if (i === 3)
    return [
      { d: "M768 896C770 912 766 922 768 938", width: 2.6 },
      { d: "M778 892C788 908 796 926 800 946", width: 2.6 },
      { where: "out", d: `M788 867C840 850 800 ${y + 40} ${x} ${y}`, width: 5.5 },
    ];
  return [{ where: "out", d: `M838 1064C850 1100 ${x - 12} 1094 ${x - 24} ${y + 76}C${x - 34} ${y + 40} ${x - 26} ${y + 4} ${x} ${y}`, width: 5.5 }];
}
/** The left edge of the neck, where the hose goes in behind it. */
const NECK = 342;
/** What runs along the hose there: it is gone before the hose lies in the dark. */
export const intoDark = (c: Pen) => gradient(c, NECK - 46, 0, NECK - 20, 0, [[0, COTTON], [1, "rgba(247, 242, 230, 0)"]]);
function hose(c: Pen, { d, width }: { d: string; width: number }) {
  c.save();
  c.beginPath();
  c.rect(0, 0, NECK, FIGURE.h);
  c.clip();
  cable(c, d, COLOUR[1], width);
  line(c, new Path2D(d), gradient(c, NECK - 20, 0, NECK, 0, [[0, "rgba(20, 4, 26, 0)"], [1, "rgba(20, 4, 26, .7)"]]), width + 2);
  c.restore();
}
export function wire(c: Pen, L: Layout, i: number, where: Lies) {
  onFigure(c, L, () => {
    if (i === 1 && where === "on") return hose(c, all(L, 1)[0]);
    for (const { d, width } of leads(L, i, where)) cable(c, d, COLOUR[i], width, width !== 2.2);
    // The plug that gathers the seven thin wires comes with them.
    if (i === 0 && where === "on") clasp(c, PLUG[0], PLUG[1], 0.15, BRAIN);
  });
}

// ── The sensors ──────────────────────────────────────────────

const line = (c: Pen, p: Path2D, colour: string | CanvasGradient, width: number) => {
  c.strokeStyle = colour;
  c.lineWidth = width;
  c.stroke(p);
};
/** Cotton webbing with a blue running stitch. */
function webbing(c: Pen, d: string, width: number) {
  const p = new Path2D(d);
  c.save();
  c.lineCap = "round";
  c.save();
  c.translate(1, 4);
  line(c, p, "rgba(20, 4, 26, .5)", width + 1);
  c.restore();
  line(c, p, "#1b1338", width + 2.4);
  line(c, p, "#efe5cf", width);
  c.setLineDash([2.4, 3.4]);
  line(c, p, "#4a5bc4", width * 0.36);
  c.restore();
}
/** Ikat webbing: a ground between cotton edges, blocks with lac red in them. */
function strap(c: Pen, d: string, width: number, ground = "#26307f", blocks = "#f2b93b") {
  const p = new Path2D(d);
  c.save();
  c.lineJoin = "round";
  c.save();
  c.translate(0.8, 2.4);
  line(c, p, "rgba(20, 6, 30, .5)", width + 1);
  c.restore();
  line(c, p, "#0f1446", width + 0.8);
  line(c, p, COTTON, width - 0.4);
  line(c, p, ground, width - 2.2);
  c.setLineDash([width * 0.34, width * 0.52]);
  line(c, p, blocks, (width - 2.2) * 0.62);
  c.setLineDash([width * 0.17, width * 0.69]);
  c.lineDashOffset = -width * 0.085;
  line(c, p, "#a81f42", (width - 2.2) * 0.34);
  c.restore();
}
function clasp(c: Pen, x: number, y: number, turn: number, colour: string) {
  c.save();
  c.translate(x, y);
  c.rotate(turn);
  shadow(c, 5, 1, 3, 0.6, () => {
    c.fillStyle = gradient(c, 0, -9, 0, 9, [[0, "#fff1c0"], [0.4, "#dca945"], [1, "#6e4716"]]);
    round(c, -15, -9, 30, 18, 4);
    c.fill();
  });
  c.fillStyle = colour;
  c.fillRect(-4, -9, 7, 18);
  c.restore();
}
/** A cloth pad that holds a stud to the skin. */
function pad(c: Pen, x: number, y: number, rx: number, ry: number, turn = 0) {
  shadow(c, 5, 1, 3, 0.55, () => {
    c.fillStyle = "#efe3cb";
    c.beginPath();
    c.ellipse(x, y, rx, ry, turn, 0, 7);
    c.fill();
  });
}

/** What lies under the leads: the net, the chest band. */
export function under(c: Pen, L: Layout, i: number) {
  onFigure(c, L, () => {
    if (i === 0) {
      webbing(c, "M308 92C340 66 452 60 490 84", 11);
      webbing(c, "M322 52C362 26 436 22 473 44", 8);
      webbing(c, "M424 66C425 46 422 26 416 11", 8);
      webbing(c, "M352 74C350 54 356 32 372 18", 8);
      webbing(c, "M470 72C470 54 460 32 446 17", 8);
    }
    if (i === 2) {
      strap(c, "M262 532C320 556 380 560 431 552C490 560 548 552 604 521", 25);
      // It goes round into the shade of the arm.
      line(c, new Path2D("M520 551C548 548 576 538 604 521"), gradient(c, 540, 0, 606, 0, [[0, "rgba(14, 5, 30, 0)"], [1, "rgba(14, 5, 30, .92)"]]), 26);
    }
  });
}

/** What sits on top of the leads: cups, pads, modules, the cuff, the clip. Their small screens are empty. */
export function over(c: Pen, L: Layout, i: number) {
  onFigure(c, L, () => {
    if (i === 0) {
      for (const [x, y] of CUPS) {
        brass(c, x, y, 10.5, "#f6ecd6");
        c.fillStyle = BRAIN;
        c.beginPath();
        c.arc(x, y, 3.2, 0, 7);
        c.fill();
      }
    } else if (i === 1) cuff(c);
    else if (i === 2) {
      for (const [x, y] of PADS) {
        pad(c, x, y, 20, 18);
        c.strokeStyle = "rgba(90, 50, 40, .45)";
        c.lineWidth = 1;
        c.setLineDash([2, 2]);
        c.beginPath();
        c.ellipse(x, y, 16.5, 14.5, 0, 0, 7);
        c.stroke();
        c.setLineDash([]);
        brass(c, x, y, 9, HEART);
      }
      chest(c);
    } else if (i === 3) {
      wrist(c);
      for (const [x, y] of PALM) {
        pad(c, x, y, 12.5, 11, 0.2);
        brass(c, x, y, 6, SKIN);
      }
    } else clip(c);
  });
}

const ENAMEL: [number, string][] = [[0, "#fffaf0"], [0.6, "#e9dcc0"], [1, "#ae9f7c"]];

function chest(c: Pen) {
  const { x, y, w, h } = MODULE;
  shadow(c, 9, 2, 6, 0.65, () => {
    c.fillStyle = gradient(c, 0, y - h / 2, 0, y + h / 2, ENAMEL);
    round(c, x - w / 2, y - h / 2, w, h, h * 0.46);
    c.fill();
  });
  c.strokeStyle = "#c08f35";
  c.lineWidth = 2;
  round(c, x - w / 2 + 4, y - h / 2 + 4, w - 8, h - 8, h * 0.38);
  c.stroke();
  c.fillStyle = NIGHT;
  round(c, x - w * 0.32, y - h * 0.26, w * 0.64, h * 0.52, 7);
  c.fill();
}
function wrist(c: Pen) {
  c.save();
  c.translate(WRIST.x, WRIST.y);
  c.rotate(WRIST.turn);
  // The strap bends round the wrist and ends with it.
  // Pale, because the page behind it is dark.
  const bow = "M-31 -3Q-4 7 26 -3";
  strap(c, bow, 26, "#f1e5c8", "#26307f");
  line(c, new Path2D(bow), gradient(c, -31, 0, 26, 0, [[0, "rgba(14, 5, 30, .5)"], [0.25, "rgba(14, 5, 30, 0)"], [0.78, "rgba(14, 5, 30, 0)"], [1, "rgba(14, 5, 30, .5)"]]), 27);
  shadow(c, 6, 1, 4, 0.6, () => {
    c.fillStyle = gradient(c, 0, -19, 0, 19, [[0, "#fffaf0"], [1, "#cbbf9f"]]);
    round(c, -19, -18, 38, 36, 8);
    c.fill();
  });
  c.fillStyle = NIGHT;
  round(c, -14, -13, 28, 26, 4);
  c.fill();
  c.restore();
}
function clip(c: Pen) {
  c.save();
  c.translate(832, 1034);
  c.rotate(-0.13);
  shadow(c, 7, 2, 5, 0.65, () => {
    c.fillStyle = gradient(c, -22, 0, 22, 0, [[0, "#fffaf0"], [0.55, "#efe2c6"], [1, "#a99a78"]]);
    round(c, -18.5, -27, 37, 62, [9, 9, 15, 15]);
    c.fill();
  });
  // Its open end, and the finger that goes in: the dark is under it, the lip lies over it.
  c.fillStyle = "#2a0a18";
  c.beginPath();
  c.ellipse(0, -25, 13.5, 6, 0, 0, 7);
  c.fill();
  c.fillStyle = gradient(c, -10, 0, 10, 0, [[0, "#5a1a2c"], [0.35, "#d9805c"], [0.65, "#a8453a"], [1, "#3c1024"]]);
  c.beginPath();
  c.ellipse(-0.5, -26, 10, 5, 0, 0, 7);
  c.fill();
  c.strokeStyle = "#fffaf0";
  c.lineWidth = 2.4;
  c.beginPath();
  c.ellipse(0, -25, 14.5, 7, 0, 0.1, Math.PI - 0.1);
  c.stroke();
  c.fillStyle = OXYGEN;
  round(c, -18.5, 20, 37, 7, 2);
  c.fill();
  c.fillStyle = "#3a0b18";
  round(c, -9.5, -13, 19, 28, 6);
  c.fill();
  c.fillStyle = glow(c, 0, 0, 1, 0, 0, 13, [[0, "#ffd9c4"], [0.35, "#f0483f"], [1, "#7c1020"]]);
  round(c, -6.8, -10.3, 13.6, 22.6, 5);
  c.fill();
  c.restore();
}
function cuff(c: Pen) {
  const shape = new Path2D("M166 500C196 514 236 512 264 494C272 540 266 592 248 632C218 648 176 644 150 626C146 586 152 540 166 500Z");
  c.save();
  shadow(c, 10, 2, 7, 0.7, () => {
    c.fillStyle = "#d3622f";
    c.fill(shape);
  });
  c.clip(shape);
  for (let y = 490; y < 655; y += 3) {
    c.fillStyle = y % 2 ? "rgba(255, 220, 180, .10)" : "rgba(70, 10, 20, .13)";
    c.fillRect(140, y, 140, 1.5);
  }
  // One band of ikat diamonds.
  line(c, new Path2D("M150 562Q205 586 275 556"), "#8f1f2e", 40);
  const diamond = (x: number, y: number, w: number, h: number, colour: string) => {
    c.fillStyle = colour;
    c.beginPath();
    c.moveTo(x - w, y);
    c.lineTo(x, y - h);
    c.lineTo(x + w, y);
    c.lineTo(x, y + h);
    c.fill();
  };
  for (let i = 0; i < 8; i++) {
    const t = i / 7, x = 150 + 118 * t, y = 562 + (1 - (2 * t - 1) ** 2) * 12 - 5 * t;
    diamond(x, y, 8, 15, "#f6ead0");
    diamond(x, y, 4, 7, "#26307f");
  }
  c.setLineDash([6, 4]);
  line(c, new Path2D("M160 508Q212 524 268 504M146 618Q200 640 254 622"), "#f9efd9", 3);
  c.setLineDash([]);
  c.fillStyle = gradient(c, 146, 0, 268, 0, [
    [0, "rgba(34, 4, 26, .72)"], [0.28, "rgba(34, 4, 26, .05)"], [0.5, "rgba(255, 240, 210, .2)"], [0.74, "rgba(34, 4, 26, .12)"], [1, "rgba(34, 4, 26, .74)"],
  ]);
  c.fillRect(130, 480, 160, 180);
  c.restore();
  clasp(c, 226, 522, 1.35, "#f6ead0");
}

/** A drop of sweat. */
export function drop(c: Pen, x: number, y: number, r: number) {
  c.fillStyle = "rgba(50, 6, 20, .5)";
  c.beginPath();
  c.arc(x + 0.8, y + 1.6, r, 0, 7);
  c.fill();
  c.fillStyle = glow(c, x - r * 0.3, y - r * 0.5, 0, x, y, r, [[0, "#ffffff"], [0.35, "#d6f3ea"], [1, "#5fa69a"]]);
  c.beginPath();
  c.moveTo(x, y - r * 1.5);
  c.quadraticCurveTo(x + r * 1.1, y - r * 0.2, x + r * 0.9, y + r * 0.3);
  c.arc(x, y + r * 0.15, r * 0.92, 0.15, Math.PI - 0.15);
  c.quadraticCurveTo(x - r * 1.1, y - r * 0.2, x, y - r * 1.5);
  c.fill();
}
