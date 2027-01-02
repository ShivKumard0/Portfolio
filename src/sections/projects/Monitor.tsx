/**
 * MINDMATE Monitor in miniature: a false alarm, until you pull the dashed line up to what is normal for you.
 * Every score comes from the product's documented steps (stressScore.ts): compare five signals with a normal,
 * weigh the gaps, squash the sum to 0 to 100. The alarm comes on at 75.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Lead, NARROW, glide, usePieceHeight, useStage } from "./kit";
import { READINGS, fromGaps, gaps } from "./stressScore";
import type { Gaps, Signal } from "./stressScore";
import { PHONE, useLoop, useMedia, usePiece } from "./usePiece";
import type { CSSProperties, KeyboardEvent, PointerEvent } from "react";

const ROWS: [Signal, string][] = [
  ["skin", "Skin"],
  ["heart", "Heart rhythm"],
  ["brain", "Brain"],
  ["pressure", "Blood pressure"],
  ["oxygen", "Oxygen"],
];
/** How far each signal sits above an average person's: at rest, and when stressed. */
const REST = gaps(READINGS.still, READINGS.average);
const TENSE = gaps(READINGS.exam, READINGS.average);
const NONE: Gaps = { skin: 0, heart: 0, brain: 0, pressure: 0, oxygen: 0 };
const FROM_MINE = gaps(READINGS.exam, READINGS.still);
/** The gaps when each row's body is `b` of the way to stressed and its dashed line `u` of the way to your normal. */
const scoreAt = (b: number[], u: number[]) => {
  const g = { ...NONE };
  ROWS.forEach(([k], i) => {
    const calm = REST[k] * (1 - u[i]);
    const tense = TENSE[k] + (FROM_MINE[k] - TENSE[k]) * u[i];
    g[k] = calm + (tense - calm) * b[i];
  });
  return fromGaps(g);
};
const ALARM = 75;
const FIRST = `Average person, stress score ${fromGaps(REST)}`;

const ROW_MS = 380;
const ROW_GAP = 110;
const AFTER = 1000; // the lines run on this long after a change
const OPEN = 900;
/** How much of the readings stands before the opening, so the screen is never empty. */
const BEGUN = 0.6;
const GLIDE = 260; // the line goes to the nearer end once you let go
const KEY = 120;
/** After the bell the line lifts and drops back, once: it can be pulled, and this way. */
const HINT_AT = 560;
const HINT = 600;
const LIFT = 12;
const lifted = (t: number) => (t <= 0 || t >= 1 ? 0 : t < 0.3 ? settle(t / 0.3) : 1 - ((t - 0.3) / 0.7) ** 2);
/** The dashed line is a thread: it lands with speed and swings on the way it was going, its ends held still. */
const RING = 480;
const SWING = 8; // at most, px
const ring = (t: number, x: number) => (1 - t) ** 1.5 * Math.sin(t * Math.PI * 4) * Math.sin(Math.PI * x);
/** Held, each row follows the row beside it this much later, ms: one cloth edge being lifted. */
const TRAIL = 18;
/** The line has met the readings: green runs along each of them, from the grip to the left. */
const MEET = 350;
const MEET_GAP = 40;
const HEAD = 46;
/** The red band is down this long after the alarm comes on; then the bell rings. */
const LANDED = 130;
/** Let go above this and the line goes up to your normal, below it and it goes back. */
const ENOUGH = 0.6;

/** The screen fills its frame, so it has no size of its own. */
const FRAME = { W: 592, H: 400 };
const smooth = (t: number) => t * t * (3 - 2 * t);
const settle = (t: number) => 1 - (1 - t) ** 3;
/** Two that do not brake before the end: sent by a button or a key, and let go. */
const sent = (t: number) => t * t * (1.6 - 0.6 * t);
const SENT = 1.4; // its speed at the end
const fall = (t: number) => t * t;
const FALL = 2;
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const noise = (k: number) => {
  const v = Math.sin(k * 12.9898) * 43758.5453;
  return v - Math.floor(v) - 0.5;
};
/** A slow, nearly flat line, never a heartbeat. */
const waver = (x: number, row: number) => {
  const k = x / 5;
  const i = Math.floor(k);
  return Math.sin(x / 19 + row * 2) * 1.3 + (noise(i + row * 97) * (1 - (k - i)) + noise(i + 1 + row * 97) * (k - i)) * 3;
};

