import { memo, useLayoutEffect, useRef } from "react";
import type { MotionValue } from "framer-motion";
import { Hand } from "./SprintGameCast";
import { CAPACITY, CAST, LOOM, OBJ, TONES, type Who } from "./SprintGameData";
import type { Layout } from "./SprintGameLayout";

// The table and what stands on it: planks, tray, name cards, desk bell, paper cups, and the arm that reaches over it all.

/** The same numbers every time, so the grain is never drawn twice in two ways. */
function dice(seed: number) {
  return () => {
    seed = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    seed = (seed + Math.imul(seed ^ (seed >>> 7), 61 | seed)) ^ seed;
    return ((seed ^ (seed >>> 14)) >>> 0) / 4294967296;
  };
}

/** Lines along the wood, each bent a little and some of them short. */
function grain(x: number, y: number, w: number, h: number, lines: number, seed: number) {
  const r = dice(seed);
  let d = "";
  for (let i = 0; i < lines; i++) {
    const at = y + (h * (i + 0.2 + r() * 0.6)) / lines;
    const [a, b] = [(r() - 0.5) * 7, (r() - 0.5) * 7];
    const from = x + (r() < 0.35 ? r() * w * 0.5 : 0), to = x + w - (r() < 0.35 ? r() * w * 0.4 : 0), run = to - from;
    d += `M${[from, at].map(Math.round)}C${[from + run * 0.3, at + a, from + run * 0.6, at + b, to, at + (r() - 0.5) * 3].map((n) => n.toFixed(1))}`;
  }
  return d;
}

const Knot = ({ x, y, s }: { x: number; y: number; s: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`} fill="none" stroke="#A9793F" opacity=".7">
    <ellipse rx="9" ry="3.4" fill="#B98648" />
    <ellipse rx="16" ry="6.4" />
    <ellipse rx="25" ry="9.4" opacity=".7" />
    <ellipse rx="38" ry="12.6" opacity=".4" />
  </g>
);

const PLANKS = [["#FFE9C4", 0.16], ["#C98F4C", 0.12], ["#F6D9A9", 0.14], ["#B98648", 0.1]] as const;

export const Desk = memo(function Desk({ L }: { L: Layout }) {
  const { W, H, wide, tableTop } = L;
  const h = H - tableTop, lip = wide ? 12 : 7, planks = wide ? 3 : 4, each = (h - lip) / planks;
  const joints = Array.from({ length: planks - 1 }, (_, i) => (i + 1) * each);
  return (
    <div
      className={`pointer-events-none absolute inset-x-0 overflow-hidden ${wide ? "rounded-[18px]" : "rounded-[14px]"}`}
      style={{ top: tableTop, height: h, background: "linear-gradient(#EFD3A8, #E6C698 12%, #D9B47F)", boxShadow: "0 18px 30px -16px rgba(30,15,0,.6)" }}
      aria-hidden
    >
      <svg className="absolute inset-0" width={W} height={h}>
        {PLANKS.slice(0, planks).map(([c, o], i) => <rect key={c} y={i * each} width={W} height={each} fill={c} opacity={o} />)}
        <path d={PLANKS.slice(0, planks).map((_, i) => grain(0, i * each + 3, W, each - 6, Math.round(each / 8), 31 + i * 17)).join("")} stroke="#B98A52" strokeWidth=".9" fill="none" opacity=".42" />
        <path d={joints.map((y) => `M0 ${y}H${W}`).join("")} stroke="#8F632F" strokeWidth="1.4" opacity=".75" />
        <path d={joints.map((y) => `M0 ${y + 1.4}H${W}`).join("")} stroke="#FFEFD0" opacity=".8" />
        {wide ? <><Knot x={430} y={each * 0.97 - 20} s={0.8} /><Knot x={742} y={each * 1.5} s={0.7} /></> : <Knot x={300} y={each * 0.6} s={0.5} />}
        <path d={`M0 1.2H${W}`} stroke="#FFF3DA" strokeWidth="2.4" />
        <rect y={h - lip} width={W} height={lip} fill="url(#sg-rail)" />
        <path d={`M0 ${h - lip}H${W}`} stroke="#F4D9AE" strokeWidth="1.2" opacity=".8" />
      </svg>
    </div>
  );
});

const CORNERS = [[0, 0], [1, 0], [0, 1], [1, 1]];

/** The sprint: a wooden tray with brass corners and eight places. `warn`: these are all that is left. */
export const Tray = memo(function Tray({ L, used, over, warn }: { L: Layout; used: number; over: boolean; warn: boolean }) {
  const { x, y, w, h } = L.tray;
  const size = L.wide ? 1 : 0.7, r = L.u * 0.235, cy = h / 2;
  const holes = Array.from({ length: CAPACITY }, (_, i) => 4 + (i + 0.5) * L.u);
  return (
    <div
      className="pointer-events-none absolute rounded-[12px]"
      style={{
        left: x - 3, top: y - 3, width: w + 6, height: h + 6, background: "linear-gradient(#2E1B0F, #523420 22%, #674429)",
        boxShadow: `inset 0 0 0 3px ${over ? OBJ.paper : "#3A2415"}, inset 0 9px 10px rgba(0,0,0,.45), 0 0 0 1.5px #A97A2C, 0 2px 0 1.5px rgba(255,255,255,.4)`,
      }}
      aria-hidden
    >
      <svg className="absolute left-[3px] top-[3px] overflow-visible" width={w} height={h}>
        <path d={grain(6, 10, w - 12, h - 16, 9, 5)} stroke="#2E1B0F" strokeWidth=".9" fill="none" opacity=".5" />
        {CORNERS.map(([a, b]) => (
          <path
            key={`${a}${b}`} transform={`translate(${a * (w + 10) - 5} ${b * (h + 10) - 5}) scale(${(a ? -1 : 1) * size} ${(b ? -1 : 1) * size})`}
            d="M0 22V11Q0 0 11 0H22V5H12Q5 5 5 12V22Z" fill="url(#sg-brass)" stroke="#7A5214" strokeWidth=".8"
          />
        ))}
        {/* Eight holes, drilled in one go: the dark, the bottom, and the light on the lower edge. */}
        <path d={holes.map((cx) => `M${cx} ${cy}h0`).join("")} stroke="#2B190D" strokeWidth={r * 2} strokeLinecap="round" />
        <path d={holes.map((cx) => `M${cx} ${cy + 1.5}h0`).join("")} stroke="#3E2716" strokeWidth={r * 2 - 4} strokeLinecap="round" />
        <path d={holes.map((cx) => `M${cx - r * 0.86} ${cy + r * 0.5}A${r} ${r} 0 0 0 ${cx + r * 0.86} ${cy + r * 0.5}`).join("")} stroke="#A97A4C" strokeWidth="1.6" fill="none" />
        {holes.map((cx, i) => (
          <circle key={i} className="sg-fade" cx={cx} cy={cy} r={r + 1.5} fill="none" stroke={TONES.ceo.main} strokeWidth="3" style={{ opacity: warn && i >= used ? 1 : 0 }} />
        ))}
      </svg>
    </div>
  );
});

