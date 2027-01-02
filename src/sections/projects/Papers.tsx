/**
 * Five pop-up cards, one for each plain row of the project list. A card comes in part open, so what is in it is seen at once,
 * opens with the scroll, and then the model in it does what the project does, once.
 *
 * It is real geometry: every piece of paper is a flat drawing with a place in space, and one camera looks at all
 * of them. The back page pulls the upright pieces up after it, one behind the other, and presses them flat again.
 * x goes right, h goes up, z comes towards the reader from the fold. No frames run while nothing moves.
 */
import { Fragment, ReactNode, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties, PointerEvent } from "react";
import { projects } from "../../data/content";
import { lastScroll, onPageMeasure, onPageScroll } from "../../ui/scroll/page";
import { DYE } from "../../ui/weave";
import { Ikat } from "./kit";
import { useLoop, usePiece, useWidth } from "./usePiece";

/* ── space ─────────────────────────────────────────────────── */

type V = [x: number, h: number, z: number];
/** A flat piece in space: where its origin is, and where its right and its up point. */
interface Frame {
  o: V;
  u: V;
  v: V;
}
/** Depth of the base and height of the back page. Equal, so the shut card is one clean rectangle. */
const D = 104;
/** The sun: where the shadow of something 1 high falls. */
const SUN = { x: 0.5, z: -0.25 };
const LIGHT: V = [-0.439, 0.872, 0.218];
const REST = { yaw: 0.297, pitch: 0.384 };
/** How many pieces come up one after another behind the back page. */
const ARMS = 7;
/** How far a card is open when it comes into the window. */
const AJAR = 0.45;
/** ms: the card falls shut, and lies shut before it opens again. */
const SHUT = 300;
const LIE = 150;
const PAPER = "#fffdf6";
const INK = DYE.indigo;

const add = (a: V, b: V, k = 1): V => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const mix = (a: V, b: V, p: number, q: number): V => [a[0] * p + b[0] * q, a[1] * p + b[1] * q, a[2] * p + b[2] * q];
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const io = (p: number) => p * p * (3 - 2 * p);
const out = (p: number) => 1 - (1 - p) ** 3;
/** Lands a little too far and comes back. */
const pop = (p: number) => 1 + 2.2 * (p - 1) ** 3 + 1.2 * (p - 1) ** 2;
/** As pop, with more spring in it. */
const leap = (p: number) => 1 + 3.2 * (p - 1) ** 3 + 2.2 * (p - 1) ** 2;
/** How far t is between a and b, 0 to 1. */
const seg = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
/** Up and down again between a and b. */
const hump = (t: number, a: number, b: number) => Math.sin(Math.PI * seg(t, a, b));
/** Swings from a and is still at b. */
const sway = (t: number, a: number, b: number, turns = 1.5) => ((p) => Math.sin(p * 2 * Math.PI * turns) * (1 - p) ** 2)(seg(t, a, b));
const n2 = (v: number) => Math.round(v * 1000) / 1000;

/* ── a scene ───────────────────────────────────────────────── */

interface Part {
  id: string;
  /** The outline the scissors follow. Origin at its foot, up is minus, as in any drawing. */
  cut: string;
  art?: ReactNode;
  /** Colour of a piece that is one flat colour. */
  fill?: string;
  /** How thick the card is, and the colour of its cut edge. On a plain piece, of its outline. */
  thick?: number;
  edge?: string;
  /** Lines inside the outline are cut out of it. */
  holes?: boolean;
  /** Leaves a shadow on the base. */
  casts?: boolean;
  /** One flat path with no edge and no light of its own. */
  plain?: boolean;
  opacity?: number;
}
interface Place {
  h?: number;
  /** turn about the upright, lean back from it, roll in its own plane, radians */
  yaw?: number;
  lean?: number;
  roll?: number;
  size?: number;
  /** pressed down on its feet, 0 to 1 */
  squash?: number;
  show?: boolean;
}
interface Poser {
  /** What follows comes up as number k behind the back page. 0 is the page itself. */
  arm: (k: number) => void;
  /** Stands up, as the back page does. */
  up: (id: string, x: number, z: number, p?: Place) => void;
  /** Lies level, h above the base. Its art comes towards the reader from z. */
  lid: (id: string, x: number, z: number, h?: number) => void;
  /** Stands facing left. Its art runs from z towards the reader. */
  side: (id: string, x: number, z: number, h?: number) => void;
  /** A thread through space. */
  line: (id: string, points: V[]) => void;
  set: (id: string, name: string, value: string | number) => void;
}
interface Size {
  /** width of the card */
  W: number;
  tight: boolean;
  /** font size in the drawing that is never under 14px on screen */
  font: number;
}
interface Scene {
  parts: Part[];
  /** Where the action pauses, ms. A press goes on to the next one. */
  stops: number[];
  pose: (at: Poser, t: number, open: number) => void;
}

const box = (x: number, y: number, w: number, h: number, r = 0) =>
  r
    ? `M${x + r} ${y}h${w - 2 * r}q${r} 0 ${r} ${r}v${h - 2 * r}q0 ${r} ${-r} ${r}h${2 * r - w}q${-r} 0 ${-r} ${-r}v${2 * r - h}q0 ${-r} ${r} ${-r}Z`
    : `M${x} ${y}h${w}v${h}h${-w}Z`;
/** The tabs a piece is glued down by: middle, width, and where the piece stands. */
const tabs = (list: [x: number, w: number, z: number][]): Part => ({
  id: "tabs",
  cut: list.map(([x, w, z]) => `M${x - w / 2} ${z}h${w}l-2.500 7h${5 - w}Z`).join(""),
  fill: PAPER,
  edge: "#9a9fc0",
  plain: true,
});
const round = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;

function Word({ x, y, size, fill = INK, mid, end, wdth, children }: { x: number; y: number; size: number; fill?: string; mid?: boolean; end?: boolean; wdth?: number; children: string }) {
  return (
    <text x={x} y={y} fontSize={size} fill={fill} textAnchor={mid ? "middle" : end ? "end" : undefined} className="font-display" fontWeight="700" style={wdth ? { fontStretch: `${wdth}%` } : undefined}>
      {children}
    </text>
  );
}

/* ── Xeno: a queue, one customer about to go, and the letter that brings him back ── */

interface Look {
  skin: string;
  hair: string;
  top: string;
  sleeve: string;
  legs: string;
  bag: string;
  long?: boolean;
}
/** Somebody seen from the side, facing left, 82 high. */
function shopper({ skin, hair, top, sleeve, legs, bag, long }: Look): Pick<Part, "cut" | "art"> {
  const body = long
    ? "M-6 -61C-10 -53 -8 -47 -7 -41C-11 -30 -12 -18 -13 -9H12C12 -20 10 -32 8 -41C9 -49 9 -56 6 -61C2 -64 -3 -64 -6 -61Z"
    : "M-6 -61C-10 -52 -9 -42 -8 -32H9C10 -43 10 -54 6 -61C2 -64 -3 -64 -6 -61Z";
  const head = "M5 -65C7 -69 7 -73 7 -76C7 -83 2 -85 -2 -85C-8 -85 -10 -81 -10 -77L-12.500 -73L-10 -71.500C-10 -67 -8 -64.500 -4 -64.500L-4 -60H5Z";
  const locks = long
    ? "M-10 -78C-11 -87 -4 -90 1 -89C8 -88 11 -82 10 -75C12 -66 12 -58 9 -52C4 -52 3 -58 3 -66C1 -71 0 -75 -1 -79C-4 -79 -7 -79 -10 -78Z"
    : "M-10 -78C-12 -87 -4 -89 1 -88C8 -87 11 -80 8 -72L5 -66C3 -69 2 -72 2 -75C0 -75 -1 -77 -1 -79C-4 -80 -7 -79 -10 -78Z";
  const feet = long
    ? "M-9 -10H-3L-3 0H-14C-14 -3 -11 -3.500 -9 -5ZM2 -10H8V0H-2C-2 -3 1 -3.500 2 -5Z"
    : "M-8 -34L-9 -4C-13 -3.500 -15 -3 -15 0H-3L0 -24L2 -4C-1 -3.500 -3 -3 -3 0H9L9 -34Z";
  return {
    cut: body + head + locks + feet,
    art: (
      <>
        <path d={feet} fill={long ? skin : legs} />
        <path d="M-15 0C-15 -3 -13 -3.500 -9 -4H-2.600L-3 0ZM-3 0C-3 -3 -1 -3.500 2 -4H9V0Z" fill="#2a1c26" />
        <path d={body} fill={top} />
        <path d={long ? "M5 -58C8 -40 9 -24 12 -9H6C6 -26 4 -42 3 -56Z" : "M5 -60C8 -50 8 -42 9 -32H4C5 -42 5 -50 3 -58Z"} fill={INK} opacity=".14" />
        <path d={head} fill={skin} />
        <path d="M5 -65H-4L-4 -61C-1 -62.500 2 -62.500 5 -61Z" fill={INK} opacity=".18" />
        <path d={locks} fill={hair} />
        <circle cx="-7.200" cy="-74.500" r="1.100" fill="#2a1c26" />
        <path d="M-9 -68.600Q-7.500 -67.600 -6 -68.400" fill="none" stroke="#7a2f26" strokeWidth="1.200" strokeLinecap="round" />
        <path d="M-4.500 -32C-4.500 -38 1.500 -38 1.500 -32" fill="none" stroke={INK} strokeWidth="1.300" />
        <path d={box(-8.500, -32, 14, 17)} fill={bag} />
        <path d={box(-8.500, -32, 14, 4)} fill={PAPER} opacity=".75" />
        <path d="M2 -57Q4 -46 -1 -37" fill="none" stroke={sleeve} strokeWidth="6" strokeLinecap="round" />
        <circle cx="-1.500" cy="-35.500" r="2.900" fill={skin} />
      </>
    ),
  };
}
const QUEUE: Look[] = [
  { skin: "#b87548", hair: "#231a2c", top: DYE.sky, sleeve: "#2b76c4", legs: "#39407f", bag: DYE.turmeric },
  { skin: "#d19468", hair: "#2a1c26", top: DYE.leaf, sleeve: "#14805a", legs: "", bag: DYE.madder, long: true },
  { skin: "#9a5c38", hair: "#1d1622", top: "#f7f5ee", sleeve: "#dcd6c4", legs: "#6a5542", bag: DYE.sky },
  { skin: "#b87548", hair: "#2a1c26", top: DYE.turmeric, sleeve: "#e0a51f", legs: INK, bag: DYE.lac },
  { skin: "#c68a5e", hair: "#3b2230", top: "#39407f", sleeve: "#2a3070", legs: "", bag: DYE.leaf, long: true },
];

