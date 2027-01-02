import { KeyboardEvent, MouseEvent, PointerEvent, SyntheticEvent, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { glideIntoView, useRoom } from "../../ui/stage/stage";
import { FIGURE, Layout, layout, sheetHeight } from "./WiredLayout";
import { SIGNALS, stressScore } from "./BodyWaves";
import { MUSCLES, bodyHere } from "./WiredBody";
import { Wired, runWired } from "./WiredEngine";
import { SETTLED } from "./LabSignals";
import { reducedMotion } from "../../ui/scroll/page";
import { COLOUR, COTTON, TOUCH } from "./WiredWear";
import { plate } from "./WiredMachines";

/*
 * A plate of the muscles wears five sensors. Each signal runs down its own cable, past a window where its wave is written,
 * into one CPU, and the CPU drives the monitor. Walk into an interview and the body changes; hold the button for one long
 * breath out and it settles. Let go early and it climbs back.
 * The body after N. H. Jacob, 1831/54 (Wellcome Collection p747b7vs); the cloth after E. Rabaud, 1900 (bfcw29ad).
 */

type Phase = "rest" | "going" | "interview" | "breathing" | "early" | "settled";

const SAYS: Record<Phase, string> = {
  rest: "At rest. Five sensors are listening.",
  going: "The interviewer calls.",
  interview: "The face stays calm. Inside, all five signals have changed.",
  breathing: "One long breath out.",
  early: "The breath stopped early, so it climbs back.",
  settled: "All five settle, and the score follows.",
};
const PICTURE =
  "An illustration: a figure of muscles wears five sensors. Brain, blood pressure, heart, skin and oxygen signals run along cables into one CPU, and a monitor shows all five and one Stress Score.";
const CPU_SAYS = "Each signal is compared with its usual level, weighted, and joined into one score.";
const scoreSays = (busy: boolean) => `Stress Score ${Math.round(stressScore(SIGNALS.map(() => +busy)))} out of 100.`;

/** One breath out, ms. A press shorter than TAP breathes by itself. */
const BREATH = SETTLED[0] * 1000;
const TAP = 250;
/** Let go this close to the end, ms, the breath counts as whole: the score has all but landed. */
const NEARLY = 500;
/** A second press so soon after the one that walked in, ms, is the other half of a double click. */
const TWICE = 500;
/** A finger that moves this far, px, is scrolling the page. */
const SLIDE = 12;

/** Rows are 0 to 4, the CPU is 5. */
const ROWS = SIGNALS.length;
const TAGS = ["EEG", "BP", "ECG", "EDA", "SpO₂"];
const NAMES = ["Brain (EEG)", "Blood pressure (BP)", "Heart (ECG)", "Skin (EDA)", "Oxygen (SpO₂)"];
const ON_CASE = "#3a3358";
const QUIET = "#d0d4f2";

/** Row, place on the figure and half the width of the ring round it, px of the figure. */
const RINGED: [row: number, x: number, y: number, r: number][] = [
  [0, 556, 58, 31], [1, 207, 568, 88], [2, 432, 538, 53], [3, 762, 876, 43], [4, 832, 1036, 49],
];

const Canvas = ({ name }: { name: string }) => <canvas data-layer={name} aria-hidden className="pointer-events-none absolute max-w-none" />;

/** All the words on the picture. What is marked `data-late` comes with the screen. */
function Words({ at, row }: { at: Layout; row: number | null }) {
  const { phone, lx, up, below, wh, name, small, mon, tight } = at;
  const { glass: [gx, gy, gw], split, meter: [mx, my, mw, mh], lines, tag, gauge } = at.screen;
  const cpu = plate(at);
  const faint = (i: number) => (row === null || row === i ? 1 : 0.45);
  const fade = "transition-opacity duration-150";
  const middle = (split + gx + gw) / 2;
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
        <text key={s.key} x={tight && i === 4 ? at.lr[i] + 4 : lx[i] - (phone ? 3 : 4)} textAnchor={tight && i === 4 ? "end" : "start"} y={i === below ? at.row[i] + wh + 20 : at.row[i] - up} fontSize={name} className={fade} opacity={faint(i)}>
          {phone ? s.short : NAMES[i]}
        </text>
      ))}
      {TAGS.map((word, i) => (
        <text key={word} x={tag} y={lines[i] + 5} fontSize={phone ? small : small + 0.8} fill={COLOUR[i]} className={fade} opacity={faint(i)}>
          {word}
        </text>
      ))}
      <text x={phone ? middle : gx + 12} y={gy + (phone ? 17 : 25)} fontSize={phone ? small + 0.6 : Math.max(17, small + 1.5)} textAnchor={phone ? "middle" : "start"}>
        Stress Score
      </text>
      <text
        data-score
        x={phone ? middle : gx + 8}
        y={gy + (phone ? 63 : 100)}
        fontSize={phone ? 60 : 96}
        fontWeight="700"
        textAnchor={phone ? "middle" : "start"}
        className="font-display"
        style={{ fontStretch: "100%", letterSpacing: "-0.02em" }}
      />
      <g fontSize={small} fontWeight="500">
        <text x={mx} y={my + mh + (phone ? 18 : 20)}>0</text>
        <text x={mx + mw} y={my + mh + (phone ? 18 : 20)} textAnchor="end">100</text>
        {gauge && (
          <text data-late x={gauge.x1} y={split + 18} textAnchor="end" fill={QUIET}>usual level</text>
        )}
        <text x={gx + (phone ? 17 : 18)} y={mon[1] + mon[3] - (tight ? 4.5 : phone ? 5.5 : 10)} fontWeight="600" fill={ON_CASE}>Sample readings</text>
      </g>
      <g className="font-display" fontSize={cpu.size} fontWeight="700" style={{ fontStretch: "100%", letterSpacing: 0 }}>
        <text x={cpu.x} y={cpu.y + 1} fill="#ffffff" opacity="0.8">CPU</text>
        <text x={cpu.x} y={cpu.y} fill="#2a2450">CPU</text>
      </g>
    </svg>
  );
}

