// The six real things on the desk, drawn front and back. Every claim is read
// from content.ts; nothing here is written from memory.
import { CSSProperties, ReactNode } from "react";
import { motion } from "framer-motion";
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
  pen: "#D93A25", // red pen, stamp ink, lanyard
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
  ecgBold: "rgba(217,58,37,.36)",
  ecgFine: "rgba(217,58,37,.14)",
  plotA: "#2340BE",
  plotB: "#1C6B57",
  metalA: "#F1F1EE",
  metalB: "#8E908F",
  tape: "rgba(250,243,222,.9)",
} as const;

/** Everything an object needs to know to stay legible at any stage size. */
export interface Draw {
  /** font size in object px, floored so it stays readable on screen (see `floor` in Desk.tsx) */
  f: (n: number) => number;
  compact: boolean;
  /** entrance has started */
  go: boolean;
  /** on screen and motion allowed */
  live: boolean;
  still: boolean;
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
const HACK = "500+ people at HackNight 25. I head-organised it.";

export const STORY = {
  spec: sel.hook,
  paper: `Published in IEEE Xplore. ${research.patent}.`,
  strip: monitor.subtitle,
  ticket: lnt.hook,
  card: onc.hook,
  badge: HACK,
};

// ── 1. marked-up spec page ─────────────────────────────────
export function SpecFront({ d }: { d: Draw }) {
  const box = (x: number, t: string) => (
    <g key={t}>
      <path d={`M${x + 27} 74V90`} stroke={C.ink} strokeWidth="1.6" strokeDasharray="3 3" />
      <rect x={x} y="90" width="54" height="30" fill={C.white} stroke={C.ink} strokeWidth="1.8" />
      <text x={x + 27} y={109.5} textAnchor="middle" className="font-sans" style={small(d.f(13))} fill={C.ink}>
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
        <div className="font-display" style={big(21, { marginTop: 9 })}>
          Single Enterprise Landscape
        </div>
        <svg viewBox="0 0 180 128" width="180" height="128" className="overflow-visible" style={{ marginTop: d.compact ? 4 : 7 }}>
          <rect x="1" y="42" width="178" height="32" fill={C.mark} stroke={C.ink} strokeWidth="1.8" />
          <text x="90" y="62.5" textAnchor="middle" className="font-sans" style={small(d.f(12.5), { letterSpacing: d.compact ? "-.05em" : 0 })} fill={C.ink}>
            {d.compact ? "1 layer" : "1 governed layer"}
          </text>
          {["ERP", "HR", "CRM"].map((t, i) => box(1 + i * 62, t))}
          {/* red pen */}
          <g fill="none" stroke={C.pen} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
            <path d="M22 37C70 28 150 29 178 44c14 10 4 32-26 38-44 8-128 6-148-8C-10 62 0 43 34 36" />
            <path d="M150 31C146 22 142 17 134 14M150 31l-9-3M150 31l1-10" />
          </g>
          <text x={d.compact ? 0 : 4} y="20" className="font-display" style={big(d.f(17), { fontStyle: "italic", fontWeight: 600 })} fill={C.pen}>
            {d.compact ? "To-be" : "As-is → to-be"}
          </text>
        </svg>
        {!d.compact && (
          <div style={{ marginTop: 10, position: "relative" }}>
            <Greek widths={[100, 92, 97]} />
            <svg className="absolute -left-1 top-0 overflow-visible" width="180" height="22" fill="none" stroke={C.pen} strokeWidth="2.2" strokeLinecap="round">
              <path d="M2 9C50 5 110 12 168 8" />
              <path d="M160 20l6 6 14-18" />
            </svg>
          </div>
        )}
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
  <Back bg={C.ink} fg={C.poster} kicker="The spec" line={STORY.spec} foot={d.compact ? undefined : `${sel.impact[2].detail}.`} size={27} d={d} />
);

// ── 2. IEEE paper with patent stamp ────────────────────────
export function PaperFront({ d }: { d: Draw }) {
  return (
    <>
      <div className="absolute inset-0 rotate-[3.5deg]" style={{ background: C.sheet3, boxShadow: SHADOW }} />
      <div className="absolute inset-0 rotate-[1.6deg]" style={{ background: C.sheet2, boxShadow: "0 1px 3px rgba(0,0,0,.4)" }} />
      <div className="absolute inset-0 overflow-hidden" style={{ background: C.white, color: C.ink, padding: "13px 14px", boxShadow: "0 1px 3px rgba(0,0,0,.45)" }}>
        <div className="flex justify-between font-sans" style={small(d.f(10.5), { borderBottom: `1.5px solid ${C.ink}`, paddingBottom: 5 })}>
          <span>IEEE ICSCSS</span>
          {!d.compact && <span>2025</span>}
        </div>
        <div className="text-center font-display" style={big(d.compact ? 20 : 16.5, { marginTop: 9, lineHeight: 1.1, letterSpacing: "-.015em" })}>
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
        style={{ left: d.compact ? 8 : 20, bottom: d.compact ? 14 : 64, width: d.compact ? 184 : 170, rotate: -13 }}
        initial={d.still ? false : { scale: 2.8, opacity: 0 }}
        animate={d.go ? { scale: 1, opacity: 1 } : undefined}
        transition={{ delay: 2.55, type: "spring", stiffness: 620, damping: 26 }}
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
            background: "rgba(253,252,249,.78)",
          }}
        >
          {!d.compact && <div className="font-sans" style={small(d.f(11), { marginBottom: 3 })}>Now the basis of a</div>}
          <div className="font-sans" style={small(d.compact ? 23 : 21, { letterSpacing: "-.03em", lineHeight: 1 })}>Patent filing</div>
        </div>
      </motion.div>
    </>
  );
}
export const PaperBack = ({ d }: { d: Draw }) => (
  <Back bg={C.pen} fg={C.white} kicker="The paper" line={STORY.paper} foot={d.compact ? "5 signals, one Stress Score." : "HRV, EDA, EEG, SpO₂ and BP fused into one Stress Score."} size={26} d={d} />
);

