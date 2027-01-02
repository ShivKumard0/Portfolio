/**
 * SEL: one cloth over eight cabinets, and the people it takes.
 *
 * At first a person stands at every system. The layer comes down, seven of them go, and the one who stays holds all
 * four processes in one fist: press one and it crosses in one go, while all eight drawers move as one.
 * Roll the layer up and each of the four jobs has to be handed on from system to system. Every system needs its own
 * person, a busy one needs another, and everybody keeps hold of the thread. Put the layer back on and they are all
 * free: the chores are sewn on to it once, their threads become its four lanes, and all four jobs cross together.
 *
 * One loop writes everything that moves straight to style. React only knows the phase, the words, whose hands
 * the jobs are in and which process or system is being looked at.
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent, MouseEvent, PointerEvent } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Cloth, useCanvas } from "../../ui/Cloth";
import { DYE, fit, rng } from "../../ui/weave";
import { glideIntoView, useRoom } from "../../ui/stage/stage";
import { clamp, easeInOut, easeOut, easeOutBack, lerp, span } from "../hero/UntangleGeometry";
import type { Pt } from "../hero/UntangleGeometry";
import { OBJ } from "../hero/UntanglePapers";
import { useLoop, useWidth } from "../projects/usePiece";
import { tellBusy, tellShown } from "../work/Marked";
import { useRest, whenResting } from "./rest";
import { Cabinet } from "./SelCabinet";
import { AJAR, ALL, CHORE, CHORES, ERP, LEAVING, LEFT, ORDER, PEOPLE, RUNS, crowdOf, drift, fistOf, fringePath, geometry, hangPath, hangY, headsIn, hemShape, inFist, lanePath, onCounter, personAt, risePath, sinkOf, spotOf, systemName, usage } from "./SelCarryModel";
import type { Geo } from "./SelCarryModel";
import { Crowd, manArm } from "./SelCrowd";

const STAND_MS = 900; // the first picture is looked at before anything moves
const LAY_MS = 1050; // the cloth rolls out over all eight
const LIFT_MS = 800;
const SEW_MS = 720; // a thread shoots across
const RUN_MS = 1750; // a process crosses the layer
const FILE_MS = 520; // and is filed in ERP
const DRAWER_MS = 420;
const BEAT_MS = 260; // all eight drawers dip and come back together
const LEVEL_MS = 130; // and come level together
const LOOK_MS = 3000;
const FLY_MS = 480; // a chore jumps on to the layer
const NEXT_MS = 130; // and the next one follows
const TAUT_MS = 800; // the threads are pulled straight and become lanes
const GAP_MS = 480; // between two processes that cross together: each is going down at ERP before the next is there
const POP_MS = 200; // somebody comes up behind the counter
const DUCK_MS = 260;
const SLIDE_MS = 260; // the next job comes up into his hand
/** For a job that carries itself: the whole way without the stops, and each stop. */
const WALK = { way: 1600, hold: 360 };
const HURRY = { way: 690, hold: 110 };
const HAND_HOLD = 520; // how long the tag is held up at a system when a hand or a key moves it

/** wait: not seen yet. lay and lift: the cloth is rolling. pull: a hand has it. */
type Phase = "wait" | "lay" | "on" | "run" | "pull" | "lift" | "off";
type By = "hand" | "key" | "self";

const SAY = {
  wait: "Every system needs its own person.",
  start: "Pick a process. All eight move together.",
  done: "Filed in ERP. Pick another.",
  off: "Carry the job to ERP.",
  more: "Carry another, or put the layer on.",
  pile: "Every job needs new hands at every system.",
  once: "Now each one is done once.",
  all: "All four cross in one go.",
  freed: "People were the layer. Now SEL is.",
};
const ABOUT =
  "Interactive picture. Eight business systems stand side by side as office cabinets. Without a layer, every sample job needs another person at every system, and the people pile up. With one governed layer, called SEL, laid over all eight, one person holds all four processes and the eight systems move together.";

const EIGHT = ORDER.map((_, k) => k);
const FOUR = [0, 1, 2, 3];
/** rest angle of the four notes, and of the four jobs on the front */
const TILT = [-2.5, 2, -1.5, 2.5];
const LEAN = [-1.1, 0.9, -0.7, 1.2];

const jobs = (n: number) => `${n} sample job${n === 1 ? "" : "s"}.`;
const heads = (n: number) => `${n} ${n === 1 ? "person" : "people"}.`;

/** Three complete pictures: everybody at work, the layer on, the whole crowd. Everything between is written by the loop. */
const fresh = (how: "eight" | "on" | "pile") => {
  const on = how === "on";
  const pile = how === "pile";
  return {
    phase: (on ? "on" : pile ? "off" : "wait") as Phase,
    t: 0, // ms in this phase
    clock: 0,
    roll: Number(on), // how much of the layer lies on the cabinets
    from: 0, // the same, when this phase began
    leg: 0, // the layer stops once on its way down, for the chores
    hem: Number(on), // how far the hem hangs down
    hemV: 0,
    flap: 0, // the fringe still swings
    gust: 0, // and bends where a pointer brushed it
    gustX: 0,
    peek: 0, // the loose edge answers the pointer
    peekTo: 0,
    sew: FOUR.map(() => Number(on)), // how far each thread is sewn, in time
    sewAt: FOUR.map(() => 0),
    knots: RUNS.map((r) => r.stops.map(() => Number(on))),
    pluck: FOUR.map(() => ({ x: 0, at: -9999 })),
    go: FOUR.map(() => Infinity), // when each process sets off
    ran: FOUR.map(() => 0), // how many systems it has reached
    wake: FOUR.map(() => 0), // the thread stays bright behind it
    together: false, // all four are crossing
    lead: -1, // the job that was in hand turns into the one that crosses
    filed: FOUR.map(() => pile), // its paper stands in the ERP drawer
    next: -1, // pressed while the cloth was still rolling out
    last: 0, // the process that crossed last is the job he has in hand when the layer comes off
    /* people */
    all: how === "eight", // one at every system, and no job yet
    up: PEOPLE.map((_, p) => Number(p === 0 || pile || (how === "eight" && p < 8))),
    rising: PEOPLE.map(() => false),
    leave: PEOPLE.map(() => 0), // their turn to go
    eased: on,
    grab: Number(!(how === "eight")), // his hand takes the thread
    grow: Number(on), // he stands taller, with all four in one fist
    tug: -9999,
    gaze: 0, // his head follows what crosses, -1..1
    nod: -9999, // and nods when it is filed
    /* the job in hand, and those that are done */
    job: -1,
    done: pile ? [...FOUR] : ([] as number[]),
    queue: [] as number[], // it follows as soon as this one is through
    chain: false, // all of them, one after another
    pace: WALK,
    nextAt: Infinity,
    slide: 1, // the tag comes up from the front into his hand
    fall: FOUR.map(() => -9999), // and drops into the ERP drawer at the end
    x: 0, // the tag on its way, 0..1
    y: 0, // and up or down, -1..1
    want: 0, // where the hand, the key or nobody wants it to be
    wantY: 0,
    by: "hand" as By,
    start: { x: 0, y: 0 }, // where it last started to move by itself
    held: false,
    caught: 0, // held up until then
    hit: -9999, // when it was last stopped dead
    passed: 0,
    tied: FOUR.map(() => 0), // the notes over people's heads
    noteK: FOUR.map(() => -1), // and the system each belongs to
    cross: Infinity, // when the cloth came down far enough to free them
    fly: FOUR.map(() => 0), // each note on its way to the layer
    stitch: FOUR.map(() => 1), // and sewn down there
    taut: 0, // the threads on their way to being lanes
    lift: 0,
    strain: 0,
    open: EIGHT.map((k) => (on ? AJAR : pile ? LEFT[k] : 0)),
    until: EIGHT.map(() => 0),
    beat: -9999,
    level: { at: -9999, from: EIGHT.map(() => 0) },
  };
};
type Sim = ReturnType<typeof fresh>;
interface Hands { job: number; passed: number; done: number[]; /** pressed, and waiting for their turn */ queue: number[]; /** what is written on the tag: the job in hand, or the one that follows */ label: number }

/** How long process `i` has been crossing, in ms. Below 0: it is not. */
const since = (s: Sim, i: number) => (s.clock >= s.go[i] && s.clock - s.go[i] < RUN_MS + FILE_MS ? s.clock - s.go[i] : -1);
/** The stitches it reaches, and the middle of the job itself. */
const reach = (t: number, g: Geo) => lerp(g.slip.from + g.slip.hole, g.c(ERP), way(t / RUN_MS));
const rides = (t: number, i: number, g: Geo) => lerp(g.slip.from + g.slip.w[i] / 2, g.slip.to[i], way(t / RUN_MS));
/** The jerk when a system stops the job: back hard, then still. */
const jolt = (ms: number) => (ms >= 0 && ms < 620 ? Math.sin(ms * 0.019) * Math.exp(-ms / 150) : 0);
/** One beat of all eight drawers, and the pull of his fist that gives it. */
const dip = (s: Sim) => 1 - 0.545 * Math.sin(Math.PI * span(s.clock - s.beat, 0, BEAT_MS));
const tugging = (s: Sim) => easeOut(span(s.clock - s.tug, 0, 120)) * (1 - easeInOut(span(s.clock - s.tug, 120, 300)));
/** How much of a person shows over the counter. */
const shows = (s: Sim, p: number) => (s.rising[p] ? easeOutBack(s.up[p]) : easeInOut(s.up[p]));
/** What the tag is pushed by: it strains against a stop, and jerks when it is caught. */
const shove = (s: Sim, g: Geo) => (s.strain * 8 - jolt(s.phase === "off" ? s.clock - s.hit : -1) * 24) * (g.row ? 1 : 0.7);

/** The fists thread `i` goes through, from his to the last one, or to the tag. None while the tag has not left his hand. */
function hands(s: Sim, i: number, at: number[][], fist: Pt, g: Geo): Pt[] | null {
  const inHand = s.job === i;
  if (!inHand && !s.done.includes(i)) return null;
  const low = onCounter(i, g);
  const pts: Pt[] = [[fist[0], fist[1] + inFist(i, g)]];
  RUNS[i].stops.slice(0, inHand ? s.passed : undefined).forEach((k) => {
    const p = personAt(k, at[k].indexOf(i));
    const [x, y] = fistOf(p, g);
    pts.push([g.c(k) + x * g.who.s, Math.min(low, g.edge + (y + (1 - shows(s, p)) * sinkOf(p, g)) * g.who.s)]);
  });
  const { walk, tag } = g;
  const edge = tag.hole - tag.w / 2;
  if (inHand) {
    const hole: Pt = [lerp(walk.x0, walk.x1, s.x) + edge + shove(s, g), walk.y + s.y * walk.amp];
    const last = pts[pts.length - 1];
    // while the tag still covers the last fist the thread goes to the tag, not back to the fist
    const clear = hole[0] - last[0];
    if (pts.length > 1 && clear < tag.hole) {
      pts.pop();
      if (clear > 0) pts.push([last[0], lerp(hole[1], last[1], clear / tag.hole)]);
    }
    if (hole[0] < pts[pts.length - 1][0] + 2) return null;
    pts.push(hole);
  } else {
    // the tag has just let go: the thread moves over into the last fist
    const u = span(s.clock - s.fall[i], 0, 240);
    if (u < 1) {
      const x = walk.x1 + edge;
      if (x > pts[pts.length - 2][0] + 4 && x < pts[pts.length - 1][0]) pts.splice(-1, 0, [x, lerp(walk.y, hangY(i, x, pts, 1, g), easeInOut(u))]);
    }
  }
  return pts;
}

