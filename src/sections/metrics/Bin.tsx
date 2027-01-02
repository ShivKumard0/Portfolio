/** 35%: waste runs backwards. Offcuts leave the bin and make a whole plate; a count sheet uncrumples. */
import { useLayoutEffect, useRef } from "react";
import { clamp, easeInOut, easeOut, lerp, span } from "../hero/UntangleGeometry";
import { EDGE, INK, SHADE, TICK, board, mix, pts, type } from "./kit";
import type { Pt, SceneProps } from "./kit";

const STEEL = { top: "#A3B5C8", face: "#8FA3B8", edge: "#5F7389", line: "#44566B" };

interface Geo {
  bin: { x: number; y: number; k: number };
  /** the stack: left, right, ground, plate thickness, depth of the top face, how much the back tapers */
  st: { x0: number; x1: number; y: number; t: number; d: number; in: number };
  clip: { x: number; y: number; w: number; h: number };
  sheet: { x: number; y: number; w: number; h: number };
}
const WIDE: Geo = {
  bin: { x: 200, y: 76, k: 1 },
  st: { x0: 14, x1: 116, y: 152, t: 8, d: 27, in: 12 },
  clip: { x: 122, y: 48, w: 66, h: 102 },
  sheet: { x: 128, y: 64, w: 54, h: 78 },
};
const TIGHT: Geo = {
  bin: { x: 106, y: 62, k: 0.76 },
  st: { x0: 7, x1: 86, y: 121, t: 6.5, d: 20, in: 9 },
  clip: { x: 19, y: 14, w: 58, h: 78 },
  sheet: { x: 24, y: 28, w: 48, h: 52 },
};

/** three offcuts that share their cut lines, in plate coordinates (0..1 across, 0 front to 1 back) */
const CUTS: Pt[][] = [
  [[0, 0], [0.42, 0], [0.3, 1], [0, 1]],
  [[0.42, 0], [1, 0], [1, 0.62], [0.36, 0.5]],
  [[0.36, 0.5], [1, 0.62], [1, 1], [0.3, 1]],
];
/** where each offcut lies in the bin: x, y from the rim, turn, size */
const IN_BIN = [
  [19, -10, -68, 0.78],
  [55, -7, 52, 0.66],
  [39, -17, -24, 0.72],
];

/* the count sheet: a ball, half open, flat. Ten corners each, clockwise from the top left. */
const BALL: Pt[] = [[-10, -9], [-4, -13.5], [3.5, -10.5], [11, -10], [12, 0], [14, 6], [5, 12.5], [-3, 10.5], [-11, 10], [-13.5, 0]];
const HALF: Pt[] = [[-18, -21], [-5, -27], [9, -19], [21, -23], [16, -1], [20, 21], [6, 17], [-9, 24], [-18, 16], [-14, 2]];
const FLAT: Pt[] = [[-0.5, -0.5], [-0.12, -0.5], [0.22, -0.5], [0.5, -0.5], [0.5, -0.02], [0.5, 0.5], [0.16, 0.5], [-0.2, 0.5], [-0.5, 0.5], [-0.5, 0.06]];
/** creases: corners of the sheet, plus two knots inside it ("a" and "b") */
const KNOTS = { a: [-4.5, -2.5] as Pt, b: [4, 1.5] as Pt };
const FACETS: { at: (number | "a" | "b")[]; dark: number }[] = [
  { at: [0, 1, "a"], dark: 0.05 },
  { at: [2, 3, "b"], dark: 0.04 },
  { at: [3, 4, "b"], dark: 0.14 },
  { at: [5, 6, "b"], dark: 0.2 },
  { at: [6, 7, "a", "b"], dark: 0.12 },
  { at: [7, 8, "a"], dark: 0.24 },
  { at: [9, 0, "a"], dark: 0.1 },
];
const facet = (list: Pt[], at: (number | "a" | "b")[]) => pts(at.map((k) => (typeof k === "number" ? list[k] : KNOTS[k])));

const plateAt = (g: Geo["st"], level: number) => {
  const y = g.y - g.t * (level + 1);
  return ([u, v]: Pt): Pt => [lerp(lerp(g.x0, g.x1, u), lerp(g.x0 + g.in, g.x1 - g.in, u), v), y - g.d * v];
};

