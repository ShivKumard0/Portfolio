/**
 * CapIntel in miniature: what a share is worth on one pan, today's price on the other.
 * One guess changes the money; the price never moves. The sum is the product's own (dcf.ts).
 */
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Ref } from "react";
import { Cloth } from "../../ui/Cloth";
import { BASE, COIN, COMPANY, against, tilt, worth } from "./dcf";
import { Lead, glide, usePieceHeight, useStage } from "./kit";
import { useLoop, usePiece } from "./usePiece";

const BRASS = { light: "#F3CF7A", mid: "#C98F2E", dark: "#7A4E12", edge: "#3B210B" };
const IRON = { face: "#23263f", top: "#4b5180", side: "#141629", cast: "#f7f5ee" };
const GOLD = { top: "#ffc63d", side: "#dc9a22", line: "#7a4e12", ring: "#a86f12" };
const LOW = 8;
const HIGH = 13;
const FALL = 420;
const BOUNCE = 150;
const DROP = 300;
const LIFT = 400;
const FADE = 260;
/** the button's trip along the ruler */
const TRAVEL = 900;
/** how long the slider must rest before the line answers it, ms */
const REST = 400;

const value = (cost: number) => worth(cost, BASE.growth).value;
const coins = (cost: number) => Math.round(value(cost) / COIN);
/** The step of the ruler where the share is worth its price. */
const BREAK_EVEN = Array.from({ length: (HIGH - LOW) * 10 + 1 }, (_, i) => (LOW * 10 + i) / 10).reduce((a, b) =>
  Math.abs(value(b) - COMPANY.price) < Math.abs(value(a) - COMPANY.price) ? b : a
);
const STACKS = 4;

const wide = { W: 592, H: 372, x: 296, pivot: 100, foot: 324, beam: 176, chain: 138, pan: 86, dip: 22, coin: 34, thick: 5.5, weight: 1, runner: 16 };
const narrow = { W: 350, H: 320, x: 175, pivot: 92, foot: 278, beam: 104, chain: 110, pan: 60, dip: 16, coin: 23, thick: 4, weight: 0.71, runner: 13 };
type Geo = typeof wide;
/** The wall and the counter carry on past the drawing. */
const PAST = 300;

/* ── turned brass ──────────────────────────────────────────── */

type Turn = [height: number, from: number, to: number, kind?: "bead" | "cove"];
/** Half widths down a turned post, top to bottom. */
function profile(turns: Turn[], y: number) {
  const out: [number, number][] = [];
  turns.forEach(([h, a, b, kind]) => {
    const n = kind ? 12 : 1;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const w = kind === "bead" ? a + (b - a) * Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2)) : kind === "cove" ? a + (b - a) * t ** 2.4 : a + (b - a) * t;
      out.push([y + h * t, w]);
    }
    y += h;
  });
  return out;
}
const strip = (p: [number, number][], a: number, b: number) =>
  `M${p.map(([y, w]) => `${(a * w).toFixed(1)} ${y.toFixed(1)}`).join("L")}L${[...p].reverse().map(([y, w]) => `${(b * w).toFixed(1)} ${y.toFixed(1)}`).join("L")}Z`;

function Post({ g }: { g: Geo }) {
  const k = g.W > 400 ? 1 : 0.74;
  const top = g.pivot + 14 * k;
  const shaft = g.foot - top - (12 + 10 + 12 + 8 + 36 + 8 + 6 + 20) * k;
  const p = profile(
    [
      [12 * k, 7 * k, 7 * k],
      [10 * k, 7 * k, 14 * k, "bead"],
      [shaft, 7 * k, 11 * k],
      [12 * k, 11 * k, 20 * k, "bead"],
      [8 * k, 12 * k, 12 * k],
      [36 * k, 12 * k, 50 * k, "cove"],
      [8 * k, 54 * k, 54 * k],
      [6 * k, 48 * k, 48 * k],
      [20 * k, 78 * k, 78 * k],
    ],
    top
  );
  return (
    <g transform={`translate(${g.x} 0)`}>
      <path d={strip(p, -1, 1)} fill={BRASS.mid} stroke={BRASS.edge} strokeWidth="2.5" strokeLinejoin="round" />
      <path d={strip(p, -0.72, -0.28)} fill={BRASS.light} />
      <path d={strip(p, 0.46, 0.95)} fill={BRASS.dark} />
    </g>
  );
}