export default function WiredPiece() {
  const { room, natural } = useRoom();
  const place = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const lab = useRef<Wired | null>(null);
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
  const [here, setHere] = useState(bodyHere);
  /** Only when the body came late: loaded is not painted yet, and it shows together with what it wears. */
  const show = (e: SyntheticEvent<HTMLImageElement>) => {
    const done = () => setHere(true);
    e.currentTarget.decode().then(done, done);
  };
  /** Where the mouse was before it came to a row, and the row it is choosing or has chosen. */
  const mouse = useRef({ x: 0, y: 0, row: null as number | null, chosen: false });
  /** Where the mouse is, anywhere on the page. */
  const lastSeen = useRef<[x: number, y: number] | null>(null);
  const choosing = useRef(0);
  const leaving = useRef(0);

  const at = useMemo(() => (W ? layout(W, sheetHeight(W, room, natural)) : null), [W, room, natural]);
  const chosen = over ?? focused ?? kept;
  const row = chosen !== null && chosen < ROWS ? chosen : null;
  const middle = chosen === ROWS;
  const inside = phase === "going" || phase === "interview" || phase === "early";
  const still = useMemo(reducedMotion, []);
  /** The press that is breathing out, and where it began. */
  const hold = useRef<{ id: number; x: number; y: number; at: number } | null>(null);
  /** When the interview was last walked into. */
  const walked = useRef(-TWICE);
  /** The click that ends a hold is not a press of its own. */
  const handled = useRef(false);
  const spaced = useRef(false);
  const [held, setHeld] = useState(false);
  /** The mouse is on the piece, and has not yet found out that its sensors answer. */
  const [mouseIn, setMouseIn] = useState(false);
  const [found, setFound] = useState(false);
  const drain = useRef<HTMLSpanElement>(null);
  const draining = useRef<Animation>();
  const say = (i: number) => (i >= ROWS ? CPU_SAYS : tense[i] ? SIGNALS[i].busy : SIGNALS[i].rest);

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
    const running = runWired(sheet.current!, {
      onTurn: (i, busy) => setTense((t) => t.map((v, j) => (j === i ? busy : v))),
      onSettle: (busy) => {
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
    if (chosen !== null) setFound(true);
    lab.current?.look(row, middle);
  }, [chosen, row, middle]);

  useEffect(() => {
    const see = (e: globalThis.PointerEvent) => void (lastSeen.current = [e.clientX, e.clientY]);
    window.addEventListener("pointermove", see, { passive: true });
    return () => {
      window.removeEventListener("pointermove", see);
      window.clearTimeout(choosing.current);
      window.clearTimeout(leaving.current);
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
    if (inside) return void (performance.now() - walked.current > TWICE && breathe());
    walked.current = performance.now();
    setPhase("going");
    lab.current?.press(true);
  };

  /** The button runs empty as the breath goes out. */
  const endDrain = () => {
    draining.current?.cancel();
    draining.current = undefined;
  };
  const breathe = () => {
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
    if (performance.now() - walked.current < TWICE) return;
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
    // It has settled already, or is about to, or it was a tap and breathes on by itself.
    if (!draining.current || long > BREATH - NEARLY || (!slid && long < TAP)) return;
    const gone = getComputedStyle(drain.current!).transform;
    endDrain();
    drain.current!.animate([{ transform: gone, opacity: 1 }, { transform: gone, opacity: 0 }], { duration: 260 });
    setPhase("early");
    lab.current?.press(true, true);
  };
  /** A key held down repeats itself: only its first press counts. Inside, that press starts the breath, which runs by itself. */
  const onPress = (e: KeyboardEvent) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    if (!e.repeat && !inside && phase !== "breathing") return;
    e.preventDefault();
    if (e.repeat || !inside || performance.now() - walked.current < TWICE) return;
    spaced.current = e.key === " ";
    setKept(null);
    setFocused(null);
    setSpoken("");
    glideIntoView(sheet.current);
    breathe();
  };
  /** The click that a space bar makes as it comes up, after it has done its work going down. */
  const onRelease = (e: KeyboardEvent) => {
    if (e.key !== " " || !spaced.current) return;
    spaced.current = false;
    e.preventDefault();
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

  /** Everything a row or the CPU needs to be chosen by mouse, touch or key. */
  const choice = (i: number, x: number, y: number, w: number, h: number) => (
    <button
      key={i}
      type="button"
      data-pick
      aria-label={i < ROWS ? SIGNALS[i].name : "CPU"}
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

  /** Each row reaches from its name to the right end of its wave, and is never lower than a finger. */
  const rows = (L: Layout) =>
    SIGNALS.map((_, i) => {
      const under = i === L.below;
      const top = under ? L.row[i] - L.wh - 5 : L.row[i] - L.up - L.name;
      const high = Math.max(under ? L.wh * 2 + 32 : L.up + L.name + L.wh + 5, 44 / L.s);
      return choice(i, L.lx[i] - 11, top, L.lr[i] - L.lx[i] + 21, high);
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
          onPointerEnter={(e) => {
            if (e.pointerType !== "mouse") return;
            lab.current?.stir();
            setMouseIn(true);
          }}
          onPointerLeave={() => setMouseIn(false)}
        >
          {/* Breathes as one. Until the body is here, its sensors would hang in the air. */}
          <div className={here ? "" : "opacity-0"}>
            <Canvas name="back" />
          </div>
          <div data-body className={`pointer-events-none absolute left-0 top-0 select-none ${here ? "" : "opacity-0"}`} style={{ width: at.w * at.s, height: at.h * at.s }}>
            <img
              src={MUSCLES}
              alt={PICTURE}
              draggable={false}
              decoding="sync"
              className="absolute max-w-none"
              style={{ left: at.ox * at.s, top: at.oy * at.s, width: FIGURE.w * at.k * at.s, height: FIGURE.h * at.k * at.s }}
              onLoad={show}
              onError={() => setHere(true)}
            />
            <Canvas name="flush" />
            <Canvas name="worn" />
          </div>
          <div className={here ? "" : "opacity-0"}>
            <Canvas name="lines" />
          </div>
          <Canvas name="hard" />
          <Canvas name="live" />
          <Words at={at} row={row} />

          {/* A stitched ring round one sensor of each signal says that they can be pointed at, until one has been. */}
          {RINGED.map(([i, x, y, r]) => (
            <span
              key={i}
              aria-hidden
              className={`pointer-events-none absolute rounded-full border-2 border-dashed transition-opacity duration-300 ${mouseIn && !found && phase === "rest" ? "" : "opacity-0"}`}
              style={{ borderColor: COTTON, left: (at.ox + (x - r) * at.k) * at.s, top: (at.oy + (y - r) * at.k) * at.s, width: 2 * r * at.k * at.s, height: 2 * r * at.k * at.s }}
            />
          ))}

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
          {/* The five lines of the monitor, for the mouse. */}
          {!at.phone &&
            at.screen.lines.map((y, i) => (
              <span
                key={TAGS[i]}
                aria-hidden
                data-cursor
                data-pick
                className="absolute cursor-pointer"
                style={{ left: at.screen.glass[0] * at.s, width: at.screen.glass[2] * at.s, top: (y - 11.5) * at.s, height: 23 * at.s }}
                onPointerEnter={enter}
                onPointerMove={(e) => move(i, e)}
                onPointerLeave={leave}
                onClick={(e) => pick(i, e, `line-${i}`)}
              />
            ))}
          {rows(at)}
          {choice(ROWS, at.board[0], at.board[1], at.board[2], at.board[3])}

          <p
            data-says
            className={`absolute font-medium ${at.phone ? "inset-x-0" : "left-0 flex items-center"}`}
            style={
              at.phone
                ? { top: at.H + 10, height: 44, ...(at.W < 330 ? { fontSize: 15, lineHeight: "18px" } : { fontSize: 17, lineHeight: "22px" }) }
                : { top: at.H + 1, height: 71, width: at.board[0] * at.s - 24, fontSize: 20, lineHeight: 1.25 }
            }
          >
            {chosen === null ? SAYS[phase] : say(chosen)}
          </p>
          <button
            type="button"
            onKeyDown={onPress}
            onKeyUp={onRelease}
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
                : { left: at.board[0] * at.s, width: at.board[2] * at.s, top: at.H + 9, height: 54, paddingInline: 8 }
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