/** Who is who: paper cards, folded to stand. */
export const NameCards = memo(function NameCards({ L }: { L: Layout }) {
  const { wide } = L;
  const w = wide ? 64 : 48, h = wide ? 25 : 19;
  return (
    <div className="pointer-events-none absolute left-0 z-[25]" style={{ top: L.tableTop - (wide ? 12 : 9) }} aria-hidden>
      {CAST.map((m, i) => (
        <span key={m.id} className="absolute top-0 text-center text-[14px] font-semibold leading-none" style={{ left: L.slot * (i + 0.5) - w / 2, width: w, height: h, color: OBJ.ink, paddingTop: wide ? 5 : 1.5 }}>
          <svg className="absolute inset-0 -z-10 overflow-visible" width={w} height={h}>
            <path d={`M3 ${h - 2}H${w - 3}L${w + 3} ${h + 4}H1Z`} fill="#3C230A" opacity=".35" />
            <path d={`M2 0H${w - 2}L${w + 1} ${h}H-1Z`} fill="url(#sg-paper)" />
            <path d={`M-.6 ${h - (wide ? 3.4 : 2)}H${w + 0.6}L${w + 1} ${h}H-1Z`} fill={TONES[m.id].main} />
          </svg>
          {m.plate}
        </span>
      ))}
    </div>
  );
});

/** Sales rings it for every deal. `rung` changes when there is one. */
export const Bell = memo(function Bell({ L, rung }: { L: Layout; rung: number }) {
  if (!L.bell) return null;
  const { x, y, s } = L.bell;
  return (
    <svg className="pointer-events-none absolute inset-0 h-full w-full overflow-visible" aria-hidden>
      <g transform={`translate(${x} ${y}) scale(${s})`}>
        <ellipse cy="2" rx="21" ry="4.5" fill="#3C230A" opacity=".4" />
        <path d="M-18 0C-18 -24 18 -24 18 0Z" fill="url(#sg-brass)" />
        <path d="M-12 -4C-11 -14 -5 -17 0 -17.6" stroke="#FFF7D8" strokeWidth="2.6" fill="none" strokeLinecap="round" />
        <rect x="-20" y="-2" width="40" height="5" rx="2" fill={OBJ.box} />
        <circle cy="-23" r="3.6" fill="url(#sg-brass)" />
        {rung > 0 && <path key={rung} className="sg-strike" d="M-24 -14C-28 -9 -28 -3 -25 1M24 -14C28 -9 28 -3 25 1" stroke={OBJ.ink} strokeWidth="2.4" fill="none" strokeLinecap="round" />}
      </g>
    </svg>
  );
});

