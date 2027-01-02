/** One system of record: a steel office cabinet with its own paint, and its own kind of thing in the drawer. */
import { memo } from "react";
import type { ReactNode } from "react";
import { DYE } from "../../ui/weave";
import { OBJ } from "../hero/UntanglePapers";
import { lerp } from "../hero/UntangleGeometry";
import { AJAR, ERP, ORDER, RUNS, systemName } from "./SelCarryModel";
import type { Geo } from "./SelCarryModel";

/** Enamel paint, a different tin every year, all of it faded. */
const PAINT = [
  { front: "#acb4cc", top: "#c8cee0" }, // blue grey
  { front: "#bcb4a9", top: "#d3cec6" }, // office khaki
  { front: "#a3b6b6", top: "#c0cecf" }, // hospital green
  { front: "#c0abb7", top: "#d6c8d2" }, // dusty rose
  { front: "#b2b4c0", top: "#ccced9" }, // bare steel
  { front: "#9db0c9", top: "#bccadd" }, // sky
  { front: "#b4acc8", top: "#cdc8dd" }, // mauve
  { front: "#a8b0a8", top: "#c3cbc4" }, // olive
];
const LINE = "rgb(18 22 74 / .5)";
const DARK = DYE.deep;

const o = { stroke: DARK, strokeWidth: 1.6, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };

/** Drawn in a 48 x 48 box. A drawer that stands ajar shows the top 22 or so, so that is where each can be told. */
const THINGS: Record<string, ReactNode> = {
  // set square
  PLM: (
    <g {...o}>
      <path d="M5 3V46H45Z" fill={DYE.turmeric} />
      <path d="M13 23V38H27Z" fill={DARK} />
      <path d="M5 10h4M5 17h4M5 24h4M5 31h4M5 38h4" fill="none" />
    </g>
  ),
  // crate on a hook
  SCM: (
    <g {...o}>
      <path d="M24 0v2L7 11M24 2l17 9" fill="none" stroke={DYE.cotton} strokeWidth="2.6" />
      <path d="M4 10H44V46H4Z" fill={DYE.madder} />
      <path d="M4 19H44M4 28H44M4 37H44M14 10V46M34 10V46" fill="none" />
    </g>
  ),
  // signed contract
  VMS: (
    <g {...o}>
      <path d="M8 3H32L40 11V46H8Z" fill={DYE.cotton} />
      <path d="M32 3V11H40" fill="#d6d9ea" />
      <path d="M14 14H27M14 20H34" fill="none" stroke="#7f88b8" strokeWidth="2.4" />
      <path d="M13 33c3-8 6-8 5-2s3 4 5-1 3-1 4 1 3 0 5-1" fill="none" stroke={DYE.sky} strokeWidth="2.6" />
      <circle cx="34" cy="37" r="5" fill={DYE.lac} />
    </g>
  ),
  // desk phone
  CRM: (
    <g {...o}>
      <path d="M12 18H36L43 44H5Z" fill={DYE.lac} />
      <path d="M3 17C3 5 45 5 45 17V21H34V15H14V21H3Z" fill={DYE.lac} />
      <circle cx="24" cy="29" r="8" fill={DYE.cotton} />
      <path d="M24 25v0M20 28v0M28 28v0M21.5 32.5v0M26.5 32.5v0" strokeWidth="2.6" />
    </g>
  ),
  // taped carton
  WMS: (
    <g {...o}>
      <path d="M4 13L10 5H38L44 13V46H4Z" fill={OBJ.bead.mid} />
      <path d="M4 13L10 5H38L44 13Z" fill={OBJ.bead.light} />
      <path d="M20 5H28L29.5 13V25L24.5 22 19 25V13Z" fill={DYE.turmeric} />
      <path d="M9 34h7M9 39h11" fill="none" strokeWidth="2.2" />
    </g>
  ),
  // truck
  TMS: (
    <g {...o}>
      <path d="M1 2H28V26H1Z" fill={DYE.sky} />
      <path d="M28 7H39L47 16V26H28Z" fill={DYE.cotton} />
      <path d="M32.5 10.5H38L42.5 16H32.5Z" fill={DYE.sky} />
      <circle cx="11" cy="27" r="5.5" fill={DARK} stroke={DYE.cotton} strokeWidth="2" />
      <circle cx="37" cy="27" r="5.5" fill={DARK} stroke={DYE.cotton} strokeWidth="2" />
    </g>
  ),
  // staff pass
  HRMS: (
    <g {...o}>
      <path d="M16 0L24 6 32 0" fill="none" stroke={DYE.leaf} strokeWidth="4" />
      <path d="M7 5H41V42H7Z" fill={DYE.cotton} />
      <path d="M7 5H41V9H7Z" fill={DYE.leaf} />
      <circle cx="24" cy="16" r="5" fill={OBJ.bead.mid} />
      <path d="M13 32c0-13 22-13 22 0Z" fill={DYE.sky} />
    </g>
  ),
  // thick ledger
  ERP: (
    <g {...o}>
      <path d="M9 4H42V41H9Z" fill={DYE.leaf} />
      <path d="M9 4C4 4 4 46 9 46H42V40H9" fill={DYE.cotton} />
      <path d="M9 43H42" fill="none" stroke="#7f88b8" />
      <path d="M4 7C5 3 7 4 9 4H42V38H9C6 38 5 40 4.5 42Z" fill={DYE.leaf} />
      <path d="M16 11H35V20H16Z" fill={DYE.cotton} />
      <path d="M30 38V46L33 43 36 46V38" fill={DYE.lac} />
      <path d="M20 15.5H31" fill="none" />
    </g>
  ),
};