function Plate({ g, level }: { g: Geo["st"]; level: number }) {
  const at = plateAt(g, level);
  const y = at([0, 0])[1];
  return (
    <>
      <path d={`M${g.x0} ${y}H${g.x1}V${y + g.t}H${g.x0}z`} fill={STEEL.edge} />
      <polygon points={pts([at([0, 0]), at([1, 0]), at([1, 1]), at([0, 1])])} fill={STEEL.face} />
      <polygon points={pts([at([0.12, 0]), at([0.34, 0]), at([0.62, 1]), at([0.44, 1])])} fill="#fff" fillOpacity={0.22} />
      <polygon points={pts([at([0.4, 0]), at([0.46, 0]), at([0.72, 1]), at([0.67, 1])])} fill="#fff" fillOpacity={0.22} />
      <path d={`M${g.x0} ${y + 0.6}H${g.x1}`} stroke="#D5E0EA" strokeWidth={1.3} />
      <polygon points={pts([[g.x0, y + g.t], [g.x0, y], at([0, 1]), at([1, 1]), [g.x1, y], [g.x1, y + g.t]])} fill="none" stroke={STEEL.line} strokeWidth={1.1} strokeLinejoin="round" />
    </>
  );
}

function Crumple({ x, y, r, turn, fill = "#FFFDF8" }: { x: number; y: number; r: number; turn: number; fill?: string }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${turn}) scale(${r / 13})`}>
      <polygon points={pts(BALL)} fill={fill} stroke={EDGE} strokeWidth={1.1} strokeLinejoin="round" />
      {FACETS.map((f, i) => (
        <polygon key={i} points={facet(BALL, f.at)} fill={INK} fillOpacity={f.dark} stroke={EDGE} strokeWidth={0.7} strokeLinejoin="round" />
      ))}
    </g>
  );
}

const Offcut = ({ d, x, y, turn }: { d: string; x: number; y: number; turn: number }) => (
  <g transform={`translate(${x} ${y}) rotate(${turn})`} strokeLinejoin="round">
    <path d={d} transform="translate(1.6 3)" fill={STEEL.edge} stroke={STEEL.edge} />
    <path d={d} fill={STEEL.top} stroke={STEEL.line} strokeWidth={1} />
  </g>
);

export function Bin({ wide, s, bind }: SceneProps) {
  const g = wide ? WIDE : TIGHT;
  const { bin, st, clip, sheet } = g;
  const pieces = useRef<(SVGGElement | null)[]>([]);
  const whole = useRef<SVGGElement>(null);
  const place = useRef<SVGPathElement>(null);
  const heap = useRef<SVGGElement>(null);
  const shell = useRef<(SVGGElement | null)[]>([]);
  const ball = useRef<SVGGElement>(null);
  const skin = useRef<SVGPolygonElement>(null);
  const cast = useRef<SVGPolygonElement>(null);
  const facets = useRef<(SVGPolygonElement | null)[]>([]);
  const words = useRef<SVGGElement>(null);
  const tick = useRef<SVGPathElement>(null);
  const was = useRef<SVGPathElement>(null);

  const at = plateAt(st, 2);
  const parts = CUTS.map((cut) => {
    const list = cut.map(at);
    const c: Pt = [list.reduce((n, q) => n + q[0], 0) / 4, list.reduce((n, q) => n + q[1], 0) / 4];
    return { c, list: list.map(([x, y]): Pt => [x - c[0], y - c[1]]) };
  });

  const draw = (p: number, kick: number) => {
    const rattle = `rotate(${(kick * 2).toFixed(2)} ${bin.x + 38 * bin.k} ${bin.y + 74 * bin.k})`;
    shell.current.forEach((n) => n?.setAttribute("transform", rattle));
    heap.current?.setAttribute("transform", `translate(0 ${lerp(0, 17, easeInOut(span(p, 0.1, 0.8))).toFixed(2)})`);

    if (was.current) was.current.style.opacity = span(p, 0.5, 0.8).toFixed(3);

    parts.forEach(({ c }, i) => {
      const t = span(p, 0.05 + (2 - i) * 0.1, 0.35 + (2 - i) * 0.1); // the top one goes first
      const e = easeInOut(t);
      const [bx, by, turn, size] = IN_BIN[i];
      const x = lerp(bin.x + bx * bin.k, c[0], e);
      const y = lerp(bin.y + by * bin.k, c[1], e) - Math.sin(Math.PI * e) * (wide ? 38 : 26);
      const rot = turn * (1 - e) - Math.sin(Math.PI * e) * 40;
      pieces.current[i]?.setAttribute("transform", `translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${rot.toFixed(2)}) scale(${lerp(size, 1, e).toFixed(3)})`);
    });
    const joined = span(p, 0.65, 0.75);
    if (whole.current) whole.current.style.opacity = joined.toFixed(3);
    if (place.current) place.current.style.opacity = (1 - span(p, 0.4, 0.62)).toFixed(3);

    /* the count sheet */
    const u = span(p, 0.45, 0.85);
    const e = easeInOut(u);
    const flat = FLAT.map(([x, y]): Pt => [x * sheet.w, y * sheet.h]);
    const small = BALL.map(([x, y]): Pt => [x * bin.k, y * bin.k]);
    const mid = HALF.map(([x, y]): Pt => [x * bin.k, y * bin.k]);
    const open = u < 0.6 ? mix(small, mid, easeInOut(span(u, 0.2, 0.6))) : mix(mid, flat, easeOut(span(u, 0.6, 1)));
    const x = lerp(bin.x + 27 * bin.k, sheet.x + sheet.w / 2, e);
    const y = lerp(bin.y - 27 * bin.k, sheet.y + sheet.h / 2, e) - Math.sin(Math.PI * e) * (wide ? 26 : 18);
    ball.current?.setAttribute("transform", `translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${(-160 * (1 - easeInOut(span(u, 0, 0.8)))).toFixed(2)})`);
    skin.current?.setAttribute("points", pts(open));
    cast.current?.setAttribute("points", pts(open.map(([a, b]): Pt => [a + 1.5, b + 2.5])));
    if (cast.current) cast.current.style.opacity = span(u, 0.8, 1).toFixed(3);
    const crease = 1 - span(u, 0.7, 1);
    FACETS.forEach((f, i) => {
      facets.current[i]?.setAttribute("points", facet(open, f.at));
      if (facets.current[i]) facets.current[i]!.style.opacity = crease.toFixed(3);
    });
    if (words.current) words.current.style.opacity = span(p, 0.8, 0.87).toFixed(3);
    if (tick.current) {
      const v = span(p, 0.85, 0.95);
      tick.current.style.strokeDashoffset = (1 - clamp(v)).toFixed(3);
      tick.current.style.visibility = v > 0 ? "visible" : "hidden";
    }
  };
  useLayoutEffect(() => bind(draw));

  const inBin = `translate(${bin.x} ${bin.y}) scale(${bin.k})`;
  const front = at([0, 0])[1];
  const f = type(s);
  const tag = { w: Math.max(50, f * 3.6), h: f + 6 };
  const wires = Array.from({ length: 10 }, (_, i) => {
    const a = Math.PI * (1 - (i + 0.5) / 10);
    return `M${(38 + 38 * Math.cos(a)).toFixed(1)} ${(6.5 * Math.sin(a)).toFixed(1)}L${(38 + 29 * Math.cos(a)).toFixed(1)} ${(69 + 5 * Math.sin(a)).toFixed(1)}`;
  }).join("");

  return (
    <svg {...board(wide, s)} aria-hidden>
      <defs>
        <clipPath id={`bin-${wide ? "w" : "t"}`}>
          <path d="M-40-90H116V0H76L67.4 69A29 5 0 019 69L0 0H-40z" />
        </clipPath>
      </defs>
      <path d={`M${st.x0 + 5} ${st.y + 3}H${st.x1 + 6}L${st.x1 + 8} ${st.y - 6}H${st.x0}z`} fill={SHADE} />
      <ellipse cx={bin.x + 42 * bin.k} cy={bin.y + 73 * bin.k} rx={37 * bin.k} ry={6 * bin.k} fill={SHADE} />

      {/* clipboard */}
      <path d={`M${clip.x + 3} ${clip.y + 4}h${clip.w}v${clip.h}h${-clip.w}z`} fill={SHADE} />
      <rect x={clip.x} y={clip.y} width={clip.w} height={clip.h} rx={3} fill="#B67F48" stroke="#6E4720" strokeWidth={1.1} />
      <path d={`M${clip.x + 2} ${clip.y + 1.4}h${clip.w - 4}`} stroke="#E2B582" strokeWidth={1.3} />
      <rect x={sheet.x + 1} y={sheet.y + 1} width={sheet.w - 2} height={sheet.h - 2} fill="none" stroke="#6E4720" strokeOpacity={0.75} strokeWidth={1.2} strokeDasharray="4 3.4" />

      <Plate g={st} level={0} />
      <Plate g={st} level={1} />
      <path ref={place} d={`M${pts([[st.x0, front + st.t], [st.x0, front], at([0, 1]), at([1, 1]), [st.x1, front], [st.x1, front + st.t]]).replace(/ /g, "L")}M${st.x0} ${front}H${st.x1}`} fill="#fff" fillOpacity={0.16} stroke="#33455A" strokeWidth={1.5} strokeDasharray="5 4" strokeLinejoin="round" />

      {/* the back of the bin and what always stays in it */}
      <g ref={(n) => (shell.current[0] = n)}>
        <g transform={inBin}>
          <path d="M0 0A38 6.5 0 0176 0L67 69A29 5 0 019 69z" fill="#2A3A5C" fillOpacity={0.3} />
          <path d="M0 0A38 6.5 0 0176 0" fill="none" stroke="#2C3757" strokeWidth={2.6} />
          {/* where the heap used to reach, in the same dashes as the missing plate */}
          <path ref={was} d="M4-3L9-19L21-24L27-38L40-40L49-29L63-24L72-4" fill="#fff" fillOpacity={0.16} stroke="#33455A" strokeWidth={1.6} strokeDasharray="5 4" strokeLinejoin="round" />
          <g clipPath={`url(#bin-${wide ? "w" : "t"})`}>
            <g ref={heap}>
              <Offcut d="M-14-9L12-12L16 6L-9 11z" x={26} y={54} turn={18} />
              <Crumple x={52} y={52} r={13} turn={40} />
              <Offcut d="M-12-8L13-5L9 10L-13 7z" x={56} y={34} turn={-28} />
              <Crumple x={19} y={35} r={12} turn={-30} fill="#F6E3B8" />
              <Crumple x={39} y={33} r={13} turn={100} />
              <Offcut d="M-15-6L11-9L14 5L-6 10z" x={22} y={13} turn={-16} />
              <Offcut d="M-11-10L10-7L13 8L-8 9z" x={61} y={10} turn={30} />
              <Crumple x={43} y={7} r={13} turn={12} fill="#FFD3DD" />
              <Crumple x={13} y={3} r={9} turn={70} />
            </g>
          </g>
        </g>
      </g>

      {parts.map(({ list }, i) => {
        const low = list.map(([x, y]): Pt => [x, y + st.t]);
        return (
          <g key={i} ref={(n) => (pieces.current[i] = n)} strokeLinejoin="round">
            {list.map((q, k) => {
              const r = list[(k + 1) % 4];
              return <polygon key={k} points={pts([q, r, low[(k + 1) % 4], low[k]])} fill={STEEL.edge} stroke={STEEL.edge} strokeWidth={0.8} />;
            })}
            <polygon points={pts(list)} fill={STEEL.face} stroke={STEEL.line} strokeWidth={1} />
            <polygon points={pts(list)} transform="scale(.7)" fill="#fff" fillOpacity={0.14} />
          </g>
        );
      })}
      <g ref={whole}>
        <Plate g={st} level={2} />
      </g>

      <g ref={ball}>
        <polygon ref={cast} fill={SHADE} />
        <polygon ref={skin} fill="#FFFDF8" stroke={EDGE} strokeWidth={1.1} strokeLinejoin="round" />
        {FACETS.map((q, i) => (
          <polygon key={i} ref={(n) => (facets.current[i] = n)} fill={INK} fillOpacity={q.dark} stroke={EDGE} strokeWidth={0.7} strokeLinejoin="round" />
        ))}
      </g>
      <g ref={words}>
        <text x={sheet.x + sheet.w / 2} y={sheet.y + f + 2} textAnchor="middle" fontSize={f} fontWeight={600} fill={INK}>
          Counts
        </text>
        <path d={`M${sheet.x + 6} ${sheet.y + f + 7}h${sheet.w - 12}`} stroke="#165AAC" strokeOpacity={0.55} strokeWidth={1.3} />
      </g>
      <path ref={tick} pathLength={1} strokeDasharray="1 1" d={wide ? "M141 114L151 125 170 99" : "M37 65L44.5 73 59 54"} fill="none" stroke={TICK} strokeWidth={wide ? 5 : 4.4} strokeLinecap="round" strokeLinejoin="round" />
      <path d={`M${clip.x + clip.w / 2 - 13} ${clip.y + 9}v-7q0-2 2-2h5q0-6 6-6t6 6h5q2 0 2 2v7z`} fill="#7C8799" stroke="#3C4659" strokeWidth={1.1} strokeLinejoin="round" />

      {/* the front of the bin: wire, so the scrap shows through */}
      <g ref={(n) => (shell.current[1] = n)}>
        <g transform={inBin} fill="none" stroke="#2C3757" strokeLinecap="round">
          <path d={wires} strokeWidth={1.5} />
          <path d="M3 23A35 6 0 0073 23M6 46A32 5.6 0 0070 46" strokeWidth={1.5} />
          <path d="M0 0L9 69A29 5 0 0067 69L76 0" strokeWidth={2.2} strokeLinejoin="round" />
          <path d="M0 0A38 6.5 0 0076 0" strokeWidth={3} />
          <path d="M3-.4A35 6 0 0073-.4" stroke="#8C99BC" strokeWidth={0.9} />
        </g>
        <g transform={`translate(${bin.x + 38 * bin.k} ${bin.y + 38 * bin.k})`}>
          <rect x={-tag.w / 2 + 1.5} y={-tag.h / 2 + 2} width={tag.w} height={tag.h} fill={SHADE} />
          <rect x={-tag.w / 2} y={-tag.h / 2} width={tag.w} height={tag.h} fill="#FFFDF8" stroke={EDGE} strokeWidth={1.1} />
          <text y={f * 0.35} textAnchor="middle" fontSize={f} fontWeight={600} fill={INK}>
            Waste
          </text>
        </g>
      </g>
    </svg>
  );
}
