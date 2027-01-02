/**
 * Praxis in miniature: a tabletop model of four shops and three warehouses, roofs off.
 * Every shop is stocked, but every lorry came the long way round. Swap two and the bill drops, or let the
 * button work out the cheapest plan.
 * The plan (React state) is the truth. The lorries catch up with it, so any tap is safe mid-drive.
 */
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DYE } from "../../ui/weave";
import { Ikat, Lead, glide, usePieceHeight, useStage } from "./kit";
import { LEAN, Lorry } from "./Lorry";
import { useLoop, usePiece } from "./usePiece";
import { CHEAPEST, HOUSES, HOUSE_NAME, LORRIES, SHOPS, START, cheapest, cost, houseOf, isNear, lorryAt, swap, total } from "./yardPlan";
import type { House, LorryId, Plan, Shop } from "./yardPlan";
import { HOP, drive, homeX, narrow, planner, route, smooth, wide } from "./yardRoute";
import type { Geo, Route, Runs } from "./yardRoute";

const DYES: Record<House, string> = { W: DYE.lac, S: DYE.turmeric, E: DYE.leaf };
/** Green needs a lighter cut to stand off the road. */
const TRAIL: Record<House, string> = { ...DYES, E: "#35c690" };
/** The lorries drive this much faster than their timings say. */
const PACE = 1.3;
const SHUTTER_MS = 350;
/** The opening: trails draw one after another from warehouse to shop. */
const DRAW = { gap: 80, ms: 760 };
/** ms into the drawing of the trails where it stands until its turn comes: they are begun, never missing. */
const BEGUN = 420;
/** The ground carries on past the drawing, so a wider stage has no empty bars. */
const PAST = 300;

/* ── things that never move ────────────────────────────────── */

const WALL = { top: "#ffffff", face: "#e6e9f5", end: "#c3cae6" };
const SHADE = "rgb(27 33 96 / .12)";

function Tree({ x, y, k = 1 }: { x: number; y: number; k?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${k})`}>
      <ellipse cx="9" cy="3" rx="17" ry="7" fill={SHADE} />
      <rect x="-2" y="-14" width="4" height="15" fill="#7a85bd" />
      <path d="M0 -50C12 -46 16 -34 15 -25C14 -14 6 -11 0 -11C-6 -11 -14 -14 -15 -25C-16 -34 -12 -46 0 -50Z" fill="#a4afdc" />
      <path d="M0 -50C12 -46 16 -34 15 -25C14 -14 6 -11 0 -11C8 -20 8 -38 0 -50Z" fill="#8591c9" />
    </g>
  );
}

function Bale({ id, g }: { id: House; g: Geo }) {
  const { w, h, top } = g.shelf;
  return (
    <g id={`yd-bale-${id}`}>
      <rect x={-w / 2} y={-h - top} width={w} height={top + 0.5} fill={DYES[id]} />
      <rect x={-w / 2} y={-h - top} width={w} height={top + 0.5} fill="#fff" opacity=".38" />
      <rect x={-w / 2} y={-h} width={w} height={h} fill={`url(#yd-ikat-${id})`} />
      <path d={`M${-w / 2} ${-h - top}H${w / 2}V0H${-w / 2}ZM${-w / 2} ${-h}H${w / 2}`} fill="none" stroke={DYE.indigo} strokeOpacity=".55" strokeWidth={w > 16 ? 1.1 : 0.9} />
    </g>
  );
}

const slot = (g: Geo, s: number, n: number): [number, number] => [
  g.shop.x[s] + ((n % 5) - 2) * g.shelf.step,
  g.shelf.y[n < 5 ? 1 : 0],
];

