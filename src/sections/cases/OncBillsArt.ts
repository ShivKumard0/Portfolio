/** Bills, layout and cloth pictures for <OncBills />. Pure drawing, no React. */
import { KEEP } from "../../ui/revive";
import { DYE, diamond, rng } from "../../ui/weave";
import type { Dye } from "../../ui/weave";
import { clamp, lerp } from "../hero/UntangleGeometry";

export type Pt = [number, number];

/* ── the five sample bills ─────────────────────────────────── */
export interface Bill {
  pocket: string;
  dye: Dye;
  item: string;
  note: string;
  amount: string;
  /** the amount, for screen readers */
  say: string;
  x: number;
  rot: number;
  /** light and dark tone of the paper; the tidy slip keeps the dark one as its edge */
  paper: string;
  edge: string;
  /** which paper, print and woven picture is its own, whatever place it has in the row */
  art: number;
}

export const BILLS: Bill[] = [
  { pocket: "Meal", dye: "lac", item: "Lunch", note: "2 thali", amount: "₹240", say: "240 rupees", x: 118, rot: -5, paper: "#fbfaf4", edge: "#c3beb0", art: 0 },
  { pocket: "Fuel", dye: "madder", item: "Petrol", note: "Pump 3", amount: "₹1,500", say: "1,500 rupees", x: 250, rot: 3, paper: "#ffeb9c", edge: "#eebb25", art: 1 },
  { pocket: "Travel", dye: "sky", item: "Cab ride", note: "To site", amount: "₹620", say: "620 rupees", x: 382, rot: -2, paper: "#cfe7f8", edge: "#7dbbe4", art: 2 },
  { pocket: "Other", dye: "turmeric", item: "Courier", note: "1 parcel", amount: "₹150", say: "150 rupees", x: 514, rot: -4, paper: "#deb986", edge: "#b98547", art: 4 },
  { pocket: "Reimbursement", dye: "leaf", item: "Stationery", note: "Paid by me", amount: "₹380", say: "380 rupees", x: 646, rot: 6, paper: "#ffcfd9", edge: "#f590a9", art: 3 },
];
export const STUCK = 4; // the one that waits too long for an approval
/** The bills he paid himself: their money comes back. Slip words and the phone's total follow this list. */
export const REPAID = [4];

export const BW = 132;
export const BH = 190;
export const PAD = 16; // room for bent corners
const INK = "#1F1D1A";
const LINES = [36, 66, 104]; // baselines of item, note and amount

type Ctx = CanvasRenderingContext2D;
/** `once` is for what is drawn a single time: it outlives a graphics reset. */
const layer = (w: number, h: number, ratio: number, once = true) => {
  const c = document.createElement("canvas");
  c.width = Math.round(w * ratio);
  c.height = Math.round(h * ratio);
  const ctx = c.getContext("2d", once ? KEEP : undefined)!;
  ctx.scale(ratio, ratio);
  return ctx;
};

/** Outline of each paper, corner by corner. */
function outline(ctx: Ctx, k: number) {
  const { art } = BILLS[k];
  ctx.beginPath();
  if (art === 0) {
    ctx.moveTo(0, 0);
    ctx.lineTo(BW, 0);
    ctx.lineTo(BW, BH - 6);
    for (let i = 0; i < 12; i++) {
      ctx.lineTo(BW - (i + 0.5) * 11, BH);
      ctx.lineTo(BW - (i + 1) * 11, BH - 6);
    }
  } else if (art === 2) {
    ctx.moveTo(0, 0);
    ctx.lineTo(BW, 0);
    ctx.lineTo(BW, 121);
    ctx.arc(BW, 130, 9, -Math.PI / 2, Math.PI / 2, true);
    ctx.lineTo(BW, BH);
    ctx.lineTo(0, BH);
    ctx.lineTo(0, 139);
    ctx.arc(0, 130, 9, Math.PI / 2, -Math.PI / 2, true);
  } else if (art === 3) {
    ctx.moveTo(0, 0);
    ctx.lineTo(BW - 30, 0);
    ctx.lineTo(BW - 25, 7);
    ctx.lineTo(BW - 17, 10);
    ctx.lineTo(BW - 12, 19);
    ctx.lineTo(BW - 4, 22);
    ctx.lineTo(BW, 31);
    ctx.lineTo(BW, BH);
    ctx.lineTo(0, BH);
  } else {
    ctx.rect(0, 0, BW, BH);
  }
  ctx.closePath();
}

