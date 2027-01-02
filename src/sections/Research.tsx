import { research } from "../data/content";
import { Near } from "../ui/scroll/Near";
import { useRoom } from "../ui/stage/stage";
import { fetchBody } from "./research/WiredBody";
import { sheetHeight } from "./research/WiredLayout";

/** The code and the body come together: the machines never stand there without the man. */
const figure = () => Promise.all([import("./research/WiredPiece"), fetchBody()]).then(([piece]) => piece);

export function Research() {
  const { room, window: high, natural } = useRoom();
  /** In a low window the words draw together, so that they and the figure stand in it at once. */
  const low = high < 650;
  return (
    // The loose threads of the next section hang in the bottom padding (src/ui/scroll/Joins.tsx), so it stays deep.
    <section id="research" className="ground overflow-x-clip py-20 md:py-28 lg:pt-6">
      <div className="wrap grid grid-cols-1 items-center gap-y-8 lg:grid-cols-[384px_minmax(0,1fr)] lg:gap-x-11">
        {/* The heading is larger than in the other sections: this is the work he is proudest of. */}
        <div>
          <h2 className={`h2 !text-[52px] !leading-[.95] ${low ? "lg:!text-[64px]" : "lg:!text-[74px]"}`}>{research.heading}</h2>
          <p
            className={`relative mt-3.5 w-fit rounded-[3px] bg-[#f7f2e6] px-4 pb-[7px] pt-[9px] text-[17px] font-semibold leading-[1.2] text-[#1b2160] shadow-[0_3px_0_#b9ae92] after:pointer-events-none after:absolute after:inset-[5px] after:border-[1.5px] after:border-dashed after:border-[#1b2160]/50 ${low ? "" : "lg:mt-5"}`}
          >
            {research.published}
          </p>
          <h3 className={`h2 mt-[18px] !text-[23px] !leading-[1.14] lg:!text-[25.5px] ${low ? "lg:mt-4" : "lg:mt-[22px]"}`}>{research.title}</h3>
          <p className="mt-2.5 text-[16.5px] leading-[1.42] text-ink-dim">{research.venue}</p>
          <p className="mt-3 text-[17px] leading-normal text-ink-dim">{research.summary}</p>
          <p className="mt-4 font-display text-xl font-bold leading-tight text-[#ffc63d]">{research.patent}.</p>
          <a href={research.github} target="_blank" rel="noreferrer" className="link -mb-2.5 mt-0.5 inline-block py-2.5">
            See the model code
          </a>
        </div>
        <Near height={(width) => sheetHeight(width, room, natural)} load={figure} />
      </div>
    </section>
  );
}