/** The fork the needle swings in. Level means the needle meets the notch at the top. */
function Fork({ g, glint }: { g: Geo; glint: number }) {
  const k = g.W > 400 ? 1 : 0.74;
  const arch = "M-9 0L-15 -44C-15 -76 15 -76 15 -44L9 0";
  return (
    <g transform={`translate(${g.x} ${g.pivot}) scale(${k})`} fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d={arch} stroke={BRASS.edge} strokeWidth="8.5" />
      <path d={arch} stroke={BRASS.mid} strokeWidth="4.5" />
      <path d="M-14.6 -42C-14.4 -60 -6 -67.6 0 -67.6" stroke={BRASS.light} strokeWidth="2" />
      <path d="M-7.500 -73H7.500L0 -58.500Z" fill={BRASS.light} stroke={BRASS.edge} strokeWidth="2" />
      {/* level: light runs up both arms and catches on the notch */}
      {glint > 0 && (
        <g key={glint} stroke="#fffdf2">
          <path className="sc-run" pathLength={1} d="M-9 0L-15 -44C-15 -60 -7 -68 0 -68" strokeWidth="3.5" />
          <path className="sc-run" pathLength={1} d="M9 0L15 -44C15 -60 7 -68 0 -68" strokeWidth="3.5" />
          <path className="sc-catch" d="M-7.500 -73H7.500L0 -58.500Z" fill="#fffdf2" strokeWidth="2" />
        </g>
      )}
    </g>
  );
}

const Beam = memo(function Beam({ g }: { g: Geo }) {
  const b = g.beam;
  const k = g.W > 400 ? 1 : 0.74;
  const upper = `M${-b} ${-4 * k}C${-b * 0.7} ${-9 * k} ${-b * 0.4} ${-10 * k} ${-30 * k} ${-13 * k}Q0 ${-26 * k} ${30 * k} ${-13 * k}C${b * 0.4} ${-10 * k} ${b * 0.7} ${-9 * k} ${b} ${-4 * k}`;
  return (
    <>
      {/* pointer */}
      <path d={`M${-4 * k} ${-14 * k}L0 ${-56 * k}L${4 * k} ${-14 * k}Z`} fill={BRASS.light} stroke={BRASS.edge} strokeWidth="1.8" strokeLinejoin="round" />
      <path d={`${upper}L${b} ${5 * k}C${b * 0.6} ${8 * k} ${b * 0.3} ${10 * k} 0 ${14 * k}C${-b * 0.3} ${10 * k} ${-b * 0.6} ${8 * k} ${-b} ${5 * k}Z`} fill={BRASS.mid} stroke={BRASS.edge} strokeWidth="2.5" strokeLinejoin="round" />
      <path d={`M${-b + 6} ${1.5 * k}C${-b * 0.6} ${5 * k} ${-b * 0.3} ${6 * k} 0 ${10 * k}C${b * 0.3} ${6 * k} ${b * 0.6} ${5 * k} ${b - 6} ${1.5 * k}L${b - 6} ${4 * k}C${b * 0.6} ${7 * k} ${b * 0.3} ${9 * k} 0 ${13 * k}C${-b * 0.3} ${9 * k} ${-b * 0.6} ${7 * k} ${-b + 6} ${4 * k}Z`} fill={BRASS.dark} />
      <path d={`M${-b + 8} ${-3 * k}C${-b * 0.7} ${-6.5 * k} ${-b * 0.4} ${-7.5 * k} ${-28 * k} ${-10 * k}Q0 ${-22 * k} ${28 * k} ${-10 * k}C${b * 0.4} ${-7.5 * k} ${b * 0.7} ${-6.5 * k} ${b - 8} ${-3 * k}`} fill="none" stroke={BRASS.light} strokeWidth={3 * k} strokeLinecap="round" />
      {[-1, 1].map((s) => (
        <g key={s} transform={`translate(${s * b} 0)`}>
          <circle r={8 * k} fill={BRASS.mid} stroke={BRASS.edge} strokeWidth="2.2" />
          <path d={`M${-5 * k} ${-1.5 * k}A${5 * k} ${5 * k} 0 0 1 ${1.5 * k} ${-5 * k}`} fill="none" stroke={BRASS.light} strokeWidth={2.6 * k} strokeLinecap="round" />
        </g>
      ))}
      <circle r={12 * k} fill={BRASS.light} stroke={BRASS.edge} strokeWidth="2.5" />
      <circle r={7 * k} fill={BRASS.mid} stroke={BRASS.edge} strokeWidth="1.5" />
      <path d={`M${-4.5 * k} ${-2.5 * k}L${4.5 * k} ${2.5 * k}`} stroke={BRASS.edge} strokeWidth={2.6 * k} strokeLinecap="round" />
    </>
  );
});