function drawPaper(ctx: Ctx, k: number) {
  const b = BILLS[k];
  ctx.save();
  outline(ctx, k);
  ctx.fillStyle = b.paper;
  ctx.fill();
  ctx.clip();
  if (b.art === 0) {
    // a tea cup stood here
    ctx.strokeStyle = "rgba(150,92,30,.34)";
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.ellipse(103, 147, 27, 26, 0, 0.5, 6.1);
    ctx.stroke();
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(102, 147, 23.5, 23, 0, 1.4, 5.2);
    ctx.stroke();
  }
  if (b.art === 1) {
    ctx.fillStyle = "#e4a90f";
    ctx.fillRect(0, 0, BW, 13);
    ctx.fillStyle = "rgba(120,80,0,.28)";
    for (const y of [44, 74, 113]) ctx.fillRect(10, y, BW - 20, 1);
  }
  if (b.art === 2) {
    ctx.fillStyle = "#3f93e6";
    ctx.fillRect(0, 0, BW, 7);
    ctx.fillStyle = "rgba(20,70,130,.5)";
    for (let x = 12; x < BW - 12; x += 8) ctx.fillRect(x, 129.4, 4, 1.4);
  }
  if (b.art === 3) {
    ctx.strokeStyle = "rgba(170,30,80,.45)";
    ctx.lineWidth = 1.2;
    ctx.strokeRect(6, 6, BW - 12, BH - 12);
  }
  if (b.art === 4) {
    ctx.fillStyle = "rgba(90,50,10,.12)";
    for (let y = 3; y < BH; y += 5) ctx.fillRect(0, y, BW, 1);
    ctx.save();
    ctx.translate(BW - 26, 3);
    ctx.rotate(0.5);
    ctx.fillStyle = "rgba(255,246,214,.72)";
    ctx.fillRect(-30, -11, 64, 22);
    ctx.fillStyle = "rgba(120,80,30,.16)";
    ctx.fillRect(-30, -11, 64, 1);
    ctx.fillRect(-30, 10, 64, 1);
    ctx.restore();
  }
  ctx.restore();
}

/** The print. Returns the boxes the light draws round what it reads. */
function drawPrint(ctx: Ctx, k: number) {
  const b = BILLS[k];
  const type = (size: number) => (ctx.font = `bold ${size}px "Courier New", Courier, monospace`);
  ctx.fillStyle = INK;
  ctx.textBaseline = "alphabetic";
  type(18);
  ctx.fillText(b.item, 14, LINES[0]);
  const wItem = ctx.measureText(b.item).width;
  ctx.fillText(b.note, 14, LINES[1]);
  type(25);
  ctx.fillText(b.amount, 14, LINES[2]);
  const wAmount = ctx.measureText(b.amount).width;
  type(18);
  ctx.globalAlpha = 0.8;
  ctx.fillText("Sample", 14, 172);
  ctx.globalAlpha = 1;
  if (b.art === 0 || b.art === 4) {
    const random = rng(40 + b.art);
    for (let x = 14; x < 76; ) {
      const w = random() > 0.6 ? 3 : 1.4;
      ctx.fillRect(x, 126, w, 22);
      x += w + (random() > 0.5 ? 3 : 1.7);
    }
  }
  if (b.art === 0) for (let x = 14; x < BW - 14; x += 7) ctx.fillRect(x, 76, 4, 1.2);
  return [
    { x: 9, y: LINES[0] - 18, w: wItem + 10, h: 26 },
    { x: 9, y: LINES[2] - 23, w: wAmount + 10, h: 32 },
  ];
}

/* ── crumpling ─────────────────────────────────────────────── */
const COLS = 6;
const ROWS = 8;

