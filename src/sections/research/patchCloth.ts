/**
 * Two ikat cloths and one patch, all cut from the same five woven strips.
 *
 * A strip is woven once. A cloth shows each strip from a height set by that person's
 * usual, and the patch from a height set by today's reading. Where the two agree the
 * patch is the same pixels as the cloth under it, so it disappears by itself.
 *
 * Everything here is in whole device pixels, or that match would blur.
 */
import { DYE, rng } from "../../ui/weave";
import type { Dye } from "../../ui/weave";
import { CLOTH_AT, PATCH_AT, SIGNALS } from "./patchModel";

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const easeOut = (t: number) => 1 - (1 - t) ** 3;
export const easeInOut = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);

const N = SIGNALS.length;

/** The stage in CSS pixels. Phone sizes are used whenever the stage is narrow. */
export function geometry(W: number) {
  const phone = W < 600;
  const sw = phone ? clamp(Math.floor((W * 0.425 - 14) / N), 22, 34) : 36;
  const pad = phone ? 7 : 12;
  const cw = sw * N + pad * 2;
  const repeat = phone ? 64 : 80;
  const slot = phone ? { y: 80, h: 96 } : { y: 100, h: 120 };
  /* the words under the cloths: narrow phones need a line more */
  const small = W < 318;
  const under = phone
    ? { say: 542, names: small ? 644 : 620, note: small ? 738 : 712, H: small ? 782 : W < 330 ? 756 : 734 }
    : { say: 468, names: 526, note: 582, H: 604 };
  return {
    under,
    W, phone, sw, pad, cw, repeat, slot,
    ch: repeat * 4,
    /** Pixels a stripe moves for a change of one spread. */
    slip: phone ? 18 : 22,
    rod: phone ? 136 : 114,
    top: phone ? 142 : 120,
    x: [0, W - cw],
    swatch: phone ? { x: 0, y: 422 } : { x: (W - sw * N) / 2, y: 220 },
  };
}
export type Geo = ReturnType<typeof geometry>;

const sheet = (w: number, h: number) => {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  return { canvas, g: canvas.getContext("2d")! };
};

function strip(i: number, w: number, repeat: number, len: number, r: number) {
  const { canvas, g } = sheet(w, len);
  const { dye, heart } = SIGNALS[i];
  const n = Math.round(w / (2.4 * r));
  const t = w / n;
  const random = rng(31 + i);
  let drift = 0;
  const at = (dx: number, y: number): Dye => {
    const s = dx + Math.abs((((y % repeat) + repeat) % repeat) - repeat / 2) / (repeat / 2);
    return s < 0.2 ? heart : s < 0.36 ? "deep" : s < 0.72 ? "cotton" : s < 0.86 ? "deep" : dye;
  };
  for (let k = 0; k < n; k++) {
    drift = drift * 0.45 + (random() + random() + random() - 1.5) * 1.2;
    const left = Math.round(k * t);
    const wide = Math.round((k + 1) * t) - left;
    const dx = Math.abs((k + 0.5) / n - 0.5) * 2;
    let start = 0;
    let last: Dye | null = null;
    for (let y = 0; y <= len; y++) {
      const now = y < len ? at(dx, y + drift * r) : null;
      if (now === last) continue;
      if (last) {
        g.fillStyle = DYE[last];
        g.fillRect(left, start, wide, y - start);
      }
      start = y;
      last = now;
    }
    g.fillStyle = "rgba(6,6,36,.24)";
    g.fillRect(left + wide * 0.74, 0, wide * 0.26, len);
    g.fillStyle = "rgba(255,255,255,.13)";
    g.fillRect(left + wide * 0.12, 0, wide * 0.26, len);
  }
  return canvas;
}

