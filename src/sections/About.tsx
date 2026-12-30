import { lazy, Suspense } from "react";
import { profile, certifications } from "../data/content";

const Desk = lazy(() => import("./hero/Desk"));

export function About() {
  return (
    <section id="about" className="ground overflow-hidden py-20 md:py-28">
      <div className="wrap grid grid-cols-1 items-center gap-12 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-16">
        <div className="drawn h-[460px] sm:h-[660px]">
          <Suspense fallback={null}>
            <Desk />
          </Suspense>
        </div>
        <div>
          <h2 className="h2">I write the spec, then build the first version.</h2>
          <div className="mt-6 space-y-4 text-ink-dim">
            {profile.about.map((p) => (
              <p key={p.slice(0, 24)}>{p}</p>
            ))}
          </div>
          <dl className="mt-8 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 border-t border-surface-line pt-6">
            <dt className="text-ink-faint">Based in</dt>
            <dd>{profile.location}</dd>
            <dt className="text-ink-faint">Certified</dt>
            <dd>{certifications.join(", ")}</dd>
            <dt className="text-ink-faint">Code</dt>
            <dd>
              <a href={profile.github} target="_blank" rel="noreferrer" className="link">
                github.com/ShivKumard0
              </a>
            </dd>
          </dl>
        </div>
      </div>
    </section>
  );
}
