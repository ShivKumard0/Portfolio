/*
 * What you copied is in your hand: a cloth label with the words on it flies to the pointer and hangs there
 * on a red thread. The next press cuts the thread. It never takes a press itself, and it is only ever
 * there for a mouse that has just copied something.
 */
export interface Hand {
  x: number;
  y: number;
  at: number;
}

/** The thread is as long as it takes to hang clear of the words below, px. */
const SHORT = 30;
const LONGEST = 110;
/** From the tip of the pointer to the knot, clear of the arrow. */
const KNOT = { x: 5, y: 17 };
const GRAVITY = 2400;
const DAMPING = 7;
/** Seconds. */
const STEP = 1 / 120;
/** A label this wide is hard to read when it stands steeper. */
const MOST = (32 * Math.PI) / 180;
const FLIGHT = 320;
/** Long enough to read an address, short enough not to be in the way. */
const STAYS = 2500;
/** Words that are not the email or the letter are cut to this many letters. */
const LETTERS = 28;

/** Ends the label that hangs now. `gone`: without the fall. */
let end: ((gone?: boolean) => void) | null = null;
export const letGo = (gone?: boolean) => end?.(gone);

/** Something here is there to be read or pressed. Outside the window nothing can hang either. */
const taken = (x: number, y: number) => {
  const el = document.elementFromPoint(x, y);
  return !el || !!el.closest("a, button, label, input, textarea, select, img") || [...el.childNodes].some((n) => n.nodeType === 3 && n.nodeValue!.trim());
};

const shorten = (words: string) => {
  const flat = words.replace(/\s+/g, " ").trim();
  if (flat.length <= LETTERS) return flat;
  return `${flat.slice(0, LETTERS).replace(/[\s.,;:]+\S*$/, "")}…`;
};
/** Fast out of the cloth, a little past the hand, and back. */
const fly = (t: number) => 1 + 1.9 * (t - 1) ** 3 + 0.9 * (t - 1) ** 2;

function hang(words: string, hand: Hand, from: DOMRect) {
  end?.(true);
  const el = document.createElement("div");
  el.className = "in-hand";
  el.ariaHidden = "true";
  const line = document.createElement("i");
  const label = document.createElement("b");
  const text = document.createElement("span");
  text.textContent = words;
  label.append(text);
  el.append(line, label);
  document.body.append(el);
  // Above an open dialog too, where the browser can do that.
  if (el.showPopover) {
    el.popover = "manual";
    el.showPopover();
  }
  const half = label.offsetWidth / 2;

  let [x, y] = [hand.x, hand.y];
  // Under the knot, or to one side of it, or lower: the first place where it covers nothing.
  let [long, aside] = [SHORT, 0];
  find: for (let l = SHORT; l <= LONGEST; l += 10)
    for (const s of [0, half - 14, 14 - half])
      if (![-1, -0.5, 0, 0.5, 1].some((i) => [0, 17, 34].some((j) => taken(x + KNOT.x + s + half * i, y + KNOT.y + l + j)))) {
        [long, aside] = [l, s];
        break find;
      }
  el.style.setProperty("--l", `${long}px`);
  let moved = 0;
  let frame = 0;
  let last = performance.now();
  const born = last;
  /** Where the knot was a frame ago and how fast it went, px and px a second. */
  let [was, pace] = [0, 0];
  /** How far the label leans, and how fast it swings, in radians. */
  let [turn, spin] = [0, 0];

  let at = { x: 0, y: 0 };
  const pose = (drop = 0, more = 0) => `translate(${at.x.toFixed(1)}px,${(at.y + drop).toFixed(1)}px) rotate(${(turn + more).toFixed(4)}rad)`;
  const place = (kx: number, ky: number) => {
    at = { x: kx, y: ky };
    el.style.transform = pose();
    // Near the edge of the window the label slides along its thread, so that all of it can be read.
    const slide = Math.round(Math.max(8 + half - kx, Math.min(innerWidth - 8 - half - kx, aside)));
    if (Math.abs(slide) < half) label.style.translate = `${slide}px`;
  };
  const start = { x: from.left + from.width / 2, y: from.top + from.height / 2 - long - 17 };

  /** A weight on a line. It stays behind when the hand sets off, runs on when the hand stops, and hangs still in the end. */
  const swing = (kx: number, time: number) => {
    // A mouse is heard of in jerks, and the cloth should not feel each one.
    const now = pace + ((kx - was) / time - pace) * 0.5;
    spin += ((now - pace) * Math.cos(turn)) / (long + 16);
    pace = now;
    for (let t = 0; t < time; t += STEP) {
      spin -= ((GRAVITY / (long + 16)) * Math.sin(turn) + DAMPING * spin) * STEP;
      turn += spin * STEP;
      if (Math.abs(turn) > MOST) (turn = Math.sign(turn) * MOST), (spin = 0);
    }
  };

  const tick = (now: number) => {
    frame = 0;
    const gap = Math.min(0.05, (now - last) / 1000);
    last = now;
    const t = Math.min(1, (now - born) / FLIGHT);
    const [kx, ky] = [x + KNOT.x, y + KNOT.y];
    if (t < 1) {
      const p = fly(t);
      // It leans back while it flies, and that is the first swing.
      turn = (kx < start.x ? -0.3 : 0.3) * Math.sin((Math.PI / 2) * t);
      line.style.transform = `scaleY(${Math.max(0, (t - 0.35) / 0.65).toFixed(2)})`;
      place(start.x + (kx - start.x) * p, start.y + (ky - start.y) * p);
    } else {
      line.style.transform = "";
      swing(kx, gap);
      place(kx, ky);
    }
    was = kx;
    if (t < 1 || now - moved < 120 || Math.abs(turn) > 0.005 || Math.abs(spin) > 0.03) frame = requestAnimationFrame(tick);
  };
  const wake = () => {
    if (frame) return;
    last = performance.now() - 8;
    frame = requestAnimationFrame(tick);
  };
  const onMove = (e: PointerEvent) => {
    [x, y] = [e.clientX, e.clientY];
    moved = performance.now();
    wake();
  };
  const onKey = (e: KeyboardEvent) => e.key === "Escape" && letGo();
  // You are about to paste.
  const onOver = (e: PointerEvent) => (e.target as Element).matches?.("input:not([type=range]), textarea") && letGo();
  const ears = new AbortController();
  const how = { passive: true, capture: true, signal: ears.signal };
  document.addEventListener("pointermove", onMove, how);
  document.addEventListener("pointerover", onOver, how);
  document.addEventListener("keydown", onKey, how);
  const timer = setTimeout(() => letGo(), STAYS);

  end = (gone) => {
    end = null;
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    ears.abort();
    if (gone) return el.remove();
    // Cut above the label: a loose end goes down with it.
    line.style.transform = "scaleY(.45)";
    line.style.transformOrigin = "bottom";
    const fall = [{ transform: pose() }, { transform: pose(260, turn < 0 ? -0.44 : 0.44) }];
    el.animate(fall, { duration: 420, easing: "cubic-bezier(.5,0,.9,.6)", fill: "forwards" });
    el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 140, delay: 280, fill: "forwards" }).onfinish = () => el.remove();
  };
  place(start.x, start.y);
  wake();
}