export function buildLoom(geo: Geo, r: number) {
  const px = (v: number) => Math.round(v * r);
  const sw = px(geo.sw);
  const pad = px(geo.pad);
  const w = sw * N;
  const cw = w + pad * 2;
  const ch = px(geo.ch);
  const slot = { x: pad, y: px(geo.slot.y), w, h: px(geo.slot.h) };
  /* room around the cloth for its shadow, its fringe and the lacing over the rod */
  const m = { x: px(20), top: px(geo.top - geo.rod + 3), bottom: px(40) };
  const strips = SIGNALS.map((_, i) => strip(i, sw, px(geo.repeat), ch + px(80), r));
  const cut = PATCH_AT.map((v) => px(v * geo.slip));
  const hung = CLOTH_AT.map((row) => row.map((v) => px(v * geo.slip)));

  const cloths = hung.map((off) => {
    const hem = off.map((o) => ch - o);
    /* side borders, then the stripes: one box per piece of selvedge or stripe */
    const boxes = [
      [0, pad, hem[0]],
      ...hem.map((h, i) => [pad + i * sw, sw, h]),
      [pad + w, pad, hem[N - 1]],
    ];
    const size = [cw + m.x * 2, m.top + ch + m.bottom] as const;

    const { canvas: base, g } = sheet(...size);
    g.translate(m.x, m.top);
    g.save();
    g.shadowColor = "rgba(6,6,36,.6)";
    g.shadowBlur = px(14);
    g.shadowOffsetY = px(9);
    g.shadowOffsetX = px(3);
    g.fillStyle = DYE.deep;
    g.beginPath();
    boxes.forEach(([x, wide, h]) => g.rect(x, 0, wide, h));
    g.fill();
    g.restore();

    g.fillStyle = DYE.cotton;
    boxes.forEach(([x, wide, h], i) => (i === 0 || i === N + 1) && g.fillRect(x, 0, wide, h));
    g.fillStyle = DYE.lac;
    [boxes[0], boxes[N + 1]].forEach(([x, wide, h]) => g.fillRect(x + Math.round(wide / 2) - px(1), 0, px(2), h));
    strips.forEach((s, i) => {
      g.drawImage(s, 0, off[i], sw, hem[i], pad + i * sw, 0, sw, hem[i]);
      const tufts = Math.round(sw / px(3));
      for (let k = 0; k < tufts; k++) {
        g.fillStyle = k % 3 ? DYE[SIGNALS[i].dye] : DYE.cotton;
        g.fillRect(pad + i * sw + ((k + 0.25) * sw) / tufts, hem[i], 1.6 * r, (11 + ((k * 7) % 5)) * r);
      }
    });
    /* lacing that ties the cloth to the rod */
    g.lineCap = "round";
    const loops = Math.round(cw / px(12));
    for (let pass = 0; pass < 2; pass++) {
      g.strokeStyle = pass ? DYE.cotton : "rgba(6,6,36,.55)";
      g.lineWidth = (pass ? 1.8 : 2.8) * r;
      g.beginPath();
      for (let k = 0; k < loops; k++) {
        const x = ((k + 0.5) * cw) / loops;
        g.moveTo(x - 2 * r, 3 * r);
        g.lineTo(x + 2 * r, -m.top + 2.5 * r);
      }
      g.stroke();
    }

    /* weft and the fall of the cloth: laid over cloth and patch together, so neither gives the patch away */
    const { canvas: veil, g: v } = sheet(...size);
    v.translate(m.x, m.top);
    v.beginPath();
    boxes.forEach(([x, wide, h]) => v.rect(x, 0, wide, h));
    v.clip();
    v.fillStyle = "rgba(6,6,36,.13)";
    for (let y = 2; y < geo.ch; y += 3) v.fillRect(0, px(y), cw, px(1));
    const fold = v.createLinearGradient(0, 0, cw, 0);
    [-0.2, 0.1, 0, -0.13, 0.09, 0, -0.12, 0.1, -0.2].forEach((a, i, all) =>
      fold.addColorStop(i / (all.length - 1), a < 0 ? `rgba(6,6,36,${-a})` : `rgba(255,255,255,${a})`)
    );
    v.fillStyle = fold;
    v.fillRect(0, 0, cw, ch);
    const under = v.createLinearGradient(0, 0, 0, px(16));
    under.addColorStop(0, "rgba(6,6,36,.42)");
    under.addColorStop(1, "rgba(6,6,36,0)");
    v.fillStyle = under;
    v.fillRect(0, 0, cw, px(16));
    return { base, veil, hem };
  });

  /* the patch, with pinked edges cut in whole pixels */
  const { canvas: patch, g } = sheet(slot.w, slot.h);
  strips.forEach((s, i) => g.drawImage(s, 0, slot.y + cut[i], sw, slot.h, i * sw, 0, sw, slot.h));
  const half = slot.w / (2 * Math.round(slot.w / px(12)));
  for (let x = 0; x < slot.w; x++) {
    const bite = Math.round(px(6) * Math.abs(1 - (((x + 0.5) / half) % 2)));
    g.clearRect(x, 0, 1, bite);
    g.clearRect(x, slot.h - bite, 1, bite);
  }

  const blur = px(20);
  const { canvas: shade, g: s } = sheet(slot.w + blur * 2, slot.h + blur * 2);
  s.shadowColor = "rgba(6,6,36,.85)";
  s.shadowBlur = px(10);
  s.shadowOffsetX = slot.w * 2;
  s.drawImage(patch, blur - slot.w * 2, blur);

  return { geo, r, px, sw, pad, w, cw, ch, slot, m, hung, cloths, patch, shade, blur };
}
export type Loom = ReturnType<typeof buildLoom>;

/** Middle of the place on a cloth where the patch goes, in stage pixels. */
export const slotCentre = ({ geo }: Loom, who: number) => ({
  x: geo.x[who] + geo.cw / 2,
  y: geo.top + geo.slot.y + geo.slot.h / 2,
});

