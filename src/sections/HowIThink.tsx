import { lazy, Suspense } from "react";
import { howIThink } from "../data/content";

const SprintGame = lazy(() => import("./hero/SprintGame"));

export function HowIThink() {
  return (
    <section id="thinking" className="on-cotton ground py-20 md:py-28">
      <div className="wrap grid grid-cols-1 gap-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:gap-14">
        <div>
          <h2 className="h2">How I decide what gets built</h2>
          <ol className="mt-10 space-y-8">
            {howIThink.map((item) => (
              <li key={item.step}>
                <h3 className="font-display text-2xl font-bold">{item.title}</h3>
                <p className="mt-2 text-ink-dim">{item.text}</p>
              </li>
            ))}
          </ol>
        </div>
        <div className="drawn h-[480px] sm:h-[660px] lg:sticky lg:top-24 lg:self-start">
          <Suspense fallback={null}>
            <SprintGame />
          </Suspense>
        </div>
      </div>
    </section>
  );
}