function xeno({ W, tight, font }: Size): Scene {
  const all = tight ? [0, 1, 3, 4] : [0, 1, 2, 3, 4];
  const gap = tight ? 29 : 33;
  const first = -W / 2 + (tight ? 67 : 75);
  const at = (i: number) => first + all.indexOf(i) * gap;
  const C = { x: -W / 2 + 5, w: tight ? 36 : 46, h: 34 };
  const away = { x: at(3) - 11, z: 92 };
  const flag = font * 3 + 20;
  const left = Math.min(-4, W / 2 + 9 - away.x - flag);
  const stripe = W / (tight ? 10 : 14);
  const valance = Array.from({ length: tight ? 10 : 14 }, (_, i) => `q${stripe / 2} 9 ${stripe} 0`).join("");
  const stripes = (h: number, y = 0) =>
    Array.from({ length: tight ? 5 : 7 }, (_, i) => <path key={i} d={box(-W / 2 + stripe * (2 * i), y, stripe, h)} fill={DYE.lac} />);
  
  return {
    stops: [780, 1900],
    parts: [
      {
        id: "wall",
        cut: box(-W / 2, -D, W, D),
        fill: "#fbdbe6",
        thick: 4,
        art: (
          <>
            {[-44, -66].map((y, r) => (
              <g key={y}>
                {Array.from({ length: tight ? 8 : 11 }, (_, i) => {
                  const h = 8 + ((i * 7 + r * 5) % 4) * 2.500;
                  return <path key={i} d={box(-W / 2 + (tight ? 52 : 66) + i * 13.500, y - h, 8.500, h, 1)} fill={["#f4b4cb", "#f7c5a9", "#c3d3ef", "#f6dc9b"][(i + r) % 4]} />;
                })}
                <path d={box(-W / 2 + (tight ? 46 : 60), y, W - (tight ? 50 : 64), 2.500)} fill="#eba3bf" />
              </g>
            ))}
            <Word x={-W / 2 + 5} y={tight ? -57 : -52} size={font} fill="#8a1c4c" wdth={tight ? 76 : undefined}>
              Sample
            </Word>
          </>
        ),
      },
      { id: "roof", cut: box(-W / 2, 0, W, 20), fill: PAPER, thick: 2, art: stripes(20) },
      {
        id: "valance",
        cut: `M${-W / 2} -11V0${valance}V-11Z`,
        fill: PAPER,
        thick: 2,
        art: (
          <g clipPath="url(#pp-xeno-v)">
            <clipPath id="pp-xeno-v">
              <path d={`M${-W / 2} -11V0${valance}V-11Z`} />
            </clipPath>
            {stripes(18, -11)}
          </g>
        ),
      },
      tabs(all.filter((i) => i !== 3).map((i) => [at(i) - 1, 20, 58])),
      { id: "deskTop", cut: box(0, 0, C.w, 34), fill: "#e0ab67", plain: true },
      { id: "till", cut: "M-9 0V-9H-5V-17H9V-9H11V0Z", fill: INK, thick: 3, art: <path d="M-3 -15H7V-11H-3Z" fill={DYE.turmeric} /> },
      { id: "deskSide", cut: box(0, -C.h, 34, C.h), fill: "#c98b4b", plain: true },
      {
        id: "desk",
        cut: box(0, -C.h, C.w, C.h),
        fill: "#b9783a",
        thick: 1,
        casts: true,
        art: <path d={`M0 ${-C.h + 5}H${C.w}M${C.w / 3} ${-C.h + 5}V0M${(C.w * 2) / 3} ${-C.h + 5}V0`} stroke="#8f5a26" strokeWidth="1.500" />,
      },
      ...all.filter((i) => i !== 3).map((i): Part => ({ id: `p${i}`, thick: 3.500, casts: true, ...shopper(QUEUE[i]) })),
      { id: "pole", cut: box(-1.200, -48, 2.400, 48), fill: INK, plain: true },
      {
        id: "flag",
        cut: `M0 0H${flag}L${flag - 8} ${font * 0.65}L${flag} ${font * 1.3}H0Z`,
        fill: "#b3164f",
        thick: 2.500,
        art: (
          <Word x={6} y={font * 0.97} size={font} fill="#fff">
            At risk
          </Word>
        ),
      },
      { id: "p3", thick: 3.500, casts: true, ...shopper(QUEUE[3]) },
      {
        id: "mail",
        cut: box(-11, -8, 22, 16),
        fill: PAPER,
        thick: 2,
        edge: "#d9d2bd",
        casts: true,
        art: (
          <>
            <path d="M-11 -8L0 2L11 -8" fill="#f1e7cf" stroke={INK} strokeWidth="1.300" strokeLinejoin="round" />
            <path d={box(-11, -8, 22, 16)} fill="none" stroke={INK} strokeWidth="1.300" />
            <circle cy="1.500" r="2.800" fill={DYE.lac} />
          </>
        ),
      },
    ],
    pose(s, t) {
      s.up("wall", 0, 0);
      s.lid("tabs", 0, 0, 0.3);
      s.lid("roof", 0, 0, 97);
      s.up("valance", 0, 20, { h: 86 });
      s.arm(1);
      s.lid("deskTop", C.x, 44, C.h);
      s.up("till", C.x + C.w / 2, 60, { h: C.h });
      s.side("deskSide", C.x, 44);
      s.up("desk", C.x, 78);
      const go = io(seg(t, 0, 500)) - io(seg(t, 1400, 1760));
      // The two beside him lean to see where he is going.
      all.forEach((i, k) => {
        s.arm(k + 2);
        if (i !== 3) s.up(`p${i}`, at(i), 58, { roll: [0, 0, -0.05, 0, 0.05][i] * go });
      });
      s.arm(all.indexOf(3) + 2);
      const x = lerp(at(3), away.x, go);
      const z = lerp(58, away.z, go);
      const yaw = -Math.PI * go;
      const hop = 5 * Math.abs(Math.sin(2 * Math.PI * go)) + 4 * hump(t, 1350, 1490);
      s.up("p3", x, z, { yaw, h: hop });
      const rise = pop(seg(t, 440, 660)) * (1 - io(seg(t, 1600, 1820)));
      const wave = pop(seg(t, 540, 780)) * (1 - io(seg(t, 1560, 1740)));
      const foot = 34 + 40 * rise;
      s.up("pole", x, z - 5, { h: foot, show: rise > 0.02 });
      s.up("flag", x + left * clamp(wave), z - 5, { h: foot + 47, yaw: (1 - wave) * 1.27, show: wave > 0.02 });
      // Out of the till, over every head, down in front of his face into his hand. Then it turns as he turns.
      const e = io(seg(t, 800, 1360));
      const turn = Math.cos(yaw);
      const hand: V = [x - 8 * turn, 41 + hop, z + 8 * Math.sin(yaw) + 4 * turn * turn];
      const from: V = [C.x + C.w / 2, 50, 62];
      const over = mix([from[0] + 14, 140, 66], [hand[0] + (tight ? 52 : 68), 155, 92], 3 * e * (1 - e) ** 2, 3 * e * e * (1 - e));
      const p = add(mix(from, hand, (1 - e) ** 3, e ** 3), over);
      s.up("mail", p[0], p[2], { h: p[1], yaw, roll: (e - 1) * 0.5 - 0.25 * Math.sin(2 * Math.PI * e), size: 0.7 + 0.2 * e, show: t > 800 });
    },
  };
}

