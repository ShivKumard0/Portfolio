import { timeline } from "../data/content";
import { useJourney } from "./journey2/useJourney";
import "./journey2/journey.css";

const NOW = Math.max(0, timeline.findIndex((item) => item.period.endsWith("Present")));

/** On a phone the longest title breaks before its last word, so it cannot change its wrapping as it turns bold. */
function Title({ children }: { children: string }) {
  const [, start, end] = children.match(/^(.+ )(Intern)$/) ?? [];
  if (!end) return <>{children}</>;
  return (
    <>
      {start}
      <br className="sm:hidden" />
      {end}
    </>
  );
}

/** In the wide column a point never leaves one or two words alone on its last line. */
function Point({ children }: { children: string }) {
  const [, start, end] = children.match(/^(.+ )(\S+ \S+ \S+)$/) ?? [];
  if (!end) return <>{children}</>;
  return (
    <>
      {start}
      <span className="lg:whitespace-nowrap">{end}</span>
    </>
  );
}

export function Journey() {
  const { list, phases, bold } = useJourney(timeline.length, NOW);
  return (
    <section id="journey" className="on-cotton ground">
      <div className="wrap">
        <h2 className="h2">Where I've been</h2>
        <ol ref={list} className="journey-list">
          {timeline.map((item, i) => (
            <li
              key={item.title}
              className={i === bold ? "journey-role journey-role-on" : "journey-role"}
              data-phase={phases[i]}
            >
              <div aria-hidden className={i === NOW ? "journey-line journey-line-now" : "journey-line"} />
              <div className="journey-row">
                <div>
                  <h3 className="journey-title font-display">
                    <Title>{item.title}</Title>
                  </h3>
                  <p className="journey-org">{item.org}</p>
                  <p className="journey-dates">{item.period}</p>
                </div>
                <ul className="journey-points">
                  {item.points.map((p) => (
                    <li key={p}>
                      <Point>{p}</Point>
                    </li>
                  ))}
                </ul>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
