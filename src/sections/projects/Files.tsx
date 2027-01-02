/**
 * Vantage in miniature: it shows how loaded each person is, and you move the work.
 * One file is ten percent. Over 90 is overloaded and under 50 is available, as in the product.
 * The two piles (React state) are the truth; the files catch up with them, so any tap is safe mid-flight.
 */
import { memo, useCallback, useEffect, useRef, useState } from "react";
import { DYE } from "../../ui/weave";
import { Lead, glide, usePieceHeight, useStage } from "./kit";
import { useLoop, usePiece } from "./usePiece";
import { JIG, Meera, OfficeFile, Ravi } from "./filesArt";
import type { Face } from "./filesArt";

type Side = 0 | 1;
type Piles = [number[], number[]];
const NAMES = ["Ravi", "Meera"];
const START: Piles = [[0, 1, 2, 3, 4, 5, 6, 7, 8, 9], [10, 11, 12, 13]];
const MOST = 10;
const EVEN = 7;
const LAST = 9; // the file that drops onto Ravi's pile in the opening

const wide = { W: 592, H: 400, desk: 290, x: [150, 442], chin: 193, k: 1.15, file: [176, 14.5], plate: [250, 66, 27] };
const narrow: typeof wide = { W: 350, H: 372, desk: 276, x: [90, 260], chin: 176, k: 0.95, file: [132, 14], plate: [154, 76, 17] };
type Geo = typeof wide;
const PAST = 300;

const LIFT = 90;
const FLY = 420;
const LAND = 120;
const GAP = 160;
const DROP = 460;

const flag = (n: number) =>
  n > 9 ? { word: "Overloaded", fill: "#b3123f", bar: "#d0245a", w: 94 } : n < 5 ? { word: "Available", fill: "#0a6b47", bar: DYE.leaf, w: 80 } : null;
const OPENING = "Vantage shows who is overloaded. You move the files.";
function verdict([r, m]: number[], was: number[]) {
  if (r === EVEN) return "Same work, shared out. Seven files each.";
  if (r > 9) return OPENING;
  if (m > 9) return "Now Meera is buried. Move some back.";
  return Math.max(...was) > 9 && Math.max(r, m) === 9 ? "One file moved. Nobody is overloaded." : "Nobody is overloaded.";
}

