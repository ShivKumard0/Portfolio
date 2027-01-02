import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";
import { onPageScroll } from "../../ui/scroll/page";
import { onRevive } from "../../ui/revive";
import { rng } from "../../ui/weave";

/*
 * The red carpet. A roll of lac and turmeric ikat lies just under the woven border. The page carries it
 * in; once it reaches the foot of the window it stays there and turns, one pixel of cloth for one pixel
 * of page, and gets thinner until nothing is left. The cloth it has just laid still shows its pattern,
 * behind the heading and the photos, and that fades into the section's own red ground.
 */

const PIN = "(min-width: 768px) and (min-height: 520px)";
/** Room above the roll for the shade it throws on the cloth behind it. */
const SHADE = 46;
/** Plain red between the woven border and the roll, so that they are two things. */
const GAP = 12;
/** How far up the laid cloth keeps its pattern. */
const LAID = 92;
/** One repeat of the pattern down the cloth, px. */
const ROW = 92;
const BAND = 34;
const REPEAT = (ROW + BAND) * 2;
const SPARE = 30;

const FIELD = "#a51f50";
const DARK = "#430a24";
const LAC = "#e0467f";
const TURMERIC = "#ffc63d";
const COTTON = "#f7eee6";
const MADDER = "#d9501f";

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mod = (v: number, n: number) => ((v % n) + n) % n;

function colourAt(x: number, y: number) {
  y = mod(y, REPEAT);
  const second = y >= ROW + BAND;
  y %= ROW + BAND;
  if (y >= ROW) {
    const b = y - ROW;
    if (b < 3 || b >= BAND - 3) return TURMERIC;
    if (b < 6 || b >= BAND - 6) return DARK;
    const k = mod(b + Math.abs(mod(x, 30) - 15), 22);
    return k < 8 ? LAC : k < 11 ? COTTON : k < 18 ? DARK : TURMERIC;
  }
  const px = mod(x + (second ? 48 : 0), 96);
  const s = Math.abs(px - 48) / 48 + Math.abs(y - ROW / 2) / (ROW / 2);
  if (s < 0.14) return DARK;
  if (s < 0.34) return TURMERIC;
  if (s < 0.44) return DARK;
  if (s < 0.56) return COTTON;
  if (s < 0.84) return second ? MADDER : LAC;
  if (s < 0.94) return TURMERIC;
  if (s < 1.06) return DARK;
  if (s > 1.72) return TURMERIC;
  if (s > 1.58) return DARK;
  return FIELD;
}

/** The cloth, woven once, one repeat long and a little more, so that it can turn without a seam. */
function weaveCloth(width: number, ratio: number) {
  const cloth = document.createElement("canvas");
  cloth.width = Math.round(width * ratio);
  cloth.height = Math.round((REPEAT + SPARE) * ratio);
  const ctx = cloth.getContext("2d");
  if (!ctx) return null;
  ctx.scale(ratio, ratio);
  const random = rng(23);
  const thread = 2.6;
  const H = REPEAT + SPARE;
  let drift = 0;
  for (let x = 0; x < width; x += thread) {
    drift = drift * 0.5 + (random() + random() + random() - 1.5) * 3;
    let start = 0;
    let last = "";
    for (let y = 0; y <= H + 2; y += 2) {
      const c = y <= H ? colourAt(x, y + drift) : "";
      if (c === last) continue;
      if (last) {
        ctx.fillStyle = last;
        ctx.fillRect(x, start, thread + 0.4, y - start + 0.3);
      }
      start = y;
      last = c;
    }
    ctx.fillStyle = "rgba(40,2,20,.26)";
    ctx.fillRect(x + thread * 0.72, 0, thread * 0.28, H);
    ctx.fillStyle = "rgba(255,235,240,.12)";
    ctx.fillRect(x + thread * 0.1, 0, thread * 0.28, H);
  }
  ctx.fillStyle = "rgba(40,2,20,.17)";
  for (let y = 0; y < H; y += 3) ctx.fillRect(0, y, width, 1);

  // Slack in the cloth: long soft swells that go round with it. Without them it reads as a printed pipe.
  const w = Math.ceil(width / 12);
  const h = Math.ceil(H / 6);
  const small = document.createElement("canvas");
  small.width = w;
  small.height = h;
  const soft = small.getContext("2d");
  if (!soft) return cloth;
  const img = soft.createImageData(w, h);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const v = ((j * 6) / REPEAT) * Math.PI * 2;
      const u = i * 12;
      const s =
        Math.sin(u / 118 + v) * 0.5 + Math.sin(u / 57 - v * 2 + 1.3) * 0.32 + Math.sin(u / 29 + v * 3 + 4) * 0.2;
      const at = (j * w + i) * 4;
      const lit = s > 0;
      img.data[at] = lit ? 255 : 26;
      img.data[at + 1] = lit ? 214 : 0;
      img.data[at + 2] = lit ? 224 : 14;
      img.data[at + 3] = Math.min(255, Math.abs(s) * (lit ? 58 : 132));
    }
  soft.putImageData(img, 0, 0);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(small, 0, 0, w * 12, h * 6);
  return cloth;
}

