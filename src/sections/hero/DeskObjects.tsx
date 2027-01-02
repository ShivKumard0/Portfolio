// The real things on the desk, drawn front and back. Every claim is read
// from content.ts; nothing here is written from memory.
import { CSSProperties, ReactNode, useEffect } from "react";
import { animate, motion, MotionValue, useMotionValue, useTransform } from "framer-motion";
import { caseStudies, projects, research } from "../../data/content";

/**
 * Every colour that belongs to a physical thing. These are print stock, not
 * theme colours: they should look the same on a light page or a dark one.
 */
export const C = {
  ink: "#17150F",
  paper: "#F6F1E6",
  white: "#FDFCF9",
  sheet2: "#EAE5DA",
  sheet3: "#D8D3C7",
  rule: "rgba(56,110,190,.15)",
  greek: "rgba(23,21,15,.2)",
  poster: "#F3B229", // marigold, the main sheet
  second: "#1C6B57", // bottle green, torn across the foot
  pen: "#C42E1A", // red pen, stamp ink
  mark: "#FFE066", // highlighter
  ticket: "#F5A9B8", // pink ticket stock
  cardA: "#4C6BF0",
  cardB: "#2340BE",
  cardC: "#172C8C",
  cardBack: "#132266",
  chip: "#EFC866",
  chipLine: "#80601A",
  meal: "#F3B229",
  fuel: "#F5A9B8",
  travel: "#BFE3D3",
  ecg: "#FFEAE4",
  ecgBold: "rgba(196,46,26,.36)",
  ecgFine: "rgba(196,46,26,.14)",
  plotA: "#2340BE",
  plotB: "#1C6B57",
  club: "#AE2819", // Hack Club patch
  twill: "#1B2160", // robotics patch
  gold: "#FFC63D", // patch thread
  pale: "#FFF0CC", // pale thread, for words on the red patch
  tape: "rgba(250,243,222,.9)",
  tapeOver: "#F7F0DB",
} as const;

/*
 * A transform set from script makes the browser sort the layers of the whole page again, every frame: 15 to 40ms
 * with everything that is on it. One it is gliding to by itself does not. So every moving thing here is given a
 * glide: FOLLOW keeps up with a spring or a hand as it goes, and DRIFT is the slide against the cursor, aimed once
 * for each move of it.
 */
export const FOLLOW = "transform 50ms linear";
export const DRIFT = "transform 480ms cubic-bezier(.2,.65,.3,1)";

/** Everything an object needs to know to stay legible at any stage size. */
export interface Draw {
  /** font size in object px, floored so it stays readable on screen (see `floor` in Desk.tsx) */
  f: (n: number) => number;
  compact: boolean;
  /** everything has landed, so the marks may be made */
  go: boolean;
  still: boolean;
  /** goes up each time the thing comes to rest */
  beat: number;
}

/**
 * Runs 0 to 1 when a thing first lands, and again each time it is thrown or turned back. Each thing has one
 * mark it makes with this. On arrival they take turns, so each is seen: the pen circles, the pulse prints, the
 * stamp drops, the request closes, the card is tapped, and the patches are sewn on last.
 */
function useMark(d: Draw, first: number, duration: number, again = duration) {
  const t = useMotionValue(d.still ? 1 : 0);
  useEffect(() => {
    if (!d.go) return;
    if (d.still) return t.set(1);
    t.set(0);
    const run = animate(t, 1, { delay: d.beat ? 0.42 : first, duration: d.beat ? again : duration, ease: "linear" });
    return () => run.stop();
  }, [d.go, d.still, d.beat, first, duration, again, t]);
  return t;
}
const smooth = (v: number) => v * v * (3 - 2 * v);
/** One stroke of a longer mark, drawn between `a` and `b` of its run. */
function Stroke({ t, a, b, ...rest }: { t: MotionValue<number>; a: number; b: number; d: string; strokeWidth?: string; stroke?: string }) {
  const pathLength = useTransform(t, (v) => smooth(Math.min(1, Math.max(0, (v - a) / (b - a)))));
  const strokeOpacity = useTransform(t, (v) => (v > a ? 1 : 0)); // a round cap shows even at no length
  return <motion.path {...rest} style={{ pathLength, strokeOpacity }} />;
}

// ── deterministic roughness ────────────────────────────────
function rng(seed: number) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

/** Torn-paper polygon. `sides` says which edges are ripped (t r b l). */
export function torn(w: number, h: number, seed: number, amp: number, sides = "trbl", step = 9) {
  const r = rng(seed);
  const p: string[] = [];
  const j = (on: boolean) => (on ? r() * amp : 0);
  const at = (x: number, y: number) => p.push(`${x.toFixed(1)}px ${y.toFixed(1)}px`);
  const has = (c: string) => sides.includes(c);
  for (let x = 0; x < w; x += step) at(x, j(has("t")));
  for (let y = 0; y < h; y += step) at(w - j(has("r")), y);
  for (let x = w; x > 0; x -= step) at(x, h - j(has("b")));
  for (let y = h; y > 0; y -= step) at(j(has("l")), y);
  return `polygon(${p.join(",")})`;
}