/* ── MINDMATE Care: three doors, three people, and a talk between two of them ── */

type Who = "student" | "parent" | "counsellor";
/** Seen from the front, 55 high. */
function person(who: Who): Pick<Part, "cut" | "art"> {
  const S = { student: "#b87548", parent: "#c68a5e", counsellor: "#9a5c38" }[who];
  const hair = who === "parent" ? "#4a3a46" : "#231a2c";
  const body = "M-14 0C-15 -16 -14 -27 -5 -31H5C14 -27 15 -16 14 0Z";
  const head = "M-7.500 -42C-7.500 -49 -4 -51 0 -51C4 -51 7.500 -49 7.500 -42C7.500 -36 3.500 -32.500 0 -32.500C-3.500 -32.500 -7.500 -36 -7.500 -42Z";
  const locks =
    who === "parent"
      ? "M-10 -33C-13 -45 -10 -55 0 -55C10 -55 13 -45 10 -33C8 -30 -8 -30 -10 -33Z"
      : "M-8.500 -41C-10 -51 -6 -55.500 0 -55.500C7 -55.500 10 -50 8.500 -41Z";
  return {
    cut: body + head + locks,
    art: (
      <>
        {who === "parent" && <path d={locks} fill={hair} />}
        <path d={body} fill={{ student: DYE.sky, parent: "#c23a6c", counsellor: PAPER }[who]} />
        {who === "student" && (
          <>
            <path d="M-9.500 -29V0M9.500 -29V0" stroke={INK} strokeWidth="3.600" />
            <path d={box(-7, -17, 14, 17)} fill={DYE.turmeric} />
            <path d="M-4 -12H4M-4 -8H4" stroke={INK} strokeWidth="1.300" />
          </>
        )}
        {who === "parent" && <path d="M5 -31C10 -20 2 -8 -12 0H14C15 -16 14 -27 5 -31Z" fill={DYE.turmeric} />}
        {who === "counsellor" && (
          <>
            <path d="M-5 -31L0 -19L5 -31Z" fill={DYE.leaf} />
            <path d="M-5 -31L0 -19L5 -31M0 -19V0" fill="none" stroke="#b9c3e4" strokeWidth="1.400" />
            <path d={box(1, -17, 12, 16, 1)} fill={DYE.madder} />
            <path d={box(3, -14, 8, 11)} fill="#fff" />
            <path d="M4.500 -11H9.500M4.500 -8H9.500" stroke={INK} strokeWidth="1" />
          </>
        )}
        <path d="M-3.500 -35H3.500V-30Q0 -27.500 -3.500 -30Z" fill={S} />
        <path d={head} fill={S} />
        {who === "parent" ? (
          <path d="M-8 -39C-8 -49 -4 -51 0 -49.500C4 -51 8 -49 8 -39C6 -43 3 -46 0 -48C-3 -46 -6 -43 -8 -39Z" fill={hair} />
        ) : (
          <path d="M-8.500 -41C-10 -51 -6 -55.500 0 -55.500C7 -55.500 10 -50 8.500 -41C7 -44 6 -46 4.500 -47.500C0 -46 -4 -46.500 -6 -47.500C-7 -46 -8 -44 -8.500 -41Z" fill={hair} />
        )}
        <circle cx="-2.900" cy="-41.500" r="1" fill="#2a1c26" />
        <circle cx="2.900" cy="-41.500" r="1" fill="#2a1c26" />
        {who === "parent" && <circle cy="-45" r="1" fill="#c23a6c" />}
        {who === "counsellor" && <path d="M-5.600 -41.500A2.600 2.600 0 1 0 -.4 -41.500A2.600 2.600 0 1 0 -5.600 -41.500ZM.4 -41.500A2.600 2.600 0 1 0 5.600 -41.500A2.600 2.600 0 1 0 .4 -41.500Z" fill="none" stroke={PAPER} strokeWidth="1" />}
        <path d="M-2.600 -37Q0 -34.800 2.600 -37" fill="none" stroke="#6b2a22" strokeWidth="1.200" strokeLinecap="round" />
      </>
    ),
  };
}

function care({ W, tight, font }: Size): Scene {
  const who: Who[] = ["student", "parent", "counsellor"];
  const names = ["Student", "Parent", "Counsellor"];
  const doors = [DYE.lac, DYE.sky, DYE.turmeric];
  const pitch = tight ? 54 : 70;
  const w = tight ? 36 : 45;
  const tall = 60;
  const top = 82;
  const F = { w: pitch * 3 + 6, z: 42 };
  const X = [-pitch, 0, pitch];
  const holes = X.map((x) => box(x - w / 2, -tall, w, tall)).join("");
  const bubble = "M-15 -24H15Q18 -24 18 -21V-9Q18 -6 15 -6H-4L-10 2V-6H-15Q-18 -6 -18 -9V-21Q-18 -24 -15 -24Z";
  return {
    stops: [1500],
    parts: [
      {
        id: "wall",
        cut: box(-W / 2, -D, W, D),
        fill: "#cfeee0",
        thick: 4,
        art: (
          <>
            <path d={box(-F.w / 2 + 18, -66, F.w - 14, 66)} fill="#ffe6ae" />
            <path d={box(-F.w / 2 + 18, -14, F.w - 14, 14)} fill="#f3cf86" />
          </>
        ),
      },
      tabs([[-F.w / 2 + 6, 9, F.z], [-pitch / 2, 9, F.z], [pitch / 2, 9, F.z]]),
      ...who.map((x): Part => ({ id: x, thick: 3, casts: true, ...person(x) })),
      ...[PAPER, DYE.turmeric].map((fill, i): Part => ({
        id: `say${i}`,
        cut: bubble,
        fill,
        thick: 2.500,
        edge: i ? "#c98f2e" : "#b9c3e4",
        art: <path d={i ? "M-11 -18.500H11M-11 -12H2" : "M-11 -18.500H6M-11 -12H11"} stroke={INK} strokeWidth="2.600" strokeLinecap="round" />,
      })),
      {
        id: "front",
        cut: `M${-F.w / 2} 0V${-top}H${F.w / 2}V0Z${holes}`,
        fill: PAPER,
        thick: 4,
        edge: "#cfd6ec",
        casts: true,
        holes: true,
        art: (
          <>
            <path d={box(-F.w / 2, -top, F.w, 5)} fill={DYE.leaf} />
            {X.map((x, i) => (
              <Fragment key={x}>
                <path d={`M${x - w / 2 - 2} 0V${-tall - 2}H${x + w / 2 + 2}V0h-2V${-tall}H${x - w / 2}V0Z`} fill={DYE.leaf} />
                {!tight && (
                  <Word x={x} y={-tall - 5} size={font - 0.3} mid wdth={80}>
                    {names[i]}
                  </Word>
                )}
              </Fragment>
            ))}
          </>
        ),
      },
      ...doors.map((fill, i): Part => ({
        id: `door${i}`,
        cut: box(-w, -tall, w, tall),
        fill,
        thick: 2.500,
        casts: true,
        art: (
          <>
            <path d={box(-w + 6, -tall + 6, w - 12, 20) + box(-w + 6, -tall + 32, w - 12, 22)} fill={INK} opacity=".16" />
            <path d={box(-w + 7.500, -tall + 7.500, w - 13.500, 18.500) + box(-w + 7.500, -tall + 33.500, w - 13.500, 20.500)} fill="#fff" opacity=".2" />
            <circle cx={-w + 3.600} cy={-tall / 2 + 1} r="2" fill={i === 2 ? INK : DYE.turmeric} />
          </>
        ),
      })),
    ],
    pose(s, t, open) {
      s.up("wall", 0, 0);
      s.lid("tabs", 0, 0, 0.3);
      // The student leans over to ask, the counsellor leans over to answer.
      const lean = [-io(seg(t, 560, 740)) + io(seg(t, 980, 1160)), 0, io(seg(t, 920, 1100)) - io(seg(t, 1280, 1480))];
      who.forEach((x, i) => {
        s.arm(i + 3);
        s.up(x, X[i] + 4, 25, { roll: lean[i] * 0.075 });
      });
      s.arm(1);
      X.forEach((x, i) => {
        const swing = pop(seg(t, i * 130, 560 + i * 130)) * 1.72 * clamp(open * 1.1);
        s.up(`door${i}`, x + w / 2 - 0.5, F.z + 1.5, { yaw: Math.max(0, swing) });
      });
      s.up("front", 0, F.z);
      [0, 2].forEach((d, i) => {
        const p = pop(seg(t, 600 + i * 380, 900 + i * 380));
        s.up(`say${i}`, X[d] + (i ? 2 : 12), F.z - 8, { h: lerp(54, top + 2, p), size: lerp(0.8, 1, p), show: p > 0.02 });
      });
    },
  };
}

