/** The model's measurements, the way each lorry drives, and start times that keep lorries apart. No React. */
import { HOUSES, LORRIES, SHOPS, houseOf, isNear } from "./yardPlan";
import type { LorryId, Plan, Shop } from "./yardPlan";

export const wide = {
  W: 592, H: 400,
  shop: { x: [74, 222, 370, 518], w: 128, wall: 6, sign: [6, 34], top: 36, base: 121, front: 158, drum: 9, shut: 27 },
  shelf: { y: [68, 108], w: 20, h: 19, top: 5.5, step: 22.5 },
  pave: 168, bay: 192, road: 262, stop: 181, lanes: { W1: 203, S2: 217, S1: 233, E1: 249 } as Record<LorryId, number>,
  house: { x: [148, 296, 444], w: 128, wall: 6, top: 274, base: 304, front: 340, end: 376, gate: 68, bale: [19, 14] },
  lorry: 0.8, park: 312, apart: 16, turn: 18, edge: 10,
};
export type Geo = typeof wide;
export const narrow: Geo = {
  W: 350, H: 372,
  shop: { x: [46, 132, 218, 304], w: 78, wall: 5, sign: [6, 29], top: 31, base: 116, front: 148, drum: 8, shut: 18 },
  shelf: { y: [58, 95], w: 12, h: 12, top: 4, step: 13.2 },
  pave: 158, bay: 184, road: 244, stop: 173, lanes: { W1: 194, S2: 206, S1: 220, E1: 233 },
  house: { x: [89, 175, 261], w: 80, wall: 4, top: 256, base: 288, front: 322, end: 360, gate: 47, bale: [12, 11] },
  lorry: 0.52, park: 305, apart: 9.5, turn: 12, edge: 8,
};

const DEPTH = 0.6;
const STRAIGHTEN = 30;
export const NEAR_MS = 750;
export const FAR_MS = 1600;
export const HOP = { gap: 35, ms: 260, all: 35 * 9 + 260 };
/** going back is this much faster */
export const HOME = 1.6;
export const smooth = (t: number) => t * t * (3 - 2 * t);
/** A lorry lets the one already at its shop leave before it comes this close. */
export const CLEAR = 105;

export const homeX = (g: Geo, l: LorryId) =>
  g.house.x[HOUSES.indexOf(houseOf(l))] + (l === "S1" ? -g.apart : l === "S2" ? g.apart : 0);

export interface Route {
  len: number;
  /** ground position and heading in degrees at a distance along the way */
  at: (d: number) => [x: number, y: number, heading: number];
  d: string;
}
/** Out of the gate, along its own lane, into the lay-by. Worked out on flat ground, then tipped to the camera. */
export function route(g: Geo, l: LorryId, s: Shop): Route {
  const x0 = homeX(g, l);
  const x1 = g.shop.x[s - 1];
  const way = x1 > x0 ? 1 : -1;
  // From South's left bay to shop 3 it keeps to its own lane too, or it would share the kerb with the lorry for shop 2.
  const near = isNear(houseOf(l), s) && !(l === "S1" && s === 3);
  const flat = (y: number) => y / DEPTH;
  const stop = flat(g.stop);
  const lane = near ? stop : flat(g.lanes[l]);
  const r = g.turn;
  const pts: [number, number][] = [];
  const line = (ax: number, ay: number, bx: number, by: number) => {
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / 3));
    for (let i = 0; i < n; i++) pts.push([ax + ((bx - ax) * i) / n, ay + ((by - ay) * i) / n]);
  };
  line(x0, flat(g.park), x0, lane + r);
  for (let i = 0; i < 12; i++) {
    const a = ((Math.PI / 2) * i) / 12;
    pts.push([x0 + way * r * (1 - Math.cos(a)), lane + r * (1 - Math.sin(a))]);
  }
  if (near) line(x0 + way * r, lane, x1, lane);
  else {
    const drift = Math.min(78 * (g.lorry + 0.1), Math.abs(x1 - x0) - r - 4);
    const a = x1 - way * drift;
    line(x0 + way * r, lane, a, lane);
    for (let i = 0; i < 24; i++) {
      const t = i / 24;
      pts.push([a + way * drift * t, lane + (stop - lane) * smooth(t)]);
    }
  }
  pts.push([x1, stop]);
  const run = [0];
  for (let i = 1; i < pts.length; i++) run.push(run[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const len = run[run.length - 1];
  const spot = (d: number): [number, number] => {
    let i = 1;
    while (i < run.length - 1 && run[i] < d) i++;
    const t = Math.min(1, Math.max(0, (d - run[i - 1]) / (run[i] - run[i - 1] || 1)));
    return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t];
  };
  return {
    len,
    at: (d) => {
      const [x, y] = spot(d);
      // The heading comes from the axles, a little behind and ahead.
      const a = spot(Math.max(0, d - 9));
      const b = spot(Math.min(len, d + 9));
      // It straightens up along the kerb over the last stretch.
      const end = way > 0 ? 0 : Math.PI;
      const off = Math.atan2(b[1] - a[1], b[0] - a[0]) - end;
      const turn = end + Math.atan2(Math.sin(off), Math.cos(off)) * Math.min(1, (len - d) / STRAIGHTEN);
      return [x, y * DEPTH, (turn * 180) / Math.PI];
    },
    // The painted trail begins at the front wall, under the parked lorry.
    d: `M${x0} ${g.house.front}L${pts.map(([x, y]) => `${x.toFixed(1)} ${(y * DEPTH).toFixed(1)}`).join("L")}`,
  };
}