type End = 0 | 1;
const nearer = (u: number): End => (u >= ENOUGH ? 1 : 0);
const OPENING = "It says stressed. Pull the dashed line up to your normal.";
/** where the first does not fit on its line */
const SHORT = "Pull the dashed line up to your normal.";
const BACK = "Back to the average person.";
/** What is true at rest: [line on the average person, line on your normal]. */
const CALM_SAYS = [OPENING, "Now it knows your normal. The alarm stops."];
const TENSE_SAYS = ["Then the alarm is right.", "This time the alarm is right."];

interface Change {
  u: number;
  b: End;
  fromU: number[];
  fromB: number[];
  ms: number;
  gap: number;
  t: number;
  /** started by a button, not by the hand on the line */
  button: boolean;
  /** the alarm was on already */
  loud: boolean;
  /** the scores at both ends; on the way it stays between them */
  low: number;
  high: number;
}

export default function Monitor() {
  const { ref: box, box: size } = useStage(FRAME, FRAME);
  const height = usePieceHeight("monitor");
  const tight = size.w > 0 && size.w < NARROW;
  const phone = useMedia(PHONE);
  const W = size.w || FRAME.W;
  const H = size.h || FRAME.H;
  const g = useMemo(() => {
    const top = tight ? 118 : 82;
    const row = (H - top - (tight ? 12 : 14)) / 5;
    return tight
      ? { band: 42, head: 23.5, pad: 14, from: 118, to: W - 34, edge: W, grip: W - 20, r: 13, top, row, unit: row * 0.3, foot: 7, past: [3, 9] }
      : { band: 50, head: 28.5, pad: 22, from: 160, to: W - 188, edge: W - 156, grip: W - 174, r: 13, top, row, unit: row * 0.28, foot: 8, past: [13, 9] };
  }, [W, H, tight]);

  /** the dashed line has reached your normal */
  const [own, setOwn] = useState(false);
  /** there is something to start again from */
  const [moved, setMoved] = useState(false);
  const [held, setHeld] = useState(false);
  const [say, setSay] = useState(OPENING);
  const [score, setScore] = useState(() => fromGaps(REST));
  const [bell, setBell] = useState({ n: 0, wait: 0 });
  /** the mark on the score bar is knocked the way the score passes it */
  const [knock, setKnock] = useState({ n: 0, by: 0 });
  /** the grip itself is at your normal; the other rows may still be on their way */
  const [up, setUp] = useState(false);
  const [nudge, setNudge] = useState(false);
  const [row, setRow] = useState<number | null>(null);
  const alarm = score >= ALARM;

  const lines = useRef<(SVGPathElement | null)[]>([]);
  const fills = useRef<(SVGPathElement | null)[]>([]);
  const greens = useRef<(SVGPathElement | null)[]>([]);
  const heads = useRef<(SVGPathElement | null)[]>([]);
  const dashes = useRef<(SVGPathElement | null)[]>([]);
  const reach = useRef<(SVGPathElement | null)[]>([]);
  const grip = useRef<HTMLDivElement>(null);
  const knob = useRef<HTMLSpanElement>(null);
  const sim = useRef({
    /** per row: how far the dashed line is on its way to your normal, and the body on its way to stressed */
    u: ROWS.map(() => 0),
    b: ROWS.map(() => 0),
    body: 0 as End,
    change: null as null | Change,
    /** the hand on the line: on which row, and how fast, in px per ms of the Skin line */
    hold: null as null | { id: number; row: number; y: number; from: number; u: number; was: number; speed: number; went: boolean },
    /** "I feel stressed", pressed while it was still learning */
    next: false,
    /** the last resting state that was put into words */
    told: "0 0 ",
    alarm: true,
    moved: false,
    /** ms since the bell, or -1 */
    hint: -1,
    /** per row: ms since the dashed line landed, or -1 */
    ring: ROWS.map(() => -1),
    /** and how far it swings, px, down */
    swing: ROWS.map(() => 0),
    /** per row: ms since the line met the readings; before zero it waits */
    meet: ROWS.map(() => Infinity),
    run: 0,
    phase: 0,
    /** how much of the lines is drawn: the opening runs them across once */
    drawn: BEGUN,
    playing: false,
  });

  const draw = useCallback(() => {
    const m = sim.current;
    const lift = m.hint > HINT_AT ? (LIFT / (REST.skin * g.unit)) * lifted((m.hint - HINT_AT) / HINT) : 0;
    const end = g.from + (g.to - g.from) * smooth(clamp(m.drawn));
    ROWS.forEach(([k], i) => {
      const base = g.top + g.row * (i + 1) - g.foot;
      const normal = base - REST[k] * (m.u[i] + (m.u[i] > 0.5 ? -lift : lift)) * g.unit;
      const now = base - (REST[k] + (TENSE[k] - REST[k]) * m.b[i]) * g.unit;
      const trace = (a: number, z: number) => {
        const pts: string[] = [];
        for (let x = a; x < z; x += 4) pts.push(`${x.toFixed(1)} ${(now + waver(x + m.phase, i)).toFixed(1)}`);
        pts.push(`${z.toFixed(1)} ${(now + waver(z + m.phase, i)).toFixed(1)}`);
        return `M${pts.join("L")}`;
      };
      const over = normal - now > 3;
      const met = m.meet[i] / MEET;
      // green only when the line has reached it, or where it never was above
      const warm = over || (REST[k] * g.unit > 3 && (m.u[i] < 1 || met < 1));
      const line = trace(g.from, end);
      lines.current[i]?.setAttribute("d", line);
      lines.current[i]?.setAttribute("stroke", warm ? "#ffd9c4" : "#80deae");
      const front = g.to - (g.to - g.from + HEAD) * met;
      const runs = met > 0 && met < 1 && !over;
      greens.current[i]?.setAttribute("d", runs ? trace(Math.max(g.from, front), g.to) : "");
      heads.current[i]?.setAttribute("d", runs && front + HEAD > g.from + 1 ? trace(Math.max(g.from, front), Math.min(g.to, front + HEAD)) : "");
      fills.current[i]?.setAttribute("d", over ? `${line}L${end.toFixed(1)} ${normal}L${g.from} ${normal}Z` : "");
      const level = `M${g.from - g.past[0]} ${normal.toFixed(1)}H${g.to + g.past[1]}`;
      const t = m.ring[i] / RING;
      let thread = level;
      if (t >= 0 && t < 1) {
        const long = g.to + g.past[1] - g.from + g.past[0];
        const at = (n: number) => `${(g.from - g.past[0] + (long * n) / 32).toFixed(1)} ${(normal + m.swing[i] * ring(t, n / 32)).toFixed(1)}`;
        thread = `M${Array.from({ length: 33 }, (_, n) => at(n)).join("L")}`;
      }
      dashes.current[i]?.setAttribute("d", thread);
      reach.current[i]?.setAttribute("d", level);
      if (!i) knob.current?.style.setProperty("translate", `0 ${(normal - g.top - g.r).toFixed(1)}px`);
    });
  }, [g]);

  const ringBell = (wait = 0) => setBell((b) => ({ n: b.n + 1, wait }));
  /** Everything React shows follows from the rows. Words change only when a state is reached. */
  const tell = () => {
    const m = sim.current;
    let points = scoreAt(m.b, m.u);
    if (m.change?.button && !m.hold) points = Math.min(m.change.high, Math.max(m.change.low, points));
    const alarm = points >= ALARM;
    if (alarm !== m.alarm) {
      m.alarm = alarm;
      if (!reduce) {
        setKnock((k) => ({ n: k.n + 1, by: alarm ? 6 : -6 }));
        if (alarm) ringBell(LANDED);
      }
    }
    setNudge(m.hint > HINT_AT);
    setUp(m.u[0] === 1);
    const top = m.u.every((u) => u === 1);
    const at = top ? 1 : m.u.every((u) => u === 0) ? 0 : 0.5;
    setScore(points);
    setOwn(top);
    grip.current?.setAttribute("aria-valuenow", `${Math.round(m.u[0] * 100)}`);
    grip.current?.setAttribute("aria-valuetext", `${at === 0.5 || m.change ? `${Math.round(m.u[0] * 100)}% of the way to your normal` : top ? "Your normal" : "Average person"}${m.change || m.hold ? "" : `, stress score ${points}`}`);
    const state = `${at} ${m.body} ${at === 0.5 && m.hold ? "held" : ""}`;
    if (m.change || state === m.told) return;
    m.told = state;
    if (at === 0.5) {
      if (!m.body) setSay(m.hold && m.moved ? BACK : OPENING);
      return;
    }
    m.moved = top || !!m.body;
    setMoved(m.moved);
    setSay((m.body ? TENSE_SAYS : CALM_SAYS)[at]);
  };

  /** Row i has come to an end of its way at `speed`, px per ms; above zero is up. */
  const land = (i: number, speed: number, wait: number) => {
    const m = sim.current;
    const swing = Math.sign(-speed) * Math.min(SWING, Math.abs(speed) * 50);
    m.swing[i] = swing;
    m.ring[i] = Math.abs(swing) < 0.8 ? -1 : 0;
    if (m.u[i] === 1 && !m.body) m.meet[i] = -wait;
  };
  const step = (dt: number) => {
    const m = sim.current;
    const travel = REST.skin * g.unit;
    if (m.playing) {
      m.drawn = Math.min(1, m.drawn + dt / OPEN);
      if (m.drawn >= 1) {
        m.playing = false;
        m.hint = 0;
        ringBell();
      }
    } else if (m.hint >= 0) {
      m.hint += dt;
      if (m.hint >= HINT_AT + HINT) {
        m.hint = -1;
        ROWS.forEach((_, i) => land(i, m.u[i] > 0.5 ? 0.09 : -0.09, MEET_GAP * i));
        finished();
      }
    }
    m.ring = m.ring.map((t) => (t < 0 || t + dt >= RING ? -1 : t + dt));
    m.meet = m.meet.map((t) => (t + dt < MEET ? t + dt : Infinity));
    const c = m.change;
    if (c) {
      const before = m.u;
      m.u = [...m.u];
      c.t += dt;
      ROWS.forEach((_, i) => {
        const t = clamp((c.t - i * c.gap) / c.ms);
        const letGo = !c.button && c.ms === GLIDE;
        // at the end exactly the end, so that a state can be recognised
        if (!m.hold) m.u[i] = t === 1 ? c.u : c.fromU[i] + (c.u - c.fromU[i]) * (letGo ? fall(t) : sent(t));
        m.b[i] = t === 1 ? c.b : c.fromB[i] + (c.b - c.fromB[i]) * (c.button ? smooth(t) : settle(t));
        if (!m.hold && m.u[i] !== before[i] && (m.u[i] === 0 || m.u[i] === 1)) land(i, ((c.u - c.fromU[i]) * travel * (letGo ? FALL : SENT)) / c.ms, c.gap ? 0 : MEET_GAP * i);
      });
      if (c.t >= c.ms + c.gap * (ROWS.length - 1)) {
        m.change = null;
        // it was on all along, so it has not rung yet
        if (c.button && c.b && c.loud && !c.fromB[0]) ringBell();
      }
    }
    const h = m.hold;
    if (h) {
      const speed = ((h.u - h.was) * travel) / Math.max(dt, 4);
      h.was = h.u;
      h.speed = Math.abs(speed) > Math.abs(h.speed) ? speed : h.speed * Math.exp(-dt / 90);
      const before = m.u;
      m.u = m.u.map((u, i) => {
        const late = Math.abs(i - h.row) * TRAIL;
        const left = reduce || !late ? 0 : (u - h.u) * Math.exp(-dt / late);
        return Math.abs(left) < 0.02 ? h.u : h.u + left;
      });
      // pulled against either end: a quick hand makes it swing, a slow one does not
      if (!reduce) m.u.forEach((u, i) => u !== before[i] && (u === 0 || u === 1) && land(i, Math.sign(h.speed) * Math.max(0, Math.abs(h.speed) * 0.8 - 0.04), 0));
    }
    if (m.change || m.run > 0) {
      m.phase += dt * 0.045;
      if (!m.change) m.run -= dt;
    }
    tell();
    if (c && !m.change && m.next) rise();
    draw();
    return m.playing || m.hint >= 0 || !!m.change || m.run > 0 || m.ring.some((t) => t >= 0) || m.meet.some((t) => t < MEET) || (!!h && m.u.some((u) => u !== h.u));
  };

  const { ref, visible, reduce, finished, hold, hands } = usePiece<HTMLDivElement>(
    3,
    () => {
      Object.assign(sim.current, { playing: true, drawn: BEGUN });
      kick();
    },
    () => {
      Object.assign(sim.current, { playing: false, drawn: 1, hint: -1 });
      setNudge(false);
      draw();
    }
  );
  const kick = useLoop(step, visible, hold);
  useEffect(draw, [draw]);

  /** Send the line and the body to where they belong, from wherever they are. */
  const go = (u: number, b: End, button: boolean, ms = button ? ROW_MS : GLIDE) => {
    const m = sim.current;
    Object.assign(m, { drawn: 1, hint: -1, hold: null, next: false, body: b });
    if (b) m.meet.fill(Infinity);
    setHeld(false);
    setRow(null);
    if (reduce) {
      m.u.fill(u);
      m.b.fill(b);
      Object.assign(m, { change: null, run: 0 });
      tell();
      draw();
      return;
    }
    const ends = [scoreAt(m.b, m.u), scoreAt(ROWS.map(() => b), ROWS.map(() => u))];
    m.change = { u, b, fromU: [...m.u], fromB: [...m.b], ms, gap: button ? ROW_GAP : 0, t: 0, button, loud: m.alarm, low: Math.min(...ends), high: Math.max(...ends) };
    m.run = button ? AFTER : GLIDE;
    kick();
  };
  /** the line as it will be: where the hand has it, where it is going, or where it lies */
  const level = () => {
    const { hold, change, u } = sim.current;
    return hold ? hold.u : change ? change.u : u[0];
  };
  const rise = () => {
    if (!reduce) setSay("Your readings are rising.");
    go(nearer(level()), 1, true);
  };
  const calm = () => {
    glide(ref.current);
    const m = sim.current;
    if (m.change?.button && !m.hold) return;
    if (!reduce) setSay(!m.moved ? "Learning your normal." : level() > 0 ? BACK : OPENING);
    m.told = "";
    go(m.moved ? 0 : 1, 0, true);
  };
  const stressed = () => {
    glide(ref.current);
    const m = sim.current;
    if (m.change?.button && !m.hold && !m.body && m.change.u === 1) {
      m.next = true;
      return;
    }
    if (!m.body) {
      m.told = "";
      return rise();
    }
    if (m.change || m.hold) return;
    setSay(own ? "It already knows. The alarm stays on." : TENSE_SAYS[0]);
    ringBell();
  };

  /* ── the hand on the line ── */
  const grab = (e: PointerEvent<Element>, row = 0) => {
    const m = sim.current;
    // a finger pulls the grip only, so the page scrolls from everywhere else; a mouse may take any dashed line
    if (m.hold || e.button !== 0 || (e.pointerType !== "mouse" && e.currentTarget !== grip.current)) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    m.hold = { id: e.pointerId, row, y: e.clientY, from: m.u[row], u: m.u[row], was: m.u[row], speed: 0, went: false };
    m.next = false;
    m.hint = -1;
    setHeld(true);
    setRow(null);
    kick();
  };
  const pull = (e: PointerEvent<Element>) => {
    const m = sim.current;
    const h = m.hold;
    if (!h || h.id !== e.pointerId) return;
    const up = h.y - e.clientY;
    if (Math.abs(up) > 3) h.went = true;
    h.u = clamp(h.from + up / (tight ? 40 : REST.skin * g.unit));
    if (!reduce) m.run = GLIDE;
    kick();
  };
  const release = (e: PointerEvent<Element>) => {
    const m = sim.current;
    const h = m.hold;
    if (!h || h.id !== e.pointerId) return;
    go(nearer(h.u), m.body, false);
    // only touched: show again which way it goes
    if (!h.went && !reduce) m.hint = HINT_AT;
  };
  const hand = { onPointerDown: (e: PointerEvent<Element>) => grab(e), onPointerMove: pull, onPointerUp: release, onPointerCancel: release, onLostPointerCapture: release };
  const keys = (e: KeyboardEvent) => {
    const by = { ArrowUp: 0.1, ArrowRight: 0.1, ArrowDown: -0.1, ArrowLeft: -0.1, Home: -1, End: 1 }[e.key];
    if (!by || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    go(clamp(Math.round((level() + by) * 10) / 10), sim.current.body, false, KEY);
  };

  const text = { fill: "#f5f6fd", fontWeight: 600 };
  const mid = W - 82;
  /** the score as a length, with the place where the alarm comes on */
  const bar = tight ? { x: W - g.pad - Math.min(128, W - 214), w: Math.min(128, W - 214), y: 52 } : { x: mid - 60, w: 120, y: H / 2 + 76 };
  const mark = bar.x + (bar.w * ALARM) / 100;
  return (
    <div ref={ref} {...hands} role="group" aria-label="Interactive: a stress monitor that learns what is normal for you." className="pc" style={{ height }}>
      <style>{CSS}</style>
      <Lead>{say === OPENING && (!alarm || (!phone && W < 540)) ? SHORT : say}</Lead>
      <div ref={box} className="pc-stage drawn mo" data-lit={held || nudge} data-tight={tight} style={{ background: "#0c0f38" }}>
        <svg width={W} height={H} role="img" aria-label={`Stress score ${score} out of 100. ${alarm ? "High stress alert." : "No alert."} Five signals against ${own ? "your normal" : "an average person"}.`} className="absolute inset-0 block">
          <linearGradient id="mo-above" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#ff8a50" />
            <stop offset="1" stopColor="#c9481d" />
          </linearGradient>
          <text x={g.pad} y={g.head + 7} fontSize={tight ? 19 : 21} fontWeight="700" fill="#80deae">No alert</text>
          <g className="mo-band" data-on={alarm}>
            <rect x="3" y="3" width={W - 6} height={g.band - 3} fill="#c2164c" />
            <g key={bell.n} className={bell.n ? "mo-bell" : ""} style={{ transformOrigin: `${g.pad + 10}px ${g.head - 10}px`, animationDelay: `${bell.wait}ms` }} fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d={`M${g.pad + 1} ${g.head + 6}C${g.pad + 5} ${g.head + 2} ${g.pad + 2} ${g.head - 9} ${g.pad + 10} ${g.head - 9}C${g.pad + 18} ${g.head - 9} ${g.pad + 15} ${g.head + 2} ${g.pad + 19} ${g.head + 6}ZM${g.pad + 7} ${g.head + 9.5}Q${g.pad + 10} ${g.head + 12.5} ${g.pad + 13} ${g.head + 9.5}M${g.pad + 10} ${g.head - 9}V${g.head - 11.5}`} />
            </g>
            <text x={g.pad + 29} y={g.head + 7} fontSize={tight ? 19 : 21} fontWeight="700" fill="#fff">High stress</text>
          </g>
          <text x={W - g.pad} y={g.head + 5.5} textAnchor="end" className="mo-tone" fontSize={tight ? 14.5 : 16} fontWeight="600" fill={alarm ? "#fff" : "#c3c8ee"}>Sample readings</text>

          {/* the name of the dashed line */}
          {tight ? (
            <g>
              <text x={W - g.pad} y="102" textAnchor="end" fontSize="15" {...text}>{own ? "Your normal" : "Average person"}</text>
              <path d={`M${W - g.pad - (own ? 104 : 128)} 97h19`} className="mo-dash" strokeWidth="2.4" strokeDasharray="7 5" />
            </g>
          ) : (
            <g>
              <path d={`M${g.from} 65H${g.from + 31}`} className="mo-dash" strokeWidth="2.4" strokeDasharray="7 5" />
              <text x={g.from + 41} y="70.5" fontSize="16" {...text}>{own ? "Your normal" : "Average person"}</text>
            </g>
          )}

          {ROWS.map(([k, name], i) => {
            const y = g.top + g.row * i;
            return (
              <g
                key={k}
                className="mo-row"
                style={{ opacity: held || row === null || row === i ? 1 : 0.45 }}
                onPointerEnter={(e) => e.pointerType === "mouse" && setRow(i)}
                onPointerLeave={(e) => e.pointerType === "mouse" && setRow(null)}
                onPointerUp={(e) => e.pointerType !== "mouse" && setRow(row === i ? null : i)}
              >
                <rect x="0" y={y} width={g.edge} height={g.row} fill="transparent" />
                <path d={`M0 ${y + g.row}H${g.edge}`} stroke="#2a3180" />
                <text x={g.pad} y={y + g.row - g.foot - (tight ? 4 : 5)} fontSize={tight ? 14.5 : 17} {...text}>{name}</text>
                <path ref={(e) => (fills.current[i] = e)} fill="url(#mo-above)" />
                <path ref={(e) => (lines.current[i] = e)} fill="none" strokeWidth="3.5" strokeLinejoin="round" />
                <path ref={(e) => (greens.current[i] = e)} fill="none" stroke="#80deae" strokeWidth="3.5" strokeLinejoin="round" />
                <path ref={(e) => (heads.current[i] = e)} fill="none" stroke="#e4fff0" strokeWidth="5" strokeLinejoin="round" strokeLinecap="round" />
                <path ref={(e) => (dashes.current[i] = e)} className="mo-dash" fill="none" strokeWidth="2.4" strokeDasharray="7 5" />
                <path ref={(e) => (reach.current[i] = e)} {...hand} onPointerDown={(e) => grab(e, i)} className="mo-reach" stroke="transparent" strokeWidth="20" />
              </g>
            );
          })}

          <g>
            <rect x={bar.x} y={bar.y} width={bar.w} height="10" rx="1.5" fill="#2a3180" />
            <rect x={bar.x} y={bar.y} width={(bar.w * score) / 100} height="10" rx="1.5" className="mo-tone" fill={alarm ? "#ee6a35" : "#80deae"} />
            <path key={knock.n} d={`M${mark} ${bar.y - 4}v18`} className={knock.n ? "mo-knock" : ""} style={{ "--by": `${knock.by}px` } as CSSProperties} stroke="#fff" strokeWidth="2.4" />
            <text x={tight ? Math.min(mark, W - g.pad - 37) : mark} y={bar.y + 29} textAnchor="middle" fontSize="15" {...text}>Alarm at {ALARM}</text>
          </g>

          {tight ? (
            <>
              <text x={g.pad} y="103" className={`font-display tabular-nums mo-tone ${own ? "mo-drop" : ""}`} fontSize="62" fontWeight="700" fill={alarm ? "#fff" : "#80deae"}>{score}</text>
              <text x={g.pad + 80} y="80" fontSize="16" {...text}>Stress score</text>
              <text x={g.pad + 80} y="102" fontSize="15" fontWeight="500" fill="#c3c8ee">out of 100</text>
            </>
          ) : (
            <g textAnchor="middle">
              <path d={`M${g.edge} ${g.top - 8}V${H - 12}`} stroke="#2a3180" />
              <text x={mid} y={H / 2 - 54} fontSize="17" {...text}>Stress score</text>
              <text x={mid} y={H / 2 + 20} className={`font-display tabular-nums mo-tone ${own ? "mo-drop" : ""}`} fontSize="88" fontWeight="700" fill={alarm ? "#fff" : "#80deae"}>{score}</text>
              <text x={mid} y={H / 2 + 48} fontSize="16" fontWeight="500" fill="#c3c8ee">out of 100</text>
            </g>
          )}
        </svg>
        <div
          ref={grip}
          {...hand}
          onKeyDown={keys}
          role="slider"
          tabIndex={0}
          aria-label="What is normal"
          aria-orientation="vertical"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={0}
          aria-valuetext={FIRST}
          className="mo-grip"
          data-held={held}
          style={{ left: g.grip - (tight ? 31 : 22), top: g.top, width: tight ? 48 : 44, height: Math.max(44, g.row + 4) }}
        >
          <span ref={knob} style={{ left: (tight ? 31 : 22) - g.r, width: g.r * 2, height: g.r * 2 }}>
            <svg viewBox="0 0 22 22" data-up={!up} aria-hidden>
              <path d="M11 16.5V6M6.5 10.3L11 5.8 15.5 10.3" />
            </svg>
          </span>
        </div>
      </div>
      <div className="pc-row pc-two">
        <button type="button" onClick={stressed} className="sewn sewn-plain">I feel stressed</button>
        <button type="button" onClick={calm} className="sewn">{moved ? "Start again" : "I feel calm"}</button>
      </div>
    </div>
  );
}

const CSS = `
.mo{user-select:none;-webkit-user-select:none;border-radius:7px;box-shadow:0 0 0 1px #8d95c4,0 2.5px 0 #6f78b3,0 13px 14px -9px rgb(27 33 96/.5)}
/* the body of the monitor: lit from above, and the glass lies deeper */
.mo::after{content:"";position:absolute;inset:0;pointer-events:none;border:7px solid;border-color:#f4f6fe #bcc3e2 #9ca5cf #cfd5ed;border-radius:7px;box-shadow:inset 0 0 0 1.5px #05071f,inset 0 7px 9px -2px rgb(3 5 28/.55)}
.mo[data-tight=true]::after{border-width:5px}
.mo-reach{pointer-events:stroke;cursor:ns-resize}
/* reach for the line and all five light up in the colour of the grip: they are one line */
.mo-dash{stroke:#fff;transition:stroke var(--pull)}
.mo[data-lit=true] .mo-dash,.mo:has(.mo-grip:focus-visible) .mo-dash{stroke:#ffc63d}
.mo-tone{transition:fill var(--pull)}
.mo-grip{position:absolute;z-index:1;touch-action:none;cursor:ns-resize;outline:none;-webkit-tap-highlight-color:transparent}
.mo-grip span{position:absolute;top:0;border-radius:50%;background:#ffc63d;box-shadow:0 0 0 2.5px #0c0f38,0 5px 7px 1px rgb(2 4 24/.75),inset 0 2px 0 #ffe7a3,inset 0 -2.5px 0 #d9971a;transition:scale var(--pull),background var(--pull),box-shadow var(--pull)}
@media (hover:hover){
  .mo:has(.mo-reach:hover,.mo-grip:hover) .mo-dash{stroke:#ffc63d}
  .mo:has(.mo-reach:hover,.mo-grip:hover) .mo-grip span{scale:1.15}
}
.mo-grip.mo-grip[data-held=true] span{scale:1.04;background:#f7b62a;box-shadow:0 0 0 2.5px #0c0f38,0 1px 2px 1px rgb(2 4 24/.75),inset 0 2.5px 2px #b97c0e,inset 0 -1px 0 #ffd56b}
.mo-grip:focus-visible span{outline:3px solid #fff;outline-offset:3px}
.mo-grip svg{display:block;width:100%;height:100%;fill:none;stroke:#1b2160;stroke-width:2.6;stroke-linecap:round;stroke-linejoin:round;transition:rotate var(--pull)}
.mo-grip svg[data-up=false]{rotate:180deg}
.mo-row{transition:opacity .15s}
/* a blind: it goes up into the body of the monitor, letters and all, and comes down again */
.mo-band{transition:transform .2s cubic-bezier(.2,.7,.2,1)}
.mo-band[data-on=false]{transform:translateY(-52px)}
.mo-band[data-on=true]{transition-duration:.18s}
.mo-knock{animation:mo-knock .22s ease-out 1}
@keyframes mo-knock{35%{translate:var(--by) 0}}
.mo-drop{animation:mo-drop .3s ease-out 1}
@keyframes mo-drop{40%{translate:0 5px}}
.mo-bell{animation:mo-ring .7s ease-out 1}
@keyframes mo-ring{0%,100%{rotate:0deg}15%{rotate:16deg}35%{rotate:-13deg}55%{rotate:9deg}75%{rotate:-5deg}}
`;