/* ── konveyor: the answer is tied to the line in the docs it came from ── */

function konveyor({ W, tight, font }: Size): Scene {
  const B = { x: -W / 2 + 8, w: tight ? 64 : 76, h: 44, z0: 34, z1: 82 };
  const A = { w: tight ? 76 : 96, h: 88, x: W / 2 - (tight ? 42 : 58), z: 62 };
  const pw = B.w - 12;
  const cx = B.x + B.w / 2;
  const sheets = [
    { z: 41, h: 56, tab: DYE.lac, at: 6 },
    { z: 49, h: 52, tab: DYE.turmeric, at: pw - 22 },
    { z: 67, h: 51, tab: DYE.leaf, at: 14 },
    { z: 75, h: 47, tab: DYE.madder, at: pw - 24 },
  ];
  const line = { y: -41, h: 9 };
  const wide = [A.w - 20, A.w - 32, A.w - 24];
  return {
    stops: [1520],
    parts: [
      {
        id: "wall",
        cut: box(-W / 2, -D, W, D),
        fill: "#cfe2f9",
        thick: 4,
      },
      tabs([[A.x - A.w / 4, 18, A.z], [A.x + A.w / 4, 18, A.z], [B.x + B.w / 2, 24, B.z1]]),
      { id: "boxBack", cut: box(0, -B.h, B.w, B.h), fill: "#1f5fa6", plain: true },
      ...sheets.slice(0, 2).map(sheet),
      {
        id: "page",
        cut: box(-pw / 2, -62, pw, 62),
        fill: "#fff",
        thick: 2.500,
        edge: "#d9d2bd",
        art: (
          <>
            <path d={`M${-pw / 2 + 7} -54H${pw / 2 - 22}`} stroke={INK} strokeWidth="3.600" />
            <rect data-x="mark" x={-pw / 2 + 4} y={line.y - line.h / 2} width="0" height={line.h} fill={DYE.turmeric} />
            <path d={`M${-pw / 2 + 7} -46.500H${pw / 2 - 8}M${-pw / 2 + 7} ${line.y}H${pw / 2 - 9}M${-pw / 2 + 7} -34.500H${pw / 2 - 16}M${-pw / 2 + 7} -28.500H${pw / 2 - 8}M${-pw / 2 + 7} -22.500H${pw / 2 - 12}`} stroke="#7f8ac4" strokeWidth="2" />
          </>
        ),
      },
      ...sheets.slice(2).map(sheet),
      { id: "boxSide", cut: box(0, -B.h, B.z1 - B.z0, B.h), fill: "#2b76c4", plain: true },
      {
        id: "box",
        cut: box(0, -B.h, B.w, B.h),
        fill: DYE.sky,
        thick: 2.500,
        edge: "#9ccaf6",
        casts: true,
        art: (
          <>
            <path d={box(B.w / 2 - font * 1.65, -33, font * 3.3, font * 1.35, 1)} fill={PAPER} />
            <Word x={B.w / 2} y={-33 + font * 1.03} size={font} mid>
              Docs
            </Word>
            <path d={box(B.w / 2 - 8, -8, 16, 4, 2)} fill="#1f5fa6" />
          </>
        ),
      },
      {
        id: "answer",
        cut: box(-A.w / 2, -A.h, A.w, A.h),
        fill: PAPER,
        thick: 4,
        edge: "#b9c3e4",
        casts: true,
        art: (
          <>
            <path d={box(-A.w / 2, -A.h, A.w, font * 1.55)} fill={INK} />
            <Word x={-A.w / 2 + 9} y={-A.h + font * 1.13} size={font} fill="#fff">
              Answer
            </Word>
            {wide.map((_, i) => (
              <rect key={i} data-x={`write${i}`} x={-A.w / 2 + 10} y={-A.h + font * 1.55 + 9 + i * 10} width="0" height="3.200" rx="1" fill={INK} />
            ))}
            <rect data-x="cite" x={-A.w / 2 + 6} y="-17" width="0" height="10" fill={DYE.turmeric} />
            <rect data-x="source" x={-A.w / 2 + 10} y="-13.400" width="0" height="2.800" fill="#7a5200" />
          </>
        ),
      },
      { id: "thread", cut: "", plain: true },
      { id: "knot0", cut: round(0, 0, 3.400), fill: "#b3164f", plain: true },
      { id: "knot1", cut: round(0, 0, 3.400), fill: "#b3164f", plain: true },
    ],
    pose(s, t) {
      s.up("wall", 0, 0);
      s.lid("tabs", 0, 0, 0.3);
      s.arm(1);
      s.up("boxBack", B.x, B.z0);
      s.side("boxSide", B.x, B.z0);
      s.up("box", B.x, B.z1);
      // The page pulls at the files in front of it on its way out.
      sheets.forEach((p, i) => s.up(`sheet${p.z}`, cx, p.z, { h: 2 + (i > 1 ? 5 * hump(t, 40 + i * 30, 300 + i * 40) : 0), lean: i > 1 ? -0.13 * hump(t, 40 + i * 30, 300 + i * 40) : 0 }));
      const lift = lerp(-6, 42, leap(seg(t, 0, 460)));
      s.up("page", cx, 58, { h: lift });
      s.set("mark", "width", n2((pw - 8) * io(seg(t, 400, 640))));
      // The thread is tied on with a tug, swings, and hangs still.
      const tug = 0.055 * sway(t, 1050, 1480, 1);
      const swing = sway(t, 1050, 1500);
      s.arm(4);
      s.up("answer", A.x, A.z, { roll: tug });
      s.arm(1);
      const a: V = [cx + pw / 2 - 7, lift - line.y, 60];
      const b: V = [A.x - A.w / 2 + 3 - 12 * tug, 12 - (A.w / 2) * tug, A.z + 1];
      const c: V = [lerp(a[0], b[0], 0.42) + 9 * swing, 2 + 14 * Math.abs(swing), 72];
      const way = seg(t, 620, 1060);
      const points = Array.from({ length: 19 }, (_, i): V => {
        const p = (i / 18) * io(way);
        return mix(mix(a, c, (1 - p) ** 2, 2 * p * (1 - p)), b, 1, p * p);
      });
      s.line("thread", way > 0 ? points : []);
      s.up("knot0", a[0], a[2], { h: a[1], show: way > 0 });
      s.up("knot1", b[0], b[2], { h: b[1], show: way >= 1 });
      s.set("cite", "width", n2((A.w - 12) * out(seg(t, 1040, 1180))));
      s.set("source", "width", n2((A.w - 34) * out(seg(t, 1060, 1200))));
      wide.forEach((w, i) => s.set(`write${i}`, "width", n2(w * out(seg(t, 1120 + i * 90, 1310 + i * 90)))));
    },
  };

  function sheet({ z, h, tab, at }: (typeof sheets)[number]): Part {
    return {
      id: `sheet${z}`,
      cut: `M${-pw / 2} 0V${-h}H${-pw / 2 + at}V${-h - 6}h16V${-h}H${pw / 2}V0Z`,
      fill: "#f4ecd6",
      thick: 2,
      edge: "#cdbf97",
      art: <path d={box(-pw / 2 + at, -h - 6, 16, 7)} fill={tab} />,
    };
  }
}

/* ── Subcon Prototype: eighteen stages, one request ────────── */

const STAGES = 18;
/** How long each hop takes: three slow ones, a run, and two slow ones to the top. */
const HOPS = Array.from({ length: STAGES - 1 }, (_, i) => (i < 3 ? 140 - i * 15 : i < STAGES - 3 ? 52 : i < STAGES - 2 ? 110 : 170));
/** When each stage is reached. */
const REACHED = HOPS.reduce((all, ms) => [...all, all[all.length - 1] + ms], [0]);
const TOP = REACHED[STAGES - 1];

