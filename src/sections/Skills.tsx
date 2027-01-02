import { CSSProperties, useRef, useSyncExternalStore } from "react";
import { skillGroups } from "../data/content";
import { useStrings } from "./skills2/useStrings";
import "./skills2/skills.css";

const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
const watchCalm = (tell: () => void) => {
  calm.addEventListener("change", tell);
  return () => calm.removeEventListener("change", tell);
};

/** Past this many, a list is set in two columns so all four end level. */
const LONG = 10;

export function Skills() {
  const list = useRef<HTMLDivElement>(null);
  const still = useSyncExternalStore(watchCalm, () => calm.matches);
  useStrings(list, still);

  return (
    <section id="skills" className="skills on-cotton ground">
      <div className="wrap">
        <h2 className="h2">What I work with</h2>
        <div ref={list} className="skills-list">
          {skillGroups.map((g) => (
            <div key={g.title} className="skills-group">
              <div aria-hidden className="skills-strip">
                <div className="thread" style={{ "--c": `var(--${g.accent})` } as CSSProperties} />
              </div>
              <h3 className="skills-title font-display">
                {still ? (
                  g.title
                ) : (
                  <button type="button" aria-describedby="skills-pluck">
                    {g.title}
                  </button>
                )}
              </h3>
              <ul
                className="skills-items"
                data-pair={g.skills.length > LONG || undefined}
                style={{ "--half": Math.ceil(g.skills.length / 2) } as CSSProperties}
              >
                {g.skills.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
            </div>
          ))}
          {skillGroups.map((g) => (
            <canvas key={g.title} aria-hidden />
          ))}
        </div>
        <p id="skills-pluck" hidden>
          Plucks the thread above this list.
        </p>
      </div>
    </section>
  );
}