/** Brass cup or steel bar, seen from the front. */
function Pull({ x, y, w, h, bar }: { x: number; y: number; w: number; h: number; bar?: boolean }) {
  if (bar) {
    const t = h * 0.42;
    return (
      <>
        <rect x={x - w / 2} y={y + h * 0.42} width={w} height={t} rx={t / 2} fill={DARK} opacity=".3" />
        <path d={`M${x - w * 0.36} ${y + h * 0.15}v${h * 0.4}M${x + w * 0.36} ${y + h * 0.15}v${h * 0.4}`} stroke="#4c5589" strokeWidth={t * 0.9} />
        <rect x={x - w / 2} y={y + h * 0.16} width={w} height={t} rx={t / 2} fill="#eef0f8" stroke="#4c5589" strokeWidth="1.2" />
      </>
    );
  }
  return (
    <>
      <path d={`M${x - w / 2} ${y + h}v${-h * 0.35}q0 ${-h * 0.65} ${h * 0.65} ${-h * 0.65}h${w - h * 1.3}q${h * 0.65} 0 ${h * 0.65} ${h * 0.65}v${h * 0.35}z`} fill={OBJ.bead.mid} stroke={OBJ.bead.ink} strokeWidth="1.2" />
      <path d={`M${x - w / 2 + h * 0.6} ${y + h * 0.3}h${w - h * 1.2}`} stroke="#f6dcb4" strokeWidth={Math.max(1.2, h * 0.13)} strokeLinecap="round" />
    </>
  );
}

interface Props {
  k: number;
  g: Geo;
  /** where the loop finds the moving parts */
  part: (key: string) => (n: SVGElement | null) => void;
}

