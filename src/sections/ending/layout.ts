/** Where everything in the last section sits. Pure numbers, px from the section's top left corner. */
import { PHOTO, clamp } from "../hero/PocketGeometry";

export interface Box { x: number; y: number; w: number; h: number }

export interface Measured {
  W: number;
  /** Height above the bottom strip. */
  stage: number;
  phone: boolean;
  card: Box;
  paper: Box;
}

export interface Layout extends Measured {
  photo: Box;
  /** Nothing that moves may pass over this. */
  face: Box;
  tags: { top: number; left: number; right: number; three: boolean };
  /** The thread between his sleeve and the card. None on phones. */
  gap: string | null;
  /** The tied letter: its size, where it waits above the pocket, where it stays. Points are its centre. */
  packet: { scale: number; w: number; h: number; above: [number, number]; rest: [number, number] };
}

/** Nothing is ever drawn over the photo between these two. */
const FACE = { left: 290 / PHOTO.w, right: 580 / PHOTO.w };
const HEAD = 435 / PHOTO.w;
const CHIN = 436 / PHOTO.h;
const TALL = PHOTO.h / PHOTO.w;
const MOUTH = { x: 608.5 / PHOTO.w, y: 729.5 / PHOTO.h };

export function layout(m: Measured): Layout {
  const { W, stage, phone, card, paper } = m;
  const from = phone ? 0 : card.x + card.w;
  const foot = phone ? card.y : stage;
  let w: number;
  let y: number;
  if (phone) {
    const standing = (foot - 14) / TALL;
    // With little room, the card hides him from the collar down and the chin stays clear.
    const close = Math.min(240, (foot - 28) / (CHIN * TALL));
    w = Math.round(Math.min(W, Math.max(standing, close)));
    y = standing >= close ? foot - Math.round(w * TALL) : 12;
  } else {
    w = Math.round(Math.min((stage - 55) / TALL, (W - from) * 0.96, 780));
    y = Math.round(stage - w * TALL);
  }
  const h = Math.round(w * TALL);
  const photo = { x: Math.round((from + W) / 2 - w * HEAD), y, w, h };

  const faceL = photo.x + w * FACE.left;
  const faceR = photo.x + w * FACE.right;
  // Half the width of a tag with its stitches, and the air beside his face and at the window's edge.
  const edge = phone ? 8 : 12;
  const two = phone ? 65 : 99;
  const three = W - edge - faceR - 6 < two * 2;
  const half = three ? (phone ? 47 : 65) : two;
  const tags = {
    top: Math.round(y + h * 0.19),
    left: Math.round(phone ? faceL / 2 : Math.max(photo.x + w * 0.094, from + edge + 76)),
    right: Math.round(Math.min(Math.max(photo.x + w * 0.886, faceR + 6 + half), W - edge - half)),
    three,
  };

  const mouth = { x: photo.x + w * MOUTH.x, y: y + h * MOUTH.y };
  const tuck = Math.min(y + h, foot) - mouth.y < 20;
  const wide = tuck ? 60 : w * 0.157;
  const scale = wide / (paper.w / 3);
  const high = (paper.h / 2) * scale;
  const px = tuck ? faceR + 8 + wide / 2 : mouth.x;
  const lip = tuck ? foot : mouth.y;
  const shown = tuck ? 24 : high * 0.46;

  let gap: string | null = null;
  if (!phone) {
    const sx = photo.x + w * 0.13;
    const sy = y + h * 0.743;
    const ey = paper.y + paper.h - 14;
    const ex = from - 8;
    gap = `M${sx} ${sy}C${sx - (sx - ex) * 0.3} ${sy + 26} ${ex + (sx - ex) * 0.35} ${ey + 46} ${ex} ${ey}`;
  }

  return {
    ...m, photo, tags, gap,
    face: { x: faceL, y, w: faceR - faceL, h: h * CHIN },
    packet: { scale, w: wide, h: high, above: [px, lip - high / 2 - 2], rest: [px, lip - shown + high / 2] },
  };
}

export const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);
export const span = (v: number, a: number, b: number) => clamp((v - a) / (b - a));
