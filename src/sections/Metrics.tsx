import { metrics } from "../data/content";
import { Drop } from "./metrics/Drop";

export function Metrics() {
  return (
    <section aria-label="Results" className="on-cotton ground pb-4 pt-8 md:pb-6 md:pt-10">
      <div className="mx-auto w-full md:w-[min(var(--wrap),100%-96px)]">
        <Drop items={metrics} />
      </div>
    </section>
  );
}