/** Light from the stage: above and in front. Filled over the round of the roll, top to bottom. */
function light(ctx: CanvasRenderingContext2D, top: number, d: number, width: number) {
  const dark = ctx.createLinearGradient(0, top, 0, top + d);
  const sheen = ctx.createLinearGradient(0, top, 0, top + d);
  for (let i = 0; i <= 28; i++) {
    const t = i / 28;
    const s = t * 2 - 1;
    const out = Math.sqrt(1 - s * s); // how far this part faces the reader
    const diff = Math.max(0, -s * 0.5 + out * 0.866);
    // The far edge falls away from the eye, and a little red comes back up off the floor.
    const rim = (1 - out) ** 2 * (s < 0 ? 0.55 : 0);
    const bounce = Math.max(0, s - 0.8) * 0.7;
    dark.addColorStop(t, `rgba(24,2,14,${clamp((1 - diff) * 1.02 + rim - bounce).toFixed(3)})`);
    sheen.addColorStop(t, `rgba(255,232,214,${(diff ** 20 * 0.44).toFixed(3)})`);
  }
  ctx.fillStyle = dark;
  ctx.fillRect(0, top - 3, width, d + 3);
  ctx.fillStyle = sheen;
  ctx.fillRect(0, top, width, d);
}

export function Carpet() {
  const reduce = useReducedMotion();
  const box = useRef<HTMLSpanElement>(null);
  const ref = useRef<HTMLCanvasElement>(null);
  const floorBox = useRef<HTMLSpanElement>(null);
  const floorRef = useRef<HTMLCanvasElement>(null);
  const [near, setNear] = useState(false);

  // Woven only when the reader is within two windows of it.
  useEffect(() => {
    const el = box.current;
    if (!el || reduce) return;
    const io = new IntersectionObserver((es) => setNear(es[es.length - 1].isIntersecting), {
      rootMargin: "1400px 0px",
    });
    io.observe(el);
    return () => io.disconnect();
  }, [reduce]);

  useEffect(() => {
    const canvas = ref.current;
    const holder = box.current;
    const section = holder?.parentElement;
    const ctx = canvas?.getContext("2d");
    const floor = floorRef.current;
    const under = floor?.getContext("2d");
    if (!canvas || !holder || !section || !ctx || !floor || !under || !near || reduce) return;

    let width = 0;
    let vh = 0;
    let full = 0;
    let end = 0;
    let ratio = 1;
    let cloth: HTMLCanvasElement | null = null;
    let painted = -1;
    let before: number | null = null;
    /** True after a jump into the middle of it: the carpet is then already laid. */
    let skip = false;
    let held = 0;

    const size = () => {
      const pinned = window.matchMedia(PIN).matches;
      vh = document.documentElement.clientHeight;
      full = pinned ? Math.round(clamp(vh * 0.135, 72, 124)) : 50;
      // Gone just before the photos start to travel; on a phone, before the heading is being read.
      end = pinned ? Math.round((vh - 72) * 0.9) : Math.round(Math.min(vh * 0.6, section.offsetHeight));
      holder.style.height = `${end + SHADE - GAP}px`;
      canvas.style.height = `${full + SHADE}px`;
      floorBox.current!.style.height = `${end + LAID - GAP}px`;
      floor.style.height = `${full + LAID}px`;
      const w = section.clientWidth;
      const r = Math.min(1.5, window.devicePixelRatio || 1);
      if (w !== width || r !== ratio) cloth = null;
      width = w;
      ratio = r;
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round((full + SHADE) * ratio);
      floor.width = width;
      floor.height = full + LAID;
      painted = -1;
    };

    /** The cloth that lies there already. `d`: how thick the roll is, `laid`: how far down its foot is. */
    const lay = (laid: number, d: number, k: number) => {
      const h = full + LAID;
      under.globalCompositeOperation = "source-over";
      under.clearRect(0, 0, width, h);
      if (!cloth || d < 1) return;
      const foot = h - d + 6;
      const border = h - laid; // the section starts here
      const from = Math.max(border, foot - LAID);
      const w = cloth.width;
      for (let y = from; y < foot; ) {
        const v = mod(y - border, REPEAT);
        const tall = Math.min(REPEAT - v, foot - y);
        under.drawImage(cloth, 0, v * ratio, w, tall * ratio, 0, y, width, tall);
        y += tall;
      }
      const fade = under.createLinearGradient(0, foot - LAID * (0.3 + 0.7 * k), 0, foot);
      fade.addColorStop(0, "rgba(0,0,0,0)");
      fade.addColorStop(1, "rgba(0,0,0,.42)");
      under.globalCompositeOperation = "destination-in";
      under.fillStyle = fade;
      under.fillRect(0, 0, width, h);
    };

    /** `e`: how much of the section is in the window, px. */
    const draw = (e: number) => {
      cloth ??= weaveCloth(width, ratio);
      const first = full + GAP;
      const laid = Math.max(first, e);
      if (!cloth || laid === painted) return;
      painted = laid;
      // As on any roll, the thickness goes with the square root of the cloth that is left.
      const d = full * Math.sqrt(clamp(1 - (laid - first) / (end - first)));
      const h = full + SHADE;
      const top = h - d;
      const r = d / 2;
      const k = d / full;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.clearRect(0, 0, width, h);
      lay(laid, d, k);
      if (d < 1) return;

      // The shade between the roll and the cloth it has just laid.
      const reach = SHADE * (0.35 + 0.65 * k);
      const g = ctx.createLinearGradient(0, top - reach, 0, top + 4);
      g.addColorStop(0, "rgba(20,0,10,0)");
      g.addColorStop(0.5, "rgba(20,0,10,.14)");
      g.addColorStop(0.8, "rgba(20,0,10,.46)");
      g.addColorStop(1, "rgba(20,0,10,.88)");
      ctx.fillStyle = g;
      ctx.fillRect(0, top - reach, width, reach + 4);

      ctx.save();
      // The edge is cloth, so it is never quite straight, and its swells go round with the roll.
      const a = 1.5 * k;
      const turn = laid / Math.max(r, 8);
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = 0; x <= width + 24; x += 24)
        ctx.lineTo(x, top + a + a * (Math.sin(x / 118 + turn) * 0.6 + Math.sin(x / 47 - turn * 2) * 0.4));
      ctx.lineTo(width, h);
      ctx.closePath();
      ctx.clip();

      // Thin slices, each squeezed by how far the surface has turned away.
      const step = 1 / ratio;
      for (let y = 0; y < d; y += step) {
        const s = clamp((y + step / 2) / r - 1, -0.9995, 0.9995);
        const tall = Math.min(SPARE - 2, step / Math.sqrt(1 - s * s));
        const v = mod(r * Math.asin(s) - laid - tall / 2, REPEAT);
        ctx.drawImage(cloth, 0, v * ratio, cloth.width, Math.max(1, tall * ratio), 0, top + y, width, step + 0.35);
      }
      light(ctx, top, d, width);
      // The light falls on the middle of the room.
      const side = ctx.createLinearGradient(0, 0, width, 0);
      side.addColorStop(0, "rgba(24,2,14,.42)");
      side.addColorStop(0.3, "rgba(24,2,14,0)");
      side.addColorStop(0.7, "rgba(24,2,14,0)");
      side.addColorStop(1, "rgba(24,2,14,.42)");
      ctx.fillStyle = side;
      ctx.fillRect(0, top, width, d);
      ctx.restore();
    };

    const shown = () => vh - section.getBoundingClientRect().top;
    const inside = (e: number) => e > 0 && e < end;
    const scroll = () => {
      const e = shown();
      // Back, or a deep link, sets the reader down in one step.
      if (before !== null && Math.abs(e - before) > vh * 0.8) skip = true;
      before = e;
      if (!inside(e)) skip = false;
      const on = inside(e) && !skip && !held;
      canvas.style.visibility = floor.style.visibility = on ? "visible" : "hidden";
      if (on) draw(e);
    };

    // A jump from the menu may slide through the whole range. No roll until the page is at rest again.
    const wait = () => {
      clearTimeout(held);
      held = window.setTimeout(() => {
        held = 0;
        window.removeEventListener("scroll", wait);
        skip = inside(shown());
        scroll();
      }, 260);
    };
    const jumped = () => {
      window.addEventListener("scroll", wait, { passive: true });
      wait();
      scroll();
    };
    const fresh = () => {
      before = null; // a new window size moves the page too, and that is no jump
      size();
      scroll();
    };

    size();
    const ro = new ResizeObserver(fresh);
    ro.observe(section);
    window.addEventListener("resize", fresh);
    window.addEventListener("near", jumped);
    const early = window.setTimeout(() => (cloth ??= weaveCloth(width, ratio)), 60);
    const off = onPageScroll(scroll);
    const revived = onRevive(() => {
      cloth = null;
      painted = -1;
      scroll();
    });
    return () => {
      off();
      revived();
      clearTimeout(early);
      clearTimeout(held);
      ro.disconnect();
      window.removeEventListener("scroll", wait);
      window.removeEventListener("resize", fresh);
      window.removeEventListener("near", jumped);
      canvas.style.visibility = floor.style.visibility = "hidden";
      canvas.width = floor.width = 0;
    };
  }, [near, reduce]);

  if (reduce) return null;
  const hidden = { visibility: "hidden" } as const;
  // Spans, because others find the hall as the first div of the section. The floor comes before the hall
  // in the page, so it lies behind it.
  return (
    <>
      <span
        ref={floorBox}
        aria-hidden
        className="pointer-events-none absolute inset-x-0 flex flex-col justify-end"
        style={{ top: GAP - LAID, height: "60vh" }}
      >
        <canvas ref={floorRef} className="sticky bottom-0 block w-full shrink-0" style={hidden} />
      </span>
      <span
        ref={box}
        aria-hidden
        data-carpet
        className="pointer-events-none absolute inset-x-0 z-[4] flex flex-col justify-end"
        style={{ top: GAP - SHADE, height: "60vh" }}
      >
        <canvas ref={ref} className="sticky bottom-0 block w-full shrink-0" style={hidden} />
      </span>
    </>
  );
}