const SHADOW = "0 1px 1px rgba(20,14,4,.28), 0 9px 16px -4px rgba(20,14,4,.38), 0 22px 32px -16px rgba(20,14,4,.42)";

// Families come from the theme (font-sans / font-display classes), so these
// only set the shape of the line.
const small = (size: number, extra?: CSSProperties): CSSProperties => ({
  fontWeight: 600, fontSize: size, lineHeight: 1.15, letterSpacing: "-0.01em", ...extra,
});
const big = (size: number, extra?: CSSProperties): CSSProperties => ({
  fontWeight: 700, fontSize: size, lineHeight: 1.04, letterSpacing: "-0.025em", ...extra,
});

/** Body copy too small to read, drawn as bars rather than fake words. */
function Greek({ widths, c = C.greek, gap = 5 }: { widths: number[]; c?: string; gap?: number }) {
  return (
    <div>
      {widths.map((w, i) => (
        <div key={i} style={{ width: `${w}%`, height: 2.5, marginBottom: gap, background: c }} />
      ))}
    </div>
  );
}

/** Hooks come from content.ts and vary in length: long ones are set smaller. */
const fit = (line: string, size: number) => size * Math.min(1, Math.sqrt(72 / line.length));

function Back({
  bg,
  fg,
  kicker,
  line,
  foot,
  size,
  d,
  radius = 2,
  pad = 16,
  children,
}: {
  bg: string;
  fg: string;
  kicker?: string;
  line: string;
  foot?: string;
  size: number;
  d: Draw;
  radius?: number;
  pad?: number;
  children?: ReactNode;
}) {
  return (
    <div
      className="absolute inset-0 flex flex-col justify-between overflow-hidden text-left"
      style={{ background: bg, color: fg, borderRadius: radius, boxShadow: SHADOW, padding: pad }}
    >
      {children}
      <div className="relative font-sans" style={small(d.f(10))}>
        {kicker}
      </div>
      <div className="relative font-display" style={big(fit(line, size))}>
        {line}
      </div>
      {foot && (
        <div className="relative font-sans" style={small(d.f(12), { lineHeight: 1.25 })}>
          {foot}
        </div>
      )}
    </div>
  );
}

const study = (id: string) => caseStudies.find((c) => c.id === id)!;
const sel = study("sel");
const lnt = study("lnt");
const onc = study("onc");
const monitor = projects.find((p) => p.id === "stress-monitor")!;
// timeline: "head-organised HackNight 25, a national hackathon with 500+ participants"
const HACK = "500+ people at HackNight\u00a025. I head-organised it.";
// timeline: "led 8+ members, ran 18+ events, head-organised RASCADE international hackathon (200+ participants)"
const RAS = "18+ events with a team of 8+. I head-organised RASCADE for 200+ people.";

export const STORY = {
  spec: sel.hook,
  paper: `Published in IEEE Xplore. ${research.patent}.`,
  strip: monitor.subtitle,
  ticket: lnt.hook,
  card: onc.hook,
  hack: HACK,
  ras: RAS,
};

