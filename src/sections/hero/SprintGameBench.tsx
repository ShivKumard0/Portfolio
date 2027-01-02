import { memo, useEffect, useRef, useState, type CSSProperties } from "react";
import { animate, motion, useMotionValue, type MotionValue } from "framer-motion";
import { PENCIL } from "./SprintGameBrick";
import { CAST, CROWD, OBJ, SKIN, TONES } from "./SprintGameData";
import type { Layout } from "./SprintGameLayout";

const INK = OBJ.ink;
const SHIRT = TONES.user;

/** How long the crowd takes to change its mind, ms. The number takes exactly as long. */
const STEP = 22;
const TURN = 160;
export const turnTime = (from: number, to: number) => Math.max(0, Math.abs(to - from) - 1) * STEP + TURN;

const HAIR = [
  // Curls, like the user at the table.
  <path key="a" d="M-7.6 -5h0M-4 -8.8h0M1.4 -10h0M6 -7.6h0M8.4 -4h0" stroke="#3A241B" strokeWidth="8.2" strokeLinecap="round" />,
  <path key="b" d="M-10.6 0 C-12 -9 -6 -13.4 1 -12.6 C8 -12.4 11.8 -7 10.4 0 C8.6 -4.4 5 -6.2 0 -6 C-4 -5.6 -8.6 -5 -10.6 0Z" fill="#231712" />,
  <path key="c" d="M-10.4 1 C-11.6 -8 -6.4 -11.8 0 -11.8 C6.4 -11.8 11.6 -8 10.4 1 C9 -3.6 5.4 -5.4 1.6 -7 C-2 -4.6 -8.4 -4.4 -10.4 1Z M-4 -13a4 4 0 1 1 8 0a4 4 0 1 1 -8 0Z" fill="#272F5C" />,
  <path key="d" d="M-10.6 8 C-13 -8 -7 -13 0 -12.8 C7 -13 13 -8 10.6 8 C9 2 9.4 -3 6 -6 C1 -3.4 -6 -4 -8.4 -2 C-9.4 2 -9 5 -10.6 8Z" fill="#4A2C20" />,
];

/** One user, drawn round the middle of the head. The outline alone says how they feel. */
const Head = memo(function Head({ i, up, sink, low, wait, shown, pop }: { i: number; up: boolean; sink: number; low: number; wait: number; shown: boolean; pop: number }) {
  // Five skins and four heads of hair, so no two neighbours are alike.
  const skin = SKIN[CAST[(i * 3) % CAST.length].id];
  const turn = (name: string) => `${name} ${TURN}ms ${name === "transform" ? "cubic-bezier(.34,1.5,.64,1)" : "linear"} ${shown ? wait : pop}ms`;
  const seen = (on: boolean) => ({ opacity: on ? 1 : 0, transition: turn("opacity") });
  const line = { stroke: INK, strokeLinecap: "round" as const, fill: "none" };
  return (
    // They are all there from the start, a little lower in their seats.
    <g style={{ transform: `translateY(${(up ? 0 : sink) + (shown ? 0 : low)}px)`, transition: turn("transform") }}>
      <path className="sg-fade" style={seen(!up)} d="M-10 15 Q-9 9 0 9 Q9 9 10 15Z" fill={SHIRT.edge} />
      <g className="sg-fade" style={seen(up)}>
        <path d="M-10 22.4 V15.5 Q-10 8.6 0 8.6 Q10 8.6 10 15.5 V22.4Z" fill={SHIRT.main} />
        <path d="M-7.6 14 Q-12.8 7 -11.2 -5 M7.6 14 Q12.8 7 11.2 -5" {...line} stroke={SHIRT.main} strokeWidth="3.6" />
        <path d="M-11 -7.4h0M11 -7.4h0" {...line} stroke={skin.b} strokeWidth="5.4" />
      </g>
      <ellipse rx="9.4" ry="10.2" fill={skin.b} />
      <ellipse cx="-3" cy="-1" rx="4.5" ry="6" fill={skin.l} opacity=".5" />
      {HAIR[(i * 5 + (i >> 2)) % HAIR.length]}
      <path d="M-3.6 .4h0M3.6 .4h0" {...line} strokeWidth="3.2" />
      <g className="sg-fade" style={seen(up)}>
        <path d="M-4.8 3.4 H4.8 C4.6 9 -4.6 9 -4.8 3.4Z" fill="#4A1512" />
        <path d="M-4.2 3.5 H4.2 L3.8 5.2 H-3.8Z" fill="#fff" />
      </g>
      <path className="sg-fade" d="M-3.6 7 Q0 3.8 3.6 7M-6.4 -1.9 L-2.6 -3.9M6.4 -1.9 L2.6 -3.9" {...line} strokeWidth="1.7" style={seen(!up)} />
    </g>
  );
});