function subcon({ W, tight, font }: Size): Scene {
  const big = Math.max(25, font * 1.25);
  // The last stage is a landing, wide enough for the request to stand on.
  const landing = 14;
  const run = (W - 18 - landing) / STAGES;
  const end = W / 2 - 12;
  const right = (i: number) => (i === STAGES - 1 ? end : -W / 2 + 6 + run * (i + 1));
  const rise = 5;
  const x0 = -W / 2 + 6;
  const Z = { back: 38, front: 84 };
  const steps = Array.from({ length: STAGES }, (_, i) => i);
  const seal = (i: number): Part => ({
    id: `seal${i}`,
    cut: round(0, 0, 7.300),
    fill: "#14805a",
    thick: 1.500,
    art: <path d="M-3.600 0L-1 3L4 -3" fill="none" stroke="#fff" strokeWidth="2.400" strokeLinecap="round" strokeLinejoin="round" />,
  });
  return {
    stops: [TOP + 620],
    parts: [
      { id: "wall", cut: box(-W / 2, -D, W, D), fill: "#fcdccb", thick: 4 },
      tabs([0.2, 0.55, 0.88].map((p) => [lerp(x0, end, p), 18, Z.front])),
      ...steps.flatMap((i): Part[] => [
        { id: `riser${i}`, cut: box(0, -rise, Z.front - Z.back, rise), fill: "#c94f1f", plain: true },
        { id: `tread${i}`, cut: box(0, 0, right(i) - x0 - run * i + 0.3, Z.front - Z.back), fill: "#ffe9dc", plain: true },
      ]),
      {
        id: "stairs",
        cut: `M${x0} 0${steps.map((i) => `V${n2(-rise * (i + 1))}H${n2(right(i))}`).join("")}V0Z`,
        fill: DYE.madder,
        thick: 2,
        edge: PAPER,
        casts: true,
        art: (
          <Word x={end - (tight ? 7 : 9)} y={-13} size={big} end wdth={tight ? 84 : 100}>
            {`${STAGES} stages`}
          </Word>
        ),
      },
      { id: "drop", cut: "M-15 0C-15 -5 15 -5 15 0C15 5 -15 5 -15 0Z", fill: INK, plain: true },
      {
        id: "request",
        cut: "M-17 0V-42H9L17 -34V0Z",
        fill: "#fff",
        thick: 2.500,
        edge: "#b9ab84",
        art: (
          <>
            <path d="M9 -42V-34H17Z" fill="#b9c3e4" />
            <path d="M-12 -35.500H4M-12 -29H12M-12 -22.500H7" stroke={INK} strokeWidth="2.500" />
          </>
        ),
      },
      seal(0),
      seal(1),
    ],
    pose(s, t) {
      s.up("wall", 0, 0);
      s.lid("tabs", 0, 0, 0.3);
      s.arm(2);
      const on = Math.max(0, steps.filter((i) => REACHED[i] <= t).length - 1);
      const top = on === STAGES - 1;
      const slow = top ? 1 : clamp((HOPS[on] - 52) / 70);
      const f = top ? 0 : (t - REACHED[on]) / HOPS[on];
      // A step gives a little under the landing.
      const dips = steps.map((i) => (i ? -1.800 * hump(t, REACHED[i] - 10, REACHED[i] + 130) : 0));
      steps.forEach((i) => {
        s.side(`riser${i}`, x0 + run * i, Z.back, rise * i + dips[i]);
        s.lid(`tread${i}`, x0 + run * i, Z.back, rise * (i + 1) + dips[i]);
        s.set(`tread${i}`, "fill", t > 0 && i <= on ? DYE.turmeric : "#ffe9dc");
      });
      s.up("stairs", 0, Z.front);
      // It crouches, jumps, leans into the jump and lands on its feet.
      const air = clamp((f - 0.15 * slow) / (1 - 0.3 * slow));
      const jump = Math.sin(Math.PI * air);
      const crouch = top ? hump(t, TOP - 90, TOP + 90) : Math.max(0, 1 - f / 0.25, (f - 0.8) / 0.2) * Math.min(1, t / 60) * slow;
      const go = io(air);
      const x = Math.min(end - 16, x0 + run * (on + 0.5 + go));
      const ground = rise * (on + 1) + dips[on];
      const h = top ? ground : ground + rise * Math.min(1, go * 2) + jump * lerp(4, 11, slow);
      s.lid("drop", x + 3, 76, top ? ground + 0.3 : rise * (on + 1 + (air > 0.5 ? 1 : 0)) + 0.3);
      s.set("drop", "opacity", n2(0.34 - 0.2 * jump * slow));
      const stamp = [0, 1].map((i) => TOP + 170 + i * 190);
      s.up("request", x, 81, { h, roll: -0.13 * jump * slow, squash: 0.13 * crouch + 0.05 * stamp.reduce((sum, a) => sum + hump(t, a + 150, a + 250), 0) });
      stamp.forEach((a, i) => {
        const p = seg(t, a, a + 160);
        s.up(`seal${i}`, x - 8.200 + i * 16.400, 83, { h: rise * STAGES + 10.500, size: lerp(2.200, 1, p * p), show: p > 0.05 });
      });
    },
  };
}

/* ── CITTAA Careers: a post that closes takes itself down ──── */

function careers({ W, tight, font }: Size): Scene {
  const w = tight ? 72 : 60;
  const X = tight ? [-41, 41] : [-68, 0, 68];
  const gone = 1;
  const tall = 60;
  const top = 94;
  const T = { x: X[gone], w: tight ? 84 : 92, h: 28, z0: 46, z1: 88 };
  const notice = (i: number): Part => ({
    id: `job${i}`,
    cut: box(-w / 2, -4, w, tall),
    fill: PAPER,
    thick: 2,
    edge: "#d9d2bd",
    casts: i === gone,
    art: (
      <>
        <path d={box(-w / 2, tall - 11, w, 7)} fill={[DYE.sky, DYE.lac, DYE.leaf][i]} />
        <Word x={-w / 2 + 6} y={font * 0.95 + 1} size={font * 1.05}>
          Job
        </Word>
        <path d={`M${-w / 2 + 6} ${font + 8}H${w / 2 - 7}M${-w / 2 + 6} ${font + 14}H${w / 2 - 16}M${-w / 2 + 6} ${font + 20}H${w / 2 - 10}`} stroke="#8d97cc" strokeWidth="2.200" />
        {i === gone && (
          <g data-x="closed" style={{ opacity: 0, transformOrigin: `0 ${font * 1.7 + 4}px` }}>
            <path data-x="closedShade" d={box(-w / 2 - 1, font + 4, w + 2, font * 1.4)} fill={INK} opacity=".3" />
            <path d={box(-w / 2 - 1, font + 4, w + 2, font * 1.4)} fill="#b3164f" />
            <Word x={0} y={font * 2 + 5} size={font} fill="#fff" mid wdth={88}>
              Closed
            </Word>
          </g>
        )}
      </>
    ),
  });
  return {
    stops: [1380],
    parts: [
      {
        id: "wall",
        cut: box(-W / 2, -D, W, D, 2),
        fill: "#9c6029",
        thick: 5,
        edge: "#7a4718",
        art: (
          <>
            <path d={box(-W / 2 + 5, -D + 5, W - 10, D - 5)} fill="#e0b070" />
            {Array.from({ length: 90 }, (_, i) => (
              <path key={i} d={box(-W / 2 + 7 + ((i * 47.300) % (W - 16)), -D + 8 + ((i * 29.700) % (D - 12)), 1.800, 1.300)} fill={i % 3 ? "#c48f4c" : "#f0cb94"} />
            ))}
          </>
        ),
      },
      ...X.map((_, i): Part => ({ id: `shade${i}`, cut: box(-w / 2, -4, w, tall), fill: INK, opacity: 0.2, plain: true })),
      ...X.flatMap((_, i) => (i === gone ? [] : [notice(i)])),
      tabs([[T.x - T.w / 4, 16, T.z1], [T.x + T.w / 4, 16, T.z1]]),
      { id: "trayBack", cut: box(0, -T.h, T.w, T.h), fill: "#2a3070", plain: true },
      { id: "trayFloor", cut: box(0, 0, T.w, T.z1 - T.z0), fill: "#12164a", plain: true },
      notice(gone),
      ...X.map((_, i): Part => ({ id: `pin${i}`, cut: round(0, 0, 3.800), fill: DYE.lac, thick: 3, edge: "#8a1c4c", art: <circle cx="-1" cy="-1.200" r="1.200" fill="#fff" opacity=".8" /> })),
      { id: "traySide", cut: box(0, -T.h, T.z1 - T.z0, T.h), fill: "#4a5296", plain: true },
      {
        id: "tray",
        cut: `M0 0V${-T.h}H${T.w}V0Z`,
        fill: INK,
        thick: 2.500,
        edge: "#8f9bd0",
        casts: true,
        art: (
          <Word x={T.w / 2} y={-T.h / 2 + font * 0.36} size={font * 1.08} fill="#fff" mid>
            Archive
          </Word>
        ),
      },
    ],
    pose(s, t) {
      s.up("wall", 0, 0);
      s.lid("tabs", 0, 0, 0.3);
      // The strip is slapped on, and the notice feels it.
      const slap = seg(t, 0, 160);
      const jolt = 0.05 * sway(t, 150, 330, 1);
      const fall = seg(t, 660, 1020);
      const e = fall * fall;
      const dip = -2.4 * hump(t, 1010, 1120) + 1.4 * hump(t, 1120, 1240);
      X.forEach((x, i) => {
        const roll = [0.03, -0.02, 0.025][i];
        s.up(`pin${i}`, x, 7, { h: top });
        if (i !== gone) {
          // The draught of it lifts the other two.
          const late = 760 + Math.abs(i - gone) * 20 + i * 30;
          s.up(`job${i}`, x, 4, { h: top, roll: roll + 0.06 * sway(t, late, late + 460, 1) * (i > gone ? -1 : 1), lean: -0.1 * hump(t, late, late + 300) });
          s.up(`shade${i}`, x + 3, 0.5, { h: top - 4, roll });
          return;
        }
        // The pin stops holding: it swings on one corner, then slides off.
        const hang = seg(t, 320, 660);
        const swing = hang < 1 ? Math.sin(hang * Math.PI * 1.500) * 0.24 * (1 - hang * 0.3) : -0.17;
        const z = lerp(4, 70, io(clamp(fall * 1.5)));
        const h = lerp(top, T.h + font * 2.5 + 2, e);
        s.up(`job${i}`, x + Math.sin(fall * Math.PI) * 5, z, {
          h: h + 4 * hump(t, 1020, 1170) + dip,
          roll: lerp(roll + swing + jolt, 0.05, fall) + 0.07 * sway(t, 1020, 1380, 1),
          lean: 0.45 * Math.sin(Math.PI * fall) * (1 - fall) + 0.14 * fall,
        });
        s.up(`shade${i}`, x + 3 + z * 0.3, 0.5, { h: h - 4 - z * 0.2, roll: roll + swing, show: fall < 0.35 });
      });
      s.set("closed", "style", `opacity:${clamp(slap * 5)};transform-origin:0 ${font * 1.7 + 4}px;transform:rotate(${n2(-7 * (1 - slap * slap))}deg) scale(${n2(1.3 - 0.3 * slap * slap)})`);
      s.set("closedShade", "transform", `translate(${n2(0.800 + 3 * (1 - slap))} ${n2(1.300 + 4 * (1 - slap))})`);
      s.arm(2);
      s.up("trayBack", T.x - T.w / 2, T.z0, { h: dip });
      s.lid("trayFloor", T.x - T.w / 2, T.z0, 0.5 + dip);
      s.side("traySide", T.x - T.w / 2, T.z0, dip);
      s.up("tray", T.x - T.w / 2, T.z1, { h: dip });
    },
  };
}

