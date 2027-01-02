import { DESK, PHONE, type SheetMap } from "./sheet";

/*
 * The pictures: one sheet for wide windows and one for phones. A copy a tenth of the size travels with the
 * code, so the same scene stands there, soft, until the sheet has come.
 */

export interface Sheets {
  img: HTMLImageElement | ImageBitmap;
  map: SheetMap;
  /** Picture px to one sheet px: 1 for the sheet itself, about a tenth for its copy. */
  f: number;
  real: boolean;
}

type Size = "desk" | "phone";
const MAPS: Record<Size, SheetMap> = { desk: DESK, phone: PHONE };
const SRC: Record<Size, string> = {
  desk: new URL("./baked/desk.webp", import.meta.url).href,
  phone: new URL("./baked/phone.webp", import.meta.url).href,
};
const have: Record<Size, { tiny?: Sheets; real?: Sheets }> = { desk: {}, phone: {} };
const asked: Partial<Record<string, Promise<void>>> = {};

const sizeOf = (phone: boolean): Size => (phone ? "phone" : "desk");
/** The best there is now. */
export const sheetsFor = (phone: boolean): Sheets | undefined => have[sizeOf(phone)].real ?? have[sizeOf(phone)].tiny;

async function fetchImage(src: string, real: boolean) {
  if (real && "createImageBitmap" in window) {
    // As a bitmap it is unpacked once, away from the page. An image is unpacked again by each kind of canvas that draws it.
    const got = await fetch(src);
    if (!got.ok) throw new Error(`${got.status} ${src}`);
    return createImageBitmap(await got.blob());
  }
  const img = new Image();
  img.src = src;
  await img.decode();
  return img;
}

/** Brings the small copy, or the sheet itself. A sheet that fails is asked for once more, and then left. */
export function bring(phone: boolean, real: boolean) {
  const size = sizeOf(phone);
  return (asked[size + real] ??= (async () => {
    const map = MAPS[size];
    const src = real ? SRC[size] : map.tiny;
    const img = await fetchImage(src, real).catch(async () => {
      await new Promise((go) => window.setTimeout(go, 2000));
      return fetchImage(src, real);
    });
    have[size][real ? "real" : "tiny"] = { img, map, f: img.width / map.size, real };
  })());
}