// ── 3. stress-score monitor strip ──────────────────────────
const STRIP_W = 584;
const STRIP_H = 66;
const TRACE = (() => {
  // calm on the left, stressed on the right: the beat gets faster and taller
  let x = 8;
  let p = `M${x} 40`;
  while (x < STRIP_W - 96) {
    const k = x / STRIP_W;
    const gap = 40 - k * 26;
    const a = 11 + k * 17;
    p += `h${(gap * 0.35).toFixed(1)}q3 -5 6 0h3l2.5 4 4 ${(-a - 4).toFixed(1)} 4.5 ${(a + 9).toFixed(1)} 3 -9h3q4 -7 8 0h${(gap * 0.4).toFixed(1)}`;
    x += gap * 0.75 + 34;
  }
  return p;
})();
const STRIP_TEAR = torn(STRIP_W, STRIP_H, 77, 9, "lr", 6);

export function StripFront({ d }: { d: Draw }) {
  return (
    <div className="absolute inset-0" style={{ filter: "drop-shadow(0 8px 8px rgba(0,0,0,.45))" }}>
      <div
        className="absolute inset-0 overflow-hidden"
        style={{
          clipPath: STRIP_TEAR,
          background: C.ecg,
          backgroundImage:
            `linear-gradient(${C.ecgBold} 1px,transparent 1px),linear-gradient(90deg,${C.ecgBold} 1px,transparent 1px),linear-gradient(${C.ecgFine} 1px,transparent 1px),linear-gradient(90deg,${C.ecgFine} 1px,transparent 1px)`,
          backgroundSize: "33px 33px,33px 33px,6.6px 6.6px,6.6px 6.6px",
        }}
      >
        <svg width={STRIP_W} height={STRIP_H} className="absolute inset-0">
          <path d={TRACE} fill="none" stroke={C.ink} strokeWidth="2.3" strokeLinejoin="round" />
        </svg>
        <div className="absolute" style={{ zIndex: 1, left: 13, top: 0, ...small(d.f(10.5)), background: C.ink, color: C.ecg, padding: "2px 6px 3px" }}>
          {d.compact ? "Stress" : "Stress score"}
        </div>
        <div
          className="absolute bottom-0 right-0 top-0 flex flex-col items-center justify-center"
          style={{ width: 88, background: C.pen, color: C.white }}
        >
          <div className="font-display" style={big(d.compact ? 23 : 24, { letterSpacing: "-.04em", marginRight: 7 })}>0–100</div>
          {!d.compact && <div className="font-sans" style={small(d.f(10.5), { marginTop: 3, marginRight: 7 })}>live, at 1Hz</div>}
        </div>
        {d.live && (
          <motion.div
            className="absolute bottom-0 top-0"
            style={{ left: 0, width: 70, borderRight: `2px solid ${C.pen}`, background: "linear-gradient(90deg,transparent,rgba(217,58,37,.2))" }}
            initial={{ x: -70 }}
            animate={{ x: STRIP_W - 158 }}
            transition={{ duration: 4.2, ease: "linear", repeat: Infinity, repeatDelay: 0.6, delay: 2.4 }}
          />
        )}
      </div>
    </div>
  );
}
export const StripBack = ({ d }: { d: Draw }) => (
  <div className="absolute inset-0" style={{ filter: "drop-shadow(0 8px 8px rgba(0,0,0,.45))" }}>
    <div
      className="absolute inset-0 flex items-center justify-center gap-5"
      style={{ clipPath: STRIP_TEAR, background: C.ink, color: C.ecg }}
    >
      <span className="font-display" style={big(d.compact ? 30 : 25)}>{STORY.strip}.</span>
      {!d.compact && <span className="font-sans" style={small(d.f(11), { color: C.ticket })}>5 sensors fused</span>}
    </div>
  </div>
);