// ── 1. marked-up spec page ─────────────────────────────────
export function SpecFront({ d }: { d: Draw }) {
  const t = useMark(d, 0, 0.7, 1.1);
  // Beside the words the drawing is a little tighter, so the strip below never cuts into its boxes.
  const [top, foot, tall] = d.compact ? [42, 90, 31] : [38, 79, 28];
  const box = (x: number, t: string) => (
    <g key={t}>
      <path d={`M${x + 27} ${top + 32}V${foot}`} stroke={C.ink} strokeWidth="1.6" strokeDasharray="3 3" />
      <rect x={x - 1.5} y={foot} width="57" height={tall} fill={C.white} stroke={C.ink} strokeWidth="1.8" />
      <text x={x + 27} y={foot + (d.compact ? 23.5 : 20)} textAnchor="middle" className="font-sans" style={small(d.f(13), { letterSpacing: d.compact ? "-.05em" : "-.01em" })} fill={C.ink}>
        {t}
      </text>
    </g>
  );
  return (
    <div className="absolute inset-0" style={{ filter: "drop-shadow(0 12px 12px rgba(0,0,0,.42)) drop-shadow(0 1px 1px rgba(0,0,0,.4))" }}>
      <div
        className="absolute inset-0 overflow-hidden text-left"
        style={{
          background: C.paper,
          clipPath: "polygon(0 0, calc(100% - 26px) 0, 100% 26px, 100% 100%, 0 100%)",
          backgroundImage:
            `linear-gradient(${C.rule} 1px, transparent 1px), linear-gradient(90deg, ${C.rule} 1px, transparent 1px)`,
          backgroundSize: "13px 13px",
          padding: "13px 13px",
          color: C.ink,
        }}
      >
        <div className="flex items-baseline font-sans" style={small(d.f(11), { gap: 6 })}>
          <span style={{ background: C.ink, color: C.paper, padding: "1px 5px" }}>BRD / FRD</span>
        </div>
        <div className="font-display" style={big(d.f(21), { marginTop: d.compact ? 5 : 8 })}>
          Single Enterprise Landscape
        </div>
        <svg viewBox="0 0 180 128" width="180" height="128" className="overflow-visible" style={{ marginTop: d.compact ? 8 : 6 }}>
          <rect x="1" y={top} width="178" height="32" fill={C.mark} stroke={C.ink} strokeWidth="1.8" />
          <text x="90" y={top + (d.compact ? 24 : 21.5)} textAnchor="middle" className="font-sans" style={small(d.f(12.5), { letterSpacing: d.compact ? "-.05em" : 0 })} fill={C.ink}>
            {d.compact ? "1 layer" : "1 governed layer"}
          </text>
          {["ERP", "CRM", "+6"].map((t, i) => box(1 + i * 62, t))}
          {/* red pen */}
          <g fill="none" stroke={C.pen} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" transform={`translate(0 ${top - 42})`}>
            <Stroke t={t} a={0} b={0.6} d="M22 37C70 28 150 29 178 44c14 10 4 32-26 38-44 8-128 6-148-8C-10 62 0 43 34 36" />
            <Stroke t={t} a={0.66} b={0.86} d="M134 14C142 17 146 22 150 31" />
            <Stroke t={t} a={0.86} b={1} d="M141 28L150 31 151 21" />
          </g>
          <text x={d.compact ? 0 : 4} y={d.compact ? 20 : 17} className="font-display" style={big(d.f(17), { fontStyle: "italic", fontWeight: 600 })} fill={C.pen}>
            {d.compact ? "To-be" : "As-is → to-be"}
          </text>
        </svg>
      </div>
      {/* dog-ear */}
      <div
        className="absolute right-0 top-0"
        style={{ width: 26, height: 26, background: `linear-gradient(45deg,${C.sheet3} 0 50%,transparent 50%)` }}
      />
    </div>
  );
}
export const SpecBack = ({ d }: { d: Draw }) => (
  <Back bg={C.ink} fg={C.poster} kicker="The spec" line={STORY.spec} foot={d.compact ? undefined : `${sel.impact[2].detail[0].toUpperCase()}${sel.impact[2].detail.slice(1)}.`} size={d.compact ? 31 : 22.5} d={d} />
);

// ── 2. IEEE paper with patent stamp ────────────────────────
export function PaperFront({ d }: { d: Draw }) {
  const t = useMark(d, 1.1, 0.6);
  const scale = useTransform(t, [0, 0.14, 0.3, 0.42, 0.6], [1.6, 1.54, 0.94, 1.02, 1]);
  const opacity = useTransform(t, (v) => (v > 0 ? 1 : 0));
  // It comes down hard: the paper gives under it, and the sheets behind are knocked askew and slide back.
  const dip = useTransform(t, [0.28, 0.38, 0.7], [0, 4, 0]);
  const under = useTransform(t, [0.28, 0.4, 0.95], [1.6, 3.4, 1.6]);
  const last = useTransform(t, [0.28, 0.44, 1], [3.5, 6.6, 3.5]);
  return (
    <motion.div className="absolute inset-0" style={{ y: dip, transition: FOLLOW }}>
      <motion.div className="absolute inset-0" style={{ rotate: last, transition: FOLLOW, background: C.sheet3, boxShadow: SHADOW }} />
      <motion.div className="absolute inset-0" style={{ rotate: under, transition: FOLLOW, background: C.sheet2, boxShadow: "0 1px 3px rgba(0,0,0,.4)" }} />
      <div className="absolute inset-0 overflow-hidden" style={{ background: C.white, color: C.ink, padding: "13px 14px", boxShadow: "0 1px 3px rgba(0,0,0,.45)" }}>
        <div className="whitespace-nowrap font-sans" style={small(d.f(10.5), { letterSpacing: d.compact ? "-.035em" : "-.01em", borderBottom: `1.5px solid ${C.ink}`, paddingBottom: 5 })}>
          <span>{d.compact ? "IEEE Conference" : "2025 IEEE Conference"}</span>
        </div>
        <div className="text-center font-display" style={big(d.f(d.compact ? 20 : 15.5), { marginTop: 8, lineHeight: 1.1, letterSpacing: "-.015em" })}>
          {d.compact ? "Real-Time Stress Prediction" : research.title}
        </div>
        <div className="flex" style={{ gap: 11, marginTop: 13 }}>
          <div className="flex-1">
            <Greek widths={[100, 96, 100, 90, 100, 97, 58]} />
            <div style={{ height: 6 }} />
            <Greek widths={[100, 93, 100, 96, 100, 88, 100]} />
          </div>
          <div className="flex-1">
            <svg viewBox="0 0 80 46" className="mb-2 block w-full" style={{ border: "1px solid rgba(23,21,15,.35)" }}>
              <path d="M4 36C14 34 18 30 25 31s10-12 17-10 9 6 14-6 12-9 20-10" fill="none" stroke={C.plotA} strokeWidth="2.4" />
              <path d="M4 40c12-1 20-3 30-5s26-3 42-9" fill="none" stroke={C.plotB} strokeWidth="2" />
            </svg>
            <Greek widths={[100, 95, 100, 92, 100, 64]} />
          </div>
        </div>
      </div>
      {/* stamp */}
      <motion.div
        className="absolute"
        style={{ left: d.compact ? 10 : 18, bottom: d.compact ? 18 : 44, width: d.compact ? 186 : 170, rotate: d.compact ? -9 : -11, scale, opacity, transition: FOLLOW }}
      >
        <div
          className="text-center"
          style={{
            color: C.pen,
            border: `4px solid ${C.pen}`,
            outline: `1.5px solid ${C.pen}`,
            outlineOffset: 3,
            borderRadius: 5,
            padding: "7px 4px 6px",
            background: "rgba(253,252,249,.88)",
          }}
        >
          {!d.compact && <div className="font-sans" style={small(d.f(11), { marginBottom: 3 })}>Now the basis of a</div>}
          <div className="font-sans" style={small(d.f(d.compact ? 24 : 21), { letterSpacing: "-.03em", lineHeight: 1 })}>Patent filing</div>
        </div>
      </motion.div>
    </motion.div>
  );
}
export const PaperBack = ({ d }: { d: Draw }) => (
  <Back bg={C.pen} fg={C.white} kicker="The paper" line={STORY.paper} foot={d.compact ? "5 signals, one Stress Score." : "HRV, EDA, EEG, SpO₂ and BP fused into one Stress Score."} size={d.compact ? 26 : 23} d={d} />
);