export function SelCarry() {
  const reduce = !!useReducedMotion();
  const [box, W] = useWidth<HTMLDivElement>();
  const { room, natural } = useRoom();
  const tall = natural ? 560 : Math.min(room, 660);
  const g = useMemo(() => (W ? geometry(W, tall) : null), [W, tall]);
  const [visible, setVisible] = useState(false);

  const [phase, setPhase] = useState<Phase>(reduce ? "on" : "wait");
  const [say, setSay] = useState(reduce ? SAY.start : SAY.wait); // the second line; the first is counted from the picture
  const [whose, setWhose] = useState<Hands>({ job: -1, passed: 0, done: [], queue: [], label: 0 });
  const [eight, setEight] = useState(!reduce); // one person at every system, before the layer came
  const [crossed, setCrossed] = useState<number[]>([]); // the processes that went over the layer together
  const [auto, setAuto] = useState(false); // it is being done for them
  const [more, setMore] = useState(false); // those who join the eight are drawn later than the first picture
  const [lane, setLane] = useState(-1); // the process under the pointer
  const [look, setLook] = useState(-1); // the system that was pressed. Its line goes when its drawer closes
  const [tab, setTab] = useState(0);

  const sim = useRef(fresh(reduce ? "on" : "eight"));
  const faces = useRef<(n: number) => void>(() => {}); // tells the headline how many stand there while they come and go
  const counted = useRef(0);
  const eyes = useRef({ lane: -1, look: -1 });
  eyes.current = { lane, look };
  const tagButton = useRef<HTMLButtonElement>(null);
  const main = useRef<HTMLButtonElement>(null);
  const cabs = useRef<(HTMLButtonElement | null)[]>([]);
  const noteW = useRef({ g, w: [0, 0, 0, 0] });

  /* parts the loop writes to, and what was written last */
  const parts = useRef(new Map<string, HTMLElement | SVGElement>());
  const wrote = useRef(new Map<string, string>());
  const refs = useRef(new Map<string, (n: HTMLElement | SVGElement | null) => void>());
  const part = useCallback((key: string) => {
    let f = refs.current.get(key);
    if (!f) {
      f = (n) => {
        for (const k of wrote.current.keys()) if (k.startsWith(`${key}|`)) wrote.current.delete(k);
        if (n) parts.current.set(key, n);
        else parts.current.delete(key);
      };
      refs.current.set(key, f);
    }
    return f;
  }, []);
  const put = useCallback((key: string, prop: "transform" | "opacity" | "clipPath" | "visibility" | "height" | "d" | `--${string}`, value: string) => {
    const id = `${key}|${prop}`;
    const n = parts.current.get(key);
    if (!n || wrote.current.get(id) === value) return;
    wrote.current.set(id, value);
    if (prop === "d") n.setAttribute("d", value);
    else if (prop.startsWith("--")) n.style.setProperty(prop, value);
    else n.style[prop as "transform"] = value;
  }, []);

  /* ── one frame ─────────────────────────────────────────────── */
  const draw = useCallback(() => {
    if (!g) return;
    const s = sim.current;
    const px = (n: number) => `${n.toFixed(2)}px`;
    const at = (x: number, y: number) => `translate3d(${px(x)},${px(y)},0)`;
    const show = (key: string, on: boolean) => put(key, "visibility", on ? "visible" : "hidden");

    /* the cloth, and the roll it comes off */
    const loose = clamp(s.roll + (s.roll < 0.5 ? s.peek * 0.075 : 0));
    const edge = lerp(g.rail, g.edge, loose);
    show("body", loose > 0);
    put("body", "clipPath", loose >= 1 ? "none" : `inset(0 0 ${px(g.edge - edge)} 0)`);
    const thick = lerp(1, 0.42, loose);
    // only see-through, not hidden: a hidden canvas can come back empty for a moment
    put("roll", "opacity", loose < 0.999 ? "1" : "0");
    put("roll", "transform", loose < 0.999 ? `${at(0, edge - 1)} scaleY(${thick.toFixed(3)})` : "none");
    const turn = g.roll * 1.5;
    put("spin", "transform", at(0, -((edge * 0.9) % turn)));
    const hang = s.hem * (1 - (s.roll >= 0.999 ? s.peek * 0.24 : 0));
    show("hem", s.hem > 0.01);
    // a hidden canvas keeps its full size, or it would be woven at no height at all
    put("hem", "transform", s.hem > 0.01 ? `scaleY(${hang.toFixed(4)})` : "none");
    const near = (x: number) => s.gust * Math.exp(-(((x - s.gustX) / 46) ** 2)) + s.flap * Math.sin(x / 34 + s.clock / 60);
    if (s.hem > 0.01) put("fringe", "d", fringePath(g, Math.abs(s.gust) + s.flap > 0.05 ? near : () => 0));

    const { walk, tag, slip, who } = g;
    const rise = easeInOut(span(s.taut, 0.12, 1));
    const jerk = jolt(s.phase === "off" ? s.clock - s.hit : -1);
    const tagX = s.job >= 0 ? lerp(g.front.x[s.job], lerp(walk.x0, walk.x1, s.x), easeOut(s.slide)) : walk.x1;

    /* ── people ── */
    put("crowd", "--tired", s.eased ? "hidden" : "inherit");
    put("crowd", "--eased", s.eased ? "inherit" : "hidden");
    put("crowd", "--fold", s.all ? "inherit" : "hidden");
    put("crowd", "--hold", s.all ? "hidden" : "inherit");
    // everybody sinks behind the front edge, and with the layer on the hem hangs in front of him
    put("crowd", "height", px(60 + g.edge + (s.hem > 0.01 ? 0 : 4)));
    const arm = manArm(s.grab, s.grow, tugging(s), g);
    for (const key of ["body0", "arms0"]) put(key, "transform", arm.stand);
    for (const key of ["upperInk", "upper"]) put(key, "d", arm.upper);
    for (const key of ["foreInk", "fore"]) put(key, "d", arm.fore);
    put("cuff", "d", arm.cuff);
    show("palm", s.grab < 0.35);
    show("fist", s.grab >= 0.35);
    put("fist", "transform", arm.hand);
    show("pencils", s.grow < 0.5);
    show("tea", s.grow >= 0.5);
    // where everybody looks: at the job, or at one another
    const riding = s.phase === "run" ? FOUR.map((i) => since(s, i)).filter((t) => t >= 0) : [];
    const sight = riding.length ? rides(Math.max(...riding), 1, g) : s.all ? g.W / 2 : tagX;
    PEOPLE.forEach(({ k }, p) => {
      const [dx] = spotOf(p, g);
      if (p) {
        const [v, on] = [shows(s, p), s.up[p] > 0];
        const move = s.up[p] < 1 && on ? at(0, (1 - v) * sinkOf(p, g) * who.s) : "none";
        for (const key of [`body${p}`, `arms${p}`, `over${p}`]) {
          show(key, on);
          put(key, "transform", move);
        }
        if (!on) return;
      }
      const to = p === 0 && s.grow > 0.5 && !riding.length ? 1 : clamp((sight - g.c(k) - dx * who.s) / 90, -1, 1);
      put(`body${p}`, "--lx", `${(Math.round(to * 4) * 0.48).toFixed(2)}px`);
    });

    // the one who stays sees all of it: his head goes with the job, and nods when it is filed
    const nod = Math.sin(Math.PI * span(s.clock - s.nod, 0, 380));
    put("body0", "--hx", px(s.gaze * 1.6));
    put("body0", "--hy", px(nod * 4.5));
    put("body0", "--hr", `${(s.gaze * 5 + nod * 3).toFixed(2)}deg`);

    /* ── the threads from hand to hand, and on their way into the layer ── */
    const now = crowdOf(s.done, s.job, s.passed);
    const q = s.phase === "off" ? s.clock - s.hit : -1;
    const tight = q >= 0 && q < 900 ? span(q, 0, 50) * Math.exp(-q / 260) * 0.75 : 0;
    const twang = s.taut > 0 && s.taut < 1 ? (g.row ? 8 : 5) * Math.sin(s.taut * 19) * (1 - s.taut) ** 2 : 0;
    FOUR.forEach((i) => {
      const pts = s.phase === "on" || s.phase === "run" ? null : hands(s, i, now, arm.fist, g);
      show(`hang${i}`, !!pts);
      if (!pts) return;
      const d = s.taut > 0 ? risePath(pts, i, rise, twang, arm.fist, g) : hangPath(i, pts, i === s.job ? 1 - tight : 1, g);
      for (const key of ["hangInk", "hangDye", "hangPly"]) put(`${key}${i}`, "d", d);
    });

    /* ── four processes, each in its own thread ── */
    const end = g.c(ERP);
    RUNS.forEach((r, i) => {
      const t = since(s, i);
      const x = lerp(arm.fist[0], end, easeInOut(s.sew[i]));
      const ago = s.clock - s.pluck[i].at;
      const swing = s.sew[i] >= 1 && ago >= 0 && ago < 700 ? (g.row ? 7 : 4.5) * Math.exp(-ago / 170) * Math.cos(ago * 0.05) : 0;
      const d = s.sew[i] > 0 ? lanePath(i, x, swing, s.pluck[i].x, arm.fist, g) : "";
      for (const key of [`threadInk${i}`, `thread${i}`, `twist${i}`]) {
        if (d) put(key, "d", d);
        show(key, !!d);
      }
      show(`guide${i}`, s.sew[i] < 1);
      show(`wake${i}`, s.wake[i] > 0);
      if (s.wake[i] > 0) {
        put(`wake${i}`, "d", lanePath(i, t >= 0 ? Math.min(x, reach(t, g)) : end, swing, s.pluck[i].x, arm.fist, g));
        put(`wake${i}`, "opacity", s.wake[i].toFixed(3));
      }
      r.stops.forEach((k, n) => {
        const v = s.knots[i][n];
        put(`knot${i}-${n}`, "transform", `translate(${px(g.c(k))},${px(g.lane.thread[i])}) scale(${(v <= 1 ? easeOutBack(v) * Number(v > 0) : v).toFixed(3)})`);
      });
    });

    /* all eight drawers share one beat */
    const beat = dip(s);
    const slot = g.cab.drawer.y + g.cab.pull * s.open[ERP] * beat;
    /** Down into the open ERP drawer, and out of sight behind its front. */
    const drop = (t: number, w: number, h: number) => {
      const down = easeInOut(span(t, 0, 300));
      const size = lerp(1, Math.min(1, (g.cab.w - 10) / w), down);
      return { down, size, y: slot - (h * size) / 2, deep: easeInOut(span(t, 290, FILE_MS)) * h * size };
    };

    /* the jobs that ride the layer: across, then down */
    FOUR.forEach((i) => {
      const key = `slip${i}`;
      const t = since(s, i);
      const early = i === s.job && rise > 0.45; // the job in hand is turning into it
      show(key, t >= 0 || early);
      if (t < 0 && !early) return;
      const { down, size: small, y: low, deep } = drop(t - RUN_MS, slip.w[i], slip.h);
      // until it is on its thread it is as wide as the tag it comes from
      const size = early ? lerp(tag.w / slip.w[i], 1, rise) : small;
      const pop = early || i === s.lead ? 1 : easeOutBack(span(t, 0, 170)) * 0.5 + 0.5;
      const [x, y] = early ? tagAt(s, g, rise) : [lerp(rides(t, i, g), end, down), lerp(g.lane.thread[i], low, down) + deep];
      put(key, "transform", `${at(x, y)} translate(-50%,-50%) rotate(${(-0.5 * (1 - down)).toFixed(2)}deg) scale(${(size * pop).toFixed(3)})`);
      put(key, "clipPath", deep && !early ? `inset(-9px -9px ${px(deep / size)} -9px)` : "none");
    });

    /* the job in hand: up from the front, over the bare tops, or on its way to the start of its thread */
    const between = s.job < 0 && s.phase === "off" && s.done.length < 4; // it keeps the keyboard until the next one is here
    show("tag", (s.job >= 0 && rise < 0.8) || between);
    if (s.job >= 0) {
      const [x, y] = tagAt(s, g, rise);
      const grow = (1 + s.lift * 0.05) * lerp(0.7, 1, easeOut(s.slide));
      put("tag", "transform", `${at(x, y)} rotate(${((1.2 + s.lift * 1.4 - s.strain * 5 + jerk * 11) * (1 - rise)).toFixed(2)}deg) scale(${(lerp(1, slip.w[s.job] / tag.w, rise) * grow).toFixed(3)},${(lerp(1, slip.h / tag.h, rise) * grow).toFixed(3)})`);
      put("tag", "opacity", (s.phase === "lift" ? span(1 - s.roll, 0, 0.15) : 1 - span(rise, 0.5, 0.8)).toFixed(3));
    } else if (between) put("tag", "opacity", "0");
    FOUR.forEach((i) => {
      const t = s.clock - s.fall[i];
      const on = t >= 0 && t < FILE_MS;
      show(`fall${i}`, on);
      if (!on) return;
      const { down, size, y, deep } = drop(t, tag.w, tag.h);
      put(`fall${i}`, "transform", `${at(lerp(walk.x1, end, down), lerp(walk.y, y, down) + deep)} translate(-50%,-50%) rotate(${(1.2 * (1 - down)).toFixed(2)}deg) scale(${size.toFixed(3)})`);
      put(`fall${i}`, "clipPath", deep ? `inset(-9px -9px ${px(deep / size)} -9px)` : "none");
    });
    const togo = s.job >= 0 && s.slide >= 1 && s.x < 1 && s.roll < 0.02 && !s.taut;
    put("goal", "opacity", togo ? "1" : "0");
    show("goalBox", togo && !now[ERP].length);
    const [gx0, gx1] = [lerp(walk.x0, walk.x1, s.x) + tag.w / 2 + 10, walk.x1 - (now[ERP].length ? 0 : tag.w / 2 + 6)];
    put("goalLine", "d", gx0 < gx1 ? `M${gx1} ${walk.y}H${gx0.toFixed(1)}` : "");

    /* the four jobs on the front of the counters, until the hem hangs over them */
    show("front", s.roll < 1 || s.hem < 0.8);

    /* every chore is a note over somebody's head, until it turns over and is sewn on to the layer */
    if (noteW.current.g !== g) noteW.current = { g, w: [0, 0, 0, 0] };
    FOUR.forEach((j) => {
      const k = s.noteK[j];
      const v = k >= 0 ? s.tied[j] : 0;
      const [nx, ny] = k >= 0 ? [g.note.x[k], g.note.y[k]] : [0, 0];
      const u = s.fly[j];
      const f = easeInOut(u);
      show(`note${j}`, v > 0 && u < 0.5);
      if (k >= 0) put(`tail${j}`, "transform", `translateX(${px(clamp(g.c(k) - nx, -24, 24))})`);
      put(`tail${j}`, "opacity", u > 0 ? "0" : "1");
      if (u > 0 && !noteW.current.w[j]) noteW.current.w[j] = (parts.current.get(`note${j}`) as HTMLElement | undefined)?.offsetWidth ?? 60;
      const wide = u > 0 ? noteW.current.w[j] : g.patch.w;
      const close = 1 + 0.3 * Math.sin(f * Math.PI);
      const middle = (wide + g.patch.w) / 2;
      // it swells as it turns, so at the right edge it swings inward and stays whole
      const over = lerp(nx, g.patch.x[j], f) + (lerp(wide, g.patch.w, f) * close * 1.05) / 2 - g.W + 3;
      const swing = -Math.max(0, over) * Math.min(1, 4 * Math.sin(f * Math.PI));
      const path = `translate(-50%,-50%) translate(${px(lerp(nx, g.patch.x[j], f) + swing)},${px(lerp(ny, g.patch.y, f))}) perspective(420px)`;
      put(`note${j}`, "transform", u > 0 ? `${path} rotate(${(TILT[j] * (1 - f)).toFixed(2)}deg) rotateX(${(180 * f).toFixed(1)}deg) scale(${(close * lerp(1, middle / wide, clamp(f * 2))).toFixed(3)},${close.toFixed(3)})` : `translate(-50%,-50%) translate(${px(nx)},${px(ny)}) rotate(${TILT[j]}deg) scale(${(v > 0 ? easeOutBack(v) : 0).toFixed(3)})`);
      const turning = v > 0 && u >= 0.5 && u < 1;
      show(`turn${j}`, turning);
      if (turning) put(`turn${j}`, "transform", `translate(-50%,-50%) translate(${px((nx - g.patch.x[j]) * (1 - f) + swing)},${px((ny - g.patch.y) * (1 - f))}) perspective(420px) rotateX(${(180 * f - 180).toFixed(1)}deg) scale(${(close * lerp(middle / g.patch.w, 1, clamp(f * 2 - 1))).toFixed(3)},${close.toFixed(3)})`);
      const landed = !(v > 0) || u >= 1;
      put(`patch${j}`, "visibility", landed ? "inherit" : "hidden");
      put(`patch${j}`, "transform", `translate(-50%,-50%) scale(${(1 + 0.07 * (1 - easeOut(s.stitch[j]))).toFixed(3)})`);
      put(`stitch${j}`, "clipPath", s.stitch[j] < 1 ? `inset(-2px ${(100 - 100 * s.stitch[j]).toFixed(1)}% -2px -2px)` : "none");
    });

    FOUR.forEach((i) => show(`filed${i}`, s.filed[i]));
    EIGHT.forEach((k) => {
      const v = s.open[k] * beat;
      put(`front${k}`, "transform", v ? `translateY(${px(v * g.cab.pull)}) scale(${(1 + 0.04 * v).toFixed(4)})` : "none");
      put(`shade${k}`, "opacity", (v * 0.45).toFixed(3));
    });
  }, [g, put]);

  // no deps on purpose: a React re-render must never leave a stale style behind
  useLayoutEffect(() => draw());

  /* ── what happens ──────────────────────────────────────────── */
  const enter = (p: Phase) => {
    const s = sim.current;
    s.phase = p;
    s.t = 0;
    s.leg = 0;
    s.from = s.roll;
    setPhase(p);
  };
  const tell = () => {
    const { job, passed, done, queue } = sim.current;
    setWhose({ job, passed, done: [...done], queue: [...queue], label: job >= 0 ? job : queue[0] ?? Math.max(0, FOUR.findIndex((i) => !done.includes(i))) });
  };
  const pull = (k: number, ms = DRAWER_MS) => {
    sim.current.until[k] = Math.max(sim.current.until[k], sim.current.clock + ms);
  };
  /** All eight drawers come to the same place in the same moment. */
  const level = () => {
    const s = sim.current;
    s.level = { at: s.clock, from: [...s.open] };
    s.until.fill(0);
  };
  const stopLooking = () => {
    const s = sim.current;
    window.clearTimeout(closing.current);
    if (eyes.current.look >= 0) {
      if (s.phase === "on") s.until.fill(0);
      else s.until[eyes.current.look] = 0;
    }
    setLook(-1);
  };

  /** The layer goes on. Everybody lets go, their chores are sewn on to it, and every job crosses it. */
  const layOn = () => {
    const s = sim.current;
    s.held = false;
    s.sew.fill(0);
    s.knots.forEach((k) => k.fill(0));
    s.go.fill(Infinity);
    s.nextAt = Infinity;
    s.queue = [];
    s.chain = false;
    s.next = -1;
    s.peekTo = 0;
    s.slide = 1;
    drag.current = null;
    setAuto(false);
    if (s.phase !== "wait") stopLooking(); // at the arrival an open drawer may stay open
    if (!s.all) {
      const some = headsIn(crowdOf(s.done, s.job, s.passed)) > 1;
      if (some) {
        setSay(SAY.once);
        callNotes();
      } else if (s.job >= 0) setSay(SAY.start);
    }
    const a = document.activeElement;
    if (a && (a === tagButton.current || a.hasAttribute("data-job"))) main.current?.focus({ preventScroll: true });
    enter("lay");
  };
  /** One note for each chore that somebody did by hand: those that hang there already, and the rest over the first who did it. */
  const callNotes = () => {
    const s = sim.current;
    const at = crowdOf(s.done, s.job, s.passed);
    FOUR.forEach((j) => {
      if (s.tied[j] > 0 && s.noteK[j] >= 0) return;
      const k = EIGHT.filter((n) => CHORE[n] === j && at[n].length).sort((a, b) => at[a].length - at[b].length)[0];
      if (k !== undefined) s.noteK[j] = k;
    });
  };
  /** The cloth is down, everybody is free and their threads are its lanes: now all four cross together. */
  const together = () => {
    const s = sim.current;
    const at = crowdOf(s.done, s.job, s.passed);
    setSay(headsIn(at) > 1 ? SAY.freed : SAY.all);
    const { fist } = manArm(1, 1, 0, g!);
    const order = s.job >= 0 ? [s.job, ...FOUR.filter((i) => i !== s.job)] : FOUR;
    let fresh = 0;
    FOUR.forEach((i) => {
      const was = !!hands(s, i, at, fist, g!);
      s.sew[i] = Number(was);
      s.sewAt[i] = s.clock + (was ? 0 : fresh++ * 120);
      s.ran[i] = 0;
      s.go[i] = s.clock + 150 + order.indexOf(i) * GAP_MS;
    });
    s.lead = s.job;
    s.last = 0; // off again it starts with the longest way
    s.job = -1;
    s.done = [];
    s.passed = 0;
    s.taut = 0;
    s.fly.fill(0);
    s.tied.fill(0);
    s.noteK.fill(-1);
    s.cross = Infinity;
    s.up.fill(0, 1);
    s.together = true;
    s.tug = s.clock + 120;
    level();
    enter("run");
    setCrossed(FOUR);
    tell();
  };
  const takeOff = () => {
    const s = sim.current;
    s.all = false;
    s.eased = false;
    s.up.fill(0, 1);
    s.job = s.last;
    s.done = [];
    s.queue = [];
    s.chain = false;
    s.pace = WALK;
    s.nextAt = Infinity;
    s.slide = 1;
    s.fall.fill(-9999);
    s.x = s.y = s.want = s.wantY = s.strain = s.passed = s.taut = 0;
    s.tied.fill(0);
    s.noteK.fill(-1);
    s.fly.fill(0);
    s.stitch.fill(1);
    s.go.fill(Infinity);
    s.wake.fill(0);
    s.filed.fill(false);
    s.together = false;
    s.lead = -1;
    s.next = -1;
    s.cross = Infinity;
    s.hit = -9999;
    s.held = false;
    s.by = "hand";
    s.peekTo = 0;
    stopLooking();
    s.until.fill(0);
    setMore(true);
    setEight(false);
    setCrossed([]);
    setAuto(false);
    setLane(-1);
    setSay(SAY.off);
    tell();
    enter("lift");
    // the process that had the keyboard is rolled up with the cloth, so the keyboard goes to the job
    if (document.activeElement?.hasAttribute("data-lane")) {
      draw();
      tagButton.current?.focus({ preventScroll: true });
    }
  };
  /** One process sets off. Others that are already crossing go on. His fist gives the beat and all eight systems move. */
  const send = (i: number) => {
    const s = sim.current;
    if (since(s, i) >= 0) return;
    const alone = s.phase === "on";
    if (alone) s.together = false;
    s.lead = -1;
    s.last = i;
    s.ran[i] = 0;
    s.go[i] = s.clock;
    s.sewAt[i] = Math.min(s.sewAt[i], s.clock);
    stopLooking();
    s.beat = s.tug = s.clock;
    setSay(`${RUNS[i].name}, in one go.`);
    setCrossed((was) => (alone ? [i] : was.includes(i) ? was : [...was, i]));
    if (s.phase !== "run") enter("run");
  };

  /* ── by hand, job after job ────────────────────────────────── */
  /** The next job comes up from the front into his hand. `go`: and sets off by itself. */
  const take = (i: number, go: boolean) => {
    const s = sim.current;
    s.job = i;
    s.nextAt = Infinity;
    s.x = s.y = s.want = s.wantY = s.strain = s.passed = s.caught = 0;
    s.hit = -9999;
    s.slide = 0;
    s.by = "hand";
    if (go) walkItself();
    else if (!s.chain) setAuto(false);
    tell();
  };
  const walkItself = () => {
    const s = sim.current;
    s.start = { x: s.x, y: s.y };
    s.by = "self";
    s.want = 1;
    setAuto(true);
  };
  /** At ERP: the job is through, and everybody it needed stays. */
  const arrive = () => {
    const s = sim.current;
    s.fall[s.job] = s.clock;
    s.done.push(s.job);
    s.job = -1;
    s.passed = 0;
    s.x = 0;
    s.strain = 0;
    s.held = false;
    drag.current = null;
    const last = s.done.length === 4;
    s.nextAt = last ? Infinity : s.clock + (s.chain ? 60 : s.queue.length ? 140 : 700);
    setSay(last || s.chain || s.queue.length ? SAY.pile : SAY.more);
    if (last) {
      s.chain = false;
      if (document.activeElement === tagButton.current) main.current?.focus({ preventScroll: true });
    }
  };

  /** One frame of carrying. It can only get past a system once that system has let it go. */
  const walkOn = (dt: number, g: Geo) => {
    const s = sim.current;
    if (s.job < 0 || s.slide < 1) return false;
    const { stops } = RUNS[s.job];
    const spots = g.at[s.job];
    const free = s.clock >= s.caught;
    const goal = s.want > s.x ? (free ? Math.min(s.want, spots[s.passed]) : s.x) : s.want;
    const gap = goal - s.x;
    const most = s.by === "hand" ? Infinity : dt / (s.by === "key" ? 800 : s.pace.way);
    const step = Math.sign(gap) * Math.min(Math.abs(gap) * (1 - Math.exp(-dt / (s.by === "self" ? 20 : 38))) + 0.0004, Math.abs(gap), most);
    s.x += step;
    s.y = s.by === "hand" ? s.y + (s.wantY - s.y) * (1 - Math.exp(-dt / 45)) : drift(s.x, s.start);
    let n = s.passed;
    if (s.x >= spots[n] - 1e-4) {
      s.x = spots[n];
      const k = stops[n];
      const hold = s.by === "self" ? s.pace.hold : HAND_HOLD;
      n++;
      s.passed = n;
      const many = crowdOf(s.done, s.job, n)[k].length;
      if (k === ERP) {
        pull(k, 900);
        arrive();
        tell();
        return true;
      }
      s.caught = s.clock + hold;
      s.hit = s.clock;
      pull(k, hold);
      setSay(s.chain && s.done.length ? SAY.pile : many > 1 ? `${ORDER[k]} has its hands full. One more joins.` : `${ORDER[k]} needs its own person${n === 1 && !s.done.length ? "" : " too"}.`);
      tell();
    } else {
      while (n && s.x < spots[n - 1] - 0.015) n--;
      if (n !== s.passed) {
        s.passed = n;
        setSay(n || s.done.length ? (n ? `${ORDER[stops[n - 1]]} needs its own person.` : SAY.more) : SAY.off);
        tell();
      }
    }
    const held = s.want > s.x + 0.004 && s.clock < s.caught;
    s.strain += (Number(held) - s.strain) * (1 - Math.exp(-dt / 60));
    if (!held && s.strain < 0.01) s.strain = 0;
    return s.x !== s.want || s.strain > 0 || s.clock < s.caught || s.clock - s.hit < 900 || (s.by === "hand" && Math.abs(s.wantY - s.y) > 0.01);
  };

  /* ── the loop ──────────────────────────────────────────────── */
  const rest = useRest(box);
  const resume = useRef(() => {});
  const kick = useLoop((dt) => {
    const s = sim.current;
    if (!g || rest.hold(() => resume.current())) return false;
    let busy = false;
    s.clock += dt;
    s.t += dt;
    const ease = (v: number, to: number, by: number) => {
      if (v === to) return v;
      busy = true;
      return to > v ? Math.min(to, v + by) : Math.max(to, v - by);
    };

    /* the cloth has come down far enough: one after another they let go and are gone, and their chores jump on to it */
    const handed = s.job >= 0 || s.done.length > 0;
    const down = s.all ? s.roll > 0.02 : lerp(g.rail, g.edge, s.roll) >= g.trig - 0.5;
    // not while it is going up: the new job would be drawn on to it, and the keyboard would go with it
    if (s.phase === "lift" || !down || !(s.all || handed)) s.cross = Infinity;
    else if (s.cross === Infinity) {
      s.cross = s.clock;
      LEAVING.filter((p) => p && s.up[p] > 0).forEach((p, n) => (s.leave[p] = n));
      if (!s.all) callNotes();
    }
    const [lead, gap] = s.all ? [0, 25] : [40, 35];
    const now = crowdOf(s.done, s.job, s.passed);
    let going = 0;
    PEOPLE.forEach(({ k, slot }, p) => {
      if (!p) return;
      const here = s.all ? p < 8 : now[k].length > slot;
      if (here) going++;
      const due = s.cross + lead + s.leave[p] * gap;
      const stay = here && s.clock < due;
      if (here && s.clock < due && due < Infinity) busy = true;
      if (s.up[p] !== Number(stay)) s.rising[p] = stay;
      s.up[p] = ease(s.up[p], Number(stay), dt / (stay ? POP_MS : DUCK_MS));
    });
    let chores = 0;
    FOUR.forEach((j) => {
      if (!handed || s.noteK[j] < 0 || !(s.tied[j] > 0 || s.cross < Infinity)) return;
      const due = s.cross + 40 + chores++ * NEXT_MS;
      if (s.clock < due && due < Infinity) busy = true;
      const was = s.fly[j];
      s.fly[j] = ease(was, Number(s.clock >= due && s.tied[j] >= 1), dt / FLY_MS);
      if (was < 1 && s.fly[j] === 1) s.stitch[j] = 0;
    });
    FOUR.forEach((j) => (s.stitch[j] = ease(s.stitch[j], 1, dt / 320)));
    const clear = s.cross + Math.max(chores ? 40 + (chores - 1) * NEXT_MS + 200 : 0, going ? 40 + going * gap + 120 : 0);
    if (s.clock < clear && clear < Infinity) busy = true;
    s.taut = ease(s.taut, Number(handed && s.phase === "lay" && s.clock >= clear), dt / TAUT_MS);

    if (s.phase === "lay") {
      busy = true;
      const unroll = (u: number) => (easeInOut(u) + u) / 2;
      if (s.t > (s.all ? 60 : 300)) s.eased = true;
      if (!handed) {
        const u = clamp(s.t / (LAY_MS * Math.max(0.3, 1 - s.from)));
        s.roll = lerp(s.from, 1, unroll(u));
        if (u >= 1) {
          s.all = false;
          s.eased = true;
          setEight(false);
          if (s.sew[0] < 1) {
            level();
            FOUR.forEach((i) => (s.sewAt[i] = s.clock + LEVEL_MS + i * 130));
          }
          enter("on");
          setSay((was) => (was === SAY.wait ? SAY.start : was));
          if (s.next >= 0) send(s.next);
          s.next = -1;
        }
      } else if (s.leg === 0) {
        const stop = (g.trig - g.rail) / (g.edge - g.rail);
        const u = clamp(s.t / (380 * clamp(1 - s.from / stop, 0.1, 1)));
        if (s.from < stop) s.roll = lerp(s.from, stop, easeInOut(u));
        if (s.clock >= clear - 120) {
          s.leg = 1;
          s.t = 320; // the faces stay as they are
          s.from = s.roll;
        }
      } else {
        const u = clamp((s.t - 320) / (820 * Math.max(0.35, 1 - s.from)));
        s.roll = lerp(s.from, 1, unroll(u));
        if (u >= 1 && s.taut >= 1 && s.grow >= 1) together();
      }
    } else if (s.phase === "lift") {
      busy = true;
      const u = clamp((s.t - 90) / (LIFT_MS * Math.max(0.3, s.from)));
      s.roll = lerp(s.from, 0, easeInOut(u));
      if (u >= 1) {
        s.eased = false;
        enter(s.all ? "wait" : "off");
        if (s.chain && s.job >= 0) walkItself();
      }
    } else if (s.phase === "off") {
      s.slide = ease(s.slide, 1, dt / (s.chain ? 150 : SLIDE_MS));
      if (s.nextAt < Infinity) {
        busy = true;
        if (s.clock >= s.nextAt) {
          const queued = s.queue.shift(); // never one that is done: a done tag is not taken into the queue
          const i = queued ?? FOUR.find((n) => !s.done.includes(n))!;
          s.pace = s.chain || s.queue.length ? HURRY : WALK;
          take(i, s.chain || queued !== undefined);
        }
      }
      if (walkOn(dt, g)) busy = true;
    } else if (s.phase === "run") {
      busy = true;
      FOUR.forEach((i) => {
        const t = s.clock - s.go[i];
        if (t < 0) return;
        const { stops } = RUNS[i];
        const x = reach(t, g);
        // not before the beat is over: on that one all eight move alike
        while (t >= BEAT_MS && s.ran[i] < stops.length && x >= g.c(stops[s.ran[i]]) - 3) {
          s.knots[i][s.ran[i]] = 1.75; // the stitch jumps as its drawer opens
          pull(stops[s.ran[i]], stops[s.ran[i]] === ERP ? FILE_MS + 180 : DRAWER_MS);
          s.ran[i]++;
        }
        if (t < RUN_MS + FILE_MS) return;
        s.go[i] = Infinity;
        s.filed[i] = true;
        tellShown(box.current, 1);
        // home: the thread answers, and all eight know
        s.pluck[i] = { x: ALL, at: s.clock };
        s.flap = g.row ? 3.5 : 2;
        s.beat = s.nod = s.clock;
      });
      if (s.go.every((t) => t === Infinity)) {
        if (!s.together) setSay(SAY.done);
        enter("on");
      }
    }
    if (s.clock - s.beat < BEAT_MS || s.clock - s.tug < 300 || s.clock - s.nod < 380) busy = true;
    const ahead = s.phase === "run" ? Math.max(...FOUR.map((i) => since(s, i))) : -1;
    s.gaze = ease(s.gaze, ahead < 0 ? 0 : lerp(-0.5, 1, clamp(ahead / RUN_MS)), dt / 300);

    /* the number in the headline goes with the faces, one by one */
    const moving = s.phase === "lay" || s.phase === "pull" || s.phase === "lift";
    const n = moving ? s.up.filter((v, p) => !p || (s.rising[p] ? v > 0 : v > 0.55)).length : 0;
    if (n !== counted.current) {
      counted.current = n;
      faces.current(n);
      if (n === 1 && s.all && s.phase === "lay") setSay((was) => (was === SAY.wait ? SAY.start : was));
    }

    /* he stands up as the cloth reaches him, and his hand closes on the thread */
    const taller = s.phase === "on" || s.phase === "run" || (s.phase === "lay" && (handed ? s.leg === 1 : s.t > 700 || s.from > 0.3));
    if (s.phase !== "pull") s.grow = ease(s.grow, Number(taller), dt / (handed && taller ? 800 : 350));
    s.grab = ease(s.grab, Number(!s.all || (s.phase === "lay" && s.t > 620)), dt / 180);

    /* the hem falls over the front edge and swings out */
    if (s.phase === "on" || s.phase === "run" || (s.phase === "lay" && s.roll > 0.985)) {
      if (Math.abs(1 - s.hem) + Math.abs(s.hemV) * 60 > 0.004) {
        busy = true;
        if (s.hem < 0.05) s.flap = g.row ? 4 : 2.5;
        s.hemV += ((1 - s.hem) * 0.00026 - s.hemV * 0.011) * dt;
        s.hem += s.hemV * dt;
      } else s.hem = 1;
    } else {
      s.hem = ease(s.hem, 0, dt / 100);
      s.hemV = 0;
    }
    s.flap = s.flap > 0.06 ? s.flap * Math.exp(-dt / 420) : 0;
    s.gust = Math.abs(s.gust) > 0.06 ? s.gust * Math.exp(-dt / 210) : 0;
    if (s.flap || s.gust) busy = true;
    s.peek = ease(s.peek, s.phase === "on" || s.phase === "off" || s.phase === "wait" ? s.peekTo : 0, dt / 150);
    FOUR.forEach((i) => {
      if ((s.phase === "on" || s.phase === "run") && s.sew[i] < 1) {
        busy = true;
        if (s.clock >= s.sewAt[i]) s.sew[i] = ease(s.sew[i], 1, dt / SEW_MS);
      }
      if (s.clock - s.pluck[i].at < 720) busy = true;
      s.wake[i] = ease(s.wake[i], Number(since(s, i) >= 0), dt / (since(s, i) >= 0 ? 120 : 520));
      const x = s.sew[i] > 0 ? lerp(g.one.fist[0], g.c(ERP), easeInOut(s.sew[i])) : 0;
      RUNS[i].stops.forEach((k, n) => {
        const v = s.knots[i][n];
        s.knots[i][n] = ease(v, x >= g.c(k) - 1 ? (eyes.current.look === k ? 1.5 : eyes.current.lane === i ? 1.3 : 1) : 0, dt / (v > 1 ? 520 : 260));
      });
      // dropped into the drawer: now it stands there
      const fell = s.clock - s.fall[i];
      if (fell >= 0 && fell < FILE_MS + 60) busy = true;
      if (fell >= FILE_MS && s.done.includes(i)) s.filed[i] = true;
    });
    /* a note over each system this job has reached, as long as there is room over the heads */
    const reached = s.job >= 0 ? RUNS[s.job].stops.slice(0, s.passed) : [];
    FOUR.forEach((j) => {
      const k = reached.find((n) => CHORE[n] === j) ?? -1;
      if (s.phase === "off") {
        const on = k >= 0 && now[k].length < 3;
        if (on && s.noteK[j] !== k) {
          s.noteK[j] = k;
          s.tied[j] = 0;
        }
        s.tied[j] = ease(s.tied[j], Number(on), dt / (on ? 200 : 90));
        if (!on && !s.tied[j]) s.noteK[j] = -1;
      } else if (s.noteK[j] >= 0 && handed) s.tied[j] = ease(s.tied[j], 1, dt / 160);
    });
    /* drawers. The layer keeps all eight level. Without it each is left as its last person left it */
    const since0 = s.clock - s.level.at;
    if (since0 < LEVEL_MS) {
      busy = true;
      s.open = s.level.from.map((v) => lerp(v, AJAR, easeOut(span(since0, 0, LEVEL_MS))));
    } else {
      const covered = s.phase === "on" || s.phase === "run" || s.phase === "pull";
      EIGHT.forEach((k) => {
        const on = s.until[k] > s.clock;
        if (on && s.until[k] < Infinity) busy = true;
        // a system the job has not reached knows nothing of it yet: its drawer stays shut
        const to = on ? 1 : s.phase === "lift" || s.all ? 0 : covered && !handed ? AJAR : now[k].length ? LEFT[k] : 0;
        s.open[k] = ease(s.open[k], to, dt / (on ? 130 : 220));
      });
    }
    s.lift = ease(s.lift, Number(s.held), dt / 120);
    draw();
    tellBusy(box.current, busy);
    return busy;
  }, visible);
  resume.current = kick;
  useEffect(() => kick(), [lane, look, kick]);

  /* the layer goes on by itself once, when most of the eight names are in the window and the picture has been seen */
  const stage = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const [n, names] = [box.current, stage.current];
    if (!n || !names) return;
    const io = new IntersectionObserver((es) => setVisible(es[es.length - 1].isIntersecting));
    let drop = () => {};
    let stand = 0;
    const halt = () => {
      drop();
      window.clearTimeout(stand);
      drop = () => {};
    };
    const begin = () => {
      if (sim.current.phase !== "wait") return;
      layOn();
      pressed.current = performance.now() + 500; // a press meant for "Put the layer on" must not take it off
    };
    const ready = new IntersectionObserver(
      (es) => {
        const e = es[es.length - 1];
        if (sim.current.phase !== "wait") return halt();
        if (e.intersectionRatio < 0.5 && !natural) return halt();
        if (e.intersectionRatio < 0.6 && !(natural && e.intersectionRect.height >= window.innerHeight * 0.55)) return;
        halt();
        drop = whenResting(() => {
          stand = window.setTimeout(() => (drop = whenResting(begin)), STAND_MS);
        });
      },
      { threshold: [0, 0.3, 0.5, 0.53, 0.56, 0.6, 0.65, 0.7, 0.8, 0.9, 0.97, 1] }
    );
    io.observe(n);
    ready.observe(names);
    return () => {
      halt();
      io.disconnect();
      ready.disconnect();
    };
  }, [box, g === null, natural]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => kick(), [phase, kick]);
  useEffect(() => {
    if (g && (phase === "on" || phase === "run")) tellShown(box.current, 0); // the layer lies over all eight
  }, [box, g, phase]);
  useEffect(() => {
    // the others are drawn in a quiet moment, or the layer would stumble as it comes off
    if (more || phase !== "on") return;
    const quiet = window.setTimeout(() => setMore(true), 1600);
    return () => window.clearTimeout(quiet);
  }, [more, phase]);

  /* reduced motion: two complete stills */
  const still = (on: boolean) => {
    sim.current = fresh(on ? "on" : "pile");
    setMore((was) => was || !on);
    setEight(false);
    setCrossed([]);
    setLook(-1);
    setSay(on ? SAY.start : SAY.pile);
    tell();
    setPhase(on ? "on" : "off");
  };
  const wasReduced = useRef(reduce);
  useEffect(() => {
    if (reduce && !wasReduced.current) still(true);
    wasReduced.current = reduce;
  }, [reduce]); // eslint-disable-line react-hooks/exhaustive-deps
  /** Opens drawers at once, and keeps them open. */
  const reveal = (ks: number[]) => {
    const s = sim.current;
    s.open = EIGHT.map((k) => (ks.includes(k) ? 1 : s.phase === "on" ? AJAR : LEFT[k]));
    s.until = EIGHT.map((k) => (ks.includes(k) ? Infinity : 0));
  };

  /* ── hands on the tag ──────────────────────────────────────── */
  const begin = () => glideIntoView(box.current);
  const drag = useRef<null | { id: number; dx: number; dy: number; sx: number; sy: number; far: boolean; x: number }>(null);
  const tapped = useRef(-9999);
  /** Somebody takes over: nothing goes on by itself any more. */
  const mine = () => {
    const s = sim.current;
    s.chain = false;
    s.queue = [];
    s.pace = WALK;
    stopLooking();
    setAuto(false);
  };

  const onDown = (e: PointerEvent<HTMLButtonElement>) => {
    const s = sim.current;
    if (!g || reduce || s.phase !== "off" || s.job < 0 || s.slide < 1 || (e.pointerType === "mouse" && e.button !== 0)) return;
    drag.current = { id: e.pointerId, dx: e.clientX - lerp(g.walk.x0, g.walk.x1, s.x), dy: e.clientY - s.y * g.walk.amp, sx: e.clientX, sy: e.clientY, far: false, x: s.x };
    e.currentTarget.setPointerCapture(e.pointerId);
    s.held = true;
    s.by = "hand";
    s.want = s.x;
    s.wantY = s.y;
    mine();
    kick();
  };
  const onMove = (e: PointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    const s = sim.current;
    if (!g || d?.id !== e.pointerId || s.phase !== "off") return;
    if (Math.abs(e.clientX - d.sx) + Math.abs(e.clientY - d.sy) > 6) d.far = true;
    if (!d.far) return;
    const x = clamp((e.clientX - d.dx - g.walk.x0) / (g.walk.x1 - g.walk.x0));
    s.want = x > 0.975 ? 1 : x;
    s.wantY = clamp((e.clientY - d.dy) / g.walk.amp, -1, 1);
    kick();
  };
  const onUp = (e: PointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    tapped.current = performance.now();
    if (d?.id !== e.pointerId) return;
    drag.current = null;
    sim.current.held = false;
    begin();
    if (!d.far) carry();
    kick();
  };
  // the finger was scrolling the page: the tag goes back
  const onCancel = (e: PointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    const s = sim.current;
    if (d?.id !== e.pointerId) return;
    drag.current = null;
    s.held = false;
    s.want = Math.min(s.want, d.x);
    kick();
  };

  /** The job in hand is carried for them, and still caught at every system. */
  const carry = () => {
    const s = sim.current;
    if (s.phase !== "off" || s.job < 0) return;
    s.pace = WALK;
    stopLooking();
    walkItself();
  };
  /** All of them, one after another. */
  const doAll = () => {
    const s = sim.current;
    if (s.phase !== "off" && s.phase !== "lift") return;
    s.chain = true;
    s.queue = [];
    s.pace = s.done.length ? HURRY : WALK;
    stopLooking();
    setAuto(true);
    if (s.phase === "off" && s.job >= 0) walkItself();
  };
  const walkTo = (to: number) => {
    const s = sim.current;
    if (s.phase !== "off" || s.job < 0) return;
    s.start = { x: s.x, y: s.y };
    mine();
    s.by = "key";
    s.want = to;
  };
  /** One system on or back. */
  const stepTo = (on: boolean) => {
    const s = sim.current;
    if (!g || s.job < 0) return;
    const spots = g.at[s.job];
    const from = s.by === "self" ? s.x : s.want;
    walkTo(on ? spots.find((f) => f > from + 0.004) ?? 1 : [...spots].reverse().find((f) => f < from - 0.02) ?? 0);
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") stepTo(e.key === "ArrowRight");
    else if (e.key === "Home" || e.key === "End") walkTo(e.key === "End" ? 1 : 0);
    else if (!(e.repeat && (e.key === "Enter" || e.key === " "))) return;
    e.preventDefault();
    begin();
    kick();
  };
  // pointers are handled above, so what is left is a key or a screen reader
  const onTagClick = (e: MouseEvent) => {
    if (e.detail !== 0 && performance.now() - tapped.current < 700) return;
    stepTo(true);
    begin();
    kick();
  };

  /** A job on the front of the counters: one press and it sets off by itself. */
  const onJob = (i: number, e: MouseEvent<HTMLButtonElement>) => {
    const s = sim.current;
    if (reduce) return;
    begin();
    if (s.phase === "wait") layOn();
    else if (s.phase === "off") {
      stopLooking();
      if (s.done.includes(i)) {
        e.currentTarget.animate([{ rotate: "0deg" }, { rotate: "-3deg" }, { rotate: "2deg" }, { rotate: "0deg" }], { duration: 320, easing: "ease-out" });
      } else if (s.job === i) carry();
      else if (s.job < 0) {
        if (!s.queue.includes(i)) s.queue.push(i);
        s.nextAt = Math.min(s.nextAt, s.clock + 30);
        setAuto(true);
        tell();
      } else if (!s.passed && s.x < 0.02 && s.by !== "self" && !s.held) {
        s.pace = s.chain ? s.pace : WALK;
        take(i, true);
      } else {
        // another one is on its way: it hurries home first, and every job that was pressed gets its turn
        if (!s.queue.includes(i)) s.queue.push(i);
        s.pace = HURRY;
        walkItself();
        tell();
      }
    }
    kick();
  };

  /* ── hands on the layer ────────────────────────────────────── */
  const tugged = useRef(false); // the layer was on when a hand took it: until it lets go the words stay as they were
  const pulling = useRef<null | { id: number; y: number; roll: number; on: boolean; far: boolean }>(null);
  const onLayerDown = (e: PointerEvent<HTMLDivElement>) => {
    const s = sim.current;
    if (reduce || (s.phase !== "on" && s.phase !== "off" && s.phase !== "wait") || (e.pointerType === "mouse" && e.button !== 0)) return;
    pulling.current = { id: e.pointerId, y: e.clientY, roll: s.roll, on: s.phase === "on", far: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onLayerMove = (e: PointerEvent<HTMLDivElement>) => {
    const p = pulling.current;
    const s = sim.current;
    if (!g || p?.id !== e.pointerId) return;
    if (!p.far) {
      if (Math.abs(e.clientY - p.y) < 6) return;
      p.far = true;
      tugged.current = p.on;
      if (!p.on) {
        s.sew.fill(0);
        s.knots.forEach((k) => k.fill(0));
      }
      enter("pull");
    }
    s.roll = clamp(p.roll + (e.clientY - p.y) / (g.edge - g.rail));
    kick();
  };
  const onLayerUp = (e: PointerEvent<HTMLDivElement>) => {
    const p = pulling.current;
    const s = sim.current;
    if (p?.id !== e.pointerId) return;
    pulling.current = null;
    const lost = e.type === "pointercancel";
    if (!p.far) return;
    pulled.current = performance.now();
    const on = lost ? p.on : p.on ? s.roll > 0.75 : s.roll > 0.25;
    if (on === p.on) {
      // let go too soon: it falls back to where it was
      enter(on ? "lay" : "lift");
    } else if (on) layOn();
    else takeOff();
    begin();
    kick();
  };
  /** A press does it too. It waits for the click, or that click would land on whatever is there by then. */
  const pulled = useRef(-9999);
  const onLayerClick = () => {
    const s = sim.current;
    if (performance.now() - pulled.current < 400 || (s.phase !== "off" && s.phase !== "on" && s.phase !== "wait")) return;
    begin();
    if (s.phase === "on") takeOff();
    else layOn();
    kick();
  };
  const peek = (e: PointerEvent, on: boolean) => {
    if (e.pointerType !== "mouse" || reduce) return;
    sim.current.peekTo = Number(on);
    kick();
  };

  /** A pointer that brushes the layer plucks the threads it crosses and stirs the fringe. */
  const brushed = useRef({ x: 0, y: -1 });
  const onBrush = (e: PointerEvent<HTMLDivElement>) => {
    const s = sim.current;
    if (!g || reduce || e.pointerType !== "mouse" || (s.phase !== "on" && s.phase !== "run")) return;
    const r = e.currentTarget.getBoundingClientRect();
    const [x, y] = [e.clientX - r.left, e.clientY - r.top];
    const was = brushed.current;
    brushed.current = { x, y };
    if (was.y < 0) return;
    FOUR.forEach((i) => {
      const line = g.lane.thread[i];
      if ((was.y < line) !== (y < line) && x > g.lane.x0 && x < g.c(ERP) && s.clock - s.pluck[i].at > 90) s.pluck[i] = { x, at: s.clock };
    });
    if (y > g.edge - 10 && y < g.edge + g.hem + 30) {
      s.gust = clamp(s.gust + (x - was.x) * 0.5, -8, 8);
      s.gustX = x;
    }
    kick();
  };

  /* ── processes, systems, the button ────────────────────────── */
  const onLane = (i: number, e?: MouseEvent) => {
    const s = sim.current;
    if (reduce) {
      reveal(RUNS[i].stops);
      setCrossed([i]);
      setLook(-1);
      setSay(`${RUNS[i].name}, in one go.`);
      tellShown(box.current, 1);
      return;
    }
    // the cloth is still rolling out: it goes as soon as it lies
    if (s.phase === "lay" && s.all) s.next = i;
    if (s.phase !== "on" && s.phase !== "run") return;
    begin();
    // the thread twangs where it was pressed
    if (g && e?.detail) {
      const x = e.clientX - e.currentTarget.getBoundingClientRect().left;
      if (x > g.lane.x0 && x < g.c(ERP)) s.pluck[i] = { x, at: s.clock };
    }
    send(i);
    kick();
  };
  const closing = useRef(0);
  useEffect(() => () => window.clearTimeout(closing.current), []);
  const press = (k: number) => {
    const s = sim.current;
    setTab(k);
    if (reduce) {
      reveal(s.phase === "on" ? EIGHT : [k]);
      setCrossed([]);
      setLook(k);
      return;
    }
    // while something crosses or rolls, the drawers belong to it
    if (s.phase !== "on" && s.phase !== "off" && s.phase !== "wait") return;
    begin();
    stopLooking();
    if (s.phase === "on") EIGHT.forEach((n) => pull(n, LOOK_MS)); // one layer: open one and all eight open
    else pull(k, LOOK_MS);
    setLook(k);
    closing.current = window.setTimeout(() => setLook(-1), LOOK_MS);
    kick();
  };
  const onRow = (e: KeyboardEvent, k: number) => {
    const to = { ArrowRight: Math.min(7, k + 1), ArrowLeft: Math.max(0, k - 1), Home: 0, End: 7 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    cabs.current[to]?.focus({ preventScroll: true });
  };

  const waiting = phase === "wait" || (phase === "pull" && eight);
  const off = phase === "off" || phase === "lift" || waiting || (phase === "pull" && !tugged.current);
  const layerNext = waiting || (off && (auto || whose.done.length > 0));
  const pressed = useRef(-9999);
  const onMain = () => {
    // the second press of a double press is not a change of mind
    if (performance.now() - pressed.current < 450) return;
    pressed.current = performance.now();
    if (reduce) return still(off);
    begin();
    if (!off) takeOff();
    else if (layerNext) layOn();
    else doAll();
    kick();
  };

  /* ── words ─────────────────────────────────────────────────── */
  const { job, passed, done, queue, label } = whose;
  const at = crowdOf(done, job, passed);
  const people = headsIn(at);
  const begun = done.length + Number(passed > 0);
  // counted from the same lists as the people in the picture
  const first = eight ? "8 systems. 8 people." : begun ? `${jobs(begun)} ${heads(people)}` : off ? "No layer now." : crossed.length ? `${jobs(crossed.length)} ${heads(1)}` : "8 systems. 1 person.";
  const head = look >= 0 && g ? usage(look, !g.cab.card.names, !off) : "";
  const stop = job >= 0 ? RUNS[job].stops[passed] : ERP;
  const tagLabel = job >= 0 ? `${RUNS[job].job}, sample job. Next: ${ORDER[stop]}, ${systemName(stop).toLowerCase()}. Press Enter or the right arrow to carry it there.` : "The next sample job is on its way.";
  const here = passed ? RUNS[job].stops[passed - 1] : -1;
  const spoken = head || (off && here >= 0 ? `${ORDER[here]}. ${CHORES[CHORE[here]].tag} again. ${heads(people)}` : `${first} ${say}`);

  const button = g && (
    <button ref={main} type="button" onClick={onMain} onKeyDown={(e) => e.repeat && (e.key === "Enter" || e.key === " ") && e.preventDefault()} className="sewn shrink-0 whitespace-nowrap" style={{ width: g.button.w, height: 54, marginTop: g.button.gap, paddingInline: 8 }}>
      {!off ? "Take the layer off" : layerNext || reduce ? "Put the layer on" : "Do it for me"}
    </button>
  );

  return (
    <div ref={box} role="group" aria-label={ABOUT} data-phase={phase} data-passed={passed} data-people={eight ? 8 : off || begun ? people : 1} className="drawn select-none">
      {g && (
        <>
          <div className="flex items-center gap-5" style={{ height: g.head.h, marginBottom: g.head.gap }}>
            {head ? (
              <motion.p key={head} initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.2 }} className="min-w-0 flex-1 font-display font-bold" style={{ fontSize: g.row ? 27 : g.head.size - 1, lineHeight: g.row ? "28px" : "27px", textWrap: "balance" }}>
                {head}
              </motion.p>
            ) : (
              <p className="min-w-0 flex-1 font-display">
                <span className="block whitespace-nowrap font-bold" style={{ fontSize: g.head.size, lineHeight: `${g.head.line}px` }}>
                  <Count text={first} tell={faces} still={reduce || waiting} />
                </span>
                <span className="block font-medium" style={{ fontSize: g.row ? 18 : 16, lineHeight: g.row ? "23px" : "20px", color: "#c9cdf2" }}>
                  {say}
                </span>
              </p>
            )}
            {g.row && button}
          </div>

          <div className="relative isolate" style={{ height: g.H }} onPointerMove={onBrush} onPointerLeave={() => (brushed.current.y = -1)}>
            {/* eight cabinets */}
            {EIGHT.map((k) => (
              <button
                key={k}
                ref={(n) => (cabs.current[k] = n)}
                type="button"
                tabIndex={tab === k ? 0 : -1}
                aria-label={`${ORDER[k]}, ${systemName(k)}`}
                onClick={() => press(k)}
                onFocus={(e) => {
                  setTab(k);
                  if (e.currentTarget.matches(":focus-visible")) press(k);
                }}
                onKeyDown={(e) => onRow(e, k)}
                className="group absolute top-0 focus-visible:outline-none"
                style={{ zIndex: 1, left: g.hit.x(k), width: g.hit.w, height: g.H, touchAction: "pan-y" }}
              >
                <span className="absolute top-0" style={{ left: g.c(k) - g.cab.w / 2 - g.hit.x(k) }}>
                  <Cabinet k={k} g={g} part={part} />
                </span>
                <span aria-hidden className="absolute opacity-0 group-focus-visible:opacity-100" style={{ inset: `${g.cab.card.y - 2}px ${(g.hit.w - g.cab.w) / 2}px ${g.H - g.cab.foot}px`, boxShadow: `inset 0 0 0 3px ${DYE.deep}, 0 0 0 3px ${DYE.turmeric}` }} />
              </button>
            ))}

            {/* where the cloth will lie, down to the last name */}
            <span ref={stage} aria-hidden className="pointer-events-none absolute inset-x-0 top-0" style={{ height: g.cab.card.y + g.cab.card.h }} />

            {/* where to: light under the dashes, so it also shows between two cabinets */}
            <svg ref={part("goal")} aria-hidden className="pointer-events-none absolute inset-0 h-full w-full transition-opacity duration-200" style={{ zIndex: 2, opacity: 0 }} fill="none" stroke={DYE.deep} strokeWidth="2.5" strokeDasharray="7 5">
              <path ref={part("goalLine")} strokeOpacity=".65" />
              <g ref={part("goalBox")} transform={`translate(${g.walk.x1 - g.tag.w / 2} ${g.walk.y - g.tag.h / 2})`}>
                <path d={tagShape(g.tag.w, g.tag.h)} fill={DYE.cotton} fillOpacity=".35" stroke={DYE.cotton} strokeWidth="5" strokeDasharray="none" />
                <path d={tagShape(g.tag.w, g.tag.h)} />
              </g>
            </svg>

            {/* the four jobs, tucked along the front of the counters */}
            <div ref={part("front")} className="absolute inset-x-0 top-0" style={{ zIndex: 3, height: 0 }}>
              {RUNS.map((r, i) => (
                <button
                  key={r.name}
                  type="button"
                  data-job
                  tabIndex={off && !reduce ? 0 : -1}
                  aria-hidden={reduce || undefined}
                  aria-label={`${r.job}, sample job, ${done.includes(i) ? "done" : job === i ? "in hand" : queue.includes(i) ? "next in line" : "waiting"}`}
                  onClick={(e) => onJob(i, e)}
                  className={`group absolute focus-visible:outline-none ${reduce ? "pointer-events-none" : "cursor-pointer"}`}
                  style={{ left: g.front.x[i] - g.front.w[i] / 2, top: g.edge - 6, width: g.front.w[i], height: 44, touchAction: "pan-y" }}
                >
                  <JobTag i={i} g={g} how={done.includes(i) ? "done" : job === i ? "away" : queue.includes(i) ? "next" : "waits"} />
                </button>
              ))}
            </div>

            <Crowd g={g} part={part} more={more} />

            {FOUR.map((j) => (
              <span key={j} ref={part(`note${j}`)} aria-hidden className="pointer-events-none absolute left-0 top-0 whitespace-nowrap text-center font-display font-semibold" style={{ zIndex: 6, background: "#fffdf4", color: DYE.deep, fontSize: g.note.size, lineHeight: 1.06, padding: g.row ? "3px 8px 4px" : "2px 6px", boxShadow: "0 1px 0 rgb(18 22 74 / .35), 0 5px 9px -2px rgb(18 22 74 / .55)", visibility: "hidden" }}>
                <svg ref={part(`tail${j}`)} className="absolute left-1/2 top-full" width="12" height="8" style={{ marginLeft: -6, marginTop: -0.5 }}>
                  <path d="M0 0H12L6 8Z" fill="#fffdf4" />
                </svg>
                {CHORES[j].tag}
                <br />
                <span style={{ color: OBJ.string.twist, fontWeight: 700 }}>again</span>
              </span>
            ))}

            {/* the layer */}
            <div ref={part("body")} className="absolute inset-x-0 top-0" style={{ zIndex: 4, height: g.edge }}>
              <Body g={g} />
              {FOUR.map((j) => (
                <span key={j} aria-hidden className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2" style={{ left: g.patch.x[j], top: g.patch.y, width: g.patch.w - 4, height: g.patch.h - 4, border: `1.5px dashed ${DYE.deep}`, opacity: 0.4 }} />
              ))}
              {FOUR.map((j) => (
                <Patch key={j} j={j} g={g} refer={part(`patch${j}`)} stitch={part(`stitch${j}`)} />
              ))}
              <svg aria-hidden className="pointer-events-none absolute inset-0 h-full w-full overflow-visible" fill="none">
                {RUNS.map((r, i) => (
                  <g key={r.name}>
                    <path ref={part(`guide${i}`)} d={`M${g.lane.x0} ${g.lane.thread[i]}H${g.c(ERP)}`} stroke={DYE.deep} strokeOpacity=".34" strokeWidth="2" strokeDasharray="5 5" />
                    <path ref={part(`threadInk${i}`)} stroke={DYE.deep} strokeWidth={g.cord + 2.6} strokeLinecap="round" />
                    <path ref={part(`thread${i}`)} stroke={r.thread} strokeWidth={g.cord} strokeLinecap="round" />
                    <path ref={part(`twist${i}`)} stroke="#fff" strokeOpacity=".5" strokeWidth={g.cord * 0.55} strokeDasharray="1.8 4.6" />
                    <path ref={part(`wake${i}`)} stroke={DYE.turmeric} strokeWidth={g.row ? 3.2 : 2.2} strokeLinecap="round" visibility="hidden" />
                    {r.stops.map((k, n) => (
                      <g key={k} ref={part(`knot${i}-${n}`)}>
                        <Knot size={g.lane.knot} fill={r.thread} />
                      </g>
                    ))}
                  </g>
                ))}
              </svg>
              {RUNS.map((r, i) => (
                <button
                  key={r.name}
                  type="button"
                  data-lane
                  tabIndex={off ? -1 : 0}
                  aria-label={`${r.name}: ${r.job.toLowerCase()}`}
                  onClick={(e) => onLane(i, e)}
                  onPointerEnter={(e) => e.pointerType === "mouse" && setLane(i)}
                  onPointerLeave={() => setLane(-1)}
                  onFocus={(e) => e.currentTarget.matches(":focus-visible") && setLane(i)}
                  onBlur={() => setLane(-1)}
                  className="group absolute inset-x-0 cursor-pointer focus-visible:outline-none"
                  style={{ top: g.lane.y[i] - g.lane.h / 2, height: g.lane.h, touchAction: "pan-y" }}
                >
                  <span
                    className="absolute grid place-items-center whitespace-nowrap font-display font-semibold group-focus-visible:shadow-[0_0_0_2px_#ffc63d,0_0_0_5px_#12164a]"
                    style={{ left: g.lane.label.x, top: g.lane.h / 2 + g.lane.label.dy, height: g.lane.label.h, paddingInline: g.row ? 9 : 6, fontSize: g.lane.label.size, fontStretch: g.row ? "90%" : "86%", letterSpacing: 0, lineHeight: 1, background: r.thread, color: "#fff", borderRadius: 2, transform: `translateX(${lane === i || (phase === "run" && crossed.includes(i)) ? 3 : 0}px)`, transition: reduce ? "none" : "transform .16s" }}
                  >
                    {r.name}
                  </span>
                </button>
              ))}
            </div>
            <div ref={part("hem")} aria-hidden className="pointer-events-none absolute inset-x-0 origin-top" style={{ zIndex: 4, top: g.edge - 1, height: g.hem + 6 }}>
              <svg className="absolute inset-0 h-full w-full overflow-visible">
                <path d={hemShape(g)} transform="translate(0 7)" fill={DYE.deep} opacity=".4" />
                <path ref={part("fringe")} fill="none" stroke={DYE.turmeric} strokeWidth="2.4" strokeLinecap="round" />
              </svg>
              <div className="absolute inset-0" style={{ clipPath: `path("${hemShape(g)}")` }}>
                <Cloth motif="diamonds" cell={g.row ? 2 : 1.7} className="h-full" />
                <span className="absolute inset-0" style={{ background: "linear-gradient(rgb(255 255 255 / .28) 0 1.5px, rgb(18 22 74 / .34) 2px, transparent 9px)" }} />
              </div>
            </div>
            <div ref={part("roll")} aria-hidden className="pointer-events-none absolute left-0 top-0 origin-top" style={{ zIndex: 5, width: g.W, height: g.roll }}>
              <span className="absolute inset-x-0" style={{ top: "34%", height: "32%", borderRadius: 3, background: `linear-gradient(${OBJ.bead.light}, ${OBJ.bead.dark})` }} />
              <div className="absolute inset-y-0 overflow-hidden" style={{ insetInline: 6, borderRadius: 4, boxShadow: "0 9px 10px -2px rgb(18 22 74 / .55)" }}>
                <div ref={part("spin")}>
                  {[0, 1].map((n) => (
                    <div key={n} style={{ height: g.roll * 1.5 }}>
                      <Cloth motif="diamonds" cell={g.row ? 2.4 : 2} className="h-full" />
                    </div>
                  ))}
                </div>
                <span className="absolute inset-0" style={{ background: "linear-gradient(rgb(18 22 74 / .5), rgb(255 255 255 / .3) 28%, transparent 48%, rgb(18 22 74 / .72))" }} />
              </div>
            </div>
            {/* the rail that holds it, and its name: always there */}
            <div className="pointer-events-none absolute top-0" style={{ zIndex: 5, insetInline: g.lean - 3, height: g.rail, boxShadow: "0 3px 5px rgb(18 22 74 / .35)" }}>
              <Cloth motif="chevron" dyes={["lac", "turmeric"]} cell={g.row ? 2.4 : 2} feather={0.16} className="h-full" />
              <span className="absolute left-1/2 top-1/2 grid -translate-x-1/2 -translate-y-1/2 place-items-center whitespace-nowrap font-display font-bold" style={{ height: g.rail - 6, paddingInline: g.row ? 20 : 12, fontSize: g.title, lineHeight: 1, background: DYE.cotton, color: DYE.deep, boxShadow: `0 0 0 2px ${DYE.deep}` }}>
                SEL: one governed layer
              </span>
            </div>
            {/* pull it down or push it up; the button does the same */}
            <div
              aria-hidden
              onPointerDown={onLayerDown}
              onPointerMove={onLayerMove}
              onPointerUp={onLayerUp}
              onPointerCancel={onLayerUp}
              onClick={onLayerClick}
              onPointerEnter={(e) => peek(e, true)}
              onPointerLeave={(e) => peek(e, false)}
              className={`absolute inset-x-0 ${reduce ? "hidden" : "cursor-grab active:cursor-grabbing"}`}
              style={{ zIndex: 6, touchAction: off && ONE_WAY ? "pan-down" : "pan-y", ...(off ? { top: 0, height: g.rail + g.roll } : { top: g.edge + 1, height: g.cab.card.y - g.edge - 1 }) }}
            />

            {/* a chore on its way: the back of the note is the patch */}
            {FOUR.map((j) => (
              <Patch key={j} j={j} g={g} refer={part(`turn${j}`)} flying />
            ))}

            {/* the jobs that ride the layer */}
            {RUNS.map((r, i) => (
              <span key={r.name} ref={part(`slip${i}`)} aria-hidden className="pointer-events-none absolute left-0 top-0" style={{ zIndex: 7, width: g.slip.w[i], height: g.slip.h, visibility: "hidden" }}>
                <Paper w={g.slip.w[i]} h={g.slip.h} hole={g.slip.hole} size={g.slip.size} i={i} line />
              </span>
            ))}

            {/* a job that is through, on its way down into the ERP drawer */}
            {RUNS.map((r, i) => (
              <span key={r.name} ref={part(`fall${i}`)} aria-hidden className="pointer-events-none absolute left-0 top-0" style={{ zIndex: 8, width: g.tag.w, height: g.tag.h, visibility: "hidden" }}>
                <Paper w={g.tag.w} h={g.tag.h} hole={g.tag.hole} size={g.tag.size[i]} stretch={g.tag.stretch[i]} i={i} />
              </span>
            ))}

            {/* the job in hand */}
            <button
              ref={(n) => {
                (tagButton as { current: HTMLButtonElement | null }).current = n;
                part("tag")(n);
              }}
              type="button"
              aria-hidden={reduce || undefined}
              tabIndex={reduce ? -1 : 0}
              aria-label={tagLabel}
              onPointerDown={onDown}
              onPointerMove={onMove}
              onPointerUp={onUp}
              onPointerCancel={onCancel}
              onKeyDown={onKey}
              onClick={onTagClick}
              className={`absolute left-0 top-0 focus-visible:shadow-[0_0_0_3px_#12164a,0_0_0_6px_#fff] focus-visible:outline-none ${reduce ? "pointer-events-none" : "cursor-grab active:cursor-grabbing"}`}
              style={{ zIndex: 8, touchAction: "pan-y", width: g.tag.w, height: g.tag.h, marginLeft: -g.tag.w / 2, marginTop: -g.tag.h / 2, visibility: "hidden" }}
            >
              <Paper w={g.tag.w} h={g.tag.h} hole={g.tag.hole} size={g.tag.size[label]} stretch={g.tag.stretch[label]} i={label} />
            </button>
          </div>

          {!g.row && button}
          <p className="sr-only" aria-live="polite">
            {spoken}
          </p>
        </>
      )}
    </div>
  );
}

