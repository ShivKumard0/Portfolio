import { DYE, Dye, rng } from "../weave";

/** On cotton three of the dyes are a shade deeper, so a half-dyed heading keeps 3:1 everywhere. */
const ON_COTTON: Partial<Record<Dye, string>> = { sky: "#2f82d8", leaf: "#178f62", madder: "#df5622" };

type RGB = number[];
const read = (css: string): RGB =>
  css[0] === "#" ? [1, 3, 5].map((i) => parseInt(css.slice(i, i + 2), 16)) : css.match(/[\d.]+/g)!.slice(0, 3).map(Number);
const mix = (a: RGB, b: RGB, t: number): RGB => a.map((v, i) => v + (b[i] - v) * t);
const css = (c: RGB) => `rgb(${c.map(Math.round).join(" ")})`;

/** Length of the colour between the finished ink and the raw yarn, for a quiet heading and a loud one. */
const LONG = [44, 118];
const TALL = 128;
const made = new Map<string, string>();

export interface Yarn {
  raw: string;
  /** background-image of a heading on its way, and the width of its wet part. */
  image: string;
  wet: number;
}

/** The yarn of one heading: raw, then a band of dye that runs along each weft thread at its own pace. */
export function yarn(el: HTMLElement, dye: Dye, loud: boolean): Yarn {
  const long = LONG[+loud];
  const wet = long + 64;
  const ink = read(getComputedStyle(el).color);
  const ground = read(getComputedStyle(el.closest(".ground")!).backgroundColor);
  const colour = read((ground[0] > 200 && ON_COTTON[dye]) || DYE[dye]);
  const raw = mix(ink, ground, 0.2);
  const key = [ink, ground, dye, long].join();
  let url = made.get(key);
  if (!url) {
    const canvas = document.createElement("canvas");
    canvas.width = wet;
    canvas.height = TALL;
    const g = canvas.getContext("2d")!;
    const image = g.createImageData(wet, TALL);
    const random = rng(9);
    let drift = 0;
    for (let y = 0; y < TALL; y += 2) {
      // Neighbouring threads drink at nearly the same pace, so the edge has tongues and is not noise.
      drift = drift * 0.74 + (random() - 0.5) * 17;
      const lead = Math.min(36, Math.max(2, 19 + drift + (random() - 0.5) * 7));
      const tail = lead + long + random() * 12 - 2;
      for (let x = 0; x < wet; x++) {
        const c =
          x < lead ? ink
          : x < lead + 7 ? mix(ink, colour, (x - lead) / 7)
          : x < tail ? colour
          : mix(colour, raw, Math.min(1, (x - tail) / 14));
        for (const row of [y, y + 1]) image.data.set([c[0], c[1], c[2], 255], (row * wet + x) * 4);
      }
    }
    g.putImageData(image, 0, 0);
    made.set(key, (url = canvas.toDataURL()));
  }
  const flat = (c: RGB) => `linear-gradient(${css(c)}, ${css(c)})`;
  return { raw: css(raw), image: `url(${url}), ${flat(ink)}, ${flat(raw)}`, wet };
}

/** A twisted thread, 4px thick. The twist starts at the end that is sewn first, so it holds still as it grows. */
export const twist = (dye: Dye, right: boolean) =>
  `repeating-linear-gradient(${right ? 245 : 115}deg, rgb(0 0 0 / 0.26) 0 1.5px, transparent 1.5px 5px), ` +
  `linear-gradient(rgb(255 255 255 / 0.34) 0 1px, transparent 1px 3px, rgb(0 0 0 / 0.2) 3px), ` +
  `linear-gradient(${DYE[dye]}, ${DYE[dye]})`;
