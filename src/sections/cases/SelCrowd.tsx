/**
 * Everybody who stands at the counters of <SelCarry />, and the threads that go from hand to hand.
 * Drawn once. After that the loop only slides people behind their counter and redraws the threads and one arm.
 */
import { memo } from "react";
import type { CSSProperties } from "react";
import { DYE } from "../../ui/weave";
import { clamp, easeInOut, easeOut, lerp } from "../hero/UntangleGeometry";
import type { Pt } from "../hero/UntangleGeometry";
import { ERP, PEOPLE, RUNS, fistOf, spotOf } from "./SelCarryModel";
import type { Geo } from "./SelCarryModel";
import { CAST, DEFS, EXTRA, THING, arms, body, fist, flat, longer, over, raised, rest } from "./SelPeople";

type Part = (key: string) => (n: SVGElement | null) => void;
const MAN = CAST[0];
const ink = (html: string) => ({ dangerouslySetInnerHTML: { __html: html } });

/** One person's own paper: 0,0 is where they stand, 120 wide and 230 high in their own measure. */
const paper = (x: number, y: number, s: number): CSSProperties => ({ position: "absolute", left: x - 60 * s, top: y - 200 * s, width: 120 * s, height: 230 * s, overflow: "visible", transformOrigin: `50% ${(20000 / 230).toFixed(3)}%` });
const BOX = "-60 -200 120 230";

/** What stands on the counter, as big as the cabinet wants it. */
const thing = (k: number, g: Geo) => (g.row ? `<g transform="translate(${(k === ERP ? 33 : 39) / g.who.s} ${2 / g.who.s}) scale(${1 / g.who.s})">${THING[k]}</g>` : "");

const Body = memo(function Body({ p, g, part }: { p: number; g: Geo; part: Part }) {
  const { k, slot } = PEOPLE[p];
  const [dx, dy, size] = spotOf(p, g);
  const { s, head } = g.who;
  const side = Math.sign(Math.round(dx / 9));
  const tilt = slot ? side * 5 : p === 0 ? 2 : k % 2 ? 3 : -3;
  const html = p < 8 ? body(CAST[p], head, tilt) : longer(EXTRA[p - 8]) + body(EXTRA[p - 8], head, tilt) + (side ? raised(EXTRA[p - 8], side) : "");
  return <svg ref={part(`body${p}`)} aria-hidden viewBox={BOX} style={paper(g.c(k) + dx * s, g.edge + dy * s, size * s)} {...ink(html)} />;
});
/** What lies over the threads: both arms of the eight, and only the fists of those behind them. */
const Arms = memo(function Arms({ p, g, part }: { p: number; g: Geo; part: Part }) {
  const { k } = PEOPLE[p];
  const [x, y] = fistOf(p, g);
  const html = p < 8 ? arms(CAST[p], [x, y]) + thing(k, g) : `<g transform="translate(${x} ${y}) scale(${spotOf(p, g)[2]})">${fist(0, 0, EXTRA[p - 8].skin, x < 0 ? 16 : -16)}</g>`;
  return <svg ref={part(`arms${p}`)} aria-hidden viewBox={BOX} style={paper(g.c(k), g.edge, g.who.s)} {...ink(html)} />;
});

/** The one whose job it is. His right arm is the only one that moves. */
const ManArms = memo(function ManArms({ g, part }: { g: Geo; part: Part }) {
  return (
    <svg ref={part("arms0")} aria-hidden viewBox={BOX} style={paper(g.c(0), g.edge, g.who.s)} fill="none" strokeLinecap="round" strokeLinejoin="round">
      <g {...ink(rest(MAN))} />
      {g.row && (
        <g ref={part("tea")} visibility="hidden">
          <path d="M17 -23H33L31 1H19Z" fill="#C98B4B" stroke={DYE.deep} strokeWidth="1.6" />
          <path d="M15.6 -23H34.4V-19.5H15.6Z" fill="#E9B77A" stroke={DYE.deep} strokeWidth="1.6" />
          <path d="M21 -17L22 -3" stroke="#f6dcb4" strokeWidth="2" />
        </g>
      )}
      <path ref={part("upperInk")} stroke={DYE.deep} strokeWidth="18.2" />
      <path ref={part("upper")} stroke={MAN.top} strokeWidth="15" />
      <path ref={part("foreInk")} stroke={DYE.deep} strokeWidth="13.6" />
      <path ref={part("fore")} stroke={MAN.top} strokeWidth="10.4" />
      <path ref={part("cuff")} stroke={DYE.turmeric} strokeWidth="5" strokeLinecap="butt" />
      <g ref={part("pencils")} {...ink(thing(0, g))} />
      <g ref={part("palm")} {...ink(flat(MAN))} />
      <g ref={part("fist")} visibility="hidden" {...ink(fist(0, 0, MAN.skin))} />
    </svg>
  );
});

