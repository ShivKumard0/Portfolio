import { KEEP } from "../../ui/revive";
import { Type, sheet, type Cushion } from "./cushion";
import type { Sheets } from "./load";
import { type Plan, type Tag, display, tagHeight, tagWidth, words } from "./dropPlan";
import { type Bay, inBin } from "./dropMotion";

/*
 * Puts the bays together from pictures that were rendered beforehand, all under one lamp that hangs high on
 * the left. What never moves is drawn once on the lower canvas. What can move is on the upper one.
 * Each picture is brought to the size of this window once, with a soft dark copy of itself for its shadows.
 */

type Ctx = CanvasRenderingContext2D;

/** A picture at the size of this window. x and y are its own spot inside it, px. */
interface Pic {
  img: HTMLCanvasElement;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Its dark copy, at half the sharpness. */
  shade: HTMLCanvasElement;
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

const NIGHT = "#04061f";
const INK = "#1B1A2E";

// ── Pictures ─────────────────────────────────────────────────

/** A soft dark copy of `img`, which stands `x, y` from its own spot. */
function darken(img: HTMLCanvasElement, x: number, y: number, w: number, h: number, ratio: number, blur: number): Pic {
  const pad = Math.ceil(blur * 2.4);
  const half = ratio / 2;
  const shade = sheet((w + pad * 2) * half, (h + pad * 2) * half);
  const d = shade.getContext("2d")!;
  // Only the shadow lands on the sheet: the thing itself is drawn off its edge.
  d.shadowColor = NIGHT;
  d.shadowBlur = blur * 2 * half;
  d.shadowOffsetX = shade.width * 2;
  d.drawImage(img, pad * half - shade.width * 2, pad * half, w * half, h * half);
  return { img, x, y, w, h, shade, sx: x + pad, sy: y + pad, sw: shade.width / half, sh: shade.height / half };
}

/** One picture from the sheet, `kx` by `ky` of its full size, with what is written on it. */
function picture(s: Sheets, name: string, kx: number, ky: number, ratio: number, blur: number, write?: (c: Ctx) => void): Pic {
  const [x, y, cw, ch, fx, fy] = s.map.cells[name];
  const w = (cw / s.map.scale) * kx;
  const h = (ch / s.map.scale) * ky;
  // Its spot falls on a whole pixel, so that a thing at rest is sharp.
  const px = Math.ceil(fx * kx * ratio) / ratio + 1;
  const py = Math.ceil(fy * ky * ratio) / ratio + 1;
  const img = sheet((w + 3) * ratio, (h + 3) * ratio);
  const c = img.getContext("2d")!;
  c.scale(ratio, ratio);
  c.imageSmoothingQuality = "high";
  c.drawImage(s.img, x * s.f, y * s.f, cw * s.f, ch * s.f, px - fx * kx, py - fy * ky, w, h);
  if (write) {
    c.translate(px, py);
    write(c);
  }
  return darken(img, px, py, img.width / ratio, img.height / ratio, ratio, blur);
}

/** From the middle of the coins to the end of a cuff, px as rendered. What lies beyond is sleeve. */
const CUFF = 130;

/** A hand whose sleeve is pulled out as far as the edge of the bay, `need` px from the middle of the coins. */
function arm(s: Sheets, name: string, k: number, ratio: number, blur: number, side: 1 | -1, need: number): Pic {
  const [x, y, cw, ch, fx, fy] = s.map.cells[name];
  const wide = cw / s.map.scale;
  const sleeve = (side > 0 ? fx : wide - fx) - CUFF;
  const longer = Math.max(0, need / k - CUFF - sleeve);
  if (!longer) return picture(s, name, k, k, ratio, blur);
  const left = side > 0 ? fx + longer : fx;
  const px = Math.ceil(left * k * ratio) / ratio + 1;
  const py = Math.ceil(fy * k * ratio) / ratio + 1;
  const h = ch / s.map.scale;
  const img = sheet(((wide + longer) * k + 3) * ratio, (h * k + 3) * ratio);
  const c = img.getContext("2d")!;
  c.scale(ratio, ratio);
  c.imageSmoothingQuality = "high";
  c.translate(px - left * k, py - fy * k);
  c.scale(k, k);
  const part = (from: number, w: number, to: number, tw: number) =>
    c.drawImage(s.img, (x + from * s.map.scale) * s.f, y * s.f, w * s.map.scale * s.f, ch * s.f, to, 0, tw, h);
  // The sleeve first, a little under the cuff, so no seam shows.
  if (side > 0) {
    part(0, sleeve + 1, 0, sleeve + longer + 1);
    part(sleeve, wide - sleeve, sleeve + longer, wide - sleeve);
  } else {
    const at = wide - sleeve;
    part(at - 1, sleeve + 1, at - 1, sleeve + longer + 1);
    part(0, at, 0, at);
  }
  return darken(img, px, py, img.width / ratio, img.height / ratio, ratio, blur);
}

/** Lays a stretch of one picture, repeated as often as it takes, from `ox, oy` inside it. */
function tiled(c: Ctx, s: Sheets, name: string, x: number, y: number, w: number, h: number, scale: number, ratio: number, ox = 0, oy = 0) {
  const [cx, cy, cw, ch] = s.map.cells[name];
  const tw = (cw / s.map.scale) * scale;
  const th = (ch / s.map.scale) * scale;
  const tile = sheet(tw * ratio, th * ratio);
  const t = tile.getContext("2d")!;
  t.imageSmoothingQuality = "high";
  t.drawImage(s.img, cx * s.f, cy * s.f, cw * s.f, ch * s.f, 0, 0, tile.width, tile.height);
  c.save();
  c.beginPath();
  c.rect(x, y, w, h);
  c.clip();
  for (let b = y - (oy % th); b < y + h; b += tile.height / ratio)
    for (let a = x - (ox % tw); a < x + w; a += tile.width / ratio) c.drawImage(tile, a, b, tile.width / ratio, tile.height / ratio);
  c.restore();
}

function blend(c: Ctx, x1: number, y1: number, x2: number, y2: number, stops: [number, string][]) {
  const g = c.createLinearGradient(x1, y1, x2, y2);
  stops.forEach(([at, colour]) => g.addColorStop(at, colour));
  return g;
}

function text(c: Ctx, t: string, size: number, font: string, fill: string) {
  c.font = font;
  c.textAlign = "center";
  c.textBaseline = "alphabetic";
  c.fillStyle = fill;
  c.fillText(t, 0, size * 0.34);
}

/** A point on the paper, from the left and the top of the page as it was set (216 by 112), px from the stand's spot. */
const onPaper = (k: number, x: number, y: number) => [(x - 108) * 0.986 * k, -((5.5 + (1 - y / 112) * 99.2) * 0.9226 - 7.74) * k] as const;

function heartbeat(c: Ctx, k: number, upTo: number) {
  c.save();
  const [left, line] = onPaper(k, 14, 55);
  const [right] = onPaper(k, 202, 55);
  if (upTo < 1) {
    c.beginPath();
    c.rect(left - 3, line - 40 * k, (right - left) * upTo + 3, 70 * k);
    c.clip();
  }
  c.strokeStyle = "#C2185B";
  c.lineWidth = Math.max(1.2, 1.9 * k);
  c.lineJoin = "round";
  c.beginPath();
  c.moveTo(left, line);
  for (let n = 0; n < 4; n++)
    for (const [a, d] of [[6, 0], [10, -3.5], [14, 0], [17, 2], [20, -16], [24, 8], [27, 0], [34, -4.5], [40, 0]])
      c.lineTo(...onPaper(k, 16 + n * 47 + a, 55 + d));
  c.lineTo(right, line);
  c.stroke();
  if (upTo < 1 && upTo > 0) {
    c.fillStyle = "#C2185B";
    c.beginPath();
    c.arc(left + (right - left) * upTo, line, Math.max(1.6, 2.6 * k), 0, 7);
    c.fill();
  }
  c.restore();
}

/** A strip of cotton with frayed ends. Its spot is the middle of its top edge. */
function tagPic(s: Sheets, t: Tag, ratio: number): Pic {
  const w = tagWidth(t);
  const h = tagHeight(t);
  const room = 12;
  const c0 = sheet((w + room * 2) * ratio, (h + room * 2) * ratio);
  const c = c0.getContext("2d")!;
  c.scale(ratio, ratio);
  c.translate(room, room);
  let seed = t.lines.join("").length * 97 + 3;
  const chance = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  c.beginPath();
  c.moveTo(0, 0);
  c.lineTo(w, 0);
  for (let y = 0; y < h; y += 1.6) c.lineTo(w + (chance() - 0.35) * 2.2, y);
  c.lineTo(w, h);
  c.lineTo(0, h);
  for (let y = h; y > 0; y -= 1.6) c.lineTo((chance() - 0.65) * 2.2, y);
  c.closePath();
  c.fillStyle = t.gold ? "#FFC63D" : "#EFE8D6";
  c.shadowColor = "rgba(3,4,22,.6)";
  c.shadowBlur = 5 * ratio;
  c.shadowOffsetX = 3 * ratio;
  c.shadowOffsetY = 4 * ratio;
  c.fill();
  c.shadowColor = "transparent";
  c.save();
  c.clip();
  c.globalCompositeOperation = "multiply";
  if (t.gold) c.globalAlpha = 0.5;
  tiled(c, s, "cotton", -3, 0, w + 6, h, 1, ratio);
  c.restore();
  c.fillStyle = blend(c, 0, 0, 0, h, [[0, "rgba(255,255,255,.28)"], [0.3, "rgba(255,255,255,0)"], [1, "rgba(20,10,0,.16)"]]);
  c.fillRect(0, 0, w, h);
  t.lines.forEach((line, n) => {
    c.save();
    c.translate(w / 2, t.size * (0.775 + 1.12 * n));
    text(c, line, t.size, words(t.size), INK);
    c.restore();
  });
  const pic = { img: c0, x: room + w / 2, y: room, w: c0.width / ratio, h: c0.height / ratio };
  return { ...pic, shade: c0, sx: 0, sy: 0, sw: 0, sh: 0 };
}

export interface Art {
  real: boolean;
  ratio: number;
  type: Type;
  things: Pic[];
  /** A coin without its stamp, for one that is nearly covered: half a stamp looks broken. */
  blank: Pic | null;
  back: Pic | null;
  front: Pic | null;
  plank: Pic;
  /** A hand holding, a hand letting go, and the thumb, which is behind the coins. */
  hands: { shut: Pic; open: Pic; thumb: Pic }[];
  tags: { tag: Tag; pic: Pic; x: number }[];
  /** Everything as it stands at rest, and its shadow on the wall, each in one piece. */
  rest: { pile: HTMLCanvasElement; dark: HTMLCanvasElement } | null;
}

export function makeArt(p: Plan, s: Sheets, ratio: number, type: Type): Art {
  const { k } = p;
  const blur = 5 * k;
  const of = (name: string, write?: (c: Ctx) => void) => picture(s, name, k, k, ratio, blur, write);
  const art: Art = {
    real: s.real,
    ratio,
    type,
    things: [],
    blank: null,
    back: null,
    front: null,
    plank: picture(s, "plank", p.plank.w / 263.5, p.plank.t / 20, ratio, 4 * p.q),
    hands: [],
    rest: null,
    tags: p.tags.map((tag) => {
      const w = tagWidth(tag);
      return { tag, pic: tagPic(s, tag, ratio), x: tag.anchor === "middle" ? tag.x : tag.anchor === "end" ? tag.x - w / 2 : tag.x + w / 2 };
    }),
  };
  if (p.kind === "parcels") art.things = p.homes.map((_, i) => of(`parcel${i}`));
  if (p.kind === "offcuts") {
    const beams = [0, 1, 2].map((i) => of(`beam${i}`));
    art.things = p.homes.map((_, i) => beams[i % 3]);
    art.back = of("binback", (c) => {
      // Chalk on the back of the bin, where the seven lay.
      c.strokeStyle = "rgba(240,238,225,.66)";
      c.lineWidth = p.phone ? 1 : 1.5;
      c.lineCap = "round";
      c.setLineDash(p.phone ? [3, 3] : [5, 4]);
      for (const at of p.bin!) {
        c.save();
        c.translate(at.x - p.crate.x, at.y);
        c.rotate((at.r! * Math.PI) / 180);
        c.beginPath();
        c.roundRect(-20 * k, -21.5 * k, 40 * k, 19 * k, 2);
        c.stroke();
        c.restore();
      }
    });
    art.front = of("binfront", (c) => {
      const size = Math.max(14, 19 * k);
      c.transform(0.978, 0.05, 0, 0.97, -6.5 * k, -12 * k);
      c.globalAlpha = 0.95;
      text(c, "Waste", size, words(size), "#F4F1E4");
    });
  }
  if (p.kind === "coins") {
    const coins = [0, 1, 2].map((i) => of(`coin${i}`));
    art.things = p.homes.map((_, i) => coins[(i * 7) % 3]);
    art.blank = of("coinb");
    const held = (name: string, side: 1 | -1) => arm(s, name, k, ratio, blur, side, (side > 0 ? p.homes[0].x : p.w - p.homes[0].x) + 6 * k);
    art.hands = p.hands.map(({ side }, i) => ({ shut: held(`hand${i}`, side), open: held(`hand${i + 4}`, side), thumb: of(`thumb${i}`) }));
  }
  if (p.kind === "papers") {
    const title = Math.max(14, 30 * k);
    const page = of("page", (c) => {
      const [, y] = onPaper(k, 108, p.phone ? 33 : 31);
      c.font = display(title);
      const wide = Math.min(1.25, (178 * k) / c.measureText("IEEE paper").width);
      c.translate(0, y);
      c.scale(wide, Math.max(0.84, 14 / title));
      c.textAlign = "center";
      c.fillStyle = "#1d1b1a";
      c.fillText("IEEE paper", 0, 0);
    });
    const folder = of(p.phone ? "folderp" : "folder", (c) => {
      // On a phone the label is taller and the words go on two lines, so there is paper round them.
      const lines = p.phone ? ["Patent", "filing"] : ["Patent filing"];
      const size = Math.max(14, (p.phone ? 32 : 19) * k);
      c.transform(0.988, 0.038, 0, 0.97, -1 * k, -136.5 * k);
      c.globalCompositeOperation = "multiply";
      c.font = words(size);
      c.scale(Math.min(1, ((p.phone ? 124 : 113) * k) / Math.max(...lines.map((l) => c.measureText(l).width))), 1);
      lines.forEach((line, n) => {
        c.save();
        c.translate(0, (n - (lines.length - 1) / 2) * size * 1.02);
        text(c, line, size, words(size), "#1d1b1a");
        c.restore();
      });
    });
    art.things = [page, folder];
  }
  return art;
}

// ── What never moves ─────────────────────────────────────────

const size = (canvas: HTMLCanvasElement, w: number, h: number, ratio: number) => {
  canvas.width = Math.round(w * ratio);
  canvas.height = Math.round(h * ratio);
  canvas.style.width = `${canvas.width / ratio}px`;
  canvas.style.height = `${canvas.height / ratio}px`;
};

/** The indigo cloth at the back, the board at the foot, and the threads and tags that hang there. */
export function drawWall(canvas: HTMLCanvasElement, p: Plan, s: Sheets, art: Art, i: number) {
  const { w, h, phone } = p;
  const { ratio } = art;
  size(canvas, w, h, ratio);
  const c = canvas.getContext("2d", KEEP)!;
  c.setTransform(ratio, 0, 0, ratio, 0, 0);
  c.imageSmoothingQuality = "high";
  tiled(c, s, "wall", 0, 0, w, h, w / 300, ratio);
  // The lamp, high on the left.
  c.globalCompositeOperation = "soft-light";
  const lamp = c.createRadialGradient(w * 0.3, h * 0.2, 10, w * 0.34, h * 0.3, h * 0.85);
  lamp.addColorStop(0, "rgba(255,240,214,.42)");
  lamp.addColorStop(0.5, "rgba(255,240,214,.10)");
  lamp.addColorStop(1, "rgba(0,0,20,.42)");
  c.fillStyle = lamp;
  c.fillRect(0, 0, w, h);
  c.globalCompositeOperation = "source-over";
  const f = h - p.floor;
  tiled(c, s, "woodh", 0, f, w, p.floor, phone ? 0.7 : 1, ratio, i * 217, 6);
  c.fillStyle = blend(c, 0, f, 0, h, [[0, "rgba(10,6,20,.62)"], [1, "rgba(10,6,20,.18)"]]);
  c.fillRect(0, f, w, p.floor);
  c.fillStyle = "rgba(3,3,18,.6)";
  c.fillRect(0, f - 1, w, 1.5);
  // What the frame throws on the wall.
  const e = phone ? 0.55 : 1;
  c.fillStyle = blend(c, 0, 0, 0, 34 * e, [[0, "rgba(3,4,22,.72)"], [0.35, "rgba(3,4,22,.40)"], [1, "rgba(3,4,22,0)"]]);
  c.fillRect(0, 0, w, 34 * e);
  c.fillStyle = blend(c, 0, 0, 26 * e, 0, [[0, "rgba(3,4,22,.60)"], [0.4, "rgba(3,4,22,.28)"], [1, "rgba(3,4,22,0)"]]);
  c.fillRect(0, 0, 26 * e, h);
  c.fillStyle = blend(c, w - 7 * e, 0, w, 0, [[0, "rgba(3,4,22,0)"], [1, "rgba(3,4,22,.35)"]]);
  c.fillRect(w - 7 * e, 0, 7 * e, h);
  // Two threads: how high the pile was, and how high it is.
  for (const { y, gold } of p.threads) {
    const [a, b] = [p.edge, w - p.edge];
    const line = (x: number, dy: number, colour: string, width: number) => {
      c.strokeStyle = colour;
      c.lineWidth = width;
      c.beginPath();
      c.moveTo(a + x, y + dy);
      c.lineTo(b + x, y + dy);
      c.stroke();
    };
    line(4, 6, "rgba(3,4,22,.5)", 2.2);
    line(0, 0, gold ? "#9a6a10" : "#8f8a79", 3);
    c.setLineDash([4, 1.3]);
    line(0, -0.3, gold ? "#FFC63D" : "#F3EEDF", 1.9);
    c.setLineDash([]);
    for (const x of [a, b]) {
      c.fillStyle = "rgba(3,4,22,.5)";
      c.beginPath();
      c.arc(x + 3, y + 4, 3.6, 0, 7);
      c.fill();
      const brass = c.createRadialGradient(x - 1.2, y - 1.4, 0.3, x, y, 4);
      brass.addColorStop(0, "#FFF3C4");
      brass.addColorStop(0.4, "#E0A93A");
      brass.addColorStop(1, "#6E4708");
      c.fillStyle = brass;
      c.beginPath();
      c.arc(x, y, 3.8, 0, 7);
      c.fill();
    }
  }
  art.tags.forEach(({ tag, pic, x }) => tag.on === "wall" && c.drawImage(pic.img, x - pic.x, tag.y - pic.y, pic.w, pic.h));
}

/** The oak of the cabinet: two rails and five posts, `bar` wide, in front of the bays. */
export function drawFrame(canvas: HTMLCanvasElement, w: number, h: number, posts: number[], bar: number, s: Sheets, ratio: number) {
  size(canvas, w, h, ratio);
  const c = canvas.getContext("2d", KEEP)!;
  c.setTransform(ratio, 0, 0, ratio, 0, 0);
  const edge: [number, string][] = [[0, "rgba(255,236,200,.42)"], [0.18, "rgba(255,236,200,.05)"], [0.8, "rgba(0,0,0,.10)"], [1, "rgba(20,8,0,.55)"]];
  posts.forEach((x, i) => {
    tiled(c, s, "woodv", x, 0, bar, h, 1, ratio, (i * 5) % 21, i * 83);
    c.fillStyle = blend(c, x, 0, x + bar, 0, edge);
    c.fillRect(x, 0, bar, h);
  });
  [0, h - bar].forEach((y, i) => {
    tiled(c, s, "woodh", 0, y, w, bar, 1, ratio, i * 260, 2 + i * 14);
    c.fillStyle = blend(c, 0, y, 0, y + bar, edge);
    c.fillRect(0, y, w, bar);
  });
}

// ── What moves ───────────────────────────────────────────────

/** Two sheets for all bays: shadows are gathered on one and the pile on the other before they are laid down. */
const dark = sheet(1, 1);
const pile = sheet(1, 1);
const clear = (sheetOf: HTMLCanvasElement, w: number, h: number, ratio: number) => {
  const c = sheetOf.getContext("2d")!;
  if (sheetOf.width < w * ratio || sheetOf.height < h * ratio) {
    sheetOf.width = Math.max(sheetOf.width, Math.ceil(w * ratio));
    sheetOf.height = Math.max(sheetOf.height, Math.ceil(h * ratio));
  }
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, Math.ceil(w * ratio), Math.ceil(h * ratio));
  c.setTransform(ratio, 0, 0, ratio, 0, 0);
  return c;
};