const chainPath = (x: number, y: number) => `M0 6L${x} ${y}`;
function Chain({ x, y, k }: { x: number; y: number; k: number }) {
  return (
    <>
      <path d={chainPath(x, y)} stroke={BRASS.edge} strokeWidth={5.4 * k} strokeDasharray={`${7 * k} ${2.4 * k}`} strokeLinecap="round" />
      <path d={chainPath(x, y)} stroke={BRASS.light} strokeWidth={2.6 * k} strokeDasharray={`${7 * k} ${2.4 * k}`} strokeLinecap="round" />
    </>
  );
}

/** Behind the load: chains and the inside of the dish. In front of it: the bowl. */
function DishBack({ g }: { g: Geo }) {
  const k = g.W > 400 ? 1 : 0.74;
  return (
    <>
      <Chain x={0} y={g.chain - 8 * k} k={k} />
      <Chain x={-g.pan + 4} y={g.chain} k={k} />
      <Chain x={g.pan - 4} y={g.chain} k={k} />
      <circle cy={6 * k} r={5 * k} fill="none" stroke={BRASS.edge} strokeWidth={5 * k} />
      <circle cy={6 * k} r={5 * k} fill="none" stroke={BRASS.light} strokeWidth={2.4 * k} />
      <ellipse cy={g.chain} rx={g.pan} ry={9 * k} fill={BRASS.dark} stroke={BRASS.edge} strokeWidth="2.5" />
    </>
  );
}
function DishFront({ g }: { g: Geo }) {
  const k = g.W > 400 ? 1 : 0.74;
  const { pan: r, chain: y, dip: d } = g;
  const bowl = `M${-r} ${y}A${r} ${9 * k} 0 0 0 ${r} ${y}C${r * 0.9} ${y + d * 0.9} ${r * 0.45} ${y + d * 1.35} 0 ${y + d * 1.35}C${-r * 0.45} ${y + d * 1.35} ${-r * 0.9} ${y + d * 0.9} ${-r} ${y}Z`;
  return (
    <>
      <path d={bowl} fill={BRASS.mid} stroke={BRASS.edge} strokeWidth="2.5" strokeLinejoin="round" />
      <path d={`M${-r * 0.8} ${y + d * 0.55}C${-r * 0.6} ${y + d * 0.95} ${-r * 0.4} ${y + d * 1.08} ${-r * 0.18} ${y + d * 1.12}L${-r * 0.24} ${y + d * 0.62}C${-r * 0.45} ${y + d * 0.58} ${-r * 0.62} ${y + d * 0.45} ${-r * 0.8} ${y + d * 0.55}Z`} fill={BRASS.light} />
      <path d={`M${r * 0.96} ${y + 4 * k}C${r * 0.85} ${y + d * 0.9} ${r * 0.45} ${y + d * 1.25} ${r * 0.05} ${y + d * 1.26}C${r * 0.5} ${y + d * 0.95} ${r * 0.7} ${y + d * 0.7} ${r * 0.72} ${y + 7 * k}Z`} fill={BRASS.dark} />
      <path d={`M${-r} ${y}A${r} ${9 * k} 0 0 0 ${r} ${y}`} fill="none" stroke={BRASS.light} strokeWidth={3.2 * k} />
    </>
  );
}