/** Fills one triangle of the height map. */
function raise(map: Float32Array, W: number, H: number, p: number[][]) {
  const [[x0, y0, z0], [x1, y1, z1], [x2, y2, z2]] = p;
  const area = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0);
  if (!area) return;
  const top = Math.max(0, Math.floor(Math.min(y0, y1, y2)));
  const low = Math.min(H - 1, Math.ceil(Math.max(y0, y1, y2)));
  const left = Math.max(0, Math.floor(Math.min(x0, x1, x2)));
  const right = Math.min(W - 1, Math.ceil(Math.max(x0, x1, x2)));
  for (let y = top; y <= low; y++)
    for (let x = left; x <= right; x++) {
      const b = ((x - x0) * (y2 - y0) - (x2 - x0) * (y - y0)) / area;
      const c = ((x1 - x0) * (y - y0) - (x - x0) * (y1 - y0)) / area;
      if (b < -0.01 || c < -0.01 || b + c > 1.01) continue;
      map[y * W + x] = z0 + (z1 - z0) * b + (z2 - z0) * c;
    }
}

interface Lattice {
  flat: Pt[];
  bent: Pt[];
  z: number[];
  /** which way each cell folds */
  diag: boolean[];
  cols: number;
  rows: number;
}

function lattice(cols: number, rows: number, wobble: number, shift: number, lift: number, random: () => number): Lattice {
  const flat: Pt[] = [];
  const bent: Pt[] = [];
  const z: number[] = [];
  const cw = BW / cols;
  const ch = BH / rows;
  for (let j = 0; j <= rows; j++)
    for (let i = 0; i <= cols; i++) {
      const inX = i > 0 && i < cols ? 1 : 0;
      const inY = j > 0 && j < rows ? 1 : 0;
      const x = (i + inX * (random() - 0.5) * wobble) * cw;
      const y = (j + inY * (random() - 0.5) * wobble) * ch;
      flat.push([x, y]);
      const a = random() * Math.PI * 2;
      const r = Math.sqrt(random()) * shift;
      bent.push([lerp(x, BW / 2, 0.12) + Math.cos(a) * r, lerp(y, BH / 2, 0.12) + Math.sin(a) * r]);
      z.push((random() * 2 - 1) * lift);
    }
  return { flat, bent, z, cols, rows, diag: Array.from({ length: cols * rows }, () => random() > 0.5) };
}

function triangles(m: Lattice) {
  const out: [number, number, number][] = [];
  const n = m.cols + 1;
  for (let j = 0; j < m.rows; j++)
    for (let i = 0; i < m.cols; i++) {
      const a = j * n + i;
      const [b, c, d] = [a + 1, a + n, a + n + 1];
      if (m.diag[j * m.cols + i]) out.push([a, b, d], [a, d, c]);
      else out.push([a, b, c], [b, d, c]);
    }
  return out;
}

