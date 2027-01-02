import { KEEP } from "../revive";
import { FOUR, MOTIF, weave } from "../weave";
import type { Stop } from "./page";

/*
 * A long jump. A cloth in the colour of the place is drawn across the window with its name on it, the page
 * moves while nobody can see it, and the cloth goes on out the other side. Under 0.7s from press to place.
 * Any wheel, key or touch takes it away at once.
 */
const IN = 190;
const OUT = 250;
/** The longest it waits for the pieces of that section to be built, ms. */
const HOLD = 200;
const HANDS = ["wheel", "touchstart", "pointerdown", "keydown"] as const;

let edge: HTMLCanvasElement | null = null;
/** The woven edge. Made once for a window, and already when a link is pointed at. */
export function readyCut() {
  const wide = window.innerWidth;
  const tall = wide < 768 ? 30 : 44;
  const ratio = Math.min(1.5, window.devicePixelRatio || 1);
  if (edge?.dataset.size !== `${wide}x${ratio}`) {
    edge = document.createElement("canvas");
    edge.dataset.size = `${wide}x${ratio}`;
    edge.width = Math.round(wide * ratio);
    edge.height = Math.round(tall * ratio);
    edge.style.cssText = `display:block;width:${wide}px;height:${tall}px`;
    const g = edge.getContext("2d", KEEP)!;
    g.scale(ratio, ratio);
    weave(g, { x: 0, y: 0, w: wide, h: tall }, 2.6, MOTIF.diamonds, FOUR, 11, 0.16);
  }
  return { edge: edge!, tall };
}

let end = () => {};
/** Takes the cloth away without waiting for it. */
export const dropCut = () => end();

const light = (hex: string) => parseInt(hex.slice(1, 3), 16) > 128;

/** `land` moves the page. It is called exactly once, unless another jump comes first. */
export function cutTo(stop: Stop, down: boolean, section: HTMLElement, land: () => void) {
  end();
  const { edge, tall } = readyCut();
  const hem = document.querySelector("[data-hem]");
  const head = Math.ceil(hem?.getBoundingClientRect().bottom ?? 72);
  const room = window.innerHeight - head;
  const far = (room + tall) * (down ? 1 : -1);

  const frame = document.createElement("div");
  frame.setAttribute("aria-hidden", "true");
  frame.dataset.across = "";
  frame.style.cssText = `position:fixed;inset:${head}px 0 0;z-index:65;overflow:hidden;pointer-events:none`;
  const cloth = document.createElement("div");
  cloth.style.cssText = `position:absolute;left:0;right:0;top:${-tall}px;height:${room + 2 * tall}px;background:repeating-linear-gradient(90deg,rgb(140 150 220 / 0.13) 0 1px,transparent 1px 4px) ${stop.ground};will-change:transform`;
  const other = document.createElement("canvas");
  other.width = edge.width;
  other.height = edge.height;
  other.style.cssText = `${edge.style.cssText};position:absolute;bottom:0`;
  other.getContext("2d", KEEP)!.drawImage(edge, 0, 0);
  const name = document.createElement("div");
  name.className = "wrap font-display";
  name.textContent = stop.name;
  name.style.cssText =
    `position:absolute;left:0;right:0;top:50%;transform:translateY(-54%);font-weight:800;line-height:1;white-space:nowrap;` +
    `font-size:${window.innerWidth < 768 ? "15vw" : "clamp(56px, 11vw, 170px)"};color:${light(stop.ground) ? "#1b2160" : "#fff"}`;
  cloth.append(edge, name, other);
  frame.append(cloth);
  document.body.append(frame);

  let landed = false;
  let timer = 0;
  const arrive = () => {
    if (landed) return;
    landed = true;
    land();
  };
  const off = () => {
    clearTimeout(timer);
    HANDS.forEach((h) => window.removeEventListener(h, now, true));
    frame.remove();
    end = () => {};
  };
  /** The reader takes over: they are there, and the cloth is gone. */
  const now = () => {
    off();
    arrive();
  };
  end = off;

  const leave = () => {
    const go = cloth.animate([{ transform: "none" }, { transform: `translateY(${-far}px)` }], { duration: OUT, easing: "cubic-bezier(.5,0,.7,.4)", fill: "forwards" });
    go.onfinish = off;
  };
  const come = cloth.animate([{ transform: `translateY(${far}px)` }, { transform: "none" }], { duration: IN, easing: "cubic-bezier(.3,0,.2,1)", fill: "both" });
  come.onfinish = () => {
    if (!frame.isConnected) return;
    arrive();
    const begun = performance.now();
    const look = () => {
      const foot = window.innerHeight;
      const empty = [...section.querySelectorAll("[data-near=waiting]")].some((n) => {
        const { top, bottom } = n.getBoundingClientRect();
        return top < foot && bottom > head;
      });
      if (empty && performance.now() - begun < HOLD) timer = window.setTimeout(look, 30);
      else requestAnimationFrame(() => frame.isConnected && leave());
    };
    timer = window.setTimeout(look, 60);
  };
  // A frame late, or the press that asked for the jump would end it.
  requestAnimationFrame(() => frame.isConnected && HANDS.forEach((h) => window.addEventListener(h, now, { capture: true, passive: true })));
}
