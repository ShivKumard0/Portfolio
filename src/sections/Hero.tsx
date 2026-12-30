import { profile } from "../data/content";
import Untangle from "./hero/Untangle";

export function Hero() {
  return (
    <section id="top" className="ground overflow-hidden">
      <div className="wrap grid grid-cols-1 items-center gap-7 pb-10 pt-7 sm:gap-10 lg:min-h-[calc(100vh-116px)] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)] lg:gap-8 lg:py-8">
        <div>
          <h1 className="font-display text-[clamp(2.7rem,min(5.1vw,9.6vh),6.4rem)] font-bold leading-[0.99]">
            <span className="block">Give me the&nbsp;mess.</span>
            <span className="block">I'll hand you the&nbsp;product.</span>
          </h1>
          <p className="mt-5 max-w-[34rem] text-lg text-ink-dim md:text-xl md:leading-relaxed">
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
          </div>
          <p className="mt-5 font-medium">{profile.availability}. {profile.location}.</p>
        </div>
        <div className="drawn relative h-[460px] w-full sm:h-[600px] lg:h-[min(max(680px,40vw),calc(100vh-170px))]">
          <Untangle />
        </div>
      </div>
    </section>
  );
}
