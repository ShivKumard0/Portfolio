import { forwardRef, useEffect, useRef, useState, type ButtonHTMLAttributes } from "react";
import { animate, motion, transform, useMotionValue, useTransform, type MotionValue } from "framer-motion";
import { CARDS, OBJ, SKIN, joyOf, scores, type CardId, type Verdict } from "./SprintGameData";
import type { Layout } from "./SprintGameLayout";
import { SLIP_RISE, SLIP_UP, grips, route, send, slipBox, type Start } from "./SprintGameShare";

/** What the sprint made of you. Covers the pile and nothing else. */
export function VerdictCard({ verdict, sprint, L }: { verdict: Verdict; sprint: CardId[]; L: Layout }) {
  const { wide, card } = L;
  const cut = CARDS.length - sprint.length;
  const roomy = !wide && card.h >= 180;
  const dot = wide ? 14 : 11;
  const no = <p className={`font-semibold ${wide ? "text-[15px] leading-5" : "text-[14px] leading-[18px]"}`}>Sample sprint. You said no {cut} {cut === 1 ? "time" : "times"}.</p>;
  return (
    <div
      className={`flex h-full rounded-[12px] ${wide ? "items-center gap-8 px-6" : `flex-col px-3 ${roomy ? "gap-3 pt-3" : "gap-1.5 pt-2"}`}`}
      style={{ background: OBJ.paper, color: OBJ.ink, boxShadow: `0 4px 0 ${OBJ.paperEdge}, 0 16px 24px -8px rgba(60,35,10,.55)` }}
    >
      <div className={wide ? "min-w-0 flex-1" : ""}>
        <h4 className="font-display font-semibold tracking-tight" style={{ fontSize: wide ? (L.H < 560 ? 34 : 40) : roomy ? 30 : 24, lineHeight: 1 }}>
          <span className="sr-only">Your kind of PM: </span>
          {verdict.name}
        </h4>
        <p className={wide ? "mt-1.5 text-[17px] leading-[22px]" : roomy ? "mt-1 text-[16px] leading-5" : "mt-1 text-[14px] leading-[17px]"}>{verdict.line}</p>
      </div>
      <div className={wide ? "w-[272px] shrink-0 space-y-2" : "mr-14 max-w-[260px] space-y-0.5"}>
        {!wide && no}
        <dl className={wide ? "space-y-1.5" : "space-y-0.5"}>
          {scores(sprint).map((s) => (
            <div key={s.label} className="flex items-center justify-between gap-2">
              <dt className={`whitespace-nowrap font-medium ${wide ? "text-[15px] leading-5" : "text-[14px] leading-[18px]"}`}>{s.label}</dt>
              <dd className="flex shrink-0 gap-[3px]">
                <span className="sr-only">{s.value} out of 8</span>
                {Array.from({ length: 8 }, (_, i) => (
                  <span
                    key={i}
                    className="rounded-full"
                    style={{ width: dot, height: dot, background: i < s.value ? (s.value >= 6 ? OBJ.good : s.value >= 3 ? OBJ.fair : OBJ.bad) : OBJ.paperEdge }}
                  />
                ))}
              </dd>
            </div>
          ))}
        </dl>
        {wide && no}
      </div>
    </div>
  );
}

/** A key you press down, not a flat pill. The same key, in the same place, whatever it says. */
export const PushButton = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement> & { down?: boolean }>(
  function PushButton({ down, style, ...rest }, ref) {
    return (
      <span className="absolute z-[23] rounded-[10px]" style={{ background: "#000", paddingBottom: 6, ...style }}>
        <button
          ref={ref}
          type="button"
          className={`sg-key block h-[46px] w-full rounded-[10px] text-[18px] font-semibold transition-transform duration-100 ${
            down ? "translate-y-1" : "[@media(hover:hover)]:hover:-translate-y-0.5 active:translate-y-1"
          }`}
          style={{ background: "#3A302A", color: OBJ.paper, boxShadow: "inset 0 2px 0 #6A5B51" }}
          {...rest}
        />
      </span>
    );
  },
);

const COPIED = ["Copied.", "Paste it to a friend."];
/** The plane leaves the words first. Then they change. */
const CLEAR = 160;

type Slip = {
  sprint: CardId[]; friend: string | null; L: Layout; reduce: boolean;
  tell: (text: string) => void;
  fly: (from: Start) => void;
};

/**
 * A paper slip that stands up in front of the bench once the sprint is over, and folds open. The users who
 * are still sitting there hold it up. Once it is sent its plane takes off, and a copied one says what to do next.
 */
