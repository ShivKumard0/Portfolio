/**
 * MINDMATE Monitor in miniature: a stress score is only fair against your own normal.
 * The dashed line is the normal, the cloth behind the person is the body now.
 * Whatever lies outside the line is what raises the score (stressScore.ts).
 */
import { memo, useCallback, useEffect, useRef, useState } from "react";
import { DYE } from "../../ui/weave";
import { Caption, Ikat, Lead } from "./kit";
import { LOW, PHONE, useLoop, useMedia, usePiece, useWidth } from "./usePiece";
import { READINGS, gaps, score } from "./stressScore";
import type { Gaps, Moment, Signal } from "./stressScore";

/* ── the line around the body ──────────────────────────────── */

const CX = 296;
const TABLE = 348;
/** Right half of the average normal line, head to table, 28px clear of the body. */
const HALF: [number, number][] = [
  [0, 36], [30, 41], [55, 60], [68, 90], [69, 121], [64, 147], [74, 163], [95, 171], [115, 187], [126, 212],
  [132, 238], [140, 262], [154, 281], [173, 296], [191, 311], [203, 330], [206, 356],
];
interface Dot {
  x: number;
  y: number;
  /** outward */
  nx: number;
  ny: number;
  s: number;
}
const CONTOUR: Dot[] = (() => {
  const pts = [...HALF.slice(1).reverse().map(([x, y]) => [-x, y]), ...HALF].map(([x, y]) => [CX + x, y]);
  const out: Dot[] = [];
  const steps = 7;
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, b, c, d] = [pts[Math.max(0, i - 1)], pts[i], pts[i + 1], pts[Math.min(pts.length - 1, i + 2)]];
    for (let j = 0; j < steps; j++) {
      const t = j / steps;
      const at = (k: 0 | 1) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3);
      out.push({ x: at(0), y: at(1), nx: 0, ny: 0, s: 0 });
    }
  }
  out.push({ x: pts[pts.length - 1][0], y: pts[pts.length - 1][1], nx: 0, ny: 0, s: 0 });
  out.forEach((p, i) => {
    const a = out[Math.max(0, i - 4)];
    const b = out[Math.min(out.length - 1, i + 4)];
    const l = Math.hypot(b.x - a.x, b.y - a.y);
    p.nx = (b.y - a.y) / l;
    p.ny = -(b.x - a.x) / l;
    if (i) p.s = out[i - 1].s + Math.hypot(p.x - out[i - 1].x, p.y - out[i - 1].y);
  });
  return out;
})();
const LENGTH = CONTOUR[CONTOUR.length - 1].s;

/** Where on the line each signal pushes. */
const SIGNALS: Signal[] = ["skin", "pressure", "brain", "heart", "oxygen"];
const nearest = (x: number, y: number) =>
  CONTOUR.reduce((a, b) => (Math.hypot(b.x - x, b.y - y) < Math.hypot(a.x - x, a.y - y) ? b : a)).s;
const ANCHOR = [nearest(CX - 191, 311), nearest(CX - 129, 225), nearest(CX, 36), nearest(CX + 129, 225), nearest(CX + 191, 311)];
const PUSH = CONTOUR.map((p) => ANCHOR.map((s) => Math.exp(-((p.s - s) ** 2) / (2 * 46 * 46))));

type Five = number[];
const five = (g: Gaps): Five => SIGNALS.map((k) => g[k]);
const NONE: Five = [0, 0, 0, 0, 0];
const FROM_AVERAGE = {
  still: five(gaps(READINGS.still, READINGS.average)),
  slow: five(gaps(READINGS.slow, READINGS.average)),
  exam: five(gaps(READINGS.exam, READINGS.average)),
};

const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const clamp = (v: number) => Math.min(1, Math.max(0, v));

interface Shape {
  from: Five;
  to: Five;
  t: number;
  ms: number;
  /** redraw from the left hand to the right hand, instead of all at once */
  wave: boolean;
}
const still = (at: Five): Shape => ({ from: at, to: at, t: 1, ms: 1, wave: false });

