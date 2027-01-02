import { RefObject, forwardRef, useLayoutEffect, useRef } from "react";
import { motion, useIsPresent, useReducedMotion } from "framer-motion";
import { profile } from "../../data/content";
import { DYE } from "../weave";
import { point, show } from "./Hem";
import { STOPS, Stop, blockOf, loadShort, reducedMotion, usePage, warmShort } from "./page";

const from = (id: string) => STOPS.findIndex((s) => s.id === id);
/** Work and its cases, then who I am, then the rest. */
const COLUMNS = [
  STOPS.slice(from("work"), from("about")),
  STOPS.slice(from("about"), from("gallery")),
  STOPS.slice(from("gallery")),
];

const ROW =
  "group -mx-2.5 flex min-h-[52px] w-[calc(100%+20px)] items-center gap-3.5 px-2.5 py-1 text-left leading-[1.3] hover:bg-surface focus-visible:outline-offset-[-3px] lg:min-h-[60px]";
const NAME = "text-lg font-semibold leading-[1.3] decoration-lime decoration-[3px] underline-offset-4 group-hover:underline";

/** A scrap of that section's cloth, in the same colours as its block on the hem. */
function Scrap({ stop }: { stop?: Stop }) {
  return (
    <span
      aria-hidden
      data-scrap={stop?.id}
      className="pointer-events-none relative z-10 h-9 w-3 shrink-0 origin-top overflow-hidden shadow-[inset_0_0_0_1px_rgb(27_33_96/0.35)]"
      style={{ background: stop?.ground ?? "transparent" }}
    >
      {stop && (
        <span
          className="absolute inset-y-0 left-1/2 w-[5px] -translate-x-1/2"
          style={{
            background: `linear-gradient(${stop.dyes
              .map((d, i, all) => `${DYE[d]} ${(i / all.length) * 100}% ${((i + 1) / all.length) * 100}%`)
              .join(", ")})`,
          }}
        />
      )}
    </span>
  );
}

/** The sheet in small: one piece of paper, folded in three and opening. */
const Sheet = () => (
  <svg aria-hidden viewBox="0 0 12 36" className="h-9 w-3 shrink-0" fill="#fff" stroke="rgb(27 33 96)" strokeLinejoin="round">
    <path d="M.75 3 8 1l3.25 11-7.25 2z" />
    <path d="m4 14 7.25-2L8 22.5 .75 24.5z" fill="#cdd2ea" />
    <path d="M.75 24.5 8 22.5l3.25 11-7.25 2z" />
  </svg>
);

/**
 * Each row's scrap comes off its own block on the hem just above, which is how you see that the hem is
 * this list in small. It slides along under the hem until it is over its own column, drops straight down,
 * and unrolls beside its row. So no scrap ever crosses a name. The rows themselves are there, and can be
 * pressed, from the first frame. All of it is over in 300ms.
 */
function dropScraps(panel: HTMLElement) {
  if (reducedMotion()) return;
  const { top, left, width } = panel.getBoundingClientRect();
  const hem = document.querySelector("[data-hem]")?.clientHeight ?? 8;
  // One after another: three columns side by side, or on a phone the same three parts of one list.
  const phone = window.innerWidth < 1024;
  const gap = phone ? 15 : 40;
  const falling = [...panel.querySelectorAll<HTMLElement>("[data-scrap]")].map((scrap) => {
    const part = COLUMNS.findIndex((stops) => stops.some((s) => s.id === scrap.dataset.scrap));
    const box = scrap.getBoundingClientRect();
    const [a, b] = blockOf(STOPS.findIndex((s) => s.id === scrap.dataset.scrap));
    const x = left + (width * (a + b)) / 2 - box.left - box.width / 2;
    const up = top - box.top;
    const small = `scaleY(${hem / box.height})`;
    return scrap.animate(
      [
        { transform: `translate(${x}px, ${up}px) ${small}`, easing: "cubic-bezier(.45,0,.3,1)" },
        { offset: 0.4, transform: `translate(0px, ${up}px) ${small}`, easing: "cubic-bezier(.45,0,.75,.8)" },
        { offset: 0.72, transform: `translate(0px, 0px) ${small}`, easing: "cubic-bezier(.2,.8,.2,1)" },
        { transform: "translate(0px, 0px) scaleY(1)" },
      ],
      { duration: 300 - 2 * gap, delay: part * gap, fill: "backwards" }
    );
  });
  return () => falling.forEach((f) => f.cancel());
}

