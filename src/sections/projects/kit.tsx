import { useLayoutEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { glideIntoView, readRoom, useRoom } from "../../ui/stage/stage";
import { DYE } from "../../ui/weave";
import { PHONE, useMedia } from "./usePiece";

/* ── ikat, as an SVG pattern and as a CSS background ───────── */

const CELL = 2;
const COLS = 7;
const ROWS = 9;
/** Stepped diamond on a 7 by 9 grid. The dye stays the main colour, so it reads as "whose cloth is this". */
const thread = (x: number, y: number) => {
  const s = Math.abs(x - 3) / 3.5 + Math.abs(y - 4) / 4.5;
  return s < 0.3 ? DYE.turmeric : s < 0.56 ? DYE.deep : s > 0.7 && s < 1.02 ? DYE.cotton : "";
};
const runs: [number, number, number, string][] = [];
for (let y = 0; y < ROWS; y++) {
  for (let x = 0; x < COLS; x++) {
    const c = thread(x, y);
    const last = runs[runs.length - 1];
    if (last && last[1] === y && last[0] + last[2] === x && last[3] === c) last[2]++;
    else if (c) runs.push([x, y, 1, c]);
  }
}
const W = CELL * COLS;
const H = CELL * ROWS;

export function Ikat({ id, dye, size = 1, x = 0, y = 0 }: { id: string; dye: string; size?: number; x?: number; y?: number }) {
  return (
    <pattern id={id} x={x} y={y} width={W * size} height={H * size} patternUnits="userSpaceOnUse">
      <g transform={`scale(${size})`}>
        <rect width={W} height={H} fill={dye} />
        {runs.map(([x, y, n, c]) => (
          <rect key={`${x}.${y}`} x={x * CELL} y={y * CELL} width={n * CELL + 0.1} height={CELL + 0.1} fill={c === DYE.turmeric && dye === c ? DYE.madder : c} />
        ))}
        <path d={`M0 ${H - 0.5}H${W}M0 ${H / 2}H${W}`} stroke="rgba(6,6,36,.16)" />
      </g>
    </pattern>
  );
}

export const ikatImage = (dye: string) =>
  `url("data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns='http://www.w3.org/2000/svg' width='${W}' height='${H}'><rect width='${W}' height='${H}' fill='${dye}'/>${runs
      .map(([x, y, n, c]) => `<rect x='${x * CELL}' y='${y * CELL}' width='${n * CELL + 0.1}' height='${CELL + 0.1}' fill='${c === DYE.turmeric && dye === c ? DYE.madder : c}'/>`)
      .join("")}</svg>`
  )}")`;

/* ── shared parts ──────────────────────────────────────────── */

/** The one line that says what just happened. It is the only live region in a piece. */
export function Lead({ children }: { children: ReactNode }) {
  return (
    <p className="pc-lead font-semibold" aria-live="polite">
      {children}
    </p>
  );
}

/** Used only by YourNormal, which is no longer on the page. */
export function Caption({ children }: { children: ReactNode }) {
  return <p className="pc-caption text-ink-faint">{children}</p>;
}

export type Kind = "yard" | "scale" | "normal" | "monitor" | "files";

/** Name and subtitle above a piece, px. Together with the piece they fill one window. */
export const TITLE = 68;
/** How tall a piece is. The box that waits for its code uses the same sum. */
export function usePieceHeight(kind: Kind) {
  const { room, natural } = useRoom();
  const phone = useMedia(PHONE);
  const most = phone && (kind === "monitor" || kind === "files") ? 500 : 560;
  if (natural) return phone ? most : 520;
  return Math.min(most, room - TITLE);
}

/**
 * The first press brings the whole piece into view, with its name where there is room for both.
 * A piece that shows in full already stays where it is, so the button does not leave the finger.
 */
export function glide(piece: HTMLElement | null) {
  if (!piece) return;
  const { window: height, head } = readRoom();
  const { top, bottom } = piece.getBoundingClientRect();
  if (top >= head - 1 && bottom <= window.innerHeight + 1) return;
  const whole = piece.closest<HTMLElement>("[data-fit]");
  glideIntoView(whole && whole.offsetHeight <= height - head ? whole : piece);
}

export const NARROW = 520;
/**
 * A drawing of fixed size, fitted to the bottom centre of whatever room there is.
 * The ground around it is drawn 300 units past every edge, so there are never empty bars.
 */
export function useStage<G extends { W: number; H: number }>(wide: G, narrow: G) {
  const ref = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const node = ref.current!;
    const measure = () => {
      const w = node.clientWidth;
      const h = node.clientHeight;
      setBox((b) => (b.w === w && b.h === h ? b : { w, h }));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(node);
    return () => ro.disconnect();
  }, []);
  const tight = box.w > 0 && box.w < NARROW;
  const g = tight ? narrow : wide;
  const s = box.w ? Math.min(box.w / g.W, box.h / g.H) : 1;
  return {
    ref,
    box,
    g,
    s,
    tight,
    /** font size inside the art: never under 14.5px on screen */
    type: (base: number) => Math.max(14.5 / s, base),
    frame: { left: (box.w - g.W * s) / 2, top: box.h - g.H * s, width: g.W * s, height: g.H * s },
  };
}