// ── 3. stress-score monitor strip ──────────────────────────
const RED = 104;
const trace = (width: number) => {
  // calm on the left, stressed on the right: the beat gets faster and taller
  let x = 8;
  let p = `M${x} 40`;
  while (x < width - RED - 8) {
    const k = x / width;
    const gap = 40 - k * 26;
    const a = 11 + k * 17;
    p += `h${(gap * 0.35).toFixed(1)}q3 -5 6 0h3l2.5 4 4 ${(-a - 4).toFixed(1)} 4.5 ${(a + 9).toFixed(1)} 3 -9h3q4 -7 8 0h${(gap * 0.4).toFixed(1)}`;
    x += gap * 0.75 + 34;
  }
  return p;
};
/** Beside the words it runs the width of the sheet; in a narrow column it is shorter and taller. */
const strip = (w: number, h: number) => ({ w, h, trace: trace(w), tear: torn(w, h, 77, 9, "lr", 6) });
const STRIP = { wide: strip(670, 66), tall: strip(584, 70) };

export function StripFront({ d }: { d: Draw }) {
  const s = d.compact ? STRIP.tall : STRIP.wide;
  const t = useMark(d, 0.45, 0.95, 2.1);
  // The paper runs under the pen: what has been printed shows, and the pen leads it.
  const pen = useTransform(t, [0, 1], [0, s.w - RED]);
  // A window slides along with the pen, and the trace inside it slides back by as much, so it stands still.
  const windowX = useTransform(pen, (v) => v - s.w);
  const traceX = useTransform(pen, (v) => s.w - v);
  const down = useTransform(t, [0, 0.02, 0.96, 1], [0, 1, 1, 0]);
  return (
    <div className="absolute inset-0" style={{ filter: "drop-shadow(0 8px 8px rgba(0,0,0,.45))" }}>
      <div
        className="absolute inset-0 overflow-hidden"
        style={{
          clipPath: s.tear,
          background: C.ecg,
          backgroundImage:
            `linear-gradient(${C.ecgBold} 1px,transparent 1px),linear-gradient(90deg,${C.ecgBold} 1px,transparent 1px),linear-gradient(${C.ecgFine} 1px,transparent 1px),linear-gradient(90deg,${C.ecgFine} 1px,transparent 1px)`,
          backgroundSize: "33px 33px,33px 33px,6.6px 6.6px,6.6px 6.6px",
        }}
      >
        <motion.div className="absolute inset-0 overflow-hidden" style={{ x: windowX, transition: FOLLOW }}>
          <motion.div className="absolute inset-0" style={{ x: traceX, transition: FOLLOW }}>
            <svg width={s.w} height={s.h} className="block">
          <path d={s.trace} transform={d.compact ? "translate(0 5)" : undefined} fill="none" stroke={C.ink} strokeWidth="2.3" strokeLinejoin="round" />
            </svg>
          </motion.div>
        </motion.div>
        <div className="absolute" style={{ zIndex: 1, left: 13, top: 0, ...small(d.f(10.5)), background: C.ink, color: C.ecg, padding: "2px 6px 3px" }}>
          {d.compact ? "Stress" : "Stress score"}
        </div>
        <div
          className="absolute bottom-0 right-0 top-0 flex flex-col items-center justify-center"
          style={{ width: RED, background: C.pen, color: C.white }}
        >
          <div className="font-display" style={big(d.f(d.compact ? 25 : 24), { letterSpacing: "-.04em", marginRight: 7 })}>0–100</div>
          {!d.compact && <div className="font-sans" style={small(d.f(10.5), { marginTop: 3, marginRight: 7 })}>live, at 1Hz</div>}
        </div>
        <motion.div
          className="absolute bottom-0 top-0"
          style={{ left: -70, width: 70, x: pen, opacity: down, transition: FOLLOW, borderRight: `2.5px solid ${C.pen}`, background: "linear-gradient(90deg,transparent,rgba(196,46,26,.24))" }}
        />
      </div>
    </div>
  );
}
export const StripBack = ({ d }: { d: Draw }) => (
  <div className="absolute inset-0" style={{ filter: "drop-shadow(0 8px 8px rgba(0,0,0,.45))" }}>
    <div
      className="absolute inset-0 flex items-center justify-center gap-5"
      style={{ clipPath: (d.compact ? STRIP.tall : STRIP.wide).tear, background: C.ink, color: C.ecg }}
    >
      <span className="font-display" style={big(d.compact ? 30 : 25)}>{STORY.strip}.</span>
      {!d.compact && <span className="font-sans" style={small(d.f(11), { color: C.ticket })}>5 sensors fused</span>}
    </div>
  </div>
);