const Ground = memo(function Ground({ g }: { g: Geo }) {
  const { shop: p, house: h } = g;
  const big = g.W > 400;
  const across = g.W + PAST * 2;
  return (
    <>
      <g transform={`translate(${-PAST} 0)`}>
        <rect y={-PAST} width={across} height={g.H + PAST} fill="#dde4f6" />
        <rect y={g.H - g.edge} width={across} height={g.edge} fill="#b9c3e4" />
        <rect y={p.front} width={across} height={g.pave - p.front} fill={DYE.cotton} />
        <rect y={g.pave} width={across} height={2.5} fill="#b9c3e4" />
        <rect y={g.pave + 2.5} width={across} height={g.road - g.pave - 2.5} fill="#39407f" />
        <rect y={g.pave + 2.5} width={across} height={g.bay - g.pave - 2.5} fill="#4a5296" />
        <path d={`M0 ${g.bay}H${across}`} stroke={DYE.cotton} strokeWidth="1.4" opacity=".55" />
        <path d={`M0 ${(g.bay + g.road) / 2}H${across}`} stroke={DYE.cotton} strokeWidth="2" strokeDasharray={big ? "13 11" : "9 8"} opacity=".7" />
        <path d={`M0 ${g.road}H${across}`} stroke={DYE.cotton} strokeWidth="2.5" />
      </g>
      {/* lay-by marks, one in front of each shop */}
      {p.x.map((x) => {
        const half = big ? 44 : 34;
        const y0 = g.pave + 5;
        return <path key={x} d={`M${x - half} ${g.bay - 3}V${y0}H${x + half}V${g.bay - 3}`} fill="none" stroke={DYE.cotton} strokeWidth="1.4" opacity=".5" />;
      })}

      {h.x.map((x, i) => {
        const l = x - h.w / 2;
        const gate = h.gate / 2;
        const [bw, bh] = h.bale;
        const cols = 1;
        return (
          <g key={x}>
            <path d={`M${l + h.w} ${h.top + 12}h${big ? 7 : 4}V${h.end + 7}H${l + 10}V${h.end}H${l + h.w}Z`} fill={SHADE} />
            <rect x={x - gate} y={g.road} width={h.gate} height={h.base - g.road + 1} fill="#c9d2ec" />
            <rect x={l} y={h.top} width={h.w} height={h.end - h.top} fill="#c9d2ec" />
            {/* back wall, open at the gate */}
            {[l, x + gate].map((bx) => (
              <g key={bx}>
                <rect x={bx} y={h.top} width={h.w / 2 - gate} height={h.base - h.top} fill={WALL.face} />
                <rect x={bx} y={h.top - 1} width={h.w / 2 - gate} height={big ? 5 : 4} fill={WALL.top} />
              </g>
            ))}
            <path d={`M${x - gate} ${h.base}V${h.top + 4}M${x + gate} ${h.base}V${h.top + 4}`} stroke={WALL.end} strokeWidth={big ? 3 : 2} />
            {/* parking bays */}
            {(i === 1 ? [-g.apart, g.apart] : [0]).map((o) => (
              <rect key={o} x={x + o - 17 * g.lorry} y={h.base - 16 * g.lorry} width={34 * g.lorry} height={h.front - h.base + 16 * g.lorry} fill="none" stroke="#fff" strokeWidth="1.6" strokeDasharray="5 4" />
            ))}
            {/* stock against the back wall */}
            {[-1, 1].flatMap((side) =>
              Array.from({ length: cols * 3 }, (_, n) => {
                const room = h.w / 2 - gate - h.wall;
                const cx = x + side * (gate + (room * ((n % cols) + 0.5)) / cols);
                const y = h.base + (big ? 10 : 8) - Math.floor(n / cols) * bh;
                return (
                  <use key={`${side}${n}`} href={`#yd-bale-${HOUSES[i]}`} transform={`translate(${cx} ${y}) scale(${bw / g.shelf.w} ${bh / g.shelf.h})`} />
                );
              })
            )}
          </g>
        );
      })}

      {p.x.map((x) => {
        const l = x - p.w / 2;
        const inner = p.w - p.wall * 2;
        const deep = p.front - p.base;
        return (
          <g key={x}>
            <path d={`M${l + p.w} ${p.top + 14}h${big ? 7 : 4}V${p.front + 7}H${l + 12}V${p.front}h${p.w - 12}Z`} fill={SHADE} />
            <rect x={l} y={p.top} width={p.w} height={p.front - p.top} fill="#4b528f" />
            <rect x={l} y={p.base} width={p.w} height={deep} fill="#3d4480" />
          </g>
        );
      })}
    </>
  );
});

