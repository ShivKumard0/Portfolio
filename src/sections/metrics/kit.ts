/** Shared by the four paper scenes under the results: colours, types and small helpers. */
import { lerp } from "../hero/UntangleGeometry";
import type { Pt } from "../hero/UntangleGeometry";

export type { Pt };

/** One frame of a scene. `p` is 0 (before) to 1 (after); `kick` is a dying wobble around 0. */
export type Draw = (p: number, kick: number) => void;

export interface SceneProps {
  /** which of the two drawings: the roomy one or the tight one */
  wide: boolean;
  /** scale of the artboard on screen */
  s: number;
  bind: (draw: Draw) => void;
}

export const PANELS = ["#FFDC57", "#B9DFF5", "#FFBFCE", "#C4E6CF"];
export const DYES = ["#B07A12", "#165AAC", "#C2185B", "#0A6844"];

export const INK = "#1F1D1A";
export const TICK = "#1FA070";
export const TICK_D = "M-4.6 .4L-1.4 3.8 4.8-3.9";
export const SHADE = "rgba(31,29,26,.16)";
export const EDGE = "rgba(31,29,26,.42)";

/** Width and height of the artboard. */
export const BOARD = { wide: [290, 168], tight: [172, 132] } as const;

export const board = (wide: boolean, s: number) => {
  const [w, h] = wide ? BOARD.wide : BOARD.tight;
  return { width: w * s, height: h * s, viewBox: `0 0 ${w} ${h}`, className: "block overflow-visible font-sans" };
};

/** Font size on the artboard that never lands under 14px on screen. */
export const type = (s: number, size = 14) => Math.max(size, 14 / s);

export const pts = (list: Pt[]) => list.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(" ");
export const mix = (a: Pt[], b: Pt[], t: number): Pt[] => a.map(([x, y], i) => [lerp(x, b[i][0], t), lerp(y, b[i][1], t)]);