interface Flight {
  x: number;
  y: number;
  t: number;
  wait: number;
  /** a file with nowhere to go only lifts and settles; the opening's file falls from above */
  kind: "fly" | "hop" | "drop";
}
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export default function Files() {
  const { ref: box, g, s, tight, type, frame } = useStage(wide, narrow);
  const height = usePieceHeight("files");

  const [piles, setPiles] = useState(START);
  /** what each desk holds once files in the air have landed */
  const [held, setHeld] = useState([9, 4]);
  const [say, setSay] = useState(OPENING);
  const [busy, setBusy] = useState(false);
  const even = !busy && held[0] === EVEN && held[1] === EVEN;

  const nodes = useRef<(SVGGElement | null)[]>([]);
  const ravi = useRef<Face>({ head: null, body: null, eyes: null });
  const meera = useRef<Face>({ head: null, body: null, eyes: null });
  const sim = useRef({
    piles: START,
    air: new Map<number, Flight>(),
    waiting: true,
    before: [10, 4],
    then: "",
    /** eyes, heads and Ravi's shoulders */
    look: [[0, 0], [0, 0]],
    bob: [0, 0],
    drop: 0,
    over: null as Side | null,
    lift: [0, 0],
    fresh: true,
  });

  const rest = useCallback(
    (id: number) => {
      const side = sim.current.piles[0].includes(id) ? 0 : 1;
      return { side: side as Side, x: g.x[side] + JIG[id], y: g.desk + 4 - sim.current.piles[side].indexOf(id) * g.file[1] };
    },
    [g]
  );
  /** Where a file is now, and how squashed. */
  const spot = useCallback(
    (id: number) => {
      const m = sim.current;
      const to = rest(id);
      const f = m.air.get(id);
      if (!f) {
        const top = m.piles[to.side][m.piles[to.side].length - 1] === id;
        return { x: to.x, y: to.y - (top ? m.lift[to.side] : 0), squash: 1 };
      }
      if (f.wait > 0) return { x: f.x, y: f.y, squash: 1 };
      if (f.kind === "hop") return { x: to.x, y: to.y - 8 * Math.sin(Math.PI * Math.min(1, f.t / (LIFT * 2))), squash: 1 };
      const air = f.kind === "drop" ? DROP : LIFT + FLY;
      const squash = f.t > air ? 1 - (2 / g.file[1]) * Math.sin(Math.PI * Math.min(1, (f.t - air) / LAND)) : 1;
      if (f.kind === "drop") {
        const u = Math.min(1, f.t / DROP);
        return { x: to.x, y: mix(-40, to.y, u * u), squash };
      }
      if (f.t < LIFT) return { x: f.x, y: f.y - 8 * (f.t / LIFT), squash: 1 };
      const u = Math.min(1, (f.t - LIFT) / FLY);
      const e = u * u * (3 - 2 * u);
      return { x: mix(f.x, to.x, e), y: mix(f.y - 8, to.y, u) - 240 * u * (1 - u), squash };
    },
    [g, rest]
  );

  /** Where each person looks: the file in the air, the one under the cursor, or each other. */
  const gaze = () => {
    const m = sim.current;
    const flying = [...m.air].find(([, f]) => f.wait <= 0);
    const id = flying?.[0] ?? (m.over === null ? undefined : m.piles[m.over][m.piles[m.over].length - 1]);
    return [0, 1].map((i) => {
      const eye = g.chin - 49 * g.k;
      const at = id === undefined ? { x: g.x[1 - i], y: eye + 26 } : spot(id);
      const dx = at.x - g.x[i];
      const dy = at.y - eye;
      const d = Math.hypot(dx, dy) || 1;
      return [(dx / d) * 3.8, (dy / d) * 2.6];
    });
  };

  const draw = useCallback(() => {
    const m = sim.current;
    nodes.current.forEach((node, id) => {
      if (!node) return;
      node.style.display = m.waiting && id === LAST ? "none" : "";
      const { x, y, squash } = spot(id);
      node.setAttribute("transform", `translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(1 ${squash.toFixed(3)})`);
    });
    [ravi, meera].forEach((who, i) => {
      who.current.head?.setAttribute("transform", `translate(0 ${m.bob[i].toFixed(2)})`);
      who.current.eyes?.setAttribute("transform", `translate(${m.look[i][0].toFixed(2)} ${m.look[i][1].toFixed(2)})`);
    });
    ravi.current.body?.setAttribute("transform", `translate(0 ${m.drop.toFixed(2)})`);
  }, [spot]);

  const count = () => {
    const m = sim.current;
    // A file counts on the desk it is leaving until it lifts, and on the other once it has landed.
    const next = [0, 0];
    m.piles.forEach((pile, side) =>
      pile.forEach((id) => {
        const f = m.air.get(id);
        if (!f || f.kind === "hop") next[side] += m.waiting && id === LAST ? 0 : 1;
        else if (f.wait > 0) next[1 - side]++;
      })
    );
    setHeld((h) => (h[0] === next[0] && h[1] === next[1] ? h : next));
  };

  const step = (dt: number) => {
    const m = sim.current;
    const pull = 1 - Math.exp(-dt / 70);
    let moving = false;
    const near = (at: number, to: number) => {
      if (Math.abs(to - at) < 0.04) return to;
      moving = true;
      return at + (to - at) * pull;
    };
    m.air.forEach((f, id) => {
      if (f.wait > 0) {
        f.wait -= dt;
        return;
      }
      const side = rest(id).side;
      const was = f.t;
      f.t += dt;
      const air = f.kind === "drop" ? DROP : f.kind === "hop" ? LIFT * 2 : LIFT + FLY;
      // One head comes up as the file leaves, the other goes down as it lands.
      if (f.kind === "fly" && was === 0) m.bob[1 - side] = -3;
      if (f.kind !== "hop" && was < air && f.t >= air) m.bob[side] = 3;
      if (f.t >= air + (f.kind === "hop" ? 0 : LAND)) m.air.delete(id);
    });
    if (m.air.size) moving = true;
    const eyes = gaze();
    const done = !m.air.size && m.piles[0].length === EVEN;
    [0, 1].forEach((i) => {
      m.look[i] = m.look[i].map((v, a) => near(v, eyes[i][a]));
      m.bob[i] = near(m.bob[i], 0);
      m.lift[i] = near(m.lift[i], m.over === i ? 6 : 0);
    });
    m.drop = near(m.drop, done ? 4 : 0);
    draw();
    count();
    if (!m.air.size && m.then) {
      setSay(m.then);
      m.then = "";
      setBusy(false);
    } else if (!m.air.size) setBusy(false);
    if (!moving) finished();
    return moving;
  };

  const { ref, visible, reduce, finished, hold, hands } = usePiece<HTMLDivElement>(
    4,
    () => {
      sim.current.waiting = false;
      sim.current.air.set(LAST, { x: 0, y: 0, t: 0, wait: 0, kind: "drop" });
      kick();
    },
    () => {
      sim.current.waiting = false;
      sim.current.air.delete(LAST);
      count();
      draw();
    }
  );
  const kick = useLoop(step, visible, hold);
  useEffect(() => {
    if (sim.current.fresh) {
      sim.current.look = gaze();
      sim.current.fresh = false;
    }
    draw();
  });

  /** Sends the top `n` files from one desk to the other. */
  const send = (from: Side, n: number, now?: string) => {
    const m = sim.current;
    const to = (1 - from) as Side;
    const next: Piles = [[...m.piles[0]], [...m.piles[1]]];
    if (!m.air.size) m.before = m.piles.map((p) => p.length);
    m.waiting = false;
    for (let i = 0; i < n; i++) {
      const id = next[from][next[from].length - 1];
      const { x, y } = spot(id);
      next[from].pop();
      next[to].push(id);
      if (!reduce) m.air.set(id, { x, y, t: 0, wait: i * GAP, kind: "fly" });
    }
    m.piles = next;
    setPiles(next);
    const words = verdict(next.map((p) => p.length), m.before);
    if (reduce) {
      setSay(words);
      m.look = gaze();
      m.drop = next[0].length === EVEN ? 4 : 0;
    } else {
      m.then = words;
      if (now) setSay(now);
      setBusy(true);
    }
    count();
    draw();
    kick();
  };
  const tap = (from: Side) => {
    glide(ref.current);
    const m = sim.current;
    const other = 1 - from;
    if (m.piles[other].length < MOST) return send(from, 1);
    const id = m.piles[from][m.piles[from].length - 1];
    if (!reduce && !m.air.has(id)) m.air.set(id, { x: 0, y: 0, t: 0, wait: 0, kind: "hop" });
    const words = `${NAMES[other]} has no room for more.`;
    if (m.air.size) m.then = words;
    setSay(words);
    kick();
  };
  const fuller = (): Side => (sim.current.piles[0].length >= sim.current.piles[1].length ? 0 : 1);
  const one = () => {
    if (sim.current.piles[0].length !== EVEN) tap(fuller());
  };
  const share = () => {
    glide(ref.current);
    const n = sim.current.piles[0].length;
    if (n !== EVEN) send(fuller(), Math.abs(n - EVEN));
    else if (even) send(1, MOST - EVEN);
  };
  const hover = (side: Side | null) => {
    sim.current.over = side;
    if (reduce) sim.current.lift = [0, 0];
    kick();
  };

  const order = [...piles[0], ...piles[1]];
  const buried = held[1] > 9;
  return (
    <div ref={ref} {...hands} role="group" aria-label="Interactive: two people and their work. Move files until nobody is overloaded." className="pc" style={{ height }}>
      <style>{CSS}</style>
      <Lead>{say}</Lead>
      <div ref={box} className="pc-stage drawn">
        <div className="pc-frame" style={frame}>
          <svg viewBox={`0 0 ${g.W} ${g.H}`} aria-hidden>
            <Room g={g} size={type(16)} />
            <g transform={`translate(${g.x[0]} ${g.chin}) scale(${g.k})`}>
              <Ravi calm={even} face={ravi} />
            </g>
            <g transform={`translate(${g.x[1]} ${g.chin}) scale(${g.k})`}>
              <Meera calm={even} face={meera} worried={buried} />
            </g>
            <Desk g={g} />
            {[0, 1].map((i) => (
              <Plate key={i} g={g} side={i as Side} n={held[i]} type={type} tight={tight} />
            ))}
            {order.map((id) => (
              <g key={id} ref={(e) => (nodes.current[id] = e)}>
                <OfficeFile id={id} w={g.file[0]} h={g.file[1]} />
              </g>
            ))}
          </svg>
          {[0, 1].map((i) => {
            const n = piles[i].length;
            return (
              <button
                key={i}
                type="button"
                onClick={() => tap(i as Side)}
                onPointerEnter={(e) => e.pointerType === "mouse" && hover(i as Side)}
                onPointerLeave={() => hover(null)}
                onFocus={(e) => e.currentTarget.matches(":focus-visible") && hover(i as Side)}
                onBlur={() => hover(null)}
                aria-label={`${NAMES[i]}, ${n} files, ${n * 10} percent${flag(n) ? `, ${flag(n)!.word.toLowerCase()}` : ""}. Move one file to ${NAMES[1 - i]}.`}
                className="absolute"
                style={{ left: (g.x[i] - 88) * s, width: 176 * s, top: (g.desk - 150) * s, height: 160 * s }}
              />
            );
          })}
        </div>
      </div>
      <div className="pc-row pc-two">
        <button type="button" onClick={one} aria-disabled={even || undefined} className={`sewn sewn-plain ${even ? "fl-off" : ""}`}>
          Move one file
        </button>
        <button type="button" onClick={share} className="sewn">
          {even ? "Start again" : "Share it out"}
        </button>
      </div>
    </div>
  );
}