function Weight({ g }: { g: Geo }) {
  return (
    <g transform={`translate(0 ${g.chain + 5 * g.weight}) scale(${g.weight})`}>
      <circle cy="-86" r="13" fill="none" stroke="#0c0d1c" strokeWidth="10" />
      <circle cy="-86" r="13" fill="none" stroke={IRON.top} strokeWidth="6" />
      <path d="M-46 0V-50L-32 -72H32L46 -50V0Q0 9 -46 0Z" fill={IRON.face} stroke="#0c0d1c" strokeWidth="3" strokeLinejoin="round" />
      <path d="M-32 -72H32L46 -50H-46Z" fill={IRON.top} />
      <path d="M36 -50H46V0Q41 1.6 36 2.6Z" fill={IRON.side} />
      <path d="M-37 -41H30V-6H-37Z" fill="none" stroke={IRON.top} strokeWidth="2.5" />
      <text x="-3.5" y="-14" textAnchor="middle" fontSize="27" fontWeight="800" fill={IRON.cast} style={{ fontFamily: '"Anek Latin", sans-serif', fontStretch: "100%" }}>
        {COMPANY.price}
      </text>
    </g>
  );
}

function CoinShape() {
  const c = GOLD;
  return (
    <>
      <path d="M-16.6 0V-5.5A16.6 5 0 0 1 16.6 -5.5V0A16.6 5 0 0 1 -16.6 0Z" fill={c.side} stroke={c.line} strokeWidth="1.3" />
      <path d="M-12 -1V2.6M-7 0.6V4M-2 1V4.6M3 1V4.6M8 0.6V4M12.5 -1V2.4" stroke={c.line} strokeWidth="0.9" opacity="0.6" />
      <ellipse cy="-5.5" rx="16.6" ry="5" fill={c.top} stroke={c.line} strokeWidth="1.3" />
      <ellipse cy="-5.5" rx="10.6" ry="2.9" fill="none" stroke={c.ring} strokeWidth="1.2" />
    </>
  );
}

/* ── the pile ──────────────────────────────────────────────── */

interface Coin {
  /** its place on the pan */
  x: number;
  y: number;
  on: boolean;
  /** its place in the heap on the counter, or -1 */
  slot: number;
  /** ms into a move, or -1 when still. It drops in from above, falls to the counter, lifts back, or fades. */
  t: number;
  move: "drop" | "fall" | "lift" | "fade";
  /** where the move began, and where it was last drawn, in the drawing */
  from: [number, number];
  at: [number, number];
}
function pile(g: Geo): Coin[] {
  const s = g.coin / 34;
  const jitter = (n: number) => (((n * 47) % 7) - 3) * 0.45 * s;
  return Array.from({ length: coins(LOW) }, (_, n) => ({
    x: ((n % STACKS) - (STACKS - 1) / 2) * g.coin * 1.02 + jitter(n),
    y: g.chain + 2 * s - Math.floor(n / STACKS) * g.thick,
    on: false,
    slot: -1,
    t: -1,
    move: "drop",
    from: [0, 0],
    at: [0, 0],
  }));
}
/** The heap under the pan, in the order coins land: low in the middle, where the bowl hangs deepest. */
function heap(g: Geo): [number, number][] {
  const big = g.W > 400;
  const s = g.coin / 34;
  const cols = big ? 6 : 5;
  const step = big ? 35.4 : 22.5;
  const middle = big ? 110 : 57;
  const across = Array.from({ length: cols }, (_, i) => middle + (i - (cols - 1) / 2) * step);
  const air = across.map((x) => {
    const u = Math.min(1, Math.max(0, Math.abs(x - g.x + g.beam) - g.coin / 2) / g.pan);
    return g.dip * 1.35 * (1 - Math.sqrt(1 - u * u));
  });
  const high = across.map(() => 0);
  return Array.from({ length: coins(LOW) }, (_, n) => {
    const room = high.map((h, i) => h * g.thick - air[i]);
    const i = room.indexOf(Math.min(...room));
    return [across[i] + (((n * 31) % 5) - 2) * 0.7 * s, g.foot - 5 * s - high[i]++ * g.thick];
  });
}
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

const Pile = memo(function Pile({ list, scale, refs }: { list: Coin[]; scale: number; refs: Ref<SVGGElement> }) {
  return (
    <g ref={refs}>
      {list.map((c, i) => (
        <use key={i} href="#pc-gold" transform={`translate(${c.x} ${c.y}) scale(${scale})`} style={{ display: "none" }} />
      ))}
    </g>
  );
});

/* ── the piece ─────────────────────────────────────────────── */

