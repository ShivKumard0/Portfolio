/** The things in <OncPhone />: the phone, the tidy slips, the two desks, the stamps and the clock. */
import { memo } from "react";
import type { ReactNode } from "react";
import { DYE, weave } from "../../ui/weave";
import type { Dye } from "../../ui/weave";
import { OBJ } from "../hero/UntanglePapers";
import { BILLS, REPAID, coinCloth } from "./OncBillsArt";
import { Loom } from "./OncBillsCard";
import { Envelope } from "./OncBillsTrays";
import type { Plan, Reg } from "./OncPhoneLayout";

const wood = OBJ.bead;
const DARK = "#3a2413";
const CASE = 4;

/** The camera's window, measured from the phone's own corner. */
export const camera = (p: Plan) => {
  const top = CASE + (p.narrow ? 7 : 8);
  return { x: CASE + 6, y: top, w: p.device.w - 2 * (CASE + 6), h: p.device.h - top * 2 - p.device.bar };
};

const corners = (w: number, h: number) =>
  [
    [6, 6, 1, 1],
    [w - 6, 6, -1, 1],
    [6, h - 6, 1, -1],
    [w - 6, h - 6, -1, -1],
  ].map(([x, y, a, b]) => ({ d: `M${x} ${y + 16 * b}V${y + 3 * b}q0 ${-3 * b} ${3 * a} ${-3 * b}H${x + 16 * a}`, a, b }));

/** The phone. `children` is the layer of flat bills its camera sees. */
export const Device = memo(function Device({ p, reg, children }: { p: Plan; reg: Reg; children: ReactNode }) {
  const { w, h, bar, end } = p.device;
  const c = camera(p);
  const total = REPAID.reduce((sum, k) => sum + Number(BILLS[k].amount.replace(/\D/g, "")), 0).toLocaleString("en-IN");
  const least = (size: number) => Math.max(size, 14.6 / end.scale); // it is smaller on a phone, its words are not
  return (
    <>
      <div className="absolute inset-0" ref={reg("glow")} style={{ borderRadius: 24, boxShadow: "0 14px 22px -8px rgb(4 6 34 / .7)" }} />
      {[46, 78].map((y) => (
        <div key={y} className="absolute" style={{ right: -2.5, top: y, width: 4, height: 22, borderRadius: 2, background: "#a86a00" }} />
      ))}
      <div className="absolute inset-0" style={{ borderRadius: 24, background: "linear-gradient(115deg, #ffd873, #ffc63d 30%, #ffc63d 72%, #eab02a)", boxShadow: "inset 0 0 0 1px rgb(168 106 0 / .55), inset 0 1.5px 0 #ffe9a8" }} />
      <div className="absolute" style={{ inset: CASE, borderRadius: 20, background: "#0b0e38" }} />
      <div className="absolute overflow-hidden" style={{ left: c.x, top: c.y, width: c.w, height: c.h + bar, borderRadius: 13, background: DYE.deep }}>
        <div className="absolute left-0 top-0 overflow-hidden" style={{ width: c.w, height: c.h, background: "#2c348a" }}>
          <div ref={reg("lens")} className="absolute left-0 top-0" style={{ transformOrigin: "0 0" }}>
            {children}
          </div>
          <div ref={reg("flash")} className="absolute inset-0 bg-white opacity-0" style={{ willChange: "opacity" }} />
          <svg className="absolute inset-0" width={c.w} height={c.h} fill="none" strokeWidth="3" strokeLinecap="round">
            {corners(c.w, c.h).map(({ d }, i) => (
              <g key={i} ref={reg(`mark${i}`)}>
                <path d={d} stroke="rgb(11 14 56 / .55)" strokeWidth="5.5" />
                <path d={d} stroke={DYE.turmeric} />
              </g>
            ))}
          </svg>
        </div>
        <p className="absolute inset-x-0 bottom-0 text-center font-semibold" style={{ height: bar, background: DYE.deep, color: DYE.cotton, fontSize: 15, lineHeight: `${bar + 1}px`, margin: 0 }}>
          Scan a bill
        </p>
        {/* nothing is left to scan: the bills are on their way */}
        <div ref={reg("sent")} className="absolute -inset-px opacity-0" style={{ willChange: "opacity", background: DYE.deep, color: DYE.cotton }}>
          <div ref={reg("sentWords")} className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <svg ref={reg("papers")} width="62" height="44" viewBox="0 0 62 44" style={{ flex: "none" }}>
              {BILLS.map((b, k) => (
                <g key={k} transform={`translate(${6 + k * 10} ${10 - k * 2})`}>
                  <rect width="22" height="30" rx="1.5" fill="#fffdf4" stroke={DYE.deep} strokeWidth="1.5" />
                  <path d="M0.8 2.500h20.400" stroke={b.edge} strokeWidth="4" />
                </g>
              ))}
            </svg>
            <b className="font-display" style={{ fontSize: 19, lineHeight: "22px", marginTop: 12 }}>
              {BILLS.length} bills
              <br />
              <span className="relative inline-block">
                <span ref={reg("submitted")} className="inline-block">submitted</span>
                <span ref={reg("approved")} className="absolute inset-0 opacity-0">approved</span>
              </span>
            </b>
            <span className="font-semibold" style={{ fontSize: least(15), lineHeight: "18px", marginTop: 8 }}>Sample</span>
          </div>
        </div>
        {/* the ending */}
        <div ref={reg("message")} className="absolute -inset-px flex flex-col items-center justify-center text-center opacity-0" style={{ willChange: "opacity", background: DYE.cotton, color: DYE.indigo }}>
          {REPAID.length === 1 && (
            <span className="font-semibold" style={{ fontSize: 17, lineHeight: "20px", paddingTop: 5, borderTop: `5px solid ${BILLS[REPAID[0]].edge}` }}>
              {BILLS[REPAID[0]].item}
            </span>
          )}
          <b className="font-display" style={{ fontSize: 36, lineHeight: "40px", marginTop: 6 }}>₹{total}</b>
          <span className="font-semibold" style={{ fontSize: 17, lineHeight: "19px" }}>
            is back on
            <br />
            your card
          </span>
          <span className="font-semibold" style={{ fontSize: least(14.5), lineHeight: "18px", marginTop: 6, color: "#3e4480" }}>Sample</span>
        </div>
      </div>
      <div className="absolute" style={{ left: w / 2 - 3, top: CASE + 1.5, width: 5, height: 5, borderRadius: 3, background: "#3d489c" }} />
    </>
  );
});

