import { projects, Project } from "../data/content";
import { Cloth } from "../ui/Cloth";
import type { Motif } from "../ui/weave";

const motifs: Record<string, { motif: Motif; label: string }> = {
  praxis: { motif: "bars", label: "Stock by product, with the overstocked one flagged" },
  capintel: { motif: "heat", label: "Valuation by growth and WACC" },
  "stress-monitor": { motif: "pulse", label: "EDA, HRV, EEG, BP and SpO₂" },
};

function Links({ p }: { p: Project }) {
  return (
    <span className="flex gap-5">
      {p.live && (
        <a href={p.live} target="_blank" rel="noreferrer" className="link" aria-label={`Open ${p.name}`}>
          Open it
        </a>
      )}
      {p.github && (
        <a href={p.github} target="_blank" rel="noreferrer" className="link" aria-label={`Code for ${p.name}`}>
          Code
        </a>
      )}
    </span>
  );
}

function Featured({ p, big }: { p: Project; big?: boolean }) {
  const { motif, label } = motifs[p.id];
  return (
    <article className={big ? "xl:row-span-2" : "grid gap-5 sm:grid-cols-[200px_1fr] sm:gap-7"}>
      <figure>
        <Cloth motif={motif} dyes={p.id === "stress-monitor" ? ["lac", "sky", "leaf", "madder", "turmeric"] : undefined} cell={4} feather={0.3} className={`pinked ${big ? "h-[280px] md:h-[430px]" : "h-[200px] sm:h-[290px]"}`} />
        <figcaption className="mt-2 text-base leading-snug text-ink-faint">{label}</figcaption>
      </figure>
      <div className={big ? "mt-5" : ""}>
        <h3 className={`font-display font-bold leading-none ${big ? "text-3xl md:text-5xl" : "text-2xl md:text-3xl"}`}>{p.name}</h3>
        <p className="mt-2 font-semibold">{p.subtitle}</p>
        <p className="mt-2 text-ink-dim">{p.description}</p>
        <p className="mt-3 text-base text-ink-faint">{p.stack.join(", ")}</p>
        <div className="mt-3">
          <Links p={p} />
        </div>
      </div>
    </article>
  );
}

export function Projects() {
  const featured = projects.filter((p) => motifs[p.id]);
  const rest = projects.filter((p) => !motifs[p.id]);
  return (
    <section id="projects" className="on-cotton ground pb-20 pt-4 md:pb-28">
      <div className="wrap">
        <h2 className="h2">Things I built myself</h2>
        <p className="mt-4 max-w-[36rem] text-ink-dim">
          Prototypes and working apps. Open the live ones, or read the code.
        </p>
        <div className="mt-12 grid grid-cols-1 gap-x-16 gap-y-14 xl:grid-cols-[1.1fr_1fr]">
          {featured.map((p, i) => (
            <Featured key={p.id} p={p} big={i === 0} />
          ))}
        </div>
        <ul className="mt-16 border-t-2 border-ink">
          {rest.map((p) => (
            <li
              key={p.id}
              className="grid grid-cols-1 gap-x-10 gap-y-2 border-b border-surface-line py-7 lg:grid-cols-[1fr_1.9fr_9rem]"
            >
              <div>
                <h3 className="font-display text-2xl font-bold leading-tight">{p.name}</h3>
                <p className="font-medium text-ink-dim">{p.subtitle}</p>
              </div>
              <div>
                <p className="text-ink-dim">{p.description}</p>
                <p className="mt-1 text-base text-ink-faint">{p.stack.join(", ")}</p>
              </div>
              <Links p={p} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