/**
 * His arm: `grab` 0 folded, 1 with his fist on the thread; `grow` 0 at his counter, 1 taller, with all four threads
 * in one fist. Where the fist is comes back in the measure of the picture.
 */
export function manArm(grab: number, grow: number, tug: number, g: Geo) {
  const e = easeInOut(clamp(grow));
  const a = easeOut(clamp(grab));
  const { who, one } = g;
  const s = lerp(who.s, one.s, e);
  const x = lerp(g.c(0), one.x, e);
  const high: Pt = [(one.fist[0] - one.x) / one.s, (one.fist[1] - g.edge) / one.s];
  const mix = (fold: Pt, hold: Pt, up: Pt): Pt => [0, 1].map((n) => lerp(lerp(fold[n], hold[n], a), up[n], e)) as Pt;
  const hand = mix([9, -5], fistOf(0, g), high);
  hand[0] -= (8 * tug) / s;
  hand[1] += (4 * tug) / s;
  const elbow = mix([35, -14], [37, -24], [high[0] - 3, -40]);
  const two = ([px, py]: Pt) => `${px.toFixed(2)} ${py.toFixed(2)}`;
  const end: Pt = [lerp(hand[0] + 1, hand[0], e), hand[1] + lerp(8, 10, e)];
  const [vx, vy] = [end[0] - elbow[0], end[1] - elbow[1]];
  const long = Math.hypot(vx, vy) || 1;
  const wrist: Pt = [end[0] - (vx / long) * 5, end[1] - (vy / long) * 5];
  const across: Pt = [(-vy / long) * 6.4, (vx / long) * 6.4];
  return {
    fist: [x + hand[0] * s, g.edge + hand[1] * s] as Pt,
    stand: `translate(${(x - g.c(0)).toFixed(2)}px,0px) scale(${(s / who.s).toFixed(4)})`,
    upper: `M${two(mix([36, -70], [36, -70], [34, -72]))}C${two(mix([43, -44], [43, -50], [44, -56]))} ${two(mix([41, -22], [43, -32], [50, -44]))} ${two(elbow)}`,
    fore: `M${two(elbow)}L${two(end)}`,
    cuff: `M${two([wrist[0] - across[0], wrist[1] - across[1]])}L${two([wrist[0] + across[0], wrist[1] + across[1]])}`,
    hand: `translate(${hand[0].toFixed(2)}px,${hand[1].toFixed(2)}px) rotate(${(-16 * (1 - e)).toFixed(1)}deg)`,
  };
}

const EIGHT = [1, 2, 3, 4, 5, 6, 7];
/** Those at the back first. */
const MORE = [13, 12, 11, 10, 9, 8];
/** The room for elbows next to the counters. It stays inside the margin of a phone, or the page would grow wider than the window. */
const SIDE = 18;

export const Crowd = memo(function Crowd({ g, part, more }: { g: Geo; part: Part; /** those who join the eight have been needed */ more: boolean }) {
  return (
    // a plain box that cuts them off at the counter, with room for heads and elbows
    <div ref={part("crowd") as unknown as (n: HTMLDivElement | null) => void} aria-hidden className="pointer-events-none absolute overflow-hidden" style={{ zIndex: 6, left: -SIDE, top: -60, width: g.W + 2 * SIDE, height: 60 + g.edge + 4 }}>
      <div className="absolute" style={{ left: SIDE, top: 60, width: g.W, height: g.H }}>
        <svg className="absolute" width="0" height="0" {...ink(DEFS)} />
        {more && MORE.map((p) => <Body key={p} p={p} g={g} part={part} />)}
        {more && <svg ref={part("over13")} aria-hidden viewBox={BOX} style={paper(g.c(ERP), g.edge, g.who.s)} {...ink(over(EXTRA[5], fistOf(13, g)))} />}
        <Body p={0} g={g} part={part} />
        {EIGHT.map((p) => (
          <Body key={p} p={p} g={g} part={part} />
        ))}
        <svg className="absolute inset-0 h-full w-full overflow-visible" fill="none" strokeLinecap="round" strokeLinejoin="round">
          {RUNS.map((r, i) => (
            <g key={r.name} ref={part(`hang${i}`)} visibility="hidden">
              <path ref={part(`hangInk${i}`)} stroke={DYE.deep} strokeWidth={g.cord + 2.6} />
              <path ref={part(`hangDye${i}`)} stroke={r.thread} strokeWidth={g.cord} />
              <path ref={part(`hangPly${i}`)} stroke="#fff" strokeOpacity=".5" strokeWidth={g.cord * 0.55} strokeDasharray="1.8 4.6" />
            </g>
          ))}
        </svg>
        {EIGHT.map((p) => (
          <Arms key={p} p={p} g={g} part={part} />
        ))}
        {more && [...MORE].reverse().map((p) => <Arms key={p} p={p} g={g} part={part} />)}
        <ManArms g={g} part={part} />
      </div>
    </div>
  );
});