/** Seen from above and in front: a bare steel top as deep as the layer that will lie on it, then the face. */
export const Cabinet = memo(function Cabinet({ k, g, part }: Props) {
  const { cab, row, edge, rail, pitch } = g;
  const { w, foot, card, drawer, lower } = cab;
  const paint = PAINT[k];
  const mid = w / 2;
  const box = { x: row ? 7 : 3, w: w - (row ? 14 : 6) };
  const kind = k % 3; // bought in different years
  const pullW = Math.min(kind === 1 ? 54 : 44, w * (kind === 1 ? 0.6 : 0.52));
  const pullH = row ? 13 : 9;
  const side = row ? 5 : 2.5;
  // the back edge leans in to the middle of the row, as the whole row does
  const lean = (x: number) => g.lean * (1 - (2 * (pitch * k + (pitch - w) / 2 + x)) / g.W);
  const inset = row ? 8 : 3.5; // every top gets narrower towards the back
  const [bl, br] = [inset + lean(0), w - inset + lean(w)];
  const lip = row ? 9 : 6;
  const back = rail - 4;
  const deep = edge - back;
  const face = (y: number, h: number, key: string) => (
    <g key={key}>
      <rect x={box.x} y={y} width={box.w} height={h} rx="1.5" fill={paint.front} stroke={LINE} strokeWidth="1.5" />
      <path d={`M${box.x + 2} ${y + 2}H${box.x + box.w - 2}`} stroke="#fff" strokeOpacity=".6" strokeWidth="1.6" />
      <path d={`M${box.x + 2} ${y + h - 2}H${box.x + box.w - 2}`} stroke={DARK} strokeOpacity=".16" strokeWidth="2" />
      <Pull x={mid} y={y + h / 2 - pullH * 0.6} w={pullW} h={pullH} bar={kind === 1} />
    </g>
  );
  return (
    <svg className="absolute left-0 top-0 overflow-visible" width={w} height={g.H} aria-hidden>
      <defs>
        {/* the light comes from the front; at the back it lies in the shade of the rail */}
        <linearGradient id="sel-deep" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor={DARK} stopOpacity=".42" />
          <stop offset=".3" stopColor={DARK} stopOpacity=".1" />
          <stop offset=".6" stopColor="#fff" stopOpacity=".12" />
          <stop offset="1" stopColor="#fff" stopOpacity=".5" />
        </linearGradient>
      </defs>
      {/* floor shadow, feet */}
      <path d={`M-2 ${foot + 2}H${w + 2}L${w + 6} ${foot + 9}H3Z`} fill={DARK} />
      {[0.12, 0.88].map((f) => (
        <rect key={f} x={w * f - (row ? 6 : 4)} y={foot - 1} width={row ? 12 : 8} height={7} fill="#4c5589" />
      ))}

      {/* bare top: pressed panel, four rivets */}
      <path d={`M0 ${edge}L${bl} ${back}H${br}L${w} ${edge}Z`} fill={paint.top} stroke={LINE} strokeWidth="1.5" />
      <path d={`M0 ${edge}L${bl} ${back}H${br}L${w} ${edge}Z`} fill="url(#sel-deep)" />
      <path d={`M1 ${edge - 1}L${bl + 1} ${back}`} stroke="#fff" strokeOpacity=".7" strokeWidth="2" />

      <rect x="0" y={edge} width={w} height={foot - edge} fill={paint.front} stroke={LINE} strokeWidth="1.5" />
      <rect x="1" y={edge} width={side} height={foot - edge} fill="#fff" opacity=".28" />
      <rect x={w - side} y={edge} width={side} height={foot - edge} fill={DARK} opacity=".2" />
      {/* the top's rounded front lip, which sticks out over the face */}
      <rect x="-1" y={edge - lip / 2} width={w + 2} height={lip} rx={lip / 2.6} fill={paint.top} stroke={LINE} strokeWidth="1.5" />
      <path d={`M2 ${edge - lip * 0.22}H${w - 2}`} stroke="#fff" strokeOpacity=".95" strokeWidth={lip * 0.3} strokeLinecap="round" />
      <path d={`M1 ${edge + lip / 2 + 1.5}H${w - 1}`} stroke={DARK} strokeOpacity=".28" strokeWidth="3" />
      {/* air slots, behind the hem once the layer is on */}
      {[0.3, 0.55, 0.8].map((f) => (
        <path key={f} d={`M${w * 0.26} ${lerp(edge + lip / 2, card.y, f)}H${w * 0.74}`} stroke={DARK} strokeOpacity=".4" strokeWidth={row ? 3 : 2} strokeLinecap="round" />
      ))}

      {/* name card in its brass frame */}
      <rect x={row ? 4 : 2} y={card.y + 2} width={w - (row ? 6 : 3)} height={card.h} rx="2" fill={DARK} opacity=".28" />
      <rect x={row ? 3 : 1.5} y={card.y} width={w - (row ? 6 : 3)} height={card.h} rx="2" fill={DYE.cotton} stroke={OBJ.bead.mid} strokeWidth={row ? 3 : 2} />
      <text x={mid} textAnchor="middle" fill={DARK} style={{ fontFamily: '"Anek Latin", Mukta, sans-serif', fontWeight: 700, fontSize: card.size, fontStretch: w < 48 ? "78%" : "96%", letterSpacing: 0 }}>
        <tspan x={mid} y={card.names ? card.y + 24 : card.y + card.h / 2 + card.size * 0.35}>
          {ORDER[k]}
        </tspan>
        {!!card.names &&
          systemName(k)
            .split(" ")
            .map((word, i) => (
              <tspan key={word} x={mid} y={card.y + 40 + i * 15} style={{ fontSize: card.names, fontWeight: 500, fontStretch: "86%" }}>
                {word}
              </tspan>
            ))}
      </text>

      {lower.h > 20 && face(lower.y, lower.h, "deep")}

      {/* working drawer: the dark inside, the thing it keeps, the front that slides */}
      <rect x={box.x} y={drawer.y} width={box.w} height={drawer.h} rx="1.5" fill={DARK} />
      <svg x={mid - cab.thing / 2} y={drawer.y + 3} width={cab.thing} height={cab.thing} viewBox="0 0 48 48">
        {THINGS[ORDER[k]]}
      </svg>
      {/* what was filed today, each with a tab in the colour of its thread */}
      {k === ERP &&
        RUNS.map((r, i) => {
          const wide = (box.w - (row ? 10 : 4)) / 4;
          const x = box.x + (row ? 5 : 2) + wide * i;
          const y = drawer.y + cab.pull * AJAR - (row ? 14 : 11) + (i % 2) * 2;
          return (
            <g key={r.name} ref={part(`filed${i}`)} visibility="hidden">
              <path d={`M${x} ${drawer.y + drawer.h - 4}V${y}H${x + wide}V${drawer.y + drawer.h - 4}Z`} fill={DYE.turmeric} stroke={DARK} strokeWidth="1.3" />
              <path d={`M${x + 1} ${y + 3.4}H${x + wide - 1}`} stroke={r.thread} strokeWidth="4.5" />
            </g>
          );
        })}
      <g ref={part(`front${k}`)} style={{ transformBox: "fill-box", transformOrigin: "50% 0" }}>
        <rect ref={part(`shade${k}`)} x={box.x + 1} y={drawer.y + drawer.h} width={box.w - 2} height={7} fill={DARK} opacity="0" />
        {face(drawer.y, drawer.h, "working")}
      </g>
    </svg>
  );
});