// ── 4. sub-contracting flow ticket ─────────────────────────
/** The request waits at each step, then moves on to the next, until it is closed. */
const STOP = [6, 30.8, 55.6, 80.4, 105.2, 130];
const WHEN = [0, 0.08, 0.2, 0.28, 0.4, 0.48, 0.6, 0.68, 0.8, 0.9, 1];
const WHERE = [6, 6, 30.8, 30.8, 55.6, 55.6, 80.4, 80.4, 105.2, 105.2, 130];
export function TicketFront({ d }: { d: Draw }) {
  const t = useMark(d, 1.3, 0.75, 1.5);
  const cx = useTransform(t, WHEN, WHERE);
  /** where the stub tears off */
  const cut = d.compact ? 144 : 156;
  const notch =
    `radial-gradient(circle 9px at ${cut}px 0,transparent 98%,#000) top/100% 51% no-repeat,radial-gradient(circle 9px at ${cut}px 100%,transparent 98%,#000) bottom/100% 51% no-repeat`;
  return (
    <div className="absolute inset-0" style={{ filter: "drop-shadow(0 12px 10px rgba(0,0,0,.5)) drop-shadow(0 1px 1px rgba(0,0,0,.4))" }}>
      <div className="absolute inset-0 text-left" style={{ background: C.ticket, color: C.ink, borderRadius: 7, WebkitMask: notch, mask: notch }}>
        <div className="absolute" style={{ left: d.compact ? 11 : 13, top: d.compact ? 9 : 10, width: 140 }}>
          <div className={`whitespace-nowrap ${d.compact ? "font-display" : "font-sans"}`} style={small(d.f(10.5), d.compact ? { fontStretch: "82%" } : { letterSpacing: "-.02em" })}>Sub-contracting</div>
          <div className="font-display" style={big(d.compact ? 29 : 26, { marginTop: d.compact ? 5 : 6, lineHeight: 0.96 })}>
            Request to closure
          </div>
          <svg width="136" height="14" viewBox="0 0 136 14" style={{ marginTop: d.compact ? 4 : 8 }}>
            <path d="M6 7H130" stroke={C.ink} strokeWidth="2" />
            {STOP.map((x) => (
              <circle key={x} cx={x} cy="7" r="4.6" fill={C.ticket} stroke={C.ink} strokeWidth="2" />
            ))}
            <motion.circle cx={cx} cy="7" r="5.6" fill={C.ink} />
          </svg>
        </div>
        <div className="absolute bottom-3 top-3" style={{ left: cut - 1, borderLeft: `2px dashed ${C.ink}`, opacity: 0.55 }} />
        <div className="absolute inset-y-0 right-0 flex flex-col items-center justify-center" style={{ width: 230 - cut }}>
          <div className="font-display" style={big(34, { letterSpacing: "-.05em" })}>
            40<span style={{ fontSize: d.f(20) }}>%</span>
          </div>
          <div className={`text-center ${d.compact ? "font-display" : ""}`} style={{ fontWeight: 600, fontSize: d.f(10.5), lineHeight: 1.05, letterSpacing: d.compact ? "-.02em" : "-.04em", fontStretch: d.compact ? "80%" : undefined, marginTop: 2 }}>
            more<br />efficient
          </div>
          {!d.compact && (
            <svg width="52" height="17" style={{ marginTop: 7 }}>
              {[0, 3, 7, 9, 13, 18, 20, 24, 29, 31, 35, 38, 43, 46, 50].map((x, i) => (
                <rect key={x} x={x} width={i % 3 === 0 ? 2.4 : 1.4} height="17" fill={C.ink} />
              ))}
            </svg>
          )}
        </div>
      </div>
    </div>
  );
}
export const TicketBack = ({ d }: { d: Draw }) => (
  <Back bg={C.paper} fg={C.ink} kicker="L&T flow" line={STORY.ticket} size={18.5} d={d} radius={7} pad={13} />
);