function outline(shape: Shape, unit: number, extra = 0) {
  return CONTOUR.map((p, i) => {
    const e = ease(shape.wave ? clamp(shape.t * 1.5 - (0.5 * p.s) / LENGTH) : shape.t);
    let d = extra;
    for (let k = 0; k < 5; k++) d += (shape.from[k] + (shape.to[k] - shape.from[k]) * e) * unit * PUSH[i][k];
    return `${(p.x + p.nx * d).toFixed(1)} ${(p.y + p.ny * d).toFixed(1)}`;
  }).join("L");
}

/* ── the person ────────────────────────────────────────────── */

const SKIN = { main: "#a5653f", shade: "#85492b", light: "#bb7b52" };
const HAIR = "#241a33";
const KURTA = { main: "#cfe0f7", shade: "#a9c3ea", fold: "#8aabdc" };
const BAND = { main: DYE.turmeric, edge: "#c98a12", stitch: DYE.indigo };

/** The end of a sleeve. Drawn with the arm, and again over the wrist. */
const Sleeve = () => (
  <g fill="none" strokeLinecap="round">
    <path d="M101 284C107 296 115 305 124 311" stroke={KURTA.shade} strokeWidth="34" />
    <path d="M103 282C109 293 116 301 125 307" stroke={KURTA.main} strokeWidth="28" />
    <path d="M115 324L138 297" stroke={KURTA.fold} strokeWidth="2.5" />
  </g>
);

/** Lowered eyes at rest. Before an exam the eyes open and the brows lift a little; nothing more than that. */
const Face = ({ tense }: { tense: boolean }) => {
  const show = (on: boolean) => ({ opacity: on ? 1 : 0, transition: "opacity .3s" });
  return (
    <g fill="none" stroke="#2b1620" strokeLinecap="round">
      <g style={show(!tense)}>
        <path d="M-24 109Q-17 105 -10 108.500M24 109Q17 105 10 108.500" strokeWidth="2.8" />
        <path d="M-23.500 117.500Q-17 123 -10.500 117.500M23.500 117.500Q17 123 10.500 117.500" strokeWidth="2.6" />
        <path d="M-9.500 142Q0 147.500 9.500 142" strokeWidth="2.6" />
      </g>
      <g style={show(tense)}>
        {[-1, 1].map((k) => (
          <g key={k} transform={`scale(${k} 1)`}>
            <path d="M9.500 106Q16.500 101.500 24.500 106" strokeWidth="2.8" />
            <path d="M9.500 119Q16.500 111.500 24.500 118.500Q17 124 9.500 119Z" fill="#fff4e4" stroke="none" />
            <circle cx={k > 0 ? 16.8 : 17.2} cy="117.800" r="3.500" fill="#2b1620" stroke="none" />
            <path d="M9 119Q16.500 111 25 118.500" strokeWidth="2.6" />
          </g>
        ))}
        <path d="M-7.500 143.500H7.500" strokeWidth="2.6" />
      </g>
    </g>
  );
};