const size = (canvas: HTMLCanvasElement, w: number, h: number, r: number) => {
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
    canvas.style.width = `${w / r}px`;
    canvas.style.height = `${h / r}px`;
  }
  const g = canvas.getContext("2d")!;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, w, h);
  return g;
};

const DIM = 0.68;
const HUSH = 0.4;

/** The loose patch: the one on the table, and each copy that gets carried. */
export function paintPatch(canvas: HTMLCanvasElement, loom: Loom, dims: number[]) {
  const { slot, m, sw, r, patch, cloths } = loom;
  const g = size(canvas, slot.w, slot.h, r);
  g.drawImage(patch, 0, 0);
  g.globalCompositeOperation = "source-atop";
  g.drawImage(cloths[0].veil, m.x + slot.x, m.top + slot.y, slot.w, slot.h, 0, 0, slot.w, slot.h);
  g.fillStyle = DYE.deep;
  dims.forEach((d, i) => {
    g.globalAlpha = d * DIM;
    if (d > 0) g.fillRect(i * sw, 0, sw, slot.h);
  });
  g.globalAlpha = 1;
  g.globalCompositeOperation = "source-over";
}

export function paintShade(canvas: HTMLCanvasElement, loom: Loom) {
  size(canvas, loom.shade.width, loom.shade.height, loom.r).drawImage(loom.shade, 0, 0);
}

export interface Look {
  patch: boolean;
  /** 0 to 1: how much of a shadow the patch throws. */
  shade: number;
  /** 0 to 1: how far the cloth steps back so the patch stands out. */
  hush: number;
  /** CSS pixels the patch is raised off the cloth. */
  lift: number;
  /** Stripes stitched along the top, 0 to 5, then 0 to 1 for the other three sides. */
  top: number;
  rest: number;
  thread: number;
  needle: boolean;
  glow: number;
  glowAt: number;
  chalk: number;
  dims: number[];
}

export function paintCloth(canvas: HTMLCanvasElement, loom: Loom, who: number, look: Look) {
  const { r, px, sw, pad, slot, m, cloths, patch, shade, blur } = loom;
  const { base, veil, hem } = cloths[who];
  const g = size(canvas, base.width, base.height, r);
  g.drawImage(base, 0, 0);
  g.translate(m.x, m.top);
  const lift = px(look.lift);

  /* less so while one signal is being compared, when the cloth's own diamonds matter too */
  const hush = look.hush * HUSH * (1 - 0.7 * Math.max(...look.dims));
  if (hush > 0) {
    g.globalCompositeOperation = "source-atop";
    g.globalAlpha = hush;
    g.fillStyle = DYE.deep;
    g.fillRect(0, 0, loom.cw, loom.ch + px(16));
    g.globalCompositeOperation = "source-over";
    g.globalAlpha = 1;
  }

  if (look.patch) {
    if (look.shade > 0.004) {
      g.globalAlpha = look.shade;
      g.drawImage(shade, slot.x - blur, slot.y - blur + px(3) + Math.round(lift * 0.6));
      g.globalAlpha = 1;
    }
    g.drawImage(patch, slot.x, slot.y - lift);
  }
  g.drawImage(veil, -m.x, -m.top);

  /* fades a stripe and its fringe towards the background */
  const fade = (i: number, amount: number) => {
    if (amount <= 0) return;
    g.globalCompositeOperation = "source-atop";
    g.globalAlpha = amount;
    g.fillStyle = DYE.deep;
    g.fillRect(pad + i * sw, 0, sw, hem[i] + px(16));
    g.globalCompositeOperation = "source-over";
  };
  look.dims.forEach((d, i) => fade(i, d * DIM));
  if (look.glow > 0) {
    /* the stripe being counted lights up, and the others step back */
    hem.forEach((_, i) => i !== look.glowAt && fade(i, look.glow * 0.3));
    g.globalCompositeOperation = "overlay";
    g.fillStyle = "#fff";
    g.globalAlpha = look.glow * 0.5;
    g.fillRect(pad + look.glowAt * sw, 0, sw, hem[look.glowAt]);
    g.globalCompositeOperation = "source-over";
  }

  /* one signal on a sewn cloth: a chalk diamond where this person's usual sits. Today's
     diamond has slid out of it, or fills it exactly. */
  if (look.patch && !look.needle) {
    const most = Math.max(...look.dims);
    look.dims.forEach((d, i) => most - d > 0.01 && chalkMark(g, loom, who, i, most - d));
  }

  const box = { x: slot.x + px(5), y: slot.y + px(10) - lift, w: slot.w - px(10), h: slot.h - px(20) };
  const around = 2 * (box.w + box.h);

  if (look.chalk > 0) {
    /* where the patch goes: a little in shade, with a chalk line round it */
    g.globalAlpha = 0.24 * look.chalk;
    g.fillStyle = DYE.deep;
    g.fillRect(slot.x, slot.y, slot.w, slot.h);
    const line = [slot.x + 1.5 * r, slot.y + 1.5 * r, slot.w - 3 * r, slot.h - 3 * r] as const;
    g.globalAlpha = look.chalk;
    g.strokeStyle = DYE.deep;
    g.lineWidth = 4.4 * r;
    g.strokeRect(...line);
    g.setLineDash([5 * r, 4 * r]);
    g.strokeStyle = DYE.cotton;
    g.lineWidth = 2 * r;
    g.strokeRect(...line);
    g.setLineDash([]);
  }

  const sewn = (look.top / N) * box.w + look.rest * (around - box.w);
  if (sewn > 0 && look.thread > 0) {
    g.setLineDash([7 * r, 5 * r]);
    for (const [colour, drop] of [["rgba(18,22,74,.7)", r], [DYE.cotton, 0]] as const) {
      g.globalAlpha = look.thread;
      g.strokeStyle = colour;
      g.lineWidth = 2 * r;
      g.beginPath();
      let left = sewn;
      let [x, y] = [box.x, box.y + drop];
      g.moveTo(x, y);
      for (const [dx, dy, len] of [[1, 0, box.w], [0, 1, box.h], [-1, 0, box.w], [0, -1, box.h]]) {
        const go = Math.min(left, len);
        x += dx * go;
        y += dy * go;
        g.lineTo(x, y);
        left -= go;
        if (left <= 0) break;
      }
      g.stroke();
    }
    g.setLineDash([]);
  }
  g.globalAlpha = 1;
  if (look.needle) needle(g, box, sewn, r);
}

