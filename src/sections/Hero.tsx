import { profile } from "../data/content";
import Pocket from "./hero/Pocket";
import "./hero/hero.css";

export function Hero() {
  return (
    <section id="top" className="hero ground">
      <div className="hero-grid">
        <h1 className="hero-title font-display">
          <span className="block">Give me the&nbsp;mess.</span>
          <span className="block">I'll hand you the&nbsp;product.</span>
        </h1>
        <div className="hero-stage">
          <Pocket />
        </div>
        <div className="hero-words flex flex-col">
          <p className="max-w-[34rem] text-lg text-ink-dim md:text-xl md:leading-relaxed">
            I'm Shiv Kumar, a business analyst moving into product. I sit with
            the people stuck in a broken process, work out what's really wrong,
            and prototype the fix before anyone signs off on it.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <a href="#work" className="sewn">
              See what I've fixed
            </a>
            <a href={profile.resumeUrl} target="_blank" rel="noreferrer" className="sewn sewn-plain">
              Resume
            </a>
            {/* in a wider window this door is in the header */}
            <button type="button" className="link min-h-[44px] max-md:w-full max-md:text-left md:text-base xl:hidden" onClick={() => window.dispatchEvent(new Event("open-short"))}>
              The one-minute version
            </button>
          </div>
          <p className="hero-open mt-5 font-medium">
            {profile.availability}, {profile.location}.
          </p>
        </div>
      </div>
    </section>
  );
}