/** Light and shade of a crumpled sheet, one pixel at a time: facets, long folds, then small creases. */
function shadeMap(k: number, big: Lattice, ratio: number, random: () => number) {
  const W = Math.round(BW * ratio);
  const H = Math.round(BH * ratio);
  const map = new Float32Array(W * H);
  const add = (m: Lattice) => {
    const part = new Float32Array(W * H);
    for (const t of triangles(m)) raise(part, W, H, t.map((q) => [m.flat[q][0] * ratio, m.flat[q][1] * ratio, m.z[q]]));
    for (let i = 0; i < map.length; i++) map[i] += part[i];
  };
  add(big);
  add(lattice(11, 16, 0.95, 0, 2.6, random));
  for (let n = 0; n < 7; n++) {
    const a = random() * Math.PI;
    const [ux, uy] = [Math.cos(a) / ratio, Math.sin(a) / ratio];
    const at = (0.15 + 0.7 * random()) * W * ux + (0.15 + 0.7 * random()) * H * uy;
    const amp = (random() - 0.5) * 0.75;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) map[y * W + x] += Math.abs(x * ux + y * uy - at) * amp;
  }

  // paper folds are never razor sharp
  for (let y = 1; y < H - 1; y++)
    for (let x = 1; x < W - 1; x++) {
      const i = y * W + x;
      map[i] = (map[i] * 2 + map[i - 1] + map[i + 1] + map[i - W] + map[i + W]) / 6;
    }

  const ctx = document.createElement("canvas").getContext("2d", KEEP)!;
  ctx.canvas.width = W;
  ctx.canvas.height = H;
  const img = ctx.createImageData(W, H);
  const h = (x: number, y: number) => map[clamp(y, 0, H - 1) * W + clamp(x, 0, W - 1)];
  const [lx, ly, lz] = [-0.5, -0.62, 0.6];
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const dx = ((h(x + 1, y) - h(x - 1, y)) / 2) * ratio;
      const dy = ((h(x, y + 1) - h(x, y - 1)) / 2) * ratio;
      const lit = (-dx * lx - dy * ly + lz) / Math.hypot(dx, dy, 1) - lz;
      // a sharp fold catches a bright line on its crest and a dark one in its valley
      const fold = (h(x + 1, y) + h(x - 1, y) + h(x, y + 1) + h(x, y - 1) - 4 * h(x, y)) * ratio;
      let v = lit * 0.62 - 0.07 - clamp(fold, -0.9, 0.9) * 0.34;
      v = clamp(v, -0.52, 0.62);
      const i = (y * W + x) * 4;
      const warm = v < 0 ? [38, 24, 44] : [255, 255, 255];
      img.data[i] = warm[0];
      img.data[i + 1] = warm[1];
      img.data[i + 2] = warm[2];
      img.data[i + 3] = Math.abs(v) * 255;
    }
  ctx.putImageData(img, 0, 0);
  // keep the shade on the paper: torn and notched edges stay clean
  const mask = layer(BW, BH, ratio);
  outline(mask, k);
  mask.fill();
  ctx.globalCompositeOperation = "destination-in";
  ctx.drawImage(mask.canvas, 0, 0, W, H);
  return ctx.canvas;
}

export interface Sheet {
  k: number;
  ratio: number;
  paper: HTMLCanvasElement;
  print: HTMLCanvasElement;
  shade: HTMLCanvasElement;
  mesh: Lattice;
  tris: [number, number, number][];
  words: { x: number; y: number; w: number; h: number }[];
  /** places where there is real ink, for the specks */
  ink: Pt[];
  face: Ctx;
  veil: Ctx;
}

export function makeSheet(k: number, ratio: number, specks: number): Sheet {
  const random = rng([31, 77, 12, 58, 95][BILLS[k].art]);
  const paper = layer(BW, BH, ratio);
  drawPaper(paper, k);
  const print = layer(BW, BH, ratio);
  const words = drawPrint(print, k);

  const dots = print.getImageData(0, 0, print.canvas.width, print.canvas.height);
  const dark: Pt[] = [];
  for (let y = 0; y < dots.height; y += 2)
    for (let x = 0; x < dots.width; x += 2) if (dots.data[(y * dots.width + x) * 4 + 3] > 140) dark.push([x / ratio, y / ratio]);
  const ink = Array.from({ length: specks }, () => dark[Math.floor(random() * dark.length)] ?? ([BW / 2, BH / 2] as Pt));

  const mesh = lattice(COLS, ROWS, 0.5, 13, 11, random);
  return {
    k, ratio, words, ink, mesh,
    paper: paper.canvas,
    print: print.canvas,
    shade: shadeMap(k, mesh, ratio, random),
    tris: triangles(mesh),
    face: layer(BW, BH, ratio, false),
    veil: layer(BW, BH, ratio, false),
  };
}

/** After a graphics reset the two sheets that are drawn on each time have lost their scale. */
export function mend({ face, veil, ratio }: Sheet) {
  for (const ctx of [face, veil]) ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
}

/** How crumpled a point is: flat behind the light, crumpled 70px ahead of it. */
export const crumple = (x: number, L: number) => {
  const t = clamp((x - L + 8) / 70);
  return t * t * (3 - 2 * t);
};

