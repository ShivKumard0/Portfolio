import { ComponentType, ReactNode, useRef } from "react";
import { caseStudies, CaseStudy } from "../data/content";
import { Near } from "../ui/scroll/Near";
import { Room, useRoom } from "../ui/stage/stage";
import { layout } from "./cases/CittaaGapGeometry";
import { plan } from "./cases/OncPhoneLayout";
import { Marked, useMarks } from "./work/Marked";
import { ProblemsTitle } from "./work/ProblemsTitle";

/* Each piece is fetched and built only as the reader comes near. Its height is known before, and never changes. */
interface PieceOf {
  height: (width: number, room: Room) => number;
  load: () => Promise<{ default: ComponentType }>;
}
const fill = (natural: number) => (_: number, r: Room) => (r.natural ? natural : Math.min(r.room, 660));
const PIECES: Record<string, PieceOf> = {
  sel: { height: fill(560), load: () => import("./cases/SelCarry").then((m) => ({ default: m.SelCarry })) },
  lnt: { height: fill(520), load: () => import("./cases/LntUntangle").then((m) => ({ default: m.LntUntangle })) },
  onc: {
    height: (width, r) => {
      const p = plan(width, r.room, r.natural);
      return p.H * p.z;
    },
    load: () => import("./cases/OncBills"),
  },
  cittaa: {
    height: (width, r) => layout(width, r.natural ? Infinity : r.room).H,
    load: () => import("./cases/CittaaGap").then((m) => ({ default: m.CittaaGap })),
  },
};

function Piece({ id }: { id: string }) {
  const room = useRoom();
  const { height, load } = PIECES[id];
  return <Near height={(width) => height(width, room)} load={load} />;
}

/** What belongs together stays on one line. */
const whole = (title: string): ReactNode[] =>
  title.split(/(\S+-\S+|end to end)/).map((part, i) => (i % 2 ? <span key={i} className="whitespace-nowrap">{part}</span> : part));

/** The left column grows and shrinks with the height of the window, so that all of it stands beside the piece. */
const LEFT = "lg:text-[clamp(1rem,2.45vh,1.125rem)]";

function Results({ cs, cotton }: { cs: CaseStudy; cotton: boolean }) {
  const list = useRef<HTMLDListElement>(null);
  const marked = useMarks(list);
  // a result of several words keeps to one line, so the marker is one stroke
  const columns = cs.impact.some((im) => im.stat.length > 15) ? "grid-cols-[7.5rem_1fr] sm:grid-cols-[11rem_1fr] lg:grid-cols-[9.6em_1fr] lg:gap-3" : "grid-cols-[7.5rem_1fr]";
  return (
    <dl ref={list} className="mt-5 grid gap-2.5 border-t border-surface-line pt-4 lg:mt-[.75em] lg:gap-[.5em] lg:pt-[.7em]">
      {cs.impact.map((im, i) => (
        <div key={im.stat} className={`grid items-baseline gap-4 ${columns}`}>
          <dt className={`font-display font-bold ${/^\d+%$/.test(im.stat) ? "text-4xl leading-none lg:text-[1.9em]" : "text-lg leading-[1.16] lg:text-[1em]"} ${cotton ? "" : "text-lime"}`}>
            <Marked words={im.stat} on={marked.includes(i)} dark={!cotton} />
          </dt>
          <dd className="leading-snug [text-wrap:balance] text-ink-dim lg:leading-[1.3]">{im.detail}</dd>
        </div>
      ))}
    </dl>
  );
}

/*
 * One case, one screen: the words on the left, the piece you can play on the right, what I did in a row under both.
 * The piece gets the whole right column and must stay within useRoom().room (src/ui/stage/stage.ts), so that
 * nothing you need while playing is ever off screen. On a phone it comes straight after the opening line.
 */
function Case({ cs, cotton }: { cs: CaseStudy; cotton: boolean }) {
  return (
    <article id={`case-${cs.id}`} className={`${cotton ? "on-cotton " : ""}ground pb-14 pt-12 lg:pb-16 lg:pt-5`}>
      <div className="wrap grid grid-cols-1 gap-y-8 lg:grid-cols-[minmax(0,25rem)_minmax(0,1fr)] lg:grid-rows-[auto_1fr] lg:gap-x-12 lg:gap-y-0">
        <header className={`lg:pt-1 ${LEFT}`}>
          <p className="font-medium text-ink-dim lg:leading-[1.3]">{cs.org}</p>
          <h3 className="h2 mt-2 !text-[clamp(1.8rem,2.6vw,2.4rem)] lg:mt-[.25em] lg:!text-[clamp(1.6rem,min(2.5vw,4.6vh),2.25rem)]">{whole(cs.title)}</h3>
          <p className="mt-3 text-lg leading-snug lg:mt-[.55em] lg:text-[1.04em] lg:leading-[1.32]">{cs.hook}</p>
        </header>

        <div className="min-w-0 lg:col-start-2 lg:row-span-2 lg:row-start-1" data-case-stage>
          <Piece id={cs.id} />
        </div>

        <div className={`lg:pt-[.9em] ${LEFT}`}>
          <h4 className="font-display text-xl font-bold lg:text-[1.15em] lg:leading-tight">The problem</h4>
          <p className="mt-1.5 leading-snug text-ink-dim lg:mt-[.25em] lg:leading-[1.32]">{cs.problem}</p>
          <Results cs={cs} cotton={cotton} />
        </div>

        {cs.estimates && (
          <div className="lg:col-span-2 lg:pt-8">
            <h4 className="font-display text-xl font-bold [text-wrap:balance]">{cs.estimates.heading}</h4>
            <ul className="mt-3 grid grid-cols-2 gap-x-6 gap-y-6 lg:grid-cols-4 lg:gap-x-10">
              {cs.estimates.items.map((e) => (
                <li key={e.detail} className="border-t-2 border-ink pt-3">
                  <p className={`font-display font-bold leading-none ${cotton ? "" : "text-lime"}`}>
                    <span className="block h-[1.35em] text-lg">{e.upTo && "Up to"}</span>
                    <span className="block text-[2.9rem] lg:text-[3.4rem]">{e.stat}</span>
                  </p>
                  <p className="mt-2 leading-snug">{e.detail}</p>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="lg:col-span-2 lg:pt-8">
          <h4 className="font-display text-xl font-bold">What I did</h4>
          <ul className="mt-3 grid gap-x-10 gap-y-4 md:grid-cols-3">
            {cs.actions.map((a) => (
              <li key={a} className="border-t-2 border-ink pt-3 leading-snug">
                {a}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </article>
  );
}

/** In a low window the heading takes less of it, so that more of the first piece shows under it. */
const LOW = "[@media(min-width:1024px)_and_(max-height:760px)]:pb-11 [@media(min-width:1024px)_and_(max-height:760px)]:pt-2 [@media(min-width:1024px)_and_(max-height:760px)]:[&_h2]:text-[6.6vh]";

export function CaseStudies() {
  return (
    <section id="work" aria-labelledby="work-title">
      <div className={`on-cotton ground pb-14 pt-4 ${LOW}`}>
        <div className="wrap">
          <ProblemsTitle />
        </div>
      </div>
      {caseStudies.map((cs, i) => (
        <Case key={cs.id} cs={cs} cotton={i % 2 === 1} />
      ))}
    </section>
  );
}