/* ── a card ────────────────────────────────────────────────── */

/** Place in the queue of openings (usePiece), the cloth it is bound in, its base, and what is in it. */
const CARDS: Record<string, { order: number; dye: string; base: string; rim: string; build: (s: Size) => Scene; next?: string }> = {
  xeno: { next: "send him a letter", order: 5, dye: DYE.lac, base: "#f6bdd1", rim: "#a82458", build: xeno },
  "mindmate-care": { order: 7, dye: DYE.leaf, base: "#a4dcc4", rim: "#0e6b49", build: care },
  konveyor: { order: 9, dye: DYE.sky, base: "#a9cdf3", rim: "#1f5fa6", build: konveyor },
  subcon: { order: 11, dye: DYE.madder, base: "#f8bd9f", rim: "#b0461b", build: subcon },
  "cittaa-careers": { order: 13, dye: DYE.turmeric, base: "#ffdf8f", rim: "#b87d12", build: careers },
};
const WIDE = { W: 224, view: [-125, -129, 260, 166] };
const TIGHT = { W: 170, view: [-99, -126, 206, 162] };
/** Seen from here, the back of the page shows until it has come up this far. */
const RIGHT = Math.PI / 2;

/** One piece of card: its cut edge, its print, and the light on it. */
function Sheet({ p }: { p: Part }) {
  if (p.plain) return <path data-p={p.id} d={p.cut} fill={p.fill} opacity={p.opacity} stroke={p.edge} strokeWidth=".8" />;
  const thick = p.thick ?? 3;
  const rule = p.holes ? "evenodd" : undefined;
  return (
    <g data-p={p.id} data-thick={thick}>
      {[1, 0.66, 0.33].map((k) => (
        <path key={k} data-k={k} d={p.cut} fill={p.edge ?? PAPER} fillRule={rule} stroke={k === 1 ? INK : p.edge ?? PAPER} strokeOpacity={k === 1 ? ".3" : undefined} strokeWidth={k === 1 ? ".7" : "0"} vectorEffect={k === 1 ? undefined : "non-scaling-stroke"} />
      ))}
      <g>
        {p.fill && <path d={p.cut} fill={p.fill} fillRule={rule} />}
        {p.art}
        <path data-light d={p.cut} fillRule={rule} />
      </g>
    </g>
  );
}

/** The shade in the fold, and the line the card was scored along. */
const Fold = ({ id, W }: { id: string; W: number }) => (
  <>
    <path d={box(-W / 2, 0, W, D)} fill={`url(#pp-${id}-fold)`} transform={`matrix(1 0 0 -1 0 ${D})`} />
    <path d={`M${-W / 2} 3.200H${W / 2}`} stroke={INK} strokeOpacity=".38" strokeWidth="1.300" />
    <path d={`M${-W / 2} 1.600H${W / 2}`} stroke="#fff" strokeOpacity=".85" strokeWidth="1.600" />
  </>
);
/** The lowest and the rightmost point of the base, seen from there. */
const foot = (W: number, yaw: number, pitch: number) => ({
  low: ((D / 2) * Math.cos(yaw) + (W / 2) * Math.abs(Math.sin(yaw))) * Math.sin(pitch) + 4 * Math.cos(pitch),
  right: (W / 2) * Math.cos(yaw) + (D / 2) * Math.sin(yaw),
});

/* While the page moves, one card is drawn in a frame, and each in every second one at most: two at once did not fit in a frame. */
const turn = { frame: 0, next: null as object | null, since: 0 };
function myTurn(me: { drawn: number }) {
  const now = performance.now();
  if (now - lastScroll() > 100) return true;
  if (now - me.drawn < 24) return false;
  const frame = Number(document.timeline.currentTime);
  // One that has stopped or gone in the meantime is not waited for.
  const next = now - turn.since < 60 ? turn.next : null;
  if (turn.frame === frame || (next && next !== me)) {
    if (!next) Object.assign(turn, { next: me, since: now });
    return false;
  }
  Object.assign(turn, { frame, next: null });
  me.drawn = now;
  return true;
}

