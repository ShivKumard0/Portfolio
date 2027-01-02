import { forwardRef, useImperativeHandle, useLayoutEffect, useRef } from "react";
import type { CSSProperties, ReactNode } from "react";
import { useWoven } from "./cloths";
import { bakeCreases, edge } from "./creases";
import { ROLES, Words, creased } from "./letterText";

/** Ragged while the paper is crushed, straight once it is flat. */
const EDGE = `polygon(${edge()
  .map(({ x, y, dx, dy }) => [[x, dx], [y, dy]].map(([at, by]) => `calc(${(at * 100).toFixed(2)}% + var(--flat) * ${by.toFixed(2)}px)`).join(" "))
  .join(",")})`;

/** The red thread under one blank: a running stitch while it is empty, a solid line once it is filled. */
function Stitch({ n, filled, back, className = "" }: { n: number; filled: boolean; back?: boolean; className?: string }) {
  return (
    <i aria-hidden className={`end-stitch ${className}`} data-back={back || undefined} style={{ "--sewn": `var(--s${n})` } as CSSProperties}>
      <i className="end-stitch-run" />
      <i className="end-stitch-full" style={{ opacity: filled ? 1 : 0 }} />
    </i>
  );
}

/** The label is the start of the first line, so it scrolls away with that line. */
function followScroll(area: HTMLTextAreaElement) {
  const row = area.parentElement!;
  row.style.setProperty("--up", `${area.scrollTop}px`);
  row.toggleAttribute("data-scrolled", area.scrollTop > 1);
}

const Rows = ({ words: w, name, role, mess }: { words: Words; name: ReactNode; role: ReactNode; mess: ReactNode }) => (
  <>
    <div className="end-row">
      <label htmlFor={typeof name === "string" ? undefined : "letter-name"}>Hi Shiv, I'm</label>
      <span className="end-blank">{name}<Stitch n={0} filled={!!w.name.trim()} back /></span>
    </div>
    <div className="end-row">
      <label htmlFor={typeof role === "string" ? undefined : "letter-role"}>I'm hiring for</label>
      <span className="end-blank">{role}<Stitch n={1} filled={!!w.role} /></span>
    </div>
    <div className="end-row end-mess">
      <label data-mess-label htmlFor={typeof mess === "string" ? undefined : "letter-mess"}>The mess:</label>
      {typeof mess === "string" ? <span className="end-mess-text">{mess}</span> : mess}
      <Stitch n={2} filled={!!w.mess.trim()} back className="end-mess-1" />
      <Stitch n={3} filled={!!w.mess.trim()} className="end-mess-2" />
    </div>
  </>
);

export interface LetterHandle {
  focusName: () => void;
  sheet: () => HTMLElement | null;
}

const SMOOTH = 520;
/**
 * A hand pressing the paper: the creases go first under the words just written and the flat part spreads from
 * there over the whole sheet. Emptying a blank lets them come back everywhere at once.
 */
function press(sheet: HTMLElement, creases: HTMLElement, row: number, was: number, now: number) {
  const full = parseFloat(getComputedStyle(creases).getPropertyValue("--crease")) || 0.8;
  if (now > was) return [creases.animate([{ opacity: full * was }, { opacity: full * now }], { duration: SMOOTH, easing: "ease-out" })];
  const line = sheet.querySelectorAll<HTMLElement>(".end-row")[row];
  const [x, y] = [sheet.offsetWidth * 0.36, line.offsetTop + line.offsetHeight / 2];
  const far = Math.hypot((sheet.offsetWidth - x) / 3, Math.max(y, sheet.offsetHeight - y)) / 0.6;
  const mask = `radial-gradient(ellipse calc(var(--spread) * 3) var(--spread) at ${x}px ${y}px, rgb(0 0 0 / ${now / was}) 60%, #000)`;
  const frame = (spread: number) => ({ "--spread": `${spread.toFixed(1)}px`, opacity: full * was, maskImage: mask, webkitMaskImage: mask });
  const moves = [creases.animate([frame(8), frame(far)], { duration: SMOOTH, easing: "cubic-bezier(0.3, 0.5, 0.4, 1)" })];
  // The last crease is out: the light runs over the flat sheet, once.
  const light = sheet.querySelector<HTMLElement>(".end-light");
  if (!now && light)
    moves.push(light.animate([{ transform: "translateX(-100%)", visibility: "visible" }, { transform: "translateX(340%)", visibility: "visible" }], { duration: 420, delay: 300, easing: "ease-in-out" }));
  return moves;
}

