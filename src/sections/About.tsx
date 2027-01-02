import { profile, certifications } from "../data/content";
import { Near } from "../ui/scroll/Near";
import { useRoom } from "../ui/stage/stage";

/** A phone with a short window: the heading and the sheet draw in a little, so they stand in it together. */
const SHORT = {
  section: "[@media(max-width:639px)_and_(max-height:740px)]:pt-4",
  grid: "[@media(max-width:639px)_and_(max-height:740px)]:gap-y-3",
  title: "[@media(max-width:639px)_and_(max-height:740px)]:!text-[min(1.625rem,6.7vw)]",
  sheet: "[@media(max-width:639px)_and_(max-height:740px)]:max-h-[min(calc((100vw-40px)*1.58),max(484px,calc(100svh-164px)))]",
};

const desk = () => import("./hero/Desk");

/*
 * One window: the words on the left, him and the things he made on the right. The words set themselves
 * a little smaller in a short window, so both always end above its bottom edge.
 */
export function About() {
  const { room, natural } = useRoom();
  return (
    <section id="about" className={`ground overflow-hidden pb-20 pt-9 lg:pt-5 ${SHORT.section}`}>
      <div className={`wrap grid grid-cols-1 gap-y-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.38fr)] lg:grid-rows-[1fr_auto_auto_1fr] lg:gap-x-12 lg:gap-y-0 ${SHORT.grid}`}>
        <h2 className={`h2 lg:row-start-2 lg:!text-[clamp(1.9rem,2.5vw,2.4rem)] ${SHORT.title}`}>I write the spec, then build the first version.</h2>
        {/* On a phone the sheet is as tall as its width asks for, and no taller. */}
        <div
          className={`drawn max-h-[calc((100vw-40px)*1.58)] min-w-0 sm:max-h-none lg:col-start-2 lg:row-span-4 lg:row-start-1 ${SHORT.sheet}`}
          style={{ height: natural ? 552 : Math.min(room, 660) }}
        >
          <Near height="100%" load={desk} />
        </div>
        <div className="lg:row-start-3 lg:mt-4 lg:text-[15.5px] lg:leading-[1.36] [@media(min-width:1200px)_and_(min-height:681px)]:text-[17px] [@media(min-width:1200px)_and_(min-height:681px)]:leading-[1.42]">
          <div className="space-y-3 text-ink-dim">
            {profile.about.map((p) => (
              <p key={p.slice(0, 24)}>{p}</p>
            ))}
          </div>
          <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 border-t border-surface-line pt-4">
            <dt className="text-ink-faint">Open to</dt>
            <dd className="[text-wrap:balance]">Product, Analyst and Business&nbsp;Analyst roles, {profile.location}</dd>
            <dt className="text-ink-faint">Certified</dt>
            <dd>{certifications.join(", ")}</dd>
            <dt className="text-ink-faint">Code</dt>
            <dd>
              <a href={profile.github} target="_blank" rel="noreferrer" className="link -my-2.5 inline-block py-2.5">
                github.com/ShivKumard0
              </a>
            </dd>
          </dl>
        </div>
      </div>
    </section>
  );
}
