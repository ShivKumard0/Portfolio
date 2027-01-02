import { memo, type ReactNode } from "react";
import { CARD, LOOM, OBJ, TONES, type CardId, type Who } from "./SprintGameData";
import { LIP, type Layout } from "./SprintGameLayout";

const stroke = { fill: "none", strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
const SHADE = "#3C230A";

/** One moulded brick: round studs (one per point of effort), a flat top, a front, and a lip at the foot. */
const Mould = memo(function Mould({ who, cost, w, L }: { who: Who; cost: number; w: number; L: Layout }) {
  const t = TONES[who];
  const { stud, top, full } = L;
  const from = stud + top, h = full - from;
  const unit = w / cost, rx = unit * 0.27, ry = L.wide ? 3.2 : 2.4, foot = stud + top * 0.55;
  const studs = Array.from({ length: cost }, (_, i) => (i + 0.5) * unit);
  const ring = (k: number, y: number) => studs.map((x) => `M${x - rx * k} ${y}a${rx * k} ${ry * k} 0 1 1 ${2 * rx * k} 0a${rx * k} ${ry * k} 0 1 1 ${-2 * rx * k} 0Z`).join("");
  return (
    <svg className="absolute inset-0 overflow-visible" width={w} height={full} aria-hidden>
      <rect x="3" y={from + 6} width={w - 2} height={h + 1} rx="7" fill={SHADE} opacity=".2" />
      <rect x="2" y={from + 6} width={w - 4} height={h - 2} rx="6" fill={SHADE} opacity=".34" />
      <path d={`M5 ${stud}H${w - 5}L${w} ${from + 6}H0Z`} fill={`url(#sg-top-${who})`} />
      {studs.map((x) => (
        <path key={x} d={`M${x - rx} ${ry}V${foot}A${rx} ${ry} 0 0 0 ${x + rx} ${foot}V${ry}Z`} fill={`url(#sg-stud-${who})`} />
      ))}
      <path d={ring(1, ry)} fill={t.light} />
      <path d={ring(0.72, ry + 0.3)} fill="none" stroke={t.main} opacity=".8" />
      <rect y={from} width={w} height={h} rx="5" fill={t.edge} />
      <rect y={from} width={w} height={h - LIP} rx="5" fill={`url(#sg-front-${who})`} />
      <path d={`M4 ${from + 1.3}H${w - 4}`} stroke={t.light} strokeWidth="2.2" {...stroke} />
      <path d={`M1.2 ${from + 5}V${from + h - 11}`} stroke={t.light} strokeWidth="1.8" opacity=".8" {...stroke} />
    </svg>
  );
});

/** A brick with its words on the front. */
export const Brick = memo(function Brick({ id, L }: { id: CardId; L: Layout }) {
  const { who, cost } = CARD[id];
  const w = cost * L.u - 3;
  return (
    <span className="relative block" style={{ width: w, height: L.full }}>
      <Mould who={who} cost={cost} w={w} L={L} />
      <span className="absolute inset-x-0 flex items-center overflow-hidden" style={{ top: L.stud + L.top, height: L.front, color: OBJ.ink }}>
        <BrickFace id={id} L={L} />
      </span>
    </span>
  );
});

export const PENCIL = "#6B5B4A";

/** A brick of paper, dashed: one that is only being thought about, or the place for the first one. */
export function PaperBrick({ cost, L, color = PENCIL, size, children }: { cost: number; L: Layout; color?: string; size?: number; children: ReactNode }) {
  const { stud, full } = L;
  const w = cost * L.u - 3;
  const unit = w / cost;
  return (
    <span className="relative block" style={{ width: w, height: full }}>
      <svg className="absolute inset-0 overflow-visible" width={w} height={full} aria-hidden>
        <g fill="url(#sg-paper)" stroke={PENCIL} strokeWidth="2" strokeDasharray="6 4">
          <path d={Array.from({ length: cost }, (_, i) => `M${unit * (i + 0.23)} ${stud + 4}V3q0 -2 2 -2H${unit * (i + 0.77) - 2}q2 0 2 2V${stud + 4}`).join("")} />
          <rect x="1" y={stud} width={w - 2} height={full - stud - 1} rx="8" />
        </g>
      </svg>
      <span
        className="absolute inset-x-0 bottom-0 flex items-center justify-center whitespace-nowrap font-display font-extrabold leading-none"
        style={{ top: stud, color, fontSize: size ?? (!L.wide || cost < 3 ? (cost === 1 && L.u < 50 ? 16 : 20) : L.bh >= 50 ? 38 : 30) }}
      >
        {children}
      </span>
    </span>
  );
}

/** What a brick would do, and nothing else. */
export function Forecast({ id, L }: { id: CardId; L: Layout }) {
  const { cost, joy } = CARD[id];
  return (
    <PaperBrick cost={cost} L={L} color={joy > 0 ? "#1C6E46" : joy < 0 ? "#B5341F" : PENCIL}>
      {joy > 0 ? "+" : joy < 0 ? "−" : ""}{Math.abs(joy)}%
    </PaperBrick>
  );
}

/** The writing on a brick. Asides only where they fit at a size people can read. */
function BrickFace({ id, L }: { id: CardId; L: Layout }) {
  const { wide, bh, u, front } = L;
  const card = CARD[id];
  if (card.cost === 1)
    return (
      <span className="w-full text-center text-[14px] font-bold leading-[1.1]">
        {wide ? <>Bigger<br />logo</> : card.short}
      </span>
    );
  const big = card.cost === 5;
  const two = card.cost === 2;
  const tag = wide && card.tag && !two && (big || (bh >= 58 && u >= 62 && id !== "sales"));
  const title = big
    ? wide ? `${u >= 62 ? "text-[20px]" : "text-[17px]"} whitespace-nowrap leading-[1.05]` : u < 50 ? "text-[15px] leading-[1.08]" : "text-[17px] leading-[1.08]"
    : wide && !two ? `${bh >= 50 && !tag ? "text-[16px]" : "text-[15px]"} leading-[1.1]` : "text-[14px] leading-[1.1]";
  // On a narrow board only the long brick has room for its picture.
  const icon = big ? front * 0.86 : wide ? (two ? Math.min(22, bh * 0.4) : tag ? 28 : bh * 0.54) : u >= 54 && !two ? bh * 0.5 : 0;
  return (
    <span className={`flex w-full items-center justify-between ${two ? "gap-1" : "gap-1.5"} ${wide ? (two ? "px-2" : tag && !big ? "px-2.5" : "px-3") : "px-2"}`}>
      <span className="min-w-0">
        <span className={`block font-bold tracking-[-0.01em] [text-wrap:balance] ${title}`}>{wide && u >= 62 ? card.title : card.short ?? card.title}</span>
        {tag && <span className={`block whitespace-nowrap text-[14px] font-medium leading-none ${bh < 50 ? "" : big ? "mt-1" : "mt-0.5"}`}>{card.tag}</span>}
      </span>
      {icon > 0 && (
        <svg viewBox="0 0 40 40" width={Math.round(icon)} height={Math.round(icon)} className="shrink-0" aria-hidden>
          {ICON[id]}
        </svg>
      )}
    </span>
  );
}

const S = { ...stroke, stroke: OBJ.ink, strokeWidth: 2.4 };

/** One small picture for each request, in a box of 40. The same ones turn up on the phone. */
export const ICON: Partial<Record<CardId, ReactNode>> = {
  ceo: (
    <>
      <rect x="5" width="30" height="40" rx="14" fill="#FFFDF6" stroke="#8E2413" strokeWidth="1.6" />
      <rect x="10" y="5.6" width="20" height="29" rx="10" fill="url(#sg-sky)" />
      <path d="M10 27 C14 21 18 26 21 23 C24 20 27 24 30 25 V26 C30 31 26 34.6 20 34.6 C14 34.6 10 31 10 27Z" fill="#fff" />
      <path d="M10 22 L24 17.6 L26 19 L14 24Z" fill="#8D97AE" />
    </>
  ),
  ai: (
    <>
      <path d="M18 6 C19 15 23 19 32 20 C23 21 19 25 18 34 C17 25 13 21 4 20 C13 19 17 15 18 6Z" {...S} fill={OBJ.paper} />
      <path d="M32 3 V11 M28 7 H36" {...S} />
    </>
  ),
  checkout: (
    <>
      <path d="M3 8 H9 L14 27 H31 L35 13 H11" {...S} fill={OBJ.paper} />
      <path d="M17 33h0m11 0h0" {...S} strokeWidth="5.6" />
      <path d="M25 9 L20 17 L26 18 L21 27" {...S} stroke={LOOM.lac} />
    </>
  ),
  sales: (
    <>
      <rect x="6" y="3" width="28" height="34" rx="2" fill={OBJ.paper} stroke={OBJ.ink} strokeWidth="2.2" />
      <path d="M12 11 H28 M12 17 H22" {...S} />
      <path d="M12 28 C15 21 17 31 20 26 C22 23 24 29 28 25" {...S} stroke={TONES.brand.edge} />
    </>
  ),
  undo: <path d="M14 8 L6 16 L14 24 M7 16 H23 C31 16 34 22 34 26 C34 31 30 34 24 34" {...S} strokeWidth={3.6} />,
  debt: <path d="M14 8 L4 20 L14 32 M26 8 L36 20 L26 32 M22 10 L18 30" {...S} strokeWidth={3.2} />,
};