export function FriendSlip({ sprint, friend, L, reduce, tell, fly }: Slip) {
  const { wide } = L;
  const box = slipBox(L, !!friend);
  const y = useMotionValue(reduce ? 0 : SLIP_RISE);
  const open = useMotionValue(reduce ? 1 : 0);
  const clipPath = useTransform(y, (v) => (v > 0 ? `inset(-30px -30px ${v}px -30px)` : "none"));
  // Hands come over the edge once there is an edge to hold, and are the first to let go.
  const grab = useTransform([y, open], ([v, o]: number[]) => Math.min(transform(v, [1, 5], [1, 0]), transform(o, [0.8, 1], [0, 1])));
  const [note, setNote] = useState(COPIED);
  const [noted, setNoted] = useState(false);
  const [away, setAway] = useState(false);
  const paper = useRef<HTMLDivElement>(null);
  const plane = useRef<HTMLSpanElement>(null);
  const key = useRef<HTMLButtonElement>(null);
  const timers = useRef<number[]>([]);
  const gone = useRef(false);
  const sending = useRef(0);
  const clear = () => timers.current.splice(0).forEach((t) => window.clearTimeout(t));
  useEffect(() => {
    gone.current = false;
    return () => {
      gone.current = true;
      clear();
    };
  }, []);
  useEffect(() => {
    if (reduce) return;
    const unfold = animate(open, 1, { delay: 0.2, duration: 0.18, ease: [0.3, 0, 0.3, 1] });
    return () => unfold.stop();
  }, [open, reduce]);

  const press = async () => {
    // A double tap is one press. The time limit is for phones that never say their menu was closed.
    const at = performance.now();
    if (sending.current && at - sending.current < 2000) return;
    sending.current = at;
    const had = document.activeElement === key.current;
    const how = await send(sprint).finally(() => (sending.current = 0));
    if (gone.current || how === "cancelled") return;
    // The old way of copying takes the focus with it.
    if (had && document.activeElement === document.body) key.current?.focus({ preventScroll: true });
    clear();
    const later = (ms: number, fn: () => void) => timers.current.push(window.setTimeout(fn, ms));

    const from = plane.current?.getBoundingClientRect();
    const slip = paper.current?.getBoundingClientRect();
    const flies = how !== "failed" && !reduce && !away && from && slip;
    if (flies) {
      setAway(true);
      fly({ x: box.x + (from.left + from.right) / 2 - slip.left, y: box.y + (from.top + from.bottom) / 2 - slip.top, size: top ? 1.5 : 1 });
    }
    if (how === "shared") {
      later(1400, () => setAway(false));
      return;
    }
    later(flies ? CLEAR : 0, () => {
      const says = how === "copied" ? COPIED : ["That did not copy.", "Please try again."];
      setNote(says);
      setNoted(true);
      tell(says.join(" "));
    });
    later(3000, () => {
      setNoted(false);
      setAway(false);
      tell("");
    });
  };

  /** Everybody is happy, so nobody is left to hold the slip. The plane stands on it instead, ready to go. */
  const top = joyOf(sprint) === 100;
  const small = wide ? "text-[16px] leading-5 font-medium" : "text-[14px] leading-4 font-medium";
  const big = `inline-flex items-center gap-2 whitespace-nowrap font-semibold ${wide ? "text-[17px] leading-5" : "text-[16px] leading-[18px]"}`;
  const words = (two: boolean, spread: boolean) =>
    `absolute inset-0 flex ${wide ? `items-center px-5 ${spread ? "justify-between" : "justify-center gap-1.5"}` : `flex-col items-center justify-center ${two ? "pt-1" : "pt-0.5"}`}`;
  // One set of words is gone before the next one comes, or for a moment both would be unreadable.
  const shown = (on: boolean) => ({ opacity: on ? 1 : 0, visibility: on ? ("visible" as const) : ("hidden" as const), transition: reduce ? "none" : on ? "opacity 90ms linear 80ms, visibility 0s 80ms" : "opacity 80ms linear, visibility 0s 80ms" });
  const ready = (
    <motion.span
      className="block"
      initial={top && !reduce ? { x: -60, opacity: 0 } : false}
      animate={away ? { x: top ? -60 : 22, opacity: 0, transition: { duration: 0 } } : { x: 0, opacity: 1, transition: { duration: reduce ? 0 : 0.26, delay: top && !reduce ? 0.34 : 0, ease: [0.3, 0, 0.2, 1.15] } }}
      aria-hidden
    >
      {/* The nose comes up under the pointer, like a plane about to go. */}
      <span
        ref={plane}
        className="block transition-transform duration-150 group-focus-visible:translate-x-[3px] group-focus-visible:-rotate-12 motion-reduce:!transform-none [@media(hover:hover)]:group-hover:translate-x-[3px] [@media(hover:hover)]:group-hover:-rotate-12"
      >
        <Plane size={top ? 1.5 : 1} />
      </span>
    </motion.span>
  );

  return (
    <motion.div
      ref={paper}
      className="absolute z-[24]"
      style={{ left: box.x, top: box.y, width: box.w, height: box.h, y, clipPath }}
      initial={reduce ? false : { y: SLIP_RISE }}
      animate={reduce ? { y: 0, transition: { duration: 0 } } : { y: [SLIP_RISE, -3.5, 0], transition: SLIP_UP }}
      exit={{ y: SLIP_RISE, transition: { duration: reduce ? 0 : 0.16, ease: "easeIn" } }}
    >
      <button
        ref={key}
        type="button"
        onClick={press}
        className="group relative block h-full w-full rounded-[3px] outline-none transition-transform duration-100 active:translate-y-0.5 [@media(hover:hover)]:hover:-translate-y-0.5 [@media(hover:hover)]:active:translate-y-0.5"
        style={{ color: OBJ.ink, WebkitTapHighlightColor: "transparent" }}
      >
        <span className="block h-full w-full" style={{ filter: `drop-shadow(0 2px 0 ${OBJ.paperEdge}) drop-shadow(0 1px 1.5px rgba(60,35,10,.45))` }}>
          <span className="relative block w-full" style={{ height: box.h - 2 }}>
            <Folded creases={friend && wide ? [50] : wide ? [23, 77] : [4, 96]} open={open} />
            <motion.span className="absolute inset-0" style={friend && wide ? { opacity: open } : undefined}>
              <span className={words(!!friend, !!friend)} style={shown(!noted)}>
                {friend && <span className={`whitespace-nowrap ${small}`}>Your friend: {friend}</span>}
                <span className={`${big} ${top && friend && wide ? "pr-14" : ""}`}>
                  {friend ? "Send yours back" : "Send this to a friend"}
                  {!top && ready}
                </span>
              </span>
              <span className={words(true, false)} style={shown(noted)}>
                <span className={wide ? big : small}>{note[0]}</span>
                <span className={big}>{note[1]}</span>
              </span>
            </motion.span>
          </span>
        </span>
        {/* The ring sits on the paper: around it, it would cover the faces of the people holding it. */}
        <span aria-hidden className="absolute inset-[2px] hidden rounded-[2px] border-[3px] group-focus-visible:block" style={{ borderColor: OBJ.ink }} />
        {top && (
          <span className="absolute" style={{ right: wide ? 30 : 12, top: wide ? -20 : -22, transform: "rotate(-9deg)", filter: "drop-shadow(0 3px 1.5px rgba(60,35,10,.4))" }}>{ready}</span>
        )}
      </button>

      <motion.svg className="pointer-events-none absolute inset-x-0 top-0 h-3 w-full overflow-visible" style={{ scaleY: grab, opacity: grab, originY: 0 }} aria-hidden>
        {grips(joyOf(sprint) / 5, L).map((x, i) => (
          <rect key={i} x={x - 2.6} y={-2.5} width={5.2} height={wide ? 7.5 : 6.5} rx={2.6} fill={SKIN.brand.b} stroke="#7A4A28" strokeWidth="1" />
        ))}
      </motion.svg>
    </motion.div>
  );
}