/**
 * The first line. While people come and go it counts them one by one; only these few letters are drawn again for that.
 * Every other time the number gives a small jump when it changes.
 */
function Count({ text, tell, still }: { text: string; tell: { current: (n: number) => void }; still: boolean }) {
  const [n, setN] = useState(0); // 0: nobody is moving, and the line is right as it is
  tell.current = setN;
  const words = n ? text.replace(/\d+ (people|person)\./, heads(n)) : text;
  return (
    <>
      {words.split(/(\d+)/).map((word, m) =>
        m % 2 ? (
          <motion.span key={`${m}${word}`} initial={still || n > 1 ? false : { scale: 1.4 }} animate={{ scale: 1 }} transition={{ duration: 0.22, ease: "easeOut" }} className="inline-block origin-bottom">
            {word}
          </motion.span>
        ) : (
          word
        )
      )}
    </>
  );
}

/** A finger that goes up still scrolls the page; one that goes down pulls the cloth. */
const ONE_WAY = typeof CSS !== "undefined" && CSS.supports("touch-action", "pan-down");

/** Where the job in hand is: on its way up from the front, over the bare tops, or going to the start of its thread. */
function tagAt(s: Sim, g: Geo, rise: number): [number, number] {
  const { walk, slip, front } = g;
  const up = easeOut(s.slide);
  const x = lerp(front.x[s.job], lerp(walk.x0, walk.x1, s.x) + shove(s, g) * (1 - rise), up);
  // it goes up first and across after, so it hardly touches the names
  return [lerp(x, slip.from + slip.w[s.job] / 2, rise ** 2.2), lerp(lerp(front.y, walk.y + s.y * walk.amp, up), g.lane.thread[s.job], rise)];
}

