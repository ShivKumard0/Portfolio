import { metrics } from "../data/content";
import { Cloth, ThreadCount } from "../ui/Cloth";

const swatches = [
  <ThreadCount key="40" dyed={40} total={100} dye="leaf" />,
  <ThreadCount key="35" dyed={35} total={100} dye="sky" />,
  <ThreadCount key="30" dyed={30} total={30} dye="lac" />,
  <Cloth key="1" motif="diamonds" dyes={["madder"]} cell={3.4} className="h-24 md:h-36" />,
];

export function Metrics() {
  return (
    <section aria-label="Results" className="on-cotton ground py-16 md:py-24">
      <div className="wrap grid grid-cols-2 gap-x-5 gap-y-10 lg:grid-cols-4 lg:gap-9">
        {metrics.map((m, i) => (
          <div key={m.label}>
            {swatches[i]}
            <p className="mt-4 font-display text-[clamp(3rem,6vw,5.4rem)] font-bold leading-none">
              {m.prefix}
              {m.value}
              {m.suffix}
            </p>
            <p className="mt-2 leading-snug text-ink-dim">{m.label}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
