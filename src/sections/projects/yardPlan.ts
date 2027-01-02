/** Which warehouse supplies which shop, and what that costs. Pure functions, no React. */
export type House = "W" | "S" | "E";
export type Shop = 1 | 2 | 3 | 4;
export type LorryId = "W1" | "S1" | "S2" | "E1";
/** Where each lorry is sent. Every shop has exactly one. */
export type Plan = Record<LorryId, Shop>;

export const SHOPS: Shop[] = [1, 2, 3, 4];
export const LORRIES: LorryId[] = ["W1", "S1", "S2", "E1"];
export const HOUSES: House[] = ["W", "S", "E"];
export const HOUSE_NAME: Record<House, string> = { W: "West", S: "South", E: "East" };
const NEAR: Record<House, Shop[]> = { W: [1, 2], S: [2, 3], E: [3, 4] };
const ROOM: Record<House, number> = { W: 1, S: 2, E: 1 };
const UNITS = 100;

export const houseOf = (l: LorryId) => l[0] as House;
export const isNear = (h: House, s: Shop) => NEAR[h].includes(s);
/** The product's rule: 2 a unit from the same region, 5 from outside it. */
export const cost = (h: House, s: Shop) => UNITS * (isNear(h, s) ? 2 : 5);
/** Every lorry has gone the long way round. South's two also cross each other, so the quickest way home untangles them. */
export const START: Plan = { W1: 3, S1: 4, S2: 1, E1: 2 };

export const lorryAt = (p: Plan, s: Shop) => LORRIES.find((l) => p[l] === s)!;
export const total = (p: Plan) => LORRIES.reduce((sum, l) => sum + cost(houseOf(l), p[l]), 0);

/** Two shops change lorries. */
export const swap = (p: Plan, a: Shop, b: Shop): Plan => ({ ...p, [lorryAt(p, a)]: b, [lorryAt(p, b)]: a });

/** Every way to give four shops one of three warehouses: 81. Keep those with enough lorries. */
export function allPlans() {
  const found: { houses: House[]; total: number }[] = [];
  for (let n = 0; n < 81; n++) {
    const houses = SHOPS.map((_, i) => HOUSES[Math.floor(n / 3 ** i) % 3]);
    if (HOUSES.some((h) => houses.filter((x) => x === h).length > ROOM[h])) continue;
    found.push({ houses, total: houses.reduce((sum, h, i) => sum + cost(h, SHOPS[i]), 0) });
  }
  return found;
}
export const CHEAPEST = Math.min(...allPlans().map((p) => p.total));

/** The cheapest plan. A lorry already at the right shop stays there. */
export function cheapest(from: Plan): Plan {
  const best = allPlans().find((p) => p.total === CHEAPEST)!;
  const next = {} as Plan;
  const free = new Set(LORRIES);
  const give = (l: LorryId, s: Shop) => {
    next[l] = s;
    free.delete(l);
  };
  const open = SHOPS.filter((s, i) => {
    const l = lorryAt(from, s);
    if (houseOf(l) !== best.houses[i]) return true;
    give(l, s);
    return false;
  });
  open.forEach((s) => give([...free].find((l) => houseOf(l) === best.houses[s - 1])!, s));
  return next;
}
