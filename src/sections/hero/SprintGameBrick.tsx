import type { ReactNode } from "react";
import { OBJ, TONES, type CardId, type Tone } from "./SprintGameData";

/** One toy brick: studs on top (one per point of effort), a face, a hard edge. */
export function BrickBody({
  tone, cost, w, h, depth, stud, children, className = "",
}: {
  tone: Tone; cost: number; w: number; h: number; depth: number; stud: number;
  children?: ReactNode; className?: string;
}) {
  const unit = w / cost;
  return (
    <span className={`relative block ${className}`} style={{ width: w, height: h + depth + stud }}>
      <span
        className="absolute inset-x-0 bottom-0 rounded-[8px]"
        style={{ top: stud, background: tone.edge, boxShadow: "0 2px 1px rgba(60,35,10,.35), 0 9px 12px -4px rgba(60,35,10,.45)" }}
      />
      {Array.from({ length: cost }, (_, i) => (
        <span
          key={i}
          className="absolute top-0 rounded-t-[4px]"
          style={{
            left: unit * i + unit * 0.23, width: unit * 0.54, height: stud + 3,
            background: `linear-gradient(90deg, ${tone.light} 0 26%, ${tone.main} 26% 72%, ${tone.edge} 72%)`,
          }}
        />
      ))}
      <span
        className="absolute inset-x-0 flex items-center overflow-hidden rounded-[8px]"
        style={{ top: stud, height: h, background: tone.main, color: OBJ.ink, boxShadow: `inset 0 2px 0 ${tone.light}, inset 2px 0 0 ${tone.light}` }}
      >
        {children}
      </span>
    </span>
  );
}

const S = { fill: "none", stroke: OBJ.ink, strokeWidth: 2.4, strokeLinecap: "round", strokeLinejoin: "round" } as const;

export function BrickIcon({ id, size }: { id: CardId; size: number }) {
  const art: Partial<Record<CardId, ReactNode>> = {
    ceo: (
      <>
        <rect x="6" y="1.5" width="28" height="37" rx="13" fill={OBJ.paper} stroke={OBJ.ink} strokeWidth="2.4" />
        <rect x="11" y="7" width="18" height="26" rx="9" fill={TONES.brand.main} />
        <path d="M11 25 C15 20 18 24 21 22 C24 19 27 22 29 23 V24 C29 29 25 33 20 33 C15 33 11 30 11 25Z" fill="#fff" />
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
        <circle cx="17" cy="33" r="2.8" fill={OBJ.ink} /><circle cx="28" cy="33" r="2.8" fill={OBJ.ink} />
        <path d="M25 9 L20 17 L26 18 L21 27" {...S} />
      </>
    ),
    sales: (
      <>
        <rect x="6" y="4" width="28" height="32" rx="3" {...S} fill={OBJ.paper} />
        <path d="M12 12 H28 M12 18 H22" {...S} />
        <path d="M12 29 C15 22 17 32 20 27 C22 24 24 30 28 26" {...S} stroke={TONES.brand.edge} />
      </>
    ),
    undo: <path d="M14 8 L6 16 L14 24 M7 16 H23 C31 16 34 22 34 26 C34 31 30 34 24 34" {...S} strokeWidth={3.4} />,
    debt: <path d="M14 8 L4 20 L14 32 M26 8 L36 20 L26 32 M22 10 L18 30" {...S} strokeWidth={3} />,
  };
  if (!art[id]) return null;
  return (
    <svg viewBox="0 0 40 40" width={size} height={size} className="shrink-0" aria-hidden>
      {art[id]}
    </svg>
  );
}
