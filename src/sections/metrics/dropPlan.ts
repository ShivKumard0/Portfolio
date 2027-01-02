/*
 * Where everything in the cabinet stands. All sizes are worked out here, from the size of a bay, and the
 * drawing, the motion and the pointer all read them from the same plan.
 *
 * The pictures were rendered for the 1536 window. `k` is how much smaller or larger the things are here,
 * and `nk` the same for the number. x is measured from the left of the bay. y is measured from the top of
 * the plank, so up is negative.
 */

export type Kind = "parcels" | "offcuts" | "coins" | "papers";
export const KINDS: Kind[] = ["parcels", "offcuts", "coins", "papers"];

export interface Spot {
  x: number;
  y: number;
  /** Turn, degrees. */
  r?: number;
}

/** What a pointer can touch of one thing, px from its own spot. */
interface Reach {
  left: number;
  right: number;
  /** The front face. */
  top: number;
  bottom: number;
  /** The upper face, seen only on the highest thing. */
  crown: number;
}

export interface Hand {
  /** Height up the tower, 0 to 1. */
  at: number;
  /** 1 comes from the left of the bay, -1 from the right. */
  side: 1 | -1;
}

/** A strip of cotton with a word on it. `y` is its top edge, from the top of the bay. */
export interface Tag {
  lines: string[];
  x: number;
  y: number;
  size: number;
  anchor: "start" | "middle" | "end";
  pad: number;
  turn?: number;
  gold?: boolean;
  /**
   * On the wall for good, in front of the things, or on what they hold, so that it sinks with them. The two
   * hints go away: "lift" hangs behind the things and "press" in front.
   */
  on: "wall" | "front" | "held" | "lift" | "press";
}

/** A thread pulled tight between two pins, as high as a pile was or is. */
export interface Thread {
  y: number;
  gold: boolean;
}

export interface Plan {
  kind: Kind;
  w: number;
  h: number;
  phone: boolean;
  /** Top of the plank from the top of the bay, when the number carries all it should. */
  shelf: number;
  plank: { w: number; t: number };
  /** Size of the things, of what the finger does to the cushion, and of the number, against the 1536 window. */
  k: number;
  q: number;
  nk: number;
  /** The number: its height with nothing on it, its height at rest, and the line it stands on. */
  figure: { cap: number; rest: number; base: number };
  /** Below this a pointer is on the number, px from the top of the bay. */
  zone: number;
  /** The board at the foot of the bay. */
  floor: number;
  /** The figure never has more than one digit. */
  alone: boolean;
  /** One spot per thing, lowest first. */
  homes: Spot[];
  /** Where each thing goes when it is not at home: the offcuts have a place in the bin. */
  bin: Spot[] | null;
  /** The lowest thing that flies off on a tap. Any of them can be lifted by hand. */
  first: number;
  /** What each thing adds to the figure. */
  worth: (k: number) => number;
  pitch: number;
  /** Free wall between the pile and the oak over it, px. A phone has no oak, so there is no end to it. */
  air: number;
  reach: Reach;
  reachOf?: Reach[];
  tags: Tag[];
  threads: Thread[];
  /** Pins of the threads, px from each side. */
  edge: number;
  crate: { x: number; w: number; h: number };
  coin: { r: number; t: number; flat: number };
  hands: Hand[];
  folder: { h: number };
}

/** Heights and widths as they were rendered. */
const PARCEL = 47.5;
const BEAM = 26.2;
const COIN = 10.96;
const STAND = 94;
const FOLDER = 236;
/** Cap height of the cushions, and how far a full load presses them. */
export const CAP = 84;
const LOADED = 0.955;
/** Where the seven saved offcuts lay on the heap in the bin: from its foot, and how they were turned. From bake/spots.py. */
const SAVED = [
  [34.8, 175.4, 9], [36.3, 203.6, 6.9], [-37.6, 199.8, -2], [36.9, 230.7, 5.4], [-35.4, 227.1, 0.4], [28.3, 259.3, -0.1], [-27.8, 253.3, -0.5],
];

