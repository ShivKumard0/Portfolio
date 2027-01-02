/*
 * The cursors. Over a piece the cursor is a tool that says what can be done with it: a hand lifts, a needle
 * is pulled along its line, a finger presses, a counting glass opens. They are the browser's own cursors, so
 * they move with the system pointer. Words, links, buttons and fields keep the system pointer.
 */
const INK = "#12164a";
const COTTON = "#fffefa";
const TURMERIC = "#ffc63d";
const LAC = "#e0467f";

/** A glove with a thimble on its long finger, drawn as thick lines: once in ink and once, thinner, in cotton. */
function hand(fingers: string, [x, y]: [number, number]) {
  const palm = "M11.6 16.5H23V21.5L21.4 25H13.2L10.6 21.4z";
  const cuff = "M12.4 25.4h9.8v3.6h-9.8z";
  const lines = (colour: string, width: number) => `<path d="${fingers}" stroke="${colour}" stroke-width="${width}"/>`;
  return (
    `<g stroke-linecap="round" stroke-linejoin="round" fill="none">${lines(COTTON, 9)}<path d="${palm}${cuff}" stroke="${COTTON}" stroke-width="5"/>${lines(INK, 6.6)}` +
    `<path d="${palm}" fill="${COTTON}" stroke="${INK}" stroke-width="3.2"/>${lines(COTTON, 3.6)}<path d="${palm}" fill="${COTTON}"/></g>` +
    `<g stroke="${INK}" stroke-width="1.5" stroke-linejoin="round"><path d="${cuff}" fill="${LAC}"/>` +
    `<path d="M${x - 3.1} ${y + 5.6}v-4a3.1 3.1 0 0 1 6.2 0v4z" fill="${TURMERIC}"/></g><path d="M${x - 2.6} ${y + 4.1}h5.2" stroke="#7a4a1e"/>`
  );
}

/**
 * A threaded needle between two arrowheads: one dark shape with a cotton edge, like the system's own arrows, so
 * it also shows on woven borders and on indigo. It lies beside the point it takes, under it or to the right, so
 * the word or the arrow there can still be read, and its thread runs up to that point. `to` is the end it leans
 * to, `held` pulls the thread straight.
 */
function needle(upright: boolean, to = 0, held = false) {
  const lean = `transform="translate(${1.2 * to})"`;
  const thread = `<path ${lean} d="M${held ? "15 8.5L" : "16 8.5C20 12.5 9 13 "}11.5 22" `;
  const body = `<path ${lean} d="M8.6 22C8.6 18.4 12 18.1 14.5 18.9L24.4 22L14.5 25.1C12 25.9 8.6 25.6 8.6 22z" `;
  const [left, right] = ["M7.4 16V28L2.4 22z", "M24.6 16V28L29.6 22z"];
  const fill = (end: number) => (held || to === end ? TURMERIC : INK);
  const all =
    `<g stroke="${COTTON}">${thread}stroke-width="5.6"/><path d="${left}${right}" stroke-width="5"/>${body}stroke-width="5.4"/></g>${thread}stroke="${LAC}" stroke-width="3"/>` +
    `<g stroke="${INK}" stroke-width="1.5"><path d="${left}" fill="${fill(-1)}"/><path d="${right}" fill="${fill(1)}"/>${body}fill="${INK}"/></g><path ${lean} d="M11.6 22h3" stroke="${COTTON}" stroke-width="2"/>`;
  return `<g fill="none" stroke-linecap="round" stroke-linejoin="round"${upright ? ' transform="rotate(-90 16 16)"' : ""}>${all}</g>`;
}

