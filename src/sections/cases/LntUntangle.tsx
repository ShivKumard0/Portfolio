/** The L&T case picture: a tangled process pulled straight, then one bracket lost and found in it. */
import { useCallback, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { glideIntoView, useRoom } from "../../ui/stage/stage";
import Untangle from "../hero/Untangle";
import type { Stage } from "../hero/Untangle";
import { BracketOverlay, BracketStrip, closed, uncounted, moving, story, stuck, useBracketRun } from "./LntBrackets";

const TALLEST = 660;

/** One line for each stage of the pull. Each is true in both directions, because the string can be let go or tangled again. */
const PULL = ["Before: six hand-offs, one long tangle.", "Each paper is one step of the job.", "After: one flow, with the count built in."];

/** In the first run the counts are off the string, so four of the steps cannot say what they usually say. */
const UNCOUNTED = { 2: "Issued, not counted", 3: "Sent out, not counted", 4: "Received, not counted", 5: "The only count, right at the end" };

export function LntUntangle() {
  const reduce = !!useReducedMotion();
  const { room, natural } = useRoom();
  const box = useRef<HTMLDivElement>(null);
  const [done, setDone] = useState(reduce);
  const [proved, setProved] = useState(reduce); // it has been one straight flow at least once
  const [stage, setStage] = useState<Stage>(reduce ? 2 : 0);
  const [peeking, setPeeking] = useState(false);
  const run = useBracketRun(box, reduce);
  const { beat, start } = run;

  const onDone = useCallback((d: boolean) => {
    setDone(d);
    if (d) setProved(true);
    else start(0);
  }, [start]);
  const onPlay = useCallback(() => glideIntoView(box.current), []);

  const out = done && beat.run !== 0;
  const first = beat.run === 1;
  const notes = first ? UNCOUNTED : undefined;
  const held = !out || closed(beat)
    ? null
    : stuck(beat)
      ? { status: "1 missing", bad: true, stamp: "NOT CLOSED", notes, uncounted: true, blank: uncounted(beat) }
      : { status: "In progress", notes, uncounted: first, blank: uncounted(beat) };
  // One button, one place: each press is the next thing to do. Untangle uses this once the string is
  // straight, so it is always ready; with nothing next, the button tangles it again.
  const next = closed(beat)
    ? null
    : moving(beat)
      ? { label: first && beat.cue === 0 ? "On the way" : "Counting", busy: true, go: () => {} }
      : stuck(beat)
        ? { label: "Count each step", go: () => start(2) }
        : { label: "Lose a bracket", go: () => start(1) };

  const pulling = !peeking && !out;
  const line = peeking ? "That was the old way." : out ? story(beat) : PULL[done ? 2 : stage];

  return (
    <div ref={box} data-lnt data-busy={moving(beat) ? "" : undefined} data-shown={proved ? "2" : undefined} className="drawn -mx-5 flex flex-col overflow-x-clip px-5" style={{ height: natural ? 520 : Math.min(room, TALLEST) }}>
      <p aria-live="polite" className="flex min-h-[calc(2.6em+6px)] shrink-0 items-end pb-1.5 text-lg leading-[1.3] md:min-h-[calc(1.3em+6px)] lg:min-h-[calc(2.6em+6px)] xl:min-h-[calc(1.3em+6px)]">
        <motion.span key={line} initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.2 }}>
          {line}
          {pulling && (done || stage === 2) && " Tap a step to see the paper it replaced."}
        </motion.span>
      </p>
      <div className="relative min-h-0 flex-1">
        <Untangle
          held={held}
          next={next}
          onDone={onDone}
          onStage={setStage}
          onPeek={setPeeking}
          onPlay={onPlay}
          overlay={(g) => <BracketOverlay g={g} run={run} reduce={reduce} />}
          strip={(g) => <BracketStrip g={g} run={run} done={done} reduce={reduce} />}
        />
      </div>
    </div>
  );
}
