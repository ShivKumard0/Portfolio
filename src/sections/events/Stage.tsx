import { PointerEvent, useCallback, useEffect, useLayoutEffect, useRef } from "react";
import { rng } from "../../ui/weave";
import { clamp, drawPull, tween } from "../../ui/scroll/pull";

const GROUND = "#3a0b1e";
const SHARP = 1.5;
/** A drag past this part of the width goes through. */
const ENOUGH = 0.25;
const PULL = { press: 340, arrive: 520, finish: 200, back: 180 };

/** How the reader asked for the photo now showing. */
export interface Ask {
  index: number;
  /** Where on the window the change starts, px from the left. */
  from: number;
  /** No pull: the photo just changes. Used while a finger runs along the prints. */
  cut?: boolean;
}

interface Drag {
  id: number;
  x: number;
  y: number;
  at: number;
  time: number;
  speed: number;
  to: number | null;
}

/**
 * The whole photo in the frame, never cropped. Where the photo is narrower than the frame, its edge runs
 * on as loose threads.
 */
function compose(canvas: HTMLCanvasElement, pic: HTMLImageElement, w: number, h: number, seed: number) {
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return false;
  ctx.fillStyle = GROUND;
  ctx.fillRect(0, 0, w, h);
  const { naturalWidth: pw, naturalHeight: ph } = pic;
  const k = Math.min(w / pw, h / ph);
  const [iw, ih] = [pw * k, ph * k];
  const [x, y] = [(w - iw) / 2, (h - ih) / 2];
  const random = rng(31 + seed);
  const across = x >= y;
  const gap = across ? x : y;
  if (gap > 2) {
    const run = across ? h : w;
    const src = across ? ph : pw;
    const pitch = Math.max(3, Math.round(w / 200));
    for (let a = 0; a < run; a += pitch) {
      const s = (a / run) * src;
      const sl = Math.min((pitch / run) * src, src - s);
      const thick = pitch - 1;
      for (const far of [false, true]) {
        const len = gap * (0.45 + 0.55 * random());
        if (across) ctx.drawImage(pic, far ? pw - 3 : 1, s, 2, sl, far ? x + iw : x - len, a, len, thick);
        else ctx.drawImage(pic, s, far ? ph - 3 : 1, sl, 2, a, far ? y + ih : y - len, thick, len);
      }
    }
    // The dye runs out towards the ends.
    const fade = across ? ctx.createLinearGradient(0, 0, w, 0) : ctx.createLinearGradient(0, 0, 0, h);
    const edge = gap / (across ? w : h);
    fade.addColorStop(0, `${GROUND}ff`);
    fade.addColorStop(edge, `${GROUND}66`);
    fade.addColorStop(1 - edge, `${GROUND}66`);
    fade.addColorStop(1, `${GROUND}ff`);
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, w, h);
  }
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(pic, x, y, iw, ih);
  return true;
}

/**
 * The big photo. At rest it is an ordinary image; a canvas behind it shows through only while one photo
 * pulls into the next. If the canvas or the script fails, the image is still there.
 */
