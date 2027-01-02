/**
 * One bracket goes missing: twelve brackets ride the finished flow in a tray and one
 * slips off between two steps. Run 1 only counts at the end, so the order cannot
 * close. Run 2 counts at every step, so the gap shows up where it happened.
 *
 * Everything that moves is a pure function of (run, t), painted from one rAF clock
 * that stops when the run is over or the stage is off screen.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { RefObject } from "react";
import { clamp, cleanPin, easeInOut, easeOut, easeOutBack, lerp, span } from "../hero/UntangleGeometry";
import type { Geo, Pt } from "../hero/UntangleGeometry";
import { OBJ, Tick } from "../hero/UntanglePapers";

type Run = 0 | 1 | 2;

/** [from, to] in ms for the three hops: issue to gate, gate to inward, inward to closure. */
const LEGS: Record<1 | 2, Pt[]> = {
  1: [[1700, 2650], [2850, 4350], [4750, 5650]],
  2: [[600, 1050], [1300, 2650], [6450, 7100]],
};
const SLIP: Record<1 | 2, Pt> = { 1: [3550, 4650], 2: [1950, 3050] };
/** before the first run the counts come off the string, and only then the tray is loaded */
const LOAD = { 1: 700, 2: 0 } as const;
const THREAD: Pt = [3200, 3900];
/** the same thread runs on to the empty place in the tray, then reels the bracket in */
const TIE: Pt = [4300, 4900];
const BACK: Pt = [5200, 6050];

/** Moments when what is written changes. */
const CUES: Record<1 | 2, number[]> = {
  1: [0, 5700, 7000],
  //  counted 12, 12, then 11, back to 12, arrived, closed
  // the first two steps are known by now, so they go by fast
  2: [0, 420, 1100, 2850, 6100, 7150, 8200],
};
const ARRIVED = { 1: 1, 2: 5 } as const;
const LAST = { 1: 2, 2: 6 } as const;

export interface Beat { run: Run; cue: number }
export const stuck = (b: Beat) => b.run === 1 && b.cue === LAST[1];
export const caught = (b: Beat) => b.run === 2 && b.cue === 3;
export const closed = (b: Beat) => b.run === 2 && b.cue === LAST[2];
export const moving = (b: Beat) => b.run !== 0 && b.cue < LAST[b.run];
/** steps whose own boxes are still empty: nothing is counted in run 1, and run 2 fills them one by one */
export const uncounted = (b: Beat) => [2, 3, 4].filter((k) => b.run === 1 || b.cue < (k === 4 ? 4 : k - 1));
const arrived = (b: Beat) => b.run !== 0 && b.cue >= ARRIVED[b.run];

/** how much the lost bracket grows, so the one thing that matters is easy to see */
const BIG = 2.2;
const RING = 23;

type Paint = (run: Run, t: number) => void;

export function useBracketRun(stage: RefObject<HTMLElement>, reduce: boolean) {
  const [beat, setBeat] = useState<Beat>({ run: 0, cue: 0 });
  const paint = useRef<Paint | null>(null);
  const sim = useRef({ run: 0 as Run, t: 0, raf: 0, last: 0, visible: true });

  const wake = useCallback(() => {
    const s = sim.current;
    if (s.raf || !s.run || !s.visible) return;
    s.last = performance.now();
    const step = (now: number) => {
      s.raf = 0;
      if (!s.run) return;
      s.t += clamp(now - s.last, 0, 60);
      s.last = now;
      const cues = CUES[s.run];
      let cue = 0;
      while (cue < cues.length - 1 && s.t >= cues[cue + 1]) cue++;
      const run = s.run;
      setBeat((b) => (b.run === run && b.cue === cue ? b : { run, cue }));
      paint.current?.(run, s.t);
      if (cue < cues.length - 1 && s.visible) s.raf = requestAnimationFrame(step);
    };
    s.raf = requestAnimationFrame(step);
  }, []);

  const start = useCallback((run: Run) => {
    const s = sim.current;
    cancelAnimationFrame(s.raf);
    s.raf = 0;
    s.run = run;
    // still picture: go straight to the end of the run
    s.t = run && reduce ? CUES[run][LAST[run]] : 0;
    setBeat({ run, cue: run && reduce ? LAST[run] : 0 });
    paint.current?.(run, s.t);
    if (!reduce) wake();
  }, [reduce, wake]);

  useEffect(() => {
    const n = stage.current;
    const s = sim.current;
    if (!n) return;
    const io = new IntersectionObserver(([e]) => {
      s.visible = e.isIntersecting;
      if (s.visible) wake();
    });
    io.observe(n);
    return () => {
      io.disconnect();
      cancelAnimationFrame(s.raf);
      s.raf = 0;
    };
  }, [stage, wake]);

  return { beat, start, paint, sim };
}
export type BracketRun = ReturnType<typeof useBracketRun>;

