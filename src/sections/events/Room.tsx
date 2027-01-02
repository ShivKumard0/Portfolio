import { useEffect, useLayoutEffect, useRef, useState } from "react";

export interface Full {
  src: string;
  /** The same picture with fewer pixels, which the row has already loaded. It stands in until the large one is there. */
  small: string;
  caption: string;
  /** Its own pixels. It is never shown larger. */
  w: number;
  h: number;
}

const EASE = "cubic-bezier(.3,.7,.2,1)";
const WHOLE: Keyframe = { transform: "none", clipPath: "inset(0% 0%)" };
const TURN = 220;
const wait = (ms: number) => new Promise<void>((done) => window.setTimeout(done, ms));
/** When the large picture can be painted at once. On a slow line the small one goes up first. */
const ready = (p: Full) => {
  const im = new Image();
  im.src = p.src;
  return Promise.race([im.decode().catch(() => {}), wait(250)]);
};
const STAY = ["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End"];

/**
 * One whole photo over the page. It grows out of its place in the row and goes back into it.
 * `leave` asks for it to be closed (Close, Esc, a press outside). `closing` says that it is being
 * closed, also when that came from the Back button.
 */
export default function Room({
  photos,
  start,
  thumb,
  closing,
  still,
  leave,
  placeFor,
  onClosed,
}: {
  photos: Full[];
  start: number;
  /** The photo in the row that was pressed. */
  thumb: HTMLImageElement | null;
  closing: boolean;
  still: boolean;
  leave: () => void;
  /** Brings the row to a photo, out of sight, and gives the picture it goes back into. */
  placeFor: (i: number) => Promise<HTMLImageElement | null>;
  onClosed: (i: number) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const pics = useRef(new Map<number, HTMLImageElement>());
  const late = useRef<HTMLDivElement>(null);
  const shut = useRef<HTMLButtonElement>(null);
  const wall = useRef<HTMLDivElement>(null);
  /** The photo on show, the one that is on its way out, and the one the words are about. */
  const [i, setI] = useState(start);
  const [old, setOld] = useState<number | null>(null);
  const [named, setNamed] = useState(start);
  const at = useRef(start);
  const want = useRef(start);
  const busy = useRef(false);
  const gone = useRef(false);
  const [win, setWin] = useState({ w: window.innerWidth, h: window.innerHeight });
  /** Which way the last step went. */
  const way = useRef(0);
  const down = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);

  const wide = win.w >= 768;
  const room = wide ? { top: 24, side: 92, foot: 76 } : { top: 68, side: 0, foot: 150 };
  const p = photos[i];
  const place = (q: Full) => {
    const k = Math.min(1, (win.w - room.side * 2) / q.w, (win.h - room.top - room.foot) / q.h);
    const width = Math.round(q.w * k);
    const height = Math.round(q.h * k);
    return {
      left: Math.round((win.w - width) / 2),
      top: Math.round(room.top + (win.h - room.top - room.foot - height) / 2),
      width,
      height,
    };
  };
  const words = place(photos[named]);

  /** The photo as it stands in the row: smaller, and with its sides or its top cropped away. */
  const inRow = (el: HTMLElement | null): Keyframe | null => {
    const r = el?.getBoundingClientRect();
    if (!r?.width || r.right < 0 || r.left > win.w || r.bottom < 0 || r.top > win.h) return null;
    const { left, top, width: w, height: h } = place(p);
    const s = Math.max(r.width / p.w, r.height / p.h);
    const cx = (1 - r.width / (p.w * s)) * 50;
    const cy = (1 - r.height / (p.h * s)) * 50;
    const dx = r.left + r.width / 2 - (left + w / 2);
    const dy = r.top + r.height / 2 - (top + h / 2);
    return { transform: `translate(${dx}px, ${dy}px) scale(${(p.w * s) / w})`, clipPath: `inset(${cy}% ${cx}%)` };
  };

  /** While a photo is up here, its place in the row is empty. Null puts it back. */
  const empty = useRef<HTMLElement | null>(null);
  const lend = (el: HTMLElement | null) => {
    if (empty.current) empty.current.style.visibility = "";
    empty.current = el;
    if (el) el.style.visibility = "hidden";
  };

  useLayoutEffect(() => {
    const d = dialog.current!;
    gone.current = false;
    if (!d.open) d.showModal();
    if (!still) {
      const from = inRow(thumb);
      if (from) pics.current.get(start)!.animate([from, WHOLE], { duration: 380, easing: EASE });
      wall.current!.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: "ease-out" });
      lend(thumb);
    }
    const size = () => setWin({ w: window.innerWidth, h: window.innerHeight });
    // The page behind keeps its place. Ctrl and the wheel still zoom.
    const keep = (e: WheelEvent) => e.ctrlKey || e.preventDefault();
    window.addEventListener("resize", size);
    d.addEventListener("wheel", keep, { passive: false });
    return () => {
      gone.current = true;
      lend(null);
      window.removeEventListener("resize", size);
      d.removeEventListener("wheel", keep);
    };
    // Once, as it opens.
  }, []);

  // One goes out as the next comes in, and the words change half way. All of it waits for the animations
  // themselves and not for a timer, so that a slow computer never shows an empty wall.
  useLayoutEffect(() => {
    for (const n of [i - 1, i + 1]) if (photos[n]) new Image().src = photos[n].src;
    // The key that was pressed is gone at either end of the row.
    if (!dialog.current!.contains(document.activeElement)) shut.current?.focus();
    if (!way.current) return;
    if (still) return setNamed(i);
    const turn = (n: number | null, frames: Keyframe[]) => {
      const el = n === null ? null : pics.current.get(n);
      el?.getAnimations().forEach((a) => a.cancel());
      return el?.animate(frames, { duration: TURN, easing: EASE, fill: "both" });
    };
    const aside = (x: number): Keyframe => ({ transform: `translateX(${x}px)`, opacity: 0 });
    const here: Keyframe = { transform: "none", opacity: 1 };
    turn(old, [here, aside(-56 * way.current)]);
    const comes = turn(i, [aside(56 * way.current), here]);
    const line = late.current!.querySelector(".room-name")!;
    const fade = line.animate([{ opacity: 1 }, { opacity: 0 }], { duration: TURN / 2, fill: "forwards" });
    fade.onfinish = () => {
      setNamed(i);
      fade.cancel();
      line.animate([{ opacity: 0 }, { opacity: 1 }], TURN / 2);
    };
    if (comes) comes.onfinish = () => setOld(null);
    return () => {
      fade.onfinish = null;
      fade.cancel();
      if (comes) comes.onfinish = null;
    };
  }, [i]);

  const done = useRef(onClosed);
  done.current = onClosed;
  useEffect(() => {
    if (!closing) return;
    gone.current = true;
    let ended = false;
    let t = 0;
    const end = () => {
      if (ended) return;
      ended = true;
      lend(null);
      dialog.current?.close();
      done.current(i);
    };
    if (!still) {
      const keys = late.current!;
      keys.animate([{ opacity: getComputedStyle(keys).opacity }, { opacity: 0 }], { duration: 100, fill: "forwards" });
    }
    // The wall stays solid until the row stands where this photo belongs.
    void placeFor(i).then((spot) => {
      if (ended) return;
      if (still) return end();
      const to = inRow(spot);
      lend(to && spot);
      const duration = to ? 280 : 180;
      wall.current!.animate([{ opacity: 1 }, { opacity: 0 }], { duration, fill: "forwards" }).onfinish = end;
      // It arrives with the wall gone and then stays put. An animation that ended there could lose its crop for
      // one frame on a busy computer, and the photo would jump wide.
      const [here, there] = to ? [WHOLE, to] : [{ opacity: 1 }, { opacity: 0 }];
      pics.current
        .get(i)!
        .animate([{ ...here, easing: EASE }, { ...there, offset: 0.1 }, there], { duration: duration * 10, fill: "forwards" });
      t = window.setTimeout(end, 450);
    });
    return () => {
      ended = true;
      clearTimeout(t);
    };
  }, [closing]);

  // Fast presses add up, and the photo on show stays until the next one can be painted.
  const go = async (by: number) => {
    const next = want.current + by;
    if (!photos[next] || gone.current) return;
    want.current = next;
    if (busy.current) return;
    busy.current = true;
    while (want.current !== at.current) {
      const n = want.current;
      await ready(photos[n]);
      if (gone.current) break;
      way.current = n > at.current ? 1 : -1;
      setOld(still ? null : at.current);
      setI((at.current = n));
    }
    busy.current = false;
  };
  const keyY = Math.round(room.top + (win.h - room.top - room.foot) / 2 - 26);

  return (
    <dialog
      ref={dialog}
      className="room"
      aria-label={p.caption}
      onCancel={(e) => {
        e.preventDefault();
        leave();
      }}
      onClose={leave}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") go(1);
        else if (e.key === "ArrowLeft") go(-1);
        else if (!STAY.includes(e.key)) return;
        e.preventDefault();
      }}
      onPointerDown={(e) => {
        down.current = e.isPrimary ? { x: e.clientX, y: e.clientY } : null;
        swiped.current = false;
      }}
      onPointerUp={(e) => {
        const d = down.current;
        if (!d || !e.isPrimary) return;
        const dx = e.clientX - d.x;
        const dy = Math.abs(e.clientY - d.y);
        swiped.current = Math.abs(dx) > 12 || dy > 12;
        if (Math.abs(dx) > 46 && Math.abs(dx) > dy) go(dx < 0 ? 1 : -1);
      }}
      onClick={(e) => {
        if (!swiped.current && !(e.target as Element).closest("button, img")) leave();
      }}
    >
      <div ref={wall} className="room-wall" />
      {(old === null || old === i ? [i] : [old, i]).map((n) => (
        <img
          ref={(el) => void (el ? pics.current.set(n, el) : pics.current.delete(n))}
          key={photos[n].src}
          src={photos[n].src}
          alt={n === i ? photos[n].caption : ""}
          draggable={false}
          className="room-pic"
          style={{ ...place(photos[n]), backgroundImage: `url(${photos[n].small})` }}
        />
      ))}
      <div ref={late} className={`room-late ${closing ? "room-shut" : ""}`}>
        <p className="room-name" aria-live="polite" style={{ top: words.top + words.height + 16 }}>
          {photos[named].caption}
        </p>
        <button
          ref={shut}
          type="button"
          aria-label="Close"
          autoFocus
          className="room-key"
          onClick={leave}
          style={{ right: wide ? 20 : 8, top: wide ? 20 : 8 }}
        >
          <svg aria-hidden width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round">
            <path d="M4 4 18 18M18 4 4 18" />
          </svg>
        </button>
        {i > 0 && (
          <button
            type="button"
            aria-label="Previous photo"
            className="room-key"
            onClick={() => void go(-1)}
            style={wide ? { left: 20, top: keyY } : { left: 20, bottom: 20 }}
          >
            <Arrow back />
          </button>
        )}
        {i < photos.length - 1 && (
          <button
            type="button"
            aria-label="Next photo"
            className="room-key"
            onClick={() => void go(1)}
            style={wide ? { right: 20, top: keyY } : { right: 20, bottom: 20 }}
          >
            <Arrow />
          </button>
        )}
      </div>
    </dialog>
  );
}

const Arrow = ({ back }: { back?: boolean }) => (
  <svg
    aria-hidden
    width="24"
    height="22"
    viewBox="0 0 24 22"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.6"
    strokeLinecap="round"
    strokeLinejoin="round"
    style={back ? { transform: "scaleX(-1)" } : undefined}
  >
    <path d="M3 11H21M13.5 3.5 21 11 13.5 18.5" />
  </svg>
);
