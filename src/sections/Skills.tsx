import { skillGroups } from "../data/content";

export function Skills() {
  return (
    <section id="skills" className="on-cotton ground pt-20 md:pt-28">
      <div className="wrap">
        <h2 className="h2">What I work with</h2>
        <div className="mt-10 grid grid-cols-1 gap-x-12 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
          {skillGroups.map((g) => (
            <div key={g.title}>
              <div aria-hidden className="thread" style={{ ["--c" as string]: `var(--${g.accent})` }} />
              <h3 className="mt-4 font-display text-2xl font-bold">{g.title}</h3>
              <ul className="mt-3 columns-2 gap-6 space-y-1 text-ink-dim sm:columns-1">
                {g.skills.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