const Room = memo(function Room({ g, size }: { g: Geo; size: number }) {
  const across = g.W + PAST * 2;
  const w = size * 7.5;
  return (
    <>
      <rect x={-PAST} y={-PAST} width={across} height={g.desk + PAST} fill="#dfeaf6" />
      <rect x={-PAST} y={g.desk - 84} width={across} height="84" fill="#c4d6ea" />
      <rect x={-PAST} y={g.desk - 87} width={across} height="4" fill="#a9bfda" />
      <g transform={`translate(${g.W / 2} ${g.W > 400 ? 0 : -6})`}>
        <path d={`M${-w / 3} 24L0 8L${w / 3} 24`} stroke="#5c66a8" strokeWidth="2" fill="none" />
        <circle cy="8" r="3.500" fill="#5c66a8" />
        <rect x={-w / 2} y="24" width={w} height={size * 1.8} fill="#fff" stroke={DYE.indigo} strokeWidth="2.500" />
        <text y={24 + size * 1.24} textAnchor="middle" fontSize={size} fontWeight="600" fill={DYE.indigo}>
          Sample team
        </text>
      </g>
    </>
  );
});

const Desk = memo(function Desk({ g }: { g: Geo }) {
  const across = g.W + PAST * 2;
  return (
    <>
      <rect x={-PAST} y={g.desk} width={across} height="12" fill="#c98b4b" />
      <rect x={-PAST} y={g.desk} width={across} height="3.500" fill="#e9bd80" />
      <rect x={-PAST} y={g.desk + 12} width={across} height="400" fill="#8a5526" />
      <path d={`M${-PAST} ${g.desk + 13}H${g.W + PAST}`} stroke="#5e3815" strokeWidth="2.500" />
      <path d={`M${g.W / 2} ${g.desk + 12}V${g.H + 100}`} stroke="#5e3815" strokeWidth="3" />
      {g.x.map((x) => (
        <rect key={x} x={x - g.file[0] / 2 + 2} y={g.desk + 2} width={g.file[0]} height="6" fill="#5e3815" opacity=".35" />
      ))}
    </>
  );
});