export default function Paper({ id }: { id: string }) {
  const card = CARDS[id];
  const name = projects.find((p) => p.id === id)!.name;
  const [room, width] = useWidth<HTMLDivElement>();
  const tight = width > 0 && width < 210;
  const g = tight ? TIGHT : WIDE;
  const font = Math.round(Math.max(15.4, width ? 14.5 / ((width / g.view[2]) * Math.cos(REST.pitch)) : 0) * 10) / 10;
  const scene = useMemo(() => card.build({ W: g.W, tight, font }), [card, g, tight, font]);
  const svg = useRef<SVGSVGElement>(null);
  const nodes = useRef(new Map<string, SVGElement>());
  const sim = useRef({
    /** how far the card is open, 0 to 1 and a little over, its speed, and where it is going */
    open: AJAR,
    speed: 0,
    want: AJAR,
    /** the pieces that come up behind the page, each with its own speed */
    arms: Array.from({ length: ARMS }, () => ({ at: AJAR, speed: 0 })),
    /** ms since it began to fall shut, or 0, and how far open it was then */
    shut: 0,
    from: 1,
    /** ms into the action, and where that stops. 0: not asked for yet */
    t: 0,
    goal: 0,
    yaw: 0,
    pitch: 0,
    toYaw: 0,
    toPitch: 0,
    /** when it was last drawn while the page moved */
    drawn: 0,
  });

  const draw = useCallback(() => {
    const m = sim.current;
    const all = nodes.current;
    if (!all.size) return;
    const a = Math.max(0, m.open) * RIGHT;
    const yaw = REST.yaw + m.yaw;
    const pitch = REST.pitch + m.pitch;
    const [cy, sy, cp, sp] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch)];
    const eye: V = [-sy * cp, sp, cy * cp];
    const X = (v: V) => v[0] * cy + v[2] * sy;
    const Y = (v: V) => -v[1] * cp + (v[2] * cy - v[0] * sy) * sp;
    // It turns on its front foot, which stays on the line under the row, and its right end stays inside that line.
    const rest = foot(g.W, REST.yaw, REST.pitch);
    const now = foot(g.W, yaw, pitch);
    const landed = clamp((m.shut - SHUT) / LIE);
    const moveX = Math.min(0, rest.right - now.right);
    const moveY = rest.low - now.low + 2 * Math.sin(Math.PI * landed) * (1 - landed);
    const spot = ([x, h, z]: V) => {
      const v: V = [x, h, z - D / 2];
      return [n2(X(v) + moveX), n2(Y(v) + moveY)];
    };
    const raised = (angle: number): V => [0, Math.sin(angle), Math.cos(angle)];
    const behind = (v: V) => dot(cross([1, 0, 0], v), eye) < 0;
    const up = raised(a);
    // Until the back page has passed the eye, we see only its cloth.
    const shut = behind(up);

    const matrix = ({ o, u, v }: Frame, push: V = [0, 0, 0]) => {
      let ux = n2(X(u));
      const [uy, vx, vy] = [n2(Y(u)), n2(-X(v)), n2(-Y(v))];
      // Exactly edge-on a drawing has no area, and its cut edge would not be drawn either.
      if (Math.abs(ux * vy - uy * vx) < 0.008) ux += 0.012;
      return `matrix(${ux} ${uy} ${vx} ${vy} ${spot(add(o, push)).join(" ")})`;
    };
    const put = (key: string, f: Frame, show = true, blank = false) => {
      const node = all.get(key);
      if (!node) return;
      if (blank && !node.dataset.thick) show = false;
      node.style.visibility = show ? "" : "hidden";
      const shade = all.get(`${key}~`);
      if (shade) shade.style.visibility = show ? "" : "hidden";
      if (!show) return;
      if (shade) {
        const flat = (d: V): V => [d[0] + d[1] * SUN.x, 0, d[2] + d[1] * SUN.z];
        shade.setAttribute("transform", matrix({ o: flat(f.o), u: flat(f.u), v: flat(f.v) }));
      }
      const thick = Number(node.dataset.thick);
      if (!thick) return node.setAttribute("transform", matrix(f));
      let n = cross(f.u, f.v);
      const size = Math.sqrt(dot(n, n)) || 1;
      n = [n[0] / size, n[1] / size, n[2] / size];
      if (dot(n, eye) < 0) n = [-n[0], -n[1], -n[2]];
      const kids = node.children;
      for (let i = 0; i < 3; i++) {
        const back = thick * Number((kids[i] as SVGElement).dataset.k);
        kids[i].setAttribute("transform", matrix(f, [-n[0] * back, -n[1] * back, -n[2] * back]));
      }
      kids[3].setAttribute("transform", matrix(f));
      (kids[3] as SVGElement).style.visibility = blank ? "hidden" : "";
      // Seen from the side it is as thick as it is cut.
      const face = Math.abs(dot(n, eye));
      const rim = String(face < 0.12 ? n2(2.400 * (1 - face / 0.12)) : 0);
      if (node.dataset.rim !== rim) {
        node.dataset.rim = rim;
        kids[1].setAttribute("stroke-width", rim);
        kids[2].setAttribute("stroke-width", rim);
      }
      const light = kids[3].lastElementChild as SVGElement;
      const lit = dot(n, LIGHT) - 0.218;
      light.setAttribute("fill", lit > 0 ? "#fff" : INK);
      light.setAttribute("fill-opacity", String(n2(lit > 0 ? lit * 0.34 : -lit * 0.5)));
    };

    const base: Frame = { o: [0, 0, 0], u: [1, 0, 0], v: [0, 0, -1] };
    put("base", base);
    put("under", { ...base, o: [0, -4, 0] });
    const page: Frame = { o: [0, 2, 0], u: [1, 0, 0], v: up };
    put("cover", page, shut);
    put("cast", { o: [0, -4, 0], u: [1, 0, 0], v: [up[1] * SUN.x, 0, up[2] + up[1] * SUN.z] });
    all.get("model")!.style.visibility = shut ? "hidden" : "visible";
    all.get("shades")!.style.visibility = shut ? "hidden" : "visible";
    if (shut) return;
    all.get("edge")!.setAttribute("d", `M${[[-1, 0], [1, 0], [1, D], [-1, D]].map(([x, z]) => spot([(x * g.W) / 2, 0, z]).join(" ")).join("L")}Z`);

    // What is set next hangs on this one.
    let angle = a;
    let dir = up;
    let back = false;
    scene.pose(
      {
        arm(k) {
          angle = k ? Math.max(0, m.arms[k - 1].at) * RIGHT : a;
          dir = raised(angle);
          back = behind(dir);
        },
        up(key, x, z, { h = 0, yaw: turn = 0, lean = 0, roll = 0, size = 1, squash = 0, show = true } = {}) {
          let u: V = [Math.cos(turn), 0, -Math.sin(turn)];
          let v = raised(angle + lean);
          if (roll) [u, v] = [mix(u, v, Math.cos(roll), Math.sin(roll)), mix(u, v, -Math.sin(roll), Math.cos(roll))];
          if (size !== 1 || squash) [u, v] = [mix(u, v, size * (1 + squash * 0.5), 0), mix(u, v, 0, size * (1 - squash))];
          put(key, { o: add([x, 0, z], dir, h), u, v }, show, back);
        },
        lid: (key, x, z, h = 0) => put(key, { o: add([x, 0, z], dir, h), u: [1, 0, 0], v: [0, 0, -1] }),
        side: (key, x, z, h = 0) => put(key, { o: add([x, 0, z], dir, h), u: [0, 0, 1], v: dir }, true, back),
        line(key, points) {
          const node = all.get(key);
          if (!node) return;
          node.style.visibility = "";
          node.setAttribute("d", points.map((p, i) => `${i ? "L" : "M"}${spot(add([p[0], 0, p[2]], dir, p[1])).join(" ")}`).join(""));
        },
        set: (key, attr, value) => all.get(key)?.setAttribute(attr, String(value)),
      },
      m.t,
      Math.min(1, m.open)
    );
  }, [scene, g]);

  useLayoutEffect(() => {
    nodes.current.clear();
    svg.current!.querySelectorAll<SVGElement>("[data-p],[data-x],[data-s]").forEach((n) => {
      const { p, x, s } = n.dataset;
      nodes.current.set(p ?? x ?? `${s}~`, n);
    });
    draw();
  }, [draw]);

  const last = scene.stops[scene.stops.length - 1];
  const step = (dt: number) => {
    const m = sim.current;
    const s = dt / 1000;
    let settling = false;
    if (m.shut) {
      // It falls faster and faster, lands, lifts a little, and lies there for a moment.
      m.shut += dt;
      const p = Math.min(1, m.shut / SHUT);
      m.open = p < 1 ? m.from * (1 - p * p * (0.35 + 0.65 * p)) : 0.03 * hump(m.shut, SHUT, SHUT + LIE * 0.8);
      // The page presses the others flat.
      for (const arm of m.arms) Object.assign(arm, { at: m.open, speed: 0 });
      if (m.shut >= SHUT + LIE) Object.assign(m, { open: 0, speed: 0, shut: 0, t: 0, goal: scene.stops[0] });
    } else {
      // Card springs: it goes a few degrees past upright and comes back.
      for (let i = 0; i < 4; i++) {
        m.speed += ((m.want - m.open) * 62 - m.speed * 10.500) * (s / 4);
        m.open = Math.max(0, m.open + m.speed * (s / 4));
        m.arms.forEach((arm, k) => {
          const pull = 600 / (1.600 + 0.6 * k);
          arm.speed += ((m.open - arm.at) * pull - arm.speed * 0.84 * Math.sqrt(pull)) * (s / 4);
          // Low down the page drags them along, or they would still lie on their faces when it has gone past.
          arm.at = Math.max(arm.at + arm.speed * (s / 4), Math.min(m.open * 0.75, 0.27));
        });
      }
      if (Math.abs(m.want - m.open) < 0.001 && Math.abs(m.speed) < 0.01) Object.assign(m, { open: m.want, speed: 0 });
      for (const arm of m.arms) {
        if (Math.abs(m.open - arm.at) < 0.001 && Math.abs(arm.speed) < 0.01) Object.assign(arm, { at: m.open, speed: 0 });
        else settling = true;
      }
      if (m.want === 1 && m.open > 0.94 && m.t < m.goal) {
        m.t = Math.min(m.goal, m.t + dt);
        // The next card begins when this one is half way, so the row of them runs down like a ripple.
        if (m.t >= m.goal * 0.5) finished(150);
      }
    }
    const k = 1 - Math.exp(-s * 11);
    m.yaw += (m.toYaw - m.yaw) * k;
    m.pitch += (m.toPitch - m.pitch) * k;
    const turning = Math.abs(m.toYaw - m.yaw) + Math.abs(m.toPitch - m.pitch) > 0.002;
    if (!turning) Object.assign(m, { yaw: m.toYaw, pitch: m.toPitch });
    const moving = turning || settling || m.shut > 0 || m.open !== m.want || (m.want === 1 && m.t < m.goal);
    // On a layer of its own, what lies around it is not painted again with every frame.
    svg.current!.style.willChange = moving ? "transform" : "";
    // The last frame is always drawn.
    if (!moving || myTurn(m)) draw();
    return moving;
  };

  const { ref, visible, reduce, finished, hold } = usePiece<HTMLButtonElement & HTMLDivElement>(
    card.order,
    () => {
      const m = sim.current;
      m.want = 1;
      // A press was quicker than the queue, and it has been seen already.
      if (m.goal) return void finished();
      m.goal = scene.stops[0];
      kick();
    },
    () => {
      const m = sim.current;
      const t = Math.max(m.t, scene.stops[0]);
      Object.assign(m, { open: 1, want: 1, speed: 0, shut: 0, t, goal: t });
      for (const arm of m.arms) Object.assign(arm, { at: 1, speed: 0 });
      draw();
    }
  );
  const kick = useLoop(step, visible, () => {
    // It opens with the scroll, so only what it does once it is open waits for the page to rest.
    const m = sim.current;
    return m.open === m.want && m.arms.every((arm) => arm.at === m.open) ? hold() : 0;
  });

  // It opens as far as the scroll has brought it. When the scroll rests, it opens the rest of the way by itself.
  useEffect(() => {
    if (reduce) return;
    let rest = 0;
    let off = () => {};
    // Its foot from the top of the page. Asking for it on every scroll made the browser set the page again each time.
    let low = 0;
    const measure = () => void (low = svg.current!.getBoundingClientRect().bottom + window.scrollY);
    const look = ({ y, vh }: { y: number; vh: number }) => {
      const m = sim.current;
      if (m.want === 1) {
        window.clearTimeout(rest);
        // The first call comes before there is anything to stop.
        queueMicrotask(() => off());
        return;
      }
      const bottom = low - y;
      if (bottom > vh * 1.3) return;
      const to = lerp(AJAR, 1, clamp((vh * 0.99 - bottom) / (vh * 0.42)));
      if (to > m.want) {
        m.want = to;
        kick();
      }
      window.clearTimeout(rest);
      if (bottom < vh + 12)
        rest = window.setTimeout(() => {
          m.want = 1;
          kick();
        }, 240);
    };
    const offs = [onPageMeasure(measure), onPageScroll(look)];
    off = () => offs.forEach((stop) => stop());
    return () => {
      window.clearTimeout(rest);
      off();
    };
  }, [reduce, kick]);

  /** Whether a press goes on to the next step, or plays it again. */
  const [more, setMore] = useState(scene.stops.length > 1);
  const press = () => {
    const m = sim.current;
    if (m.shut) return;
    const next = scene.stops.find((x) => x > m.goal);
    setMore(next !== last && scene.stops.length > 1);
    if (reduce) {
      m.t = m.goal = next ?? scene.stops[0];
      return draw();
    }
    m.want = 1;
    if (!m.goal || next) m.goal = next ?? last;
    else Object.assign(m, { shut: 0.001, from: Math.min(1, m.open) });
    kick();
  };

  /** Where a finger went down, to tell a turn from a press. A mouse turns the card without pressing. */
  const down = useRef<{ x: number; far: boolean } | null>(null);
  const face = (e: PointerEvent, home = false) => {
    if (reduce) return;
    const m = sim.current;
    const r = e.currentTarget.getBoundingClientRect();
    if (down.current && e.pointerType !== "mouse" && Math.abs(e.clientX - down.current.x) > 10) down.current.far = true;
    m.toYaw = home ? 0 : lerp(0.07, -0.2, clamp((e.clientX - r.left) / r.width));
    m.toPitch = home ? 0 : (clamp((e.clientY - r.top) / r.height) - 0.5) * 0.1;
    kick();
  };

  const [vx, vy, vw, vh] = g.view;
  const picture = (
    <svg ref={svg} viewBox={g.view.join(" ")} preserveAspectRatio="xMaxYMax meet" className="pp-svg" aria-hidden>
      <defs>
        <Ikat id={`pp-${id}-cloth`} dye={card.dye} size={1.15} x={-8} />
        <linearGradient id={`pp-${id}-fold`} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor={INK} stopOpacity=".18" />
          <stop offset=".22" stopColor={INK} stopOpacity="0" />
        </linearGradient>
        <filter id={`pp-${id}-soft`} filterUnits="userSpaceOnUse" x={vx} y={vy} width={vw + (tight ? 30 : 44)} height={vh + 20}>
          <feGaussianBlur stdDeviation="1.500" />
        </filter>
        <clipPath id={`pp-${id}-edge`}>
          <path data-p="edge" />
        </clipPath>
      </defs>
      <g filter={`url(#pp-${id}-soft)`} opacity=".2" fill={INK}>
        <path data-p="cast" d={box(-g.W / 2, -D, g.W, D)} />
        <path data-p="under" d={box(-g.W / 2 - 2, 0, g.W + 6, D + 5)} />
      </g>
      <Sheet p={{ id: "base", cut: box(-g.W / 2, 0, g.W, D), fill: card.base, thick: 4, edge: card.rim, art: <Fold id={id} W={g.W} /> }} />
      <g clipPath={`url(#pp-${id}-edge)`}>
        <g data-p="shades" filter={`url(#pp-${id}-soft)`} opacity=".3" fill={INK}>
          {scene.parts.map((p) => p.casts && <path key={p.id} data-s={p.id} d={p.cut} fillRule={p.holes ? "evenodd" : undefined} />)}
        </g>
      </g>
      <g data-p="model">
        {scene.parts.map((p) =>
          p.id === "wall" ? (
            <Sheet key="wall" p={{ ...p, art: <>{p.art}<path d={p.cut} fill={`url(#pp-${id}-fold)`} /></> }} />
          ) : p.id === "thread" ? (
            <path key="thread" data-p="thread" fill="none" stroke="#b3164f" strokeWidth="2.600" strokeLinecap="round" strokeLinejoin="round" />
          ) : (
            <Sheet key={p.id} p={p} />
          )
        )}
      </g>
      <Sheet
        p={{
          id: "cover",
          cut: box(-g.W / 2, -D, g.W, D, 2),
          fill: `url(#pp-${id}-cloth)`,
          thick: 4,
          edge: card.rim,
          art: <path d={box(-g.W / 2 + 3, -D + 3, g.W - 6, D - 6)} fill="none" stroke={PAPER} strokeWidth="1.600" strokeDasharray="5 4" />,
        }}
      />
    </svg>
  );
  // Without movement only Xeno has a second picture to show. The others are pictures and nothing to press.
  const still = reduce && scene.stops.length < 2;
  return (
    <div ref={room} className="h-full w-full">
      {still ? (
        <div ref={ref} className="pp-card">
          {picture}
        </div>
      ) : (
        <button
          ref={ref}
          type="button"
          className="pp-card"
          style={{ "--press": reduce ? "0px" : "2px" } as CSSProperties}
          aria-label={`${name}: ${more && card.next ? card.next : "play the picture again"}`}
          onClick={(e) => {
            // detail 0: the keyboard, which never turns the card.
            if (!down.current?.far || e.detail === 0) press();
            down.current = null;
          }}
          onPointerDown={(e) => (down.current = { x: e.clientX, far: false })}
          onPointerMove={(e) => face(e)}
          onPointerUp={(e) => e.pointerType !== "mouse" && face(e, true)}
          onPointerLeave={(e) => {
            // A finger leaves before its click comes, and the click still has to know.
            if (e.pointerType === "mouse") down.current = null;
            face(e, true);
          }}
          onPointerCancel={(e) => {
            down.current = null;
            face(e, true);
          }}
        >
          {picture}
        </button>
      )}
    </div>
  );
}