function chalkMark(g: CanvasRenderingContext2D, { r, px, sw, pad, slot, hung, geo }: Loom, who: number, i: number, amount: number) {
  const repeat = px(geo.repeat);
  const x = pad + (i + 0.5) * sw;
  /* the lower of the two diamonds the patch covers */
  const y = (Math.floor((slot.y + slot.h + hung[who][i]) / repeat - 0.5) + 0.5) * repeat - hung[who][i];
  const [w, h] = [sw * 0.47, repeat * 0.45];
  g.beginPath();
  g.moveTo(x, y - h);
  g.lineTo(x + w, y);
  g.lineTo(x, y + h);
  g.lineTo(x - w, y);
  g.closePath();
  g.globalAlpha = amount;
  g.lineJoin = "round";
  for (const [colour, wide] of [[DYE.deep, 5], [DYE.cotton, 2.2]] as const) {
    g.strokeStyle = colour;
    g.lineWidth = wide * r;
    g.stroke();
  }
  g.globalAlpha = 1;
}

function needle(g: CanvasRenderingContext2D, box: { x: number; y: number; w: number; h: number }, sewn: number, r: number) {
  const corners = [box.w, box.w + box.h, 2 * box.w + box.h, 2 * (box.w + box.h)];
  const side = Math.min(3, corners.filter((c) => sewn > c).length);
  const along = sewn - (side ? corners[side - 1] : 0);
  const x = side === 0 ? box.x + along : side === 1 ? box.x + box.w : side === 2 ? box.x + box.w - along : box.x;
  const y = side === 0 ? box.y : side === 1 ? box.y + along : side === 2 ? box.y + box.h : box.y + box.h - along;
  const turn = side + (side < 3 ? easeInOut(clamp(1 - (corners[side] - sewn) / (16 * r))) : 0);
  /* in and out of the cloth once a stitch */
  const dip = Math.sin((sewn / (12 * r)) * Math.PI * 2);
  g.save();
  g.translate(x, y);
  g.rotate((turn * Math.PI) / 2 - 0.12 - dip * 0.1);
  const body = new Path2D();
  body.moveTo(30 * r, 0);
  body.quadraticCurveTo(12 * r, -2.5 * r, 1.5 * r, -2 * r);
  body.quadraticCurveTo(-1.5 * r, 0, 1.5 * r, 2 * r);
  body.quadraticCurveTo(12 * r, 2.5 * r, 30 * r, 0);
  g.shadowColor = "rgba(6,6,36,.7)";
  g.shadowBlur = 4 * r;
  g.shadowOffsetY = 3 * r;
  g.strokeStyle = DYE.deep;
  g.lineWidth = 2.6 * r;
  g.stroke(body);
  g.shadowColor = "transparent";
  g.fillStyle = DYE.cotton;
  g.fill(body);
  g.fillStyle = DYE.deep;
  g.fillRect(3 * r, -0.6 * r, 5 * r, 1.2 * r);
  g.restore();
}