/** One glide, no stops: 0..1 of the way after `u` of the time. */
function way(u: number) {
  const v = clamp(u);
  return v * 0.6 + easeInOut(v) * 0.25 + easeOut(v) * 0.15;
}

const tagShape = (w: number, h: number) => {
  const cut = h * 0.17;
  return `M${cut} 0H${w}V${h}H${cut}L0 ${h - cut}V${cut}Z`;
};

/** A luggage label. The string goes through the hole. */
function Paper({ w, h, hole, size, i, line, stretch = 86 }: { w: number; h: number; hole: number; size: number; i: number; line?: boolean; stretch?: number }) {
  return (
    <>
      <svg className="absolute inset-0 overflow-visible" width={w} height={h} aria-hidden>
        <path d={tagShape(w, h)} transform="translate(2 4)" fill="rgb(18 22 74 / .5)" />
        <path d={tagShape(w, h)} fill={DYE.turmeric} stroke={DYE.deep} strokeWidth="1.5" strokeLinejoin="round" />
        <circle cx={hole} cy={h / 2} r={hole * 0.42} fill={DYE.deep} stroke={RUNS[i].thread} strokeWidth="2.6" />
      </svg>
      <span className={`absolute inset-0 flex whitespace-nowrap ${line ? "items-center gap-[5px]" : "flex-col items-start justify-center"}`} style={{ paddingLeft: hole * 1.4 + 5, color: DYE.deep }}>
        <span className="font-display font-medium" style={{ fontSize: 14, lineHeight: 1.05, letterSpacing: 0, fontStretch: line ? "86%" : "100%" }}>
          Sample
        </span>
        <span className="font-display font-bold" style={{ fontSize: size, lineHeight: 1.08, letterSpacing: 0, fontStretch: `${stretch}%` }}>
          {RUNS[i].job}
        </span>
      </span>
    </>
  );
}

