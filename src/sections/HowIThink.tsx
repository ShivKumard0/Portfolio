import { useCallback, useEffect, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";
import { howIThink } from "../data/content";
import { Near } from "../ui/scroll/Near";
import { useRoom } from "../ui/stage/stage";
import type { Moment } from "./hero/SprintGame";

const loadGame = () => import("./hero/SprintGame");

/** The points stand beside the board from here up. Below it they come after the board. */
const BESIDE = "(min-width: 1024px)";

/** A title is marked once it has stayed this long in the middle of the window, and the next one after this, ms. */
const STAY = 120;
const NEXT = 480;

/** The four points are as tall as the board beside them, whatever the window. */
const SIZES = {
  low: { title: "lg:text-[19px] lg:leading-6", text: "lg:text-[15px] lg:leading-5" },
  mid: { title: "lg:text-[21px] lg:leading-[27px]", text: "lg:text-[16px] lg:leading-[22px]" },
  high: { title: "lg:text-[22px] lg:leading-7", text: "lg:text-[17px] lg:leading-6" },
};

/** The four marker strokes: each leans and ends a little differently, as strokes by hand do. */
const STROKES = [
  { turn: -0.6, cut: "polygon(0 5%, 99.4% 0, 100% 60%, 99% 100%, 0.6% 97%)" },
  { turn: 0.4, cut: "polygon(0.6% 0, 99% 3%, 100% 45%, 99.6% 98%, 0 100%)" },
  { turn: -0.3, cut: "polygon(0 3%, 99.2% 0, 100% 95%, 0.4% 100%)" },
  { turn: 0.6, cut: "polygon(0.4% 4%, 100% 0, 99.2% 100%, 0 96%)" },
];

export function HowIThink() {
  const { room, natural } = useRoom();
  const still = useReducedMotion();
  const [beside, setBeside] = useState(() => window.matchMedia(BESIDE).matches);
  const [lit, setLit] = useState([false, false, false, false]);
  const titles = useRef<(HTMLSpanElement | null)[]>([]);
  const mark = useCallback((point: number) => setLit((was) => (was[point] ? was : was.map((on, i) => on || i === point))), []);
  const light = useCallback((point: Moment) => void (window.matchMedia(BESIDE).matches && mark(point)), [mark]);

  useEffect(() => {
    const wide = window.matchMedia(BESIDE);
    const change = () => setBeside(wide.matches);
    wide.addEventListener("change", change);
    return () => wide.removeEventListener("change", change);
  }, []);

  // On a phone the board is out of sight by the time the points are read, so reading marks them instead:
  // one at a time, each as its title comes to the middle of the window.
  const all = lit.every(Boolean);
  useEffect(() => {
    if (beside || still || all) return;
    const middle = new Set<number>();
    const done = new Set<number>();
    let timer = 0;
    const next = (wait: number) => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        timer = 0;
        const point = Math.min(...middle);
        if (point === Infinity) return;
        middle.delete(point);
        done.add(point);
        mark(point);
        next(NEXT);
      }, wait);
    };
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          const point = titles.current.indexOf(e.target as HTMLSpanElement);
          if (e.isIntersecting && e.intersectionRatio > 0.98 && !done.has(point)) middle.add(point);
          else middle.delete(point);
        });
        if (middle.size && !timer) next(STAY);
      },
      { rootMargin: "-35% 0px", threshold: [0, 0.99] }
    );
    titles.current.forEach((t) => t && io.observe(t));
    return () => {
      io.disconnect();
      window.clearTimeout(timer);
    };
  }, [beside, still, all, mark]);

  const size = natural || room < 560 ? SIZES.low : room <= 640 ? SIZES.mid : SIZES.high;
  return (
    <section id="thinking" className="on-cotton ground pb-14 pt-6 lg:pb-16 lg:pt-3">
      <div className="wrap grid grid-cols-1 gap-y-3 lg:grid-cols-[minmax(0,25rem)_minmax(0,1fr)] lg:grid-rows-[auto_1fr] lg:gap-x-12 lg:gap-y-0">
        <h2 className="h2 !text-[clamp(1.8rem,2.6vw,2.4rem)] lg:pt-1">How I decide what gets built</h2>
        <div
          className={`drawn min-w-0 lg:col-start-2 lg:row-span-2 lg:row-start-1 ${natural ? "h-[560px] [@media(min-width:776px)_and_(max-width:1023.9px)]:h-[523px] [@media(min-width:1240px)]:h-[523px]" : ""}`}
          style={natural ? undefined : { height: Math.min(room, 660) }}
        >
          <Near height="100%" load={loadGame} props={{ onMoment: light }} />
        </div>
        <ol className="flex flex-col justify-between gap-y-7 pt-5 lg:gap-y-2 lg:pt-4">
          {howIThink.map((item, i) => (
            <li key={item.step}>
              <h3 className={`font-display text-[22px] font-bold leading-7 ${size.title}`}>
                <span ref={(n) => void (titles.current[i] = n)} className="relative isolate inline-block">
                  {/* A marker stroke, once the game beside it has shown what this means. */}
                  <span
                    aria-hidden
                    className="absolute -inset-x-1.5 inset-y-0 -z-10 origin-left bg-lime transition-transform duration-[420ms] ease-[cubic-bezier(.22,1,.36,1)]"
                    style={{ clipPath: STROKES[i].cut, transform: `rotate(${STROKES[i].turn}deg) scaleX(${lit[i] || (still && !beside) ? 1 : 0})` }}
                  />
                  {item.title}
                </span>
              </h3>
              <p className={`mt-1 text-[17px] leading-6 text-ink-dim ${size.text}`}>{item.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