// ── 5. expense card ────────────────────────────────────────
const WAVES = ["M3 8q3 4 0 8", "M8 5q5 7 0 14", "M13 2q7 10 0 20"];
/** The card is tapped: its three waves go out one after another, twice. */
function Wave({ t, i }: { t: MotionValue<number>; i: number }) {
  const strokeOpacity = useTransform(t, (v) => (v >= 1 || v <= 0 ? 1 : (v * 2) % 1 > 0.1 + i * 0.22 ? 1 : 0.15));
  return <motion.path d={WAVES[i]} style={{ strokeOpacity }} />;
}
export function CardFront({ d }: { d: Draw }) {
  const t = useMark(d, 1.7, 0.6, 1.3);
  return (
    <div
      className="absolute inset-0 overflow-hidden text-left"
      style={{
        borderRadius: 13,
        color: "#fff",
        background: `linear-gradient(128deg,${C.cardA} 0%,${C.cardB} 48%,${C.cardC} 100%)`,
        boxShadow: `${SHADOW}, inset 0 1.5px 0 rgba(255,255,255,.55), inset 0 -2px 2px rgba(0,0,40,.45)`,
      }}
    >
      {/* guilloche */}
      <svg className="absolute inset-0" width="216" height="136" fill="none" stroke="rgba(255,255,255,.2)" strokeWidth="1">
        {Array.from({ length: 13 }, (_, i) => (
          <path key={i} d={`M${60 + i * 9} 150C${90 + i * 7} ${96 - i * 4} ${150 - i * 3} ${70 + i * 3} ${238} ${-22 + i * 11}`} />
        ))}
      </svg>
      <div className="absolute flex w-full items-start justify-between" style={{ padding: "13px 15px" }}>
        <div className="font-display" style={big(d.f(d.compact ? 22 : 19), { lineHeight: 0.98 })}>
          One card,
          <br />
          five+ wallets
        </div>
        <svg width="20" height="24" viewBox="0 0 20 24" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round">
          {WAVES.map((w, i) => (
            <Wave key={w} t={t} i={i} />
          ))}
        </svg>
      </div>
      {/* chip */}
      <svg className="absolute" style={{ left: 15, top: 62 }} width="35" height="27" viewBox="0 0 35 27">
        <rect width="35" height="27" rx="5" fill={C.chip} />
        <path d="M0 9h11v9H0M35 9H24v9h11M11 9q6.5-7 13 0v9q-6.5 7-13 0zM17.5 0v5.5M17.5 27v-5.5" fill="none" stroke={C.chipLine} strokeWidth="1.3" />
      </svg>
      <div className="absolute" style={{ right: 15, top: 68, ...small(d.f(11)), letterSpacing: d.compact ? 0 : ".04em" }}>
        Prepaid
      </div>
      <div className="absolute flex" style={{ left: 14, right: 14, bottom: 12, gap: 5 }}>
        {[
          ["Meal", C.meal],
          ["Fuel", C.fuel],
          ["Travel", C.travel],
        ].map(([t, c]) => (
          <span
            key={t}
            className="flex-auto text-center"
            style={{ background: c, color: C.ink, borderRadius: 99, fontWeight: 600, fontSize: d.f(11.5), lineHeight: 1, padding: d.compact ? "4px 0 3px" : "5px 0 4px", letterSpacing: d.compact ? "-.05em" : "-.02em" }}
          >
            {t}
          </span>
        ))}
      </div>
    </div>
  );
}
export const CardBack = ({ d }: { d: Draw }) => (
  <Back bg={C.cardBack} fg={C.white} line={STORY.card} size={18.5} d={d} radius={13} pad={14}>
    <div className="absolute inset-x-0" style={{ top: 13, height: 24, background: C.ink }} />
  </Back>
);

