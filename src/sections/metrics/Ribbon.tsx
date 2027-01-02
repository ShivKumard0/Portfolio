/** The woven tab under a panel. It slides out of a slot; the words ride near its foot. */
import { INK } from "./kit";

/** Sizes in screen px. The ribbon follows the hand one to one, so it never scales with the picture. */
export const RIBBON = {
  wide: { w: 56, rest: 48, travel: 44, stretch: 8, right: 18 },
  tight: { w: 50, rest: 34, travel: 24, stretch: 5, right: 8 },
};
/** How far above the strip's edge the slot is cut. */
export const LIP = 9;

interface Props {
  wide: boolean;
  /** distance from the right side of the panel */
  right: number;
  dye: string;
  pulled: boolean;
  /** slope of the paper edge the slot is cut along */
  tilt: number;
  body: (n: HTMLSpanElement | null) => void;
  canDrag: boolean;
}

export function Ribbon({ wide, right, dye, pulled, tilt, body, canDrag }: Props) {
  const r = wide ? RIBBON.wide : RIBBON.tight;
  const full = r.rest + r.travel + r.stretch + LIP;
  const weave = `repeating-linear-gradient(180deg, ${dye} 0 3px, rgba(255,255,255,.75) 3px 4px)`;
  const foot = `polygon(0 0, 100% 0, 100% 100%, 50% calc(100% - 8px), 0 100%)`;
  return (
    <span aria-hidden className="pointer-events-none absolute block" style={{ right, bottom: LIP, width: r.w, height: 0 }}>
      <span className="absolute block" style={{ left: -4, right: -4, top: -2, height: 4, background: "rgba(31,29,26,.62)", transform: `rotate(${tilt}deg)` }} />
      {/* clipped at the slot, so the ribbon comes out of the paper instead of growing */}
      <span className="absolute left-0 top-0 block" style={{ width: r.w, height: full, clipPath: "inset(0 -8px -12px -8px)" }}>
        <span ref={body} className="absolute left-0 top-0 block will-change-transform" style={{ width: r.w, height: full }}>
          <span className="absolute inset-0 block" style={{ transform: "translate(2px,4px)", clipPath: foot, background: "rgba(27,33,96,.2)" }} />
          <span
            data-ribbon
            className="pointer-events-auto absolute inset-0 block"
            style={{ clipPath: foot, background: `${weave} 2px 0 / 3px 100% no-repeat, ${weave} calc(100% - 2px) 0 / 3px 100% no-repeat, linear-gradient(180deg, rgba(31,29,26,.2) 0, transparent 14px), repeating-linear-gradient(180deg, rgba(120,104,70,.12) 0 1px, transparent 1px 4px), #F7F5EE`, touchAction: canDrag ? "pan-down" : "pan-y" }}
          >
            <span className="absolute inset-x-0 flex items-center justify-center whitespace-nowrap font-sans font-semibold" style={{ bottom: wide ? 11 : 9, height: 18, marginInline: 6, background: "#F7F5EE", fontSize: 14, lineHeight: "18px", color: "#1B2160", gap: 3, letterSpacing: pulled && !wide ? "-.02em" : undefined }}>
              {pulled ? "Fold" : "Pull"}
              {!pulled && wide && (
                <svg width="9" height="12" viewBox="0 0 9 12" fill="none" stroke={INK} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M4.5 1.2V10M1.2 7L4.5 10.4 7.8 7" />
                </svg>
              )}
            </span>
          </span>
        </span>
      </span>
    </span>
  );
}
