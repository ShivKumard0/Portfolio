import { KeyboardEvent, MouseEvent, PointerEvent, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { glideIntoView, useRoom } from "../../ui/stage/stage";
import { Layout, layout, sheetHeight } from "./BodyLayout";
import { SIGNALS, STAGES, stressScore } from "./BodyWaves";
import { Lab, runLab } from "./BodyEngine";
import { SETTLED } from "./LabSignals";
import { reducedMotion } from "../../ui/scroll/page";
import { Plate } from "./LabPlate";
import { COTTON } from "./LabChips";
import { TOUCH } from "./LabWorn";

/*
 * A skeleton plate wears five sensors. Each signal has its own front end, then a large processor takes a feature from it,
 * holds it against its usual level, weighs it, and weaves all five into one Stress Score. Walk into an interview and the
 * body changes; hold the button for one long breath out and it settles. Let go early and it climbs back.
 */

type Phase = "rest" | "going" | "interview" | "breathing" | "early" | "settled";

const SAYS: Record<Phase, string> = {
  rest: "At rest. Five sensors are listening.",
  going: "The interviewer calls.",
  interview: "Nothing shows outside. Inside, all five signals have changed.",
  breathing: "One long breath out.",
  early: "The breath stopped early, so it climbs back.",
  settled: "All five settle, and the score follows.",
};
const PICTURE = "An illustration of how five body signals are measured, compared with a baseline, weighted and fused into one Stress Score.";
const scoreSays = (busy: boolean) => `Stress Score ${Math.round(stressScore(SIGNALS.map(() => +busy)))} out of 100.`;

/** One breath out, ms. A press shorter than TAP breathes by itself. */
const BREATH = SETTLED[0] * 1000;
const TAP = 250;
/** Let go early: this long it stands, ms, before it climbs back. */
const STANDS = 600;
/** A finger that moves this far, px, is scrolling the page. */
const SLIDE = 12;

/** Rows are 0 to 4, the stages of the large processor 5 to 8. */
const ROWS = SIGNALS.length;
const ON_CERAMIC = "#1b2160";
const QUIET = "#d0d4f2";

/** All the words on the picture. `data-word` is when they come, s into the arrival. */
function Words({ at, row }: { at: Layout; row: number | null }) {
  const { bx, names, stages, scale, number, score, sample, lift, small, phone } = at;
  const ticks = Array.from({ length: 11 }, (_, i) => scale.x0 + ((scale.x1 - scale.x0) * i) / 10);
  return (
    <svg
      aria-hidden
      className="pointer-events-none absolute left-0 top-0"
      style={{ overflow: "visible" }}
      width={at.w * at.s}
      height={at.h * at.s}
      viewBox={`0 0 ${at.w} ${at.h}`}
      fill={COTTON}
      fontWeight="600"
    >
      {SIGNALS.map((s, i) => (
        <g key={s.key} data-word={0.62 + i * 0.12}>
          <text x={bx} y={at.row[i] - names.up} fontSize={names.size} className="transition-opacity duration-150" opacity={row === null || row === i ? 1 : 0.45}>
            {phone ? s.short : s.name}
          </text>
        </g>
      ))}
      <g data-word="1.2" fill={ON_CERAMIC} fontSize={at.stageSize} textAnchor={phone ? "start" : "middle"}>
        {STAGES.map((s, i) => (
          <text key={s.name} x={stages[i][0]} y={stages[i][1]}>
            {s.name}
          </text>
        ))}
      </g>
      {lift && (
        <text data-word="1.45" x={lift[0]} y={lift[1]} fontSize={small} fontWeight="400" fill={QUIET}>
          Amplify, filter, digitise
        </text>
      )}
      <g data-word={phone ? 2.2 : 1.9}>
        <path d={`M${scale.x0} ${scale.y + 2}H${scale.x1}`} stroke={COTTON} strokeWidth="1.3" />
        <path d={ticks.map((x, i) => `M${x} ${scale.y + (phone ? 1 : 2)}v${(phone ? -1 : 1) * (i % 5 ? (phone ? 4 : 5) : phone ? 7 : 8)}`).join("")} stroke={COTTON} />
        <g fontSize={small} fontWeight="400">
          {phone ? (
            <>
              <text x={scale.x0 - 5} y={scale.y + 4} textAnchor="end">0</text>
              <text x={scale.x1 + 4} y={scale.y + 4}>100</text>
            </>
          ) : (
            <>
              <text x={scale.x0} y={scale.y + 23}>0</text>
              <text x={scale.x1} y={scale.y + 23} textAnchor="end">100</text>
            </>
          )}
        </g>
        <text x={score.x} y={score.y} fontSize={score.size}>Stress Score</text>
        <text x={sample[0]} y={sample[1]} fontSize={small} fontWeight="400" fill={QUIET}>Sample readings</text>
        <text
          data-score
          x={number.x}
          y={number.y}
          fontSize={number.size}
          fontWeight="700"
          textAnchor={phone ? "start" : "end"}
          className="font-display"
          style={{ fontStretch: "100%", letterSpacing: "-0.02em" }}
        />
      </g>
    </svg>
  );
}

export default function BodyPiece() {
  const { room, natural } = useRoom();
  const place = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const lab = useRef<Lab | null>(null);
  const [W, setW] = useState(0);

  const [phase, setPhase] = useState<Phase>("rest");
  /** Which signals now read as in the interview. */
  const [tense, setTense] = useState<boolean[]>(() => SIGNALS.map(() => false));
  const [over, setOver] = useState<number | null>(null);
  const [focused, setFocused] = useState<number | null>(null);
  const [kept, setKept] = useState<number | null>(null);
  /** What was pressed to keep it: a sensor by its name, or "row". */
  const by = useRef("row");
  const [spoken, setSpoken] = useState("");
  /** Where the mouse was before it came to a row, and the row it is choosing or has chosen. */
  const mouse = useRef({ x: 0, y: 0, row: null as number | null, chosen: false });
  /** Where the mouse is, anywhere on the page. */
  const lastSeen = useRef<[x: number, y: number] | null>(null);
  const choosing = useRef(0);
  const leaving = useRef(0);

  const at = useMemo(() => (W ? layout(W, sheetHeight(W, room, natural)) : null), [W, room, natural]);
  const chosen = over ?? focused ?? kept;
  const row = chosen !== null && chosen < ROWS ? chosen : null;
  const stage = chosen !== null && chosen >= ROWS ? chosen - ROWS : null;
  const inside = phase === "going" || phase === "interview" || phase === "early";
  const still = useMemo(reducedMotion, []);
  /** The press that is breathing out, and where it began. */
  const hold = useRef<{ id: number; x: number; y: number; at: number } | null>(null);
  const climbing = useRef(0);
  /** The click that ends a hold is not a press of its own. */
  const handled = useRef(false);
  const [held, setHeld] = useState(false);
  const drain = useRef<HTMLSpanElement>(null);
  const draining = useRef<Animation>();
  const say = (i: number) => (i >= ROWS ? STAGES[i - ROWS].says : tense[i] ? SIGNALS[i].busy : SIGNALS[i].rest);

  useLayoutEffect(() => {
    const measure = () => setW(Math.round(place.current!.clientWidth));
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(place.current!);
    return () => watch.disconnect();
  }, []);

  const ready = !!at;
  useLayoutEffect(() => {
    if (!ready) return;
    const running = runLab(sheet.current!, {
      onTurn: (i, busy) => setTense((t) => t.map((v, j) => (j === i ? busy : v))),
      onSettle: (busy) => {
        window.clearTimeout(climbing.current);
        if (!busy) endDrain();
        setPhase(busy ? "interview" : "settled");
        setSpoken(`${SAYS[busy ? "interview" : "settled"]} ${scoreSays(busy)}`);
      },
    });
    lab.current = running;
    return () => {
      running.stop();
      lab.current = null;
    };
  }, [ready]);

  useLayoutEffect(() => {
    if (at) lab.current?.resize(at);
  }, [at]);

  const looked = useRef(false);
  useEffect(() => {
    // Nothing chosen yet: leave the arrival alone.
    if (chosen === null && !looked.current) return;
    looked.current = true;
    lab.current?.look(row, stage);
  }, [chosen, row, stage]);

  useEffect(() => {
    const see = (e: globalThis.PointerEvent) => void (lastSeen.current = [e.clientX, e.clientY]);
    window.addEventListener("pointermove", see, { passive: true });
    return () => {
      window.removeEventListener("pointermove", see);
      window.clearTimeout(choosing.current);
      window.clearTimeout(leaving.current);
      window.clearTimeout(climbing.current);
    };
  }, []);

  // A tap anywhere else lets go of what was chosen.
  useEffect(() => {
    if (kept === null) return;
    const elsewhere = (e: globalThis.PointerEvent) => void ((e.target as Element).closest?.("[data-pick]") || setKept(null));
    document.addEventListener("pointerdown", elsewhere);
    return () => document.removeEventListener("pointerdown", elsewhere);
  }, [kept]);

  // The page can glide under a mouse that stays still. Only a mouse that has really moved chooses a row,
  // and only when it stays a moment, so crossing the rows on the way to the button says nothing.
  const enter = (e: PointerEvent) => {
    const [x, y] = lastSeen.current ?? [e.clientX, e.clientY];
    if (e.pointerType === "mouse") mouse.current = { x, y, row: null, chosen: false };
  };
  const move = (i: number, e: PointerEvent) => {
    const m = mouse.current;
    if (e.pointerType !== "mouse" || (m.chosen && m.row === i) || Math.hypot(e.clientX - m.x, e.clientY - m.y) < 4) return;
    const [x, y] = lastSeen.current ?? [m.x, m.y];
    const passing = Math.hypot(e.clientX - x, e.clientY - y) > 6;
    if (m.row === i && !passing) return;
    m.row = i;
    window.clearTimeout(choosing.current);
    choosing.current = window.setTimeout(() => {
      window.clearTimeout(leaving.current);
      m.chosen = true;
      setOver(i);
    }, 110);
  };
  const leave = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    window.clearTimeout(choosing.current);
    window.clearTimeout(leaving.current);
    leaving.current = window.setTimeout(() => setOver(null), 120);
  };
  /** After a click, what was clicked speaks until the mouse moves again. */
  const letGo = (e: MouseEvent) => {
    window.clearTimeout(choosing.current);
    window.clearTimeout(leaving.current);
    setOver(null);
    // A click from the keyboard has no place of its own.
    const spot = e.detail ? { x: e.clientX, y: e.clientY } : mouse.current;
    mouse.current = { x: spot.x, y: spot.y, row: null, chosen: false };
  };

  const press = (e: MouseEvent) => {
    letGo(e);
    glideIntoView(sheet.current);
    setKept(null);
    setFocused(null);
    setSpoken("");
    if (inside) return breathe();
    setPhase("going");
    lab.current?.press(true);
  };

  /** The button runs empty as the breath goes out. */
  const endDrain = () => {
    draining.current?.cancel();
    draining.current = undefined;
  };
  const breathe = () => {
    window.clearTimeout(climbing.current);
    setPhase("breathing");
    endDrain();
    if (!still) draining.current = drain.current?.animate([{ transform: "scaleX(1)", opacity: 1 }, { transform: "scaleX(0)", opacity: 1 }], { duration: BREATH });
    lab.current?.press(false);
  };
  const down = (e: PointerEvent<HTMLButtonElement>) => {
    handled.current = false;
    if (still || e.button || !e.isPrimary) return;
    // A breath that runs by itself is left to finish.
    if (phase === "breathing") return void (handled.current = true);
    if (!inside) return;
    handled.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    hold.current = { id: e.pointerId, x: e.clientX, y: e.clientY, at: performance.now() };
    setHeld(true);
    setOver(null);
    setKept(null);
    setFocused(null);
    setSpoken("");
    breathe();
  };
  const letUp = (e: PointerEvent, slid = false) => {
    const h = hold.current;
    if (!h || h.id !== e.pointerId) return;
    hold.current = null;
    setHeld(false);
    const long = performance.now() - h.at;
    // It has settled already, or it was a tap and breathes on by itself.
    if (!draining.current || (!slid && long < TAP)) return;
    const gone = getComputedStyle(drain.current!).transform;
    endDrain();
    drain.current!.animate([{ transform: gone, opacity: 1 }, { transform: gone, opacity: 0 }], { duration: 260 });
    setPhase("early");
    climbing.current = window.setTimeout(() => lab.current?.press(true), long < TAP ? 0 : STANDS);
  };
  const slide = (e: PointerEvent) => {
    const h = hold.current;
    if (h && e.pointerType !== "mouse" && Math.hypot(e.clientX - h.x, e.clientY - h.y) > SLIDE) letUp(e, true);
  };
  const pick = (i: number, e: MouseEvent, from = "row") => {
    letGo(e);
    glideIntoView(sheet.current);
    // Another sensor of the same signal keeps it. The same one again, or its row, lets go.
    const on = kept !== i || (from !== "row" && from !== by.current);
    by.current = from;
    setKept(on ? i : null);
    setFocused(null);
    setSpoken(on ? say(i) : "");
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== "Escape" || chosen === null) return;
    setKept(null);
    setFocused(null);
    setOver(null);
  };

  /** Everything a row or a stage needs to be chosen by mouse, touch or key. */
  const choice = (i: number, x: number, y: number, w: number, h: number) => (
    <button
      key={i}
      type="button"
      data-pick
      aria-label={i < ROWS ? SIGNALS[i].name : STAGES[i - ROWS].name}
      aria-pressed={kept === i}
      className="absolute rounded-sm !outline-offset-[-3px]"
      style={{ left: x * at!.s, top: y * at!.s, width: w * at!.s, height: h * at!.s }}
      onPointerEnter={enter}
      onPointerMove={(e) => move(i, e)}
      onPointerLeave={leave}
      onFocus={(e) => {
        if (!e.currentTarget.matches(":focus-visible")) return;
        setFocused(i);
        setSpoken(say(i));
      }}
      onBlur={() => setFocused(null)}
      onClick={(e) => pick(i, e)}
    />
  );

  const rows = (L: Layout) => {
    const step = L.row[1] - L.row[0];
    const right = L.phone ? L.w : L.chip[0];
    // Each row reaches from its name down to its wave.
    return SIGNALS.map((_, i) => choice(i, L.bx - 4, Math.max(0, L.row[i] - step * 0.66), right - L.bx + 4, step));
  };
  const zones = ({ phone, chip, well, die: { z, U } }: Layout) =>
    STAGES.map((_, i) => {
      const a = i ? z[i] : 0, b = i < 3 ? z[i + 1] : U;
      // On a phone a stage is thinner than a finger: four equal buttons, which also take the edge of the chip above and below.
      const edge = [0, 1, 2, 3, 4].map((k) => -20 + (k * (U + 40)) / 4);
      return phone
        ? choice(ROWS + i, chip[0], well[1] + edge[i], chip[2], edge[i + 1] - edge[i])
        : choice(ROWS + i, well[0] + a, chip[1], b - a, chip[3]);
    });

  return (
    <div ref={place} className="min-w-0">
      {at && (
        <div
          ref={sheet}
          data-body-sheet
          role="group"
          aria-label="Five body signals, one Stress Score"
          className="relative leading-tight"
          style={{ height: at.box, touchAction: "manipulation" }}
          onKeyDown={onKey}
        >
          <Plate at={at} row={row} label={PICTURE} />
          {["hard", "paths", "live"].map((layer) => (
            <canvas key={layer} data-layer={layer} aria-hidden className="pointer-events-none absolute top-0 max-w-none" />
          ))}
          <Words at={at} row={row} />
          <div data-rule aria-hidden className="pointer-events-none absolute -left-10 right-0 top-0 h-[2px]" style={{ background: COTTON, opacity: 0 }} />

          {TOUCH.map(([i, x, y]) => (
            <span
              key={`${i}-${x}-${y}`}
              aria-hidden
              data-cursor
              data-pick
              className="absolute h-11 w-11 cursor-pointer rounded-full"
              style={{ left: (at.ox + x * at.k) * at.s - 22, top: (at.oy + y * at.k) * at.s - 22 }}
              onPointerEnter={enter}
              onPointerMove={(e) => move(i, e)}
              onPointerLeave={leave}
              onClick={(e) => pick(i, e, `${x}-${y}`)}
            />
          ))}
          {rows(at)}
          {zones(at)}

          <p
            data-says
            className={`absolute font-medium ${at.phone ? "inset-x-0" : "left-0 flex items-center"}`}
            style={
              at.phone
                ? { top: at.H + 10, height: 44, fontSize: 17, lineHeight: "22px" }
                : { top: at.H + 1, height: 71, width: at.W - 278, fontSize: 20, lineHeight: 1.25 }
            }
          >
            {chosen === null ? SAYS[phase] : say(chosen)}
          </p>
          <button
            type="button"
            onClick={(e) => (handled.current && e.detail ? void (handled.current = false) : phase !== "breathing" && press(e))}
            onPointerDown={down}
            onPointerMove={slide}
            onPointerUp={letUp}
            onPointerCancel={(e) => letUp(e, true)}
            onContextMenu={(e) => hold.current && e.preventDefault()}
            className="sewn !absolute touch-pan-y select-none whitespace-nowrap [-webkit-touch-callout:none] hover:!transform-none hover:brightness-[1.04]"
            style={
              at.phone
                ? { left: 0, right: 0, top: at.box - 62, height: 52, minHeight: 0 }
                : { right: 4 * at.s, width: 264 * at.s, top: at.H + 9, height: 54 }
            }
          >
            {/* What is left of the breath. */}
            <span ref={drain} aria-hidden className="absolute inset-0 origin-left rounded-[3px] bg-[#1fa070] opacity-0" />
            <span className="relative">
              {phase === "breathing"
                ? held
                  ? "Keep breathing out"
                  : "Breathing out"
                : inside
                  ? still
                    ? "Breathe out slowly"
                    : "Hold to breathe out"
                  : "Walk into an interview"}
            </span>
          </button>

          <p className="sr-only">{phase === "going" || phase === "breathing" ? "" : scoreSays(phase === "interview")}</p>
          <p className="sr-only" aria-live="polite">
            {spoken}
          </p>
        </div>
      )}
    </div>
  );
}