// ── 6. two embroidered patches ─────────────────────────────
const SEAM_W = 240;
/** Clockwise from the top left corner. */
const seam = (x: number, y: number, h: number, r = 11) =>
  `M${x} ${y + r}a${r} ${r} 0 0 1 ${r} -${r}H${x + SEAM_W - r}a${r} ${r} 0 0 1 ${r} ${r}V${y + h - r}a${r} ${r} 0 0 1 -${r} ${r}H${x + r}a${r} ${r} 0 0 1 -${r} -${r}Z`;

/** A point that far along the same line, 0 to 1, and which way the line runs there, in degrees. */
function seamAt(v: number, x: number, y: number, h: number, r = 11) {
  const [sx, sy, arc] = [SEAM_W - 2 * r, h - 2 * r, (Math.PI * r) / 2];
  let s = v * (2 * (sx + sy) + 4 * arc);
  // each side is a corner and then a straight: where the corner's centre is, and how long the straight
  const sides = [[x + r, y + r, sx], [x + r + sx, y + r, sy], [x + r + sx, y + r + sy, sx], [x + r, y + r + sy, sy]];
  for (let i = 0; i < 4; i++) {
    const [cx, cy, run] = sides[i];
    const turn = -90 + 90 * (i + Math.min(1, s / arc));
    const a = (turn * Math.PI) / 180;
    const on = i === 3 && v >= 1 ? run : Math.min(run, Math.max(0, s - arc));
    if (s <= arc + run || i === 3) return { x: cx + r * Math.sin(a) + on * Math.cos(a), y: cy - r * Math.cos(a) + on * Math.sin(a), turn };
    s -= arc + run;
  }
  return { x, y, turn: 0 };
}