export function Stage({
  photos,
  ask,
  still,
  hint,
  onShow,
}: {
  photos: { src: string; caption: string }[];
  ask: Ask;
  still: boolean;
  /** The photo a pointer is resting on in the prints, worth fetching now. */
  hint: number | null;
  onShow: (ask: Ask) => void;
}) {
  const { index } = ask;
  const frame = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const img = useRef<HTMLImageElement>(null);
  const pics = useRef(new Map<number, HTMLImageElement>());
  const live = useRef({
    /** The photo the canvas holds at rest. */
    shown: index,
    near: false,
    /** Lying loose below the window, waiting to be seen for the first time. */
    loose: false,
    stop: () => {},
    /** Counts every time the image is shown or hidden, so a late answer cannot undo a newer one. */
    turn: 0,
    /** A drag that was let go past halfway: how far it had got, and from where. */
    carry: null as null | { t: number; draw: (t: number) => void },
  });
  const drag = useRef<Drag | null>(null);
  const strips = useRef<{ to: number; draw: (t: number) => void } | null>(null);

  const load = useCallback(
    (i: number) => {
      let pic = pics.current.get(i);
      if (!pic) {
        pic = new Image();
        pic.src = photos[i].src;
        pics.current.set(i, pic);
      }
      return pic;
    },
    [photos]
  );

  const size = () => {
    const el = frame.current!;
    const ratio = Math.min(SHARP, window.devicePixelRatio || 1);
    return { w: Math.round(el.clientWidth * ratio), h: Math.round(el.clientHeight * ratio), ratio };
  };

  /** Puts photo `i` on the canvas, at rest. False if it cannot be drawn. */
  const paint = useCallback(
    (i: number) => {
      const pic = load(i);
      const { w, h } = size();
      return !!pic.naturalWidth && w > 0 && !!canvas.current && compose(canvas.current, pic, w, h, i);
    },
    [load]
  );

  /** Gets a change ready. The canvas can then show any moment of it. */
  const prepare = useCallback(
    (from: number | null, to: number, clientX?: number) => {
      const ctx = canvas.current?.getContext("2d");
      const { w, h, ratio } = size();
      const copy = (i: number) => {
        const c = document.createElement("canvas");
        return load(i).naturalWidth && compose(c, load(i), w, h, i) ? c : null;
      };
      const a = from === null ? null : copy(from);
      const b = copy(to);
      if (!ctx || !b || (from !== null && !a) || !w) return null;
      if (canvas.current!.width !== w) canvas.current!.width = w;
      if (canvas.current!.height !== h) canvas.current!.height = h;
      const box = frame.current!.getBoundingClientRect();
      const origin = clientX === undefined ? w / 2 : clamp((clientX - box.left) * ratio, 0, w);
      const narrow = box.width < 560;
      return (t: number) =>
        drawPull(ctx, w, h, a, b, t, {
          strip: (narrow ? 7 : 11) * ratio,
          amp: h * 0.15,
          origin,
          seed: 5 + to,
          fill: true,
        });
    },
    [load]
  );

  const cover = (on: boolean) => {
    live.current.turn++;
    if (img.current) img.current.style.opacity = on ? "0" : "";
  };

  /** Back to the plain image, once the browser has it ready to show. */
  const rest = useCallback(
    (i: number) => {
      const l = live.current;
      l.stop();
      l.stop = () => {};
      l.loose = false;
      if (l.near) paint(i);
      const turn = ++l.turn;
      const show = () => l.turn === turn && cover(false);
      if (img.current) img.current.decode().then(show, show);
    },
    [paint]
  );

  /**
   * The next photos either way are made ready before anyone asks. Once the reader has asked for one,
   * the others are fetched too, nearest first and one at a time.
   */
  const warm = useCallback(
    async (i: number, all = false) => {
      const n = photos.length;
      const step = (by: number) => load((i + by + n) % n).decode().catch(() => {});
      await Promise.all([step(1), step(-1)]);
      if (!all) return;
      for (let by = 2; by <= n / 2 && live.current.shown === i; by++) {
        for (const pic of [load((i + by) % n), load((i - by + n) % n)])
          if (!pic.complete) await new Promise((r) => (pic.onload = pic.onerror = r));
      }
    },
    [load, photos.length]
  );

  // A new photo was asked for.
  useLayoutEffect(() => {
    const l = live.current;
    const was = l.shown;
    if (was === index) return;
    l.stop();
    l.stop = () => {};
    l.shown = index;
    l.loose = false;
    const { carry } = l;
    l.carry = null;
    const end = () => {
      rest(index);
      warm(index, true);
    };
    if (carry) {
      l.stop = tween(PULL.finish, carry.t, 1, carry.draw, end);
      return;
    }
    if (!l.near || !paint(was)) {
      cover(false);
      return;
    }
    cover(true);
    let current = true;
    l.stop = () => (current = false);
    const go = () => {
      if (!current) return;
      const draw = still || ask.cut ? null : prepare(was, index, ask.from);
      if (draw) l.stop = tween(PULL.press, 0, 1, draw, end);
      else end();
    };
    load(index).decode().then(go, go);
  }, [index, ask, still, load, paint, prepare, rest, warm]);

  // Loads and draws only near the window, and lets go of the canvas when it is far.
  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    const l = live.current;
    let met = still;

    const ready = () => {
      if (!l.near) return;
      if (!met && el.getBoundingClientRect().top > window.innerHeight) {
        const draw = prepare(null, l.shown);
        if (draw) {
          draw(0);
          l.loose = true;
          cover(true);
          return;
        }
      }
      rest(l.shown);
    };
    const nearby = new IntersectionObserver(
      (entries) => {
        l.near = entries[entries.length - 1].isIntersecting;
        if (l.near) load(l.shown).decode().then(ready, ready);
        else {
          l.stop();
          l.loose = false;
          cover(false);
          if (canvas.current) canvas.current.width = 0;
        }
      },
      { rootMargin: "150% 0px" }
    );
    const seen = new IntersectionObserver(
      (entries) => {
        const last = entries[entries.length - 1];
        const passed = last.boundingClientRect.bottom < 0;
        if (last.intersectionRatio < 0.35 && !passed) return;
        seen.disconnect();
        met = true;
        const i = l.shown;
        if (!l.loose) return warm(i);
        const draw = passed ? null : prepare(null, i);
        l.stop = draw ? tween(PULL.arrive, 0, 1, draw, () => (rest(i), warm(i))) : l.stop;
        if (!draw) rest(i);
      },
      { threshold: [0, 0.35, 0.5] }
    );
    let last = "";
    const ro = new ResizeObserver(() => {
      const now = `${el.clientWidth}x${el.clientHeight}`;
      if (now === last) return;
      last = now;
      if (l.near && load(l.shown).naturalWidth) ready();
    });
    nearby.observe(el);
    seen.observe(el);
    ro.observe(el);
    return () => {
      nearby.disconnect();
      seen.disconnect();
      ro.disconnect();
      l.stop();
      l.loose = false;
      cover(false);
    };
  }, [still, load, prepare, rest, warm]);

  useEffect(() => {
    if (hint !== null) load(hint);
  }, [hint, load]);

  // ── Dragging the photo ─────────────────────────────────────

  const width = () => frame.current!.clientWidth;
  const far = (d: Drag, x: number) => Math.min(0.96, (Math.abs(x - d.x) / width()) * 1.5);

  const onDown = (e: PointerEvent) => {
    if (e.button || !e.isPrimary || photos.length < 2) return;
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, at: e.clientX, time: e.timeStamp, speed: 0, to: null };
  };

  const onMove = (e: PointerEvent) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.id) return;
    const dx = e.clientX - d.x;
    if (d.to === null) {
      if (Math.abs(dx) < 6 || Math.abs(dx) < Math.abs(e.clientY - d.y)) return;
      frame.current!.setPointerCapture(d.id);
      rest(index);
    }
    d.speed = (e.clientX - d.at) / Math.max(1, e.timeStamp - d.time);
    d.at = e.clientX;
    d.time = e.timeStamp;
    const to = (index + (dx < 0 ? 1 : -1) + photos.length) % photos.length;
    if (to !== d.to) {
      d.to = to;
      const draw = still || !live.current.near ? null : prepare(index, to, d.x);
      strips.current = draw && { to, draw };
    }
    if (!strips.current) return;
    live.current.stop();
    cover(true);
    strips.current.draw(far(d, e.clientX));
  };

  const onUp = (e: PointerEvent) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.id) return;
    drag.current = null;
    const held = strips.current;
    strips.current = null;
    if (d.to === null) return;
    const dx = e.clientX - d.x;
    const flick = Math.abs(dx) > 24 && d.speed * dx > 0 && Math.abs(d.speed) > 0.5 && e.timeStamp - d.time < 60;
    const l = live.current;
    if (e.type === "pointerup" && (Math.abs(dx) > width() * ENOUGH || flick)) {
      l.carry = held && { t: far(d, e.clientX), draw: held.draw };
      onShow({ index: d.to, from: d.x });
    } else if (held) {
      l.stop = tween(PULL.back, far(d, d.at), 0, held.draw, () => rest(index));
    }
  };

  return (
    <div
      ref={frame}
      className="ev-frame cursor-grab touch-pan-y select-none overflow-hidden active:cursor-grabbing"
      style={{ background: GROUND }}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
    >
      <canvas ref={canvas} aria-hidden width={0} height={0} className="absolute inset-0 h-full w-full" />
      <img
        ref={img}
        src={photos[index].src}
        alt={photos[index].caption}
        loading="lazy"
        draggable={false}
        className="absolute inset-0 h-full w-full object-contain"
      />
    </div>
  );
}