/** How far round a pointer the paper opens. */
const TOUCH = 84;

export interface Look {
  /** the light's x, measured from the middle of the bill */
  light: number;
  /** turn of the bill, radians */
  turn: number;
  /** crumple the whole sheet by at least this much */
  all: number;
  /** strength of the print */
  ink: number;
  /** how far the boxes round the item and the amount have been drawn, 0 to 1 */
  box?: number;
  /** the paper opens a little under a pointer: where, from the sheet's corner, and how much */
  touch?: { x: number; y: number; v: number };
  /** slow machine: a plain shadow instead of a soft one */
  lite?: boolean;
}

/** Draws one bill into its own canvas (BW + 2 PAD wide). */
export function drawBill(ctx: Ctx, s: Sheet, look: Look) {
  const { ratio, face, veil, mesh } = s;
  const cos = Math.cos(look.turn);
  const sin = Math.sin(look.turn);
  const along = ([x, y]: Pt) => (x - BW / 2) * cos - (y - BH / 2) * sin;
  const { touch, box = 1 } = look;
  const open = (d: number) => {
    const t = clamp((TOUCH - d) / (TOUCH - 22));
    return touch ? touch.v * t * t * (3 - 2 * t) : 0;
  };
  const c = mesh.flat.map((p) => Math.max(look.all, crumple(along(p), look.light)) * (touch ? 1 - open(Math.hypot(p[0] - touch.x, p[1] - touch.y)) : 1));
  const flat = !c.some((v) => v > 0.002);

  /* 1. the sheet as if it lay flat: paper, print, boxes, shade */
  face.clearRect(0, 0, BW, BH);
  face.drawImage(s.paper, 0, 0, BW, BH);
  if (look.ink > 0) {
    face.save();
    face.beginPath();
    face.rect(0, 0, clamp(look.light + BW / 2, 0, BW), BH);
    face.clip();
    face.fillStyle = `rgba(255,206,84,${lerp(0.5, 0.8, box)})`;
    face.strokeStyle = "#e89a00";
    face.lineWidth = 2;
    face.globalAlpha = look.ink * (1 - look.all);
    for (const w of s.words) {
      face.fillRect(w.x, w.y, w.w, w.h);
      if (box <= 0) continue;
      // the pen starts at the top left corner and goes once round
      const round = 2 * (w.w + w.h);
      face.setLineDash(box < 1 ? [round * box, round] : []);
      face.strokeRect(w.x, w.y, w.w, w.h);
    }
    face.restore();
    face.globalAlpha = look.ink;
    face.drawImage(s.print, 0, 0, BW, BH);
    face.globalAlpha = 1;
  }
  if (!flat) {
    veil.globalCompositeOperation = "source-over";
    veil.clearRect(0, 0, BW, BH);
    veil.drawImage(s.shade, 0, 0, BW, BH);
    veil.globalCompositeOperation = "destination-in";
    // the shade lifts along the light, whatever way the bill is turned
    const at = (d: number): Pt => [BW / 2 + d * cos, BH / 2 - d * sin];
    const from = look.light - 8;
    const g = veil.createLinearGradient(...at(from), ...at(from + 70));
    for (let i = 0; i <= 6; i++) g.addColorStop(i / 6, `rgba(0,0,0,${Math.max(look.all, crumple(from + (i / 6) * 70, look.light))})`);
    veil.fillStyle = g;
    veil.fillRect(0, 0, BW, BH);
    if (touch) {
      veil.globalCompositeOperation = "destination-out";
      const r = veil.createRadialGradient(touch.x, touch.y, 0, touch.x, touch.y, TOUCH);
      for (let i = 0; i <= 6; i++) r.addColorStop(i / 6, `rgba(0,0,0,${open((i / 6) * TOUCH)})`);
      veil.fillStyle = r;
      veil.fillRect(0, 0, BW, BH);
    }
    face.drawImage(veil.canvas, 0, 0, BW, BH);
  }

  /* 2. bend it */
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = "source-over";
  ctx.shadowColor = "transparent";
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.scale(ratio, ratio);
  ctx.translate(PAD, PAD);
  if (flat) ctx.drawImage(face.canvas, 0, 0, BW, BH);
  else {
    const to = mesh.flat.map((p, i): Pt => [lerp(p[0], mesh.bent[i][0], c[i]), lerp(p[1], mesh.bent[i][1], c[i])]);
    for (const t of s.tris) patch(ctx, face.canvas, t.map((i) => mesh.flat[i]) as Pt[], t.map((i) => to[i]) as Pt[]);
  }
  /* 3. shadow of whatever outline came out; it hangs lower while the sheet is bent */
  const bend = clamp(c.reduce((a, b) => a + b, 0) / c.length);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = "destination-over";
  ctx.shadowColor = "rgba(5,7,40,.55)";
  ctx.shadowBlur = look.lite ? 0 : lerp(5, 11, bend) * ratio;
  ctx.shadowOffsetY = lerp(2, 5, bend) * ratio;
  ctx.drawImage(ctx.canvas, 0, 0);
}