/* ── drawing ───────────────────────────────────────────────── */

const STEEL = { face: "#7E8DA6", edge: "#27304A", shine: "#C9D3E4" };

export function Bracket({ s, ghost, tint }: { s: number; ghost?: boolean; tint?: string }) {
  return (
    <svg width={s} height={s} viewBox="0 0 20 20" className="block" aria-hidden>
      <path
        d="M3 2h5.4v9.6H18V17H3z"
        fill={ghost ? "none" : tint ?? STEEL.face}
        stroke={ghost ? OBJ.red : STEEL.edge}
        strokeWidth="1.6"
        strokeLinejoin="round"
        strokeDasharray={ghost ? "2.4 2" : undefined}
      />
      {!ghost && (
        <>
          <path d="M4.6 3.6v11.8" stroke={STEEL.shine} strokeWidth="1.1" />
          <circle cx="6" cy="6" r="1.35" fill={STEEL.edge} />
          <circle cx="14" cy="14.3" r="1.35" fill={STEEL.edge} />
        </>
      )}
    </svg>
  );
}

/** Where the tray stops, how big it is, and where a dropped bracket comes to rest. */
function places(g: Geo) {
  const k = g.phone ? 0.86 : g.z;
  const icon = 15 * k;
  const gap = 2.5 * k;
  const pad = 6 * k;
  const w = icon * 6 + gap * 5 + pad * 2 + 4;
  const h = icon * 2 + gap + pad * 2 + 2;
  const stop = (i: number): Pt => {
    const r = g.rows[i];
    return [r.x + r.w - w / 2 - 7, r.y + r.h / 2];
  };
  const a = g.rows[3];
  const b = g.rows[4];
  const rest: Pt = [a.x + a.w * (g.phone ? 0.57 : 0.62), (a.y + a.h + b.y) / 2 - 2];
  return { icon, gap, pad, w, h, stop, rest };
}

/** What is left of a cubic curve once `e` of it has been used up. */
function lastPart([a, b, c, d]: Pt[], e: number): Pt[] {
  const mix = (p: Pt, q: Pt): Pt => [lerp(p[0], q[0], e), lerp(p[1], q[1], e)];
  const [bc, cd] = [mix(b, c), mix(c, d)];
  const bcd = mix(bc, cd);
  return [mix(mix(mix(a, b), bc), bcd), bcd, cd, d];
}

function trayAt(run: 1 | 2, t: number, stop: (i: number) => Pt): Pt {
  let [x, y] = stop(2);
  LEGS[run].forEach(([a, b], i) => {
    const e = easeInOut(span(t, a, b));
    const [p, q] = [stop(2 + i), stop(3 + i)];
    x += (q[0] - p[0]) * e;
    y += (q[1] - p[1]) * e;
  });
  return [x, y];
}

