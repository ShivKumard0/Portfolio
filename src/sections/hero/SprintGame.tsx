import {
  startTransition, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState,
  type FocusEvent as RFocusEvent, type ReactNode, type KeyboardEvent as RKeyboardEvent, type PointerEvent as RPointerEvent,
} from "react";
import {
  AnimatePresence, animate, motion, motionValue, useAnimationControls, useMotionValue, useReducedMotion, useSpring, useTransform,
  type MotionValue,
} from "framer-motion";
import { howIThink } from "../../data/content";
import { lastScroll } from "../../ui/scroll/page";
import { glideIntoView, readRoom } from "../../ui/stage/stage";
import { whenResting } from "../cases/rest";
import { Bench, Fire, Flag, Sign, turnTime, type Leap } from "./SprintGameBench";
import { Brick, Forecast, PaperBrick } from "./SprintGameBrick";
import { CAST_CSS, CastMember, Paints } from "./SprintGameCast";
import {
  CAPACITY, CARD, CARDS, CAST, CROWD, LOOM, OBJ, bugsOf, cupsOf, joyOf, joyWords, judge, moodOf, ownsOne, usedBy, type CardId, type Who,
} from "./SprintGameData";
import { measure, spotFor, traySpot, type Layout } from "./SprintGameLayout";
import { Phone, PhoneArm, type Inks } from "./SprintGamePhone";
import { HOLD_UP, friendFrom, perch, type Start } from "./SprintGameShare";
import { Bell, Bugs, Cups, Desk, LongArm, NameCards, Tray, shoulder } from "./SprintGameTable";
import { FriendSlip, LandedPlane, PaperPlane, PushButton, VerdictCard } from "./SprintGameVerdict";

/** wait: not seen yet. arrive: they take their seats. play. ship: the users are being counted. done. */
type Phase = "wait" | "arrive" | "play" | "ship" | "done";
type Say = { who: Who; text: string; key: number; hop: boolean };
/** Place, tilt and opacity of a brick, and how far its face is lifted off that place. */
type Handle = Record<"x" | "y" | "r" | "o" | "lift", MotionValue<number>>;
/** The four points beside the board, by index. */
export type Moment = 0 | 1 | 2 | 3;

const PLEA = "Checkout still crashes, by the way.";
const NAG = "One tiny thing.";
const SPRING = { type: "spring", stiffness: 420, damping: 30, mass: 0.9 } as const;
const HOVER_IN = 120;
const HOVER_OUT = 150;
const TOUCH_SHOW = 320;
/** A finger that rests this long is on the brick. Before that it may be on its way to scroll the page. */
const TOUCH_IN = 80;
/** The first paper brick a finger brings up stays longer: it is the first time anyone sees one. */
const FIRST_SHOW = 560;
/** A second tap this soon on the brick that just went in belongs to the first. */
const TWICE = 400;
/** The second half of a double click that took a brick out: this soon, and this near. */
const AGAIN = { ms: 550, px: 24 };
/** Ship it pressed twice by a quick hand is still one press, and one press too many is not yet Play again. */
const SHIP_TWICE = 500;
/** Looping details run on this long after the last move, then finish the turn they are in. */
const AWAKE = 2300;
/** How far a brick stands off the table until they have all sat down, px. */
const LOOSE = -8;
/** Nobody has touched anything for this long, ms: somebody at the table tries his luck. */
const QUIET = 3000;
/** Places the first paper brick covers. */
const PLACE = 5;

const plain = (id: CardId) => CARD[id].title.replace(/\.$/, "");
const tooMany = (id: CardId, sprint: CardId[], time: number) => {
  const total = usedBy(sprint) + CARD[id].cost;
  return [`That makes ${total}. We have 8.`, "Bricks don't do overtime.", `Still ${total}. I counted twice.`][time % 3];
};
const fits = (id: CardId, sprint: CardId[]) => usedBy(sprint) + CARD[id].cost <= CAPACITY;

/** As far as a brick gets that does not fit: the edge of the tray. */
const lipOf = (id: CardId, sprint: CardId[], L: Layout) => ({
  x: Math.min(traySpot(usedBy(sprint), L).x, L.tray.x + L.tray.w - CARD[id].cost * L.u),
  y: L.tray.y - L.full * 0.6,
});

/** Where a hand takes hold of a brick: its upper edge, as near to the shoulder as the brick goes. No word is under it. */
const gripOf = (id: CardId, L: Layout) => ({
  x: Math.max(L.u * 0.6, Math.min((CARD[id].cost - 0.6) * L.u, shoulder(CARD[id].who, L).x + 8 - L.home[id].x)),
  y: L.stud + L.top * 0.6,
});
/** An arm that is not reaching yet, or not any more. */
const seatOf = (id: CardId, L: Layout) => ({ x: shoulder(CARD[id].who, L).x + 6, y: L.tableTop + 8 });
/** Above everybody's hair, or cap, in the units of the drawings. */
const CROWN: Record<Who, number> = { ceo: 10, sales: 5, brand: -8, eng: 0, user: 7 };
/** The stalk of her cap: from the middle of her place, and its top. What others say goes over it with some air. */
const STALK = { x: 6, y: -8.5 };

