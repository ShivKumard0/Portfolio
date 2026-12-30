import { research } from "../data/content";
import { Cloth } from "../ui/Cloth";

export function Research() {
  return (
    <section id="research" className="ground py-20 md:py-28">
      <div className="wrap grid grid-cols-1 items-center gap-12 lg:grid-cols-[1.25fr_1fr] lg:gap-16">
        <div>
          <p className="font-medium text-ink-dim">{research.venue}</p>
          <h2 className="h2 mt-3 !text-[clamp(1.9rem,3.2vw,2.9rem)]">{research.title}</h2>
          <p className="mt-5 max-w-[38rem] text-ink-dim">
            {research.summary} {research.patent}.
          </p>
          <a href={research.github} target="_blank" rel="noreferrer" className="link mt-6 inline-block">
            See the model code
          </a>
        </div>
        <Cloth motif="pulse" dyes={["lac", "leaf", "madder", "sky", "turmeric"]} cell={5} feather={0.3} className="pinked h-[260px] md:h-[360px]" />
      </div>
    </section>
  );
}
