import { CSSProperties, Fragment, memo, ReactNode } from "react";
import { TUCK } from "./CittaaGapCloth";
import { HEADS, Layout, NAMES, outline, strip, WALL } from "./CittaaGapGeometry";
/* The still parts of the board. CittaaGap.tsx finds the moving ones by the names given to `part`. */

export type Part = (id: string) => (node: Element | null) => void;

export const RED = "#a81b58";
const INDIGO = "#1b2160";
const EDGE = "#cdd2ea";
const RAIL = "#545a94";
const RIM = "#0a0e33";
/** The back wall, lit from the open top. */
const BACK = "linear-gradient(#3a449c, #232a74 38%, #181d59)";
/** The inner sides, from the front edge going in. Never brighter than the white rows. */
const SIDES = {
  left: ["#8a95dd", "#2b357f"],
  right: ["#6470c0", "#1d2568"],
  roof: ["#3c468f", "#11153f"],
  floor: ["#aab3ea", "#39438f"],
};
const CAST = "rgb(5 7 30 / 0.62)";
/** The length under the names stops this far short of the outer edge of the fold, or its words show past it, px. */
export const SEAM = 2;
const PLATE = "bg-white shadow-[inset_0_-3px_0_#cdd2ea]";
const HEAD = "font-display font-bold";
const TICK = "M3 15.5 L11.5 24 L31 4";

const at = (x: number, y: number, w: number, h: number, more?: CSSProperties): CSSProperties => ({ position: "absolute", left: x, top: y, width: w, height: h, ...more });
const move = { willChange: "transform" };