export default function SprintGame({ onMoment }: { onMoment?: (point: Moment) => void }) {
  const reduce = !!useReducedMotion();
  const root = useRef<HTMLDivElement>(null);
  const [L, setL] = useState<Layout | null>(null);
  const [phase, setPhaseState] = useState<Phase>(reduce ? "play" : "wait");
  const [sprint, setSprintState] = useState<CardId[]>([]);
  const [tried, setTriedState] = useState<CardId | null>(null);
  const [sulking, setSulking] = useState<Who[]>([]);
  const [say, setSay] = useState<Say | null>(reduce ? { who: "user", text: PLEA, key: 0, hop: false } : null);
  const [held, setHeld] = useState<CardId | null>(null);
  const [over, setOver] = useState(false);
  const [live, setLive] = useState("");
  const [landed, setLanded] = useState(0);
  const [card, setCard] = useState(false);
  /** The brick somebody's arm is on. */
  const [arm, setArm] = useState<CardId | null>(null);
  /** He has put his number on it. It stays there. */
  const [first, setFirst] = useState(reduce);
  const [knock, setKnock] = useState<CardId | null>(null);
  /** On their way in or out of the tray, carried above everything else. */
  const [flying, setFlying] = useState<CardId[]>([]);
  /** In the tray, pressed home, and so in the product. */
  const [built, setBuilt] = useState<CardId[]>([]);
  /** Deals, counted by the bell. */
  const [rung, setRung] = useState(0);
  const [party, setParty] = useState(false);
  const [bounce, setBounce] = useState(0);
  const [flash, setFlash] = useState<string | null>(null);
  const [friend] = useState(() => friendFrom(window.location.search));
  const [slip, setSlip] = useState(false);
  const [flight, setFlight] = useState<Start | null>(null);

  // Handlers and timers read the latest of these without waiting for a render.
  const now = useRef({ phase, sprint, tried, L, held });
  now.current.L = L;
  const laidOut = useRef<Layout | null>(null);
  const seen = useRef(false);
  const refusals = useRef(0);
  const sayKey = useRef(0);
  /** Bricks moving on their own course, which nothing else may steer. */
  const busy = useRef(new Set<CardId>());
  const table = useAnimationControls();

  const setPhase = useCallback((p: Phase) => {
    now.current.phase = p;
    setPhaseState(p);
  }, []);
  const setSprint = useCallback((s: CardId[]) => {
    now.current.sprint = s;
    setSprintState(s);
  }, []);
  const setTried = useCallback((id: CardId | null) => {
    now.current.tried = id;
    setTriedState(id);
  }, []);
  const hold = useCallback((id: CardId | null) => {
    now.current.held = id;
    setHeld(id);
  }, []);
  const saying = useRef("");
  const speak = useCallback((who: Who, text: string, hop = true) => {
    saying.current = text;
    setSay({ who, text, hop, key: ++sayKey.current });
  }, []);

  const [bricks] = useState(
    () =>
      Object.fromEntries(
        CARDS.map((c) => [c.id, { x: motionValue(0), y: motionValue(0), r: motionValue(0), o: motionValue(0), lift: motionValue(0) }]),
      ) as Record<CardId, Handle>,
  );
  const [leaps] = useState<Leap[]>(() => Array.from({ length: CROWD }, () => ({ x: motionValue(0), y: motionValue(0) })));

  // Everyone at the table watches the same point.
  const lookX = useMotionValue(300);
  const lookY = useMotionValue(400);
  const gaze = { stiffness: 220, damping: 28, restDelta: 0.5, restSpeed: 4 };
  const gx = useSpring(lookX, gaze);
  const gy = useSpring(lookY, gaze);
  const lookLock = useRef(0);
  const look = useCallback((x: number, y: number) => {
    if (performance.now() < lookLock.current) return;
    lookX.set(x);
    lookY.set(y);
  }, [lookX, lookY]);
  /** Nobody takes their eyes off the plane while it is in the air. */
  const follows = useCallback((x: number, y: number) => {
    lookLock.current = 0;
    look(x, y);
    lookLock.current = performance.now() + 250;
  }, [look]);
  const flown = useCallback(() => setFlight(null), []);

  const armX = useMotionValue(0);
  const armY = useMotionValue(0);
  // The phone, lifted and shaken by the user who holds it.
  const phoneY = useMotionValue(0);
  const phoneTurn = useMotionValue(0);

  // ── Timers ───────────────────────────────────────────────
  const timers = useRef(new Set<number>());
  const later = useCallback((ms: number, fn: () => void) => {
    const t = window.setTimeout(() => {
      timers.current.delete(t);
      fn();
    }, ms);
    timers.current.add(t);
  }, []);
  const clearTimers = useCallback(() => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current.clear();
  }, []);

  // ── Blinks, waves, tears and flames stop soon after the last move ──
  const asleep = useRef<Animation[]>([]);
  /** One last try by whoever has nothing in the sprint, when the table has been quiet for a while. Once a visit. */
  const squeeze = useRef(() => {});
  const squeezed = useRef(false);
  const quiet = useRef(0);
  const sleepTimer = useRef(0);
  const sleep = useCallback(() => {
    window.clearTimeout(sleepTimer.current);
    const loops = root.current?.getAnimations?.({ subtree: true }).filter((a) => a.effect?.getTiming().iterations === Infinity) ?? [];
    loops.forEach((a) => {
      const t = a.effect!.getComputedTiming();
      const turn = t.currentIteration ?? 0;
      const name = (a as CSSAnimation).animationName;
      // A blink is over in a moment; the rest of its turn shows nothing. The others end where they started,
      // which for a flame is every second turn.
      const enough = name === "sgBlink" && turn && (t.progress ?? 0) < 0.93;
      a.effect!.updateTiming({ iterations: enough ? turn : turn + (name === "sgFlame" ? 2 - (turn % 2) : 1) });
    });
    asleep.current = [...asleep.current.filter((a) => a.playState !== "idle"), ...loops];
  }, []);
  const wake = useCallback(() => {
    if (asleep.current.length) {
      asleep.current.forEach((a) => {
        if (a.playState === "idle") return;
        a.effect?.updateTiming({ iterations: Infinity });
        if (a.playState !== "running") a.play();
      });
      asleep.current = [];
    }
    window.clearTimeout(sleepTimer.current);
    sleepTimer.current = window.setTimeout(sleep, AWAKE);
    window.clearTimeout(quiet.current);
    if (!squeezed.current) quiet.current = window.setTimeout(() => squeeze.current(), QUIET);
  }, [sleep]);
  useEffect(wake, [wake, say, phase, sprint, tried]);

  useEffect(
    () => () => {
      clearTimers();
      window.clearTimeout(sleepTimer.current);
      window.clearTimeout(quiet.current);
    },
    [clearTimers],
  );

  // ── The four points beside the board ─────────────────────
  const lit = useRef(new Set<Moment>());
  const flashTimer = useRef(0);
  const moment = useCallback(
    (point: Moment, delay = 60) => {
      if (lit.current.has(point)) return;
      lit.current.add(point);
      window.setTimeout(() => {
        onMoment?.(point);
        // The points are further down a narrow page, so the board says which one it was. A new one takes the
        // place of the last at once, or it would be read as the name of the next move.
        if (window.matchMedia("(min-width: 1024px)").matches) return;
        setFlash(howIThink[point].title);
        window.clearTimeout(flashTimer.current);
        flashTimer.current = window.setTimeout(() => setFlash(null), 1800);
      }, delay);
    },
    [onMoment],
  );

  // ── Bricks always travel to wherever the state says they live ──
  const settle = useCallback(
    (id: CardId, delay = 0) => {
      const { L: lay, sprint: s } = now.current;
      if (!lay) return;
      const b = bricks[id];
      const to = spotFor(id, s, lay);
      if (reduce) {
        const moved = b.x.get() !== to.x || b.y.get() !== to.y;
        (["x", "y", "r"] as const).forEach((k) => b[k].set(to[k]));
        if (moved) b.o.set(0);
        animate(b.o, 1, { duration: 0.15 });
        return;
      }
      (["x", "y", "r"] as const).forEach((k) => animate(b[k], to[k], { ...SPRING, delay }));
      animate(b.o, 1, { duration: 0.2, delay });
    },
    [bricks, reduce],
  );

  /** The brick is down. Two points never light from one brick: the other has its own moment later. */
  const land = useCallback(
    (id: CardId) => {
      busy.current.delete(id);
      setFlying((list) => list.filter((x) => x !== id));
      const s = now.current.sprint;
      if (!s.includes(id)) return;
      setBuilt((list) => (list.includes(id) ? list : [...list, id]));
      if (id === "sales") setRung((n) => n + 1);
      if (id === "checkout" && !lit.current.has(0)) moment(0, 0);
      else if (usedBy(s) === CAPACITY) moment(1, 0);
    },
    [moment],
  );

  /** Carried over the pile, set down, pressed home. */
  const landings = useRef<Partial<Record<CardId, number>>>({});
  const travel = useCallback(
    (id: CardId) => {
      const { L: lay, sprint: s } = now.current;
      if (!lay) return;
      const down = (ms: number) => {
        window.clearTimeout(landings.current[id]);
        landings.current[id] = window.setTimeout(() => land(id), ms);
      };
      if (reduce) {
        settle(id);
        return down(350);
      }
      const b = bricks[id];
      const to = spotFor(id, s, lay);
      const far = Math.hypot(to.x - b.x.get(), to.y - b.y.get());
      const time = Math.min(0.42, 0.14 + far / 1100);
      const all = time + 0.18;
      (["x", "y", "r"] as const).forEach((k) => animate(b[k], to[k], { duration: time, ease: [0.4, 0, 0.25, 1] }));
      animate(b.o, 1, { duration: 0.1 });
      animate(b.lift, [b.lift.get(), -Math.min(34, 6 + far * 0.12), 0, 3, 0], {
        duration: all,
        times: [0, (time * 0.42) / all, time / all, (time + 0.06) / all, 1],
        ease: ["easeOut", "easeIn", "easeOut", "easeOut"],
      });
      down(time * 1000);
    },
    [bricks, land, reduce, settle],
  );
  const carry = useCallback((id: CardId) => {
    busy.current.add(id);
    setFlying((list) => (list.includes(id) ? list : [...list, id]));
  }, []);

  const place = useCallback(
    (id: CardId, lay: Layout) => {
      const b = bricks[id];
      const to = spotFor(id, now.current.sprint, lay);
      (["x", "y", "r"] as const).forEach((k) => {
        b[k].stop();
        b[k].set(to[k]);
      });
    },
    [bricks],
  );

  const stand = useCallback(
    (i: number, on: boolean, lay: Layout) => {
      const c = lay.crowd[i];
      leaps[i].x.stop();
      leaps[i].y.stop();
      leaps[i].x.set(on ? c.toX - c.x : 0);
      leaps[i].y.set(on ? c.toY - c.y : 0);
    },
    [leaps],
  );

  /** The slip for a friend comes up, and whoever is still on the bench comes up with it. */
  const slipUp = useRef(false);
  const raise = useCallback(
    (how: "rise" | "set") => {
      const { L: lay, sprint: s } = now.current;
      if (!lay) return;
      slipUp.current = true;
      setSlip(true);
      for (let i = joyOf(s) / 5; i < CROWD; i++) {
        const to = perch(i, lay, !!friend);
        const { x, y } = leaps[i];
        if (how === "set") {
          x.stop();
          y.stop();
          x.set(to.x);
          y.set(to.y);
          continue;
        }
        animate(x, to.x, { duration: 0.28, ease: "easeOut" });
        animate(y, [y.get(), to.y - 1.5, to.y + 2, to.y], HOLD_UP);
      }
    },
    [friend, leaps],
  );

  // ── Arrival: they sit down, and the CEO goes first ───────
  /** The CEO's push: not yet, under way, or over and never again. */
  const push = useRef<"no" | "on" | "over">("no");
  const seated = useRef(0);
  const stageSeen = useRef(false);
  /** The user holds the crash up once more, and the brick that would fix it hops. Any press puts an end to it. */
  const invited = useRef<(() => void) | null>(null);
  const invite = useCallback(() => {
    const b = bricks.checkout;
    const runs = [
      animate(phoneY, [0, -8, -8, 0], { duration: 0.56, times: [0, 0.25, 0.75, 1], ease: "easeInOut" }),
      animate(phoneTurn, [0, 2, -2, 2, -2, 2, -2, 0], { duration: 0.42, delay: 0.1, ease: "easeInOut" }),
      animate(b.lift, [0, -6, 0, -6, 0], { duration: 0.52, delay: 0.56, ease: ["easeOut", "easeIn", "easeOut", "easeIn"] }),
    ];
    invited.current = () => {
      invited.current = null;
      runs.forEach((r) => r.stop());
      [phoneY, phoneTurn, b.lift].forEach((v) => animate(v, 0, { duration: 0.12 }));
    };
    later(1100, () => (invited.current = null));
  }, [bricks, later, phoneTurn, phoneY]);

  const endArrival = useCallback(() => {
    if (now.current.phase !== "arrive") return;
    clearTimers();
    setPhase("play");
    const { L: lay } = now.current;
    if (push.current === "on") {
      setTried(null);
      settle("ceo");
      if (lay) {
        const seat = seatOf("ceo", lay);
        animate(armX, seat.x, { duration: 0.15 });
        animate(armY, seat.y, { duration: 0.15 });
      }
      window.setTimeout(() => setArm(null), 150);
    }
    push.current = "over";
    setFirst(true);
    // Whoever cut him short did it for her.
    if (saying.current !== PLEA) speak("user", PLEA, false);
  }, [armX, armY, clearTimers, setPhase, setTried, settle, speak]);

  const arrive = useCallback(() => {
    const lay = now.current.L;
    if (!lay || now.current.phase !== "wait") return;
    setPhase("arrive");
    seated.current = performance.now() + 950;
    look(lay.W * 0.45, lay.tableTop + 90);
    // They have been lying there all along, a little loose. Now each is pressed home.
    lay.order.forEach((id, i) => animate(bricks[id].lift, [LOOSE, 3, 0], { duration: 0.34, times: [0, 0.6, 1], delay: 0.1 + i * 0.05 }));
    // The CEO waits until his push can be seen. She does not.
    later(950, () => !stageSeen.current && speak("user", PLEA));
  }, [bricks, later, look, setPhase, speak]);

  /** They rise when the page rests, not while it runs past. */
  const waiting = useRef(() => {});
  const enter = useCallback((here: boolean) => {
    waiting.current();
    waiting.current = here && now.current.L && now.current.phase === "wait" ? whenResting(arrive) : () => {};
  }, [arrive]);

  const pushIn = useCallback(() => {
    const lay = now.current.L;
    if (!lay || push.current !== "no" || now.current.phase !== "arrive") return;
    push.current = "on";
    clearTimers();
    const b = bricks.ceo;
    const grip = gripOf("ceo", lay), seat = seatOf("ceo", lay);
    const home = lay.home.ceo;
    const to = { x: lay.tray.x + 5.5, y: lay.tray.y - lay.full * 0.82 };
    // He pushes the brick, so the arm and the brick share one curve.
    const slide = (x: number, y: number, r: number, duration: number) => {
      const how = { duration, ease: [0.5, 0, 0.2, 1] as [number, number, number, number] };
      animate(b.x, x, how);
      animate(b.y, y, how);
      animate(b.r, r, how);
      animate(armX, x + grip.x, how);
      animate(armY, y + grip.y, how);
      look(x + grip.x, y + grip.y);
    };
    speak("ceo", "Mine first. It's urgent.");
    armX.set(seat.x);
    armY.set(seat.y);
    setArm("ceo");
    animate(armX, home.x + grip.x, { duration: 0.22, ease: "easeOut" });
    animate(armY, home.y + grip.y, { duration: 0.22, ease: "easeOut" });
    later(240, () => {
      setFirst(true);
      slide(to.x, to.y, 0, 0.36);
    });
    later(550, () => setTried("ceo"));
    // The number is down by 740. It stays down long enough to be read.
    later(1420, () => {
      setTried(null);
      slide(home.x, home.y, home.r, 0.3);
    });
    later(1730, () => {
      animate(armX, seat.x, { duration: 0.16, ease: "easeIn" });
      animate(armY, seat.y, { duration: 0.16, ease: "easeIn" });
    });
    later(1890, () => setArm(null));
    later(1990, () => {
      push.current = "over";
      setPhase("play");
      speak("user", PLEA);
      invite();
    });
  }, [armX, armY, bricks, clearTimers, invite, later, look, setPhase, setTried, speak]);

  // ── Size and visibility ──────────────────────────────────
  useLayoutEffect(() => {
    const el = root.current!;
    const read = (soon = false) => {
      const [w, h] = [el.clientWidth, el.clientHeight];
      const put = () => setL((prev) => (prev && prev.W === w && prev.H === h ? prev : measure(w, h)));
      // Built ahead, out of sight, it is made in small pieces, so the page does not stop for it. In sight it is there at once.
      if (!soon && !laidOut.current && el.getBoundingClientRect().top > window.innerHeight) startTransition(put);
      else put();
    };
    read();
    const ro = new ResizeObserver(() => read());
    ro.observe(el);
    const io = new IntersectionObserver(
      ([e]) => {
        seen.current = e.intersectionRatio >= 0.15;
        // In the window before it was laid out, as after a jump: not in small pieces any more.
        if (e.isIntersecting && !laidOut.current) read(true);
        enter(seen.current);
        if (e.isIntersecting) wake();
        else sleep();
      },
      { threshold: [0, 0.15] },
    );
    io.observe(el);
    return () => {
      ro.disconnect();
      io.disconnect();
      enter(false);
    };
  }, [enter, sleep, wake]);

  useLayoutEffect(() => {
    if (!L || laidOut.current === L) return;
    const first = !laidOut.current;
    laidOut.current = L;
    // Jump on a resize: gliding in from the old, wider layout would scroll the page sideways.
    if (!first && push.current === "on") endArrival();
    CARDS.forEach((c) => {
      if (now.current.held === c.id) return;
      place(c.id, L);
      // Once it has shipped, what was left out stays off the table.
      const gone = (now.current.phase === "ship" || now.current.phase === "done") && !now.current.sprint.includes(c.id);
      bricks[c.id].o.stop();
      bricks[c.id].o.set(gone ? 0 : 1);
      if (now.current.phase === "wait") bricks[c.id].lift.set(LOOSE);
    });
    const up = now.current.phase === "done" ? joyOf(now.current.sprint) / 5 : 0;
    leaps.forEach((_, i) => stand(i, i < up, L));
    if (slipUp.current) raise("set");
    // It came into the window while it was still being made.
    if (first) enter(seen.current);
  }, [L, enter, bricks, endArrival, leaps, place, raise, stand]);

  // He goes once his brick, the tray and the whole number are on screen and the page has come to rest.
  const stage = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!L || reduce) return;
    let t = 0;
    const ready = (ms: number) => {
      const at = window.scrollY;
      window.clearTimeout(t);
      t = window.setTimeout(() => {
        if (push.current !== "no" || now.current.phase === "play") return;
        if (Math.abs(window.scrollY - at) > 3) return ready(250);
        const early = now.current.phase === "wait" ? 100 : seated.current - performance.now();
        if (early > 0) return ready(early);
        pushIn();
      }, ms);
    };
    const io = new IntersectionObserver(
      ([e]) => {
        stageSeen.current = e.intersectionRatio >= 0.98;
        window.clearTimeout(t);
        if (stageSeen.current) ready(300);
      },
      { threshold: [0.98], rootMargin: `-${readRoom().head}px 0px 0px` },
    );
    io.observe(stage.current!);
    return () => {
      io.disconnect();
      window.clearTimeout(t);
    };
  }, [L, pushIn, reduce]);

  const settled = useRef(sprint);
  useEffect(() => {
    if (settled.current === sprint) return;
    settled.current = sprint;
    CARDS.forEach((c) => now.current.held !== c.id && (busy.current.has(c.id) ? travel(c.id) : settle(c.id)));
  }, [sprint, settle, travel]);

  // ── Rules ────────────────────────────────────────────────
  const refuse = useCallback(
    (id: CardId) => {
      const { L: lay, sprint: s } = now.current;
      const line = tooMany(id, s, refusals.current++);
      setTried(null);
      speak("eng", line);
      setLive(`${line} ${plain(id)} does not fit.`);
      moment(1);
      if (!lay || reduce) return settle(id);
      busy.current.add(id);
      // Everyone looks at Eng. Eng looks at you.
      lookLock.current = 0;
      look(lay.slot * 3.5, lay.castTop + lay.castH * 0.5);
      lookLock.current = performance.now() + 900;
      table.start({ x: [0, -7, 7, -4, 4, 0], transition: { duration: 0.38 } });
      setKnock(id);
      window.setTimeout(() => {
        busy.current.delete(id);
        setKnock(null);
      }, 440);
      const b = bricks[id];
      const to = lay.home[id];
      const lip = lipOf(id, s, lay);
      const how = { duration: 0.42, times: [0, 0.38, 0.48, 0.58, 1], ease: "easeInOut" as const };
      animate(b.x, [b.x.get(), lip.x, lip.x, lip.x, to.x], how);
      animate(b.y, [b.y.get(), lip.y, lip.y - 7, lip.y, to.y], how);
      animate(b.r, [b.r.get(), 0, 3, 0, to.r], how);
    },
    [bricks, look, moment, reduce, setTried, settle, speak, table],
  );

  const added = useRef<{ id: CardId | null; at: number }>({ id: null, at: 0 });
  /** The last press that took a brick out of the tray. */
  const taken = useRef({ at: -1e9, x: 0, y: 0 });
  const add = useCallback(
    (id: CardId) => {
      const { sprint: s, phase: p } = now.current;
      if (p !== "play" || s.includes(id)) return;
      if (!fits(id, s)) return refuse(id);
      const next = [...s, id];
      const { who, yes } = CARD[id];
      added.current = { id, at: performance.now() };
      carry(id);
      setSprint(next);
      setTried(null);
      // The paper is in the tray until the brick covers it, however quick the click.
      moment(2, 0);
      setSulking((list) => list.filter((w) => w !== who));
      speak(who, yes);
      setLive(`${plain(id)} is in.${id === "checkout" ? " The Pay button works now." : ""} ${joyOf(next)} percent happy users. ${usedBy(next)} of 8 studs.`);
    },
    [carry, moment, refuse, setSprint, setTried, speak],
  );

  const remove = useCallback(
    (id: CardId) => {
      if (now.current.phase !== "play") return;
      const next = now.current.sprint.filter((x) => x !== id);
      const { who, no } = CARD[id];
      carry(id);
      setSprint(next);
      if (!ownsOne(who, next)) setSulking((list) => (list.includes(who) ? list : [...list, who]));
      speak(who, no, false);
      setBuilt((list) => list.filter((x) => x !== id));
      setLive(`${plain(id)} is out.${id === "checkout" ? " The checkout crashes again." : ""} ${joyOf(next)} percent happy users. ${usedBy(next)} of 8 studs.`);
      moment(1);
    },
    [carry, moment, setSprint, speak],
  );

  // ── One tiny thing ───────────────────────────────────────
  /** Takes the arm away and lets the brick go home. Only while somebody is at it. */
  const nagging = useRef<(() => void) | null>(null);
  const stopNag = useCallback(() => nagging.current?.(), []);
  squeeze.current = () => {
    const { L: lay, sprint: s, phase: p, tried: t, held: h } = now.current;
    if (squeezed.current || reduce || !lay || p !== "play" || t || h || usedBy(s) < PLACE || refusals.current || busy.current.size) return;
    if (!stageSeen.current || performance.now() - lastScroll() < QUIET) return;
    const id = (["ceo", "sales", "ai"] as const).find((c) => !ownsOne(CARD[c].who, s) && !fits(c, s));
    if (!id) return;
    squeezed.current = true;
    const { who, cost } = CARD[id];
    const b = bricks[id];
    const home = lay.home[id];
    // Straight down, to the nearest edge of the tray. Further than that nobody's arm goes.
    const lip = { x: Math.max(lay.tray.x, Math.min(home.x, lay.tray.x + lay.tray.w - cost * lay.u)), y: lay.tray.y - lay.full * 0.84 };
    const grip = gripOf(id, lay), seat = seatOf(id, lay);
    const waits: number[] = [];
    const then = (ms: number, fn: () => void) => void waits.push(window.setTimeout(fn, ms));
    const reach = (x: number, y: number, duration: number) => {
      animate(armX, x, { duration, ease: "easeInOut" });
      animate(armY, y, { duration, ease: "easeInOut" });
    };
    const slide = (x: number, y: number, r: number, duration: number) => {
      const how = { duration, ease: [0.5, 0, 0.2, 1] as [number, number, number, number] };
      ([["x", x], ["y", y], ["r", r]] as const).forEach(([k, v]) => animate(b[k], v, how));
      animate(armX, x + grip.x, how);
      animate(armY, y + grip.y, how);
      look(x + grip.x, y + grip.y);
    };
    const done = () => {
      nagging.current = null;
      window.removeEventListener("keydown", stopNag, true);
      waits.forEach((w) => window.clearTimeout(w));
      busy.current.delete(id);
    };
    nagging.current = () => {
      done();
      settle(id);
      reach(seat.x, seat.y, 0.15);
      window.setTimeout(() => !nagging.current && setArm(null), 150);
    };
    window.addEventListener("keydown", stopNag, true);
    busy.current.add(id);
    armX.set(seat.x);
    armY.set(seat.y);
    setArm(id);
    speak(who, NAG);
    reach(home.x + grip.x, home.y + grip.y, 0.22);
    then(240, () => slide(lip.x, lip.y, 0, 0.36));
    then(900, () => {
      animate(b.y, [lip.y, lip.y + 7, lip.y], { duration: 0.16 });
      animate(armY, [lip.y + grip.y, lip.y + grip.y + 7, lip.y + grip.y], { duration: 0.16 });
    });
    then(1000, () => speak("eng", tooMany(id, s, refusals.current++)));
    then(1250, () => slide(home.x, home.y, home.r, 0.3));
    then(1550, () => reach(seat.x, seat.y, 0.16));
    then(1710, () => {
      done();
      setArm(null);
    });
  };
  useEffect(() => () => nagging.current?.(), []);

  // ── Trying ───────────────────────────────────────────────
  const hoverTimer = useRef(0);
  const triedAt = useRef(0);
  const touching = useRef(false);
  const startTry = useCallback(
    (id: CardId) => {
      window.clearTimeout(hoverTimer.current);
      stopNag();
      endArrival();
      const { phase: p, sprint: s, tried: t } = now.current;
      if (p !== "play" || s.includes(id) || t === id) return;
      triedAt.current = performance.now();
      setTried(id);
    },
    [endArrival, setTried, stopNag],
  );
  const stopTry = useCallback(() => {
    window.clearTimeout(hoverTimer.current);
    if (now.current.phase === "play" && now.current.tried) setTried(null);
  }, [setTried]);

  const trying = tried && fits(tried, sprint) ? tried : null;
  useEffect(() => {
    if (!tried) return;
    const b = bricks[tried];
    if (phase !== "play") return;
    // Picked up: off the table, and straight.
    if (!reduce) {
      animate(b.lift, -9, { duration: 0.16 });
      if (!busy.current.has(tried)) animate(b.r, 0, { duration: 0.16 });
    }
    const t = trying ? window.setTimeout(() => moment(2, 0), touching.current ? 40 : 250) : 0;
    return () => {
      window.clearTimeout(t);
      if (now.current.sprint.includes(tried)) return;
      animate(b.lift, 0, { duration: 0.16 });
      if (!reduce && !busy.current.has(tried) && now.current.L) animate(b.r, now.current.L.home[tried].r, { duration: 0.2 });
    };
  }, [tried, trying, phase, bricks, moment, reduce]);

  // ── Ship it ──────────────────────────────────────────────
  const finishedAt = useRef(0);
  const finish = useCallback(() => {
    const { L: lay, sprint: s, phase: p } = now.current;
    if (p === "done" || !lay) return;
    finishedAt.current = performance.now();
    clearTimers();
    const v = judge(s);
    const total = joyOf(s);
    leaps.forEach((_, i) => stand(i, i < total / 5, lay));
    setLanded(total / 5);
    setCard(true);
    setPhase("done");
    speak(v.says.who, v.says.text);
    setLive(`Sprint shipped. ${total} percent happy users. Your kind of PM: ${v.name}. ${v.line}`);
    moment(3, reduce ? 900 : 100);
    // The slip waits until the card has been read, and until the wave below is over.
    if (reduce) raise("set");
    else later(total < 100 ? 400 : 1300, () => raise("rise"));
    if (total < 100) return;
    // Everybody: a wave along the tray, and the number jumps with the last of them.
    setParty(true);
    if (reduce) return;
    leaps.forEach((l, i) => {
      const y = l.y.get();
      animate(l.y, [y, y - 26, y], { duration: 0.44, delay: 0.1 + i * 0.03, ease: ["easeOut", "easeIn"] });
    });
    later(100 + (CROWD - 1) * 30 + 200, () => setBounce((n) => n + 1));
  }, [clearTimers, later, leaps, moment, raise, reduce, setPhase, speak, stand]);

  const shippedAt = useRef(0);
  const button = useRef<HTMLButtonElement>(null);
  const swallow = useRef<Event | null>(null);
  const ship = useCallback(() => {
    const { L: lay, sprint: s } = now.current;
    if (!lay) return;
    shippedAt.current = performance.now();
    setTried(null);
    // Too late for that one.
    if (saying.current === NAG) setSay(null);
    moment(1);
    CARDS.filter((c) => !s.includes(c.id)).forEach((c) => {
      const b = bricks[c.id];
      if (!reduce) animate(b.y, b.y.get() - 40, { duration: 0.26, ease: "easeIn" });
      animate(b.o, 0, { duration: reduce ? 0.15 : 0.26 });
    });
    look(lay.W * 0.4, lay.tray.y);
    if (reduce) return finish();
    setLanded(0);
    setPhase("ship");
    later(260, () => setCard(true));
    const count = joyOf(s) / 5;
    for (let i = 0; i < count; i++) {
      later(500 + i * 60, () => {
        const c = lay.crowd[i];
        const dy = c.toY - c.y;
        animate(leaps[i].x, c.toX - c.x, { duration: 0.3, ease: "linear" });
        animate(leaps[i].y, [0, dy - 20, dy], { duration: 0.3, times: [0, 0.62, 1], ease: ["easeOut", "easeIn"] });
      });
      later(800 + i * 60, () => (i === count - 1 ? finish() : setLanded(i + 1)));
    }
  }, [bricks, finish, later, leaps, look, moment, reduce, setPhase, setTried]);

  // Any press while they are being counted jumps to the end, and does nothing else.
  useEffect(() => {
    if (phase !== "ship") return;
    const skip = (e: Event) => {
      if ((e as KeyboardEvent).repeat || performance.now() - shippedAt.current < SHIP_TWICE) return;
      swallow.current = e.target === button.current ? e : null;
      finish();
    };
    window.addEventListener("pointerdown", skip, true);
    window.addEventListener("keydown", skip, true);
    return () => {
      window.removeEventListener("pointerdown", skip, true);
      window.removeEventListener("keydown", skip, true);
    };
  }, [phase, finish]);

  const replay = () => {
    setPhase("play");
    setCard(false);
    setSlip(false);
    slipUp.current = false;
    setSulking([]);
    setParty(false);
    clearTimers();
    busy.current.clear();
    setFlying([]);
    setBuilt([]);
    setSprint([]);
    CARDS.forEach((c) => settle(c.id));
    refusals.current = 0;
    leaps.forEach((l, i) => {
      if (reduce) return stand(i, false, now.current.L!);
      animate(l.x, 0, { duration: 0.26 });
      animate(l.y, 0, { duration: 0.26, ease: "easeIn" });
    });
    speak("sales", "Quick one before you start…");
    setLive("New sprint. 30 percent happy users. 0 of 8 studs.");
  };

  // The press that ended the count is spent. The next one is not.
  const fresh = (e: Event) => {
    if (swallow.current !== e) swallow.current = null;
  };
  const press = () => {
    // A click can come from a screen reader, with no pointer and no key before it.
    stopNag();
    if (swallow.current) {
      swallow.current = null;
      return;
    }
    if (phase === "done" && performance.now() - finishedAt.current < SHIP_TWICE) return;
    glideIntoView(root.current);
    endArrival();
    if (phase === "done") replay();
    else if (now.current.phase === "play") ship();
  };

  // ── Hands ────────────────────────────────────────────────
  // A mouse drags or clicks. A finger only taps, so a swipe that starts on a brick still scrolls the page.
  const drag = useRef<{ id: CardId; pid: number; px: number; py: number; bx: number; by: number; cx: number; cy: number; moving: boolean; over: boolean } | null>(null);
  const skipClick = useRef(false);
  const pending = useRef<{ timer: number; run: () => void } | null>(null);
  const flush = () => {
    const p = pending.current;
    if (!p) return;
    window.clearTimeout(p.timer);
    pending.current = null;
    p.run();
  };
  const inside = (e: { clientX: number; clientY: number }) => {
    const box = root.current!.getBoundingClientRect();
    return { x: e.clientX - box.left, y: e.clientY - box.top };
  };

  // Only a mouse that moves is pointing at something. Bricks that scroll in under a resting one are not being tried.
  const hovering = useRef<CardId | null>(null);
  const onHover = (id: CardId) => {
    stopNag();
    if (hovering.current === id || busy.current.has(id)) return;
    hovering.current = id;
    window.clearTimeout(hoverTimer.current);
    if (now.current.sprint.includes(id)) {
      stopTry();
      if (!reduce && now.current.phase === "play") animate(bricks[id].lift, -3, { duration: 0.15 });
      return;
    }
    hoverTimer.current = window.setTimeout(() => startTry(id), HOVER_IN);
  };
  const onLeave = (id: CardId) => (e: RPointerEvent) => {
    if (e.pointerType !== "mouse" || drag.current?.moving || hovering.current !== id) return;
    hovering.current = null;
    window.clearTimeout(hoverTimer.current);
    if (now.current.sprint.includes(id) && !busy.current.has(id)) animate(bricks[id].lift, 0, { duration: 0.15 });
    hoverTimer.current = window.setTimeout(stopTry, HOVER_OUT);
  };
  const onDown = (id: CardId) => (e: RPointerEvent<HTMLButtonElement>) => {
    flush();
    skipClick.current = false;
    if (e.button !== 0 || now.current.phase === "done" || now.current.phase === "ship") return;
    if (e.pointerType !== "mouse") {
      window.clearTimeout(hoverTimer.current);
      hoverTimer.current = window.setTimeout(() => startTry(id), TOUCH_IN);
      return;
    }
    endArrival();
    const b = bricks[id];
    const p = inside(e);
    drag.current = { id, pid: e.pointerId, px: p.x, py: p.y, bx: b.x.get(), by: b.y.get(), cx: e.clientX, cy: e.clientY, moving: false, over: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const follow = () => {
    const d = drag.current;
    const lay = now.current.L;
    if (!d?.moving || !lay) return;
    const p = inside({ clientX: d.cx, clientY: d.cy });
    const b = bricks[d.id];
    const w = CARD[d.id].cost * lay.u;
    b.x.set(Math.max(-8, Math.min(lay.W + 8 - w, d.bx + p.x - d.px)));
    b.y.set(d.by + p.y - d.py);
    d.over = b.y.get() + lay.full / 2 > lay.tray.y - lay.full * 0.25 && b.x.get() + w / 2 < lay.tray.x + lay.tray.w + lay.u;
    setOver(d.over);
  };
  const onMove = (id: CardId) => (e: RPointerEvent<HTMLButtonElement>) => {
    if (e.pointerType !== "mouse") return;
    const d = drag.current;
    if (!d) {
      if (e.movementX || e.movementY) onHover(id);
      return;
    }
    if (d.pid !== e.pointerId) return;
    d.cx = e.clientX;
    d.cy = e.clientY;
    if (!d.moving) {
      const p = inside(e);
      if (Math.hypot(p.x - d.px, p.y - d.py) < 7) return;
      d.moving = true;
      glideIntoView(root.current);
      hold(d.id);
      startTry(d.id);
      const b = bricks[d.id];
      [b.x, b.y, b.r].forEach((v) => v.stop());
      b.r.set(0);
      if (!reduce) animate(b.lift, -9, { duration: 0.16 });
    }
    follow();
  };
  // The page may glide while a brick is in the hand. The brick stays with the hand.
  useEffect(() => {
    if (!held) return;
    window.addEventListener("scroll", follow, { passive: true });
    return () => window.removeEventListener("scroll", follow);
  });
  const onEnd = (e: RPointerEvent<HTMLButtonElement>) => {
    if (e.pointerType !== "mouse") {
      // The browser took the finger to scroll with.
      if (e.type === "pointercancel") stopTry();
      return;
    }
    const d = drag.current;
    if (!d || d.pid !== e.pointerId) return;
    drag.current = null;
    if (!d.moving) return;
    skipClick.current = true;
    hovering.current = null;
    const inTray = now.current.sprint.includes(d.id);
    const dropped = e.type === "pointerup";
    hold(null);
    setOver(false);
    if (dropped && d.over && !inTray) return add(d.id);
    if (dropped && !d.over && inTray) return remove(d.id);
    stopTry();
    carry(d.id);
    travel(d.id);
  };
  const onTap = (id: CardId) => (e: { detail: number; clientX: number; clientY: number }) => {
    if (skipClick.current) {
      skipClick.current = false;
      return;
    }
    // The brick that was pressed has gone, and the next one has slid under the pointer. It was not meant.
    const t = taken.current;
    if (e.detail && performance.now() - t.at < AGAIN.ms && Math.hypot(e.clientX - t.x, e.clientY - t.y) < AGAIN.px) {
      if (touching.current) stopTry();
      return;
    }
    glideIntoView(root.current);
    stopNag();
    endArrival();
    if (now.current.sprint.includes(id)) {
      if (e.detail && added.current.id === id && performance.now() - added.current.at < TWICE) return;
      if (e.detail) taken.current = { at: performance.now(), x: e.clientX, y: e.clientY };
      return remove(id);
    }
    window.clearTimeout(hoverTimer.current);
    if (e.detail && touching.current) startTry(id);
    // After a tap, show the paper long enough to read before the brick covers it.
    const left = e.detail && now.current.tried === id ? (lit.current.size ? TOUCH_SHOW : FIRST_SHOW) - (performance.now() - triedAt.current) : 0;
    if (left <= 0 || !touching.current) return add(id);
    pending.current = { run: () => add(id), timer: window.setTimeout(flush, left) };
  };

  /** The paper in the tray is the first thing many people press. It shows them what belongs there. */
  const onPlace = () => {
    glideIntoView(root.current);
    endArrival();
    if (reduce || !L) return;
    L.order.forEach((id, i) => !busy.current.has(id) && animate(bricks[id].lift, [0, -6, 0], { duration: 0.26, delay: i * 0.04, ease: ["easeOut", "easeIn"] }));
  };

  const onFocus = (id: CardId) => (e: RFocusEvent<HTMLButtonElement>) => {
    if (!e.currentTarget.matches(":focus-visible")) return;
    startTry(id);
    const b = bricks[id];
    if (L) look(b.x.get() + (CARD[id].cost * L.u) / 2, b.y.get() + L.full / 2);
  };
  const onKey = (e: RKeyboardEvent) => {
    wake();
    if (e.key === "Escape" && now.current.tried) {
      e.preventDefault();
      stopTry();
    } else if (e.repeat && (e.key === "Enter" || e.key === " ")) e.preventDefault();
  };

  // ── What to show ─────────────────────────────────────────
  const done = phase === "done";
  const shipped = phase === "ship" || done;
  const used = usedBy(sprint);
  const wouldBe = trying ? [...sprint, trying] : sprint;
  const joy = joyOf(wouldBe);
  const number = phase === "ship" ? landed * 5 : joy;
  const words = joyWords(number);
  const left = used >= 5;
  const verdict = useMemo(() => (shipped ? judge(sprint) : null), [shipped, sprint]);
  const arrived = phase !== "wait";
  const crowded = tried && !trying;
  const landing = flying.filter((id) => sprint.includes(id));
  /** Nothing in the tray, nothing in the hand, nothing in the air: here is where the first brick goes. */
  const open = !sprint.length && !tried && !flying.length && !shipped;

  // What the shop on the phone looks like. In pencil until the brick is down.
  const inks = Object.fromEntries(
    CARDS.map(({ id }) => [id, sprint.includes(id) ? (built.includes(id) ? "real" : "pencil") : trying === id ? "pencil" : "off"]),
  ) as Inks;
  const inksKey = Object.values(inks).join();
  // The same object for as long as it says the same, so that the phone is drawn again only when it changes.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const shop = useMemo(() => inks, [inksKey]);
  const works = sprint.includes("checkout");

  // The number takes as long to roll as the heads take to turn.
  const lastJoy = useRef(joy);
  const rollTime = phase === "ship" ? 45 : turnTime(lastJoy.current / 5, joy / 5);
  useEffect(() => {
    lastJoy.current = joy;
  }, [joy]);

  const wide = !!L?.wide;
  return (
    <div
      ref={root}
      role="group"
      aria-label="You be the PM: a sprint planning game"
      className={`sg-root ${arrived ? "" : "sg-wait"} relative h-full w-full select-none font-sans text-ink`}
      onPointerDownCapture={(e) => {
        invited.current?.();
        stopNag();
        touching.current = e.pointerType !== "mouse";
        fresh(e.nativeEvent);
      }}
      onKeyDownCapture={(e) => {
        invited.current?.();
        stopNag();
        fresh(e.nativeEvent);
      }}
      onPointerDown={(e) => {
        wake();
        const p = inside(e);
        look(p.x, p.y);
      }}
      onPointerMove={(e) => {
        if (!e.movementX && !e.movementY) return;
        wake();
        if (now.current.phase !== "play" && now.current.phase !== "done") return;
        const p = inside(e);
        look(p.x, p.y);
      }}
      onKeyDown={onKey}
    >
      <style>{CAST_CSS}</style>
      <Paints />
      <p className="sr-only" aria-live="polite">{live}</p>

      {L && (
        <>
          <header className={`absolute inset-x-0 top-0 ${wide ? "flex items-baseline gap-4 px-1" : ""}`}>
            <h3 className={`font-display font-semibold leading-none tracking-tight ${wide ? "text-[28px]" : "text-[22px]"}`}>
              You be the PM.
              {friend && !wide && <LandedPlane L={L} go={arrived} reduce={reduce} />}
            </h3>
            <p className={`text-ink-dim ${wide ? "text-[16px] leading-6" : "mt-1 text-[14px] leading-5"}`} aria-hidden={!!flash}>
              {flash ? (
                <motion.span
                  key={flash}
                  className="inline-block rounded-[2px] bg-lime px-1.5 font-semibold text-ink"
                  initial={reduce ? false : { clipPath: "inset(0 100% 0 0)" }}
                  animate={{ clipPath: "inset(0 0% 0 0)" }}
                  transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
                >
                  {flash}
                </motion.span>
              ) : (
                friend ? `Your friend was ${friend}. Only 8 studs fit.` : "Everything is urgent. Only 8 studs fit."
              )}
              {friend && wide && <LandedPlane L={L} go={arrived} reduce={reduce} />}
            </p>
          </header>

          {/* ── The room ── */}
          {/* Nothing of them shows below the edge of the table. */}
          <div className="pointer-events-none absolute inset-x-0 top-0" style={{ height: L.tableTop + (wide ? 14 : 5), clipPath: "inset(-40px -60px 0 -60px)" }}>
            {CAST.map((m, i) => {
              const cx = L.slot * (i + 0.5);
              const sc = L.sc;
              // Before they sit up they are already there, a little lower.
              const low = 14 * sc;
              const own = m.id === "user" || m.id === "eng";
              const sulk = sulking.includes(m.id) && !(own && trying);
              // Whoever asked for the brick you are holding gets their hopes up.
              const asks = trying && !shipped && CARD[trying].who === m.id;
              const then = sulk && !shipped ? "cross" : moodOf(m.id, own ? wouldBe : sprint, shipped, left);
              // So does whoever reaches for it, and lets go of everything else: nobody has three hands.
              const reaches = arm && CARD[arm].who === m.id;
              const mood = reaches || (asks && then !== "happy" && then !== "thrilled") ? "hope" : then;
              const leftOut = left && !sulk && !trying && !shipped && !ownsOne(m.id, sprint) && mood === "cross";
              const b = trying && phase === "play" && CARD[trying].who === m.id ? L.home[trying].x + (CARD[trying].cost * L.u) / 2 : cx;
              return (
                <motion.div
                  key={m.id}
                  className="absolute"
                  style={{ left: cx - 80 * sc, width: 160 * sc, top: L.tableTop - 176 * sc, height: 176 * sc }}
                  initial={arrived ? false : { y: low }}
                  animate={{ y: arrived ? 0 : low }}
                  transition={{ type: "spring", stiffness: 210, damping: 19, delay: i * 0.07 }}
                >
                  <CastMember
                    who={m.id} mood={mood} wait={leftOut ? 350 + 90 * i : 0}
                    gx={gx} gy={gy} cx={cx} cy={L.tableTop - 107 * sc} sc={sc}
                    hop={say?.who === m.id && say.hop && !reduce ? say.key : 0}
                    lean={Math.abs(b - cx) < 4 ? 0 : Math.sign(b - cx) * 8}
                    party={party}
                    index={i}
                    parcel={m.id === "user" && done && works}
                    tight={!wide}
                  />
                </motion.div>
              );
            })}
          </div>
          {say && <Bubble say={say} L={L} reduce={reduce} />}

          <span ref={stage} aria-hidden className="pointer-events-none absolute inset-x-0" style={{ top: L.home.ceo.y, height: L.sign.y + L.sign.h - L.home.ceo.y }} />

          {/* ── The table ── */}
          <motion.div className="absolute inset-0" animate={table}>
            <PhoneArm L={L} lift={phoneY} />
            <Desk L={L} />
            <Phone L={L} inks={shop} paid={done && works} broke={done && !works} lift={phoneY} shake={phoneTurn} />
            <Bell L={L} rung={rung} />
            <NameCards L={L} />
            <Cups L={L} count={cupsOf(built)} shown={!card} />
            <Bugs L={L} count={shipped ? 0 : bugsOf(built)} />

            <div
              className="absolute whitespace-nowrap leading-5 transition-opacity duration-200"
              style={{ left: L.tray.x + 2, width: L.tray.w - 4, top: L.countTop - 1, color: OBJ.woodText, fontSize: wide ? 16 : 15, opacity: shipped ? 0 : 1 }}
              aria-hidden={shipped}
            >
              <span className="font-semibold" style={crowded ? { color: "#8E2413" } : undefined}>
                {crowded ? `Needs ${CARD[tried].cost}. You have ${CAPACITY - used}.` : used === CAPACITY ? "Sample sprint: full" : `Sample sprint: ${used} of 8`}
              </span>
            </div>

            {shipped && sprint.length > 0 && !sprint.includes("checkout") && card && (
              <motion.div
                className="pointer-events-none absolute"
                style={{ ...L.fire, originY: 1 }}
                initial={{ opacity: 0, scale: reduce ? 1 : 0.3 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.25 }}
              >
                <Fire />
              </motion.div>
            )}

            <Tray L={L} used={used} over={over} warn={!!crowded} />

            {/* The first move, in so many words. It lies where the first brick goes. */}
            <div
              aria-hidden
              onClick={onPlace}
              className="sg-fade absolute left-0 top-0 z-[8] cursor-pointer"
              style={{
                transform: `translate(${traySpot(0, L).x}px, ${traySpot(0, L).y}px)`, touchAction: "manipulation",
                opacity: open ? 1 : 0, pointerEvents: open ? "auto" : "none", transitionDuration: open ? ".14s" : ".1s",
              }}
            >
              <PaperBrick cost={PLACE} L={L} color={OBJ.ink} size={wide ? 26 : 20}>Put a brick here</PaperBrick>
            </div>

            {landing.map((id) => {
              const at = traySpot(usedBy(sprint.slice(0, sprint.indexOf(id))), L);
              return (
                <div key={id} aria-hidden className="pointer-events-none absolute left-0 top-0 z-[9]" style={{ transform: `translate(${at.x}px, ${at.y}px)` }}>
                  <Forecast id={id} L={L} />
                </div>
              );
            })}
            <AnimatePresence>
              {trying && (
                <motion.div
                  key={trying}
                  aria-hidden
                  className="pointer-events-none absolute left-0 top-0 z-[9]"
                  style={{ x: traySpot(used, L).x, y: traySpot(used, L).y }}
                  initial={{ opacity: 0, scale: reduce ? 1 : 0.94 }}
                  animate={{ opacity: 1, scale: 1, transition: { duration: 0.14 } }}
                  exit={{ opacity: 0, transition: { duration: 0.1 } }}
                >
                  <Forecast id={trying} L={L} />
                </motion.div>
              )}
            </AnimatePresence>

            {L.order.map((id, i) => {
              const c = CARD[id];
              const b = bricks[id];
              const inTray = sprint.includes(id);
              const lifted = held === id;
              const change = c.joy ? `${c.joy > 0 ? "plus" : "minus"} ${Math.abs(c.joy)} percent` : "no change";
              return (
                <motion.button
                  key={id}
                  type="button"
                  data-brick={id}
                  aria-pressed={inTray}
                  aria-hidden={shipped || undefined}
                  tabIndex={shipped ? -1 : 0}
                  aria-label={`${plain(id)}, asked for by ${CAST.find((m) => m.id === c.who)!.name}. Takes ${c.cost} of 8 studs. Happy users ${change}.`}
                  onPointerLeave={onLeave(id)}
                  onPointerDown={onDown(id)}
                  onPointerMove={onMove(id)}
                  onPointerUp={onEnd}
                  onPointerCancel={onEnd}
                  onFocus={onFocus(id)}
                  onBlur={() => !drag.current && stopTry()}
                  onClick={onTap(id)}
                  className={`sg-key absolute left-0 top-0 rounded-[8px] text-left ${shipped ? "pointer-events-none" : "cursor-grab active:cursor-grabbing"}`}
                  style={{
                    x: b.x, y: b.y, rotate: b.r, opacity: b.o,
                    zIndex: lifted || knock === id || flying.includes(id) ? 30 : arm === id ? 21 : inTray ? 10 : 11 + i, touchAction: "manipulation", WebkitTouchCallout: "none",
                  }}
                >
                  {/* One stud is narrower than a fingertip on a phone. */}
                  {c.cost * L.u < 48 && <span className="absolute -inset-x-1 inset-y-0" />}
                  <Lifted lift={b.lift}>
                    <Brick id={id} L={L} />
                    {id === "ceo" && first && (
                      // What is left of his push, for whoever did not see it.
                      <span
                        aria-hidden
                        className="sg-note absolute grid h-[22px] w-[33px] place-items-center rounded-[1px] font-display text-[15px] font-extrabold leading-none"
                        style={{
                          left: 5 * L.u - 3 - (wide ? 12 : 8) - L.front * 0.86 - 38, top: -10, transform: "rotate(-5deg)", color: OBJ.ink,
                          background: `linear-gradient(#E9AC28, ${LOOM.turmeric} 30%, #FFD873)`, boxShadow: "0 3px 3px -1px rgba(60,35,10,.55)",
                        }}
                      >
                        1st
                      </span>
                    )}
                  </Lifted>
                </motion.button>
              );
            })}

            {arm && <LongArm who={CARD[arm].who} L={L} x={armX} y={armY} />}

            <Sign L={L} value={number} pencil={!!trying || landing.length > 0 || phase === "ship"} time={rollTime} words={phase === "ship" ? "" : words} settle={!reduce} bounce={bounce} />
            {L.words && (
              <p className="sg-fade absolute whitespace-nowrap text-[15px] font-semibold leading-5" style={{ left: L.words.x, top: L.words.y, color: OBJ.ink, opacity: phase === "ship" ? 0 : 1 }} aria-hidden>
                {words}
              </p>
            )}
            {card && verdict && (
              <motion.div
                className="pointer-events-none absolute z-[4]"
                style={wide ? { left: L.sign.x + L.sign.w - 34, top: L.sign.y - 45 } : { left: L.tray.x + L.tray.w - 50, top: L.tray.y - 86 }}
                initial={{ opacity: 0, y: reduce ? 0 : 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
              >
                <Flag L={L} empty={!sprint.length} />
              </motion.div>
            )}

            <Bench L={L} happy={joy / 5} shown={arrived} leaps={leaps} />

            {card && verdict && (
              <motion.div
                className="absolute z-[3]"
                style={{ left: L.card.x, width: L.card.w, top: L.card.y, height: L.card.h }}
                initial={{ opacity: 0, y: reduce ? 0 : 40 }}
                animate={{ opacity: 1, y: 0 }}
                transition={reduce ? { duration: 0.15 } : { type: "spring", stiffness: 300, damping: 26 }}
              >
                <VerdictCard verdict={verdict} sprint={sprint} L={L} />
              </motion.div>
            )}

            <PushButton ref={button} down={phase === "ship"} onClick={press} style={{ left: L.button.x, top: L.button.y, width: L.button.w }}>
              {done ? "Play again" : "Ship it"}
            </PushButton>

            <AnimatePresence>
              {slip && <FriendSlip key="slip" sprint={sprint} friend={friend} L={L} reduce={reduce} tell={setLive} fly={setFlight} />}
            </AnimatePresence>
            {flight && <PaperPlane from={flight} sprint={sprint} L={L} watch={follows} done={flown} />}
          </motion.div>
        </>
      )}
    </div>
  );
}

/** A brick and the shadow it leaves on the table as it comes up. */
function Lifted({ lift, children }: { lift: MotionValue<number>; children: ReactNode }) {
  const scale = useTransform(lift, [-34, 0, 3], [1.1, 1, 0.985]);
  const shade = useTransform(lift, [-34, -9, -3, 0], [1, 0.85, 0.3, 0]);
  return (
    <>
      <motion.span className="absolute inset-x-1 bottom-0 top-1/3 rounded-[8px]" style={{ opacity: shade, background: "rgba(60,35,10,.5)", boxShadow: "0 13px 11px 1px rgba(60,35,10,.5)" }} />
      <motion.span className="relative block" style={{ y: lift, scale }}>{children}</motion.span>
    </>
  );
}

/** What somebody says, over their head. It gives way to the edge of the board and to the phone, and its tail does not. */
function Bubble({ say, L, reduce }: { say: Say; L: Layout; reduce: boolean }) {
  const i = CAST.findIndex((m) => m.id === say.who);
  const cx = L.slot * (i + 0.5);
  const inset = L.wide ? 38 : 24;
  const box = useRef<HTMLDivElement>(null);
  const tail = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const place = () => {
      if (!box.current) return;
      const w = box.current.offsetWidth;
      const wish = i < 2 ? cx - inset : i === 2 ? cx - w / 2 : cx + inset - w;
      const x = Math.max(0, Math.min(wish, L.phone.x - 6 - w));
      box.current.style.left = `${x}px`;
      // Beside the stalk of her cap, not on it.
      tail.current!.style.left = `${Math.max(10, Math.min(w - 22, cx - x - (i === 2 ? 20 * L.sc + 4 : 6)))}px`;
      const stalk = L.slot * 2.5 + STALK.x * L.sc;
      const over = i !== 2 && x < stalk + 8 && x + w > stalk - 8;
      const foot = Math.min(
        L.tableTop - (176 - CROWN[say.who]) * L.sc - (L.wide ? 13 : 9),
        over ? L.tableTop - (176 - STALK.y) * L.sc - 5 : Infinity,
      );
      box.current.style.top = `${Math.max(L.bubble.top, foot - box.current.offsetHeight)}px`;
    };
    place();
    // The letters may still be on their way.
    if (document.fonts?.status === "loading") void document.fonts.ready.then(place);
  }, [say.key, say.who, i, cx, inset, L]);
  return (
    <div ref={box} aria-hidden className="pointer-events-none absolute z-10">
      <motion.div
        key={say.key}
        className={`relative whitespace-nowrap rounded-[10px] font-semibold ${L.wide ? "px-3.5 py-1 text-[16px] leading-6" : "px-2.5 py-[3px] text-[14px] leading-5"}`}
        style={{
          background: OBJ.paper, color: OBJ.ink, filter: "drop-shadow(0 0 .75px rgba(60,35,10,.7)) drop-shadow(0 2px 2px rgba(60,35,10,.28))",
          originX: i < 2 ? 0.15 : i > 2 ? 0.85 : 0.5, originY: 1,
        }}
        initial={{ opacity: 0, scale: reduce ? 1 : 0.6, y: reduce ? 0 : 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={reduce ? { duration: 0.15 } : { type: "spring", stiffness: 520, damping: 26 }}
      >
        {say.text}
        <span ref={tail} className="absolute -bottom-[5px] h-3 w-3 rotate-45 rounded-[2px]" style={{ background: OBJ.paper }} />
      </motion.div>
    </div>
  );
}