/** Draws one bent triangle, grown a little so neighbours meet without a seam. */
function patch(ctx: Ctx, img: HTMLCanvasElement, [a, b, c]: Pt[], [A, B, C]: Pt[]) {
  const det = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
  if (!det) return;
  const solve = (i: 0 | 1) => {
    const p = ((B[i] - A[i]) * (c[1] - a[1]) - (C[i] - A[i]) * (b[1] - a[1])) / det;
    const q = ((C[i] - A[i]) * (b[0] - a[0]) - (B[i] - A[i]) * (c[0] - a[0])) / det;
    return [p, q, A[i] - p * a[0] - q * a[1]];
  };
  const [m11, m21, dx] = solve(0);
  const [m12, m22, dy] = solve(1);
  const mx = (A[0] + B[0] + C[0]) / 3;
  const my = (A[1] + B[1] + C[1]) / 3;
  ctx.save();
  ctx.beginPath();
  for (const [x, y] of [A, B, C]) {
    const d = Math.hypot(x - mx, y - my) || 1;
    ctx.lineTo(x + ((x - mx) / d) * 1.1, y + ((y - my) / d) * 1.1);
  }
  ctx.clip();
  ctx.transform(m11, m12, m21, m22, dx, dy);
  ctx.drawImage(img, 0, 0, BW, BH);
  ctx.restore();
}

/* ── pictures woven into the card ──────────────────────────── */
const PICTURES: string[][] = [
  // a hot bowl
  [
    "....CC..CC..CC...", "...CC..CC..CC....", "...CC..CC..CC....", "....CC..CC..CC...", "....CC..CC..CC...", ".................", ".....TTTTTTT.....",
    "...TTTTTTTTTTT...", ".DDDDDDDDDDDDDDD.", ".DDDDDDDDDDDDDDD.", ".DDDDDDDDDDDDDDD.", "..DDDDDDDDDDDDD..", "...DDDDDDDDDDD...", ".....DDDDDDD.....", "....CCCCCCCCC....",
  ],
  // a drop
  [
    "........D........", ".......DDD.......", ".......DDD.......", "......DDDDD......", ".....DDDDDDD.....", "....DDDDDDDDD....", "....DDCDDDDDD....",
    "...DDCCDDDDDDD...", "...DDCCDDDDDDD...", "...DDCCDDDDDDD...", "...DDDCCDDDDDD...", "....DDDCCDDDD....", ".....DDDDDDD.....", ".......DDD.......",
  ],
  // a cab
  [
    ".................", ".......TTT.......", ".....DDDDDDD.....", "....DDCCDCCDD....", "...DDCCCDCCCDD...", "...DDCCCDCCCDD...", ".DDDDDDDDDDDDDDD.",
    ".DDDDDDDDDDDDDDT.", ".DTTDTTDTTDTTDTD.", ".DDDDDDDDDDDDDDD.", ".DDCCCDDDDDCCCDD.", "...CKC.....CKC...", "...CCC.....CCC...",
  ],
  // money that comes back
  [
    "......DDDDD......", "D...DDDDDDDDD....", "DD.DDDD...DDDD...", "DDDDDD......DDD..", "DDDDD........DD..", "DDDDDD.TTT...DDD.", "......TTTTT...DD.",
    "......TTKTT...DD.", "......TTTTT...DD.", ".......TTT...DDD.", "..DD.........DD..", "..DDD.......DDD..", "...DDDD...DDDD...", "....DDDDDDDDD....", "......DDDDD......",
  ],
];