const glass = (more: boolean) =>
  `<g stroke-linecap="round" fill="none"><path d="M19.5 19.5L27 27" stroke="${COTTON}" stroke-width="9"/><circle cx="12.5" cy="12.5" r="10" fill="${COTTON}" stroke="${COTTON}" stroke-width="5"/><path d="M19.5 19.5L27 27" stroke="${INK}" stroke-width="6.6"/><path d="M20 20L27 27" stroke="#c98b4b" stroke-width="3.6"/>` +
  `<circle cx="12.5" cy="12.5" r="8.8" stroke="${INK}" stroke-width="5"/><circle cx="12.5" cy="12.5" r="8.8" stroke="${TURMERIC}" stroke-width="2.2"/>` +
  `<path d="${more ? "M12.5 8.3v8.4" : ""}M8.3 12.5h8.4" stroke="${INK}" stroke-width="2.2"/></g>`;

const picture = (drawing: string, width = 32, height = 32) =>
  `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${drawing}</svg>`)}")`;
/** 32px and never more: bigger cursors are dropped near the edge of the window. */
const cursor = (drawing: string, spot: string, keyword: string) => `${picture(drawing)} ${spot}, ${keyword}`;
/** The one that leads a seam under words, for answers.css: dark with a cotton edge too. */
const LEADER = picture(
  `<g stroke="${COTTON}" stroke-linecap="round" stroke-linejoin="round"><path d="M1.5 5C1.5 2 3.5 1.3 7 1.8L28 5L7 8.2C3.5 8.7 1.5 8 1.5 5z" fill="${INK}" stroke-width="3" paint-order="stroke"/><path d="M5 5h3" stroke-width="1.6"/></g>`,
  30,
  10
);

const grip = (fingers: string, thimble: [number, number], keyword = "grab") => cursor(hand(fingers, thimble), "15 15", keyword);
const POINTING = "M16.6 14V18M20.4 14.8L20.2 18M23.8 16.4L23.2 19M7 17.6L11.6 22";
const point = (y: number) => cursor(hand(`M12.4 ${y}V17${POINTING}`, [12.4, y - 3.1]), "12 1", "pointer");
const pull = (upright: boolean, to?: number, held?: boolean) => cursor(needle(upright, to, held), upright ? "4 16" : "16 4", upright ? "ns-resize" : "ew-resize");

interface Tool {
  on: string[];
  rest: string;
  /** What it does by itself when the hand arrives: picture and time, ms. The last one puts it back to rest. */
  steps?: [name: string, at: number, picture?: string][];
  held?: string;
}

const needles = (upright: boolean): Pick<Tool, "rest" | "steps" | "held"> => ({
  rest: pull(upright),
  steps: [["a", 80, pull(upright, -1)], ["b", 210, pull(upright, 1)], ["", 340]],
  held: pull(upright, 0, true),
});

/** Where two fit one element, the later one counts. */
const TOOLS: Tool[] = [
  {
    on: [".cursor-grab"],
    rest: grip("M10.6 9L12 17M15.4 7L15.6 17M20.2 8.4L19.4 17M24.4 12L22.8 18M6 16.6L11.4 22", [15.4, 4.2]),
    steps: [
      ["a", 80, grip("M11 11.2L11.9 17M15.4 9.8L15.6 17M19.9 10.7L19.4 17M23.8 13.3L22.7 18M7.2 17.2L11.6 21.5", [15.4, 6.9])],
      ["", 190],
      ["a", 300],
      ["", 410],
    ],
    held: grip("M11.4 13.4L11.8 17M15.5 12.6L15.6 17M19.6 13L19.4 17M23.2 14.6L22.6 18M8.6 17.8L11.8 21", [15.5, 9.6], "grabbing"),
  },
  {
    on: ["[data-lnt] .cursor-grab", "#case-onc .cursor-grab", "#case-cittaa .cursor-grab", ".pc-rider", ".req-paper", ".strip-grab"],
    ...needles(false),
  },
  { on: ["#case-sel div.cursor-grab", ".mo-grip", ".mo-reach"], ...needles(true) },
  {
    // A thing on the desk that is turned over cannot be dragged, only turned back.
    on: ["button.pp-card", ".hall", ".pc-stage button:where(:not(.yd-shop, .sewn, .mo-grip, :disabled, [aria-disabled=true]))", "[data-cursor]", "[data-desk] button[aria-pressed=true]"],
    rest: point(6),
    held: point(9),
  },
  { on: [".photo", ".strip-grab .photo"], rest: cursor(glass(true), "12 12", "zoom-in") },
  // These two can also be set moving from a place where the hand first only pressed.
  { on: [".strip-held", ".strip-held .photo", "#case-cittaa .cursor-grabbing"], rest: pull(false, 0, true) },
  { on: [".room"], rest: cursor(glass(false), "12 12", "zoom-out") },
  // The words and the photo itself do not close the room.
  { on: [".room-name", ".room-pic"], rest: "default" },
];

