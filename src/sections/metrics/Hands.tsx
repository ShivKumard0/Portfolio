/** ₹30L: many hands already hold the coin up, and one more joins. That is what "contributed to" means. */
import { useLayoutEffect, useRef } from "react";
import { easeInOut, lerp, span } from "../hero/UntangleGeometry";
import { INK, SHADE, board, type } from "./kit";
import type { Pt, SceneProps } from "./kit";

interface Reach {
  from: Pt;
  to: Pt;
  /** extra turn of the hand at the wrist */
  bend: number;
  /** thumb on the left instead of the right */
  flip?: boolean;
  sleeve: string;
  skin: [fill: string, line: string];
}
const TONES: Reach["skin"][] = [["#8D5638", "#4E2A17"], ["#C98F65", "#7A4A2A"], ["#6E4129", "#3A1E10"], ["#B27650", "#683C20"], ["#A2683F", "#5A3218"]];
const SLEEVES = ["#FFF7EF", "#D9DEEE", "#EBD3DB"];

const WIDE = {
  k: 1,
  coin: { x: 145, y: 56, r: 44, big: 25 },
  arms: [
    { from: [58, 176], to: [96, 83], bend: 22, sleeve: SLEEVES[0], skin: TONES[0] },
    { from: [92, 176], to: [120, 97], bend: 4, sleeve: SLEEVES[1], skin: TONES[1], flip: true },
    { from: [172, 176], to: [167, 99], bend: -8, sleeve: SLEEVES[0], skin: TONES[2] },
    { from: [138, 176], to: [143, 105], bend: -2, sleeve: SLEEVES[2], skin: TONES[3] },
  ] as Reach[],
  mine: { from: [240, 164], to: [197, 83], bend: -18, flip: true, sleeve: "#C2185B", skin: TONES[4] } as Reach,
  drop: 56,
  label: { x: 200, y: 131, w: 84, h: 24 },
};
const TIGHT = {
  k: 0.7,
  coin: { x: 80, y: 46, r: 35, big: 20 },
  arms: [
    { from: [16, 140], to: [41, 69], bend: 26, sleeve: SLEEVES[0], skin: TONES[0] },
    { from: [86, 140], to: [86, 85], bend: -4, sleeve: SLEEVES[2], skin: TONES[2] },
    { from: [46, 140], to: [63, 79], bend: 4, sleeve: SLEEVES[1], skin: TONES[1], flip: true },
  ] as Reach[],
  mine: { from: [142, 132], to: [119, 69], bend: -24, flip: true, sleeve: "#C2185B", skin: TONES[4] } as Reach,
  drop: 32,
  label: { x: 91, y: 98, w: 77, h: 21 },
};

const lean = ({ from, to }: Reach) => Math.atan2(to[0] - from[0], from[1] - to[1]);

const PALM = "M-8.6 13C-9 8-11 5-11 0V-9.6A2.7 2.7 0 01-5.6-9.6V-13.4A2.75 2.75 0 01-.1-13.4V-14A2.7 2.7 0 015.3-14V-10.6A2.5 2.5 0 0110.3-10.6V-3.4C12.4-5.6 14.4-8.4 16.2-10.4C18-12.4 21.2-10.4 20-7.6C18-2.6 14.4 4 9.4 8.4L8.6 13z";

function Arm({ a, k }: { a: Reach; k: number }) {
  const len = Math.hypot(a.to[0] - a.from[0], a.to[1] - a.from[1]) / k + 34;
  const [fill, line] = a.skin;
  const mine = a.sleeve === "#C2185B";
  return (
    <g transform={`translate(${a.to[0]} ${a.to[1]}) rotate(${((lean(a) * 180) / Math.PI).toFixed(2)}) scale(${k})`} strokeLinejoin="round" strokeLinecap="round">
      <g transform={`rotate(${a.bend} 0 12)`}>
        <g transform={a.flip ? "scale(-1 1)" : undefined}>
          <path d={PALM} fill={fill} stroke={line} strokeWidth={1.3} />
          <path d="M9.4 8.4C6 4 6.6 0 10.3-3.4M-9.4 5C-4 8.4 2 8 6 4" fill="none" stroke={line} strokeOpacity={0.55} strokeWidth={1.1} />
          <path d="M-5.6-9.6V-1.6M-.1-13V-2M5.3-10.6V-2" fill="none" stroke={line} strokeWidth={1.2} />
          <path d="M-9.3-9.4V-3M-3.8-12.6V-5M1.6-13.4V-5M7-10V-4.6" fill="none" stroke="#fff" strokeOpacity={0.2} strokeWidth={1.3} />
        </g>
      </g>
      <path d={`M-9.6 14L9.6 14L14 ${len}H-14z`} fill={a.sleeve} stroke={mine ? "#6E0F35" : "rgba(60,30,45,.55)"} strokeWidth={1.2} />
      <path d={`M3 19L9.6 14L14 ${len}H2z`} fill={INK} fillOpacity={0.09} />
      <path d="M-10.8 11.4H10.8L11.4 19.4H-11.4z" fill={a.sleeve} stroke={mine ? "#6E0F35" : "rgba(60,30,45,.55)"} strokeWidth={1.2} />
      {mine && <path d="M-8.6 15.4H8.6" stroke="#FFC63D" strokeWidth={1.4} strokeDasharray="2.6 2.6" strokeLinecap="butt" />}
      <path d="M-10 32q8 4 15 .6" fill="none" stroke={mine ? "#6E0F35" : "rgba(60,30,45,.32)"} strokeWidth={1.1} />
    </g>
  );
}

