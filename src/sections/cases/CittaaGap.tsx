/**
 * CITTAA: a comparison with two full columns and one open slot. Slide CITTAA along the top. It knocks on
 * the full columns, then drops through the slot and turns under the names, one red banner.
 *
 * The opening is a real hole. Its inner sides turn as the block comes over it, and as the page scrolls past,
 * because both move the eye.
 *
 * One loop writes transforms straight to the parts. It stops when nothing moves or the piece is off screen.
 */
import { KeyboardEvent, PointerEvent, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { reducedMotion } from "../../ui/scroll/page";
import { glideIntoView, useRoom } from "../../ui/stage/stage";
import { passing } from "./rest";
import { Board, SEAM } from "./CittaaGapBoard";
import { alongRun, Folds, paintRun, paintUpright, Ripple } from "./CittaaGapCloth";
import { bump, clamp, easeInOut, easeOut, hole, layout, NAMES, span, strip, toAt, toPx } from "./CittaaGapGeometry";

const LINES = {
  rest: "I compared these five. Slide CITTAA to find the opening.",
  full: "Full. All five are here.",
  done: "That was the opening.",
};
const STOPS = ["Offers mental-health support, all five are here", "Sells to businesses, all five are here", "The opening: early detection"];

const LAND = 610;
const DROPPED = 1500;
const ROLLED = 660;
const KNOCK = 160;
/** A full column: each tick dips, and stays thick for a moment, one after the other going down. */
const THICK = 200;
const COLUMN = 5 * 25 + THICK;
/** It also holds the block: this long at least, and until the hand has pulled this far past it, px. */
const HOLD = 80;
const GRIP = { desk: 14, phone: 10 };
/** Show me stops here long enough to read "Full". */
const READ = 560;
/**
 * The arrival: the ticks fill their columns, the rest of the board sinks into a hole. A moment later the block
 * leans towards it.
 * It waits at TICKED until the floor of the hole is in the window, so the sinking is not missed.
 */
const TICKED = 4 * 90 + 160;
const SUNK = TICKED + 560;
const LEANS = SUNK + 600;
const ARRIVED = LEANS + 420;
/** The shadow is this far ahead of the banner, ms, and the block's own reaches this far down the back wall, px. */
const AHEAD = 90;
const REACH = 54;
/** The drop: when the cloth leaves the block, ms. */
const LOOSE = 40;
const FAR = 1e9;

type Mode = "play" | "drop" | "done" | "wind";
type Line = keyof typeof LINES;

interface Glide {
  from: number;
  to: number;
  t: number;
  ms: number;
  /** Knock on arrival, even if the block was there already. */
  knock: boolean;
  quiet?: boolean;
}

interface Hand {
  id: number;
  x: number;
  y: number;
  /** Block centre when the hand came down, and where the hand is asking for it now, px. */
  from: number;
  to: number;
  /** The block's place when the hand came down. */
  at: number;
  onBlock: boolean;
  dragging: boolean;
}

export function CittaaGap() {
  const { room, natural } = useRoom();
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const g = useMemo(() => layout(width || 792, natural ? Infinity : room), [width, room, natural]);
  const now = useRef(g);
  now.current = g;

  const [line, setLine] = useState<Line>(() => (reducedMotion() ? "done" : "rest"));
  const [mode, setMode] = useState<Mode>(() => (reducedMotion() ? "done" : "play"));
  const [stop, setStop] = useState(() => (reducedMotion() ? 2 : 0));
  /** The banner has arrived, so the button can offer to begin again. */
  const [again, setAgain] = useState(mode === "done");
  const [held, setHeld] = useState(false);
  /** The mouse is over a column or the slot, where a click moves the block. */
  const [over, setOver] = useState(false);

  const parts = useRef(new Map<string, Element>());
  const told = useRef(new Map<string, string>());
  const part = useCallback(
    (id: string) => (node: Element | null) => {
      if (node) parts.current.set(id, node);
      else parts.current.delete(id);
      told.current.delete(id);
    },
    []
  );

  const sim = useRef({
    mode,
    /** The block's place: 0 and 1 are the full columns, 2 is the slot. */
    at: mode === "done" ? 2 : 0,
    /** ms into the drop, or into the winding back. */
    t: 0,
    /** Height of the reader's eye, px from the top of the piece. */
    eye: 0,
    /** How far the hole has sunk into the board, 0 to 1. */
    sunk: mode === "done" ? 1 : 0,
    dropFrom: 2,
    windTo: 0,
    glide: null as Glide | null,
    /** Show me: what is still to come after the present glide. */
    wait: null as number | null,
    foot: FAR,
    knocks: [FAR, FAR],
    armed: [false, true],
    knocked: -1,
    lean: 0,
    leanTo: 0,
    press: 0,
    pressTo: 0,
    ripples: [] as Ripple[],
    lastRipple: [0, 0],
    /** ms into the arrival. -1: waiting to be seen. null: over. */
    arrive: (mode === "done" ? null : -1) as number | null,
    /** The floor of the hole is in the window, and most of what is above it. */
    whole: false,
    /** The last key pressed while the banner was winding back. It is played when the block is home. */
    key: null as string | null,
    hand: null as Hand | null,
    /** The full column holding the block against the hand, which way it was going, and for how long. */
    stuck: null as { c: number; way: number; t: number } | null,
    /** How far the block still lags behind the hand after coming free, px. */
    slack: 0,
    seen: false,
    raf: 0,
    last: 0,
  });

  // ── Drawing ────────────────────────────────────────────────

  /** The eye is level with the middle of the window, so scrolling past looks over and then under the edges. */
  const look = useCallback(() => {
    const g = now.current;
    const { top } = box.current!.getBoundingClientRect();
    const level = reducedMotion() ? 0.4 : (window.innerHeight / 2 - top - g.boardY) / g.boardH;
    sim.current.whole = top + g.boardY + g.boardH <= window.innerHeight + 6 && top > -g.boardH / 2;
    sim.current.eye = g.boardY + clamp(level, 0, 1.15) * g.boardH;
  }, []);

  const draw = useCallback(() => {
    const s = sim.current;
    const g = now.current;
    const set = (id: string, value: string, prop: "transform" | "opacity" | "strokeDasharray" | "strokeWidth" | "clipPath" = "transform") => {
      const node = parts.current.get(id) as HTMLElement | undefined;
      const key = prop === "transform" ? id : id + prop;
      if (!node || told.current.get(key) === value) return;
      told.current.set(key, value);
      node.style[prop] = value;
    };

    let fall = s.mode === "done" ? 1 : 0;
    let run = fall;
    let fold = fall;
    let over = 0;
    /** The ticks nearest the floor hop when the cloth lands on it. */
    let hop = (_row: number) => 0;
    let dip = 0;
    let px = toPx(g, s.at);
    let depth = 0.1;
    let drift = 0;
    /** How far the shadow is down the back wall, and along under the names. */
    let down = fall;
    let along = fall;
    if (s.mode === "drop") {
      const t = s.t;
      const slot = toPx(g, 2);
      px = slot + (toPx(g, s.dropFrom) - slot) * (1 - easeOut(span(t, 0, 90)));
      const sent = span(t, LOOSE, LAND);
      fall = 0.12 * sent + 0.88 * sent ** 2;
      down = span(t, 0, LAND - AHEAD) ** 2;
      along = easeOut(span(t, LAND - AHEAD + 40, LAND - AHEAD + 313));
      fold = easeOut(span(t, LAND, LAND + 120));
      const slide = span(t, LAND + 40, LAND + 430);
      run = easeOut(clamp(slide / 0.7));
      over = slide > 0 && slide < 1 ? 4 * (slide < 0.7 ? run : 1 - easeInOut((slide - 0.7) / 0.3)) : 0;
      dip = 6 * bump(span(t, LAND, LAND + 200) ** 0.55);
      hop = (row) => 7 * 0.45 ** (NAMES.length - 1 - row) * bump(span(t, LAND + 20, LAND + 230) ** 0.7);
      const calm = easeOut(span(t, LAND, DROPPED - 100));
      depth = 0.2 - 0.1 * calm;
      drift = 0.55 * (1 - calm) - 0.35 * (1 - fall);
    } else if (s.mode === "wind") {
      run = 1 - span(s.t, 0, 220) ** 2;
      fold = 1 - easeInOut(span(s.t, 185, 255));
      fall = 1 - easeInOut(span(s.t, 255, ROLLED));
      down = fall;
      along = run;
      drift = -0.4 * (1 - fall);
      depth = 0.1 + 0.08 * bump(span(s.t, 0, ROLLED));
    }

    // The arrival: ticks go in row by row, then the block knocks once and leans the way it can go.
    const a = s.arrive;
    if (a !== null) px += (g.phone ? 14 : 24) * bump(easeInOut(span(a, LEANS, ARRIVED)));
    for (let r = 0; r < NAMES.length; r++) {
      const p = a === null ? 1 : easeOut(span(a, r * 90, r * 90 + 160));
      [0, 1].forEach((c) => {
        set(`tick${c}${r}`, p === 1 ? "none" : `${p.toFixed(3)} 2`, "strokeDasharray");
        set(`tick${c}${r}`, p === 0 ? "0" : "1", "opacity");
      });
    }

    s.knocks.forEach((t, c) => {
      const sink = (i: number, up = 0) => `translateY(${(6 * bump(span(t, i * 25, i * 25 + 140)) - up).toFixed(2)}px)`;
      set(`head${c}`, sink(0));
      for (let r = 0; r < NAMES.length; r++) {
        set(`tick${c}${r}`, sink(r + 1, hop(r)));
        set(`tick${c}${r}`, t > r * 25 && t < r * 25 + THICK ? "7.5" : "", "strokeWidth");
      }
    });

    const hit = s.foot < 70 ? (s.foot / 70) ** 2 : 1 - easeOut(span(s.foot, 70, KNOCK));
    const bare = 1 - Math.min(1, fall * 4);
    set("board", dip ? `translateY(${dip.toFixed(2)}px)` : "none");
    set("block", `translate(${(px + s.lean - g.blockW / 2).toFixed(2)}px, ${(hit * 3).toFixed(2)}px)`);
    set("foot", `translateY(${(hit * 3 + s.press).toFixed(2)}px)`);
    set("chevron", bare.toFixed(2), "opacity");
    set("word", `translateX(${(-(g.phone ? 6 : 10) * bare).toFixed(2)}px)`);
    set("fall", `translateY(${((fall - 1) * 101).toFixed(3)}%)`);

    const k = strip(g);

    // The hole, from where the eye is: over the block, level with the middle of the window.
    const eyeX = reducedMotion() ? toPx(g, 0.5) : px + s.lean;
    const far = 1 - (1 - g.far) * easeInOut(s.sunk);
    set("back", `translate(${(eyeX * (1 - far)).toFixed(2)}px, ${(s.eye * (1 - far)).toFixed(2)}px) scale(${far.toFixed(4)})`);
    Object.entries(hole(g, eyeX, s.eye, far, along)).forEach(([id, points]) => {
      if (told.current.get(id) === points) return;
      told.current.set(id, points);
      parts.current.get(id)?.setAttribute("points", points);
    });
    set("castDown", `translate(${(px + s.lean - toPx(g, 2)).toFixed(2)}px, ${((down - 1) * (k.h - REACH)).toFixed(2)}px)`);
    set("castLeft", `translateX(${((1 - along) * k.runW).toFixed(2)}px)`);
    set("castLeft", clamp(along * 6).toFixed(2), "opacity");
    set("under", (0.8 * span(down, 0.85, 1)).toFixed(2), "opacity");

    const short = (1 - run) * k.runW - over;
    const laid = fall === 1;
    set("run", `translateX(${short.toFixed(2)}px)`);
    set("run", laid ? "1" : "0.001", "opacity"); // never quite nothing: it stays painted, so its first showing costs no frame
    set("sell", span(run, 0.02, 0.1).toFixed(2), "opacity"); // the words are seen only as they slide out from under the crease
    set("fold", fold ? `polygon(0 0, 100% 0, 100% 100%, calc(100% - ${SEAM}px) 100%, 0 ${(k.h - fold * k.runH).toFixed(2)}px)` : "none", "clipPath");
    // The crease and its shade turn with the fold. The shade needs cloth to fall on.
    set("shade", `scaleY(${fold.toFixed(3)})`);
    set("shade", `inset(-40px -4px -4px ${Math.min(0, short - k.runW).toFixed(1)}px)`, "clipPath"); // no further left than the cloth it falls on
    set("crease", `scaleY(${fold.toFixed(3)})`);
    set("shade", (laid ? fold * clamp(run * 10) : 0).toFixed(3), "opacity");
    set("crease", (laid ? clamp(fold * 4) : 0).toFixed(3), "opacity");

    if (fall > 0) {
      const f: Folds = { depth, drift, fold, short, ripples: s.ripples };
      const key = [g.W, g.H, depth.toFixed(4), drift.toFixed(4), fold.toFixed(3), short.toFixed(1), ...s.ripples.map((r) => r.t.toFixed(0))].join();
      const [up, left] = ["fallFolds", "runFolds"].map((id) => parts.current.get(id) as HTMLCanvasElement);
      if (up && left && told.current.get("fallFolds") !== key) {
        told.current.set("fallFolds", key);
        paintUpright(up, k, f);
        if (laid) paintRun(left, k, f);
      }
    }

    // For whoever lights up the results beside the piece: when it is at work, and that the five have been shown.
    const root = box.current;
    if (!root) return;
    const busy = (a !== null && a >= 0 && a !== TICKED) || s.mode === "drop" || s.mode === "wind" || s.wait !== null || s.glide?.to === 2;
    if (busy !== root.hasAttribute("data-busy")) root.toggleAttribute("data-busy", busy);
    if (!root.dataset.shown && (a === null || a >= TICKED)) root.dataset.shown = "0";
  }, []);

  // ── Moving ─────────────────────────────────────────────────

  const show = (mode: Mode) => {
    sim.current.mode = mode;
    setMode(mode);
    if (mode === "done" || mode === "play") setAgain(mode === "done");
  };

  /** The hand is off the block. */
  const release = () => {
    const s = sim.current;
    s.hand = s.stuck = null;
    s.slack = 0;
    setHeld(false);
  };

  const knock = (c: number, quiet = false) => {
    const s = sim.current;
    s.armed[c] = false;
    s.knocked = c;
    setStop(c);
    if (!reducedMotion()) {
      s.foot = 0;
      s.knocks[c] = -70; // the column answers when the foot lands
    }
    if (!quiet) setLine("full");
  };

  const land = () => {
    const s = sim.current;
    s.at = 2;
    s.ripples = [];
    s.t = 0;
    setLine("done");
    setStop(2);
    show("done");
  };

  const drop = () => {
    const s = sim.current;
    s.glide = null;
    s.wait = null;
    release();
    s.leanTo = 0;
    s.pressTo = 0;
    // The words change with the picture: nothing may say "full" over the open slot.
    setLine("done");
    if (reducedMotion()) return land();
    s.dropFrom = s.at;
    s.at = 2;
    s.t = 0;
    show("drop");
  };

  /** Every move of the block goes through here: it knocks where it passes and drops where it can. */
  const put = (to: number, quiet = false) => {
    const s = sim.current;
    const g = now.current;
    const px = toPx(g, to);
    const was = toPx(g, s.at);
    s.at = to;
    if (quiet) return;
    for (const c of [0, 1]) {
      const mid = toPx(g, c);
      // On its way straight to the slot it knocks in passing, and says nothing there is no time to read.
      if (s.armed[c] && (was - mid) * (px - mid) <= 0) knock(c, s.glide?.to === 2);
      if (Math.abs(px - mid) > 8) s.armed[c] = true;
    }
    if (toPx(g, 2) - px <= (g.phone ? 14 : 24)) drop();
  };

  /** The block follows the hand. Where a full column stops it, it stays until the hand has pulled it free. */
  const follow = (dt: number) => {
    const s = sim.current;
    const g = now.current;
    const hand = s.hand;
    if (!hand?.dragging) return false;
    if (s.stuck) {
      const { c, way } = s.stuck;
      const mid = toPx(g, c);
      const past = (hand.to - mid) * way;
      const grip = g.phone ? GRIP.phone : GRIP.desk;
      s.stuck.t += dt;
      if (past >= 0 && (past < grip || s.stuck.t < HOLD)) {
        put(toAt(g, mid + way * Math.min(past, grip) * 0.15));
        return s.stuck.t < HOLD;
      }
      s.slack = past < 0 ? 0 : toPx(g, s.at) - hand.to;
      s.stuck = null;
    }
    s.slack = Math.abs(s.slack) < 0.5 ? 0 : s.slack * Math.exp(-dt / 30);
    const px = toPx(g, s.at);
    const next = hand.to + s.slack;
    const c = reducedMotion() ? -1 : [0, 1].findIndex((c) => s.armed[c] && (px - toPx(g, c)) * (next - toPx(g, c)) <= 0);
    if (c < 0) put(toAt(g, next));
    else {
      s.stuck = { c, way: Math.sign(next - px) || 1, t: 0 };
      s.slack = 0;
      put(c);
    }
    return !!s.hand && (!!s.stuck || s.slack !== 0);
  };

  const settle = () => {
    const s = sim.current;
    s.arrive = s.key = null;
    s.sunk = 1;
    release();
    if (s.mode === "drop" || (s.mode === "play" && (s.glide?.to === 2 || s.wait !== null))) land();
    else if (s.mode === "wind") {
      s.at = s.windTo;
      s.armed = [s.at !== 0, s.at !== 1];
      setStop(s.windTo);
      show("play");
    } else if (s.glide) {
      s.at = s.glide.to;
      s.armed = [s.at !== 0, s.at !== 1];
      setStop(s.at);
    }
    s.glide = null;
    s.wait = null;
    s.ripples = [];
    s.foot = FAR;
    s.knocks = [FAR, FAR];
    s.lean = s.leanTo = s.press = s.pressTo = 0;
  };

  /** One step of `dt` ms. True while there is more to come. */
  const step = (dt: number) => {
    const s = sim.current;
    if (s.arrive !== null && s.arrive >= 0) {
      const was = s.arrive;
      s.arrive += dt;
      if (was <= TICKED && !s.whole) s.arrive = Math.min(TICKED, s.arrive);
      if (was < SUNK - 90 && s.arrive >= SUNK - 90) knock(0, true);
      if (s.arrive >= ARRIVED) s.arrive = null;
    }
    // Someone who starts to play during the arrival gets the rest of the depth at once, but not in one jump.
    s.sunk = s.arrive === null ? Math.min(1, s.sunk + dt / 240) : span(s.arrive, TICKED, SUNK);
    if (s.mode === "drop") {
      const was = s.t;
      s.t += dt;
      if (was < LAND && s.t >= LAND) {
        const k = strip(now.current);
        s.ripples = [{ from: k.h, t: 0, ms: DROPPED - LAND, size: 0.17 }];
        setStop(2);
      }
      if (was < LAND + 430 && s.t >= LAND + 430) setAgain(true);
      if (s.t >= DROPPED) land();
    } else if (s.mode === "wind" && !s.glide) {
      s.t += dt;
      if (s.t >= ROLLED) s.glide = { from: 2, to: s.windTo, t: 0, ms: 300, knock: s.windTo === 1, quiet: true };
    }
    if (s.glide) {
      const { from, to, ms, quiet } = s.glide;
      const t = (s.glide.t += dt);
      const [a, b] = [toPx(now.current, from), toPx(now.current, to)];
      put(t >= ms ? to : toAt(now.current, a + (b - a) * easeInOut(t / ms)), quiet);
      if (t >= ms && s.glide) {
        const ask = s.glide.knock && s.knocked !== to;
        s.glide = null;
        if (s.mode === "wind") {
          s.armed = [to !== 0, to !== 1];
          show("play");
        }
        if (ask) knock(to);
        // Eased back without a knock: a column it now stands on must not count as one just reached.
        if (quiet) s.armed = s.armed.map((on, c) => on && Math.abs(toPx(now.current, to) - toPx(now.current, c)) > 1);
        setStop(Math.round(to));
        const key = s.key;
        s.key = null;
        if (key) steer(key);
      }
    } else if (s.wait !== null && (s.wait -= dt) <= 0) {
      s.wait = null;
      s.glide = { from: s.at, to: 2, t: 0, ms: 300, knock: false };
    }
    const pulled = follow(dt);
    s.foot = Math.min(FAR, s.foot + dt);
    s.knocks = s.knocks.map((t) => Math.min(FAR, t + dt));
    s.ripples.forEach((r) => (r.t += dt));
    s.ripples = s.ripples.filter((r) => r.t < r.ms);
    const ease = 1 - Math.exp(-dt / 55);
    s.lean = Math.abs(s.leanTo - s.lean) < 0.1 ? s.leanTo : s.lean + (s.leanTo - s.lean) * ease;
    s.press = Math.abs(s.pressTo - s.press) < 0.05 ? s.pressTo : s.press + (s.pressTo - s.press) * ease;
    return (
      (s.arrive !== null && s.arrive >= 0 && s.arrive !== TICKED) ||
      (s.arrive === null && s.sunk < 1) ||
      s.mode === "drop" ||
      s.mode === "wind" ||
      !!s.glide ||
      s.wait !== null ||
      pulled ||
      s.foot < KNOCK ||
      s.knocks.some((t) => t < COLUMN) ||
      s.ripples.length > 0 ||
      s.lean !== s.leanTo ||
      s.press !== s.pressTo
    );
  };

  const live = useRef({ step, settle });
  live.current = { step, settle };

  const wake = useCallback(() => {
    const s = sim.current;
    if (s.raf) return;
    s.last = 0;
    const tick = (time: number) => {
      // While the page runs past, the cloth still turns with it, but what plays by itself waits.
      const dt = s.arrive !== null && passing() ? 0 : s.last ? Math.min(50, time - s.last) : 16;
      s.last = time;
      const more = live.current.step(dt);
      draw();
      s.raf = more ? requestAnimationFrame(tick) : 0;
    };
    s.raf = requestAnimationFrame(tick);
  }, [draw]);

  /** In a still page there is no in-between: go straight to the end of whatever was asked for. */
  const go = () => {
    if (reducedMotion()) {
      live.current.settle();
      draw();
    } else wake();
  };

  const glideTo = (to: number) => {
    const s = sim.current;
    const far = Math.abs(toPx(now.current, to) - toPx(now.current, s.at));
    s.wait = null;
    s.knocked = -1;
    s.leanTo = 0;
    s.glide = { from: s.at, to, t: 0, ms: far < 1 ? 1 : clamp(260 + far * 0.35, 260, 380), knock: to < 2 };
    if (reducedMotion() && to < 2) setLine("full");
    go();
  };

  const wind = (to: number) => {
    const s = sim.current;
    s.windTo = to;
    s.t = 0;
    s.ripples = [];
    s.knocked = -1;
    s.leanTo = s.pressTo = 0;
    setLine("rest");
    show("wind");
    if (reducedMotion() && to === 1) setLine("full");
    go();
  };

  const begin = () => {
    if (sim.current.arrive !== null) {
      sim.current.arrive = null;
      wake();
    }
    glideIntoView(box.current);
  };

  const press = () => {
    const s = sim.current;
    begin();
    if (s.mode === "done") return wind(0);
    if (s.mode !== "play" || s.wait !== null || s.glide?.to === 2) return;
    if (reducedMotion()) return land(), draw();
    s.leanTo = 0;
    s.knocked = -1;
    if (s.at < 0.98) {
      s.glide = { from: s.at, to: 1, t: 0, ms: 320, knock: true };
      s.wait = READ;
    } else s.wait = 0;
    wake();
  };

  // ── Hand ───────────────────────────────────────────────────

  const spot = (e: PointerEvent) => {
    const { left, top } = box.current!.getBoundingClientRect();
    const [x, y] = [e.clientX - left, e.clientY - top];
    const g = now.current;
    const mid = toPx(g, sim.current.at);
    const onBlock = Math.abs(x - mid) <= g.blockW / 2 && y >= g.blockY - 4 && y <= g.boardY;
    const inRun = y >= g.runY && x >= g.x[0] && x < g.x[4];
    const inSlot = inRun || (x >= g.x[3] && x < g.x[4]);
    const column = inSlot ? 2 : x >= g.x[1] && x < g.x[2] ? 0 : x >= g.x[2] && x < g.x[3] ? 1 : -1;
    return { x, y, onBlock, column };
  };

  const ripple = (x: number, y: number) => {
    const s = sim.current;
    if (reducedMotion() || s.ripples.length) return;
    const g = now.current;
    const from = x >= g.x[3] ? y - g.boardY : alongRun(strip(g), g.x[3] - x);
    s.lastRipple = [x, y];
    s.ripples = [{ from, t: 0, ms: 600, size: 0.15 }];
    wake();
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button || !e.isPrimary) return;
    const s = sim.current;
    if (s.arrive !== null) {
      s.arrive = null;
      wake();
    }
    if (s.mode === "drop" || s.mode === "wind") return;
    const { x, y, onBlock } = spot(e);
    s.hand = { id: e.pointerId, x, y, from: 0, to: 0, at: s.at, onBlock, dragging: false };
  };

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const s = sim.current;
    const { x, y, onBlock, column } = spot(e);
    const hand = s.hand?.id === e.pointerId ? s.hand : null;
    if (!hand) {
      if (e.pointerType !== "mouse") return;
      setOver(column >= 0);
      if (s.mode === "done" && column === 2 && Math.hypot(x - s.lastRipple[0], y - s.lastRipple[1]) > 30) ripple(x, y);
      hover(s.mode === "play" && column === 2 && !onBlock && !s.glide && s.wait === null ? 8 : 0, s.mode === "play" && onBlock ? 3 : 0);
      return;
    }
    const dx = x - hand.x;
    if (!hand.dragging) {
      if (Math.abs(dx) <= 6) return;
      if (s.mode === "done") {
        s.hand = null;
        if (hand.onBlock) {
          begin();
          wind(0);
        }
        return;
      }
      if (s.mode !== "play") return;
      hand.dragging = true;
      hand.from = toPx(now.current, s.at) + s.lean - Math.sign(dx) * 6;
      s.lean = s.leanTo = 0;
      s.glide = null;
      s.wait = null;
      s.knocked = -1;
      e.currentTarget.setPointerCapture(e.pointerId);
      setHeld(true);
      begin();
    }
    hand.to = clamp(hand.from + dx, toPx(now.current, 0), toPx(now.current, 2));
    follow(0);
    if (reducedMotion()) draw();
    else wake();
  };

  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    const s = sim.current;
    const hand = s.hand;
    if (hand?.id !== e.pointerId) return;
    release();
    if (hand.dragging) {
      // Let go over the slot: it drops. Let go over a full column: it knocks and stays.
      if (hand.to > now.current.x[3]) return glideTo(2);
      const c = toPx(now.current, s.at) < now.current.x[2] ? 0 : 1;
      const px = Math.abs(toPx(now.current, c) - toPx(now.current, s.at));
      const ask = s.knocked !== c;
      if (ask && reducedMotion()) knock(c);
      // It eases to the middle of the column, and knocks there if it has not yet.
      s.glide = { from: s.at, to: c, t: 0, ms: clamp(130 + px, 130, 240), knock: ask, quiet: true };
      setStop(c);
      return go();
    }
    const { x, y, onBlock, column } = spot(e);
    if (s.mode === "done") {
      begin();
      if (onBlock) wind(0);
      else if (column === 2) ripple(x, y);
    } else if (s.mode === "play" && (onBlock || column >= 0)) {
      begin();
      glideTo(onBlock ? Math.round(s.at) : column);
    }
  };

  /** The browser took the touch to scroll the page. A block that had only just stirred goes back. */
  const onPointerCancel = (e: PointerEvent) => {
    const s = sim.current;
    const hand = s.hand;
    if (hand?.id !== e.pointerId) return;
    release();
    if (!hand.dragging || Math.abs(toPx(now.current, s.at) - toPx(now.current, hand.at)) > 40) return;
    s.glide = { from: s.at, to: hand.at, t: 0, ms: 180, knock: false, quiet: true };
    go();
  };

  const hover = (lean: number, foot: number) => {
    const s = sim.current;
    if (reducedMotion() || s.arrive !== null || (s.leanTo === lean && s.pressTo === foot)) return;
    s.leanTo = lean;
    s.pressTo = foot;
    wake();
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey || !["ArrowRight", "ArrowLeft", "Home", "End"].includes(e.key)) return;
    e.preventDefault();
    begin();
    steer(e.key);
  };

  const steer = (key: string) => {
    const s = sim.current;
    if (s.mode === "done") {
      if (key === "ArrowLeft") wind(1);
      if (key === "Home") wind(0);
      return;
    }
    if (s.mode === "wind") s.key = key;
    if (s.mode !== "play") return;
    const at = s.glide ? s.glide.to : s.at;
    if (key === "End") glideTo(2);
    else if (key === "Home") glideTo(0);
    else if (key === "ArrowRight") glideTo(Math.min(2, Math.floor(at + 0.02) + 1));
    else glideTo(Math.max(0, Math.ceil(at - 0.02) - 1));
  };

  // ── Size, arrival, rest ────────────────────────────────────

  useLayoutEffect(() => {
    const host = box.current!.parentElement!;
    const measure = () => setWidth(host.clientWidth);
    measure();
    const sizes = new ResizeObserver(measure);
    sizes.observe(host);
    return () => sizes.disconnect();
  }, []);

  useLayoutEffect(() => {
    told.current.clear();
    look();
    draw();
  }, [g, draw, look]);

  // The lower banner is painted once while it is still out of sight, so that it does not stutter when it first shows.
  useEffect(() => {
    const paint = () => {
      const [up, left] = ["fallFolds", "runFolds"].map((id) => parts.current.get(id) as HTMLCanvasElement | undefined);
      if (!up || !left || told.current.has("fallFolds")) return; // it is down already
      const f: Folds = { depth: 0.1, drift: 0, fold: 1, short: 0, ripples: [] };
      paintUpright(up, strip(g), f);
      paintRun(left, strip(g), f);
    };
    if (!("requestIdleCallback" in window)) {
      const t = setTimeout(paint, 400);
      return () => clearTimeout(t);
    }
    const idle = requestIdleCallback(paint, { timeout: 3000 });
    return () => cancelIdleCallback(idle);
  }, [g]);

  useEffect(() => {
    const s = sim.current;
    const piece = box.current!;
    const eye = new IntersectionObserver(
      ([e]) => {
        const left = s.seen && !e.isIntersecting;
        s.seen = e.isIntersecting;
        look();
        if (s.seen && s.mode !== "done") wake();
        if (left) {
          cancelAnimationFrame(s.raf);
          s.raf = 0;
          // Turned back before the hole had sunk: that is still to come. Otherwise everything is finished.
          if (e.boundingClientRect.top < 0 || s.arrive === null || s.arrive > TICKED) live.current.settle();
          else if (s.arrive >= 0) s.arrive = TICKED;
          draw();
        } else if (s.arrive === -1 && e.isIntersecting) {
          if (e.intersectionRatio >= 0.45) {
            s.arrive = 0;
            wake();
          } else if (e.boundingClientRect.top < 0) {
            s.sunk = 1;
            s.arrive = null; // come upon from below: nothing is missing
            draw();
          }
        }
      },
      { threshold: [0, 0.45] }
    );
    eye.observe(piece);
    // One frame for each step of the page. Under the finished banner there is nothing to see.
    const onScroll = () => {
      if (!s.seen || reducedMotion()) return;
      look();
      if (s.mode !== "done") wake();
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      eye.disconnect();
      cancelAnimationFrame(s.raf);
      s.raf = 0;
    };
  }, [draw, wake, look]);

  const label = again ? "Start again" : "Show me";
  const busy = mode === "drop" || mode === "wind";

  return (
    <div ref={box} className={`relative select-none ${g.drawn ? "drawn" : ""}`} style={{ width: g.W, height: g.H }}>
      <p className="sr-only">
        A comparison of five companies already in the market: Amaha, YourDOST, Lissun, Wysa and Lyra Health. All five offer mental-health support and sell to businesses. The opening I found was early detection, and I picked
        Hyderabad's global capability centres to sell to first.
      </p>
      <p aria-live="polite" className="font-display absolute left-0 top-0 flex items-center font-bold text-[#1b2160]" style={{ width: g.phone ? g.W : g.W - 200, height: g.lineH, fontSize: g.size.line, lineHeight: 1.25 }}>
        <span>{LINES[line]}</span>
      </p>

      <div
        className={`absolute inset-x-0 [touch-action:pan-y] ${held ? "cursor-grabbing" : over && mode === "play" ? "cursor-pointer" : ""}`}
        style={{ top: g.blockY, height: g.boardY + g.boardH - g.blockY }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onPointerLeave={() => {
          setOver(false);
          hover(0, 0);
        }}
      >
        <div ref={part("board")} className="absolute left-0" style={{ top: -g.blockY, width: g.W, height: g.boardY + g.boardH }}>
          <Board g={g} part={part} />
          <div
            ref={part("block")}
            role="slider"
            tabIndex={0}
            aria-label="Slide CITTAA along the comparison"
            aria-orientation="horizontal"
            aria-valuemin={0}
            aria-valuemax={2}
            aria-valuenow={stop}
            aria-valuetext={STOPS[stop]}
            onKeyDown={onKeyDown}
            className={`absolute left-0 rounded-t-[4px] ${held ? "" : mode === "done" ? "cursor-pointer" : "cursor-grab"}`}
            style={{ top: g.blockY, width: g.blockW, height: g.blockH, willChange: "transform" }}
          >
            <div
              ref={part("foot")}
              className="absolute bg-[#84123f]"
              style={{ left: 0, right: 0, bottom: g.blockY + g.blockH - g.boardY, height: g.boardY - g.blockY - g.blockH + 14 }}
            />
            <div className="absolute inset-0 grid place-items-center rounded-t-[4px] bg-[#a81b58] text-white">
              <span ref={part("word")} className="font-display relative font-bold leading-none" style={{ fontSize: g.size.block }}>
                CITTAA
                <svg
                  ref={part("chevron")}
                  aria-hidden
                  viewBox="0 0 9 16"
                  fill="none"
                  stroke="#fff"
                  strokeWidth={3}
                  className="absolute top-1/2 -translate-y-1/2"
                  style={{ left: `calc(100% + ${g.phone ? 5 : 10}px)`, height: g.phone ? 13 : 16 }}
                >
                  <path d="M1.5 1.5 L7.5 8 L1.5 14.5" />
                </svg>
              </span>
            </div>
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={press}
        aria-disabled={busy}
        className="sewn !absolute"
        style={g.phone ? { left: 0, bottom: 0, width: g.W, height: 54 } : { right: 0, top: 0, width: 180, height: 54 }}
      >
        {label}
      </button>
    </div>
  );
}