/** The name plate on the desk front: who, how loaded, and Vantage's flag. */
function Plate({ g, side, n, type, tight }: { g: Geo; side: Side; n: number; type: (base: number) => number; tight: boolean }) {
  const [w, h, down] = g.plate;
  const f = flag(n);
  const name = tight ? 20 : 24;
  const line = tight ? 24 : 29;
  const bar = tight ? 33 : 42;
  const size = type(tight ? 15 : 17);
  const wide = f ? f.w * (size / 17) + (tight ? 6 : 0) : 0;
  const at = tight ? { x: 12, y: 48, h: 23 } : { x: side ? 79 : 74, y: 8, h: 26 };
  return (
    <g transform={`translate(${g.x[side] - w / 2} ${g.desk + down})`}>
      <rect width={w} height={h} fill={DYE.cotton} stroke="#3b210b" strokeWidth="1.500" />
      <text x="12" y={line} className="font-display" fontSize={name} fontWeight="700" fill={DYE.indigo}>
        {NAMES[side]}
      </text>
      <text x={w - 12} y={line} textAnchor="end" className="font-display tabular-nums" fontSize={name} fontWeight="700" fill={DYE.indigo}>
        {n * 10}%
      </text>
      <rect x="12" y={bar} width={w - 24} height="10" fill="#d5dbf0" />
      <rect className="fl-bar" x="12" y={bar} width={w - 24} height="10" fill={f?.bar ?? DYE.sky} style={{ transform: `scaleX(${n / 10})`, transformOrigin: "12px 0" }} />
      {!f && (
        <text x={at.x} y={at.y + at.h / 2 + size * 0.34} fontSize={size} fontWeight="600" fill={DYE.indigo}>
          {n} files
        </text>
      )}
      {f && (
        <g key={f.word} className="fl-flag" style={{ transformOrigin: `0 ${at.y + at.h}px` }}>
          <rect x={at.x} y={at.y} width={wide} height={at.h} fill={f.fill} />
          <text x={at.x + wide / 2} y={at.y + at.h / 2 + size * 0.34} textAnchor="middle" fontSize={size} fontWeight="600" fill="#fff">
            {f.word}
          </text>
        </g>
      )}
    </g>
  );
}

const CSS = `
.fl-bar{transition:transform .26s ease-out,fill .26s}
.fl-flag{animation:fl-up .26s ease-out 1}
@keyframes fl-up{0%{transform:scaleY(0)}70%{transform:scaleY(1.12)}100%{transform:scaleY(1)}}
.pc-row .fl-off{color:rgb(var(--ink)/.45);box-shadow:inset 0 0 0 1.5px rgb(var(--ink)/.3);cursor:default}
.pc-row .fl-off:hover{transform:none}
`;