export type Leap = { x: MotionValue<number>; y: MotionValue<number> };

/** Twenty users on a bench. The happy ones fill it from the left, so they are the bar. */
export const Bench = memo(function Bench({ L, happy, shown, leaps }: { L: Layout; happy: number; shown: boolean; leaps: Leap[] }) {
  const before = useRef(happy);
  const from = before.current;
  useEffect(() => {
    before.current = happy;
  }, [happy]);
  const { bench: b, rowH } = L;
  return (
    <svg className="pointer-events-none absolute inset-0 z-[22] h-full w-full overflow-visible" aria-hidden>
      <defs>
        <linearGradient id="sg-recess" x2="0" y2="1">
          <stop offset="0" stopColor="#2E1B0F" /><stop offset=".4" stopColor={OBJ.box} />
        </linearGradient>
        <linearGradient id="sg-rail" x2="0" y2="1">
          <stop offset="0" stopColor="#C6955A" /><stop offset="1" stopColor="#7E5527" />
        </linearGradient>
      </defs>
      <rect x={b.x} y={b.y} width={b.w} height={b.h} rx="10" fill="url(#sg-recess)" />
      {Array.from({ length: b.rows }, (_, row) => {
        const railY = b.y + (row + 1) * rowH - b.rail;
        const seats = L.crowd.map((c, i) => ({ ...c, i })).filter((c) => c.row === row);
        return (
          <g key={row}>
            {/* Whoever will stand at the back is drawn first. */}
            {[...seats.filter((c) => c.back), ...seats.filter((c) => !c.back)].map(({ i, x, y }) => (
              <motion.g key={i} style={{ x: leaps[i].x, y: leaps[i].y }}>
                <g transform={`translate(${x} ${y}) scale(${b.scale})`}>
                  <Head
                    i={i}
                    up={i < happy}
                    sink={b.sink / b.scale}
                    low={L.wide ? 5 : 0}
                    wait={Math.max(0, happy > from ? i - from : from - 1 - i) * STEP}
                    shown={shown}
                    pop={i * 12}
                  />
                </g>
              </motion.g>
            ))}
            <rect x={b.x} y={railY} width={b.w} height={b.rail} rx={row === b.rows - 1 ? 5 : 2} fill="url(#sg-rail)" />
            <rect x={b.x + 3} y={railY} width={b.w - 6} height="2" rx="1" fill="#F0CF9C" />
          </g>
        );
      })}
    </svg>
  );
});