function Row({ stop, here, onChoose }: { stop: Stop; here: boolean; onChoose: () => void }) {
  return (
    <li className="border-b border-surface-line/70">
      {/* The document-wide link listener in page.ts does the jumping. */}
      <a
        href={`#${stop.id}`}
        onClick={onChoose}
        onPointerEnter={(e) => e.pointerType === "mouse" && point(STOPS.indexOf(stop))}
        onPointerLeave={() => point(null)}
        onFocus={() => point(STOPS.indexOf(stop))}
        onBlur={() => point(null)}
        aria-current={here ? "location" : undefined}
        className={ROW}
      >
        <Scrap stop={stop} />
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline justify-between gap-3">
            <span className={`${NAME} ${here ? "underline" : ""}`}>{stop.name}</span>
            {here && <span className="shrink-0 bg-lime px-2 text-[15px] font-semibold text-ink">You are here</span>}
          </span>
          <span className="block text-base leading-[1.3] text-ink-dim">{stop.line}</span>
        </span>
      </a>
    </li>
  );
}

interface Props {
  onChoose: () => void;
  onSearch: () => void;
  onShort: () => void;
}

/**
 * Every stop on the page, opened from the header. It stands complete at once, so a quick press never falls
 * through to the page behind. Closed by hand it rolls back up; once a row is chosen it is simply gone.
 */
export const JumpPanel = forwardRef<HTMLDivElement, Props>(function JumpPanel({ onChoose, onSearch, onShort }, ref) {
  const { current } = usePage();
  const reduce = useReducedMotion();
  const open = useIsPresent();
  const body = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!open) return;
    show(true);
    return () => show(false);
  }, [open]);
  useLayoutEffect(() => dropScraps(body.current!.parentElement!), []);
  return (
    <motion.div
      ref={ref as RefObject<HTMLDivElement>}
      id="jump-panel"
      initial={false}
      animate={{ clipPath: "inset(0 0 0% 0)", transition: { duration: 0.1 } }}
      exit="gone"
      variants={{
        gone: (cut: boolean) => ({
          clipPath: "inset(0 0 100% 0)",
          transition: { duration: cut || reduce ? 0 : 0.14, ease: [0.4, 0, 0.8, 0.6] },
        }),
      }}
      className={`${open ? "" : "pointer-events-none"} absolute inset-x-0 top-[calc(100%+6px)] max-h-[calc(100dvh-70px)] scroll-pb-[62px] overflow-y-auto overscroll-contain border-b-[5px] border-ink bg-white md:top-[calc(100%+8px)] md:max-h-[calc(100dvh-80px)] lg:scroll-pb-0`}
    >
      <div ref={body} className="wrap grid grid-cols-1 gap-x-10 pb-14 pt-2 lg:grid-cols-3 lg:pb-9 lg:pt-6">
        <ul className={loadShort ? "lg:col-span-3 xl:hidden" : "lg:hidden"}>
          {loadShort && (
            <li className="border-b border-surface-line/70">
              <button type="button" onClick={onShort} onPointerDown={warmShort} onFocus={warmShort} className={ROW}>
                <Sheet />
                <span className={NAME}>The one-minute version</span>
              </button>
            </li>
          )}
          <li className="border-b border-surface-line/70 lg:hidden">
            <a href={profile.resumeUrl} target="_blank" rel="noreferrer" onClick={onChoose} className={ROW}>
              <Scrap />
              <span className={NAME}>Resume</span>
            </a>
          </li>
        </ul>
        {COLUMNS.map((stops, i) => (
          <ul key={stops[0].id}>
            {stops.map((s) => (
              <Row key={s.id} stop={s} here={s.id === current.id} onChoose={onChoose} />
            ))}
            {i === COLUMNS.length - 1 && (
              <li className="border-b border-surface-line/70">
                <button type="button" onClick={onSearch} className={ROW}>
                  <svg aria-hidden viewBox="0 0 12 36" className="h-9 w-3 shrink-0" fill="none" stroke="currentColor" strokeWidth="2">
                    <circle cx="5" cy="16" r="4" />
                    <path d="m8 19 3.4 4" />
                  </svg>
                  <span className={NAME}>Search</span>
                </button>
              </li>
            )}
          </ul>
        ))}
      </div>
      {/* Where the list goes on below the window its last row fades out. At the end this lies on empty white.
          The scroll padding above keeps a row that gets focus clear of it. */}
      <div aria-hidden className="pointer-events-none sticky bottom-0 z-20 -mt-14 h-14 bg-gradient-to-t from-white from-10% lg:hidden" />
    </motion.div>
  );
});