/** The paper he left for you on the landing page, opened out and ready to write on. */
export const Letter = forwardRef<LetterHandle, { words: Words; onChange: (w: Words) => void }>(function Letter({ words, onChange }, ref) {
  const name = useRef<HTMLInputElement>(null);
  const role = useRef<HTMLSelectElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  useImperativeHandle(ref, () => ({
    focusName: () => name.current?.focus({ preventScroll: true }),
    sheet: () => sheet.current,
  }));
  const creases = useRef<HTMLElement>(null);
  const level = creased(words);
  const before = useRef({ words, level });
  const moves = useRef<Animation[]>([]);
  useLayoutEffect(() => {
    const { words: old, level: was } = before.current;
    before.current = { words, level };
    if (was === level || !sheet.current || !creases.current) return;
    moves.current.forEach((a) => a.cancel());
    moves.current = [];
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const row = (["name", "role", "mess"] as const).findIndex((k) => !old[k].trim() !== !words[k].trim());
    moves.current = press(sheet.current, creases.current, Math.max(0, row), was, level);
  }, [words, level]);

  const set = (key: keyof Words) => (e: { target: { value: string } }) => onChange({ ...words, [key]: e.target.value });

  return (
    <div ref={sheet} role="group" aria-label="Your letter" className="end-paper">
      <i aria-hidden className="end-leaf"><i style={{ clipPath: EDGE }}><i ref={creases} className="end-creases" style={{ "--level": level } as CSSProperties} /><i className="end-light" /></i></i>
      <Rows
        words={words}
        name={
          <input
            ref={name}
            id="letter-name"
            type="text"
            autoComplete="name"
            maxLength={60}
            placeholder="your name, your company"
            value={words.name}
            onChange={set("name")}
            enterKeyHint="next"
            onKeyDown={(e) => {
              if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
              e.preventDefault();
              role.current?.focus();
            }}
          />
        }
        role={
          <>
            <select ref={role} id="letter-role" value={words.role} onChange={set("role")} data-empty={!words.role || undefined}>
              <option value="">choose a role</option>
              {ROLES.map(([r]) => <option key={r}>{r}</option>)}
            </select>
            <svg aria-hidden viewBox="0 0 12 8" className="end-chevron"><path d="m1 1.5 5 5 5-5" /></svg>
          </>
        }
        mess={
          <>
            <textarea
              id="letter-mess"
              rows={2}
              maxLength={280}
              placeholder="what keeps going wrong"
              value={words.mess}
              onChange={set("mess")}
              onScroll={(e) => followScroll(e.currentTarget)}
              onBlur={(e) => (e.currentTarget.scrollTop = 0)}
            />
            {/* Stands in for the box while nobody is writing in it: a box cannot end in "…" when there is more. */}
            <span aria-hidden className="end-mess-text">{words.mess}</span>
          </>
        }
      />
    </div>
  );
});

/** The same letter in plain print, for the paper that folds. */
export function Printed({ words }: { words: Words }) {
  return (
    <div className="end-paper">
      <i className="end-creases" />
      <Rows words={words} name={words.name} role={words.role} mess={words.mess} />
    </div>
  );
}

/** Crushes a blank sheet once. Its creases are then shared by the letter and by every piece of it that folds. */
export function Creases() {
  const ref = useWoven((canvas) => {
    const sheet = bakeCreases(canvas.clientWidth, canvas.clientHeight, 12, canvas.clientWidth > 420 ? 44 : 34);
    canvas.closest<HTMLElement>(".end")?.style.setProperty("--creases", `url(${sheet.toDataURL("image/jpeg", 0.88)})`);
  });
  return <canvas ref={ref} aria-hidden width={1} height={1} className="end-creases-maker" />;
}