export function drawBay(canvas: HTMLCanvasElement, bay: Bay, art: Art, number: Cushion, parted: boolean) {
  const p = bay.plan;
  const c = canvas.getContext("2d");
  if (!c) return;
  const { ratio } = art;
  const { k, w, h } = p;
  const snap = (v: number) => Math.round(v * ratio) / ratio;
  const turned = (c: Ctx, x: number, y: number, r: number, draw: () => void) => {
    c.save();
    c.translate(x, y);
    c.rotate((r * Math.PI) / 180);
    draw();
    c.restore();
  };
  const place = (d: Ctx, s: Pic, x: number, y: number, r = 0) => {
    if (r) turned(d, x, y, r, () => d.drawImage(s.img, -s.x, -s.y, s.w, s.h));
    else d.drawImage(s.img, snap(x - s.x), snap(y - s.y), s.w, s.h);
  };
  const shade = (d: Ctx, s: Pic, x: number, y: number, r = 0) => {
    if (r) turned(d, x, y, r, () => d.drawImage(s.shade, -s.sx, -s.sy, s.sw, s.sh));
    else d.drawImage(s.shade, x - s.sx, y - s.sy, s.sw, s.sh);
  };

  const shown = bay.things.map((t, n) => {
    const r = t.r + t.rattle;
    // How far the next coin is off this one. In a slit only half of the stamp would show.
    const over = bay.things[n + 1];
    const slit = art.blank && over && over.mode !== "away" ? t.y - t.hover - (over.y - over.hover) : 0;
    return {
      n,
      x: p.homes[n].x + t.x,
      // A coin rocks on its edge, so its middle is a little higher.
      y: p.homes[n].y + t.y - t.hover - p.coin.r * Math.abs(Math.sin((t.rattle * Math.PI) / 180)) * 0.9,
      r,
      up: Math.max(0, -t.y + t.hover),
      s: slit > 0.5 && slit < 25 * k && Math.abs(over.x - t.x) < 40 * k ? art.blank! : art.things[n],
      // Gone, not merely in the bin.
      gone: t.mode === "away" && !p.bin,
      held: t.mode === "held",
      inside: inBin(bay, n),
      at: t,
    };
  });
  type Shown = (typeof shown)[number];
  const hands = p.hands.map((hand, i) => {
    const open = bay.open[i];
    // Shut, it may not leave the edge of the bay bare.
    return { hand, pic: open > 0.25 ? art.hands[i].open : art.hands[i].shut, thumb: art.hands[i].thumb, x: p.homes[0].x + hand.side * (bay.squeeze * 0.5 - open * 22 * k), y: p.homes[29].y * hand.at };
  });

  /** The dark each thing throws on the wall behind it. */
  const shadows = (d: Ctx, flying: boolean) => {
    const group = shown.filter((o) => !o.gone && !o.inside && o.up > 12 === flying);
    if (!flying && art.back) shade(d, art.back, p.crate.x + 17 * k, 13 * k);
    group.forEach((o) => {
      // In a standing tower of coins every other shadow is enough.
      if (!flying && p.hands.length && o.n % 2 && !o.up) return;
      const far = flying ? Math.min(1, o.up / (70 * k)) : 0;
      shade(d, o.s, o.x + (17 + 13 * far) * k, o.y + (13 + 13 * far) * k, o.r);
    });
    if (!flying) hands.forEach((o) => shade(d, o.pic, o.x + 12 * k, o.y + 13 * k));
    return group.length > 0 || (!flying && !!art.back);
  };

  /** Each thing first lays its own dark on the one below it, and then itself. */
  const heap = (d: Ctx, items: Shown[], dx: number, dy: number, a: number) =>
    items.forEach((o, i) => {
      if (o.gone) return;
      if (i || a > 0.55) {
        const near = Math.max(0, 1 - (o.up - (i ? items[i - 1].up : 0)) / (60 * k));
        if (near > 0) {
          d.globalCompositeOperation = "source-atop";
          d.globalAlpha = a * near;
          shade(d, o.s, o.x + dx * k, o.y + dy * k, o.r);
          d.globalAlpha = 1;
          d.globalCompositeOperation = "source-over";
        }
      }
      place(d, o.s, o.x, o.y, o.r);
    });

  const things = (d: Ctx) => {
    if (p.kind === "offcuts") {
      // The used pile on a clean sheet, so its dark does not fall on the bin.
      heap(d, shown.filter((o) => !o.inside), 3, 5, 0.5);
      d.globalCompositeOperation = "destination-over";
      place(d, art.front!, p.crate.x, 0);
      // The deeper it lies, the sooner it is drawn, so here the last comes first.
      shown.forEach((o) => {
        if (!o.inside) return;
        place(d, o.s, o.x, o.y, o.r);
      });
      place(d, art.back!, p.crate.x, 0);
      d.globalCompositeOperation = "source-over";
    } else if (p.kind === "coins") {
      heap(d, shown.filter((o) => !o.held), 2, 3, 0.34);
      d.globalCompositeOperation = "source-atop";
      d.globalAlpha = 0.6;
      hands.forEach((o) => shade(d, o.pic, o.x + 6 * k, o.y + 8 * k));
      d.globalAlpha = 1;
      d.globalCompositeOperation = "source-over";
      hands.forEach((o) => place(d, o.pic, o.x, o.y));
      heap(d, shown.filter((o) => o.held), 2, 3, 0.34);
      // Behind the coins, where it comes out whole when the hand lets go.
      d.globalCompositeOperation = "destination-over";
      hands.forEach((o) => place(d, o.thumb, o.x, o.y));
      d.globalCompositeOperation = "source-over";
    } else if (p.kind === "papers") {
      const [stand, cover] = shown;
      place(d, stand.s, stand.x, stand.y, stand.r);
      turned(d, stand.x, stand.y, stand.r, () => heartbeat(d, k, bay.beat));
      const near = Math.max(0, 1 - (cover.up - stand.up) / (80 * k));
      if (near > 0) {
        d.globalCompositeOperation = "source-atop";
        d.globalAlpha = 0.5 * near;
        shade(d, cover.s, cover.x + 5 * k, cover.y + 5 * k, cover.r);
        d.globalAlpha = 1;
        d.globalCompositeOperation = "source-over";
      }
      place(d, cover.s, cover.x, cover.y, cover.r);
    } else heap(d, shown, 5, 7, 0.55);
  };

  const calm =
    bay.squeeze === 0 && bay.beat === 1 && !parted && bay.open.every((o) => !o) && bay.things.every((t) => t.mode === "rest" && !t.x && !t.y && !t.r && !t.hover && !t.rattle);
  if (calm && !art.rest) {
    // At rest all of it moves as one piece, so it is put together once. There is room above for what sticks out.
    const make = (draw: (d: Ctx) => void, r: number) => {
      const s = sheet(w * r, h * r);
      const d = s.getContext("2d")!;
      d.setTransform(r, 0, 0, r, 0, 0);
      d.translate(0, p.shelf);
      draw(d);
      return s;
    };
    art.rest = { pile: make(things, ratio), dark: make((d) => void shadows(d, false), ratio / 2) };
  }

  // Everything on the plank sinks and rocks with it.
  const seat = (d: Ctx) => {
    d.translate(0, p.shelf + bay.seat);
    if (!bay.rock) return;
    d.translate(w / 2, p.plank.t);
    d.rotate((bay.rock * Math.PI) / 180);
    d.translate(-w / 2, -p.plank.t);
  };
  const seated = (draw: () => void) => {
    c.save();
    seat(c);
    draw();
    c.restore();
  };

  c.setTransform(ratio, 0, 0, ratio, 0, 0);
  c.clearRect(0, 0, w + 1, h + 1);
  c.imageSmoothingQuality = "low";

  const hang = (n: number) => {
    const { tag, pic, x } = art.tags[n];
    const a = tag.on === "lift" ? bay.hints.lift : tag.on === "press" ? bay.hints.press : 1;
    if (!a) return;
    c.globalAlpha = a;
    const y = tag.y + (tag.on === "held" ? bay.seat : 0);
    if (tag.turn) turned(c, x, y, tag.turn, () => c.drawImage(pic.img, -pic.x, -pic.y, pic.w, pic.h));
    else c.drawImage(pic.img, snap(x - pic.x), snap(y - pic.y), pic.w, pic.h);
    c.globalAlpha = 1;
  };
  art.tags.forEach(({ tag }, n) => tag.on === "lift" && hang(n));

  if (calm) {
    c.globalAlpha = 0.5;
    seated(() => c.drawImage(art.rest!.dark, 0, -p.shelf, art.rest!.dark.width / (ratio / 2), art.rest!.dark.height / (ratio / 2)));
    c.globalAlpha = 1;
  } else
    for (const flying of [false, true]) {
      const d = clear(dark, w, h, ratio / 2);
      seat(d);
      if (!shadows(d, flying)) continue;
      c.globalAlpha = flying ? 0.34 : 0.5;
      const [dw, dh] = [Math.ceil((w * ratio) / 2), Math.ceil((h * ratio) / 2)];
      c.drawImage(dark, 0, 0, dw, dh, 0, 0, dw / (ratio / 2), dh / (ratio / 2));
      c.globalAlpha = 1;
    }

  number.draw(c, p, art.type, ratio, bay.alone, p.figure.rest - bay.seat, { x: bay.dentX, y: bay.dentY, deep: bay.dent });

  seated(() => {
    c.globalAlpha = 0.5;
    shade(c, art.plank, w / 2 + 5 * k, 9 * k);
    c.globalAlpha = 1;
    place(c, art.plank, w / 2, 0);
    // The dark under each pile, less as the lowest thing leaves the plank.
    const contact = (x: number, half: number, up: number) => {
      const a = Math.max(0, 1 - up / (34 * k));
      if (!a) return;
      c.save();
      c.translate(x, 1 * k);
      c.scale(half * k * 1.12, 11.5 * k);
      const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
      g.addColorStop(0, `rgba(14,5,2,${0.66 * a})`);
      g.addColorStop(0.62, `rgba(14,5,2,${0.56 * a})`);
      g.addColorStop(1, "rgba(14,5,2,0)");
      c.fillStyle = g;
      c.fillRect(-1, -1, 2, 2);
      c.restore();
    };
    const first = shown[0];
    const [x, half] = { parcels: [10 * k, 74], offcuts: [10 * k, 34], coins: [7 * k, 62], papers: [4 * k, 112] }[p.kind];
    if (art.back) contact(p.crate.x + 10 * k, 80, 0);
    if (!first.gone && !first.inside) contact(first.x + x, half, first.up);
  });

  if (calm) seated(() => c.drawImage(art.rest!.pile, 0, -p.shelf, art.rest!.pile.width / ratio, art.rest!.pile.height / ratio));
  else {
    const d = clear(pile, w, h, ratio);
    seat(d);
    things(d);
    const [dw, dh] = [Math.ceil(w * ratio), Math.ceil(h * ratio)];
    c.drawImage(pile, 0, 0, dw, dh, 0, 0, dw / ratio, dh / ratio);
  }

  art.tags.forEach(({ tag }, n) => tag.on !== "wall" && tag.on !== "lift" && hang(n));
}

/** Draws a bay once as it will stand at rest, out of sight, so that nothing is left to put together while it moves. */
export function prepare(bay: Bay, art: Art, number: Cushion) {
  if (art.rest) return;
  const { w, h } = bay.plan;
  const unseen = sheet(w * art.ratio, h * art.ratio);
  drawBay(unseen, bay, art, number, false);
  unseen.width = unseen.height = 1;
}