const HANDS: Hand[] = [
  { at: 0.62, side: 1 },
  { at: 0.3, side: 1 },
  { at: 0.55, side: -1 },
  { at: 0.22, side: -1 },
];

let pen: CanvasRenderingContext2D | null = null;
export function measure(text: string, font: string) {
  pen ??= document.createElement("canvas").getContext("2d")!;
  pen.font = font;
  return pen.measureText(text).width;
}
export const words = (size: number) => `700 ${size}px Mukta, "Mukta stand-in", sans-serif`;
export const display = (size: number) => `700 ${size}px "Anek Latin", "Anek stand-in", Mukta, sans-serif`;

/** Height of a tag, px. */
export const tagHeight = (t: { size: number; lines: string[] }) => t.size * (1.55 + 1.12 * (t.lines.length - 1));
export const tagWidth = (t: { size: number; lines: string[]; pad: number }) => Math.max(...t.lines.map((l) => measure(l, words(t.size)))) + t.pad * 2;

export function makePlan(i: number, bay: { w: number; h: number; phone: boolean }, items: { value: number }[]): Plan {
  const { w, h, phone } = bay;
  const kind = KINDS[i];
  const tight = phone || w < 240;
  const q = Math.min(w / 300, h / 498);
  const nk = phone ? 0.5 * Math.min(1.14, h / 229) * Math.min(1, w / 193) : 0.955 * q;
  const cap = CAP * nk;
  const rest = cap * LOADED;
  const floor = phone ? 9 : 16;
  const base = h - (phone ? 9 : 12);
  const thick = phone ? 12 * Math.min(1.11, h / 229) * Math.min(1, w / 193) : 20.8 * q;
  const shelf = Math.round(base - rest - thick - (phone ? 1 : 4));
  // The folder stays clear of the tag over it.
  const room = kind === "papers" && !phone ? (shelf - 42) / 342 : Infinity;
  const k = Math.min(phone ? (0.6 * w) / 193 : (1.12 * w) / 300, (shelf - (phone ? 7 : 23)) / 362, room);
  const size = tight ? 14 : 17;
  const edge = tight ? 8 : 14;

  const plan: Plan = {
    kind, w, h, phone, shelf, k, q: phone ? nk / 0.955 : q, nk, floor, edge,
    plank: { w: w * (phone ? 0.81 : 0.88), t: thick },
    figure: { cap, rest, base },
    zone: shelf + thick - (phone ? 4 : 0),
    alone: String(items[i].value).length < 2,
    homes: [],
    bin: null,
    first: 0,
    worth: () => 1,
    pitch: 0,
    air: Infinity,
    reach: { left: 0, right: 0, top: 0, bottom: 0, crown: 0 },
    tags: [],
    threads: [],
    crate: { x: 0, w: 0, h: 0 },
    coin: { r: 0, t: 0, flat: 0 },
    hands: [],
    folder: { h: 0 },
  };
  const tag = (t: Partial<Tag> & { lines: string[]; x: number; y: number }) => plan.tags.push({ size, anchor: "start", pad: tight ? 4 : 7, on: "wall", ...t });

  if (kind === "parcels") {
    const x = w * (tight ? 0.63 : 0.58);
    plan.homes = [0, 4, -3, 3, -2, 4, -3].map((n, j) => ({ x: x + n * k, y: -j * PARCEL * k }));
    plan.first = 5;
    plan.worth = (j) => (j < 5 ? 0 : 20);
    plan.pitch = PARCEL * k;
    plan.reach = { left: 66 * k, right: 66 * k, top: PARCEL * k, bottom: 6 * k, crown: 20 * k };
    plan.threads = [
      { y: shelf - (5 * PARCEL - 3) * k, gold: false },
      { y: shelf - (7 * PARCEL + 11) * k, gold: true },
    ];
    ["Before", "Now"].forEach((t, n) => tag({ lines: [t], x: edge - (tight ? 2 : -2), y: plan.threads[n].y + (tight ? 4 : 7), gold: !!n }));
  }

  if (kind === "offcuts") {
    const c = (plan.crate = { x: w * (phone ? 0.345 : 0.353), w: 142 * k, h: 303 * k });
    const x = w * (phone ? 0.83 : 0.82);
    plan.homes = [0, 2, -2, 1, -1, 2, 0].map((n, j) => ({ x: x + n * k, y: -j * BEAM * k }));
    // The top of the Used pile goes in first, so it lies lowest of the seven.
    plan.bin = plan.homes.map((_, j) => {
      const [dx, up, r] = SAVED[6 - j];
      return { x: c.x + dx * k, y: -up * k, r };
    });
    plan.worth = () => 5;
    plan.pitch = BEAM * k;
    plan.reach = { left: 24 * k, right: 36 * k, top: 26 * k, bottom: 6 * k, crown: 10 * k };
    tag({ lines: ["Used"], x: x + (phone ? 0 : 3), y: shelf - 7 * BEAM * k - 10 * k - size * 1.55 - (tight ? 5 : 9), anchor: "middle", on: "front" });
  }

  if (kind === "coins") {
    const r = 58 * k;
    const flat = 0.242;
    plan.coin = { r, t: COIN * k, flat };
    const x = w * (phone ? 0.44 : 0.48);
    plan.homes = Array.from({ length: 30 }, (_, j) => ({ x: x + (Math.sin(j * 2.1) * 1.3 + Math.sin(j * 0.37) * 0.9) * k, y: -j * COIN * k }));
    plan.pitch = COIN * k;
    plan.reach = { left: r, right: r, top: (COIN - 14) * k, bottom: 14 * k, crown: 28 * k };
    plan.hands = HANDS;
    // His hand is the one in lac red. Where the wall beside the tower is narrow, its name goes on two lines.
    const own = { size, pad: tight ? 3 : 7 };
    const gap = phone ? 3 : 4;
    const fits = tagWidth({ ...own, lines: ["My sprints"] }) <= w - gap - x - r + 8;
    tag({ ...own, lines: fits ? ["My sprints"] : ["My", "sprints"], x: w - gap, y: shelf - 30 * COIN * k * HANDS[2].at + 33 * k + (phone ? 1 : 2), anchor: "end", on: "held" });
    if (phone) tag({ lines: ["Lift", "anything."], x: w - 6, y: 12, anchor: "end", on: "lift" });
  }

  if (kind === "papers") {
    plan.homes = [{ x: w / 2, y: 0 }, { x: w / 2, y: -STAND * k }];
    plan.worth = (j) => (j ? 0 : 1);
    plan.pitch = FOLDER * k;
    plan.folder = { h: (FOLDER + 8) * k };
    plan.reachOf = [
      { left: 111 * k, right: 111 * k, top: STAND * k, bottom: 6 * k, crown: 0 },
      { left: 94 * k, right: 100 * k, top: 244 * k, bottom: 4 * k, crown: 0 },
    ];
    plan.reach = plan.reachOf[0];
    if (!phone) tag({ lines: ["Lift anything."], x: w / 2, y: 8, anchor: "middle", pad: tight ? 6 : 10, on: "lift" });
    const press = { lines: ["Press me"], size, pad: w < 180 ? 2 : tight ? 5 : 8 };
    tag({ ...press, x: Math.min(w * (phone ? 0.64 : 0.635), w - tagWidth(press) - 4), y: base - (tight ? 29 : 54 * q), turn: -4, on: "press" });
  }
  // The highest point of each pile, as it was rendered.
  const top = { parcels: 6 * PARCEL + 65, offcuts: 6 * BEAM + 35, coins: 29 * COIN + 26, papers: STAND + 249 }[kind];
  if (!phone) plan.air = Math.max(8, shelf - top * k - 1);
  return plan;
}

export const reachOf = (p: Plan, k: number) => p.reachOf?.[k] ?? p.reach;
