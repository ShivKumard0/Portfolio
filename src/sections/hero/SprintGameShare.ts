import { copyText } from "../../utils/copy";
import { CARDS, joyOf, judge, usedBy, CAPACITY, type CardId } from "./SprintGameData";
import { traySpot, type Layout } from "./SprintGameLayout";

// A finished sprint, sent to a friend. The link carries brick ids and nothing else, so the title and the
// percentage are always worked out here and nobody can put words of their own on the board.

const NONE = "none";

/** The title of the friend whose link this is, or null for everybody else. */
export function friendFrom(search: string): string | null {
  const from = new URLSearchParams(search).get("from");
  if (!from) return null;
  if (from === NONE) return judge([]).name;
  const asked = new Set(from.split("."));
  const sprint = CARDS.map((c) => c.id).filter((id) => asked.has(id));
  return sprint.length && usedBy(sprint) <= CAPACITY ? judge(sprint).name : null;
}

export const linkFor = (sprint: CardId[]) =>
  `${window.location.origin}${window.location.pathname}?from=${sprint.join(".") || NONE}#thinking`;

export const messageFor = (sprint: CardId[]) =>
  `I was ${judge(sprint).name} in Shiv Kumar's You be the PM, with ${joyOf(sprint)}% happy users. What kind of PM are you?`;

/** A phone opens its own share menu. Anything else copies. */
export async function send(sprint: CardId[]): Promise<"shared" | "cancelled" | "copied" | "failed"> {
  const text = messageFor(sprint);
  const url = linkFor(sprint);
  if (window.matchMedia("(pointer: coarse)").matches && typeof navigator.share === "function") {
    try {
      await navigator.share({ text, url });
      return "shared";
    } catch (e) {
      // InvalidStateError: the menu is already open. The press that opened it will answer for both.
      if (["AbortError", "InvalidStateError"].includes((e as DOMException).name)) return "cancelled";
    }
  }
  return (await copyText(`${text} ${url}`)) ? "copied" : "failed";
}

// ── The paper slip ───────────────────────────────────────────

/** How far it comes up out of the bench. It goes a little too far, then hangs. */
export const SLIP_RISE = 46;
export const SLIP_UP = { duration: 0.4, times: [0, 0.68, 1], ease: ["easeOut", "easeInOut"] as ("easeOut" | "easeInOut")[] };
/** Whoever holds it gives way a little under the weight. */
export const HOLD_UP = { duration: 0.46, times: [0, 0.6, 0.82, 1], ease: "easeOut" as const };

/** Across the front of the bench. Its foot is level with the foot of the key beside it, or of the sign. */
export function slipBox({ bench, wide }: Layout, friend: boolean) {
  const inset = wide ? 6 : 2;
  // Two lines of words need more paper on a phone.
  const h = !wide && friend ? 48 : 44;
  return { x: bench.x + inset, y: bench.y + (wide ? 52 : 62) - h, w: bench.w - inset * 2, h };
}

/** Whoever is still on the bench stands up behind the slip, far enough for the whole face to show. */
export function perch(i: number, L: Layout, friend: boolean) {
  const { bench, crowd, wide } = L;
  const c = crowd[i];
  const second = !wide && c.row === 0;
  const face = slipBox(L, friend).y - 8 * bench.scale - (second ? (friend ? 12 : 14) : 0);
  const step = crowd[1].x - crowd[0].x;
  return { x: second ? -step / 2 : 0, y: face - c.y - bench.sink };
}

/** Where the hands that hold it up are, from the slip's left edge. On a phone every other person in front lends a hand. */
export function grips(happy: number, L: Layout) {
  const { x } = slipBox(L, false);
  const reach = L.wide ? 8.5 : 6.4;
  return L.crowd.flatMap((c, i) => (i < happy || (!L.wide && (c.row === 0 || i % 2 === 0)) ? [] : [c.x - x - reach, c.x - x + reach]));
}

// ── The paper plane ──────────────────────────────────────────

/** Where the plane is standing when it is sent, from the board's corner, and its size. */
export type Start = { x: number; y: number; size: number };

/**
 * Along the slip, up between the tray and the sign, behind the title card, out between Brand and Eng,
 * and away over their heads. No word on the board is under it.
 */
export function route({ x, y }: Start, L: Layout, sprint: CardId[]) {
  const { bench, tray, card, tableTop, castTop, castH, slot } = L;
  const gap = bench.x + bench.w + (L.wide ? 7 : 6);
  // On a phone the tray is as wide as the board, so it crosses at a joint between two bricks if one is near.
  const joints = sprint.map((_, i) => traySpot(usedBy(sprint.slice(0, i + 1)), L).x - 4);
  const over = (!L.wide && joints.find((j) => Math.abs(j - gap) < 20)) || gap;
  const out = 3 * slot;
  const end = { x: 2.7 * slot, y: castTop - (L.wide ? 32 : 18) };
  const up = Math.min(bench.y - 14, y - 12);
  return {
    end,
    d: [
      `M${x} ${y}`,
      `C${x + (gap - x) * 0.45} ${y} ${gap} ${y} ${gap} ${up}`,
      `C${gap} ${up - 12} ${over} ${tray.y + tray.h + 6} ${over} ${tray.y + tray.h - 8}`,
      `L${over} ${tray.y - 20}`,
      `C${over} ${card.y + card.h * 0.5} ${out} ${card.y + card.h * 0.7} ${out} ${tableTop}`,
      `C${out} ${tableTop - castH * 0.5} ${end.x + 14} ${castTop + 20} ${end.x} ${end.y}`,
    ].join(" "),
  };
}