const Person = memo(function Person({ tense }: { tense: boolean }) {
  const sleeve = (side: 1 | -1) => (
    <g transform={side < 0 ? "scale(-1 1)" : undefined}>
      <path d="M66 204C84 224 95 252 101 286" fill="none" stroke={KURTA.shade} strokeWidth="38" strokeLinecap="round" />
      <path d="M67 202C86 222 98 252 104 286" fill="none" stroke={KURTA.main} strokeWidth="32" strokeLinecap="round" />
    </g>
  );
  const forearm = (side: 1 | -1) => (
    <g transform={side < 0 ? "scale(-1 1)" : undefined}>
      <path d="M103 287C112 302 124 315 142 326" fill="none" stroke={SKIN.main} strokeWidth="20" strokeLinecap="round" />
      <Sleeve />
    </g>
  );
  return (
    <g transform={`translate(${CX} 0)`}>
      {/* hair behind */}
      <path d="M-41 100C-46 62 -22 60 0 60C22 60 46 62 41 100C41 112 39 122 34 130H-34C-39 122 -41 112 -41 100Z" fill={HAIR} />
      <circle cy="57" r="17" fill={HAIR} />
      <path d="M-9 50A13 13 0 0 1 8 48" stroke="#4b3a66" strokeWidth="2.6" fill="none" strokeLinecap="round" />
      {/* neck and body */}
      <path d="M-15 138H15V180H-15Z" fill={SKIN.shade} />
      <path d="M-17 166C-34 178 -62 176 -78 196C-90 222 -78 290 -77 356H77C78 290 90 222 78 196C62 176 34 178 17 166L0 196Z" fill={KURTA.main} />
      <path d="M-15 166L0 198L15 166C10 176 -10 176 -15 166Z" fill={SKIN.main} />
      <path d="M0 198V268" stroke={KURTA.fold} strokeWidth="2.5" />
      {[212, 230, 262].map((y) => <circle key={y} cx="0" cy={y} r="2.6" fill={KURTA.fold} />)}
      <path d="M-62 232C-60 268 -62 300 -58 340M62 232C60 268 62 300 58 340" stroke={KURTA.shade} strokeWidth="5" fill="none" strokeLinecap="round" />
      {sleeve(1)}
      {sleeve(-1)}
      {/* chest strap */}
      <path d="M-60 238Q0 250 60 238V256Q0 268 -60 256Z" fill={BAND.main} stroke={BAND.edge} strokeWidth="1.5" />
      <path d="M-58 242.5Q0 254.500 58 242.5M-58 251.500Q0 263.500 58 251.500" fill="none" stroke={BAND.stitch} strokeWidth="1.4" strokeDasharray="4 3" />
      {/* stole */}
      {[-1, 1].map((s) => (
        <g key={s} transform={`scale(${s} 1)`}>
          <path d="M14 160C28 170 46 172 58 182C54 222 56 270 54 332L26 336C28 280 30 226 14 176Z" fill="url(#yn-stole)" />
          <path d="M14 160C28 170 46 172 58 182C54 222 56 270 54 332M26 336C28 280 30 226 14 176" fill="none" stroke={DYE.turmeric} strokeWidth="2.2" />
          <path d="M26 330L54 326" stroke={DYE.turmeric} strokeWidth="4" />
          {[29, 34, 39, 44, 49].map((x) => <path key={x} d={`M${x} 333v10`} stroke={DYE.indigo} strokeWidth="2" strokeLinecap="round" />)}
        </g>
      ))}
      <rect x="-11" y="246" width="22" height="19" rx="2" fill={DYE.indigo} />
      <rect x="-6" y="251" width="12" height="9" fill={BAND.main} />
      {/* head */}
      <ellipse cx="-38" cy="117" rx="6.500" ry="9.500" fill={SKIN.shade} />
      <ellipse cx="38" cy="117" rx="6.500" ry="9.500" fill={SKIN.shade} />
      <path d="M-37 100C-38 76 -22 68 0 68C22 68 38 76 37 100C38 128 24 156 0 158C-24 156 -38 128 -37 100Z" fill={SKIN.main} />
      <path d="M0 158C24 156 38 128 37 100C37 92 35 86 32 81C33 116 24 146 0 158Z" fill={SKIN.shade} opacity=".45" />
      <path d="M-40 104C-42 74 -24 63 0 63C24 63 42 74 40 104C36 92 32 84 26 80C10 88 -10 88 -26 80C-32 84 -36 92 -40 104Z" fill={HAIR} />
      {/* headband */}
      <path d="M-39.500 91Q0 79 39.500 91V103Q0 91 -39.500 103Z" fill={BAND.main} stroke={BAND.edge} strokeWidth="1.5" />
      <path d="M-37 94Q0 82.500 37 94M-37 99.500Q0 88 37 99.500" fill="none" stroke={BAND.stitch} strokeWidth="1.3" strokeDasharray="3.5 2.6" />
      <circle cy="91" r="6" fill={DYE.indigo} />
      <circle cy="91" r="2.4" fill={BAND.main} />
      <Face tense={tense} />
      <path d="M1.500 117C3 126 6 131 1 133.500Q-2 134.500 -4 133" fill="none" stroke={SKIN.shade} strokeWidth="2.4" strokeLinecap="round" />
      {/* upper arm cuff */}
      <path d="M-108 226Q-91 216 -70 220L-75 249Q-96 244 -116 254Z" fill={BAND.main} stroke={BAND.edge} strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M-107 230Q-90 221 -72 224.500M-113 249.500Q-95 240 -75 244.500" fill="none" stroke={BAND.stitch} strokeWidth="1.4" strokeDasharray="4 3" />
      {forearm(1)}
      {forearm(-1)}
    </g>
  );
});