/** All of it is one sheet made here, so if this never runs, the page keeps the cursors it had. */
export function lay() {
  const style = document.createElement("style");
  const rule = (on: string[], picture: string, state = "") => `${on.map((s) => `html ${s}${state}`).join()}{cursor:${picture}}`;
  let [rests, steps, holds] = ["", "", ""];
  TOOLS.forEach((t) => {
    rests += rule(t.on, t.rest);
    t.steps?.forEach(([name, , picture]) => picture && (steps += rule(t.on, picture, `[data-tool-step=${name}]`)));
    if (t.held) holds += rule(t.on, t.held, ":active");
  });
  style.textContent = `:root{--needle:${LEADER}}@media (hover:hover) and (pointer:fine) and (forced-colors:none) and (prefers-contrast:no-preference){${rests + steps + holds}}`;
  document.head.append(style);
  return () => style.remove();
}

const TWICE = 2;
const moving = TOOLS.filter((t) => t.steps);
const ANY = moving.flatMap((t) => t.on).join();
/** How often a piece has shown its gesture. One that was pressed needs it no more. */
let shown = new WeakMap<Element, number>();
let piece: HTMLElement | null = null;
let timers: number[] = [];

function rest() {
  timers.forEach(clearTimeout);
  timers = [];
  piece?.removeAttribute("data-tool-step");
}
/** Which tool a piece asks for. Of two, the later one. */
const toolOf = (el: Element) => moving.map((t) => el.matches(t.on.join())).lastIndexOf(true);

/** The mouse is now over this. On a piece that can be taken, its tool makes one small gesture. */
export function reach(target: Element | null, calm: boolean) {
  const next = target?.closest<HTMLElement>(ANY) ?? null;
  if (next === piece) return;
  rest();
  // A photo lies in the strip, but there the glass counts.
  piece = next;
  if (!next || calm || (shown.get(next) ?? 0) >= TWICE || target!.closest(".photo")) return;
  const steps = moving[toolOf(next)].steps!;
  timers = steps.map(([name, at], i) =>
    window.setTimeout(() => {
      // Bare wall between the numbers shows the plain arrow.
      if (next.style.cursor) return rest();
      if (!i) shown.set(next, (shown.get(next) ?? 0) + 1);
      if (name) next.dataset.toolStep = name;
      else next.removeAttribute("data-tool-step");
    }, at)
  );
}

/**
 * While a piece is carried this lies over the whole window and shows its tool, whatever is under the pointer on
 * the way. By then the piece has the pointer captured, so every move still goes to it.
 */
let cover: HTMLElement | null = null;
export function carry() {
  if (cover) document.body.append(cover);
}
/** Nothing is held any more. */
export function drop() {
  cover?.remove();
  cover = null;
}

export function grasp(target: Element, mouse: boolean) {
  const held = target.closest(ANY);
  if (!held) return;
  shown.set(held, TWICE);
  rest();
  // Bare wall and a card that is turned over are pressed, not taken.
  if (!mouse || !/^url.*[^r]$/.test(getComputedStyle(target).cursor)) return;
  cover = document.createElement("div");
  cover.style.cssText = `position:fixed;inset:0;z-index:2147483647;cursor:${moving[toolOf(held)].held}`;
  // A slider captures the pointer by itself and tells nobody.
  if (held.matches("input")) carry();
}

export function forget() {
  rest();
  drop();
  piece = null;
  shown = new WeakMap();
}
