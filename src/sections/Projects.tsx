import type { ComponentType } from "react";
import { projects, Project } from "../data/content";
import { Near } from "../ui/scroll/Near";
import { Kind, PIECE_CSS, usePieceHeight } from "./projects/kit";
import { PHONE, useMedia } from "./projects/usePiece";
import "./projects/papers.css";

/** The four that work right here, in page order. */
const pieces: Record<string, { kind: Kind; load: () => Promise<{ default: ComponentType }> }> = {
  praxis: { kind: "yard", load: () => import("./projects/Yard") },
  capintel: { kind: "scale", load: () => import("./projects/Scale") },
  "stress-monitor": { kind: "monitor", load: () => import("./projects/Monitor") },
  vantage: { kind: "files", load: () => import("./projects/Files") },
};
/** The pop-up card of each plain row, as tall as its column is wide in the drawing's own shape. */
const paper = () => import("./projects/Papers");
const paperHeight = (width: number) => Math.round(width * (width < 210 ? 162 / 206 : 166 / 260));
/** Live sites that open to an error. They show only their code until they are fixed. */
const DOWN = ["vantage", "mindmate-care"];

/** A piece in a box of its exact height. Near.tsx fetches it, and keeps the box if it does not come. */
function Miniature({ id }: { id: string }) {
  const { kind, load } = pieces[id];
  return <Near height={usePieceHeight(kind)} load={load} />;
}

function Links({ p }: { p: Project }) {
  return (
    <span className="flex items-start gap-5">
      {p.live && !DOWN.includes(p.id) && (
        <a href={p.live} target="_blank" rel="noreferrer" className="link -my-2.5 min-w-[44px] py-2.5" aria-label={`Open ${p.name}`}>
          Open it
        </a>
      )}
      {p.github && (
        <a href={p.github} target="_blank" rel="noreferrer" className="link -my-2.5 min-w-[44px] py-2.5" aria-label={`Code for ${p.name}`}>
          Code
        </a>
      )}
    </span>
  );
}

/** On a wide window the name and the piece fill one screen together: 68px here, the rest in kit.tsx. */
function Featured({ p }: { p: Project }) {
  return (
    <article className="w-full max-w-[640px] lg:max-w-none">
      <div data-fit>
        <header className="pb-2">
          <h3 className="font-display text-[30px] font-bold leading-[32px] sm:text-[36px] sm:leading-[36px]">{p.name}</h3>
          <p className="text-[17px] font-medium leading-6 text-ink-dim">{p.subtitle}</p>
        </header>
        <Miniature id={p.id} />
      </div>
      <p className="mt-4 text-ink-dim">{p.description}</p>
      <p className="mt-3 text-base text-ink-faint">{p.stack.join(", ")}</p>
      <div className="mt-3">
        <Links p={p} />
      </div>
    </article>
  );
}

export function Projects() {
  const featured = projects.filter((p) => pieces[p.id]);
  const rest = projects.filter((p) => !pieces[p.id]);
  const phone = useMedia(PHONE);
  return (
    <section id="projects" className="on-cotton ground pb-20 pt-4 md:pb-28">
      <style>{PIECE_CSS}</style>
      <div className="wrap">
        <h2 className="h2">Things I built myself</h2>
        <p className="mt-4 max-w-[36rem] text-ink-dim">
          Prototypes and working apps. The first four work right here.
        </p>
        <div className="mt-12 grid grid-cols-1 gap-y-[72px] lg:grid-cols-2 lg:gap-x-8 lg:gap-y-[88px] xl:gap-x-14">
          {featured.map((p) => (
            <Featured key={p.id} p={p} />
          ))}
        </div>
        {/* On a phone the five lie side by side, and the row is swiped (papers.css). */}
        <ul className="pp-list" aria-label="Five more projects" tabIndex={phone ? 0 : undefined}>
          {rest.map((p) => (
            <li
              key={p.id}
              className="pp-row border-b border-surface-line transition-shadow hover:shadow-[0_2px_0_rgb(var(--ink))]"
            >
              <div className="pp-name">
                <h3 className="font-display text-2xl font-bold leading-tight">{p.name}</h3>
                <p className="font-medium text-ink-dim">{p.subtitle}</p>
              </div>
              <div className="pp-text">
                <p className="text-ink-dim">{p.description}</p>
                <p className="mt-1 text-base text-ink-faint">{p.stack.join(", ")}</p>
              </div>
              <div className="pp-links">
                <Links p={p} />
              </div>
              <div className="pp-room drawn" data-of={p.id}>
                <Near height={paperHeight} load={paper} props={{ id: p.id }} />
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
