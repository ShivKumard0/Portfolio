/** The approver's desk, the deadline and the next person up in <OncBills />. */
import { DYE } from "../../ui/weave";
import { OBJ } from "../hero/UntanglePapers";
import { BILLS, STUCK, climb, trayPt } from "./OncBillsArt";
import type { Geo, Tray } from "./OncBillsArt";
import type { Reg } from "./OncPhoneLayout";

const wood = OBJ.bead;
const PINK = BILLS[STUCK].edge;
const PAPERS = [
  { fill: "#f4efe0", line: "#b7ad92" },
  { fill: "#e2c48f", line: "#a98044" },
  { fill: "#dfe9f3", line: "#8ea6bd" },
];

/** A closed envelope, drawn round its own middle. */
export function Envelope({ w, h, tone, stripe }: { w: number; h: number; tone: number; stripe?: boolean }) {
  const { fill, line } = PAPERS[tone];
  return (
    <g>
      <rect x={-w / 2} y={-h / 2 + 2.5} width={w} height={h} rx="3" fill="rgb(5 7 40 / .4)" />
      <rect x={-w / 2} y={-h / 2} width={w} height={h} rx="3" fill={fill} stroke={line} />
      <path d={`M${-w / 2 + 2} ${h / 2 - 1}L-6 ${h * 0.04}M${w / 2 - 2} ${h / 2 - 1}L6 ${h * 0.04}`} stroke={line} fill="none" />
      <path d={`M${-w / 2} ${-h / 2 + 1}L0 ${h * 0.12}L${w / 2} ${-h / 2 + 1}`} fill={fill} stroke={line} strokeWidth="1.4" strokeLinejoin="round" />
      {stripe && <path d={`M${-w / 2 + 3} ${-h / 2 + 2.5}H${w / 2 - 3}`} stroke={DYE.lac} strokeWidth="3" strokeDasharray="8 8" />}
    </g>
  );
}

const Back = ({ t }: { t: Tray }) => (
  <g>
    <path d={`M${t.x + 12} ${t.base - t.lip - 20}H${t.x + t.w - 12}L${t.x + t.w} ${t.base - 4}H${t.x}Z`} fill="#4a2b0f" />
    <path d={`M${t.x + 12} ${t.base - t.lip - 20}H${t.x + t.w - 12}`} stroke={wood.mid} strokeWidth="4" strokeLinecap="round" />
    <path d={`M${t.x + 12} ${t.base - t.lip - 20}L${t.x + 1} ${t.base - t.lip}V${t.base}L${t.x + 12} ${t.base - 12}Z`} fill={wood.dark} />
    <path d={`M${t.x + t.w - 12} ${t.base - t.lip - 20}L${t.x + t.w - 1} ${t.base - t.lip}V${t.base}L${t.x + t.w - 12} ${t.base - 12}Z`} fill={wood.dark} />
  </g>
);

/** Front board with a dip for the hand, and the shelf it stands on. */
const Front = ({ t }: { t: Tray }) => {
  const top = t.base - t.lip;
  const m = t.x + t.w / 2;
  const d = t.lip * 0.26;
  return (
    <g>
      <path d={`M${t.x} ${top}H${m - 34}q8 0 12 ${d / 2}t12 ${d / 2}h20q8 0 12 ${-d / 2}t12 ${-d / 2}H${t.x + t.w}V${t.base}H${t.x}Z`} fill={wood.mid} stroke={wood.ink} strokeWidth="1" />
      <path d={`M${t.x + 1} ${top + 1.5}H${m - 34}q8 0 12 ${d / 2}t12 ${d / 2}h20q8 0 12 ${-d / 2}t12 ${-d / 2}H${t.x + t.w - 1}`} fill="none" stroke={wood.light} strokeWidth="2" />
      <path d={`M${t.x + 8} ${top + t.lip * 0.52}q${t.w * 0.3} 5 ${t.w * 0.55} 0t${t.w * 0.35} 1M${t.x + 10} ${top + t.lip * 0.78}q${t.w * 0.2} -4 ${t.w * 0.4} 0t${t.w * 0.46} -1`} fill="none" stroke={wood.dark} strokeOpacity=".6" />
      <rect x={t.x - 12} y={t.base} width={t.w + 24} height="6" rx="1.5" fill={wood.light} />
      <rect x={t.x - 12} y={t.base + 4} width={t.w + 24} height="3" fill={wood.dark} />
    </g>
  );
};

const box = "pointer-events-none absolute left-0 top-0 h-px w-px overflow-visible";