/** Waits for something to be copied, until `signal`. `hand` is where the mouse was last, or null when nothing may move. */
export function copied(hand: () => Hand | null, signal: AbortSignal) {
  let asking = 0;
  /** The clipboard answers late and may refuse, so the page's own message is what counts. */
  const onClick = (e: MouseEvent) => {
    const button = (e.target as Element).closest?.("button");
    const what = button?.innerText.match(/^Copy\b.*\b(email|letter)\b/i)?.[1].toLowerCase();
    if (!what || !e.detail || (e as PointerEvent).pointerType === "touch" || !hand()) return;
    const mail = what === "email" && document.querySelector(".end-email");
    const words = mail ? mail.textContent : "Your letter";
    let from = button!.getBoundingClientRect();
    const box = mail && mail.getBoundingClientRect();
    if (box && box.top > 0 && box.bottom < innerHeight) from = box;
    const until = performance.now() + 600;
    clearInterval(asking);
    asking = window.setInterval(() => {
      const said = document.querySelector("#root > [role=status]")?.textContent ?? "";
      const yes = said.toLowerCase().includes(`${what} copied`);
      if (yes || performance.now() > until) clearInterval(asking);
      const at = hand();
      if (yes && words && at) hang(words, at, from);
    }, 60);
  };
  let twice = 0;
  const onCopy = () => {
    const at = hand();
    const words = getSelection();
    if (!at || twice > 1 || performance.now() - at.at > 20000 || !words?.rangeCount || words.isCollapsed) return;
    if (document.activeElement?.matches("input, textarea")) return;
    const text = shorten(String(words));
    if (!text) return;
    twice++;
    const box = words.getRangeAt(0).getBoundingClientRect();
    hang(text, at, new DOMRect(at.x - 1, Math.max(box.top, Math.min(box.bottom, at.y)), 2, 0));
  };
  // In the capture phase, because the search keeps its clicks to itself.
  document.addEventListener("click", onClick, { capture: true, signal });
  document.addEventListener("copy", onCopy, { signal });
  signal.onabort = () => clearInterval(asking);
}