/** The coin woven into the wallet, turned to gold. */
const GOLD: Partial<Record<Dye, Dye>> = { leaf: "leaf", turmeric: "indigo", deep: "turmeric" };
/** The money itself: one woven coin that leaves the phone and drops into its wallet. Its origin is its middle. */
export const Coin = memo(function Coin({ d, z, near }: { d: number; z: number; near: boolean }) {
  const inner = d - 7;
  return (
    <div className="absolute" style={{ left: -d / 2, top: -d / 2, width: d, height: d, borderRadius: "50%", background: "linear-gradient(135deg, #ffe28a, #ffc63d 45%, #d99a14)", boxShadow: "inset 0 0 0 1px #a86a00" }}>
      <div className="absolute overflow-hidden" style={{ inset: 3.5, borderRadius: "50%" }}>
        <Loom w={inner} h={inner} z={z} near={near} paint={(ctx) => weave(ctx, { x: 0, y: 0, w: inner, h: inner }, inner / 17, (x, y) => GOLD[coinCloth(x + 0.5, y)] ?? "turmeric", [], 5, 0.12)} />
      </div>
    </div>
  );
});

const CONDENSED = { fontFamily: '"Anek Latin", Mukta, sans-serif', fontStretch: "75%", fontSize: 14.5 };

export const WORDS = {
  "": ["#fffdf4", "#1b2160"],
  Submitted: ["#e4e1d3", "#1b2160"],
  Approved: ["#0a6844", "#ffffff"],
  Late: ["#a81b58", "#ffffff"],
} as const;
export type Word = keyof typeof WORDS;

