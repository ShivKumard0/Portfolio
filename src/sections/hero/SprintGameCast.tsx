import { memo, useEffect, useRef, useState, type ReactNode } from "react";
import { animate, motion, useAnimationControls, useMotionValue, useReducedMotion, type MotionValue } from "framer-motion";
import { CAST, LOOM, OBJ, SKIN, TONES, type Mood, type Who } from "./SprintGameData";

/*
 * The five at the table, and their hands. Each is drawn in a box of 160 by 176: the middle at x 80, the edge of
 * the table at y 176. The lamp is at the upper left. Paths and gradients only, no filters.
 *
 * Hair, hat, glasses, earrings and face are one head. Nothing in it moves by itself but eyes, lids, brows and mouth,
 * so nothing can slide over the face.
 */

const INK = OBJ.ink;
const PAPER = OBJ.paper;
const DARK_LINE = "#7A594A";
const SILVER_LINE = "#8D867F";
const BLACK = "#2B2624";
const round = { strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
const line = { fill: "none", ...round };

const FACE: Record<Who, string> = {
  ceo: "M43 60 C43 32 58 22 80 22 C102 22 117 32 117 60 C117 78 115 92 106 104 C98 114 90 118 80 118 C70 118 62 114 54 104 C45 92 43 78 43 60Z",
  sales: "M44 60 C44 32 60 24 80 24 C100 24 116 32 116 60 C116 80 112 93 102 105 C94 114 88 118 80 118 C72 118 66 114 58 105 C48 93 44 80 44 60Z",
  brand: "M46 62 C46 36 60 26 80 26 C100 26 114 36 114 62 C114 80 109 93 99 105 C92 113 87 117 80 117 C73 117 68 113 61 105 C51 93 46 80 46 62Z",
  eng: "M46 62 C46 36 60 26 80 26 C100 26 114 36 114 62 C114 79 111 93 101 105 C94 113 88 117 80 117 C72 117 66 113 59 105 C49 93 46 79 46 62Z",
  user: "M46 64 C46 38 60 28 80 28 C100 28 114 38 114 64 C114 80 110 94 100 105 C93 113 88 117 80 117 C72 117 67 113 60 105 C50 94 46 80 46 64Z",
};

/** The shade under the mouth: along the jaw, the fourth and fifth curves of the face, and back across the chin. */
const jaw = (who: Who) => {
  const c = FACE[who].split(" C"), from = c[3].split(" ").slice(-2).join(" ");
  return `M${from} C${c[4]} C${c[5]} C66 117 94 117 ${from}Z`;
};

const LINEAR: [id: string, to: [number, number], ...stops: [number, string][]][] = [
  ["suit", [1, 0.3], [0, "#4A5C93"], [0.35, "#2F3D6B"], [1, "#1C2647"]],
  ["silver", [1, 0.4], [0, "#F0ECE6"], [0.5, "#BDB6AE"], [1, "#837C76"]],
  ["dark", [1, 0.4], [0, "#5B4034"], [0.4, "#33221B"], [1, "#1C120E"]],
  ["navy", [1, 0.3], [0, "#4A5490"], [0.4, "#272F5C"], [1, "#151A38"]],
  ["brass", [1, 0.6], [0, "#FBE7A8"], [0.45, "#CF9C36"], [1, "#A97A2C"]],
  ["cup", [1, 0], [0, "#FFFDF7"], [0.6, "#EDE2CE"], [1, "#BFAF94"]],
  ["paper", [0.2, 1], [0, "#FFFDF6"], [1, "#F3E9D5"]],
  ["sky", [0, 1], [0, "#3E7FCB"], [1, "#BFE0FA"]],
];

/** Every gradient the board is painted with, once. Few kinds and hardly a clip: those are what the first frame pays for. */
export const Paints = memo(function Paints() {
  return (
    <svg width="0" height="0" className="absolute" aria-hidden>
      <defs>
        {LINEAR.map(([id, [x2, y2], ...stops]) => (
          <linearGradient key={id} id={`sg-${id}`} x2={x2} y2={y2}>
            {stops.map(([at, c]) => <stop key={at} offset={at} stopColor={c} />)}
          </linearGradient>
        ))}
        {CAST.map(({ id: k }) => {
          const s = SKIN[k], t = TONES[k];
          const three = (a: string, b: string, c: string, at: number) => (
            <><stop stopColor={a} /><stop offset={at} stopColor={b} /><stop offset="1" stopColor={c} /></>
          );
          return [
            <radialGradient key={`k${k}`} id={`sg-skin-${k}`} cx=".34" cy=".3" r=".85">{three(s.l, s.b, s.s, 0.45)}</radialGradient>,
            <linearGradient key={`h${k}`} id={`sg-shade-${k}`}><stop offset=".55" stopColor={s.s} stopOpacity="0" /><stop offset="1" stopColor={s.d} stopOpacity=".55" /></linearGradient>,
            <linearGradient key={`n${k}`} id={`sg-neck-${k}`} x2="0" y2="1">{three(s.d, s.s, s.b, 0.55)}</linearGradient>,
            <linearGradient key={`c${k}`} id={`sg-cloth-${k}`} x2="1" y2=".35">{three(t.light, t.main, t.edge, 0.3)}</linearGradient>,
            <linearGradient key={`f${k}`} id={`sg-front-${k}`} x2="0" y2="1">{three(t.light, t.main, t.main, 0.16)}</linearGradient>,
            <linearGradient key={`t${k}`} id={`sg-top-${k}`} x2="0" y2="1"><stop stopColor={t.main} /><stop offset="1" stopColor={t.light} /></linearGradient>,
            <linearGradient key={`s${k}`} id={`sg-stud-${k}`}>{three(t.light, t.main, t.edge, 0.35)}</linearGradient>,
          ];
        })}
      </defs>
    </svg>
  );
});

// ── Faces ────────────────────────────────────────────────────

type Mouth = "laugh" | "grin" | "smile" | "flat" | "smirk" | "worry" | "sad";
interface Look {
  m: Mouth;
  /** How far the eyes are open, and how far the lids hang. */
  open?: number; lid?: number;
  /** The lower lid comes up with a smile. */
  low?: number;
  /** Brows: height, one side by itself, and tilt. Above 0 the inner ends go down, as in anger. */
  b?: number; bl?: number; br?: number; t?: number;
}
const LOOKS = {
  flat: { open: 0.9, lid: 0.14, m: "flat" },
  hope: { open: 1.08, b: -5.5, t: -9, m: "smile" },
  happy: { b: -3, t: -3, m: "smile", low: 1.2 },
  grin: { b: -3, t: -4, m: "grin", low: 1.6 },
  laugh: { b: -5, t: -5, m: "laugh", open: 0.86, low: 2.4 },
  cross: { open: 0.82, b: 3.4, t: 13, m: "flat" },
  sly: { bl: 1, br: -5, t: -2, open: 0.84, lid: 0.1, m: "grin", low: 1 },
  aloof: { open: 0.8, lid: 0.34, bl: 1.5, br: -1.5, t: 4, m: "smirk" },
  worried: { b: -3, t: -15, m: "worry" },
  sad: { b: -1, t: -17, m: "sad" },
  tired: { open: 0.95, lid: 0.34, b: 1, t: -5, m: "flat" },
  wide: { open: 1.25, b: -5, t: -7, m: "flat" },
} satisfies Record<string, Look>;

type Prop = "plane" | "book" | "ring" | "point" | "mute" | "fold" | "shut" | "off" | "cup";
interface Pose {
  look: Look;
  prop?: Prop;
  /** Looks here, whatever is going on. 0 0 is you. */
  at?: [number, number];
}
const pose = (look: keyof typeof LOOKS, prop?: Prop, at?: [number, number]): Pose => ({ look: LOOKS[look], prop, at });
const POSES: Record<Who, Record<Mood, Pose>> = {
  ceo: {
    flat: pose("flat"), worried: pose("flat"), shock: pose("flat"), hope: pose("hope"),
    happy: pose("laugh", "plane"), thrilled: pose("laugh", "plane"), cross: pose("cross", "book", [0, 0]),
  },
  // Sales never stops smiling. A hand over the microphone is as bad as it gets.
  sales: {
    flat: pose("happy"), worried: pose("happy"), shock: pose("happy"), hope: pose("hope"),
    happy: pose("laugh", "ring"), thrilled: pose("laugh", "ring"), cross: pose("sly", "mute", [3.4, 1]),
  },
  brand: {
    flat: pose("flat"), worried: pose("flat"), shock: pose("flat"), hope: pose("hope"),
    happy: pose("grin"), thrilled: pose("laugh"), cross: pose("aloof", "fold", [-2.5, 1]),
  },
  eng: {
    flat: pose("tired"), worried: pose("tired"), hope: pose("hope"),
    happy: pose("grin", "off"), thrilled: pose("laugh", "off"), cross: pose("tired", "shut"), shock: pose("wide", "cup"),
  },
  user: {
    flat: pose("worried"), worried: pose("worried"), shock: pose("worried"), hope: pose("hope"),
    happy: pose("grin"), thrilled: pose("laugh"), cross: pose("sad"),
  },
};

const EYE_Y = 69;
const GAP = 17.5;
const SIDES = [-1, 1] as const;
const lids = (x: number, top: number) => `C${x - 7} ${EYE_Y + top} ${x + 5} ${EYE_Y + top - 1} ${x + 10.5} ${EYE_Y}`;

/** Both eyes. The irises are one group, moved by whoever holds `iris`. */
function Eyes({ who, f, iris, blink, lash }: { who: Who; f: Look; iris: (n: SVGGElement | null) => void; blink: number; lash?: boolean }) {
  const s = SKIN[who];
  const top = -8.2 * (f.open ?? 1), bot = 5.4 * (f.open ?? 1) - (f.low ?? 0);
  const lid = f.lid ?? 0;
  // The edge of the lid: above the eye when it is wide awake.
  const hang = lid ? EYE_Y - 7 + lid * 13 : EYE_Y - 15;
  const each = (draw: (x: number) => string) => SIDES.map((side) => draw(80 + side * GAP)).join("");
  const shape = each((x) => `M${x - 10.5} ${EYE_Y + 1} ${lids(x, top)} C${x + 6} ${EYE_Y + bot + 1} ${x - 5} ${EYE_Y + bot + 1.4} ${x - 10.5} ${EYE_Y + 1}Z`);
  const dots = (dx: number, dy: number) => each((x) => `M${x + dx} ${EYE_Y + dy}h0`);
  return (
    <>
      <clipPath id={`sg-eye-${who}`}><path d={shape} /></clipPath>
      <path d={shape} fill="#FFFAF2" />
      <g clipPath={`url(#sg-eye-${who})`} {...line}>
        <g ref={iris} className="sg-iris">
          <path d={dots(0, -0.5)} stroke="#5A3420" strokeWidth="10.8" />
          <path d={dots(0, -0.5)} stroke="#120A07" strokeWidth="5.8" />
          <path d={dots(-1.8, -2.6)} stroke="#fff" strokeWidth="3" />
        </g>
        <path d={each((x) => `M${x - 12} ${EYE_Y - 12}h24V${EYE_Y - 4.6 + top * 0.15}h-24Z`)} fill={s.d} opacity=".28" />
        <g className="sg-move" style={{ transform: `translateY(${hang}px)` }}>
          <g className="sg-blink" style={{ animationDelay: `${blink}s`, ["--sg-shut" as string]: `${EYE_Y + bot - 1 - hang}px` }}>
            <path d={each((x) => `M${x - 12} -34h24V0Q${x} 2.5 ${x - 12} 0Z`)} fill={s.b} />
            <path d={each((x) => `M${x - 12} 0Q${x} 2.5 ${x + 12} 0`)} stroke={s.d} strokeWidth="2.2" />
          </g>
        </g>
      </g>
      <path d={each((x) => `M${x - 10.5} ${EYE_Y + 1} ${lids(x, top)}`)} stroke={INK} strokeWidth={lid ? 1.4 : 2.4} {...line} />
      <path d={each((x) => `M${x - 8} ${EYE_Y + top * 0.95 - 2.5}Q${x} ${EYE_Y + top - 5} ${x + 8} ${EYE_Y + top * 0.95 - 3}`)} stroke={s.s} strokeWidth="1.3" {...line} />
      {lash && <path d={SIDES.map((q) => `M${80 + q * 27.5} ${EYE_Y}l${q * 4} -3.4M${80 + q * 25} ${EYE_Y - 3}l${q * 3.4} -4`).join("")} stroke={INK} strokeWidth="1.8" {...line} />}
    </>
  );
}

function MouthShape({ m, who }: { m: Mouth; who: Who }) {
  const s = SKIN[who];
  const dark = "#4A1512";
  switch (m) {
    case "laugh":
      return (
        <>
          <path d="M-15 -5 C-7 -2.5 7 -2.5 15 -5 C14 6 8 12 0 12 C-8 12 -14 6 -15 -5Z" fill={dark} />
          <path d="M-13 -4 C-6 -2 6 -2 13 -4 L12 .6 C5 2 -5 2 -12 .6Z" fill="#fff" />
          <path d="M-8 9 C-4 4.5 4 4.5 8 9 C4 12.6 -4 12.6 -8 9Z" fill="#D9584E" />
        </>
      );
    case "grin":
      return (
        <>
          <path d="M-15 -4 C-7 0 7 0 15 -5 C12 6 6 8.5 -1 8.5 C-8 8.5 -13 5 -15 -4Z" fill={dark} />
          <path d="M-13.4 -2.8 C-6 1 7 1 13.4 -3.6 C10.6 4.6 5 6.4 -1 6.4 C-7 6.4 -11.4 4 -13.4 -2.8Z" fill="#fff" />
        </>
      );
    case "smile":
      return (
        <>
          <path d="M-11 -2 C-5 5 5 5 11 -2.6" stroke={s.lip} strokeWidth="3.2" {...line} />
          <path d="M-13 -3.4 l2 1.6 M13 -4 l-2 1.6" stroke={s.d} strokeWidth="1.6" {...line} />
        </>
      );
    case "smirk":
      return (
        <>
          <path d="M-9 1.5 C-3 -2 3 -2.2 9 -1.6 C5 3 -4 4 -9 1.5Z" fill={s.lip} />
          <path d="M-9.4 1.6 C-3 1.4 3 .8 9.6 -2" stroke={s.d} strokeWidth="1.5" {...line} />
        </>
      );
    case "flat":
      return (
        <>
          <path d="M-9 0 C-4 -2.4 -1 -1 0 -.6 C1 -1 4 -2.4 9 0 C4 1.6 -4 1.6 -9 0Z" fill={s.lip} />
          <path d="M-9 0 H9" stroke={s.d} strokeWidth="1.5" {...line} />
          <path d="M-5 5 Q0 6.4 5 5" stroke={s.s} strokeWidth="1.6" {...line} />
        </>
      );
    default:
      return <path d={m === "worry" ? "M-10 3 C-6 -3 -3 -2 0 1 C3 4 6 3 10 -1" : "M-10 4.5 C-5 -2.5 5 -2.5 10 4.5"} stroke={s.d} strokeWidth="3" {...line} />;
  }
}

function Brow({ x, side, up, tilt, color, w }: { x: number; side: 1 | -1; up: number; tilt: number; color: string; w: number }) {
  return (
    <g className="sg-brow" style={{ transform: `translate(${x}px, ${EYE_Y - 14.5 + up}px) rotate(${-side * tilt}deg)` }}>
      <path
        d={`M${side * 10} 1.5 C${side * 4} ${-w} ${-side * 4} ${-w - 0.6} ${-side * 10} -.6 C${-side * 4} ${w * 0.25} ${side * 4} ${w * 0.2} ${side * 10} 1.5Z`}
        fill={color} stroke={color} strokeWidth="1.2" strokeLinejoin="round"
      />
    </g>
  );
}

interface HeadProps {
  who: Who; f: Look; blink: number;
  iris: (n: SVGGElement | null) => void;
  /** Under the hair. It keeps inside the face by itself. */
  top?: ReactNode;
  /** Between the nose and the mouth. */
  mid?: ReactNode;
  ears?: boolean; lash?: boolean;
  mouthY?: number; brow?: string; browW?: number;
}

function Head({ who, f, blink, iris, top, mid, ears = true, lash, mouthY = 102, brow = INK, browW = 3.6 }: HeadProps) {
  const s = SKIN[who];
  return (
    <>
      {ears && (
        <>
          <path d="M50 60 C36 55 34 68 38 78 C40 83 45 84 50 80Z" fill={s.b} />
          <path d="M42 66 C39 66 40 74 43 76" stroke={s.s} strokeWidth="1.8" {...line} />
          <path d="M110 60 C124 55 126 68 122 78 C120 83 115 84 110 80Z" fill={s.s} />
        </>
      )}
      <path d={FACE[who]} fill={`url(#sg-skin-${who})`} />
      <path d={FACE[who]} fill={`url(#sg-shade-${who})`} />
      {top}
      <path d="M48 88a9 6.5 0 1 1 18 0a9 6.5 0 1 1 -18 0Z M94 88a9 6.5 0 1 1 18 0a9 6.5 0 1 1 -18 0Z" fill="#C8452F" opacity=".11" />
      <path d={jaw(who)} fill={s.d} opacity=".16" />
      <Eyes who={who} f={f} iris={iris} blink={blink} lash={lash} />
      <path d="M84 68 C86 78 91 84 89 89 C87 92.5 83 92 80 92.6 C77 92 73 92.6 71.4 89" stroke={s.s} strokeWidth="2.4" {...line} />
      <path d="M84 70 C86 78 91 84 89 89 C87 91 84 90 84 84Z" fill={s.s} opacity=".6" />
      <ellipse cx="78" cy="85" rx="2.8" ry="3.4" fill={s.l} opacity=".9" />
      {mid}
      <g transform={`translate(80 ${mouthY})`}><MouthShape m={f.m} who={who} /></g>
      <Brow x={80 - GAP} side={-1} up={f.bl ?? f.b ?? 0} tilt={f.t ?? 0} color={brow} w={browW} />
      <Brow x={80 + GAP} side={1} up={f.br ?? f.b ?? 0} tilt={f.t ?? 0} color={brow} w={browW} />
    </>
  );
}

// ── Hands, and what is in them ───────────────────────────────

const KNUCKLES = [-7.2, -2.4, 2.4, 7.2].map((x) => `M${x - 2.7} -8.3a2.7 2.7 0 0 1 5.4 0v5.1a2.7 2.7 0 0 1 -5.4 0Z`).join("");

/** From the knuckles to the tips, a little apart, and the thumb. */
const FINGERS = "M-6.6 -2L-9.2 -12.4M-2.3 -3L-3.1 -16.8M2.3 -3L2.9 -16.4M6.5 -2L8.4 -12M6.5 7C10.5 5 12.6 1.4 14 -2.6";

/** A hand, seen from the back: closed, with one finger out, or open. The fingers go up. */
export function Hand({ who, x = 0, y = 0, s = 1, turn = 0, how }: { who: Who; x?: number; y?: number; s?: number; turn?: number; how?: "point" | "open" }) {
  const k = SKIN[who];
  const edge = { fill: k.l, stroke: k.s, strokeWidth: 0.9 };
  const at = `translate(${x} ${y}) rotate(${turn}) scale(${s})`;
  const fingers = (d: string) => (
    <>
      <path d={d} stroke={k.s} strokeWidth="6.2" {...line} />
      <path d={d} stroke={k.l} strokeWidth="4.5" {...line} />
    </>
  );
  if (how === "open")
    return (
      <g transform={at}>
        <path d="M-8.8 -3C-9.6 4 -8.4 9 -6 12H6C9 8 9.4 3 8.6 -3Z" fill={k.b} stroke={k.s} strokeWidth="1.8" />
        {fingers(FINGERS)}
        <path d="M-8.8 -1.4C-5 -4.6 5 -4.6 8.6 -1.4C9.3 4 8.6 8.6 6 12H-6C-8.4 8.6 -9.4 4 -8.8 -1.4Z" fill={k.b} />
        <path d="M-4.6 1.4L-4 6M-.2 .6V5.6M4.2 1.4L3.8 6" stroke={k.s} strokeWidth="1" opacity=".7" {...line} />
      </g>
    );
  return (
    <g transform={at}>
      {how && fingers("M-5 -6V-20")}
      <path d="M-10 -6 C-10 -11 9 -12 10 -6 C12 2 11 9 6 11 H-6 C-11 9 -12 2 -10 -6Z" fill={k.b} />
      <path d={KNUCKLES} {...edge} />
      <path d="M-9 4 C-3 0 4 1 5 4 C5 7 -3 8 -8 8Z" {...edge} />
    </g>
  );
}

/** A sleeve with its darker edge. */
const Sleeve = ({ d, fill, edge, w }: { d: string; fill: string; edge?: string; w: number }) => (
  <>
    {edge && <path d={d} stroke={edge} strokeWidth={w + 2.5} {...line} />}
    <path d={d} stroke={fill} strokeWidth={w} {...line} />
  </>
);

/** The end of a sleeve, across the wrist. */
const Cuff = ({ d, fill = PAPER, edge }: { d: string; fill?: string; edge: string }) => (
  <>
    <path d={d} stroke={edge} strokeWidth="8.6" fill="none" />
    <path d={d} stroke={fill} strokeWidth="6.4" fill="none" />
  </>
);

/** Comes up from behind the table, and sinks behind it again. `drop` is how far that is. */
const Rise = ({ on, drop, children }: { on: boolean; drop: number; children: ReactNode }) => (
  <g className={`sg-prop ${on ? "sg-on" : ""}`} style={{ ["--sg-drop" as string]: `${drop}px` }}>{children}</g>
);

const Fades = ({ on, children }: { on: boolean; children: ReactNode }) => <g className="sg-fade" style={{ opacity: on ? 1 : 0 }}>{children}</g>;

const ToyPlane = ({ at }: { at: string }) => (
  <g transform={at}>
    <path d="M-6 2 L8 15 H15 L8 1Z" fill="#B23F29" />
    <path d="M-27 -3 L-33 -15 H-26 L-17 -5Z" fill="url(#sg-cloth-ceo)" />
    <path d="M-30 -2 C-24 -8 12 -9 22 -6 C30 -4 31 1 26 3 C14 7 -18 6 -30 -2Z" fill={PAPER} />
    <path d="M-30 -2 C-18 2 14 3 29 -1 C29 2 27 3 26 3 C14 7 -18 6 -30 -2Z" fill="#D5C8B2" />
    <path d="M-4 1 L-16 15 H-8 L10 1Z" fill="url(#sg-cloth-ceo)" />
    <path d="M21 -5 C25 -4.6 27 -3 28 -1.6 L21 -1.6Z" fill="#2C3566" />
    <path d="M-14 -3.2h0m6 0h0m6 0h0m6 0h0m6 0h0" stroke={TONES.brand.main} strokeWidth="2.7" {...line} />
  </g>
);

const Parcel = ({ at }: { at: string }) => (
  <g transform={at}>
    <rect x="-22" y="-16" width="44" height="36" rx="2.5" fill={LOOM.indigo} />
    <path d="M-22 2 L-15 -7 L-8 2 L-15 11Z M8 2 L15 -7 L22 2 L15 11Z" fill={LOOM.turmeric} />
    <path d="M-18.5 2 L-15 -2.6 L-11.5 2 L-15 6.6Z M11.5 2 L15 -2.6 L18.5 2 L15 6.6Z" fill={LOOM.lac} />
    <rect x="-3.5" y="-16" width="7" height="36" fill={PAPER} />
    <path d="M0 -16 C-4 -26 -14 -26 -12 -19 C-11 -16 -4 -16 0 -16 C4 -26 14 -26 12 -19 C11 -16 4 -16 0 -16Z" fill={PAPER} stroke={OBJ.paperEdge} />
  </g>
);

const Neck = ({ who }: { who: Who }) => <path d="M64 104 V134 C70 142 90 142 96 134 V104Z" fill={`url(#sg-neck-${who})`} />;

/** The dark inside of a round neckline, so no light comes between the neck and the cloth. */
const Inside = ({ who }: { who: Who }) => <path d="M57 139 C62 131 98 131 103 139 C96 150 64 150 57 139Z" fill={TONES[who].edge} />;

// ── The five ─────────────────────────────────────────────────

interface FigureProps {
  who: Who; f: Look; prop?: Prop; blink: number; crying: boolean; parcel: boolean;
  /** Five at a narrow table: elbows in. */
  tight: boolean;
  /** What turns with the head, and what moves with the gaze. */
  turns: (n: SVGGElement | null) => void; turnsToo: (n: SVGGElement | null) => void; iris: (n: SVGGElement | null) => void;
}

function Figure({ who, f, prop, blink, crying, parcel, tight, turns, turnsToo, iris }: FigureProps) {
  const t = TONES[who];
  const cloth = `url(#sg-cloth-${who})`;
  const face = { who, f, blink, iris };
  switch (who) {
    case "ceo": {
      const plane = prop === "plane";
      const inwards = tight ? "translate(9 6)" : undefined;
      return (
        <>
          <Rise on={plane} drop={104}>
            <g transform={inwards}>
              <Sleeve d="M40 200 V170 C14 158 8 128 17 92" fill="url(#sg-suit)" w={25} />
              <path d="M10.5 92 L26 95" stroke={PAPER} strokeWidth="7" />
            </g>
          </Rise>
          <g transform="translate(0 -9)">
            <path d="M12 200 C12 156 30 146 58 138 H102 C130 146 148 156 148 200Z" fill="url(#sg-suit)" />
            <path d="M60 136 L80 176 L100 136Z" fill={PAPER} />
            <path d="M80 176 L100 136 L92 136 L80 158Z" fill="#DED2BE" />
            {/* One pillow, straight from seat 2A: round the back of the neck, and open in front. */}
            <Rise on={plane} drop={78}>
              <path d="M32 130 C25 100 50 95 80 95 C110 95 135 100 128 130 C118 142 42 142 32 130Z" fill={t.edge} />
              <path d="M36 112 C40 102 56 100 80 100 C104 100 120 102 124 112" stroke={t.main} strokeWidth="3" {...line} />
            </Rise>
            <Neck who={who} />
            <path d="M75 146 H85 L83 154 L88 180 H72 L77 154Z" fill={cloth} />
            <path d="M54 138 L42 156 L60 166 L72 200 H30 C34 176 40 150 54 138Z M106 138 L118 156 L100 166 L88 200 H130 C126 176 120 150 106 138Z" fill="#3B4B7E" />
            <path d="M42 156 L60 166 L72 200 M118 156 L100 166 L88 200" stroke="#1C2647" strokeWidth="1.4" fill="none" />
            <Rise on={plane} drop={78}>
              <path d="M31 128 C27 112 36 101 48 103 C55 105 56 113 60 121 C64 128 70 131 75 134 C80 139 78 150 70 153 C52 160 35 149 31 128Z M129 128 C133 112 124 101 112 103 C105 105 104 113 100 121 C96 128 90 131 85 134 C80 139 82 150 90 153 C108 160 125 149 129 128Z" fill={cloth} />
              <path d="M38 116 C36 134 50 147 68 146 M122 116 C124 134 110 147 92 146" stroke={t.edge} strokeWidth="1.5" strokeDasharray="3 2.4" fill="none" />
              <path d="M37 113 C39 108 43 106 47 107" stroke="#fff" strokeOpacity=".4" strokeWidth="2.4" {...line} />
            </Rise>
          </g>
          <g ref={turns} className="sg-turn">
            <Head
              {...face} brow={SILVER_LINE} browW={5} mouthY={104}
              top={<path d="M45 50 C62 42 98 42 115 50 V34 H45Z" fill="#74422A" opacity=".25" />}
              mid={<path d="M62 97 C68 91.5 76 92 80 94.4 C84 92 92 91.5 98 97 C92 99.4 85 99.4 80 97.4 C75 99.4 68 99.4 62 97Z" fill="url(#sg-silver)" stroke={SILVER_LINE} strokeWidth=".8" />}
            />
            <path d="M42 62 C36 40 42 16 66 11 C84 4 110 8 117 24 C123 36 121 50 118 62 C116 52 113 45 108 40 C92 44 72 40 62 32 C56 38 47 46 42 62Z" fill="url(#sg-silver)" />
            <path d="M62 31 C66 22 78 16 92 15 M70 35 C78 26 92 22 106 24 M50 44 C50 32 54 24 62 18 M112 42 C114 36 113 30 109 26" stroke={SILVER_LINE} strokeWidth="1.5" {...line} />
            <path d="M58 20 C64 14 76 11 86 12" stroke="#fff" strokeWidth="2.4" opacity=".8" {...line} />
          </g>
          {/* The plane reaches past the end of the table, so it is cut off at the edge by itself. */}
          <clipPath id="sg-edge"><path d="M-60 -60H220V176H-60Z" /></clipPath>
          <g clipPath="url(#sg-edge)">
            <Rise on={plane} drop={142}>
              <g transform={inwards}>
                <ToyPlane at={tight ? "translate(20 54) rotate(-29) scale(.8)" : "translate(16 51) rotate(-29) scale(.96)"} />
                <Hand who={who} x={18} y={77} s={1.05} turn={8} />
              </g>
            </Rise>
          </g>
          {/* He is writing this down, in front of his own tie. */}
          <Rise on={prop === "book"} drop={72}>
            <Sleeve d="M21 214 L23 190 C27 172 44 165 60 158" fill="url(#sg-suit)" edge="#141B36" w={20} />
            <Cuff d="M56.5 149 L62.5 167" edge="#141B36" />
            <g transform="translate(91 142) rotate(-5)">
              <rect x="-17" y="-22" width="34" height="42" rx="3" fill="#8E2413" />
              <rect x="-14" y="-20" width="30" height="38" rx="1.5" fill={PAPER} />
              <path d="M-9 -12 H11 M-9 -5 H11 M-9 2 H4" stroke={INK} strokeWidth="2.2" {...line} />
              <path d="M-11 -24 v6 m6 -6 v6 m6 -6 v6 m6 -6 v6 m6 -6 v6" stroke="#9C6C1C" strokeWidth="2" />
            </g>
            <Hand who={who} x={73} y={152} s={0.95} turn={68} />
            <g className={prop === "book" ? "sg-write" : ""}>
              <Sleeve d="M138 214 L137 190 C135 174 131 164 124 156" fill="#26315C" edge="#141B36" w={20} />
              <Cuff d="M115 161 L131 149.5" edge="#141B36" />
              <path d="M98 148 L116 124" stroke="url(#sg-brass)" strokeWidth="5" strokeLinecap="round" />
              <Hand who={who} x={115} y={142} s={0.95} turn={-34} />
            </g>
          </Rise>
        </>
      );
    }
    case "sales":
      return (
        <>
          <g transform="translate(0 -9)">
            <path d="M14 200 C14 158 32 148 60 140 H100 C128 148 146 158 146 200Z" fill={cloth} />
            <Inside who={who} />
            <Neck who={who} />
            <path d="M62 134 L80 158 L66 168 L52 142Z M98 134 L80 158 L94 168 L108 142Z" fill="#FFE2A0" stroke={t.edge} strokeWidth="1.2" />
            <path d="M80 158 V200" stroke={t.edge} strokeWidth="1.6" />
            <path d="M56 144 C60 168 70 182 80 190 C90 182 100 168 104 144" stroke={TONES.brand.edge} strokeWidth="4.5" fill="none" />
          </g>
          <g ref={turns} className="sg-turn">
            <Head {...face} browW={4.4} top={<path d="M46 48 C62 40 98 40 114 48 V32 H46Z" fill="#82502F" opacity=".25" />} />
            <path d="M43 64 C34 40 42 14 70 12 C92 2 122 14 119 42 C119 52 118 58 116 64 C114 54 112 46 106 40 C98 36 88 34 78 36 C66 38 52 40 43 64Z" fill="url(#sg-dark)" />
            <path d="M58 33 C64 20 86 12 106 20 M70 35 C80 26 96 24 110 32 M48 46 C48 32 54 24 62 20" stroke={DARK_LINE} strokeWidth="1.7" {...line} />
            <path d="M40 62 C33 24 54 7 80 7 C106 7 127 24 120 62" stroke={BLACK} strokeWidth="4.5" fill="none" />
            <path d="M42 42 C45 22 62 10 80 10" stroke="#77695F" strokeWidth="1.6" fill="none" />
            <rect x="33" y="58" width="13" height="25" rx="6.5" fill={BLACK} />
            <rect x="35" y="61" width="4" height="18" rx="2" fill="#77695F" />
            <path d="M39 82 C40 98 52 106 63 105" stroke={BLACK} strokeWidth="3.2" fill="none" />
            <ellipse cx="65" cy="104.6" rx="5" ry="3.6" fill={BLACK} />
          </g>
          {/* One finger on the button of the bell. */}
          <Rise on={prop === "ring"} drop={92}>
            <Sleeve d="M49 214 C50 182 50 156 42 139" fill={t.main} edge={t.edge} w={20.5} />
            <Cuff d="M29.5 139 L48 128.5" fill="#FFE2A0" edge={t.edge} />
            <Hand who={who} x={28} y={138} turn={-144} how="point" />
          </Rise>
          {/* No room for a bell: "one more thing". */}
          <Rise on={prop === "point"} drop={96}>
            <Sleeve d="M36 214 V184 C35 168 32 160 32 152" fill={cloth} edge={t.edge} w={20} />
            <Hand who={who} x={31} y={138} s={1.05} turn={-5} how="point" />
            <Cuff d="M22 151 L42 150" fill="#FFE2A0" edge={t.edge} />
          </Rise>
          <Rise on={prop === "mute"} drop={92}>
            <Sleeve d="M24 214 V186 C22 160 28 144 41 131" fill={cloth} edge={t.edge} w={20} />
            <Hand who={who} x={53.5} y={116.5} s={1.05} turn={34} how="open" />
            <Cuff d="M34.5 123 L49 137" fill="#FFE2A0" edge={t.edge} />
          </Rise>
        </>
      );
    case "brand": {
      const fold = prop === "fold";
      // If she can't have it, the whole head turns away: cap, glasses and hair with it.
      const away = { transform: fold ? "translate(3px, 0) rotate(5deg)" : "none", transformOrigin: "80px 128px" };
      return (
        <>
          <g ref={turnsToo} className="sg-turn">
            <g className="sg-move" style={away}>
              <path d="M44 52 C34 96 36 132 42 142 C60 150 100 150 118 142 C124 132 126 96 116 52Z" fill="url(#sg-navy)" />
            </g>
          </g>
          <g transform="translate(0 -9)">
            <path d="M16 200 C16 158 34 149 62 142 H98 C126 149 144 158 144 200Z" fill={cloth} />
            <Neck who={who} />
            <path d="M60 126 C68 132 92 132 100 126 L102 146 C92 154 68 154 58 146Z" fill={cloth} />
            <path d="M60 132 C70 138 90 138 101 132 M59 139 C70 146 90 146 102 139" stroke={t.edge} strokeWidth="1.4" fill="none" opacity=".7" />
          </g>
          <g ref={turns} className="sg-turn">
            <g className="sg-move" style={away}>
              <Head {...face} ears={false} lash brow="#1B2047" browW={2.8} mouthY={104} />
              <path d="M45 68 C42 40 54 26 80 25 C106 26 118 40 115 68 C117 90 116 110 113 122 C109 110 111 92 110 78 C108 62 104 48 92 40 C80 50 60 54 51 60 C49 78 50 108 46 122 C43 108 43 88 45 68Z" fill="url(#sg-navy)" />
              <path d="M90 41 C80 50 64 54 52 58" stroke="#4A5490" strokeWidth="1.5" fill="none" />
              <circle cx="47.5" cy="104" r="3.6" fill="url(#sg-brass)" />
              <circle cx="112.5" cy="104" r="3.6" fill="url(#sg-brass)" />
              <g fill="#FFFDF5" fillOpacity=".16" stroke={BLACK} strokeWidth="3">
                <circle cx="62.5" cy="71" r="14" />
                <circle cx="97.5" cy="71" r="14" />
                <path d="M76.4 69 Q80 66 83.6 69 M48.6 68 L45 66 M111.4 68 L115 66" fill="none" />
                <path d="M53 66 A11 11 0 0 1 60 60.4 M88 66 A11 11 0 0 1 95 60.4" stroke="#fff" strokeWidth="2" strokeOpacity=".75" fill="none" />
              </g>
              {/* The cap: its band on the hairline, above the brows, and the crown to one side. */}
              <path d="M43 41 C48 31 66 27 84 27 C100 27 114 32 118 41 C118 45 114 46 110 44 C92 37 66 38 50 45 C46 47 42 45 43 41Z" fill="#9C2E1E" />
              <path d="M40 37 C26 22 48 4 78 2 C112 0 138 16 129 31 C126 37 121 40 117 39 C98 31 66 32 47 39 C44 40 42 39 40 37Z" fill="url(#sg-cloth-ceo)" />
              <path d="M52 27 C60 16 76 10 92 10 M104 30 C114 28 121 24 124 20" stroke="#fff" strokeOpacity=".38" strokeWidth="2.4" {...line} />
              <path d="M82 3 C82 -2 85 -5 89 -6" stroke="#9C2E1E" strokeWidth="4.5" {...line} />
            </g>
          </g>
          {/* Arms folded, high enough to be seen over her name card: one hand on the other arm, the other tucked in. */}
          <Rise on={fold} drop={62}>
            <g transform={`translate(0 ${tight ? -15 : -9})`}>
              <Sleeve d="M20 226 L22 182 C26 158 50 155 104 156" fill={cloth} edge={t.edge} w={20.5} />
              <path d="M107 148L121 146M107 153.4L123 152.4M108 158.8L122 158.8" stroke={SKIN.brand.s} strokeWidth="6.2" {...line} />
              <Sleeve d="M140 226 L138 182 C134 160 110 156 74 161" fill={t.main} edge={t.edge} w={20.5} />
              <path d="M107 147L120 145M107 152.4L122 151.2" stroke={SKIN.brand.l} strokeWidth="4.6" {...line} />
              <Hand who={who} x={57} y={161} s={1.08} turn={-84} how="open" />
              <Cuff d="M70.5 151.5 L72 171.5" fill={t.light} edge={t.edge} />
            </g>
          </Rise>
        </>
      );
    }
    case "eng": {
      const shut = prop === "shut", off = prop === "off";
      const hood = "M36 72 C32 26 56 6 80 6 C104 6 128 26 124 72 C124 104 118 136 104 146 H56 C42 136 36 104 36 72Z";
      const gate = "M50 76 C50 50 62 42 80 42 C98 42 110 50 110 76 C110 94 98 104 80 104 C62 104 50 94 50 76Z";
      return (
        <>
          <Fades on={off}>
            <path d="M38 142 C32 116 52 106 80 106 C108 106 128 116 122 142 C104 156 56 156 38 142Z" fill={t.edge} />
          </Fades>
          {/* The day he can finally take it off. */}
          <g ref={turnsToo} className="sg-turn">
            <g className="sg-move" style={{ transform: off ? "scale(1, .22)" : "none", transformOrigin: "80px 144px", transitionDuration: ".28s" }}>
              <path d={hood} fill={cloth} />
              <path d="M41 70 C39 32 58 13 80 13 C102 13 121 32 119 70 C119 104 110 132 98 138 H62 C50 132 41 104 41 70Z" fill="#174A35" />
            </g>
          </g>
          <g transform="translate(0 -9)">
            <path d="M8 200 C8 156 28 148 54 140 H106 C132 148 152 156 152 200Z" fill={cloth} />
            <path d="M30 166 C34 180 32 190 30 200 M130 166 C126 180 128 190 130 200" stroke={t.edge} strokeWidth="2" fill="none" />
          </g>
          <g ref={turns} className="sg-turn">
            <Neck who={who} />
            <Head
              {...face} ears={off} browW={4}
              top={<path d="M54 91 C56 98 62 98 68 96 C76 94 84 94 92 96 C98 98 104 98 106 91 L101 105 C94 113 88 117 80 117 C72 117 66 113 59 105Z" fill="#33221B" opacity=".2" />}
              mid={<path d="M54 79.5 Q62 84.5 71 80.5 M89 80.5 Q98 84.5 106 79.5" stroke={SKIN.eng.d} strokeWidth="2" opacity=".7" {...line} />}
            />
            <Fades on={!off}>
              <path d="M46 62 C44 38 58 22 80 23 C102 22 116 38 114 62 C110 52 106 47 100 50 C94 42 88 50 82 44 C74 51 68 42 62 49 C54 47 49 53 46 62Z" fill="url(#sg-dark)" />
            </Fades>
            <Fades on={off}>
              <path d="M44 66 C36 40 42 20 58 17 C64 6 84 8 90 13 C104 8 116 18 117 32 C121 44 119 56 116 66 C114 56 112 49 106 44 L97 49 L91 42 L80 49 L71 42 L62 50 L54 45 C49 51 46 58 44 66Z" fill="url(#sg-dark)" />
              <path d="M58 24 C64 16 74 14 80 18 M90 19 C100 15 108 22 110 30" stroke={DARK_LINE} strokeWidth="1.7" {...line} />
            </Fades>
          </g>
          <path d="M54 138 C66 152 94 152 106 138 L112 150 C94 166 66 166 48 150Z" fill={t.main} />
          <path d="M54 138 C66 152 94 152 106 138" stroke={t.edge} strokeWidth="2" fill="none" />
          {/* Strings pulled, hood shut. Only the eyes are still at work. */}
          <Fades on={shut}>
            <path fillRule="evenodd" d={`${hood} ${gate}`} fill={cloth} />
            <path d={gate} fill="none" stroke={t.edge} strokeWidth="4.5" />
            <path d="M80 7 V41 M54 52 L42 40 M106 52 L118 40 M50 72 L37 70 M110 72 L123 70 M56 92 L44 106 M104 92 L116 106 M68 103 L62 124 M92 103 L98 124" stroke={t.edge} strokeWidth="1.8" opacity=".75" {...line} />
            <path d="M58 20 C64 14 72 12 78 12" stroke="#fff" strokeOpacity=".4" strokeWidth="2.6" {...line} />
          </Fades>
          <Fades on={!off}>
            <path d="M36 76 C28 22 54 1 80 1 C106 1 132 22 124 76" stroke="#E9B033" strokeWidth="6.5" fill="none" />
            <path d="M39 42 C44 18 62 5 82 5" stroke="#FFE29A" strokeWidth="1.8" fill="none" />
            <path d="M34 58a8 8 0 0 1 8 8v17a8 8 0 0 1 -16 0v-17a8 8 0 0 1 8 -8Z m93 0a8 8 0 0 1 8 8v17a8 8 0 0 1 -16 0v-17a8 8 0 0 1 8 -8Z" fill="#E9B033" />
            <path d="M31.2 64.2V83.8 M124.2 64.2V83.8" stroke="#8A7A6E" strokeWidth="4.5" strokeLinecap="round" />
          </Fades>
          <Fades on={off}>
            <path d="M50 130 C54 150 106 150 110 130" stroke="#B97C10" strokeWidth="9" {...line} />
            <path d="M50 129 C54 148 106 148 110 129" stroke="#E9B033" strokeWidth="6.5" {...line} />
            <g fill="#E9B033" stroke="#B97C10">
              <rect x="40" y="120" width="17" height="27" rx="8" transform="rotate(-16 48 133)" />
              <rect x="103" y="120" width="17" height="27" rx="8" transform="rotate(16 112 133)" />
            </g>
          </Fades>
          <Fades on={!shut && prop !== "cup"}>
            <path d="M70 150 V174 M90 150 V170" stroke={PAPER} strokeWidth="3.2" strokeLinecap="round" />
          </Fades>
          <Rise on={shut} drop={72}>
            <path d="M72 108 L58 140 M88 108 L102 140" stroke={PAPER} strokeWidth="3.2" strokeLinecap="round" />
            <Sleeve d="M17 214 L19 190 C23 172 38 166 49 158 M143 214 L141 190 C137 172 122 166 111 158" fill={t.main} edge={t.edge} w={20} />
            <Cuff d="M44 149 L53 166 M116 149 L107 166" fill={t.light} edge={t.edge} />
            <Hand who={who} x={58} y={149} s={0.95} turn={38} />
            <Hand who={who} x={102} y={149} s={0.95} turn={-38} />
          </Rise>
          <Rise on={prop === "cup"} drop={56}>
            <Sleeve d="M12 214 L14 184 C18 160 40 158 60 160 M148 214 L146 184 C142 160 120 158 100 160" fill={t.main} edge={t.edge} w={20} />
            <path d="M62 128 L67 176 H93 L98 128Z" fill="url(#sg-cup)" />
            <path d="M63.5 142 L66 166 H94 L96.5 142Z" fill={LOOM.indigo} />
            <path d="M70 154 l5 -7 5 7 -5 7Z M80 154 l5 -7 5 7 -5 7Z" fill={LOOM.turmeric} />
            <ellipse cx="80" cy="128" rx="18.6" ry="4.6" fill="#FFFDF7" stroke="#CDBEA6" />
            <ellipse cx="80" cy="128.4" rx="14.6" ry="3" fill="#6B3F22" />
            <Hand who={who} x={62} y={156} turn={72} />
            <Hand who={who} x={98} y={156} turn={-72} />
          </Rise>
        </>
      );
    }
    default:
      return (
        <>
          <g transform="translate(0 -9)">
            <path d="M14 200 C14 160 32 150 60 142 H100 C128 150 146 160 146 200Z" fill={cloth} />
            <Inside who={who} />
            <Neck who={who} />
            <path d="M60 139 C66 152 94 152 100 139 L106 143 C98 160 62 160 54 143Z" fill={t.light} />
          </g>
          <g ref={turns} className="sg-turn">
            <Head {...face} browW={3.8} mouthY={103} />
            {crying && <path className="sg-tear" d="M55 76 C51 83 52 87 55 87 C58 87 59 83 55 76Z" fill={TONES.brand.light} stroke={TONES.brand.edge} strokeWidth="1" />}
            <path
              fill="url(#sg-dark)"
              d={[[46, 52, 11], [52, 38, 13], [66, 26, 14], [84, 22, 14], [101, 28, 13], [112, 40, 12], [116, 54, 9], [75, 37, 9], [92, 36, 9]]
                .map(([x, y, r]) => `M${x - r} ${y}a${r} ${r} 0 1 1 ${2 * r} 0a${r} ${r} 0 1 1 ${-2 * r} 0Z`).join("")}
            />
            <path
              stroke={DARK_LINE} strokeWidth="1.7" {...line}
              d={[[46, 50, 6], [53, 36, 7], [67, 24, 8], [85, 20, 8], [101, 26, 7], [112, 40, 6]].map(([x, y, r]) => `M${x - r} ${y}A${r} ${r} 0 0 1 ${x} ${y - r}`).join("")}
            />
          </g>
          {/* What the whole sprint was for: it came. */}
          <Rise on={parcel} drop={120}>
            {tight ? (
              <>
                <Parcel at="translate(68 136) rotate(-5) scale(.86)" />
                <Sleeve d="M25 214 L26 192 C27 174 34 165 42 157" fill={t.main} edge={t.edge} w={19} />
                <Hand who={who} x={50} y={147} turn={52} />
              </>
            ) : (
              <>
                <Sleeve d="M28 214 L26 184 C10 172 6 150 15 130" fill={t.main} edge={t.edge} w={20} />
                <Hand who={who} x={17} y={120} s={1.05} turn={6} how="open" />
                <Cuff d="M5 130 L26 132.5" fill={t.light} edge={t.edge} />
                <Parcel at="translate(18 91) rotate(-7)" />
              </>
            )}
          </Rise>
        </>
      );
  }
}

/** How far the eyes go, in the units of the drawing. */
const SIDEWAYS = 3.6, UPDOWN = 2.2;

function CastMemberBase({
  who, mood: asked, wait, gx, gy, cx, cy, sc, hop, lean, index, party: all, parcel, tight,
}: {
  who: Who; mood: Mood;
  /** Held back this long before the mood shows, ms. */
  wait: number;
  /** Shared look-at point, and this character's own centre, in stage pixels. */
  gx: MotionValue<number>; gy: MotionValue<number>; cx: number; cy: number;
  /** One unit of the drawing, px. */
  sc: number;
  hop: number; lean: number; index: number;
  /** All twenty users are happy. */
  party: boolean;
  /** The checkout works, and this is what was bought. */
  parcel: boolean;
  /** A narrow table: no bell, and no elbow in the next person's way. */
  tight: boolean;
}) {
  const party = all && (who === "user" || who === "eng");
  const next = party ? "thrilled" : asked;
  const controls = useAnimationControls();
  const [mood, setMood] = useState(next);
  useEffect(() => {
    if (!wait) return setMood(next);
    const t = window.setTimeout(() => setMood(next), wait);
    return () => window.clearTimeout(t);
  }, [next, wait]);
  const { look: f, prop, at } = POSES[who][mood];
  const does = tight && prop === "ring" ? "point" : prop;
  const still = useReducedMotion();

  // Written straight to the drawing: the eyes follow the pointer, and nothing else has to be worked out for that.
  const iris = useRef<SVGGElement | null>(null);
  const head = useRef<SVGGElement | null>(null);
  const hair = useRef<SVGGElement | null>(null);
  const hold = useMotionValue(0);
  const fixed = useRef<[number, number]>([0, 0]);
  const ax = at?.[0], ay = at?.[1];
  useEffect(() => {
    if (ax !== undefined) fixed.current = [ax, ay!];
    const a = animate(hold, ax === undefined ? 0 : 1, { duration: 0.16 });
    return () => a.stop();
  }, [ax, ay, hold]);
  useEffect(() => {
    let was = "";
    const draw = () => {
      const dx = gx.get() - cx, dy = gy.get() - cy, d = Math.hypot(dx, dy) || 1, k = hold.get();
      const x = (dx / d) * Math.min(SIDEWAYS, d / 18) * (1 - k) + fixed.current[0] * k;
      const y = (dy / d) * Math.min(UPDOWN, d / 18) * (1 - k) + fixed.current[1] * k;
      const to = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px)`;
      if (to === was) return;
      was = to;
      if (iris.current) iris.current.style.transform = to;
      if (still) return;
      const turn = `rotate(${(x * 0.7).toFixed(2)}deg)`;
      if (head.current) head.current.style.transform = turn;
      if (hair.current) hair.current.style.transform = turn;
    };
    draw();
    const stop = [gx, gy, hold].map((v) => v.on("change", draw));
    return () => stop.forEach((s) => s());
  }, [gx, gy, hold, cx, cy, still]);

  // As high as the drawing is large, so that nobody hops clear of the table.
  const high = sc / 0.911;
  useEffect(() => {
    if (hop) controls.start({ y: [0, -9 * high, 2, 0], transition: { duration: 0.5, times: [0, 0.35, 0.75, 1] } });
    // Only a new hop starts one, not a new size.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hop, controls]);
  useEffect(() => {
    if (party && !still) controls.start({ y: [0, -14, 2, -11, 2, -6, 0].map((y) => y * high), transition: { duration: 1.1, delay: 0.1 } });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [party, still, controls]);

  return (
    <motion.svg viewBox="0 0 160 176" className="block h-full w-full overflow-visible" animate={controls} aria-hidden>
      <g className="sg-move" style={{ transform: `translate(${lean}px, ${mood === "hope" ? -4 : 0}px)` }}>
        <Figure
          who={who} f={f} prop={does} blink={-index * 1.3} crying={who === "user" && mood === "cross"} parcel={parcel} tight={tight}
          iris={(n) => void (iris.current = n)} turns={(n) => void (head.current = n)} turnsToo={(n) => void (hair.current = n)}
        />
      </g>
    </motion.svg>
  );
}

export const CastMember = memo(CastMemberBase);

// The loops below are cut short by the game a moment after the last move, so nothing runs while nothing happens.
export const CAST_CSS = `
.sg-root .sg-blink{animation:sgBlink 4.6s infinite}
.sg-root .sg-brow{transition:transform .28s cubic-bezier(.22,1,.36,1)}
.sg-root .sg-move{transform-box:view-box;transition:transform .2s cubic-bezier(.22,1,.36,1)}
.sg-root .sg-prop{transform:translateY(var(--sg-drop));visibility:hidden;transition:transform .18s ease-in,visibility 0s .18s}
.sg-root .sg-prop.sg-on{transform:none;visibility:visible;transition:transform .26s cubic-bezier(.22,1,.36,1)}
/* Layers of their own: following the pointer moves them and draws nothing again. */
.sg-root :is(.sg-turn,.sg-iris){will-change:transform;transform-box:view-box;transform-origin:80px 128px}
.sg-root .sg-write{animation:sgWrite .167s ease-in-out .3s 3}
.sg-root .sg-tear{animation:sgTear 1.8s ease-in infinite}
.sg-root .sg-flame{transform-box:fill-box;transform-origin:50% 100%;animation:sgFlame .55s ease-in-out infinite alternate}
/* They blink and burn once they have come up. Before that they would do it while the page is still moving. */
.sg-root.sg-wait :is(.sg-blink,.sg-tear,.sg-flame){animation:none}
.sg-root .sg-ink{transition:color .2s linear .1s}
.sg-root .sg-fade{transition:opacity .15s linear}
.sg-root .sg-glass{transition:opacity .16s linear}
.sg-root .sg-slide{transition:transform .2s cubic-bezier(.22,1,.36,1)}
.sg-root .sg-fell{animation:sgFell .3s ease-out}
.sg-root .sg-press{animation:sgPress .4s ease-out}
.sg-root .sg-tick{transition:opacity .12s linear .18s}
.sg-root .sg-strike{opacity:0;animation:sgStrike .4s linear .18s}
.sg-root .sg-cup{opacity:0;transform:translateY(-24px);transition:transform .18s ease-in,opacity .18s linear}
.sg-root .sg-cup.sg-on{opacity:1;transform:none;transition:none}
.sg-root .sg-cup.sg-on.sg-new{animation:sgCup .3s .12s backwards}
.sg-root .sg-bug{opacity:0;transform:translateX(var(--sg-from));transition:transform .5s ease-in,opacity .15s linear .35s}
.sg-root .sg-bug.sg-on{opacity:1;transform:none;transition:transform .9s cubic-bezier(.3,.1,.4,1),opacity .15s linear}
.sg-root .sg-bug.sg-on path:first-child{animation:sgLegs .12s linear 8}
.sg-root .sg-note{animation:sgNote .22s cubic-bezier(.22,1,.36,1)}
.sg-root .sg-arm{animation:sgArm .12s linear}
.sg-root .sg-key{outline:none;-webkit-tap-highlight-color:transparent}
/* Two-tone, so it shows on birch, paper and the dark tray. !important beats the inline shadow and stacking. */
.sg-root .sg-key:focus-visible{outline:3px solid ${OBJ.ink};outline-offset:3px;box-shadow:0 0 0 3px ${OBJ.paper}!important;z-index:25!important}
@keyframes sgBlink{0%,94%,100%{transform:none}97%{transform:translateY(var(--sg-shut))}}
@keyframes sgLegs{50%{transform:skewX(14deg)}}
@keyframes sgNote{from{transform:rotate(-14deg) scale(1.5);opacity:0}}
@keyframes sgArm{from{opacity:0}}
@keyframes sgWrite{0%,100%{transform:translateX(0)}50%{transform:translateX(-7px)}}
@keyframes sgTear{0%{transform:translateY(-3px);opacity:0}25%{opacity:1}100%{transform:translateY(20px);opacity:0}}
@keyframes sgFlame{from{transform:scale(1,.92) skewX(-3deg)}to{transform:scale(.95,1.1) skewX(4deg)}}
@keyframes sgFell{0%{transform:translateY(-6px)}45%{transform:translateY(9px) rotate(5deg)}72%{transform:translateY(8px) rotate(-3deg)}100%{transform:translateY(8px)}}
@keyframes sgPress{30%,50%{transform:translateY(3px)}}
@keyframes sgStrike{0%,80%{opacity:1}100%{opacity:0}}
@keyframes sgCup{0%{transform:translateY(-24px);opacity:0;animation-timing-function:ease-in}30%{opacity:1}55%{transform:none;animation-timing-function:ease-out}78%{transform:translateY(-5px);animation-timing-function:ease-in}100%{transform:none}}
@media (prefers-reduced-motion:reduce){.sg-root *{animation:none!important}.sg-root :is(.sg-move,.sg-brow,.sg-slide){transition:none}
.sg-root .sg-prop,.sg-root .sg-prop.sg-on{transform:none;transition:opacity .15s linear,visibility 0s}.sg-root .sg-prop:not(.sg-on){opacity:0}.sg-root .sg-bug{transform:none;transition:opacity .15s linear!important}
.sg-root :is(.sg-fade,.sg-ink,.sg-glass,.sg-tick){transition-duration:.15s!important;transition-delay:0s!important}}
`;
