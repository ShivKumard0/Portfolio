import { timeline } from "../data/content";

export function Journey() {
  return (
    <section id="journey" className="on-cotton ground py-20 md:py-28">
      <div className="wrap">
        <h2 className="h2">Where I've been</h2>
        <ol className="mt-12 space-y-14">
          {timeline.map((item) => (
            <li key={item.title} className="grid grid-cols-1 gap-x-16 gap-y-4 border-t-2 border-ink pt-6 lg:grid-cols-[1fr_1.6fr]">
              <div>
                <h3 className="font-display text-3xl font-bold leading-tight">{item.title}</h3>
                <p className="mt-1 font-medium">{item.org}</p>
                <p className="text-ink-dim">{item.period}</p>
              </div>
              <ul className="list-disc space-y-3 pl-5 marker:text-ink-faint">
                {item.points.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