export function BracketOverlay({ g, run, reduce }: { g: Geo; run: BracketRun; reduce: boolean }) {
  const { beat, paint, sim } = run;
  const tray = useRef<HTMLDivElement>(null);
  const loose = useRef<HTMLDivElement>(null);
  const thread = useRef<SVGGElement>(null);
  const reel = useRef<SVGGElement>(null);
  const ticks = useRef<(HTMLDivElement | null)[]>([]);
  const cells = useRef<(HTMLSpanElement | null)[]>([]);
  const L = places(g);
  const from = cleanPin(4, g);
  const tag = g.compact ? { w: 31, h: 25, f: 16 } : { w: 38 * g.z, h: 29 * g.z, f: 18 * g.z };
  // from the count that is wrong to the place it went wrong
  const gapY = L.rest[1] + 2;
  const line = `M${from[0]} ${from[1] - tag.h / 2} C${from[0]} ${gapY + 4} ${from[0] + 8} ${gapY} ${from[0] + 26} ${gapY} L${L.rest[0] - RING * g.z} ${gapY}`;

  const draw: Paint = (r, t) => {
    const n = tray.current;
    const b = loose.current;
    if (!n || !b) return;
    /* run 1: the counts drop off the string, one step after another */
    ticks.current.forEach((c, i) => {
      if (!c) return;
      const u = span(t, 120 + i * 110, 720 + i * 110);
      const [x0, y0] = cleanPin(2 + i, g);
      c.style.opacity = r === 1 && u < 1 ? String(1 - span(u, 0.65, 1)) : "0";
      c.style.transform = `translate3d(${(x0 + u * 20).toFixed(1)}px,${(y0 - Math.sin(Math.min(1, u * 2) * Math.PI) * 9 + u * u * 46).toFixed(1)}px,0) rotate(${(u * 110).toFixed(0)}deg)`;
    });
    if (!r) {
      n.style.opacity = b.style.opacity = "0";
      if (thread.current) thread.current.style.opacity = "0";
      if (reel.current) reel.current.style.opacity = "0";
      return;
    }
    const { icon, pad, w, h, stop, rest } = L;
    const [slip, land] = SLIP[r];
    const [x, y] = trayAt(r, t, stop);
    const leave = span(t, LEGS[r][2][1], LEGS[r][2][1] + 420);
    const at0 = LOAD[r];
    const show = easeOutBack(span(t, at0, at0 + 380));
    // the tray hits something, just as the bracket goes
    const bump = span(t, slip - 160, slip + 340);
    const jolt = Math.sin(bump * Math.PI * 3) * (1 - bump);
    n.style.opacity = String(span(t, at0, at0 + 140) * (1 - span(leave, 0.5, 1)));
    n.style.transform = `translate3d(${(x - w / 2).toFixed(2)}px,${(y - h / 2 - Math.abs(jolt) * 5 + easeInOut(leave) * h * 0.7).toFixed(2)}px,0) rotate(${(jolt * 5).toFixed(2)}deg) scale(${(show * lerp(1, 0.7, leave)).toFixed(3)})`;
    const back = r === 2 ? span(t, ...BACK) : 0;
    const out = t >= slip && back < 1;
    const quick = r === 2 ? 0.5 : 1;
    cells.current.forEach((c, i) => {
      if (!c) return;
      const drop = span(t, at0 + (260 + i * 34) * quick, at0 + (520 + i * 34) * quick);
      c.style.opacity = String(drop);
      if (i === 11) c.dataset.gone = out ? "1" : "";
      c.style.transform = `translateY(${((1 - easeOut(drop)) * -16).toFixed(1)}px)`;
    });

    /* the one that got away */
    const seat = (p: Pt): Pt => [p[0] + w / 2 - pad - 1 - icon / 2, p[1] + h / 2 - pad - 1 - icon / 2];
    const [sx, sy] = seat(trayAt(r, slip, stop));
    const f = span(t, slip, land);
    // it drops onto the edge of the next step, bounces once, and comes to rest in the gap
    const hit = 0.5;
    const hop = Math.sin(span(f, hit, 1) * Math.PI);
    let bx = lerp(sx, rest[0], f < hit ? 0.55 * (f / hit) : lerp(0.55, 1, span(f, hit, 1)));
    let by = f < hit ? lerp(sy, rest[1], (f / hit) ** 2) - Math.sin((f / hit) * Math.PI) * 14 : rest[1] - hop * 24 * g.z;
    let turn = f < hit ? 150 * (f / hit) : lerp(150, 378, easeOut(span(f, hit, 1)));
    let big = lerp(1, BIG, easeOut(span(f, 0, 0.35)));
    const [hx, hy] = seat([x, y]);
    // The thread comes up into the tray from below, so it never lies over the other brackets. It is
    // slack while it is being tied and tight as soon as it pulls, and the bracket rides along it.
    const pull = span(t, TIE[1], BACK[0]);
    // on a phone the bracket lies right beside the tray, so the thread has to drop first
    const low = hy + (g.phone ? lerp(64, 54, pull) : lerp(54, 36, pull) * g.z);
    const e = easeInOut(back);
    const home = lastPart([rest, [lerp(rest[0], hx, g.phone ? -0.1 : 0.4), low], [hx, low], [hx, hy]], e);
    if (back > 0) {
      [bx, by] = home[0];
      turn = lerp(378, 360, e);
      big = lerp(BIG, 1, e);
    }
    b.style.opacity = out ? "1" : "0";
    b.style.transform = `translate3d(${bx.toFixed(2)}px,${by.toFixed(2)}px,0) rotate(${turn.toFixed(1)}deg) scale(${big.toFixed(3)})`;

    const th = thread.current;
    if (th) {
      const on = r === 2 ? span(t, ...THREAD) : 0;
      // once the bracket is on its way home this end goes back to the string it came from
      const shown = easeInOut(on) * (1 - easeInOut(span(t, BACK[0], BACK[0] + 500)));
      th.style.opacity = shown > 0.002 ? "1" : "0";
      th.querySelectorAll("path").forEach((p) => p.setAttribute("stroke-dashoffset", String(1 - shown)));
      th.querySelector("ellipse")?.setAttribute("opacity", String(span(on, 0.9, 1) * (1 - span(back, 0, 0.1))));
    }
    const re = reel.current;
    if (re) {
      const on = r === 2 ? easeInOut(span(t, ...TIE)) : 0;
      re.style.opacity = on > 0 && back < 1 ? "1" : "0";
      const d = `M${home[0].map((v) => v.toFixed(1))}C${home.slice(1).flat().map((v) => v.toFixed(1))}`;
      re.querySelectorAll("path").forEach((p) => {
        p.setAttribute("d", d);
        p.setAttribute("stroke-dashoffset", String(1 - on));
      });
    }
  };
  paint.current = draw;
  // a re-render or a resize must not leave the pieces where they were
  useLayoutEffect(() => draw(sim.current.run, sim.current.t));

  /** null leaves the tick; "" is a box nobody has filled in yet */
  const counts: (12 | 11 | "?" | "" | null)[] = !beat.run
    ? [null, null, null, null]
    : beat.run === 1
      ? ["?", "?", "?", stuck(beat) ? 11 : ""]
      : [beat.cue >= 1 ? 12 : "", beat.cue >= 2 ? 12 : "", beat.cue >= 4 ? 12 : beat.cue === 3 ? 11 : "", closed(beat) ? 12 : ""];

  return (
    <div aria-hidden className="pointer-events-none absolute inset-0">
      <svg className="absolute inset-0 h-full w-full overflow-visible" style={{ zIndex: 72, position: "absolute" }}>
        <g ref={thread} fill="none" strokeLinecap="round" style={{ opacity: 0 }}>
          <path d={line} pathLength={1} strokeDasharray="1" stroke={OBJ.string.edge} strokeWidth={5 * g.z} />
          <path d={line} pathLength={1} strokeDasharray="1" stroke={OBJ.string.core} strokeWidth={3.4 * g.z} />
          <ellipse cx={L.rest[0]} cy={L.rest[1]} rx={RING * g.z} ry={RING * g.z} stroke={OBJ.string.core} strokeWidth={3} />
        </g>
      </svg>
      {/* this one lies over the tray, so it is seen to reach the empty place */}
      <svg className="absolute inset-0 h-full w-full overflow-visible" style={{ zIndex: 74 }}>
        <g ref={reel} fill="none" strokeLinecap="round" style={{ opacity: 0 }}>
          <path pathLength={1} strokeDasharray="1" stroke={OBJ.string.edge} strokeWidth={4.4 * g.z} />
          <path pathLength={1} strokeDasharray="1" stroke={OBJ.string.core} strokeWidth={3 * g.z} />
        </g>
      </svg>

      {[0, 1, 2, 3].map((i) => {
        const d = g.phone ? 18 : 26 * g.z;
        return (
          <div key={i} ref={(n) => (ticks.current[i] = n)} className="absolute left-0 top-0" style={{ zIndex: 76, opacity: 0 }}>
            <div className="absolute grid place-items-center rounded-full" style={{ width: d, height: d, left: -d / 2, top: -d / 2, background: OBJ.ui.card, border: `${g.phone ? 2 : 3}px solid ${OBJ.string.core}` }}>
              <Tick s={d / 2} w={2.1} />
            </div>
          </div>
        );
      })}

      <div ref={loose} className="absolute left-0 top-0" style={{ zIndex: 74, opacity: 0 }}>
        <div className="absolute" style={{ left: -L.icon / 2, top: -L.icon / 2, filter: "drop-shadow(0 2px 2px rgba(20,14,8,.4))" }}>
          <Bracket s={L.icon} />
        </div>
      </div>

      <div
        ref={tray}
        className="absolute left-0 top-0 grid will-change-transform"
        style={{
          zIndex: 73, opacity: 0, width: L.w, height: L.h, padding: L.pad, gap: L.gap, gridTemplateColumns: `repeat(6, ${L.icon}px)`,
          borderRadius: 5, border: `2px solid ${OBJ.bead.dark}`, boxShadow: "0 8px 14px -5px rgba(20,14,8,.55)",
          background: `repeating-linear-gradient(0deg, rgba(90,50,15,.14) 0 1px, transparent 1px 5px), ${OBJ.bead.light}`,
        }}
      >
        {Array.from({ length: 12 }, (_, i) => (
          <span key={i} ref={(n) => (cells.current[i] = n)} className="group relative">
            <span className="block group-data-[gone='1']:opacity-0"><Bracket s={L.icon} /></span>
            {/* the place it left */}
            {i === 11 && <span className="absolute inset-0 opacity-0 group-data-[gone='1']:opacity-100"><Bracket s={L.icon} ghost /></span>}
          </span>
        ))}
      </div>

      {/* the count, taken at each step, sits on the string where the tick was */}
      {counts.map((n, i) => {
        const [x, y] = cleanPin(2 + i, g);
        const bad = n === 11;
        const blind = n === "?" || n === "";
        return (
          <span
            key={i}
            className="absolute grid place-items-center rounded-md font-sans font-semibold"
            style={{
              zIndex: 75, left: x - tag.w / 2, top: y - tag.h / 2, width: tag.w, height: tag.h, fontSize: tag.f, lineHeight: 1,
              background: bad ? OBJ.red : blind ? "#EBE6DA" : OBJ.ui.tints[1], color: bad ? "#fff" : OBJ.ink, border: `2px solid ${OBJ.ink}`,
              transform: `scale(${n === null ? 0 : 1})`, opacity: n === null ? 0 : 1,
              // in run 1 each box takes the place of a tick that has just dropped off
              transition: reduce ? "none" : `transform .3s cubic-bezier(.3,1.7,.5,1), opacity .3s`, transitionDelay: n !== null && beat.run === 1 && beat.cue === 0 ? `${300 + i * 110}ms` : "0ms",
            }}
          >
            {n ?? ""}
          </span>
        );
      })}
    </div>
  );
}

