import { useLayoutEffect, useRef } from "react";
import { faqs } from "../data/content";
import { Near } from "../ui/scroll/Near";
import { Letter, LetterHandle } from "./faq/Letter";
import "./faq/request.css";

/** Questions beside the sheet, one letter open at a time. The same width is used in request.css. */
const BESIDE = "(min-width: 1024px)";

export function FAQ() {
  const list = useRef<HTMLDivElement>(null);
  const longest = useRef<HTMLDivElement>(null);
  const letters = useRef<(LetterHandle | null)[]>([]);

  // Beside the sheet every letter is cut to the size of the longest one, and the list always keeps
  // room for one open letter, so nothing under the questions moves.
  useLayoutEffect(() => {
    const el = list.current!;
    const measure = () => {
      const letter = longest.current!.offsetHeight;
      const rows = [...el.querySelectorAll("summary")].reduce((sum, s) => sum + s.offsetHeight, 0);
      el.style.setProperty("--letter", `${letter}px`);
      el.style.setProperty("--rows", `${rows}px`);
    };
    measure();
    const sizes = new ResizeObserver(measure);
    sizes.observe(longest.current!);
    el.querySelectorAll("summary").forEach((s) => sizes.observe(s));
    return () => sizes.disconnect();
  }, []);

  const only = (open: number) => {
    if (!window.matchMedia(BESIDE).matches) return false;
    return letters.current.map((l, i) => i !== open && !!l?.close()).includes(true);
  };

  return (
    <section id="faq" className="faq on-cotton ground">
      <div className="wrap faq-grid">
        <h2 className="h2 faq-title">The move to product</h2>
        <div className="faq-sheet">
          <Near height="100%" load={() => import("./faq/Request")} />
        </div>
        <div ref={list} className="faq-list">
          {faqs.map((f, i) => (
            <Letter key={f.q} ref={(l) => void (letters.current[i] = l)} q={f.q} a={f.a} open={i === 0} onOpen={() => only(i)} />
          ))}
          <div ref={longest} aria-hidden className="faq-longest">
            {faqs.map((f) => (
              <p key={f.q} className="faq-letter">{f.a}</p>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