/** The bill after it has been read: same facts, same paper colour, and how far it has got. */
export const Slip = memo(function Slip({ k, p, reg }: { k: number; p: Plan; reg: Reg }) {
  const b = BILLS[k];
  const small = p.narrow;
  const line = small ? { ...CONDENSED, lineHeight: "17px" } : { fontSize: 16, lineHeight: "20px" };
  const strip = { height: small ? 21 : 23, fontWeight: 700, textAlign: "center" as const, ...(small ? { ...CONDENSED, fontSize: 14.5, lineHeight: "22px" } : { fontSize: 15, lineHeight: "24px" }) };
  return (
    <>
      {/* the rest of the paper, inside the wallet */}
      <div ref={reg(`tail${k}`)} className="absolute inset-x-0 opacity-0" style={{ willChange: "opacity", top: p.slip.h - 5, height: 26, background: "#fffdf4", boxShadow: "0 0 0 1px rgb(27 33 96 / .22)" }} />
      <div className="absolute inset-0 overflow-hidden" style={{ background: "#fffdf4", color: DYE.indigo, borderRadius: "4px 4px 2px 2px", boxShadow: "0 0 0 1px rgb(27 33 96 / .22), 0 3px 7px rgb(5 7 40 / .4)", fontWeight: 600, whiteSpace: "nowrap" }}>
        <div style={{ height: small ? 6 : 7, background: b.edge }} />
        <div style={{ padding: small ? "2px 0 0 5px" : "3px 0 0 9px" }}>
          <div style={line}>{b.item}</div>
          <div style={line}>{b.amount}</div>
        </div>
        <div ref={reg(`strip${k}`)} className="absolute inset-x-0 bottom-0 overflow-hidden" style={{ height: strip.height }}>
          <div ref={reg(`word${k}`)} style={strip} />
          {REPAID.includes(k) && (
            <div ref={reg(`paid${k}`)} className="absolute inset-0" style={{ ...strip, background: DYE.turmeric, color: DYE.indigo, transform: "translateY(101%)" }}>
              Paid back
            </div>
          )}
        </div>
      </div>
    </>
  );
});

const svg = "pointer-events-none absolute left-0 top-0 h-px w-px overflow-visible";
/** Each thing that moves is a layer of its own, painted once. */
const moves = { willChange: "transform, opacity", transformOrigin: "0 0" };

/** One thick plank seen from the front, with its name burnt in. */
function Plank({ x, y, w, h, name, nameX, plain }: { x: number; y: number; w: number; h: number; name: string; nameX: number; plain?: boolean }) {
  const clear = (nameX + 82 - x) / w; // the grain starts after the name
  const grain = (top: number, from: number, to: number, bend: number) => `M${x + w * from} ${y + top}q${(w * (to - from)) / 4} ${bend} ${(w * (to - from)) / 2} 0t${(w * (to - from)) / 2} ${bend / 3}`;
  return (
    <g>
      <rect x={x + 5} y={y + h} width={w - 10} height="7" fill="rgb(5 7 40 / .38)" />
      <rect x={x} y={y} width={w} height={h} rx="2" fill={wood.mid} />
      {!plain && <path d={`${grain(h * 0.36, 0.34, 0.66, 3)}${grain(h * 0.62, 0.42, 0.97, -4)}${grain(h * 0.4, 0.72, 0.99, 3)}${grain(h * 0.78, clear, 0.5, -2)}`} fill="none" stroke={wood.dark} strokeOpacity=".55" strokeWidth="1.1" />}
      <path d={`M${x + 1} ${y + 1.5}H${x + w - 1}`} stroke={wood.light} strokeWidth="3" />
      <path d={`M${x + 1} ${y + h - 1}H${x + w - 1}`} stroke={wood.dark} strokeWidth="2" />
      <text x={nameX} y={y + h / 2 + 4.5} fill={wood.ink} fontSize="16" fontWeight="700">
        {name}
      </text>
    </g>
  );
}

/** A rubber stamp standing on its foot; its own origin is the middle of the foot. */
function Stamp({ w, h }: { w: number; h: number }) {
  return (
    <g transform={`scale(${w / 40} ${h / 54})`}>
      <path d="M-20 0h40v-5h-40z" fill="#0a6844" />
      <path d="M-20 -5h40v-13q0 -4 -4 -4h-9q-3 -5 -2 -12h-10q1 7 -2 12h-9q-4 0 -4 4z" fill={wood.mid} stroke={wood.ink} strokeWidth="1.2" />
      <path d="M-17 -8v-9q0 -2.500 3 -2.500h9" fill="none" stroke={wood.light} strokeWidth="2.200" strokeLinecap="round" />
      <circle cx="0" cy="-43" r="10.500" fill={wood.mid} stroke={wood.ink} strokeWidth="1.200" />
      <path d="M-5.500 -46.500a7 7 0 016 -4" fill="none" stroke={wood.light} strokeWidth="2.600" strokeLinecap="round" />
    </g>
  );
}