/* ── the ledger ────────────────────────────────────────────── */

const GROUPS = [
  { name: "Used", tint: "#2F86BF" },
  { name: "Returned", tint: "#8FC3E4" },
  { name: "Scrap", tint: "#E9A23B" },
] as const;

/** The one line above the picture while the brackets are out. */
export function story(b: Beat): string {
  if (stuck(b)) return "12 went out, 11 came back. Nobody can say where one went.";
  if (b.run === 1) return b.cue === 0 ? "Now without the count: 12 brackets go out, nobody checks." : "Now count them.";
  if (closed(b)) return "All 12 accounted for, so the order closes.";
  if (b.cue < 3) return "The same 12 again, counted at every step.";
  if (caught(b)) return "12 left the gate, 11 came in. So it fell off right there.";
  return "Found, and back in the count.";
}

/** The order as a row of twelve places, in the spot under the six steps. */
export function BracketStrip({ g, run, done, reduce }: { g: Geo; run: BracketRun; done: boolean; reduce: boolean }) {
  const { beat } = run;
  const { phone, compact, small, z } = g;
  // before anything is sent out, the order lies there complete
  const there = beat.run ? arrived(beat) : done;
  // one short only from the moment they arrive until they have all been lifted out again
  const all = !(beat.run === 1 && arrived(beat)) && !(beat.run === 2 && beat.cue === 0);
  const split = [all ? 9 : 8, 2, 1];
  const groupOf = (i: number) => (i < split[0] ? 0 : i < split[0] + 2 ? 1 : i < split[0] + 3 ? 2 : -1);
  const pad = phone ? 9 : (compact || small ? 12 : 16) * z;
  const gap = phone ? 3 : 5 * z;
  const line = 20 * z;
  const slotH = g.met.h - (phone ? 2 : 1) * line - (phone ? 20 : compact ? 15 : 22 * z);
  const icon = Math.min(slotH - 5, (g.met.w - pad * 2 - gap * 11) / 12 - 3);
  const legend = (
    <span className="flex items-center whitespace-nowrap transition-opacity duration-300" style={{ gap: phone ? 10 : small ? 8 : 14 * z, opacity: there ? 1 : 0 }}>
      {GROUPS.map((x, i) => (
        <span key={x.name} className="inline-flex items-center" style={{ gap: small && !phone ? 4 : 5 }}>
          <i className="block" style={{ width: 11 * z, height: 11 * z, borderRadius: 2, background: x.tint }} />
          {x.name} {split[i]}
        </span>
      ))}
    </span>
  );

  return (
    <div
      className="flex h-full flex-col justify-center font-sans"
      style={{ padding: `0 ${pad}px`, gap: phone ? 4 : 4 * z, borderRadius: compact ? 9 : 12 * z, background: OBJ.ui.card, color: OBJ.ui.text, boxShadow: "0 0 0 1px rgba(60,48,30,.07), 0 2px 4px rgba(60,48,30,.09)", fontSize: 14 * z, lineHeight: `${line}px` }}
    >
      <span className="flex items-center justify-between">
        <span className="whitespace-nowrap font-semibold" style={{ fontSize: 15 * z }}>Sample order: 12 brackets</span>
        {!phone && legend}
      </span>
      <span className="grid" style={{ gridTemplateColumns: "repeat(12,1fr)", gap }}>
        {Array.from({ length: 12 }, (_, i) => {
          const at = groupOf(i);
          const on = there && at >= 0;
          const gone = stuck(beat) && at < 0;
          return (
            <span key={i} className="relative" style={{ height: slotH, borderRadius: 4, border: `1.5px dashed ${gone ? OBJ.red : "rgba(60,48,30,.32)"}` }}>
              <span
                className="absolute grid place-items-center transition-[transform,opacity] duration-200"
                style={{ inset: -1.5, borderRadius: 4, background: at < 0 ? "transparent" : GROUPS[at as 0 | 1 | 2].tint, opacity: on ? 1 : 0, transform: on ? "none" : "translateY(-18px) scale(.7)", transitionDelay: reduce ? "0ms" : there ? `${i * 70}ms` : `${i * 34}ms` }}
              >
                <Bracket s={icon} tint="#F6F2E9" />
              </span>
              {gone && (
                <span className="absolute inset-0 grid place-items-center">
                  <Bracket s={icon} ghost />
                </span>
              )}
            </span>
          );
        })}
      </span>
      {phone && legend}
    </div>
  );
}