/**
 * A strip of paper that has been folded: each part leans the other way, so the edge zigzags. The part in
 * the middle comes first. The ends fold out from their creases, and lighten as they turn to the lamp.
 */
function Folded({ creases, open }: { creases: number[]; open: MotionValue<number> }) {
  const dark = useTransform(open, [0, 1], [0.34, 0]);
  const at = [0, ...creases, 100];
  const edge = (i: number) => (i % 2 ? 0 : 3);
  return (
    <>
      {at.slice(0, -1).map((x, i) => {
        const [start, middle, end] = i % 2 ? ["#FFFCF4", OBJ.paper, "#F8F0E0"] : ["#F6EEDD", "#F8F1E3", "#F0E6D2"];
        const a = edge(i), b = edge(i + 1);
        // With one crease the left half stays and the right half opens.
        const turns = creases.length === 1 ? i === 1 : i !== 1;
        return (
          <motion.span
            key={x}
            className="absolute inset-y-0"
            style={{
              left: `calc(${x}% - .5px)`, width: `calc(${at[i + 1] - x}% + 1px)`,
              clipPath: `polygon(0 ${a}px, 100% ${b}px, 100% calc(100% - ${3 - b}px), 0 calc(100% - ${3 - a}px))`,
              background: `linear-gradient(90deg, ${start}, ${middle} 30%, ${end})`,
              ...(turns ? { scaleX: open, originX: i ? 0 : 1 } : {}),
            }}
          >
            {turns && <motion.span className="absolute inset-0" style={{ background: "#3C230A", opacity: dark }} />}
          </motion.span>
        );
      })}
    </>
  );
}