/** Hands rest on the table, so they are drawn over it. Strokes make the fingers. */
const FINGERS = ["M146 332L178 325.500", "M146 334L185 331.500", "M146 336L184 338", "M147 338L177 344"];
const Hands = memo(function Hands() {
  const hand = (fill: string, line: string) => (
    <>
      <path d="M128 322L142 331" stroke={fill} strokeWidth="18" strokeLinecap="round" />
      <ellipse cx="149" cy="334.500" rx="15" ry="11" fill={fill} />
      {FINGERS.map((d) => <path key={d} d={d} stroke={fill} strokeWidth="7" strokeLinecap="round" />)}
      <path d="M160 328.800L175 329M160 334.800L179 334.900M160 340L175 341.200" stroke={line} strokeWidth="1.3" strokeLinecap="round" />
    </>
  );
  return (
    <g transform={`translate(${CX} 0)`} fill="none">
      {[-1, 1].map((k) => <ellipse key={k} cx={k * 158} cy="344" rx="33" ry="4" fill="rgb(12 14 50 / .35)" />)}
      {/* left on screen: palm up, with the skin pad */}
      <g transform="scale(-1 1)">
        <path d="M143 330C147 324 152 319 160 315" stroke={SKIN.main} strokeWidth="7.500" strokeLinecap="round" />
        {hand(SKIN.light, SKIN.main)}
        <rect x="140" y="327.500" width="18" height="14" rx="2" fill={BAND.main} stroke={BAND.edge} strokeWidth="1.4" />
        <rect x="143.200" y="330.700" width="11.600" height="7.600" stroke={BAND.stitch} strokeWidth="1.2" strokeDasharray="2.6 1.8" />
        <Sleeve />
      </g>
      {/* right on screen: palm down, clip on a finger */}
      <g>
        {hand(SKIN.main, SKIN.shade)}
        <path d="M144 341C148 346 153 348.500 160 348.500" stroke={SKIN.shade} strokeWidth="7" strokeLinecap="round" />
        <path d="M172 325.500L191 324.500Q195 324.500 195 328.500V334Q195 338 191 338L172 338.500Z" fill={BAND.main} stroke={BAND.edge} strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M175 328.800H189M175 335.200H189" stroke={BAND.stitch} strokeWidth="1.3" strokeDasharray="3 2.2" />
        <circle cx="190.500" cy="332" r="1.900" fill={DYE.indigo} />
        <Sleeve />
      </g>
    </g>
  );
});

/* ── the piece ─────────────────────────────────────────────── */

const HELLO = "Stress 83, compared to an average person. But how do you feel?";
const SAY: Record<Moment, string> = {
  still: "Stress 50. Back at your normal.",
  slow: "Stress 27. More settled than your normal.",
  exam: "Stress 88. A real change this time. From 75, the app alerts you.",
};
const MOMENTS: [Moment, string][] = [["still", "Sit still"], ["slow", "Breathe slowly"], ["exam", "Before an exam"]];
const NAMES: Record<Signal, string> = { skin: "skin", pressure: "blood pressure", brain: "brain", heart: "heart rhythm", oxygen: "oxygen" };