// ── 4. sub-contracting flow ticket ─────────────────────────
export function TicketFront({ d }: { d: Draw }) {
  const notch =
    "radial-gradient(circle 9px at 158px 0,transparent 98%,#000) top/100% 51% no-repeat,radial-gradient(circle 9px at 158px 100%,transparent 98%,#000) bottom/100% 51% no-repeat";
  return (
    <div className="absolute inset-0" style={{ filter: "drop-shadow(0 12px 10px rgba(0,0,0,.5)) drop-shadow(0 1px 1px rgba(0,0,0,.4))" }}>
      <div className="absolute inset-0 text-left" style={{ background: C.ticket, color: C.ink, borderRadius: 7, WebkitMask: notch, mask: notch }}>
        <div className="absolute" style={{ left: 13, top: 11, width: 140 }}>
          <div className="font-sans" style={small(d.f(10.5), { letterSpacing: d.compact ? "-.07em" : "-.02em" })}>Sub-contracting</div>
          <div className="font-display" style={big(d.compact ? 28 : 26, { marginTop: d.compact ? 7 : 8, lineHeight: 0.96 })}>
            Request to closure
          </div>
          <svg width="136" height="14" viewBox="0 0 136 14" style={{ marginTop: d.compact ? 5 : 9 }}>
            <path d="M6 7H130" stroke={C.ink} strokeWidth="2" />
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <circle key={i} cx={6 + i * 24.8} cy="7" r="4.6" fill={i === 5 ? C.ink : C.ticket} stroke={C.ink} strokeWidth="2" />
            ))}
          </svg>
        </div>
        <div className="absolute bottom-3 top-3" style={{ left: 157, borderLeft: `2px dashed ${C.ink}`, opacity: 0.55 }} />
        <div className="absolute inset-y-0 right-0 flex flex-col items-center justify-center" style={{ width: 72 }}>
          <div className="font-display" style={big(34, { letterSpacing: "-.05em" })}>
            40<span style={{ fontSize: 20 }}>%</span>
          </div>
          <div className="text-center" style={{ fontWeight: 600, fontSize: d.f(10.5), lineHeight: 1.05, letterSpacing: "-.04em", marginTop: 2 }}>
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
export function CardFront({ d }: { d: Draw }) {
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
        <div className="font-display" style={big(d.compact ? 21 : 19, { lineHeight: 0.98 })}>
          One card,
          <br />
          five+ wallets
        </div>
        <svg width="20" height="24" viewBox="0 0 20 24" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round">
          <path d="M3 8q3 4 0 8M8 5q5 7 0 14M13 2q7 10 0 20" />
        </svg>
      </div>
      {/* chip */}
      <svg className="absolute" style={{ left: 15, top: 62 }} width="35" height="27" viewBox="0 0 35 27">
        <rect width="35" height="27" rx="5" fill={C.chip} />
        <path d="M0 9h11v9H0M35 9H24v9h11M11 9q6.5-7 13 0v9q-6.5 7-13 0zM17.5 0v5.5M17.5 27v-5.5" fill="none" stroke={C.chipLine} strokeWidth="1.3" />
      </svg>
      <div className="absolute" style={{ right: 15, top: 68, ...small(d.f(11)), letterSpacing: ".06em" }}>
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
            className="flex-1 text-center"
            style={{ background: c, color: C.ink, borderRadius: 99, fontWeight: 600, fontSize: d.f(11.5), lineHeight: 1, padding: "5px 0", letterSpacing: "-.02em" }}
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

// ── 6. hackathon badge (hangs off the lanyard) ─────────────
export function BadgeFront({ d }: { d: Draw }) {
  return (
    <>
    {/* metal clip */}
    <div className="absolute left-1/2 -translate-x-1/2" style={{ top: -10, width: 15, height: 22, borderRadius: 4, background: `linear-gradient(90deg,${C.metalB},${C.metalA} 40%,${C.metalB})`, boxShadow: "0 2px 3px rgba(20,14,4,.4)", zIndex: 1 }} />
    <div className="absolute inset-0 overflow-hidden text-center" style={{ borderRadius: 9, background: C.white, color: C.ink, boxShadow: `${SHADOW}, inset 0 0 0 3px rgba(255,255,255,.9)` }}>
      <div className="absolute inset-x-0 top-0" style={{ height: d.compact ? 92 : 76, background: C.pen }} />
      <div className="absolute left-1/2 -translate-x-1/2" style={{ top: 7, width: 26, height: 6, borderRadius: 9, background: C.ink }} />
      <div className="relative font-display" style={big(d.compact ? 28 : 22, { marginTop: d.compact ? 24 : 24, lineHeight: d.compact ? 0.9 : 0.95, color: C.white })}>
        Hack
        <br />
        {d.compact ? "Night" : "Club VIT"}
      </div>
      <div className="relative" style={d.compact ? big(27, { marginTop: 13 }) : small(d.f(12), { marginTop: 14, lineHeight: 1.1 })}>
        {d.compact ? "’25" : <>Vice<br />President</>}
      </div>
    </div>
    </>
  );
}
export const BadgeBack = ({ d }: { d: Draw }) => (
  <Back bg={C.pen} fg={C.white} line={STORY.badge} size={11.3} d={d} radius={9} pad={10} />
);