/** Everything that sits behind the slip: shelves, old post, deadline, the dashed way up. */
export function TraysBack({ g, reg }: { g: Geo; reg: Reg }) {
  const p = g.phone;
  const [lx, ly] = trayPt(g.low, g);
  const x = g.deadline;
  const { y: top, foot } = g.flag;
  const way = Array.from({ length: 25 }, (_, i) => climb(g, i / 24).map((v) => v.toFixed(1)).join(" "));
  const [ex, ey] = climb(g, 1);
  const k = p ? 0.62 : 1;
  return (
    <svg className={box} aria-hidden>
      {/* the deadline: a row of stitches the light has to cross */}
      <path d={`M${x} ${top}V${foot}`} stroke="#5a3a00" strokeOpacity=".6" strokeWidth={p ? 4 : 5} strokeDasharray={p ? "9 7" : "13 9"} transform="translate(1 1.5)" />
      <path d={`M${x} ${top}V${foot}`} stroke={DYE.turmeric} strokeWidth={p ? 3.4 : 4.4} strokeDasharray={p ? "9 7" : "13 9"} />

      {/* before anything moves: which bill will have to take the detour */}
      {!p && (
        <g ref={reg("lead")}>
          <path d={`M528 74C534 38 640 40 ${lx - 72} 66C${lx - 22} 84 ${lx} 150 ${lx} ${ly - 24}`} fill="none" stroke={PINK} strokeWidth="2.6" strokeDasharray="7 8" strokeLinecap="round" />
          <path d={`M${lx - 9} ${ly - 34}L${lx} ${ly - 22}L${lx + 9} ${ly - 34}`} fill="none" stroke={PINK} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
          <text fill={PINK} fontSize="17" fontWeight="600" x={lx + 14} y="196">
            <tspan>Needs an</tspan>
            <tspan x={lx + 14} dy="21">approval</tspan>
          </text>
        </g>
      )}

      <Back t={g.low} />
      <Back t={g.high} />
      {/* post that was here before */}
      <g transform={`translate(${lx - 24 * k} ${ly + 20 * k}) rotate(-7)`}>
        <Envelope w={104 * k} h={62 * k} tone={1} />
      </g>
      <g transform={`translate(${lx + 24 * k} ${ly + 23 * k}) rotate(6)`}>
        <Envelope w={104 * k} h={62 * k} tone={2} />
      </g>

      <defs>
        <clipPath id="onc-way">
          <rect ref={reg("way")} x={lx} y={-60} width={0} height={600} />
        </clipPath>
      </defs>
      <g clipPath="url(#onc-way)" fill="none" stroke={DYE.cotton} strokeWidth={p ? 2 : 2.6} strokeLinecap="round" strokeLinejoin="round">
        <path d={`M${way.join("L")}`} strokeDasharray={p ? "5 6" : "7 8"} />
        <path d={`M${ex - 10 * k} ${ey - 9 * k}L${ex} ${ey + 2}L${ex + 9 * k} ${ey - 11 * k}`} />
      </g>
    </svg>
  );
}

/** The deadline's flag, over the lamp and its beam so the word can always be read. */
export function Flag({ g, reg }: { g: Geo; reg: Reg }) {
  const p = g.phone;
  const x = g.deadline;
  const top = g.flag.y;
  // on a phone the flag flies back over the approver, so nothing ever covers it
  const flag = p ? { w: 80, h: 26, y: top, x: x - 80, dir: -1 } : { w: 104, h: 34, y: top + 2, x, dir: 1 };
  return (
    <svg className={box} aria-hidden>
      <g ref={reg("flag")} style={{ transformOrigin: `${x}px ${flag.y}px` }}>
        <path d={`M${x} ${flag.y}h${flag.w * flag.dir}l${-flag.h * 0.32 * flag.dir} ${flag.h / 2}l${flag.h * 0.32 * flag.dir} ${flag.h / 2}h${-flag.w * flag.dir}z`} fill="#5c1230" stroke={DYE.lac} strokeWidth="1.5" />
        <path d={`M${x + 4 * flag.dir} ${flag.y + 4}h${(flag.w - 14) * flag.dir}M${x + 4 * flag.dir} ${flag.y + flag.h - 4}h${(flag.w - 14) * flag.dir}`} stroke={DYE.turmeric} strokeWidth="1.4" strokeDasharray="4 3" />
        <text x={flag.x + (p ? 16 : 11)} y={flag.y + flag.h / 2 + (p ? 5 : 6)} fill={DYE.cotton} fontSize={p ? 14.5 : 18} fontWeight="600">
          Deadline
        </text>
      </g>
    </svg>
  );
}

/** Everything in front of the slip: the post that buries it, the tray boards, the stamp. */
export function TraysFront({ g, reg }: { g: Geo; reg: Reg }) {
  const p = g.phone;
  const [lx, ly] = trayPt(g.low, g);
  const [hx] = trayPt(g.high, g);
  const k = p ? 0.66 : 1;
  const size = p ? 15 : 18;
  const name = { fill: "rgb(var(--ink))", fontSize: size, fontWeight: 600, textAnchor: "middle" as const };
  const sw = p ? 72 : 98;
  const sh = p ? 24 : 32;
  return (
    <svg className={box} aria-hidden>
      {[
        [-13, 26, -5, 0],
        [12, 20, 5, 1],
        [-3, 14, -2, 2],
      ].map(([x, y, r, tone], i) => (
        <g key={i} ref={reg(`post${i}`)} style={{ opacity: 0 }}>
          <g transform={`translate(${lx + x * k} ${ly + (y + 2) * k}) rotate(${r})`}>
            <Envelope w={114 * k} h={66 * k} tone={tone} stripe={i === 2} />
          </g>
        </g>
      ))}
      <Front t={g.low} />
      <Front t={g.high} />
      <text x={lx} y={g.low.base + 8 + size} {...name}>Approver</text>
      <text x={hx} y={g.high.base + 8 + size} {...name}>Next person up</text>
      <g ref={reg("stamp")} style={{ opacity: 0, transformOrigin: `${hx}px ${g.high.base - g.high.lip}px` }}>
        <rect x={hx - sw / 2} y={g.high.base - g.high.lip - sh * 0.62} width={sw} height={sh} rx="3" fill="#f3fff8" stroke="#0a6844" strokeWidth={p ? 2 : 3} />
        <text x={hx} y={g.high.base - g.high.lip - sh * 0.62 + sh / 2 + (p ? 5 : 6)} fill="#0a6844" fontSize={p ? 14.5 : 18} fontWeight="700" textAnchor="middle">
          Approved
        </text>
      </g>
    </svg>
  );
}