export function Hands({ wide, s, bind }: SceneProps) {
  const g = wide ? WIDE : TIGHT;
  const { coin, k } = g;
  const grow = (type(s) - 14) * 4.5;
  const tag = { ...g.label, x: g.label.x - grow, w: g.label.w + grow };
  const held = useRef<SVGGElement>(null);
  const disc = useRef<SVGGElement>(null);
  const mine = useRef<SVGGElement>(null);
  const a = lean(g.mine);

  const draw = (p: number, kick: number) => {
    const reach = 1 - easeInOut(span(p, 0, 0.75));
    const u = span(p, 0.75, 1);
    // nobody lifts it alone: the coin and every hand go up together, or not at all
    const up = -(wide ? 6 : 4) * easeInOut(u) + Math.abs(kick) * 3;
    held.current?.setAttribute("transform", `translate(0 ${up.toFixed(2)})`);
    disc.current?.setAttribute("transform", `rotate(${(4 * Math.sin(u * Math.PI * 2) * (1 - u) * 1.6).toFixed(2)} ${coin.x} ${coin.y})`);
    const d = g.drop * reach;
    mine.current?.setAttribute("transform", `translate(${(-Math.sin(a) * d).toFixed(2)} ${(Math.cos(a) * d + lerp(up, 0, reach)).toFixed(2)})`);
  };
  useLayoutEffect(() => bind(draw));

  const { x, y, r } = coin;
  const f = type(s);
  const id = `pocket-${wide ? "w" : "t"}`;
  return (
    <svg {...board(wide, s)} aria-hidden>
      <defs>
        <clipPath id={id}>
          <path d={`M-20-40H400V${tag.y + tag.h - 4}H-20z`} />
        </clipPath>
      </defs>
      <g ref={held}>
        <g ref={disc}>
          <circle cx={x + 3} cy={y + 5} r={r} fill={SHADE} />
          <circle cx={x + 1.2} cy={y + 2.6} r={r} fill="#8A5C08" />
          <circle cx={x} cy={y} r={r} fill="#E9A91F" stroke="#8A5C08" strokeWidth={1.2} />
          <circle cx={x} cy={y} r={r - 2.6} fill="none" stroke="#B07A12" strokeWidth={3} strokeDasharray="1.3 2.2" />
          <circle cx={x} cy={y} r={r - 5} fill="#FFC63D" stroke="#B07A12" strokeWidth={1.3} />
          <path d={`M${x - r * 0.62} ${y - r * 0.38}A${r * 0.73} ${r * 0.73} 0 01${x - r * 0.06} ${y - r * 0.73}`} fill="none" stroke="#FFF0BE" strokeWidth={2.6} strokeLinecap="round" />
          <text x={x} y={y + (wide ? 2 : 0)} textAnchor="middle" fontSize={type(s, coin.big)} fontWeight={700} className="font-display" fill={INK}>
            ₹30L
          </text>
          <text x={x} y={y + (wide ? 18 : 14)} textAnchor="middle" fontSize={f} fontWeight={600} fill="#4A3205">
            a month
          </text>
        </g>
        {g.arms.map((arm, i) => (
          <Arm key={i} a={arm} k={k} />
        ))}
      </g>
      <g clipPath={`url(#${id})`}>
        <g ref={mine}>
          <Arm a={g.mine} k={k} />
        </g>
      </g>
      <rect x={tag.x + 2} y={tag.y + 3} width={tag.w} height={tag.h} fill={SHADE} />
      <rect x={tag.x} y={tag.y} width={tag.w} height={tag.h} fill="#FFFDF8" stroke="rgba(110,15,53,.6)" strokeWidth={1.1} />
      <rect x={tag.x + 2.6} y={tag.y + 2.6} width={tag.w - 5.2} height={tag.h - 5.2} fill="none" stroke="#C2185B" strokeWidth={1.1} strokeDasharray="3.4 2.6" />
      <text x={tag.x + tag.w / 2} y={tag.y + tag.h / 2 + f * 0.34} textAnchor="middle" fontSize={f} fontWeight={600} fill={INK}>
        My sprints
      </text>
    </svg>
  );
}