/** One cell of a pocket's cloth. The picture repeats every 17 rows, three to a band. */
export function pocketCloth(k: number, x: number, y: number): Dye {
  const b = BILLS[k];
  const col = Math.floor(x);
  if (col < 1 && k > 0) return "cotton";
  if (b.art === 4) return diamond(x + 13, y, 18, 17, "turmeric");
  // toothed selvedge in the pocket's own dye
  const t = (((y * 3) / 17) % 1 + 1) % 1;
  if (Math.min(x - (k > 0 ? 1 : 0), 27 - x) < 2.7 * (1 - 2 * Math.abs(t - 0.5))) return b.dye;
  const row = ((Math.floor(y) % 17) + 17) % 17;
  return thread(PICTURES[b.art][row - 1]?.[col - 5], b.dye);
}

const thread = (ch: string | undefined, dye: Dye): Dye => (ch === "D" ? dye : ch === "C" ? "cotton" : ch === "T" ? "turmeric" : ch === "K" ? "deep" : "indigo");

/** The coin that comes back, on a patch of its own: 19 cells across and 17 down. */
export const coinCloth = (x: number, y: number): Dye => thread(PICTURES[3][Math.floor(y) - 1]?.[Math.floor(x) - 1], "leaf");

export const dyeOf = (k: number) => DYE[BILLS[k].dye];

/* ── layout ────────────────────────────────────────────────── */
export interface Tray { x: number; w: number; base: number; lip: number }

export interface Geo {
  phone: boolean;
  W: number;
  H: number;
  /** size of the whole stage */
  z: number;
  /** size of the paper bills, and the middle of their row */
  sc: number;
  billY: number;
  card: { x: number; y: number; w: number; h: number; lip: number; cloth: number; foot: number; bw: number; cell: number };
  /** the tidy slip; `up` is how much of it stands above its pocket */
  slip: { w: number; h: number; up: number };
  low: Tray;
  high: Tray;
  flag: { y: number; foot: number };
  rail: { y: number; x0: number; x1: number };
  beam: { top: number; foot: number; low: number };
  /** where the light starts and ends, in the same units as the bills */
  L0: number;
  L1: number;
  /** the light's x at which each bill is read */
  file: number[];
  post: number[];
  deadline: number;
  /** let go past this and the light runs on by itself */
  run: number;
  /** seconds and places for the self-play */
  play: [number, number][];
  /** phone: how far the view must slide for both trays to be whole */
  both: number;
  say: { x: number; y: number; w: number; size: number; line: number };
  hint: { x: number; y: number; w: number };
  btn: { x: number; y: number; w: number };
  note: { x: number; y: number; w: number };
}

const FILE = [192, 324, 456, 588, 720];