const pct = (v: number) => `${v.toFixed(1)}%`;
const OPENING = "Worth more than it costs. Is it really a bargain?";
function verdict(cost: number) {
  if (cost === BASE.cost) return OPENING;
  const { gap, side } = against(value(cost));
  if (cost === BREAK_EVEN || side === "level") return `If investors want ${pct(cost)}, it is worth what it costs.`;
  return `If investors want ${pct(cost)}, it is ${gap > 0 ? "still a bargain" : "not worth the price"}.`;
}

export default function Scale() {
  const { ref: box, g, s, tight, type, frame } = useStage(wide, narrow);
  const height = usePieceHeight("scale");

  const [cost, setCost] = useState(BASE.cost);
  const [say, setSay] = useState(OPENING);
  /** the button is moving the slider */
  const [busy, setBusy] = useState(false);
  const now = value(cost);
  /** the scale has come to rest at break-even */
  const [found, setFound] = useState(false);
  const [glint, setGlint] = useState(0);

  const beam = useRef<SVGGElement>(null);
  const pans = useRef<(SVGGElement | null)[]>([]);
  const coinsAt = useRef<SVGGElement>(null);
  const table = useRef<SVGGElement>(null);
  const list = useMemo(() => pile(g), [g]);
  const spots = useMemo(() => heap(g), [g]);
  const sim = useRef({
    a: tilt(value(BASE.cost)), va: 0, goal: tilt(value(BASE.cost)),
    swing: [0, 0], vs: [0, 0],
    trip: null as null | { from: number; to: number; t: number; then: string },
    /** the last coin is held back until the opening drops it */
    held: true,
    /** ms left before the opening is over, or -1 */
    intro: -1,
    /** the notch has caught the light this time */
    lit: false,
  });

  /** Where the left pan hangs now. */
  const pan = useCallback((): [number, number] => {
    const r = (sim.current.a * Math.PI) / 180;
    return [g.x - g.beam * Math.cos(r), g.pivot + g.beam * Math.sin(r)];
  }, [g]);
  /** A coin has two drawings: one rides on the pan, one lies on the counter or is on its way. */
  const place = useCallback(
    (c: Coin, i: number) => {
      const k = g.coin / 34;
      const [px, py] = pan();
      const moving = c.t >= 0;
      const riding = c.on && (!moving || c.move === "drop");
      const up = coinsAt.current?.children[i] as SVGUseElement | undefined;
      const down = table.current?.children[i] as SVGUseElement | undefined;
      if (!up || !down) return;
      up.style.display = riding ? "" : "none";
      if (riding) {
        const dy = moving ? -60 * (1 - Math.min(1, c.t / DROP) ** 2) : 0;
        up.setAttribute("transform", `translate(${c.x.toFixed(1)} ${(c.y + dy).toFixed(1)}) scale(${k})`);
        c.at = [px + c.x, py + c.y + dy];
      }
      const lying = !riding && (c.slot >= 0 || (moving && c.move === "lift"));
      down.style.display = lying ? "" : "none";
      if (!lying) return;
      let [x, y] = c.slot >= 0 ? spots[c.slot] : c.at;
      let turn = 0;
      let seen = 1;
      if (moving && c.move === "fall") {
        const u = Math.min(1, c.t / FALL);
        if (u < 1) {
          // Over the back of the pan, then down to the counter, landing flat after one turn.
          const hop = 130 * k;
          turn = (x < c.from[0] ? -360 : 360) * u;
          x = mix(c.from[0], x, u);
          y = c.from[1] - hop * u + (y - c.from[1] + hop) * u * u;
        } else y -= 7 * k * Math.sin(Math.PI * Math.min(1, (c.t - FALL) / BOUNCE));
      } else if (moving && c.move === "lift") {
        const u = Math.min(1, c.t / LIFT);
        const e = u * u * (3 - 2 * u);
        x = mix(c.from[0], px + c.x, e);
        y = mix(c.from[1], py + c.y, e) - 46 * k * Math.sin(Math.PI * u);
      } else if (moving) seen = 1 - c.t / FADE;
      c.at = [x, y];
      down.style.opacity = seen < 1 ? Math.max(0, seen).toFixed(2) : "";
      down.setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${turn.toFixed(0)}) scale(${k})`);
    },
    [g, pan, spots]
  );
  /** Back at the start: coins that were never part of the first pile leave the counter. */
  const sweep = () =>
    list.forEach((c, i) => {
      if (c.on || c.slot < 0) return;
      if (reduce) c.slot = -1;
      else Object.assign(c, { move: "fade", t: 0 });
      place(c, i);
    });

  const draw = useCallback(() => {
    const { a, swing } = sim.current;
    beam.current?.setAttribute("transform", `translate(${g.x} ${g.pivot}) rotate(${(-a).toFixed(3)})`);
    const r = (a * Math.PI) / 180;
    [-1, 1].forEach((side, i) => {
      const x = g.x + side * g.beam * Math.cos(r);
      const y = g.pivot - side * g.beam * Math.sin(r);
      pans.current[i]?.setAttribute("transform", `translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${swing[i].toFixed(3)})`);
    });
  }, [g]);

  const step = (dt: number) => {
    const m = sim.current;
    if (m.trip) {
      m.trip.t += dt;
      const u = Math.min(1, m.trip.t / TRAVEL);
      const e = u * u * (3 - 2 * u);
      setCost(Math.round((m.trip.from + (m.trip.to - m.trip.from) * e) * 10) / 10);
      if (u >= 1) {
        setSay(m.trip.then);
        setBusy(false);
        if (m.trip.to === BREAK_EVEN) {
          setFound(true);
          // The beam swings once past level before it stops.
          m.va += m.trip.from < m.trip.to ? -70 : 70;
        } else sweep();
        m.trip = null;
      }
    }
    if (m.intro >= 0) {
      m.intro -= dt;
      if (m.intro < 0) finished();
    }
    // Damped spring for the beam. The pans swing a little because of it.
    for (let left = dt; left > 0; left -= 8) {
      const h = Math.min(8, left) / 1000;
      const force = (m.goal - m.a) * 120 - m.va * 11.5;
      m.va += force * h;
      m.a += m.va * h;
      m.swing.forEach((at, i) => {
        m.vs[i] += (-at * 95 - m.vs[i] * 5 - force * 0.16) * h;
        m.swing[i] = Math.max(-2, Math.min(2, at + m.vs[i] * h));
      });
    }
    if (!m.trip && !m.lit && m.goal === 0 && Math.abs(m.a) < 0.45 && Math.abs(m.va) < 5) {
      m.lit = true;
      setGlint((n) => n + 1);
    }
    const swaying = m.swing.some((at, i) => Math.abs(at) + Math.abs(m.vs[i]) > 0.03);
    let moving = !!m.trip || m.intro >= 0 || Math.abs(m.goal - m.a) + Math.abs(m.va) > 0.02 || swaying;
    if (!moving) Object.assign(m, { a: m.goal, va: 0, swing: [0, 0], vs: [0, 0] });
    list.forEach((c, i) => {
      if (c.t < 0) return;
      c.t += dt;
      if (c.t >= { drop: DROP, fall: FALL + BOUNCE, lift: LIFT, fade: FADE }[c.move]) {
        // A coin that lands gives the beam a small push.
        if (c.move === "drop" && m.intro >= 0) m.va += 26;
        if (c.move === "fade") c.slot = -1;
        c.t = -1;
      } else moving = true;
      place(c, i);
    });
    draw();
    return moving || m.intro >= 0;
  };

  const { ref, visible, reduce, finished, hold, hands } = usePiece<HTMLDivElement>(
    2,
    () => {
      const m = sim.current;
      m.held = false;
      m.intro = 700;
      const i = coins(BASE.cost) - 1;
      Object.assign(list[i], { on: true, move: "drop", t: 0 });
      kick();
    },
    () => {
      const m = sim.current;
      m.intro = -1;
      if (!m.held) return;
      m.held = false;
      const i = coins(BASE.cost) - 1;
      Object.assign(list[i], { on: true, t: -1 });
      place(list[i], i);
    }
  );
  const kick = useLoop(step, visible, hold);

  // The sum changed: give the beam a new resting place. Money that is lost lands on the counter and comes back from there.
  const drawn = useRef<typeof list>();
  useEffect(() => {
    if (!coinsAt.current) return;
    const m = sim.current;
    const count = coins(cost) - (m.held ? 1 : 0);
    const jump = reduce || drawn.current !== list || !visible;
    // Another size of drawing: the same coins, in the same places.
    if (drawn.current !== list) drawn.current?.forEach(({ on, slot }, i) => Object.assign(list[i], { on, slot }));
    drawn.current = list;
    let going = list.filter((c) => c.t >= 0).length;
    let lying = list.filter((c) => c.slot >= 0).length;
    const turn = (c: Coin, i: number) => {
      const on = i < count;
      if (on !== c.on) {
        const moves = !jump && going < 10;
        if (moves) going++;
        place(c, i); // brings c.at up to date
        c.move = on ? (c.slot < 0 ? "drop" : "lift") : "fall";
        c.slot = on ? -1 : lying++;
        c.from = c.at;
        c.on = on;
        c.t = moves ? 0 : -1;
      } else if (!jump) return;
      place(c, i);
    };
    // The top coin leaves first, and the last to land is the first to go back.
    for (let i = list.length - 1; i >= count; i--) turn(list[i], i);
    for (let i = 0; i < count; i++) turn(list[i], i);
    if (cost !== BREAK_EVEN) m.lit = false;
    m.goal = cost === BREAK_EVEN ? 0 : tilt(value(cost));
    if (jump) Object.assign(m, { a: m.goal, va: 0, swing: [0, 0], vs: [0, 0] });
    draw();
    if (!jump) kick();
  }, [cost, list, reduce, visible, place, draw, kick]);

  // The line waits until the slider has rested, so a drag does not read out every step.
  const rest = useRef(0);
  useEffect(() => () => window.clearTimeout(rest.current), []);
  const answer = (v: number) => {
    setSay(verdict(v));
    setFound(v === BREAK_EVEN);
  };
  const slide = (v: number) => {
    sim.current.trip = null;
    setBusy(false);
    setFound(false);
    setCost(v);
    window.clearTimeout(rest.current);
    rest.current = window.setTimeout(() => answer(v), REST);
  };
  const press = () => {
    glide(ref.current);
    window.clearTimeout(rest.current);
    if (busy) return;
    // The slider is there already; it has only just stopped.
    if (!found && cost === BREAK_EVEN) return answer(cost);
    const to = found ? BASE.cost : BREAK_EVEN;
    const then = found ? OPENING : cost === BASE.cost ? "Less than one point more, and the bargain is gone." : verdict(BREAK_EVEN);
    setFound(false);
    if (reduce) {
      if (found) sweep();
      setFound(!found);
      setCost(to);
      setSay(then);
      return;
    }
    sim.current.trip = { from: cost, to, t: 0, then };
    setBusy(true);
    kick();
  };
  /** The cursor nudges a pan and it swings back. */
  const nudge = (i: number) => {
    if (reduce) return;
    sim.current.vs[i] += i ? 14 : -14;
    kick();
  };
  const start = useRef({ cost, found });

  return (
    <div ref={ref} {...hands} role="group" aria-label="Interactive: weigh what a share is worth against its price." className="pc" style={{ height }}>
      <style>{CSS}</style>
      <Lead>{say}</Lead>
      <div ref={box} className="pc-stage on-lac drawn text-ink" style={{ background: "repeating-linear-gradient(90deg,rgb(255 255 255/.05) 0 1px,transparent 1px 4px),repeating-linear-gradient(0deg,rgb(0 0 0/.07) 0 1px,transparent 1px 3px),rgb(92 18 48)" }}>
        <div className="pc-frame" style={frame}>
          <svg viewBox={`0 0 ${g.W} ${g.H}`} role="img" aria-label="A balance scale. Left, what a share is worth. Right, today's price.">
            <defs>
              <g id="pc-gold"><CoinShape /></g>
            </defs>
            <Fork g={g} glint={glint} />
            <Post g={g} />
            <Pile list={list} scale={g.coin / 34} refs={table} />
            <g ref={(n) => (pans.current[0] = n)} onPointerEnter={() => nudge(0)}>
              <DishBack g={g} />
              <Pile list={list} scale={g.coin / 34} refs={coinsAt} />
              <DishFront g={g} />
            </g>
            <g ref={(n) => (pans.current[1] = n)} onPointerEnter={() => nudge(1)}>
              <DishBack g={g} />
              <Weight g={g} />
              <DishFront g={g} />
            </g>
            <g ref={beam}>
              <Beam g={g} />
            </g>
            <Plate g={g} size={type(15)} />
            <rect x={-PAST} y={g.foot} width={g.W + PAST * 2} height={g.H - g.foot} fill="#4a2809" />
            <path d={`M${-PAST} ${g.foot + g.runner + 9}H${g.W + PAST}M${-PAST} ${g.foot + g.runner + 21}H${g.W + PAST}`} stroke="#3b1f06" strokeWidth="1.5" />
          </svg>
          {/* as wide as the stage, whatever the drawing's own width */}
          <div className="pointer-events-none absolute" style={{ top: g.foot * s - 1, left: -frame.left, right: -frame.left }}>
            <Cloth motif="chevron" dyes={["lac", "turmeric"]} cell={1.2} feather={0} className={tight ? "h-[13px]" : "h-[16px]"} />
          </div>
          {[
            [tight ? "Worth" : "What a share is worth", g.x - g.beam],
            ["Price today", g.x + g.beam],
          ].map(([label, x]) => (
            <span
              key={label}
              aria-hidden
              className="absolute flex -translate-x-1/2 items-center whitespace-nowrap font-semibold leading-none text-[#f7f5ee]"
              style={{ left: Number(x) * s, top: g.foot * s + (tight ? 13 : 16), bottom: 0, fontSize: type(tight ? 15 : 16) * s }}
            >
              {label}
            </span>
          ))}
        </div>
        <p className="absolute left-4 top-3 font-display text-[34px] font-bold leading-none tabular-nums sm:left-5 sm:text-[40px]" aria-hidden>
          {Math.round(now)} <span className="font-sans text-[18px] font-semibold">a share</span>
        </p>
      </div>
      <div className="pc-row pc-guess">
        <label className="pc-left drawn block">
          <span className="flex items-baseline justify-between text-base font-semibold leading-[22px]">
            Cost of capital
            <span className="font-display text-xl font-bold leading-[22px] tabular-nums">{pct(cost)}</span>
          </span>
          <input
            type="range"
            className="pc-rider"
            min={LOW}
            max={HIGH}
            step={0.1}
            value={cost}
            aria-label="Cost of capital, the return investors ask for"
            aria-valuetext={`${cost.toFixed(1)} percent. Worth ${Math.round(now)} a share, price ${COMPANY.price}.`}
            onPointerDown={() => {
              start.current = { cost, found };
              glide(ref.current);
            }}
            // A finger that only meant to scroll past leaves the slider as it was.
            onPointerCancel={() => {
              if (cost === start.current.cost) return;
              slide(start.current.cost);
              setFound(start.current.found);
            }}
            onChange={(e) => slide(+e.target.value)}
          />
        </label>
        <button type="button" onClick={press} className="sewn">
          {found ? "Start again" : "Find the break-even"}
        </button>
      </div>
    </div>
  );
}

/** A brass plate screwed to the foot. */
function Plate({ g, size }: { g: Geo; size: number }) {
  const w = size * 8.3;
  const h = size * 1.6;
  return (
    <g transform={`translate(${g.x} ${g.foot - h - 2})`}>
      <rect x={-w / 2} width={w} height={h} rx="2" fill={BRASS.light} stroke={BRASS.edge} strokeWidth="1.8" />
      <circle cx={-w / 2 + 5} cy={h / 2} r="1.7" fill={BRASS.dark} />
      <circle cx={w / 2 - 5} cy={h / 2} r="1.7" fill={BRASS.dark} />
      <text y={h * 0.72} textAnchor="middle" fontSize={size} fontWeight="600" fill="#3b210b">
        Sample company
      </text>
    </g>
  );
}

const CSS = `
.sc-run{stroke-dasharray:.3 2;stroke-dashoffset:.3;animation:sc-run .42s ease-in 1 both}
.sc-catch{opacity:0;transform-origin:0 -67px;animation:sc-catch .6s .3s ease-out 1}
@keyframes sc-run{0%{stroke-dashoffset:.3;opacity:1}90%{opacity:1}100%{stroke-dashoffset:-1;opacity:0}}
@keyframes sc-catch{0%{opacity:0;transform:scale(1)}25%{opacity:1;transform:scale(1.5)}100%{opacity:0;transform:scale(1)}}
`;