const WING = "M1.5 3 L24.5 10 L7 11.5Z", KEEL = "M7 11.5 L24.5 10 L9.5 18Z";

function Plane({ size = 1, shadow = false }: { size?: number; shadow?: boolean }) {
  return (
    <svg viewBox="0 0 26 20" width={23 * size} height={18 * size} className="block" strokeLinejoin="round" stroke={shadow ? "none" : OBJ.ink} strokeWidth="1.6" aria-hidden>
      <path d={WING} fill={shadow ? "#3C230A" : "#FFFFFF"} />
      <path d={KEEL} fill={shadow ? "#3C230A" : OBJ.paperEdge} />
    </svg>
  );
}

/** The plane in the air. It is solid all the way: it goes behind things and into the distance, and never fades. */
export function PaperPlane({ from, sprint, L, watch, done }: { from: Start; sprint: CardId[]; L: Layout; watch: (x: number, y: number) => void; done: () => void }) {
  const layer = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLSpanElement>(null);
  const shade = useRef<HTMLSpanElement>(null);
  // It keeps the course it set out on, whatever happens to the window.
  const [course] = useState({ from, sprint, L });
  useEffect(() => {
    const { from, sprint, L } = course;
    const { d, end } = route(from, L, sprint);
    const line = document.createElementNS("http://www.w3.org/2000/svg", "path");
    line.setAttribute("d", d);
    const all = line.getTotalLength();
    const behind = L.card.y + L.card.h;
    const draw = (t: number) => {
      const s = Math.min(t * all, all - 1);
      const p = line.getPointAtLength(s), q = line.getPointAtLength(s + 1);
      const turn = Math.atan2(q.y - p.y, q.x - p.x);
      const size = transform(p.y, [end.y, L.castTop + 30, L.tableTop, L.tray.y, from.y], [0.16, L.wide ? 0.95 : 0.75, L.wide ? 1.3 : 1.05, 1.5, from.size]);
      const high = transform(p.y, [L.tray.y, from.y], [1, 0]);
      // Above the tray it drops behind the title card.
      layer.current!.style.zIndex = p.y < L.tray.y - 6 ? "2" : "24";
      body.current!.style.transform = `translate(${p.x}px, ${p.y}px) rotate(${turn}rad) scale(${size})`;
      shade.current!.style.transform = `translate(${p.x - 2 - 6 * high}px, ${p.y + 3 + 20 * high}px) rotate(${turn}rad) scale(${size * (1 - 0.15 * high)})`;
      shade.current!.style.opacity = p.y < behind - 20 ? "0" : `${0.36 - 0.22 * high}`;
      watch(p.x, p.y);
    };
    draw(0);
    const run = animate(0, 1, { duration: 1.1, ease: [0.36, 0.06, 0.6, 0.94], onUpdate: draw, onComplete: done });
    return () => run.stop();
  }, [course, done, watch]);
  const place = "absolute left-[-11.5px] top-[-9px]";
  return (
    <div ref={layer} aria-hidden className="pointer-events-none absolute left-0 top-0" style={{ zIndex: 24 }}>
      <span ref={shade} className={place}><Plane shadow /></span>
      <span ref={body} className={place}><Plane /></span>
    </div>
  );
}

/** The friend's plane glides in along the empty part of the top line and stays there. */
export function LandedPlane({ L, go, reduce }: { L: Layout; go: boolean; reduce: boolean }) {
  const far = L.W * (L.wide ? 0.2 : 0.45);
  return (
    <span aria-hidden className={`ml-2.5 inline-block -scale-x-100 ${L.wide ? "align-[-3px]" : "align-[-1px]"}`}>
      <motion.span
        className="block"
        initial={reduce ? false : { x: -far, y: -4, rotate: 16, scale: 0.3, opacity: 0 }}
        animate={go && !reduce ? { x: [-far, -far * 0.34, 0], y: [-4, 5, 0], rotate: [16, -10, 0], scale: [0.3, 1.2, 1], opacity: 1 } : undefined}
        transition={{ duration: 0.75, delay: 0.15, times: [0, 0.6, 1], ease: ["easeIn", "easeOut"], opacity: { duration: 0.01, delay: 0.15 } }}
      >
        <Plane />
      </motion.span>
    </span>
  );
}