/** How late the team will be here tonight, in paper cups. The ring of an older one stays on the table. */
export const Cups = memo(function Cups({ L, count, shown }: { L: Layout; count: number; shown: boolean }) {
  const { x, y, s } = L.cups;
  // The one that was there from the start never drops in. Any that has been away does.
  const away = useRef(new Set<number>());
  for (let i = count; i < 4; i++) away.current.add(i);
  return (
    <svg className="sg-fade pointer-events-none absolute inset-0 z-[1] h-full w-full overflow-visible" style={{ opacity: shown ? 1 : 0 }} aria-hidden>
      <g transform={`translate(${x} ${y}) scale(${s})`}>
        <ellipse cx="-2" cy="-1" rx="19" ry="5.4" fill="none" stroke={OBJ.woodEdge} strokeWidth="2" strokeDasharray="46 5 20 6" opacity=".55" />
        <ellipse className="sg-fade" cx="6" rx="27" ry="6" fill="#4A2A0C" style={{ opacity: count ? 0.3 : 0 }} />
        {[0, 1, 2, 3].map((i) => (
          <g key={i} className={`sg-cup ${i < count ? "sg-on" : ""} ${away.current.has(i) ? "sg-new" : ""}`}>
            <g transform={`translate(${i % 2 ? 1 : -0.7} ${-i * 10}) scale(1.5)`}>
              <path d="M-12 -25L-9 1C-5 3 5 3 9 1L12 -25Z" fill="url(#sg-cup)" />
              <path d="M-11.3 -19L-9.9 -6C-4 -4 4 -4 9.9 -6L11.3 -19C5 -17 -5 -17 -11.3 -19Z" fill={LOOM.indigo} />
              <path d={[-6.6, 0, 6.6].map((q) => `M${q} -16l2.8 4.3-2.8 4.3-2.8-4.3Z`).join("")} fill={LOOM.turmeric} />
              <ellipse cy="-25" rx="12.6" ry="3.2" fill="#FFFDF7" stroke="#CDBEA6" strokeWidth=".7" />
              <ellipse cy="-25" rx="9.8" ry="2.1" fill="#6B3F22" />
            </g>
          </g>
        ))}
      </g>
    </svg>
  );
});

const Bug = () => (
  <>
    <path d="M-5 -4L-8 -10M0 -5V-11M5 -4L8 -10M-5 4L-8 10M0 5V11M5 4L8 10M-11 -2Q-15 -3 -16 -7M-11 2Q-15 3 -16 7" stroke={OBJ.ink} strokeWidth="1.7" fill="none" strokeLinecap="round" />
    <ellipse cx="1" cy="2" rx="10" ry="7.4" fill="#3C230A" opacity=".3" />
    <circle cx="-9" r="4" fill={OBJ.ink} />
    <ellipse rx="9" ry="7" fill="#A5231F" stroke="#4A1512" strokeWidth="1.2" />
    <path d="M-8 0H9" stroke="#4A1512" strokeWidth="1.3" fill="none" />
    <path d="M-2.5 -3.6h0M-2.5 3.6h0M4 -3h0M4 3h0" stroke={OBJ.ink} strokeWidth="3" strokeLinecap="round" />
    <path d="M-5 -3.6Q-2 -5.8 2 -5.4" stroke="#F2A08C" strokeWidth="1.5" fill="none" strokeLinecap="round" />
  </>
);

/** What comes out of scary code when loud things are built on top of it. Fix the code, and they run. */
export const Bugs = memo(function Bugs({ L, count }: { L: Layout; count: number }) {
  const { tray, wide, sign, W } = L;
  const right = tray.x + tray.w, size = wide ? 1.05 : 0.8;
  // On a wide table they come out from under the pad.
  const from = wide ? sign.x + 24 : W - 14;
  return (
    <svg className="pointer-events-none absolute inset-0 z-[1] h-full w-full overflow-visible" aria-hidden>
      {[[34, 15, 6], [84, 18, -8], [130, 14, 4]].map(([x, y, turn], i) => (
        <g key={i} transform={`translate(${right - x * size} ${tray.y - y * size}) scale(${size})`}>
          <g className={`sg-bug ${i < count ? "sg-on" : ""}`} style={{ ["--sg-from" as string]: `${(from - right) / size + x}px`, transitionDelay: i < count ? `${i * 0.12}s` : undefined }}>
            <g transform={`rotate(${turn})`}><Bug /></g>
          </g>
        </g>
      ))}
    </svg>
  );
});

/** Where an arm comes out of its owner. The name card stands in front of it. */
export const shoulder = (who: Who, L: Layout) => ({
  x: L.slot * (CAST.findIndex((m) => m.id === who) + 0.5) + 43 * L.sc,
  y: L.tableTop - 19 * L.sc,
});

