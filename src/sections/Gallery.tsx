import { CSSProperties, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { motion, useReducedMotion, useScroll, useTransform } from "framer-motion";
import { onPageScroll, openOver } from "../ui/scroll/page";
import { Carpet } from "./events/Carpet";
import { Seats } from "./events/Seats";
import "./events/seats.css";

const loadRoom = () => import("./events/Room");
type RoomPiece = (typeof import("./events/Room"))["default"];

export interface GalleryPhoto {
  src: string;
  caption: string;
  tall?: boolean;
  square?: boolean;
}

const PIN = "(min-width: 768px) and (min-height: 520px)"; // same query as `pin:` in tailwind.config.js
const HEADER = 72;
/** How far the page scrolls for each px the photos move, so the row keeps up with the hand. */
const PACE = 0.6;
/** On a phone this many people sit in the hall before the first photo is reached. */
const EARLY = 4;

/** Width and height of the full files. */
const PIXELS: Record<string, [number, number]> = {
  "event-01": [1400, 1051],
  "event-03": [1400, 1050],
  "event-10": [1280, 720],
  "event-11": [809, 607],
  "event-12": [640, 640],
  "event-13": [1400, 1050],
  "event-14": [1400, 788],
};
const smallOf = (p: GalleryPhoto) => p.src.replace(/jpg$/, "webp");
/** The next frame, or a moment later in a window that draws none. */
const frame = () =>
  new Promise<void>((done) => {
    requestAnimationFrame(() => done());
    window.setTimeout(done, 120);
  });
const fileOf = (src: string) => src.match(/event-\d+/)?.[0] ?? "";
const pixelsOf = (p: GalleryPhoto) => PIXELS[fileOf(p.src)] ?? (p.tall ? [933, 1400] : [1400, 933]);

/**
 * What stays dark until the reader gets there: the ceiling and the walls above the people.
 * Points along its lower edge, in percent of the frame, set by hand just above the heads. A sign or a
 * screen that reaches down between the heads stays lit, as it would with the hall lights off.
 * Nobody is ever in the dark part. 04 and 10 have nothing but their sign up there, so they stay bright.
 */
const DARK: Record<string, string> = {
  "event-03": "0,47 24,47 27,41.6 32,41 33.5,36 54,36 56,41.6 66,42.4 71,47 100,47",
  "event-05": "0,35 30,42 61,48 72,45.5 100,43",
  "event-15":
    "0,23 12,21 15,19.8 27,19.8 29,16.8 33,16.8 36,19.8 48,20.2 53,18.8 63,17.8 74,18.8 79,17 100,16.6",
};
const SHAPES = Object.fromEntries(
  Object.entries(DARK).map(([file, edge]) => {
    const ends = edge.split(" ").map((p) => p.split(",")[1]);
    const svg =
      "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100' preserveAspectRatio='none'>" +
      "<filter id='b' x='-20%' y='-40%' width='140%' height='180%'><feGaussianBlur stdDeviation='.9'/></filter>" +
      `<path filter='url(#b)' d='M110,-20 -10,-20 -10,${ends[0]} ${edge} 110,${ends[ends.length - 1]}Z'/></svg>`;
    return [file, `url("data:image/svg+xml,${encodeURIComponent(svg)}")`];
  })
);

/** The part of a photo that is dark until its lamps come on. It is taken away once they all burn. */
function Lights({ shape, on }: { shape: string; on: boolean }) {
  const [lit, setLit] = useState(on);
  if (lit) return null;
  return (
    <span
      aria-hidden
      className={`lights ${on ? "lights-on" : ""}`}
      style={{ "--shape": shape } as CSSProperties}
      onAnimationEnd={(e) => e.target === e.currentTarget.lastElementChild && setLit(true)}
    >
      <i />
      <i />
      <i />
    </span>
  );
}

/**
 * One photo in the row. `soon`: the reader is close, so it is fetched now and not when it is already on show.
 * `seen`: it has been looked at on its own, with every light on, so it comes back without its darkness.
 */
function Print({ p, soon, live, seen, on }: { p: GalleryPhoto; soon: boolean; live: boolean; seen: boolean; on: boolean }) {
  const pic = useRef<HTMLImageElement>(null);
  const [here, setHere] = useState(false);
  useEffect(() => {
    if (pic.current?.complete && pic.current.naturalWidth) setHere(true);
  }, []);
  const shape = live && !seen && SHAPES[fileOf(p.src)];
  const ratio = p.tall ? 0.67 : p.square ? 1 : 1.34;
  return (
    <>
      <img
        ref={pic}
        src={p.src}
        srcSet={`${smallOf(p)} ${Math.min(p.tall ? 560 : 840, pixelsOf(p)[0])}w, ${p.src} ${pixelsOf(p)[0]}w`}
        sizes={`${PIN} calc(min(60vh, 820px) * ${ratio}), calc(min(57vw, 60vh) * ${ratio})`}
        alt=""
        loading={soon ? "eager" : "lazy"}
        draggable={false}
        onLoad={() => setHere(true)}
        // It waits for its darkness, or its ceiling would flash up bright.
        style={shape && !here ? { opacity: 0 } : undefined}
        className={`h-[min(57vw,60vh)] object-cover pin:h-[min(60vh,820px)] ${p.tall ? "aspect-[2/3]" : p.square ? "aspect-square" : "aspect-[4/3]"}`}
      />
      {shape && here && <Lights shape={shape} on={on} />}
    </>
  );
}

/**
 * On a large screen the section pins and scrolling down moves the photos sideways.
 * Its height follows the track's overflow, so every photo is reached. On small screens
 * it is an ordinary row you swipe.
 *
 * One number drives the hall: how many photos have been reached. It only goes up. Each one puts
 * its lights on and sends a few people to their chairs.
 */
export function Gallery({ photos }: { photos: GalleryPhoto[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const [travel, setTravel] = useState(0);
  const still = !!useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: [`start ${HEADER}px`, "end end"] });
  const x = useTransform(scrollYProgress, [0, 1], [0, -travel]);

  useLayoutEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    const measure = () => {
      const row =
        track.lastElementChild!.getBoundingClientRect().right - track.firstElementChild!.getBoundingClientRect().left;
      const inset = parseFloat(getComputedStyle(track).paddingLeft);
      setTravel(window.matchMedia(PIN).matches ? Math.max(0, row + inset * 2 - track.clientWidth) : 0);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(track);
    window.addEventListener("resize", measure);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, []);

  // All the photos are fetched while the reader is still two and a half windows away.
  const [soon, setSoon] = useState(false);
  useEffect(() => {
    const io = new IntersectionObserver(
      (es) => {
        if (!es.some((e) => e.isIntersecting)) return;
        setSoon(true);
        io.disconnect();
      },
      { rootMargin: "250% 0px" }
    );
    if (ref.current) io.observe(ref.current);
    return () => io.disconnect();
  }, []);

  // ── Photos reached ─────────────────────────────────────────
  const count = photos.length;
  const early = Math.min(EARLY, count);
  /** The photos are bright until this is running. */
  const [live, setLive] = useState(false);
  const [reached, setReached] = useState(0);
  const goal = useRef(0);
  const shown = useRef(0);
  useEffect(() => {
    const section = ref.current;
    const track = trackRef.current;
    if (!section || !track || still) return setLive(false);
    setLive(true);
    let timer = 0;
    // Several at once come one after the other, and faster when many are waiting.
    const next = () => {
      timer = 0;
      if (shown.current >= goal.current) return;
      setReached(++shown.current);
      timer = window.setTimeout(next, goal.current - shown.current > 3 ? 70 : 260);
    };
    const look = () => {
      if (goal.current < count) {
        const box = section.getBoundingClientRect();
        const vh = document.documentElement.clientHeight;
        // The carpet first (Carpet.tsx: gone at 90% of the way in), then the lamps and the people.
        if (box.top > (travel ? HEADER + 0.1 * (vh - HEADER) : 0.38 * vh) || box.bottom < 0.3 * vh) return;
        const gone = travel ? Math.min(travel, Math.max(0, (HEADER - box.top) / PACE)) : track.scrollLeft;
        const line = gone + 0.85 * box.width;
        const inView = ([...track.children] as HTMLElement[]).filter((el) => el.offsetLeft + el.offsetWidth / 2 <= line);
        goal.current = Math.max(goal.current, inView.length);
      }
      if (!timer) next();
    };
    const off = onPageScroll(look);
    track.addEventListener("scroll", look, { passive: true });
    return () => {
      off();
      clearTimeout(timer);
      track.removeEventListener("scroll", look);
    };
  }, [travel, still, count]);

  // On a phone nothing else says that the row goes on: it leans to the left and back, once, when it comes into view.
  useEffect(() => {
    const track = trackRef.current;
    if (!track || travel || still) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        if (track.scrollLeft > 4) return;
        for (const el of track.children)
          el.animate(
            [
              { transform: "none", easing: "cubic-bezier(.3,0,.3,1)" },
              { transform: "translateX(-40px)", offset: 0.45, easing: "cubic-bezier(.4,0,.2,1)" },
              { transform: "none" },
            ],
            { duration: 500, delay: 260 }
          );
      },
      { threshold: 0.85 }
    );
    io.observe(track);
    const touched = () => io.disconnect();
    track.addEventListener("pointerdown", touched, { once: true });
    return () => {
      io.disconnect();
      track.removeEventListener("pointerdown", touched);
    };
  }, [travel, still]);

  // ── Moving about ───────────────────────────────────────────
  const startY = () => ref.current!.getBoundingClientRect().top + window.scrollY - HEADER;
  /** Brings photo `i` to the middle of the window. */
  const show = useCallback(
    (i: number, behavior: ScrollBehavior = "auto") => {
      const track = trackRef.current!;
      const el = track.children[i] as HTMLElement;
      const left = el.offsetLeft + el.offsetWidth / 2 - track.clientWidth / 2;
      if (travel) window.scrollTo({ top: startY() + Math.min(travel, Math.max(0, left)) * PACE, behavior });
      else track.scrollTo({ left, behavior });
    },
    [travel]
  );

  // With a mouse the row can also be dragged. That moves the page, so nothing gets out of step.
  const drag = useRef<{ x: number; y: number; on: boolean } | null>(null);
  const dragged = useRef(false);
  const [held, setHeld] = useState(false);
  const pinned = () => {
    const box = ref.current!.getBoundingClientRect();
    return travel > 0 && box.top <= HEADER + 1 && box.bottom >= document.documentElement.clientHeight - 1;
  };
  const drop = () => {
    drag.current = null;
    setHeld(false);
  };

  // ── One photo on its own ───────────────────────────────────
  const [open, setOpen] = useState<number | null>(null);
  const [closing, setClosing] = useState(false);
  const over = useRef<ReturnType<typeof openOver> | null>(null);
  const size = () => `${window.innerWidth} ${window.innerHeight}`;
  const sizeThen = useRef("");
  const [seen, setSeen] = useState<number[]>([]);
  const full = useMemo(
    () => photos.map((p) => ({ src: p.src, small: smallOf(p), caption: p.caption, w: pixelsOf(p)[0], h: pixelsOf(p)[1] })),
    [photos]
  );
  const buttonAt = (i: number) => trackRef.current?.querySelectorAll<HTMLButtonElement>(".photo")[i];
  const room = useRef<RoomPiece | null>(null);
  const asking = useRef(false);
  const press = async (i: number) => {
    if (dragged.current || open !== null || asking.current) return;
    if (!room.current) {
      // Its file did not come: the row simply stays as it is, and the next press asks again.
      asking.current = true;
      room.current = await loadRoom().then((m) => m.default, () => null);
      asking.current = false;
      if (!room.current || !ref.current) return;
    }
    setClosing(false);
    setOpen(i);
    sizeThen.current = size();
    over.current = openOver(() => setClosing(true));
  };
  const Room = room.current;
  /**
   * The place in the row that photo `i` goes back into. If the reader went on to another photo, or the window
   * has another size by now, the row is moved there first, while the large photo still covers it.
   */
  const placeFor = async (i: number) => {
    setSeen((s) => (s.includes(i) ? s : [...s, i]));
    const button = buttonAt(i);
    if (!button) return null;
    if (i !== open || size() !== sizeThen.current) {
      // Going back puts the page where it was, and does so again a frame later.
      for (let n = 0; n < 2; n++) await frame();
      if (travel) show(i, "instant");
      else button.scrollIntoView({ block: "nearest", inline: "center", behavior: "instant" });
      // The row follows the page a frame or more behind.
      const spot = button.parentElement!;
      const off = () => {
        const gone = Math.min(travel, Math.max(0, (HEADER - ref.current!.getBoundingClientRect().top) / PACE));
        return travel ? Math.abs(spot.getBoundingClientRect().left - (spot.offsetLeft - gone)) : 0;
      };
      await frame();
      for (let n = 0; n < 30 && off() > 1; n++) await frame();
    }
    return button.querySelector("img");
  };
  const closed = (i: number) => {
    setOpen(null);
    setClosing(false);
    over.current = null;
    const button = buttonAt(i);
    button?.focus({ preventScroll: true });
    // The large photo has just covered its name.
    if (travel && !still) button?.nextElementSibling?.animate([{ opacity: 0 }, { opacity: 1 }], 180);
  };

  if (count === 0) return null;

  return (
    <section
      id="gallery"
      ref={ref}
      style={travel ? { height: `calc(100vh - ${HEADER}px + ${travel * PACE}px)` } : undefined}
      className="on-lac ground relative"
    >
      <Carpet />
      <div className="relative flex flex-col justify-center gap-5 overflow-hidden pb-16 pt-10 pin:sticky pin:top-[72px] pin:h-[calc(100vh-72px)] pin:justify-start pin:gap-0 pin:overflow-clip pin:pb-0 pin:pt-[clamp(14px,calc(16vh-94px),60px)]">
        <h2 className="h2 wrap shrink-0 pin:mb-[clamp(14px,2.6vh,28px)]">Events I've organised and joined</h2>
        <motion.div
          ref={trackRef}
          style={{ x }}
          tabIndex={travel ? -1 : 0}
          role="group"
          aria-label="Event photos"
          className={`relative flex shrink-0 snap-x scroll-px-5 gap-4 overflow-x-auto px-5 pb-3 pin:gap-6 pin:overflow-visible pin:px-[max(48px,calc((100vw-var(--wrap))/2))] pin:pb-0 ${travel ? "strip-grab" : ""} ${held ? "strip-held" : ""}`}
          onPointerDown={(e) => {
            dragged.current = false;
            if (e.pointerType === "mouse" && e.button === 0 && pinned())
              drag.current = { x: e.clientX, y: window.scrollY, on: false };
          }}
          onPointerMove={(e) => {
            const d = drag.current;
            if (!d) return;
            const dx = e.clientX - d.x;
            if (!d.on) {
              if (Math.abs(dx) < 6) return;
              d.on = dragged.current = true;
              e.currentTarget.setPointerCapture(e.pointerId);
              setHeld(true);
            }
            const first = startY();
            window.scrollTo({ top: Math.min(first + travel * PACE, Math.max(first, d.y - dx * PACE)), behavior: "instant" });
          }}
          onPointerUp={drop}
          onPointerCancel={drop}
        >
          {photos.map((p, i) => (
            <figure key={p.src} className="relative shrink-0 snap-start">
              <button
                type="button"
                className="photo"
                aria-label={`Photo ${i + 1} of ${count}: ${p.caption}`}
                onPointerEnter={() => void loadRoom().catch(() => {})}
                onClick={() => press(i)}
                onFocus={(e) => open === null && e.currentTarget.matches(":focus-visible") && show(i)}
              >
                <Print p={p} soon={soon} live={live} seen={seen.includes(i)} on={i < reached} />
              </button>
              <figcaption className="photo-name pointer-events-none w-0 min-w-full px-4 py-3 pin:absolute pin:bottom-4 pin:left-4 pin:w-auto pin:min-w-0 pin:max-w-[calc(100%-2rem)] pin:px-5">
                {p.caption}
              </figcaption>
            </figure>
          ))}
        </motion.div>
        <div className="absolute inset-x-0 bottom-0 h-16 pin:relative pin:h-auto pin:min-h-0 pin:flex-1">
          <Seats blocks={count} filled={travel ? reached : early + Math.round((reached * (count - early)) / count)} still={still} />
        </div>
      </div>
      {open !== null && Room && (
        <Room
          photos={full}
          start={open}
          thumb={buttonAt(open)?.querySelector("img") ?? null}
          closing={closing}
          still={still}
          leave={() => over.current?.leave()}
          placeFor={placeFor}
          onClosed={closed}
        />
      )}
    </section>
  );
}