/** Shelves, walls and signboards: drawn over the lit interior. */
const Fittings = memo(function Fittings({ g }: { g: Geo }) {
  const { shop: p, shelf } = g;
  const big = g.W > 400;
  return (
    <>
      {p.x.map((x) => {
        const l = x - p.w / 2;
        const deep = p.front - p.base;
        return (
          <g key={x}>
            {shelf.y.map((y) => (
              <g key={y}>
                <rect x={l + p.wall} y={y} width={p.w - p.wall * 2} height={big ? 2.5 : 2} fill="#e0ab67" />
                <rect x={l + p.wall} y={y + (big ? 2.5 : 2)} width={p.w - p.wall * 2} height={big ? 4 : 3} fill="#9c6029" />
              </g>
            ))}
            {/* counter */}
            <g transform={`translate(${l + p.w - p.wall - (big ? 44 : 27)} ${p.base + (big ? 3 : 1)}) scale(${big ? 0.7 : 0.44})`}>
              <path d="M6 40H70V34H56Z" fill={SHADE} />
              <rect width="54" height="14" fill="#e0ab67" />
              <rect y="14" width="54" height="25" fill="#b9783a" />
              <path d="M0 14.8H54M18 16V39M36 16V39" stroke="#9c6029" strokeWidth="1.6" />
            </g>
            {[l, l + p.w - p.wall].map((wx) => (
              <g key={wx}>
                <rect x={wx} y={p.top} width={p.wall} height={deep + 0.5} fill={WALL.top} />
                <rect x={wx} y={p.top + deep} width={p.wall} height={p.base - p.top} fill={WALL.end} />
              </g>
            ))}
            <rect x={l} y={p.top - 2} width={p.w} height={big ? 5 : 4} fill={WALL.top} />
          </g>
        );
      })}
    </>
  );
});

const Drums = memo(function Drums({ g }: { g: Geo }) {
  const p = g.shop;
  const y = p.top + p.front - p.base;
  return (
    <>
      {p.x.map((x) => (
        <g key={x}>
          <rect x={x - p.w / 2 + p.wall} y={y} width={p.w - p.wall * 2} height={p.drum} fill="#8f9bd0" />
          <rect x={x - p.w / 2 + p.wall} y={y} width={p.w - p.wall * 2} height={p.drum * 0.36} fill="#c3cae6" />
          <rect x={x - p.w / 2 + p.wall} y={y + p.drum * 0.76} width={p.w - p.wall * 2} height={p.drum * 0.24} fill="#5c66a8" />
        </g>
      ))}
    </>
  );
});

const Fronts = memo(function Fronts({ g }: { g: Geo }) {
  const h = g.house;
  const big = g.W > 400;
  return (
    <>
      {h.x.map((x, i) => {
        const l = x - h.w / 2;
        return (
          <g key={x}>
            {[l, l + h.w - h.wall].map((wx) => (
              <rect key={wx} x={wx} y={h.top - 1} width={h.wall} height={h.front - h.top + 2} fill={WALL.top} />
            ))}
            <rect x={l} y={h.front} width={h.w} height={h.end - h.front} fill={WALL.end} />
            <rect x={l} y={h.front - 1} width={h.w} height={big ? 6 : 4} fill={WALL.top} />
            <rect x={l} y={h.end - (big ? 5 : 4)} width={h.w} height={big ? 5 : 4} fill={DYES[HOUSES[i]]} />
          </g>
        );
      })}
      {big && (
        <>
          <Tree x={24} y={322} k={0.9} />
          <Tree x={54} y={378} k={1.15} />
          <Tree x={540} y={326} k={0.95} />
          <Tree x={572} y={384} k={1.2} />
        </>
      )}
    </>
  );
});

/* ── the piece ─────────────────────────────────────────────── */

const n = (v: number) => v.toLocaleString("en-IN");
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const OPENING = `This plan costs ${n(total(START))}. Tap two shops to swap lorries.`;
const settled = (p: Plan) => Object.fromEntries(LORRIES.map((l) => [l, { shop: p[l], t: 1, u: 1, want: p[l], wait: 0 }])) as Runs;

/** What a swap did, against the bill before it. */
function verdict(now: number, was: number) {
  if (now === CHEAPEST) return `${n(now)}. You found the cheapest plan.`;
  if (now < was) return `${n(now)} now. Keep swapping.`;
  if (now > was) return `${n(now)}. That costs more.`;
  return `Still ${n(now)}. Try another pair.`;
}