/** From one round end to another. */
function limb(ax: number, ay: number, ra: number, bx: number, by: number, rb: number) {
  const d = Math.hypot(bx - ax, by - ay) || 1, px = -(by - ay) / d, py = (bx - ax) / d;
  const at = (x: number, y: number, r: number) => `${(x + px * r).toFixed(1)} ${(y + py * r).toFixed(1)}`;
  return `M${at(ax, ay, ra)}L${at(bx, by, rb)}A${rb} ${rb} 0 0 0 ${at(bx, by, -rb)}L${at(ax, ay, -ra)}A${ra} ${ra} 0 0 0 ${at(ax, ay, ra)}Z`;
}

/** Somebody's reach: shoulder, elbow, wrist, and an open hand with its fingertips at `x` `y`. */
export function LongArm({ who, L, x, y }: { who: Who; L: Layout; x: MotionValue<number>; y: MotionValue<number> }) {
  const thick = 27 * Math.max(L.sc / 0.911, 0.56), s = thick / 21;
  const { x: sx, y: sy } = shoulder(who, L);
  const body = useRef<SVGGElement>(null);
  const hand = useRef<SVGGElement>(null);
  useLayoutEffect(() => {
    const [r1, r2, r3] = [thick * 0.56, thick * 0.5, thick * 0.42];
    const draw = () => {
      const tx = x.get(), ty = y.get(), far = Math.hypot(tx - sx, ty - sy) || 1;
      // The hand turns from the way the arm goes to straight at the brick.
      let ux = ((tx - sx) / far) * 0.6, uy = ((ty - sy) / far) * 0.6 + 0.5;
      const one = Math.hypot(ux, uy) || 1;
      ux /= one;
      uy /= one;
      const back = 30 * s + r3 * 0.5;
      const wx = tx - ux * back, wy = ty - uy * back;
      const len = Math.hypot(wx - sx, wy - sy) || 1;
      const [ax, ay] = [(wx - sx) / len, (wy - sy) / len], [nx, ny] = [ay, -ax];
      const out = Math.min(len * 0.22, thick * 1.5);
      const ex = (sx + wx) / 2 + nx * out, ey = (sy + wy) / 2 + ny * out;
      const d = limb(sx, sy, r1, ex, ey, r2) + limb(ex, ey, r2, wx, wy, r3);
      /** Across the arm at the elbow, and along it. */
      const near = (q: number, k: number) => `${(ex + nx * q * r2 + ax * k * thick).toFixed(1)} ${(ey + ny * q * r2 + ay * k * thick).toFixed(1)}`;
      const folds = [-0.34, 0, 0.34].map((k) => `M${near(-0.98, k * 0.7)}Q${near(-0.4, k * 0.9)} ${near(0.25, k * 1.5)}`).join("");
      const side = (q: number) => `M${sx + nx * q * r1} ${sy + ny * q * r1}L${ex + nx * q * r2} ${ey + ny * q * r2}L${wx + nx * q * r3} ${wy + ny * q * r3}`;
      [d, d, d, side(0.56), side(-0.5), folds].forEach((v, i) => body.current!.children[i].setAttribute("d", v));
      hand.current!.setAttribute("transform", `translate(${tx - ux * 17 * s} ${ty - uy * 17 * s}) rotate(${(Math.atan2(uy, ux) * 180) / Math.PI + 90}) scale(${s})`);
    };
    draw();
    const stop = [x, y].map((v) => v.on("change", draw));
    return () => stop.forEach((off) => off());
  }, [x, y, sx, sy, s, thick]);
  const ceo = who === "ceo", t = TONES[who];
  const edge = ceo ? "#141B36" : t.edge;
  return (
    <svg className="sg-arm pointer-events-none absolute inset-0 z-[24] h-full w-full overflow-visible" aria-hidden>
      <g ref={hand}>
        <ellipse cx="3" cy="2" rx="11" ry="15" fill="#3C230A" opacity=".26" />
        <Hand who={who} how="open" />
        <rect x="-10.4" y="9" width="20.8" height="12" rx="3" fill={ceo ? OBJ.paper : t.light} stroke={edge} strokeWidth="1.2" />
      </g>
      <g ref={body} fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path transform="translate(3 9)" fill="#3C230A" opacity=".24" />
        <path fill={edge} stroke={edge} strokeWidth="2.6" />
        <path fill={ceo ? "#2B3868" : t.main} />
        <path stroke={edge} strokeWidth={thick * 0.34} opacity=".3" />
        <path stroke={ceo ? "#6375AE" : t.light} strokeWidth={thick * 0.2} opacity=".55" />
        <path stroke={edge} strokeWidth="1.7" opacity=".8" />
      </g>
    </svg>
  );
}