/** The one big number. Pencil while you are trying something, ink once it is decided. */
export function Sign({ L, value, pencil, time, words, settle, bounce }: { L: Layout; value: number; pencil: boolean; time: number; words: string; settle: boolean; bounce: number }) {
  const { sign } = L;
  const digits = useRef<HTMLSpanElement>(null);
  const shown = useMotionValue(value);
  const [first] = useState(value);
  const hop = useMotionValue(0);
  const still = !settle;
  useEffect(() => {
    const from = shown.get();
    if (from === value) return;
    const write = (n: number) => digits.current && (digits.current.textContent = `${Math.round(n)}%`);
    if (still) {
      shown.set(value);
      write(value);
      return;
    }
    const roll = animate(shown, value, {
      duration: time / 1000,
      ease: "linear",
      onUpdate: write,
      onComplete: () => {
        write(value);
        if (time > 80) animate(hop, value > from ? [0, -4, 0] : [0, 3, 0], { duration: 0.22 });
      },
    });
    return () => roll.stop();
  }, [value, time, still, shown, hop]);
  useEffect(() => {
    if (bounce) animate(hop, [0, -12, 0, -4, 0], { duration: 0.55, times: [0, 0.3, 0.6, 0.8, 1] });
  }, [bounce, hop]);
  return (
    <motion.div
      className="absolute z-[2]"
      style={{ left: sign.x, top: sign.y, width: sign.w, height: sign.h, y: hop, color: OBJ.ink }}
      role="meter"
      aria-label="Happy users"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={value}
      aria-valuetext={`${value} percent. ${words}`.trim()}
    >
      {[0.2, 0.8].map((at) => (
        <span key={at} className="absolute bottom-0 h-3 w-[18px] rounded-b-[3px]" style={{ left: `calc(${at * 100}% - 9px)`, background: "#8A5F31", boxShadow: "0 6px 6px -3px rgba(60,35,10,.45)" }} />
      ))}
      <div
        className="absolute inset-x-0 flex flex-col items-center justify-center rounded-[4px] text-center"
        style={{
          top: L.wide ? 6 : 0, bottom: 7, background: `linear-gradient(170deg, #FFFDF6, ${OBJ.paper} 60%, #F3E9D5)`,
          // A pad: the next sheets show under this one.
          boxShadow: `inset 0 -4px 0 ${TONES.user.edge}, 0 2.5px 0 -1px #E6DAC2, 0 5px 0 -2px #CDBFA4, 0 9px 7px -3px rgba(60,35,10,.5)`, paddingBottom: L.wide ? 7 : 5,
        }}
      >
        {/* Near the corners, clear of the widest number there is, and of the flag. */}
        {L.wide && [8, sign.w - 24].map((left) => (
          <svg key={left} viewBox="0 0 16 22" width="16" height="22" className="absolute -top-[9px]" style={{ left }} aria-hidden>
            <circle cx="8" cy="17" r="3.6" fill="#3A2716" />
            <path d="M4 16C2 -1 14 -1 11 17" fill="none" stroke="url(#sg-brass)" strokeWidth="3" />
          </svg>
        ))}
        <span
          ref={digits}
          className="sg-ink block font-display font-extrabold"
          style={{ fontSize: sign.size, lineHeight: 0.74, paddingTop: sign.size * 0.03, fontVariantNumeric: "tabular-nums", letterSpacing: "-0.03em", color: pencil ? PENCIL : INK }}
        >
          {first}%
        </span>
        <span className={`leading-none ${L.wide ? "mt-1.5 text-[16px]" : "mt-1 text-[14px]"}`}>happy users</span>
        {L.wide && <span className="sg-fade mt-1 h-[15px] whitespace-nowrap text-[15px] font-semibold leading-none" style={{ opacity: words ? 1 : 0 }}>{words}</span>}
      </div>
    </motion.div>
  );
}

/** Planted on the sign. On a narrow board there is no room above that, so it stands behind the crowd. */
export function Flag({ L, empty }: { L: Layout; empty: boolean }) {
  return (
    <svg viewBox="0 0 60 60" className="block overflow-visible" style={{ width: 48, height: 48 }} aria-hidden>
      <path d={`M6 ${L.wide ? 62 : 106} V6`} stroke={INK} strokeWidth="4" strokeLinecap="round" />
      <path d="M8 7 C22 0 34 16 54 8 V32 C34 40 22 24 8 31Z" fill={OBJ.paper} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      <text x="31" y="26" textAnchor="middle" fontSize="18" fontWeight="700" fill={INK}>{empty ? "v0.0" : "v1.0"}</text>
    </svg>
  );
}

/** What the crash is doing behind your back. */
export function Fire() {
  return (
    <div className="relative h-full w-full">
      <Flame style={{ left: 0, width: "40%", height: "70%" }} />
      <Flame style={{ right: 0, width: "36%", height: "60%" }} />
      <Flame style={{ left: "24%", width: "52%", height: "100%" }} />
    </div>
  );
}

function Flame({ style }: { style: CSSProperties }) {
  return (
    <svg viewBox="0 0 40 52" className="absolute bottom-0 overflow-visible" style={style} aria-hidden>
      <path className="sg-flame" d="M20 2 C22 14 36 18 36 34 C36 46 28 52 20 52 C12 52 4 46 4 35 C4 26 10 24 11 16 C16 18 18 10 20 2Z" fill={OBJ.flame} stroke={INK} strokeWidth="2.5" />
      <path className="sg-flame" d="M20 26 C22 32 28 34 28 42 C28 48 24 51 20 51 C16 51 12 48 12 42 C12 37 18 34 20 26Z" fill={TONES.sales.main} />
    </svg>
  );
}