/** Both desks, and the dashed way from one to the other. */
export const Desks = memo(function Desks({ p, reg }: { p: Plan; reg: Reg }) {
  const { desk, high } = p;
  const floor = p.H;
  const y = high.y + high.h;
  const inner = { x: high.x + 6, w: high.w - 12 };
  const drawer = (floor - y - 40) / 2;
  return (
    <>
      <svg className={svg}>
        {/* behind both desks, so it never runs over a name */}
        <path ref={reg("trail")} fill="none" stroke={DYE.cotton} strokeWidth={p.narrow ? 2 : 2.6} strokeDasharray={p.narrow ? "5 6" : "7 8"} strokeLinecap="round" />
      </svg>
      <svg ref={reg("high")} className={svg} style={moves}>
        {!p.narrow && (
          <g>
            <path d={`M${inner.x} ${y}h${inner.w}V${floor}h-${inner.w}z`} fill={DARK} />
            <path d={`M${inner.x} ${y}h${inner.w}v9h-${inner.w}z`} fill="rgb(20 10 4 / .55)" />
            {/* the light comes from the upper left, as on everything here */}
            <path d={`M${inner.x + 1.5} ${floor}V${y + 8.5}h${inner.w - 1.5}`} fill="none" stroke="#b98546" strokeWidth="3" />
            {[0, 1].map((i) => (
              <g key={i}>
                <rect x={inner.x + 10} y={y + 18 + i * (drawer + 8)} width={inner.w - 20} height={drawer} rx="2" fill="none" stroke="#5a3514" strokeWidth="2" />
                <path d={`M${high.x + high.w / 2 - 13} ${y + 34 + i * (drawer + 8)}h26`} stroke="#7a5528" strokeWidth="5" strokeLinecap="round" />
              </g>
            ))}
          </g>
        )}
        <Plank {...high} plain name="Next person up" nameX={p.narrow ? 22 : high.x + (high.w - 107) / 2} />
      </svg>
      <svg className={svg}>
        <Plank {...desk} name="Approver" nameX={p.inside ? 14 : p.narrow ? 8 : 16} />
      </svg>
    </>
  );
});

/** x, how much higher than the last one, turn, colour. They lie over the foot of the slip: what it is for and how much stay readable. */
const POST = [
  [-6, 4, -6, 1],
  [7, 2, 5, 2],
  [-1, 0, -2, 0],
];

/** What lies on and over the slips: the other post, the clock and the two stamps. */
export const OnTop = memo(function OnTop({ p, reg }: { p: Plan; reg: Reg }) {
  const { stamp } = p;
  const [w, h, low] = p.narrow ? [58, 28, 22] : [80, 31, 27];
  const r = p.narrow ? 12 : 14;
  return (
    <>
      {POST.map(([x, y, turn, tone], i) => (
          <svg key={i} ref={reg(`post${i}`)} className={svg} style={{ ...moves, opacity: 0.001 }}>
            <g transform={`translate(${x * (w / 80)} ${low - y}) rotate(${turn})`}>
              <Envelope w={w} h={h} tone={tone} stripe={i === 2} />
            </g>
          </svg>
        ))}
        <svg ref={reg("clock")} className={svg} style={{ ...moves, opacity: 0.001 }}>
          <circle r={r + 1.5} cy="2" fill="rgb(5 7 40 / .4)" />
          <circle r={r} fill={DYE.cotton} stroke={DYE.indigo} strokeWidth="1.5" />
          <circle r={r - 3.2} fill="none" stroke="#d8d4c4" strokeWidth="4" />
          <circle ref={reg("ring")} r={r - 3.2} fill="none" stroke={DYE.turmeric} strokeWidth="4" pathLength={1} strokeDasharray="1 2" transform="rotate(-90)" />
          <path ref={reg("hour")} d={`M0 0V${-(r - 8.5)}`} stroke={DYE.indigo} strokeWidth="2.2" strokeLinecap="round" />
          <path ref={reg("minute")} d={`M0 0V${-(r - 6.2)}`} stroke={DYE.indigo} strokeWidth="1.8" strokeLinecap="round" />
        </svg>
        <svg ref={reg("stamp")} className={svg} style={moves}>
          <Stamp {...stamp} />
        </svg>
        <svg ref={reg("stamp2")} className={svg} style={moves}>
          <Stamp {...stamp} />
        </svg>
    </>
  );
});