export const Board = memo(function Board({ g, part }: { g: Layout; part: Part }) {
  const [x0, x1, x2, x3, x4] = g.x;
  const k = strip(g);
  const rowsH = g.runY - g.rowsY;
  const floor = k.y + k.h;
  const edge = outline(g);
  // Deep enough for all the page that shows over the back wall, wherever the eye is.
  const notch = g.boardH * 0.15;
  const lead = 1.1;
  // The crease, from the inner corner of the turn to the outer one. Its shade falls down and to the left.
  const turn = k.w - SEAM;
  const long = Math.hypot(turn, k.runH);
  const [down, left] = [(turn / long) * 26, (k.runH / long) * 26];
  const [backX, backY] = [turn * 0.3, k.runH * 0.3];

  const fade = "linear-gradient(270deg, transparent, #000 34px)";
  // Where the block stands at the start, so the first post is hidden behind it.
  const rail = Math.max(x1, Math.round((x1 + x2 - g.blockW) / 2));

  return (
    <div aria-hidden>
      {/* The rail the block rides on. At either end its post stands behind the block. */}
      <div style={at(rail, g.blockY + g.blockH / 2 - 3, x4 - rail, 6, { background: RAIL })} />
      {[rail, x4 - 6].map((x) => (
        <div key={x} style={at(x, g.blockY + g.blockH / 2, 6, g.boardY - g.blockY - g.blockH / 2, { background: RAIL })} />
      ))}

      {/* The board, and the hole cut through it. Past the open top of the slot you see the page. */}
      <div style={at(0, g.boardY, g.W, g.boardH, { background: INDIGO, clipPath: `polygon(0 0, ${x3}px 0, ${x3}px ${notch}px, ${x4}px ${notch}px, ${x4}px 0, 100% 0, 100% 100%, 0 100%)` })} />
      <div className="overflow-hidden" style={at(0, 0, g.W, g.boardY + g.boardH, { clipPath: `polygon(${edge.map(([x, y]) => `${x}px ${y}px`).join()})` })}>
        <div ref={part("back")} className="absolute inset-0" style={{ transformOrigin: "0 0" }}>
          <div style={at(x0 - 1, g.boardY, x4 - x0 + 2, k.h + 1, { background: BACK })} />
          <p className={`${HEAD} grid place-items-center text-center text-[#dde1fb]`} style={at(k.x, g.rowsY, k.w, rowsH, { fontSize: g.size.ask, lineHeight: lead })}>
            <span>
              What
              <br />
              to lead
              <br />
              with?
            </span>
          </p>
          {/* A little low on the wall, so the edge above never covers it */}
          <p
            className={`${HEAD} flex items-center text-[#dde1fb]`}
            style={at(x0 + g.runInset, k.runY + (1 - g.far) * 1.3 * k.runH, x3 - x0, k.runH, { fontSize: g.size.ask, lineHeight: lead })}
          >
            Who to sell to first?
          </p>
          {/* The shadow of the block and the banner. It runs down the wall, and then left, ahead of them. */}
          <div className="overflow-hidden" style={at(x0 - 1, g.boardY, x4 - x0 + 2, k.h + 1)}>
            <div ref={part("castDown")} style={at(k.x - 4 - x0 + 1, 0, k.w + 8, k.h + 20, { ...move, background: CAST, ...soft("90deg, transparent, #000 14px calc(100% - 14px), transparent", "0deg, transparent, #000 26px") })} />
            <div ref={part("castLeft")} style={at(-19, k.runY - g.boardY, k.runW + 20, k.runH, { ...move, opacity: 0, background: CAST, ...soft("90deg, transparent, #000 26px", "180deg, #000, #000") })} />
          </div>
        </div>
        <svg className="absolute inset-0" width={g.W} height={g.boardY + g.boardH}>
          <defs>
            <Side id="left" x1={0} x2={1} />
            <Side id="right" x1={1} x2={0} />
            <Side id="roof" y1={0} y2={1} />
            <Side id="floor" y1={1} y2={0} />
            <linearGradient id="cittaa-under">
              <stop stopColor="#141a5c" stopOpacity={0} />
              <stop offset={0.15} stopColor="#141a5c" />
            </linearGradient>
          </defs>
          <polygon ref={part("roof")} fill="url(#cittaa-roof)" />
          <polygon ref={part("slotLeft")} fill="url(#cittaa-left)" />
          <polygon ref={part("runLeft")} fill="url(#cittaa-left)" />
          <polygon ref={part("right")} fill="url(#cittaa-right)" />
          <polygon ref={part("floor")} fill="url(#cittaa-floor)" />
          <polygon ref={part("under")} fill="url(#cittaa-under)" opacity={0} />
          <path d={`M${edge.map((p) => p.join(" ")).join("L")}`} fill="none" stroke={RIM} strokeWidth={WALL * 2} />
        </svg>
      </div>

      {/* The banner. This length lies under the fold and is pulled out from there, words and all. */}
      <div className="overflow-hidden" style={at(k.runX, k.runY, k.runW + turn, k.runH)}>
        <div ref={part("run")} style={{ ...move, position: "absolute", left: 0, right: -TUCK, top: 0, bottom: 0, background: RED, opacity: 0 }}>
          <canvas ref={part("runFolds")} className="absolute inset-0 h-full w-full" />
          <p ref={part("sell")} className="relative flex h-full flex-col justify-center text-white" style={{ paddingLeft: g.runInset - WALL }}>
            <span className="font-semibold" style={{ fontSize: g.size.small, lineHeight: 1.25 }}>
              Sell first to
            </span>
            <span className={`${HEAD} whitespace-nowrap`} style={{ fontSize: g.size.big, lineHeight: 1.12 }}>
              Hyderabad's global {g.drawn && <br />}
              capability centres
            </span>
          </p>
          <div style={at(0, 0, k.runW + 16, 10, { background: "linear-gradient(rgb(5 7 30 / 0.7), transparent)", maskImage: fade, WebkitMaskImage: fade })} />
        </div>
        <svg ref={part("shade")} className="absolute top-0 overflow-visible" style={{ left: k.runW, opacity: 0, transformOrigin: "0 100%" }} width={k.w} height={k.runH}>
          <defs>
            <linearGradient id="cittaa-crease" gradientUnits="userSpaceOnUse" x1={0} y1={0} x2={-left} y2={down}>
              <stop stopColor="#3a0219" stopOpacity={0.62} />
              <stop offset={0.35} stopColor="#3a0219" stopOpacity={0.26} />
              <stop offset={1} stopColor="#3a0219" stopOpacity={0} />
            </linearGradient>
          </defs>
          <path d={`M${-backX} ${-backY} L${turn + backX} ${k.runH + backY} l${-left} ${down} L${-backX - left} ${-backY + down}Z`} fill="url(#cittaa-crease)" />
        </svg>
      </div>

      {/* And this is the length that drops. Its lower corner is clipped along the crease as it folds. */}
      <div ref={part("fold")} className="overflow-hidden" style={at(k.x, k.y, k.w, k.h)}>
        <div ref={part("fall")} style={{ ...move, position: "absolute", inset: 0, background: RED, transform: "translateY(-101%)" }}>
          <canvas ref={part("fallFolds")} className="absolute inset-0 h-full w-full" />
          <p className={`${HEAD} absolute inset-x-0 grid place-items-center text-center text-white`} style={{ top: g.rowsY - k.y, height: rowsH, fontSize: g.size.early, lineHeight: 1.08 }}>
            <span>
              Early
              <br />
              detection
            </span>
          </p>
          <div style={at(0, 0, 6, k.h, { background: "linear-gradient(90deg, rgb(5 7 30 / 0.5), transparent)" })} />
          <div style={at(k.w - 6, 0, 6, k.h, { background: "linear-gradient(270deg, rgb(5 7 30 / 0.4), transparent)" })} />
        </div>
        <svg ref={part("crease")} className="absolute bottom-0 left-0" style={{ opacity: 0, transformOrigin: "0 100%" }} width={k.w} height={k.runH}>
          <path d={`M0 0 L${turn} ${k.runH}`} stroke="#ffd6e8" strokeOpacity={0.5} strokeWidth={2.5} />
        </svg>
      </div>

      <Row g={g} y={g.headY} h={g.headH}>
        {HEADS.map((h, i) => (
          <p key={h} className="grid place-items-center text-center font-semibold text-[#1b2160] [text-wrap:wrap]" style={at(g.x[i + 1] - x0 + 1, 0, g.x[i + 2] - g.x[i + 1] - 2, g.headH - 2, { fontSize: g.size.head, lineHeight: 1.22 })}>
            <span ref={part(`head${i}`)}>
              {/* "mental-health" fits whole on a common phone. Smaller ones break it at the hyphen. */}
              {h.split(" ").map((word) => (
                <Fragment key={word}>
                  <span className={g.phone && g.W >= 346 ? "whitespace-nowrap" : ""}>{word}</span>{" "}
                </Fragment>
              ))}
            </span>
          </p>
        ))}
        <p className="flex items-center font-semibold text-[#1b2160]" style={at(g.inset, 0, x1 - x0 - g.inset - 2, g.headH - 2, { fontSize: g.size.head, lineHeight: 1.22 })}>
          Already in the market
        </p>
      </Row>
      <div className={PLATE} style={at(x4, g.runY, g.lip, floor - g.runY)} />
      {NAMES.map((name, r) => (
        <Row key={name} g={g} y={g.rowsY + r * g.row} h={g.row - 2}>
          <p className={`${HEAD} flex items-center whitespace-nowrap text-[#1b2160]`} style={at(g.inset, 0, x1 - x0 - g.inset, g.row - 5, { fontSize: g.size.name, lineHeight: 1 })}>
            {name}
          </p>
          {[x1, x2].map((x, c) => (
            <svg
              key={x}
              ref={part(`tick${c}${r}`)}
              viewBox="0 0 34 28"
              fill="none"
              stroke="#29317e"
              className="absolute overflow-visible [stroke-width:5.5] [transition:stroke-width_.12s] group-hover:[stroke-width:7]"
              style={{ width: g.tick, left: x - x0 + (g.x[c + 2] - x - g.tick) / 2, top: (g.row - 5 - (g.tick * 28) / 34) / 2 }}
            >
              <path d={TICK} pathLength={1} />
            </svg>
          ))}
        </Row>
      ))}
      {[x1, x2].map((x) => (
        <div key={x} style={at(x - 1, g.headY, 1.5, g.runY - g.headY - 2, { background: EDGE })} />
      ))}
    </div>
  );
});

/** Two fades at once: an edge that is soft on every side they name, with no blur to work out while it moves. */
const soft = (across: string, down: string): CSSProperties => {
  const maskImage = `linear-gradient(${across}), linear-gradient(${down})`;
  return { maskImage, WebkitMaskImage: maskImage, maskComposite: "intersect", WebkitMaskComposite: "source-in" };
};

/** The light on one inner side, from its front edge to the back wall. */
function Side({ id, ...to }: { id: keyof typeof SIDES; x1?: number; x2?: number; y1?: number; y2?: number }) {
  return (
    <linearGradient id={`cittaa-${id}`} x1={0} x2={0} y1={0} y2={0} {...to}>
      <stop stopColor={SIDES[id][0]} />
      <stop offset={1} stopColor={SIDES[id][1]} />
    </linearGradient>
  );
}

/** One plate, cut by the slot: the long piece, and the short lip on the far side. */
function Row({ g, y, h, children }: { g: Layout; y: number; h: number; children: ReactNode }) {
  return (
    <div className="group">
      <div className={PLATE} style={at(g.x[0], y, g.x[3] - g.x[0], h)}>
        {children}
      </div>
      <div className={PLATE} style={at(g.x[4], y, g.lip, h)} />
    </div>
  );
}