/** Three layouts: wide, the same picture drawn tighter, and one with a moving view for narrow screens. */
export function geometry(width: number, screen: number, bleed: number): Geo {
  if (width >= 905) {
    const wide = width >= 1120;
    const W = wide ? 1240 : 1040;
    const shared = {
      phone: false, W, H: 606, z: Math.min(1.2, width / W), sc: 1, billY: 151,
      card: { x: 112, y: 258, w: 540, h: 330, lip: 30, cloth: 208, foot: 92, bw: 108, cell: 4 },
      slip: { w: 96, h: 118, up: 66 },
      flag: { y: 60, foot: 400 },
      beam: { top: 46, foot: 250, low: 394 },
      L0: 28, file: FILE, both: 0,
    };
    if (wide)
      return {
        ...shared,
        low: { x: 716, w: 170, base: 386, lip: 40 },
        high: { x: 1000, w: 170, base: 230, lip: 40 },
        rail: { y: 24, x0: 28, x1: 1030 },
        L1: 1030, post: [770, 820, 870], deadline: 930, run: 950,
        play: [[0, 28], [4, 728], [5.7, 930], [6.1, 1030]],
        say: { x: 716, y: 446, w: 510, size: 32, line: 36 },
        hint: { x: 716, y: 528, w: 500 },
        btn: { x: 1068, y: 0, w: 172 },
        note: { x: 716, y: 566, w: 300 },
      };
    return {
      ...shared,
      low: { x: 698, w: 152, base: 386, lip: 40 },
      high: { x: 880, w: 148, base: 230, lip: 40 },
      rail: { y: 24, x0: 28, x1: 1004 },
      L1: 1004, post: [752, 790, 828], deadline: 868, run: 885,
      play: [[0, 28], [4, 728], [5.4, 868], [5.8, 1004]],
      say: { x: 706, y: 432, w: 334, size: 25, line: 30 },
      hint: { x: 706, y: 500, w: 334 },
      btn: { x: 706, y: 540, w: 180 },
      note: { x: 900, y: 544, w: 140 },
    };
  }

  /* `screen` is the height left under the site header. Everything from the bills to the
     button has to fit in it, so a short screen gets smaller bills and a shorter cloth. */
  const layout = (W: number, z: number): Geo => {
    const room = screen / z;
    const [tall, mid] = [room >= 690, room >= 624];
    const sc = tall ? 1 : 0.88;
    const w = Math.min(W, 500);
    const x = (W - w) / 2;
    const bw = w / 5;
    const cell = bw / 27;
    const cloth = Math.round((tall || mid ? 51 : 34) * cell);
    const [lip, foot] = [38, tall ? 68 : 60];
    const low = tall ? 184 : 160;
    const y = low + 72;
    const say = y + lip + cloth + foot + (tall ? 18 : 10);
    const line = W < 340 ? 22 : 23;
    const rail = say + line * 2 + (tall ? 34 : 27);
    return {
      phone: true, W, H: rail + (tall ? 118 : 106), z, sc, billY: 9 + (BH * sc) / 2,
      card: { x, y, w, h: lip + cloth + foot, lip, cloth, foot, bw, cell },
      slip: { w: Math.min(66, bw - 3), h: 80, up: 43 },
      low: { x: 716, w: 120, base: low, lip: 28 },
      high: { x: 876, w: 110, base: tall ? 104 : 92, lip: 26 },
      flag: { y: 3, foot: low + 22 },
      rail: { y: rail, x0: x + 28, x1: x + w - 28 },
      beam: { top: 15, foot: 14 + BH * sc, low: 14 + BH * sc },
      L0: 28, L1: 940, file: FILE, post: [750, 785, 820], deadline: 862, run: 880,
      play: [[0, 28], [4, 728], [5.3, 862], [5.7, 940]],
      both: 876 + 110 + 15 - W - bleed / z,
      say: { x, y: say, w, size: W < 340 ? 18 : 19, line },
      hint: { x, y: rail, w: w - 66 },
      btn: { x, y: rail + (tall ? 34 : 28), w },
      note: { x: 0, y: rail + (tall ? 92 : 82), w: W },
    };
  };
  // a tablet gets the same picture, larger, as far as its height allows
  const z = Math.round(clamp(Math.min(width / 440, screen / 770), 1, 1.5) * 100) / 100;
  return layout(width / z, z);
}

export const trayPt = (t: Tray, g: Geo): Pt => [t.x + t.w / 2, t.base - 7 - g.slip.h / 2];

/** The approval's way up, from one desk to the next. */
export function climb(g: Geo, t: number): Pt {
  const [x0, y0] = trayPt(g.low, g);
  const [x1, y1] = trayPt(g.high, g);
  return [lerp(x0, x1, t), lerp(y0, y1, t) - Math.sin(Math.PI * t) * (g.phone ? 26 : 62)];
}