/** The same label, small, on the front of the counters. It leaves an empty place, and comes back dyed in the colour of its thread. */
function JobTag({ i, g, how }: { i: number; g: Geo; how: "waits" | "next" | "away" | "done" }) {
  const { w, h, y, size, stretch } = g.front;
  const shape = tagShape(w[i], h);
  return (
    <span aria-hidden className="absolute left-0 w-full transition-transform duration-150 group-hover:-translate-y-[1px]" style={{ top: y - h / 2 - g.edge + 6, height: h }}>
      {/* pressed while another one is on its way: it stands up out of the row until its turn comes */}
      <span className="absolute inset-0 transition-transform duration-150" style={{ transform: `translateY(${how === "next" ? (g.row ? -7 : -5) : 0}px) rotate(${g.row ? LEAN[i] * (how === "next" ? 3 : 1) : 0}deg)` }}>
        <svg className="absolute inset-0 overflow-visible" width={w[i]} height={h}>
          {how === "away" ? (
            <path d={shape} fill={DYE.deep} fillOpacity=".16" stroke={DYE.deep} strokeWidth="2" strokeDasharray="5 4" />
          ) : (
            <>
              <path d={shape} transform="translate(2 4)" fill={DYE.deep} opacity=".5" />
              <path d={shape} fill={how === "done" ? RUNS[i].thread : DYE.turmeric} stroke={how === "done" || how === "next" ? DYE.cotton : DYE.deep} strokeWidth={how === "next" ? 2.5 : 1.5} strokeLinejoin="round" />
              {g.row && (how === "done" ? <path d={`M9 ${h / 2}l4 4.5 8 -9`} fill="none" stroke={DYE.turmeric} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" /> : <circle cx="13" cy={h / 2} r="4.4" fill={DYE.deep} stroke={RUNS[i].thread} strokeWidth="2.6" />)}
            </>
          )}
          <path d={shape} fill="none" stroke="#fff" strokeWidth="3" className="opacity-0 group-focus-visible:opacity-100" />
        </svg>
        {how !== "away" && (
          <span className="absolute inset-0 flex items-center whitespace-nowrap font-display font-bold" style={{ paddingLeft: g.row ? 26 : 2, justifyContent: g.row ? "flex-start" : "center", fontSize: size, lineHeight: 1, letterSpacing: g.W < 330 ? "-.4px" : 0, fontStretch: `${stretch}%`, color: how === "done" ? "#fff" : DYE.deep }}>
            {RUNS[i].job}
          </span>
        )}
      </span>
    </span>
  );
}

/** What the layer does once. */
function Patch({ j, g, refer, stitch, flying }: { j: number; g: Geo; refer: (n: HTMLElement | null) => void; stitch?: (n: HTMLElement | null) => void; flying?: boolean }) {
  return (
    <span ref={refer} aria-hidden={flying} className="pointer-events-none absolute grid place-items-center whitespace-nowrap font-display font-semibold" style={{ zIndex: flying ? 7 : undefined, visibility: flying ? "hidden" : undefined, transform: flying ? "translate(-50%,-50%)" : undefined, left: g.patch.x[j], top: g.patch.y, width: g.patch.w, height: g.patch.h, fontSize: g.patch.size, fontStretch: g.row ? "100%" : "82%", letterSpacing: 0, background: DYE.indigo, color: DYE.cotton, borderRadius: 2 }}>
      {!flying && <span ref={stitch} aria-hidden className="absolute" style={{ inset: g.row ? 3 : 2, border: `1.5px dashed ${DYE.turmeric}`, opacity: 0.85 }} />}
      {CHORES[j].patch}
    </span>
  );
}

/** A stitched diamond where a process uses a system. */
function Knot({ size, fill }: { size: number; fill: string }) {
  const d = (r: number) => `M0 ${-r}L${r} 0 0 ${r} ${-r} 0Z`;
  return (
    <>
      <path d={d(size + 3)} fill={DYE.cotton} />
      <path d={d(size)} fill={fill} />
      <path d={d(size * 0.42)} fill={DYE.turmeric} />
    </>
  );
}

/** Plain cotton, lying on eight steel tops: it sinks a little into every gap. */
function Body({ g }: { g: Geo }) {
  const ref = useCanvas((canvas) => {
    const { ctx, width, height } = fit(canvas);
    if (!ctx) return;
    const random = rng(5);
    ctx.fillStyle = "#fffaf0";
    ctx.fillRect(0, 0, width, height);
    for (let x = 0; x < width; x += 2) {
      ctx.fillStyle = `rgba(120,92,40,${(0.02 + random() * 0.07).toFixed(3)})`;
      ctx.fillRect(x, 0, 0.9, height);
    }
    for (let y = 0; y < height; y += 2) {
      ctx.fillStyle = `rgba(120,92,40,${(0.02 + random() * 0.07).toFixed(3)})`;
      ctx.fillRect(0, y, width, 0.9);
    }
    const w = g.pitch * 0.44;
    for (let k = 1; k < 8; k++) {
      const x = k * g.pitch;
      const fold = ctx.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
      fold.addColorStop(0, "rgba(27,33,96,0)");
      fold.addColorStop(0.42, "rgba(60,48,40,.08)");
      fold.addColorStop(0.5, "rgba(60,48,60,.2)");
      fold.addColorStop(0.56, "rgba(255,255,255,.7)");
      fold.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = fold;
      ctx.fillRect(x - w / 2, 0, w, height);
    }
    const depth = ctx.createLinearGradient(0, g.rail, 0, height);
    depth.addColorStop(0, "rgba(60,48,60,.2)");
    depth.addColorStop(0.1, "rgba(60,48,60,.03)");
    depth.addColorStop(0.9, "rgba(255,255,255,.15)");
    depth.addColorStop(1, "rgba(60,48,60,.1)");
    ctx.fillStyle = depth;
    ctx.fillRect(0, 0, width, height);
    // two rows of coloured weft along the front, before the border
    ctx.fillStyle = DYE.lac;
    ctx.fillRect(0, height - 5, width, 2);
    ctx.fillStyle = DYE.turmeric;
    ctx.fillRect(0, height - 3, width, 3);
  });
  return <canvas ref={ref} aria-hidden className="pointer-events-none absolute inset-0 h-full w-full" style={{ clipPath: `polygon(${g.lean}px 0, calc(100% - ${g.lean}px) 0, 100% 100%, 0 100%)` }} />;
}