/* Heights come from usePieceHeight. The stage takes whatever the line and the controls leave. */
export const PIECE_CSS = `
/* isolate: the lorries stack among themselves and never rise over the site's header or menus */
.pc{position:relative;isolation:isolate;display:flex;flex-direction:column;width:100%}
.pc-lead{flex:none;height:52px;font-size:18px;line-height:26px;margin-bottom:8px;text-wrap:balance}
.pc-stage{position:relative;overflow:hidden;width:100%;flex:1;min-height:0}
.pc-frame{position:absolute}
.pc-frame>svg{display:block;position:absolute;inset:0;width:100%;height:100%;overflow:visible}
/* its own layer, so a moving drawing does not make the cloth around it paint again */
.pc-stage svg[viewBox],.pc-stage>svg{will-change:transform}
.pc-caption{font-size:14px;line-height:20px;padding-top:8px;min-height:28px}
.pc-tray{position:relative}
.pc button{touch-action:manipulation}
.pc-text{min-height:44px;padding:0 2px;font-weight:600;font-size:16px;text-decoration:underline;text-decoration-thickness:2px;text-underline-offset:4px}
.pc-row{flex:none;margin-top:12px;display:flex;gap:12px;flex-direction:column}
.pc-row.pc-two{flex-direction:row}
.pc-row .sewn{flex:none;width:100%;height:56px;min-height:0;padding:2px 10px 0;white-space:nowrap;font-size:18px}
.pc-two .sewn{flex:1;width:0}
.pc-left{min-width:0}
.pc-slip{height:44px;padding:0 14px;display:flex;align-items:center;gap:10px;background:#fff;color:#1b2160;box-shadow:0 1px 2px rgb(20 14 8/.2),0 8px 14px -10px rgb(20 14 8/.45)}
.pc-slip-left{display:contents}
@media (min-width:640px){
  .pc-lead{height:28px;font-size:20px;line-height:28px}
  .pc-row,.pc-row.pc-two{flex-direction:row;align-items:center;justify-content:space-between;height:68px;gap:24px}
  .pc-row .sewn{flex:none;width:264px}
  .pc-left{flex:1}
  .pc-slip{height:64px;padding:0 18px}
}
/* a tap must not leave the button lifted */
@media (hover:none){.pc-row .sewn:hover{transform:none}}
/* two columns too narrow for the full drawing */
@media (min-width:1024px) and (max-width:1167px){
  .pc-lead{font-size:18px}
  .pc-row,.pc-row.pc-two{gap:16px}
  .pc-row .sewn{width:216px}
  .pc-slip{padding:0 14px}
  .pc-slip-left{display:flex;flex-direction:column;gap:7px}
  .pc-slip-left s{margin:0}
  .pc-slip-sum{margin-left:auto}
}

/* CapIntel: a brass rider on a wooden ruler */
.pc-rider{-webkit-appearance:none;appearance:none;display:block;width:100%;height:44px;margin:0;background:none;touch-action:pan-y;cursor:grab}
.pc-rider:active{cursor:grabbing}
.pc-rider::-webkit-slider-runnable-track{height:22px;border-radius:2px;border:1.5px solid #3b210b;background:repeating-linear-gradient(90deg,#3b210b 0 1.5px,transparent 1.5px calc((100% - 1.5px)/10)) 9.5px 0/calc(100% - 19px) 8px no-repeat,linear-gradient(#e0ab67 0 5px,#c98b4b 5px 16px,#a56c33 16px)}
.pc-rider::-moz-range-track{height:19px;border-radius:2px;border:1.5px solid #3b210b;background:repeating-linear-gradient(90deg,#3b210b 0 1.5px,transparent 1.5px calc((100% - 1.5px)/10)) 9.5px 0/calc(100% - 19px) 8px no-repeat,linear-gradient(#e0ab67 0 5px,#c98b4b 5px 16px,#a56c33 16px)}
.pc-rider::-webkit-slider-thumb{-webkit-appearance:none;width:22px;height:38px;margin-top:-9.5px;border-radius:4px;border:1.5px solid #3b210b;background:linear-gradient(90deg,transparent 9px,#3b210b 9px 10.5px,transparent 10.5px),linear-gradient(90deg,#f3cf7a 0 6px,#ffc63d 6px 13px,#c98f2e 13px);box-shadow:0 3px 0 rgb(27 33 96/.18);transition:transform .15s}
.pc-rider::-moz-range-thumb{width:19px;height:37px;border-radius:4px;border:1.5px solid #3b210b;background:linear-gradient(90deg,transparent 9px,#3b210b 9px 10.5px,transparent 10.5px),linear-gradient(90deg,#f3cf7a 0 6px,#ffc63d 6px 13px,#c98f2e 13px);box-shadow:0 3px 0 rgb(27 33 96/.18)}
.pc-rider:hover::-webkit-slider-thumb{transform:translateY(-2px)}
.pc-rider:focus-visible{outline:none}
.pc-rider:focus-visible::-webkit-slider-thumb{outline:3px solid #2f6fe0;outline-offset:1px}
.pc-rider:focus-visible::-moz-range-thumb{outline:3px solid #2f6fe0;outline-offset:1px}
`;