export default function YourNormal() {
  const phone = useMedia(PHONE);
  const low = useMedia(LOW);
  const g = phone ? { W: 350, H: 372, k: 0.72, unit: 15, table: 326 } : { W: 592, H: low ? 372 : 392, k: 1, unit: 20, table: low ? 338 : TABLE };
  const [box, width] = useWidth<HTMLDivElement>();
  const s = (width || g.W) / g.W;

  const [own, setOwn] = useState(false);
  const [moment, setMoment] = useState<Moment>("still");
  const [say, setSay] = useState(HELLO);
  const now = score(READINGS[moment], own ? READINGS.still : READINGS.average);

  const cloth = useRef<(SVGPathElement | null)[]>([]);
  const line = useRef<SVGPathElement>(null);
  const mask = useRef<SVGPathElement>(null);
  const digits = useRef<HTMLSpanElement>(null);
  const first = useRef<HTMLButtonElement>(null);
  const ask = useRef<HTMLButtonElement>(null);
  const sim = useRef({
    // The resting picture is the true one, so it always agrees with the headline.
    line: still(NONE),
    band: still(FROM_AVERAGE.still),
    num: { from: 83, to: 83, t: 1, ms: 1 },
    tug: 1,
    /** 1 while the body settles to the line, 2 while it grows back out */
    intro: 0,
  });

  const { unit } = g;
  const draw = useCallback(() => {
    const m = sim.current;
    const tug = m.tug < 1 ? (Math.sin(m.tug * Math.PI) * 4 * (1 - m.tug * 0.4)) : 0;
    const body = `M${outline(m.band, unit)}Z`;
    const normal = `M${outline(m.line, unit, tug)}`;
    cloth.current.forEach((p) => p?.setAttribute("d", body));
    line.current?.setAttribute("d", normal);
    mask.current?.setAttribute("d", `${normal}Z`);
    if (digits.current) digits.current.textContent = String(Math.round(m.num.from + (m.num.to - m.num.from) * ease(m.num.t)));
  }, [unit]);

  const step = (dt: number) => {
    const m = sim.current;
    let moving = false;
    for (const part of [m.line, m.band, m.num]) {
      if (part.t >= 1) continue;
      part.t = Math.min(1, part.t + dt / part.ms);
      moving = true;
    }
    if (m.tug < 1) {
      m.tug = Math.min(1, m.tug + dt / 520);
      moving = true;
    }
    draw();
    if (!moving && m.intro === 1) {
      m.intro = 2;
      go({ band: FROM_AVERAGE.still, num: 83 }, 1100);
      return true;
    }
    if (!moving && m.intro) {
      m.intro = 0;
      finished();
    }
    return moving;
  };

  /** Sends the line, the body and the number to new places. A part left out does not move at all. */
  const go = (to: { line?: Five; band?: Five; num?: number }, ms: number, wave = false) => {
    const m = sim.current;
    const t = reduce ? 1 : 0;
    // A part caught mid-move carries on from where it is.
    const here = (p: Shape) => p.from.map((v, i) => v + (p.to[i] - v) * ease(p.t));
    if (to.line) m.line = { from: here(m.line), to: to.line, t, ms, wave };
    if (to.band) m.band = { from: here(m.band), to: to.band, t, ms, wave: false };
    if (to.num !== undefined) m.num = { from: m.num.from + (m.num.to - m.num.from) * ease(m.num.t), to: to.num, t, ms };
    draw();
    kick();
  };

  const { ref, visible, reduce, finished, hold, hands } = usePiece<HTMLDivElement>(
    3,
    () => {
      sim.current.intro = 1;
      go({ band: NONE, num: 50 }, 700);
    },
    () => {
      Object.assign(sim.current, { intro: 0, line: still(NONE), band: still(FROM_AVERAGE.still), num: { from: 83, to: 83, t: 1, ms: 1 } });
      draw();
    }
  );
  const kick = useLoop(step, visible, hold);
  useEffect(draw, [draw]);

  const calm = () => {
    setOwn(true);
    setSay("Same body, but your own normal. Now the stress score is 50.");
    go({ line: FROM_AVERAGE.still, num: 50 }, 1100, true);
  };
  const tense = () => {
    setSay("Noted. Your normal only moves when you say you are calm.");
    if (!reduce) sim.current.tug = 0;
    kick();
  };
  const change = (to: Moment) => {
    setMoment(to);
    setSay(SAY[to]);
    go({ band: FROM_AVERAGE[to], num: score(READINGS[to], READINGS.still) }, 900);
  };
  const again = () => {
    setOwn(false);
    setMoment("still");
    setSay(HELLO);
    go({ line: NONE, band: FROM_AVERAGE.still, num: 83 }, 900);
  };
  // One question gives way to the other; keep the keyboard on the buttons.
  const wasOwn = useRef(false);
  useEffect(() => {
    if (own !== wasOwn.current) (own ? first : ask).current?.focus({ preventScroll: true });
    wasOwn.current = own;
  }, [own]);

  const diff = gaps(READINGS[moment], own ? READINGS.still : READINGS.average);
  const above = SIGNALS.filter((k) => diff[k] > 0.25).map((k) => NAMES[k]);
  const size = (base: number, min: number) => Math.max(min, base * Math.min(s, 1.25));
  const label = size(phone ? 14 : 16, phone ? 14 : 15);
  // from drawing units to stage pixels
  const X = (x: number) => (g.W / 2 + (x - CX) * g.k) * s;
  const Y = (y: number) => (g.table + (y - TABLE) * g.k) * s;

  return (
    <div ref={ref} {...hands} role="group" aria-label="Interactive: a stress score measured against an average normal, then against your own." className="pc pc-normal">
      <Lead>{say}</Lead>
      <div ref={box} className="pc-stage drawn text-ink" style={{ background: DYE.cotton, boxShadow: "inset 0 0 0 1px rgb(var(--surface-line))" }}>
        <p className="sr-only">
          A person at a table wears five sensors: skin, blood pressure, brain, heart rhythm and oxygen. Stress score {now} out
          of 100, where 50 is normal. {above.length ? `Above ${own ? "their own" : "the average"} normal: ${above.join(", ")}.` : `Nothing is above ${own ? "their own" : "the average"} normal.`}
        </p>
        <svg viewBox={`0 0 ${g.W} ${g.H}`} aria-hidden>
          <defs>
            <Ikat id="yn-stole" dye="#2c3a9a" size={0.95} x={3} />
            <pattern id="yn-hatch" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width="9" height="9" fill={DYE.madder} />
              <rect width="3" height="9" fill="#c4481a" />
            </pattern>
            <clipPath id="yn-inside"><path ref={mask} /></clipPath>
          </defs>
          <g transform={`translate(${g.W / 2 - CX * g.k} ${g.table - TABLE * g.k}) scale(${g.k})`}>
            <path ref={(n) => (cloth.current[0] = n)} fill="url(#yn-hatch)" />
            <g clipPath="url(#yn-inside)">
              <path ref={(n) => (cloth.current[1] = n)} fill={DYE.leaf} />
            </g>
            <path ref={line} fill="none" stroke={DYE.indigo} strokeWidth={3.2} strokeDasharray="9 6" strokeLinecap="butt" vectorEffect="non-scaling-stroke" />
            {/* from each label to its sensor */}
            <g fill="none" stroke={DYE.indigo} strokeWidth="1.8" vectorEffect="non-scaling-stroke">
              <path d={phone ? "M147 172L196 224" : "M126 182L196 224"} />
              <path d={phone ? "M398 108L335 97" : "M392 116L335 97"} />
            </g>
            <Person tense={moment === "exam"} />
            {/* this one crosses the sleeve to reach the chest strap */}
            <path d={phone ? "M445 172L355 246" : "M476 182L355 246"} stroke={DYE.indigo} strokeWidth="1.8" vectorEffect="non-scaling-stroke" />
            <circle cx={355} cy={246} r={3.2} fill={DYE.indigo} />
            <rect x={-200} y={324} width={1000} height={24} fill="#39407f" />
          </g>
          <rect y={g.table} width={g.W} height={g.H - g.table} fill={DYE.indigo} />
          <rect y={g.table} width={g.W} height={phone ? 3 : 4} fill={DYE.turmeric} />
          <g transform={`translate(${g.W / 2 - CX * g.k} ${g.table - TABLE * g.k}) scale(${g.k})`}>
            <Hands />
          </g>
        </svg>

        <div aria-hidden className="absolute" style={{ left: 18 * s, top: (phone ? 10 : 13) * s }}>
          <span className="block font-semibold leading-tight" style={{ fontSize: size(phone ? 15 : 18, 15), marginBottom: 5 }}>Stress score</span>
          <span ref={digits} className="block font-display font-bold leading-[0.86] tabular-nums" style={{ fontSize: size(phone ? 50 : 62, 46) }}>
            {sim.current.num.to}
          </span>
          <span className="block font-semibold leading-tight" style={{ fontSize: label, marginTop: 6 }}>out of 100</span>
          <span className="block leading-tight text-ink-dim" style={{ fontSize: label }}>50 is normal</span>
        </div>
        <ul aria-hidden className="absolute font-medium leading-none" style={{ right: 16 * s, top: 16 * s, fontSize: label }}>
          <li className="flex items-center gap-2">
            <svg width="26" height="4" className="shrink-0"><path d="M0 2H26" stroke={DYE.indigo} strokeWidth="3.2" strokeDasharray="7 4" /></svg>
            {own ? "Your normal" : "Average normal"}
          </li>
          <li className="mt-2 flex items-center gap-2">
            <svg width="26" height="14" className="shrink-0"><rect width="26" height="14" fill={DYE.leaf} /></svg>
            Body now
          </li>
          <li className="mt-2 flex items-center gap-2">
            <svg width="26" height="14" className="shrink-0">
              <rect width="26" height="14" fill={DYE.madder} />
              <path d="M-1 8L7 0M1 14L15 0M9 14L23 0M17 14L27 4" stroke="#c4481a" strokeWidth="2.4" />
            </svg>
            Above normal
          </li>
        </ul>
        <div aria-hidden className="pointer-events-none font-semibold leading-[1.15]" style={{ fontSize: label }}>
          {phone ? (
            <>
              <span className="absolute" style={{ left: 9 * s, top: 166 * s }}>Blood<br />pressure</span>
              <span className="absolute text-right" style={{ right: 9 * s, top: 166 * s }}>Heart<br />rhythm</span>
              <span className="absolute" style={{ left: X(398) + 5, top: Y(108) - 9 }}>Brain</span>
            </>
          ) : (
            <>
              <span className="absolute whitespace-nowrap" style={{ left: 16 * s, top: Y(171) }}>Blood pressure</span>
              <span className="absolute whitespace-nowrap" style={{ right: 16 * s, top: Y(171) }}>Heart rhythm</span>
              <span className="absolute" style={{ left: X(397), top: Y(116) - 10 }}>Brain</span>
            </>
          )}
          {[["Skin", CX - 157], ["Oxygen", CX + 160]].map(([name, x]) => (
            <span key={name} className="absolute flex -translate-x-1/2 items-center text-[#f7f5ee]" style={{ left: X(Number(x)), top: g.table * s + 4, bottom: 0 }}>
              {name}
            </span>
          ))}
        </div>
      </div>

      <div className="pc-tray pt-3 sm:pt-4">
        <div className="flex h-7 items-center justify-between">
          <p className="text-lg font-semibold leading-none">{own ? "Now change the moment" : "How do you feel?"}</p>
          {own && (
            <button type="button" onClick={again} className="pc-text -my-2 whitespace-nowrap">
              Start again
            </button>
          )}
        </div>
        {own ? (
          <div className="mt-2.5 grid grid-cols-3 gap-2.5 sm:gap-3">
            {MOMENTS.map(([id, name], i) => (
              <button
                key={id}
                ref={i ? undefined : first}
                type="button"
                aria-pressed={moment === id}
                onClick={() => change(id)}
                className={`sewn !px-2 text-base leading-tight sm:text-lg ${moment === id ? "" : "sewn-plain"}`}
              >
                {name}
              </button>
            ))}
          </div>
        ) : (
          <div className="mt-2.5 grid grid-cols-2 gap-2.5 sm:gap-3">
            <button ref={ask} type="button" onClick={calm} className="sewn">Calm</button>
            <button type="button" onClick={tense} className="sewn sewn-plain">Tense</button>
          </div>
        )}
      </div>
      <Caption>Sample readings. Not a medical diagnosis.</Caption>
    </div>
  );
}
