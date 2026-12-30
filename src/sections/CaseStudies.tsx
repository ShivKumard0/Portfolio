import { ReactNode } from "react";
import { caseStudies, CaseStudy } from "../data/content";
import { LntFlow } from "./cases/LntFlow";
import { CittaaThreads, OncCard, SelLayer } from "./cases/diagrams";

const diagrams: Record<string, ReactNode> = {
  sel: <SelLayer />,
  lnt: <LntFlow />,
  onc: <OncCard />,
  cittaa: <CittaaThreads />,
};

function Case({ cs, cotton }: { cs: CaseStudy; cotton: boolean }) {
  return (
    <article id={`case-${cs.id}`} className={`${cotton ? "on-cotton " : ""}ground py-20 md:py-28`}>
      <div className="wrap">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1.2fr_1fr] lg:gap-16">
          <header>
            <p className="font-medium text-ink-dim">{cs.org}</p>
            <h3 className="h2 mt-3">{cs.title}</h3>
            <p className="mt-5 max-w-[34rem] text-xl leading-snug">{cs.hook}</p>
          </header>
          <dl className="grid content-end gap-5 sm:grid-cols-3 lg:grid-cols-1">
            {cs.impact.map((im) => (
              <div key={im.stat} className="lg:grid lg:grid-cols-[minmax(0,11rem)_1fr] lg:items-baseline lg:gap-5">
                <dt
                  className={`font-display font-bold leading-none ${
                    /^\d+%$/.test(im.stat) ? "text-6xl" : "text-2xl"
                  } ${cotton ? "" : "text-lime"}`}
                >
                  {im.stat}
                </dt>
                <dd className="mt-2 leading-snug text-ink-dim lg:mt-0">{im.detail}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="my-14 md:my-16">{diagrams[cs.id]}</div>

        <div className="grid grid-cols-1 gap-10 lg:grid-cols-[1fr_1.5fr] lg:gap-16">
          <div>
            <h4 className="font-display text-2xl font-bold">The problem</h4>
            <p className="mt-3 text-ink-dim">{cs.problem}</p>
          </div>
          <div>
            <h4 className="font-display text-2xl font-bold">What I did</h4>
            <ul className="mt-3 list-disc space-y-3 pl-5 marker:text-ink-faint">
              {cs.actions.map((a) => (
                <li key={a}>{a}</li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </article>
  );
}

export function CaseStudies() {
  return (
    <section id="work" aria-labelledby="work-title">
      <div className="on-cotton ground pb-20 pt-4 md:pb-28">
        <div className="wrap">
          <h2 id="work-title" className="h2">
            Four problems I worked on
          </h2>
          <ul className="mt-9 border-t-2 border-ink">
            {caseStudies.map((cs) => (
              <li key={cs.id} className="border-b border-surface-line">
                <a
                  href={`#case-${cs.id}`}
                  className="group grid grid-cols-1 gap-x-8 gap-y-1 py-5 md:grid-cols-[1.7fr_1fr] md:items-baseline"
                >
                  <span className="font-display text-2xl font-bold leading-snug decoration-[3px] underline-offset-4 group-hover:underline">
                    {cs.title}
                  </span>
                  <span className="font-medium text-ink-dim">{cs.result}</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
      {caseStudies.map((cs, i) => (
        <Case key={cs.id} cs={cs} cotton={i % 2 === 1} />
      ))}
    </section>
  );
}
