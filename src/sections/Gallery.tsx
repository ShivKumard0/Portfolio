import { useLayoutEffect, useRef, useState } from "react";
import { motion, useScroll, useTransform } from "framer-motion";

export interface GalleryPhoto {
  src: string;
  caption: string;
  tall?: boolean;
}

const PIN = "(min-width: 768px) and (min-height: 520px)"; // same query as `pin:` in tailwind.config.js

/**
 * On a large screen the section pins and scrolling down moves the photos sideways.
 * Its height is the track's overflow, so every photo is reached. On small screens
 * it is an ordinary row you swipe.
 */
export function Gallery({ photos }: { photos: GalleryPhoto[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const [travel, setTravel] = useState(0);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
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

  if (photos.length === 0) return null;

  return (
    <section
      id="gallery"
      ref={ref}
      style={travel ? { height: `calc(100vh + ${travel}px)` } : undefined}
      className="on-lac ground relative"
    >
      <div className="flex flex-col justify-center gap-8 overflow-hidden py-16 pin:sticky pin:top-[72px] pin:h-[calc(100vh-72px)] pin:py-0">
        <h2 className="h2 wrap">Rooms I've helped fill</h2>
        <motion.div
          ref={trackRef}
          style={{ x }}
          tabIndex={travel ? -1 : 0}
          role="group"
          aria-label="Event photos"
          className="flex snap-x scroll-px-5 gap-4 overflow-x-auto px-5 pb-3 pin:gap-6 pin:overflow-visible pin:px-[max(48px,calc((100vw-var(--wrap))/2))] pin:pb-0"
        >
          {photos.map((p) => (
            <figure key={p.src} className="relative shrink-0 snap-start">
              <img
                src={p.src}
                alt={p.caption}
                loading="lazy"
                className={`h-[min(64vw,60vh)] object-cover pin:h-[min(60vh,820px)] ${p.tall ? "aspect-[2/3]" : "aspect-[4/3]"}`}
              />
              <figcaption className="glass w-0 min-w-full px-4 py-3 font-medium leading-snug pin:absolute pin:w-auto pin:min-w-0 pin:inset-x-4 pin:bottom-4 pin:px-5">
                {p.caption}
              </figcaption>
            </figure>
          ))}
        </motion.div>
      </div>
    </section>
  );
}