/* ── keeping lorries apart ─────────────────────────────────── */

export interface Run {
  /** the shop on its current route, how far along it is, and how much is on the shelf */
  shop: Shop;
  t: number;
  u: number;
  want: Shop;
  wait: number;
}
export type Runs = Record<LorryId, Run>;

/** Moves every lorry on by `dt`. The page and the rehearsal below use the same rules. */
export function drive(g: Geo, runs: Runs, lens: Record<LorryId, number[]>, dt: number) {
  let moving = false;
  LORRIES.forEach((l) => {
    const r = runs[l];
    if (r.wait > 0) {
      r.wait -= dt;
      moving = true;
      return;
    }
    const ms = isNear(houseOf(l), r.shop) ? NEAR_MS : FAR_MS;
    if (r.shop !== r.want) {
      moving = true;
      if (r.u > 0) r.u = Math.max(0, r.u - (dt * HOME) / HOP.all);
      else if (r.t > 0) r.t = Math.max(0, r.t - (dt * HOME) / ms);
      else Object.assign(r, { shop: r.want, t: 0, u: 0 });
      return;
    }
    if (r.u >= 1) return;
    moving = true;
    if (r.t < 1) {
      const next = Math.min(1, r.t + dt / ms);
      const taken = LORRIES.some((o) => o !== l && runs[o].shop === r.shop && runs[o].t > 0);
      if (!taken || lens[l][r.shop - 1] * (1 - smooth(next)) > CLEAR * g.lorry) r.t = next;
    } else r.u = Math.min(1, r.u + dt / HOP.all);
  });
  return moving;
}

type Shape = number[][];
const corners = ([x, y, deg]: [number, number, number], k: number): Shape => {
  const a = (deg * Math.PI) / 180;
  return [[-39, -14], [41, -14], [41, 14], [-39, 14]].map(([u, v]) => [
    x + k * (u * Math.cos(a) - v * Math.sin(a)),
    y / DEPTH + k * (u * Math.sin(a) + v * Math.cos(a)),
  ]);
};
/** Do two turned rectangles touch? */
function hit(A: Shape, B: Shape) {
  for (const P of [A, B]) {
    for (let i = 0; i < 2; i++) {
      const nx = P[i][1] - P[i + 1][1];
      const ny = P[i + 1][0] - P[i][0];
      let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
      for (const [x, y] of A) {
        const d = x * nx + y * ny;
        a0 = Math.min(a0, d);
        a1 = Math.max(a1, d);
      }
      for (const [x, y] of B) {
        const d = x * nx + y * ny;
        b0 = Math.min(b0, d);
        b1 = Math.max(b1, d);
      }
      if (a1 <= b0 || b1 <= a0) return false;
    }
  }
  return true;
}

export type Waits = Partial<Record<LorryId, number>>;
const HOLDS = [0, 150, 300, 500, 700, 900, 1200, 1600, 2000];
/** These suit the button's two drives, there and back. */
const PRESETS: Waits[] = [{}, ...[300, 500, 700].map((w) => ({ W1: w, S1: w }))];

/** Rehearses a new plan and returns the start times that finish soonest without two lorries touching. */
export function planner(g: Geo, routes: Record<LorryId, Route[]>) {
  const lens = Object.fromEntries(LORRIES.map((l) => [l, routes[l].map((r) => r.len)])) as Record<LorryId, number[]>;
  const at = {} as Record<LorryId, Shape[][]>;
  const home = {} as Record<LorryId, Shape>;
  LORRIES.forEach((l) => {
    at[l] = SHOPS.map((s) => Array.from({ length: 101 }, (_, i) => corners(routes[l][s - 1].at((lens[l][s - 1] * i) / 100), g.lorry)));
    home[l] = corners([homeX(g, l), g.park, -90], g.lorry);
  });
  const rehearse = (now: Runs, to: Plan, waits: Waits, limit: number) => {
    const runs = Object.fromEntries(
      LORRIES.map((l) => [l, { ...now[l], want: to[l], wait: now[l].want === to[l] ? now[l].wait : waits[l] ?? 0 }])
    ) as Runs;
    let hits = 0;
    let ms = 0;
    while (ms < limit && drive(g, runs, lens, 40)) {
      ms += 40;
      const c = LORRIES.map((l) => (runs[l].t <= 0 ? home[l] : at[l][runs[l].shop - 1][Math.round(100 * smooth(runs[l].t))]));
      for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) if (hit(c[i], c[j])) hits++;
    }
    return { hits, ms };
  };
  return (now: Runs, to: Plan): Waits & { hits: number; ms: number } => {
    const movers = LORRIES.filter((l) => now[l].want !== to[l]);
    let best = { hits: Infinity, ms: 12000, waits: {} as Waits };
    const attempt = (waits: Waits) => {
      const r = rehearse(now, to, waits, 12000);
      if (r.hits < best.hits || (r.hits === best.hits && r.ms < best.ms)) best = { ...r, waits };
    };
    PRESETS.forEach(attempt);
    movers.forEach((l) => HOLDS.slice(1).forEach((w) => attempt({ [l]: w })));
    // Rare: two lorries have to hold back.
    for (let i = 0; best.hits && i < movers.length; i++) {
      for (let j = i + 1; best.hits && j < movers.length; j++) {
        for (const a of HOLDS.slice(1)) for (const b of HOLDS.slice(1)) if (best.hits) attempt({ [movers[i]]: a, [movers[j]]: b });
      }
    }
    return { ...best.waits, hits: best.hits, ms: best.ms };
  };
}
