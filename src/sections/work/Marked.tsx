import { RefObject, useEffect, useLayoutEffect, useRef, useState } from "react";
import { reducedMotion } from "../../ui/scroll/page";

/*
 * A result on the left is stroked with a turmeric marker once the piece on the right has shown it.
 *
 * What a piece says, on its own root:
 *   data-busy    is there while it arrives or plays by itself
 *   data-shown   the places in cs.impact it has shown so far, such as "0 1"
 * A stroke waits until its words are in the window and the piece is at rest, or out of sight.
 */
export const tellBusy = (piece: HTMLElement | null, on: boolean) => {
  if (piece && piece.hasAttribute("data-busy") !== on) piece.toggleAttribute("data-busy", on);
};
export const tellShown = (piece: HTMLElement | null, i: number) => {
  const so = piece?.dataset.shown?.split(" ") ?? [];
  if (piece && !so.includes(`${i}`)) piece.dataset.shown = [...so, i].join(" ");
};

const SWEEP = 420;
/** Two strokes in one case start this far apart. */
const APART = 180;
/** How long the piece has to be at rest. */
const REST = 350;
/** Clear of the header, px. */
const HEAD = 84;

/** Which results are stroked. `list` holds one <Marked> for each, in the order of cs.impact. */
export function useMarks(list: RefObject<HTMLElement>) {
  const [marked, setMarked] = useState<number[]>([]);

  useEffect(() => {
    const box = list.current!;
    const stage = box.closest("article")!.querySelector("[data-case-stage]")!;
    const words = [...box.querySelectorAll<HTMLElement>("[data-mark]")];
    const calm = reducedMotion();
    const done = new Set<number>();
    const seen = new Set<Element>();
    let away = true;
    let timer = 0;

    const next = () => {
      const shown = stage.querySelector<HTMLElement>("[data-shown]")?.dataset.shown?.split(" ").map(Number) ?? [];
      const due = shown.filter((i) => words[i] && !done.has(i) && (calm || seen.has(words[i])));
      if (!due.length || (!calm && !away && stage.querySelector("[data-busy]"))) return;
      // The list itself is still rising into the window (ui/arrive).
      if (box.style.transform) return later(200);
      done.add(Math.min(...due));
      setMarked([...done]);
      if (done.size < words.length) later(calm ? 0 : APART);
      else stop();
    };
    const later = (ms: number) => {
      window.clearTimeout(timer);
      timer = window.setTimeout(next, ms);
    };
    const wait = () => later(calm ? 0 : REST);

    const said = new MutationObserver(wait);
    said.observe(stage, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-busy", "data-shown"] });
    const read = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => (e.intersectionRatio > 0.97 ? seen.add(e.target) : seen.delete(e.target)));
        wait();
      },
      { threshold: [0.5, 0.98], rootMargin: `-${HEAD}px 0px -4px` }
    );
    words.forEach((w) => read.observe(w));
    const sight = new IntersectionObserver((entries) => {
      away = !entries[entries.length - 1].isIntersecting;
      wait();
    });
    sight.observe(stage);
    const stop = () => {
      window.clearTimeout(timer);
      [said, read, sight].forEach((o) => o.disconnect());
    };
    return stop;
  }, [list]);

  return marked;
}

const INK = "before:content-[attr(data-words)]";
const STROKE =
  "before:rounded-[2px] before:bg-[#ffc63d] before:py-[.14em] before:text-transparent before:[-webkit-box-decoration-break:clone] before:[box-decoration-break:clone] " +
  "before:shadow-[4px_0_0_#ffc63d,-4px_0_0_#ffc63d] lg:before:shadow-[6px_0_0_#ffc63d,-6px_0_0_#ffc63d]";

/** A few words that can be stroked. The stroke and the dark words on it are a copy laid over them, cut along its tip. */
export function Marked({ words, on, dark }: { words: string; on: boolean; dark: boolean }) {
  const base = useRef<HTMLSpanElement>(null);
  const top = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const [b, t] = [base.current, top.current];
    if (!on || !b || !t?.animate || reducedMotion()) return;
    const box = b.getBoundingClientRect();
    const range = document.createRange();
    range.selectNodeContents(b.firstChild!);
    // One line after the other, each as long as its own words.
    const lines = [...range.getClientRects()].map((r) => ({ end: r.right - box.left + 9, mid: (r.top + r.bottom) / 2 - box.top }));
    const edge = (i: number) => (i === 0 ? -9 : i === lines.length ? box.height + 9 : (lines[i - 1].mid + lines[i].mid) / 2);
    const cut = (full: number) =>
      `polygon(-14px ${edge(0)}px,${lines
        .map(({ end }, i) => {
          const x = i < full ? end : -14;
          return `${x + 3}px ${edge(i)}px,${x - 2}px ${edge(i + 1)}px`;
        })
        .join()},-14px ${edge(lines.length)}px)`;
    const whole = lines.reduce((sum, l) => sum + l.end, 0);
    let so = 0;
    const frames = [{ clipPath: cut(0), offset: 0 }, ...lines.map((l, i) => ({ clipPath: cut(i + 1), offset: Math.min(1, (so += l.end) / whole) }))];
    const sweep = t.animate(frames, { duration: SWEEP + 120 * (lines.length - 1), easing: "cubic-bezier(.22,1,.36,1)" });
    return () => sweep.cancel();
  }, [on]);

  return (
    <span ref={base} data-mark={on ? "stroked" : ""} className="relative block">
      {words}
      {on && (
        <span ref={top} aria-hidden className="pointer-events-none absolute inset-0 select-none">
          <span data-words={words} className={`absolute inset-0 ${INK} ${STROKE}`} />
          <span data-words={words} className={`absolute inset-0 ${INK} ${dark ? "text-[#12164a]" : ""}`} />
        </span>
      )}
    </span>
  );
}