export default function Yard() {
  const { ref: box, g, s, tight, type, frame } = useStage(wide, narrow);
  const height = usePieceHeight("yard");

  const [plan, setPlan] = useState(START);
  const [say, setSay] = useState(OPENING);
  /** lorries are on the road; the new total is held back until the last one has unloaded */
  const [busy, setBusy] = useState(false);
  /** the bill on the slip, and the one before it */
  const [bill, setBill] = useState({ now: total(START), was: total(START) });
  /** the shop each lorry has reached, one digit per lorry, 0 for none */
  const [there, setThere] = useState(LORRIES.map((l) => START[l]).join(""));
  const [picked, setPicked] = useState<Shop | null>(null);
  const [over, setOver] = useState<Shop | null>(null);
  const best = !busy && bill.now === CHEAPEST;

  const routes = useMemo(
    () => Object.fromEntries(LORRIES.map((l) => [l, SHOPS.map((x) => route(g, l, x))])) as Record<LorryId, Route[]>,
    [g]
  );
  const lens = useMemo(() => Object.fromEntries(LORRIES.map((l) => [l, routes[l].map((r) => r.len)])) as Record<LorryId, number[]>, [routes]);
  const rehearse = useRef<{ g: Geo; plan: ReturnType<typeof planner> }>();
  const lorries = useRef<Record<string, HTMLDivElement | null>>({});
  const tracks = useRef<Record<string, SVGPathElement | null>>({});
  const bales = useRef<(SVGGElement | null)[]>([]);
  const lights = useRef<(SVGGElement | null)[]>([]);
  const shutters = useRef<(SVGGElement | null)[]>([]);
  const sim = useRef({
    runs: settled(START),
    open: [1, 1, 1, 1],
    /** ms into the opening, or -1 once it is over */
    intro: BEGUN,
    playing: false,
    /** what to say, and to bill, once everything has stopped */
    then: "",
    sum: total(START),
    /** a new start, with no earlier bill to strike out */
    fresh: true,
  });

  const draw = useCallback(() => {
    const m = sim.current;
    const k = g.lorry * s;
    LORRIES.forEach((l, i) => {
      const r = m.runs[l];
      const node = lorries.current[l];
      const track = tracks.current[l];
      if (!node || !track) return;
      const way = routes[l][r.shop - 1];
      const far = smooth(r.t);
      const [x, y, turn] = r.t > 0 ? way.at(way.len * far) : [homeX(g, l), g.park, -90];
      node.style.transform = `translate(${(x * s).toFixed(2)}px,${(y * s).toFixed(2)}px) scale(${k.toFixed(4)}) ${LEAN}`;
      node.style.zIndex = String(Math.round(y));
      (node.firstElementChild as HTMLElement).style.transform = `rotateZ(${turn.toFixed(2)}deg)`;
      const load = node.querySelector<HTMLElement>("[data-load]")!;
      // It shrinks down onto the bed, which is 9 above the road.
      load.style.transform = `translateZ(9px) scaleZ(${(1 - r.u * 0.97).toFixed(3)}) translateZ(-9px)`;
      load.style.visibility = r.u >= 1 ? "hidden" : "";
      if (track.getAttribute("d") !== way.d) track.setAttribute("d", way.d);
      const shown = m.intro < 0 ? far : smooth(clamp((m.intro - i * DRAW.gap) / DRAW.ms));
      track.style.strokeDasharray = `${shown.toFixed(4)} 2`;
      track.style.visibility = shown > 0.01 ? "" : "hidden";
    });
    SHOPS.forEach((shop, i) => {
      const l = LORRIES.find((x) => m.runs[x].shop === shop && m.runs[x].u > 0);
      const u = l ? m.runs[l].u * HOP.all : 0;
      const nodes = bales.current[i]?.children;
      for (let j = 0; nodes && j < 10; j++) {
        const node = nodes[j] as SVGUseElement;
        const b = clamp((u - j * HOP.gap) / HOP.ms);
        node.style.display = b > 0 ? "" : "none";
        if (!b || !l) continue;
        const [tx, ty] = slot(g, i, j);
        const e = 1 - (1 - b) ** 2;
        const fx = g.shop.x[i] + ((j % 5) - 2) * 9 * g.lorry;
        const fy = g.stop - 22 * g.lorry;
        node.setAttribute("href", `#yd-bale-${houseOf(l)}`);
        node.setAttribute(
          "transform",
          `translate(${(fx + (tx - fx) * e).toFixed(1)} ${(fy + (ty - fy) * e - Math.sin(Math.PI * b) * 26 * g.lorry).toFixed(1)}) scale(${(0.55 + 0.45 * e).toFixed(3)})`
        );
      }
      const o = m.open[i];
      const light = lights.current[i];
      if (light) light.style.opacity = o.toFixed(3);
      shutters.current[i]?.setAttribute("transform", `translate(0 ${(-g.shop.shut * smooth(o)).toFixed(2)})`);
    });
  }, [g, s, routes]);

  const arrivals = () =>
    setThere(LORRIES.map((l) => sim.current.runs[l]).map((r) => (r.shop === r.want && r.t >= 1 ? r.shop : 0)).join(""));
  const settle = () => {
    const m = sim.current;
    setBusy(false);
    if (m.then) {
      setSay(m.then);
      const { sum, fresh } = m;
      setBill((b) => ({ now: sum, was: fresh || b.now === sum ? sum : b.now }));
    }
    m.then = "";
  };

  const step = (dt: number) => {
    const m = sim.current;
    if (m.intro >= 0) {
      if (!m.playing) return false;
      m.intro += dt;
      if (m.intro >= DRAW.ms + DRAW.gap * 3) {
        m.intro = -1;
        m.playing = false;
        finished();
      }
      draw();
      return m.intro >= 0;
    }
    const ms = dt * PACE;
    let moving = drive(g, m.runs, lens, ms);
    SHOPS.forEach((shop, i) => {
      const to = LORRIES.some((l) => m.runs[l].shop === shop && (m.runs[l].u > 0 || (m.runs[l].t >= 1 && m.runs[l].want === shop))) ? 1 : 0;
      const o = m.open[i];
      if (o === to) return;
      moving = true;
      m.open[i] = to > o ? Math.min(1, o + ms / SHUTTER_MS) : Math.max(0, o - ms / SHUTTER_MS);
    });
    draw();
    arrivals();
    if (!moving) settle();
    return moving;
  };

  const { ref, visible, reduce, finished, hold, hands } = usePiece<HTMLDivElement>(
    1,
    () => {
      Object.assign(sim.current, { intro: BEGUN, playing: true });
      kick();
    },
    () => {
      Object.assign(sim.current, { intro: -1, playing: false });
      draw();
    }
  );
  const kick = useLoop(step, visible, hold);
  useEffect(draw, [draw]);

  /** `now` is said while the lorries drive, `then` once they have unloaded. */
  const act = (next: Plan, now: string, then: string, fresh = false) => {
    const m = sim.current;
    Object.assign(m, { intro: -1, playing: false, fresh });
    setPlan(next);
    setPicked(null);
    // The cursor is still on the last shop tapped. Every trail shows until it moves to another.
    setOver(null);
    m.then = then;
    m.sum = total(next);
    if (reduce) {
      m.runs = settled(next);
      m.open = [1, 1, 1, 1];
      settle();
    } else {
      setSay(now);
      setBusy(true);
      if (rehearse.current?.g !== g) rehearse.current = { g, plan: planner(g, routes) };
      const waits = rehearse.current.plan(m.runs, next);
      LORRIES.forEach((l) => {
        const r = m.runs[l];
        if (r.want !== next[l]) r.wait = waits[l] ?? 0;
        r.want = next[l];
      });
    }
    arrivals();
    draw();
    kick();
  };
  const tap = (shop: Shop) => {
    glide(ref.current);
    if (picked === null) {
      setPicked(shop);
      if (!busy) setSay(`Shop ${shop}. Now tap the shop to swap with.`);
    } else if (picked === shop) {
      setPicked(null);
      if (!busy) setSay(bill.now === total(START) ? OPENING : `${n(bill.now)}. Tap two shops to swap lorries.`);
    } else {
      const next = swap(plan, picked, shop);
      act(next, `Shops ${Math.min(picked, shop)} and ${Math.max(picked, shop)} are swapping lorries.`, verdict(total(next), bill.now));
    }
  };
  const solve = () => {
    glide(ref.current);
    if (best) act(START, "Back to the first plan.", OPENING, true);
    else act(cheapest(plan), "Checked all 81 plans. Sending the cheapest.", "Same shops, now 800. Every lorry goes next door.");
  };

  const px = (v: number) => v * s;
  const p = g.shop;
  const h = g.house;
  /** A shop keeps its old price on the sign, faded, until its new lorry pulls in. */
  const signs = useRef<Record<number, number>>({});
  const came = (shop: Shop) => there[LORRIES.indexOf(lorryAt(plan, shop))] === String(shop);
  SHOPS.forEach((shop) => {
    if (came(shop) || !signs.current[shop]) signs.current[shop] = cost(houseOf(lorryAt(plan, shop)), shop);
  });
  const lit = [over, picked].filter(Boolean);

  return (
    <div ref={ref} {...hands} role="group" aria-label="Interactive: swap the lorries that stock four shops, or find the cheapest plan." className="pc" style={{ height }}>
      <style>{CSS}</style>
      <Lead>{say}</Lead>
      <div ref={box} className="pc-stage drawn">
        <div className="pc-frame" style={frame}>
          <svg viewBox={`0 0 ${g.W} ${g.H}`} aria-hidden>
            <defs>
              {HOUSES.map((x) => (
                <Ikat key={x} id={`yd-ikat-${x}`} dye={DYES[x]} size={g.shelf.h / 18} x={(-7 * g.shelf.h) / 18} y={-g.shelf.h} />
              ))}
              {HOUSES.map((x) => (
                <Bale key={x} id={x} g={g} />
              ))}
              <clipPath id="yd-openings">
                {p.x.map((x) => (
                  <rect key={x} x={x - p.w / 2 + p.wall} y={p.top + p.front - p.base + p.drum * 0.8} width={p.w - p.wall * 2} height={p.front} />
                ))}
              </clipPath>
            </defs>
            <Ground g={g} />
            {p.x.map((x, i) => (
              <g key={x} ref={(e) => (lights.current[i] = e)}>
                <rect x={x - p.w / 2 + p.wall} y={p.top} width={p.w - p.wall * 2} height={p.base - p.top} fill="#fbf0d5" />
                <rect x={x - p.w / 2 + p.wall} y={p.base} width={p.w - p.wall * 2} height={p.front - p.base} fill="#ead9b0" />
              </g>
            ))}
            <Fittings g={g} />
            <g clipPath="url(#yd-openings)">
              {p.x.map((x, i) => (
                <g key={x} ref={(e) => (shutters.current[i] = e)}>
                  <Shutter x={x - p.w / 2 + p.wall} y={p.top + p.front - p.base + p.drum} w={p.w - p.wall * 2} h={p.shut} />
                </g>
              ))}
            </g>
            <Drums g={g} />
            <g fill="none" strokeLinejoin="round">
              {LORRIES.map((l) => {
                const on = lit.includes(plan[l]);
                return (
                  <path
                    key={l}
                    ref={(e) => (tracks.current[l] = e)}
                    className="yd-trail"
                    pathLength={1}
                    stroke={TRAIL[houseOf(l)]}
                    style={{ strokeWidth: (tight ? 3.5 : 5) + (on ? 2 : 0), opacity: lit.length && !on ? 0.35 : 1 }}
                  />
                );
              })}
            </g>
            {p.x.map((x, i) => (
              <g key={x} ref={(e) => (bales.current[i] = e)}>
                {Array.from({ length: 10 }, (_, j) => (
                  <use key={j} style={{ display: "none" }} />
                ))}
              </g>
            ))}
          </svg>
          <div className="pointer-events-none absolute inset-0" aria-hidden>
            {LORRIES.map((l) => (
              <div key={l} ref={(e) => (lorries.current[l] = e)} className="absolute left-0 top-0 h-0 w-0" style={{ transformStyle: "preserve-3d" }}>
                <Lorry dye={DYES[houseOf(l)]} />
              </div>
            ))}
          </div>
          <svg viewBox={`0 0 ${g.W} ${g.H}`} aria-hidden className="pointer-events-none" style={{ zIndex: 600 }}>
            <Fronts g={g} />
          </svg>
          {HOUSES.map((x, i) => (
            <span
              key={x}
              aria-hidden
              className="pointer-events-none absolute flex -translate-x-1/2 items-center whitespace-nowrap font-display font-bold leading-none text-ink"
              style={{ zIndex: 601, left: px(h.x[i]), top: px(h.front) + 2, height: px(h.end - h.front - 2), fontSize: px(type(tight ? 15 : 16)) }}
            >
              {HOUSE_NAME[x]}
              {!tight && " warehouse"}
            </span>
          ))}
          {SHOPS.map((shop, i) => {
            const from = houseOf(lorryAt(plan, shop));
            return (
              <button
                key={shop}
                type="button"
                onClick={() => tap(shop)}
                onPointerEnter={(e) => e.pointerType === "mouse" && setOver(shop)}
                onPointerLeave={() => setOver(null)}
                onFocus={(e) => e.currentTarget.matches(":focus-visible") && setOver(shop)}
                onBlur={() => setOver(null)}
                aria-pressed={picked === shop}
                aria-label={`Shop ${shop}, stocked from ${HOUSE_NAME[from]}, ${isNear(from, shop) ? "next door" : "far away"}, costs ${cost(from, shop)}.`}
                className="yd-shop absolute"
                style={{ left: px(p.x[i] - p.w / 2), top: px(p.sign[0]), width: px(p.w), height: px(g.bay - p.sign[0]), zIndex: 602 }}
              >
                <span
                  className={`yd-sign absolute inset-x-0 top-0 flex items-center justify-between font-display font-bold leading-none ${tight ? "yd-tight" : ""}`}
                  style={{ height: px(p.sign[1] - p.sign[0]), fontSize: px(type(tight ? 14.5 : 18)), padding: `0 ${px(tight ? 5 : 9)}px` }}
                >
                  <span>Shop {shop}</span>
                  <span className={`yd-cost tabular-nums ${came(shop) ? "" : "opacity-40"}`}>{signs.current[shop]}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
      <div className="pc-row">
        <div className="pc-left">
          <p className="pc-slip drawn">
            <span className="pc-slip-left">
              <span className="text-[15px] font-medium leading-none">Sample bill</span>
              {!busy && bill.was !== bill.now && <s className="ml-auto text-[20px] font-semibold leading-none tabular-nums text-ink-faint">{n(bill.was)}</s>}
            </span>
            <b
              key={bill.now}
              className={`yd-sum pc-slip-sum font-display text-[34px] font-bold leading-none tabular-nums sm:text-[40px] ${busy ? "opacity-40" : ""} ${!busy && bill.was !== bill.now ? "" : "ml-auto"}`}
            >
              {n(bill.now)}
            </b>
          </p>
        </div>
        <button type="button" onClick={solve} className="sewn">
          {best ? "Start again" : "Find the cheapest plan"}
        </button>
      </div>
    </div>
  );
}

const Shutter = memo(function Shutter({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  const slat = h > 25 ? 5 : 4;
  return (
    <>
      <rect x={x} y={y - h} width={w} height={h * 2} fill="#aab4dd" />
      {Array.from({ length: Math.ceil((h * 2) / slat) }, (_, i) => (
        <rect key={i} x={x} y={y - h + i * slat} width={w} height={slat * 0.3} fill="#7d89c2" />
      ))}
      <rect x={x} y={y + h - 3} width={w} height={3} fill="#5c66a8" />
    </>
  );
});

const CSS = `
.yd-shop{outline-offset:2px}
.yd-sign{background:#1b2160;color:#fff;transition:background .15s,color .15s,transform .15s}
.yd-cost{color:#ffc63d;transition:color .15s}
.yd-tight{font-stretch:80%!important;letter-spacing:-.02em}
.yd-shop[aria-pressed=true] .yd-sign{background:#ffc63d;color:#1b2160;transform:translateY(-3px);box-shadow:0 3px 0 #1b2160}
.yd-shop[aria-pressed=true] .yd-cost{color:#1b2160}
.yd-trail{transition:opacity .15s,stroke-width .15s}
.yd-sum{animation:yd-land .28s ease-out 1}
@keyframes yd-land{0%{translate:0 -7px}100%{translate:0 0}}
@media (hover:hover){.yd-shop[aria-pressed=false]:hover .yd-sign{background:#2c3690}}
`;