const PATCH_LIFT = "drop-shadow(0 1px 1px rgba(20,14,4,.4)) drop-shadow(0 9px 9px rgba(20,14,4,.38))";
/** Twill ground with an overlocked edge. */
const Twill = ({ h, bg, edge }: { h: number; bg: string; edge: string }) => (
  <>
    <rect x="4" y="4" width="260" height={h - 8} rx="20" fill={bg} />
    <g stroke="rgba(255,255,255,.13)" strokeWidth="1.3">
      {Array.from({ length: 62 }, (_, i) => (
        <path key={i} d={`M${i * 6 - 100} ${h - 6}L${i * 6 - 100 + h} 6`} />
      ))}
    </g>
    <rect x="5" y="5" width="258" height={h - 10} rx="19" fill="none" stroke={edge} strokeWidth="9" />
    <rect x="5" y="5" width="258" height={h - 10} rx="19" fill="none" stroke="rgba(40,14,0,.42)" strokeWidth="9" strokeDasharray="1 2.6" />
  </>
);
/** A needle sews the patch down wherever it lands. */
function Patch({ d, bg, edge, name, role, thread, art, first }: { d: Draw; bg: string; edge: string; name: ReactNode; role: ReactNode; thread: string; art: ReactNode; first: number }) {
  const h = d.compact ? 128 : 96;
  const line = seam(14, 14, h - 28);
  const t = useMark(d, first, 1.35, 1.7);
  const sewn = useTransform(t, (v) => smooth(v));
  // The stitches close up a little behind the needle, and its thread spans the gap.
  const closed = useTransform(sewn, [0, 0.08, 0.95, 1], [0, 0, 0.87, 1]);
  const round = 2 * (SEAM_W + h - 28) - 19;
  /** The stitches made so far, one by one, and then a gap as long as the seam. */
  const stitches = useTransform(closed, (v) => {
    const far = v * round;
    const last = Math.min(7, far % 11);
    return `${"7 4 ".repeat(Math.floor(far / 11))}${last.toFixed(1)} ${round + 11}`;
  });
  // The cloth is tugged each time the thread turns a corner.
  const corners = [SEAM_W + 4, SEAM_W + h - 29, 2 * SEAM_W + h - 34].map((at) => at / round);
  const tug = (a: number, b: number, c: number) => (v: number) =>
    [a, b, c].reduce((sum, size, i) => sum + size * Math.max(0, 1 - Math.abs(v - corners[i]) / 0.045), 0);
  const tugX = useTransform(sewn, tug(-2, -2, 2));
  const tugY = useTransform(sewn, tug(2, -2, -2));
  const tugR = useTransform(sewn, tug(0.9, -0.9, 0.9));
  const tip = useTransform(sewn, (v) => seamAt(v, 14, 14, h - 28));
  const tipX = useTransform(tip, (p) => p.x);
  const tipY = useTransform(tip, (p) => p.y - 5);
  const tipR = useTransform(tip, (p) => p.turn);
  const needle = useTransform(t, [0, 0.03, 0.95, 1], [0, 1, 1, 0]);
  return (
    <motion.div className="absolute inset-0" style={{ filter: PATCH_LIFT, color: C.white, x: tugX, y: tugY, rotate: tugR, transition: FOLLOW }}>
      <svg className="absolute inset-0" width="268" height={h}>
        <Twill h={h} bg={bg} edge={edge} />
        <motion.path d={line} fill="none" stroke={edge} strokeWidth="2.2" style={{ strokeDasharray: stitches }} />
        <g transform={`translate(${d.compact ? 228 : 216} ${d.compact ? 38 : h / 2}) scale(${d.compact ? 0.62 : 0.86})`}>{art}</g>
      </svg>
      <div className="absolute flex flex-col justify-center text-left" style={{ left: 25, right: d.compact ? 18 : 78, top: 12, bottom: 12, gap: d.compact ? 5 : 3 }}>
        <div className="font-display" style={big(d.compact ? 26 : 21.5, { lineHeight: 0.96 })}>{name}</div>
        <div className="font-sans" style={small(d.f(13.5), { color: thread, lineHeight: 1.08, letterSpacing: d.compact ? "-.035em" : "-.01em" })}>{role}</div>
      </div>
      <motion.div className="absolute left-0 top-0" style={{ width: 56, height: 10, x: tipX, y: tipY, rotate: tipR, originX: 0, originY: 0.5, opacity: needle, transition: FOLLOW }}>
        <svg className="block overflow-visible" width="56" height="10" viewBox="0 0 56 10">
        <path d="M7 5C-6-13-24-15-34-5S-44 5-52 5" fill="none" stroke={C.ink} strokeWidth="4.4" strokeLinecap="round" opacity=".55" />
        <path d="M7 5C-6-13-24-15-34-5S-44 5-52 5" fill="none" stroke={edge} strokeWidth="2.6" strokeLinecap="round" />
        <path d="M0 5C2 1.4 7 1.2 12 1.7L56 5 12 8.300C7 8.800 2 8.600 0 5Z" fill="#EEF0F6" stroke={C.ink} strokeWidth="1.1" />
        <path d="M4 5H11" stroke={C.ink} strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      </motion.div>
    </motion.div>
  );
}
const Moon = (
  <g fill="none" stroke={C.gold} strokeLinecap="round">
    {/* satin stitch: short parallel threads fill the crescent */}
    {Array.from({ length: 17 }, (_, i) => {
      const y = -24 + i * 3;
      const o = Math.sqrt(Math.max(0, 676 - y * y));
      const cut = 441 - (y + 4) * (y + 4);
      const r = cut > 0 ? 12 - Math.sqrt(cut) : o;
      return r > -o + 1 ? <path key={i} d={`M${-o} ${y}H${Math.min(o, r)}`} strokeWidth="2.5" /> : null;
    })}
    <path d="M13-9v10M8-4h10M20 9v7M16.500 12.500h7" stroke={C.white} strokeWidth="2.2" />
  </g>
);
const Gear = (
  <g fill="none" stroke={C.gold} strokeLinecap="round">
    {Array.from({ length: 8 }, (_, i) => (
      <path key={i} d="M-4-21V-28M0-21V-29M4-21V-28" strokeWidth="3" transform={`rotate(${i * 45})`} />
    ))}
    {Array.from({ length: 40 }, (_, i) => (
      <path key={i} d="M0-13V-21" strokeWidth="2.7" transform={`rotate(${i * 9})`} />
    ))}
    <path d="M-6 5L-1-5 6 2" stroke={C.white} strokeWidth="2.6" />
    <circle cx="-6" cy="5" r="1.800" stroke={C.white} strokeWidth="2.4" />
  </g>
);
export const HackFront = ({ d }: { d: Draw }) => (
  <Patch d={d} first={1.55} bg={C.club} edge={C.gold} art={Moon} name={<>Hack Club<br />VIT Chennai</>} role="Vice President" thread={C.pale} />
);
export const RasFront = ({ d }: { d: Draw }) => (
  <Patch d={d} first={2.4} bg={C.twill} edge={C.fuel} art={Gear} name="IEEE RAS" role={<>Ex Vice President,<br />Advisory</>} thread={C.gold} />
);
function PatchBack({ d, bg, edge, line }: { d: Draw; bg: string; edge: string; line: string }) {
  const h = d.compact ? 128 : 96;
  return (
    <div className="absolute inset-0" style={{ filter: PATCH_LIFT, color: C.white }}>
      <svg className="absolute inset-0" width="268" height={h}>
        <Twill h={h} bg={bg} edge={edge} />
      </svg>
      <div className="absolute grid content-center text-center font-display [text-wrap:balance]" style={{ inset: "11px 18px", ...big(d.compact ? 22 : 18.5, { lineHeight: 1.08 }) }}>
        {line}
      </div>
    </div>
  );
}
export const HackBack = ({ d }: { d: Draw }) => <PatchBack d={d} bg={C.club} edge={C.gold} line={STORY.hack} />;
export const RasBack = ({ d }: { d: Draw }) => <PatchBack d={d} bg={C.twill} edge={C.fuel} line={STORY.ras} />;
