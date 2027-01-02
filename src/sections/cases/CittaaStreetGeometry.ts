// Every height below is a screen height. `yAt` turns it into a world height for a given
// depth, which is why five stalls at five depths still look like one flush wall from the front.

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const span = (v: number, a: number, b: number) => clamp((v - a) / (b - a));
export const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
/** Lands with a small overshoot of about `by`. */
export const settle = (t: number, by = 0.03) => easeOut(t) + Math.sin(Math.PI * span(t, 0.45, 1)) * by;

export interface Street {
  phone: boolean;
  W: number;
  H: number;
  P: number;
  eye: number;
  floor: number;
  /** where the ground meets the sky on screen */
  horizon: number;
  U: number;
  top: number;
  bt: number;
  bb: number;
  ct: number;
  Z: number[];
  pivot: number;
  over: number;
  turn: number;
  tilt: number;
  back: number;
  sx: number;
  sy: number;
  sixth: { x: number; z: number; w: number; top: number; bt: number; bb: number; ct: number };
  roll: { z: number; h: number };
  runner: number;
  light: { x: number; y: number; w: number };
  sun: { x: number; y: number; r: number };
  offices: [x: number, y: number, w: number][];
}

export const DESK: Street = {
  phone: false,
  W: 1240,
  H: 540,
  P: 2000,
  eye: 215,
  floor: 448,
  horizon: 304,
  U: 246,
  top: 98,
  bt: 200,
  bb: 244,
  ct: 346,
  Z: [-90, -45, 0, -560, -515],
  pivot: -230,
  over: 46,
  turn: 32,
  tilt: 2,
  back: 350,
  sx: -96,
  sy: 10,
  sixth: { x: 196, z: -236, w: 236, top: -428, bt: -306, bb: -234, ct: -118 },
  roll: { z: 250, h: 50 },
  runner: 176,
  light: { x: 500, y: 150, w: 340 },
  sun: { x: 352, y: 104, r: 58 },
  offices: [
    [792, 26, 98],
    [898, 12, 112],
    [1018, 30, 88],
    [1114, 18, 104],
  ],
};

export const PHONE: Street = {
  phone: true,
  W: 350,
  H: 480,
  P: 1000,
  eye: 190,
  floor: 382,
  horizon: 268,
  U: 69,
  top: 84,
  bt: 148,
  bb: 158,
  ct: 292,
  Z: [-50, -25, 0, -265, -240],
  pivot: -120,
  over: 14,
  turn: 32,
  tilt: 0,
  back: 240,
  sx: -29,
  sy: 24,
  sixth: { x: 54, z: -118, w: 112, top: -366, bt: -290, bb: -196, ct: -92 },
  roll: { z: 60, h: 30 },
  runner: 84,
  light: { x: 96, y: 120, w: 170 },
  sun: { x: 52, y: 72, r: 28 },
  offices: [
    [122, 76, 46],
    [232, 60, 54],
    [292, 70, 50],
  ],
};

const scaleAt = (g: Street, z: number) => (g.P - z) / g.P;
const yAt = (g: Street, y: number, z: number) => g.eye - g.floor - (g.eye - y) * scaleAt(g, z);

/** World measures of one stall. Heights are negative: the ground is 0 and up is minus. */
export interface StallBox {
  x: number;
  z: number;
  w: number;
  depth: number;
  over: number;
  top: number;
  bt: number;
  bb: number;
  ct: number;
  k: number;
}

export function rowStall(g: Street, i: number): StallBox {
  const z = g.Z[i];
  const front = z + g.over;
  const k = scaleAt(g, front);
  const w = g.U * k;
  const depth = w * 0.42;
  return {
    x: (i - 2) * g.U * k - w / 2,
    z,
    w,
    depth,
    over: g.over,
    top: yAt(g, g.top, z - depth * 0.6),
    bt: yAt(g, g.bt, front),
    bb: yAt(g, g.bb, front),
    ct: yAt(g, g.ct, z),
    k,
  };
}

export function sixthStall(g: Street): StallBox {
  const { x, w, ...rest } = g.sixth;
  return { ...rest, x: x - w / 2, w, depth: w * 0.24, over: g.over, k: 1 };
}

/**
 * How far the counter of a far stall must reach below its own ground line to look, from the
 * front, as tall as its mirror stall. Without it the two far stalls stand visibly higher and
 * give the space away before anyone turns the street.
 */
export function reachDown(g: Street, i: number) {
  if (i < 3) return 0;
  const drop = g.floor - g.eye;
  return (drop * scaleAt(g, g.Z[i])) / scaleAt(g, g.Z[4 - i]) - drop;
}

/** u = 0 faces the street, u = 1 has walked round it. */
export function camera(g: Street, u: number) {
  const v = Math.max(0, u);
  const away = g.pivot - g.back * (1 - (1 - v) ** 2);
  return `translate3d(${(g.sx * v).toFixed(2)}px,${(g.sy * v).toFixed(2)}px,${away.toFixed(2)}px) rotateX(${(-g.tilt * v).toFixed(3)}deg) rotateY(${(-g.turn * u).toFixed(3)}deg) translateZ(${-g.pivot}px)`;
}

/** The hand can pull a little past either end. */
export function rubber(g: Street, u: number) {
  const left = g.phone ? 0.11 : 0.1;
  if (u < 0) return -left * (1 - Math.exp(u / left));
  if (u > 1) return 1 + 0.06 * (1 - Math.exp((1 - u) / 0.06));
  return u;
}

const SWAY: [at: number, u: number][] = [
  [0, 0],
  [0.34, -0.08],
  [0.72, 0.045],
  [1, 0],
];
/** One look left, then a blink of light on the way back. */
export function sway(t: number) {
  const i = SWAY.findIndex(([at], n) => n > 0 && t <= at);
  if (i < 1) return 0;
  const [a, from] = SWAY[i - 1];
  const [b, to] = SWAY[i];
  return lerp(from, to, easeInOut(span(t, a, b)));
}
