import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent } from "react";
import {
  AnimatePresence, animate, motion, motionValue, useAnimationControls, useMotionValue, useReducedMotion, useSpring,
  type AnimationPlaybackControls, type MotionValue,
} from "framer-motion";
import { BrickBody, BrickIcon } from "./SprintGameBrick";
import { CAST_CSS, CastMember } from "./SprintGameCast";
import {
  CAPACITY, CARD, CARDS, CAST, OBJ, TONES, joyOf, joyWords, judge, moodOf, usedBy, type CardId, type Who,
} from "./SprintGameData";
import { PushButton, VerdictPanel } from "./SprintGameVerdict";

type Phase = "demo" | "play" | "done";
type Say = { who: Who; text: string; key: number };
type Handle = Record<"x" | "y" | "r" | "o", MotionValue<number>>;

const SPRING = { type: "spring", stiffness: 420, damping: 30, mass: 0.9 } as const;
const GLIDE: [number, number, number, number] = [0.45, 0, 0.2, 1];
const ROWS = 3;

/** All geometry, worked out bottom-up from the box we are given. */
function measure(W: number, H: number) {
  const w = Math.min(W, 700);
  const compact = w < 440 || H < 560;
  const pad = compact ? 8 : w < 500 ? 12 : 18;
  const u = Math.floor((w - pad * 2 - 8) / CAPACITY);
  const trayW = u * CAPACITY + 8;
  const depth = compact ? 5 : 7;
  const stud = compact ? 5 : 7;
  const footH = compact ? 42 : 52;
  const footTop = H - pad - footH - 6;
  const headH = compact ? 25 : 42;
  const bubbleH = compact ? 27 : 36;
  const slot = w / CAST.length;
  const stack = (bh: number) => {
    const full = bh + depth + stud;
    const pitch = full + (compact ? 3 : 2);
    const trayH = full + (compact ? 7 : 11);
    const trayTop = footTop - (compact ? 9 : 14) - trayH;
    const labelTop = trayTop - (compact ? 20 : 25);
    const pileTop = labelTop - (compact ? 4 : 8) - pitch * ROWS;
    return { bh, full, pitch, trayH, trayTop, labelTop, pileTop, tableTop: pileTop - (compact ? 13 : 20) };
  };
  // A bust can't outgrow its slot, so in a narrow, tall box the bricks take the slack.
  const castMax = Math.round(slot * 1.25) - 8;
  const base = Math.max(35, Math.min(64, Math.round(H * 0.085)));
  const spare = stack(base).tableTop - headH - bubbleH - castMax;
  const { trayH, trayTop, ...rows } = stack(spare > 0 ? Math.min(72, base + Math.floor(spare / (ROWS + 1))) : base);
  const castH = Math.max(60, Math.min(castMax, rows.tableTop - headH - bubbleH));
  const castTop = rows.tableTop - castH;
  return {
    W, H, w, ox: (W - w) / 2, compact, u, depth, stud, ...rows, footH, footTop, bubbleH, slot, castH, castTop,
    bubbleTop: castTop - bubbleH,
    tray: { x: (W - trayW) / 2, y: trayTop, w: trayW, h: trayH },
  };
}
type Layout = ReturnType<typeof measure>;

function spotFor(id: CardId, sprint: CardId[], L: Layout) {
  const at = sprint.indexOf(id);
  if (at < 0) {
    const [col, row, tilt] = CARD[id].home;
    return { x: L.tray.x + 4 + col * L.u, y: L.pileTop + row * L.pitch, r: tilt };
  }
  return { x: L.tray.x + 5.5 + usedBy(sprint.slice(0, at)) * L.u, y: L.tray.y + (L.tray.h - L.full) / 2 - 1, r: 0 };
}

export default function SprintGame() {
  const reduce = !!useReducedMotion();
  const root = useRef<HTMLDivElement>(null);
  const [L, setL] = useState<Layout | null>(null);
  const [seen, setSeen] = useState(true);
  const [phase, setPhase] = useState<Phase>(reduce ? "play" : "demo");
  const [sprint, setSprintState] = useState<CardId[]>([]);
  const [say, setSay] = useState<Say>({ who: "ceo", text: "Mine first. It's urgent.", key: 0 });
  const [held, setHeld] = useState<CardId | null>(null);
  const [over, setOver] = useState(false);
  const [live, setLive] = useState("");

  const sprintRef = useRef<CardId[]>([]);
  const heldRef = useRef<CardId | null>(null);
  const layoutRef = useRef<Layout | null>(null);
  const laidOut = useRef<Layout | null>(null);
  const rejections = useRef(0);
  const sayKey = useRef(0);
  const idleTimer = useRef<number>();
  const replayBtn = useRef<HTMLButtonElement>(null);
  const brickEls = useRef<Partial<Record<CardId, HTMLButtonElement | null>>>({});
  const table = useAnimationControls();

  const [bricks] = useState(
    () =>
      Object.fromEntries(
        CARDS.map((c) => [c.id, { x: motionValue(0), y: motionValue(0), r: motionValue(0), o: motionValue(0) }]),
      ) as Record<CardId, Handle>,
  );

  // Everyone at the table watches the same point.
  const lookX = useMotionValue(300);
  const lookY = useMotionValue(400);
  const gx = useSpring(lookX, { stiffness: 160, damping: 22 });
  const gy = useSpring(lookY, { stiffness: 160, damping: 22 });

  const handX = useMotionValue(0);
  const handY = useMotionValue(0);
  const handO = useMotionValue(0);
  const handS = useMotionValue(1);

  const setSprint = useCallback((next: CardId[]) => {
    sprintRef.current = next;
    setSprintState(next);
  }, []);
  const hold = useCallback((id: CardId | null) => {
    heldRef.current = id;
    setHeld(id);
  }, []);
  const speak = useCallback((who: Who, text: string) => setSay({ who, text, key: ++sayKey.current }), []);

  // ── Size and visibility ──────────────────────────────────
  useLayoutEffect(() => {
    const el = root.current!;
    const read = () => {
      const next = measure(el.clientWidth, el.clientHeight);
      layoutRef.current = next;
      setL((prev) => (prev && prev.W === next.W && prev.H === next.H ? prev : next));
    };
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    const io = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { threshold: 0.15 });
    io.observe(el);
    return () => {
      ro.disconnect();
      io.disconnect();
    };
  }, []);

  // ── Bricks always travel to wherever the state says they live ──
  const settle = useCallback(
    (id: CardId, delay = 0) => {
      const lay = layoutRef.current;
      if (!lay) return;
      const b = bricks[id];
      const to = spotFor(id, sprintRef.current, lay);
      if (reduce) {
        const moved = b.x.get() !== to.x || b.y.get() !== to.y;
        b.x.set(to.x);
        b.y.set(to.y);
        b.r.set(to.r);
        if (moved) b.o.set(0);
        animate(b.o, 1, { duration: 0.25 });
        return;
      }
      animate(b.x, to.x, { ...SPRING, delay });
      animate(b.y, to.y, { ...SPRING, delay });
      animate(b.r, to.r, { ...SPRING, delay });
      animate(b.o, 1, { duration: 0.2, delay });
    },
    [bricks, reduce],
  );

  useEffect(() => {
    if (!L) return;
    const first = !laidOut.current;
    const resized = !first && laidOut.current !== L;
    laidOut.current = L;
    CARDS.forEach((c, i) => {
      if (heldRef.current === c.id) return;
      // Jump on resize: gliding in from the old, wider layout would scroll the page sideways.
      if (resized) {
        const b = bricks[c.id], to = spotFor(c.id, sprintRef.current, L);
        (["x", "y", "r"] as const).forEach((k) => {
          b[k].stop();
          b[k].set(to[k]);
        });
        return;
      }
      if (first && !reduce) {
        const to = spotFor(c.id, [], L);
        bricks[c.id].x.set(to.x);
        bricks[c.id].y.set(to.y - 46);
        bricks[c.id].r.set(to.r * 4);
      }
      settle(c.id, first && !reduce ? 0.15 + i * 0.07 : 0);
    });
  }, [L, sprint, bricks, settle, reduce]);

  // ── Rules ────────────────────────────────────────────────
  const add = useCallback(
    (id: CardId) => {
      const now = sprintRef.current;
      const total = usedBy(now) + CARD[id].cost;
      if (total > CAPACITY) {
        const lines = [`That makes ${total}. We have 8.`, "Bricks don't do overtime.", `Still ${total}. I counted twice.`];
        speak("eng", lines[rejections.current++ % lines.length]);
        if (!reduce) table.start({ x: [0, -7, 7, -4, 4, 0], transition: { duration: 0.38 } });
        settle(id);
        return;
      }
      setSprint([...now, id]);
      speak(CARD[id].who, CARD[id].yes);
    },
    [reduce, setSprint, settle, speak, table],
  );

  const remove = useCallback(
    (id: CardId) => {
      setSprint(sprintRef.current.filter((x) => x !== id));
      speak(CARD[id].who, CARD[id].no);
    },
    [setSprint, speak],
  );

  // Screen readers hear the outcome of the visitor's own moves, never the demo's.
  useEffect(() => {
    if (phase === "play" && say.key) setLive(`${say.text} ${usedBy(sprintRef.current)} of 8 used.`);
  }, [phase, say]);

  const takeOver = useCallback(() => {
    hold(null);
    setPhase("play");
    setSprint([]);
    speak("ceo", "So. Mine first, right?");
  }, [hold, setSprint, speak]);

  const ship = () => {
    if (phase !== "play") return;
    const v = judge(sprintRef.current);
    setPhase("done");
    speak(v.says.who, v.says.text);
    setLive(`Sprint shipped. Your kind of PM: ${v.name}. ${v.line}`);
    if (L) {
      lookX.set(L.W / 2);
      lookY.set(L.H * 0.7);
    }
  };
  useEffect(() => {
    if (phase === "done") replayBtn.current?.focus({ preventScroll: true });
  }, [phase]);

  const replay = (viaKeyboard: boolean) => {
    setPhase("play");
    setSprint([]);
    rejections.current = 0;
    speak("sales", "Quick one before you start…");
    if (viaKeyboard) requestAnimationFrame(() => brickEls.current.ceo?.focus({ preventScroll: true }));
  };

  // ── Self-playing demo ────────────────────────────────────
  const demoOn = phase === "demo" && seen && !reduce && !!L;
  useEffect(() => {
    if (!demoOn) return;
    let dead = false;
    const timers = new Set<number>();
    const running = new Set<AnimationPlaybackControls>();
    // Once cancelled a step never resolves, so nothing after it can run.
    const wait = (ms: number) =>
      new Promise<void>((done) => {
        const t = window.setTimeout(() => {
          timers.delete(t);
          if (!dead) done();
        }, ms);
        timers.add(t);
      });
    const run = (...list: AnimationPlaybackControls[]) => {
      running.clear();
      list.forEach((a) => running.add(a));
    };
    const lay = () => layoutRef.current!;

    const reach = async (id: CardId) => {
      const b = bricks[id];
      const tx = b.x.get() + CARD[id].cost * lay().u * 0.62;
      const ty = b.y.get() + lay().full * 0.62;
      run(animate(handX, tx, { duration: 0.55, ease: GLIDE }), animate(handY, ty, { duration: 0.55, ease: GLIDE }));
      lookX.set(tx);
      lookY.set(ty);
      await wait(600);
      animate(handS, 0.84, { duration: 0.12 });
      await wait(110);
    };
    const carry = async (id: CardId, x: number, y: number) => {
      const b = bricks[id];
      hold(id);
      const dx = handX.get() - b.x.get(), dy = handY.get() - b.y.get();
      const opt = { duration: 0.75, ease: GLIDE };
      run(
        animate(b.x, x, opt), animate(b.y, y, opt), animate(b.r, 0, { duration: 0.3 }),
        animate(handX, x + dx, opt), animate(handY, y + dy, opt),
      );
      lookX.set(x + dx);
      lookY.set(y + dy);
      await wait(780);
      hold(null);
      animate(handS, 1, { duration: 0.15 });
    };
    const put = async (id: CardId) => {
      await reach(id);
      const to = spotFor(id, [...sprintRef.current, id], lay());
      await carry(id, Math.min(to.x, lay().tray.x + 4 + (CAPACITY - CARD[id].cost) * lay().u), to.y);
      add(id);
    };
    const pull = async (id: CardId) => {
      await reach(id);
      const to = spotFor(id, [], lay());
      await carry(id, to.x, to.y);
      remove(id);
    };

    (async () => {
      handX.set(lay().W * 0.8);
      handY.set(lay().tray.y + lay().tray.h * 0.5);
      await wait(1100);
      animate(handO, 1, { duration: 0.3 });
      for (;;) {
        await put("ceo");
        await wait(1500);
        await put("ai");
        await wait(1500);
        await put("checkout");
        await wait(1700);
        speak("user", "Checkout still crashes, by the way.");
        await wait(1500);
        await pull("ceo");
        await wait(1100);
        await put("checkout");
        await wait(1700);
        await put("undo");
        await wait(2600);
        setSprint([]);
        speak("sales", "Quick one. It's urgent.");
        await wait(1900);
        speak("brand", "Ours is urgent AND trending.");
        await wait(1900);
      }
    })();

    return () => {
      dead = true;
      timers.forEach((t) => window.clearTimeout(t));
      running.forEach((a) => a.stop());
      handO.stop();
      handO.set(0);
      handS.set(1);
      hold(null);
      setSprint([]);
      CARDS.forEach((c) => settle(c.id));
    };
    // L: the hand and its brick are mid-glide to old coordinates, so a resize starts the demo over.
  }, [demoOn, L, add, remove, bricks, handO, handS, handX, handY, hold, lookX, lookY, setSprint, settle, speak]);

  useEffect(() => () => window.clearTimeout(idleTimer.current), []);

  // ── Pointer: tap to toggle, or drag ──────────────────────
  const drag = useRef<{ id: CardId; pid: number; px: number; py: number; bx: number; by: number; moving: boolean; over: boolean } | null>(null);
  const swallowClick = useRef(false);

  const onDown = (id: CardId) => (e: RPointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 || phase === "done") return;
    swallowClick.current = false;
    const b = bricks[id];
    drag.current = { id, pid: e.pointerId, px: e.clientX, py: e.clientY, bx: b.x.get(), by: b.y.get(), moving: false, over: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onMove = (e: RPointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    if (!d || d.pid !== e.pointerId || !L) return;
    const dx = e.clientX - d.px, dy = e.clientY - d.py;
    const b = bricks[d.id];
    if (!d.moving) {
      if (Math.hypot(dx, dy) < 7) return;
      d.moving = true;
      hold(d.id);
      b.x.stop();
      b.y.stop();
      b.r.stop();
      b.r.set(0);
    }
    b.x.set(Math.max(-8, Math.min(L.W + 8 - CARD[d.id].cost * L.u, d.bx + dx)));
    b.y.set(d.by + dy);
    d.over = d.by + dy + L.full * 0.6 > L.tray.y;
    setOver(d.over);
  };
  const onEnd = (e: RPointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    if (!d || d.pid !== e.pointerId) return;
    drag.current = null;
    if (!d.moving) return;
    swallowClick.current = true;
    const inTray = sprintRef.current.includes(d.id);
    const dropped = e.type === "pointerup";
    hold(null);
    setOver(false);
    if (dropped && d.over && !inTray) add(d.id);
    else if (dropped && !d.over && inTray) remove(d.id);
    else settle(d.id);
  };
  const onTap = (id: CardId) => () => {
    if (swallowClick.current) {
      swallowClick.current = false;
      return;
    }
    if (phase === "done") return;
    if (sprintRef.current.includes(id)) remove(id);
    else add(id);
  };

  const used = usedBy(sprint);
  const joy = joyOf(sprint);
  const verdict = useMemo(() => (phase === "done" ? judge(sprint) : null), [phase, sprint]);
  const c = !!L?.compact;

  return (
    <div
      ref={root}
      role="group"
      aria-label="You be the PM: a twenty second sprint planning game"
      className={`sg-root relative h-full w-full select-none font-sans text-ink ${seen ? "" : "sg-paused"}`}
      onPointerEnter={(e) => {
        window.clearTimeout(idleTimer.current);
        if (e.pointerType === "mouse" && phase === "demo") takeOver();
      }}
      onPointerLeave={(e) => {
        if (e.pointerType === "mouse" && phase === "play" && !reduce && !sprintRef.current.length)
          idleTimer.current = window.setTimeout(() => setPhase("demo"), 2500);
      }}
      onPointerDownCapture={() => phase === "demo" && takeOver()}
      onFocusCapture={(e) => {
        window.clearTimeout(idleTimer.current);
        if (phase === "demo" && e.target.matches(":focus-visible")) takeOver();
      }}
      onPointerMove={(e) => {
        if (phase === "demo") return;
        const r = e.currentTarget.getBoundingClientRect();
        lookX.set(e.clientX - r.left);
        lookY.set(e.clientY - r.top);
      }}
    >
      <style>{CAST_CSS}</style>
      <p className="sr-only" aria-live="polite">{live}</p>

      {L && (
        <>
          <header className="absolute flex items-baseline justify-between" style={{ left: L.ox + (c ? 4 : 6), right: L.ox + (c ? 4 : 6), top: 0 }}>
            <h2 className={`font-display font-semibold leading-none tracking-tight ${c ? "text-[19px]" : "text-[31px]"}`}>You be the PM.</h2>
            <p className={`text-ink-dim ${c ? "text-[12px]" : "text-[14.5px]"}`}>
              {c ? "All urgent. Only 8 studs fit." : "Everything is urgent. Only 8 studs fit."}
            </p>
          </header>

          {/* ── The room ── */}
          {CAST.map((m, i) => {
            const cx = L.ox + L.slot * (i + 0.5);
            const h = L.castH + 8;
            const wide = Math.min(L.slot * 1.02, h * 0.95);
            return (
              <div key={m.id} className="absolute" style={{ left: cx - wide / 2, width: wide, top: L.castTop, height: h }}>
                <CastMember
                  who={m.id}
                  mood={moodOf(m.id, sprint, phase === "done")}
                  gx={gx} gy={gy} cx={cx} cy={L.castTop + h * 0.45}
                  jump={say.who === m.id && !reduce ? say.key : 0}
                  index={i}
                />
              </div>
            );
          })}
          <Bubble say={say} L={L} reduce={reduce} />

          {/* ── The table ── */}
          <motion.div className="absolute inset-0" animate={table}>
            <Tabletop L={L} />

            <Mug L={L} />

            {CAST.map((m, i) => (
              <span
                key={m.id}
                aria-hidden
                className={`absolute z-[1] rounded-[4px] text-center font-semibold leading-none ${c ? "py-[3px] text-[12px]" : "py-[5px] text-[13px]"}`}
                style={{
                  width: c ? 46 : 66, left: L.ox + L.slot * (i + 0.5) - (c ? 23 : 33), top: L.tableTop - (c ? 8 : 11),
                  background: OBJ.paper, color: OBJ.ink, boxShadow: `inset 0 ${c ? -2 : -3}px 0 ${TONES[m.id].main}, 0 2px 3px rgba(60,35,10,.45)`,
                }}
              >
                {m.plate}
              </span>
            ))}

            <AnimatePresence initial={false}>
              {phase !== "done" && (
                <motion.div
                  key="board"
                  className="absolute inset-0"
                  exit={{ opacity: 0, transition: { duration: 0.15 } }}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                >
                  <div
                    className={`absolute flex items-baseline justify-between whitespace-nowrap ${c ? "text-[12px]" : "text-[13.5px]"}`}
                    style={{ left: L.tray.x + 2, width: L.tray.w - 4, top: L.labelTop, color: OBJ.woodText }}
                  >
                    <span className="font-semibold">{used === CAPACITY ? "This sprint is full" : `This sprint: ${used} of 8`}</span>
                    <span>{phase === "demo" ? (c ? "Demo. Tap to take over" : "Demo playing. Tap to take over") : c ? "Tap or drag" : "Tap a brick, or drag it in"}</span>
                  </div>

                  <div
                    className="absolute rounded-[12px]"
                    style={{
                      left: L.tray.x - 3, top: L.tray.y - 3, width: L.tray.w + 6, height: L.tray.h + 6,
                      background: OBJ.box,
                      boxShadow: `inset 0 0 0 3px ${over ? OBJ.paper : OBJ.boxEdge}, inset 0 9px 10px rgba(0,0,0,.4), 0 2px 0 rgba(255,255,255,.45)`,
                    }}
                  >
                    {Array.from({ length: CAPACITY }, (_, i) => (
                      <span
                        key={i}
                        className="absolute rounded-full"
                        style={{
                          left: 7 + (i + 0.5) * L.u - L.u * 0.24, width: L.u * 0.48, height: L.u * 0.48, top: "50%", marginTop: -L.u * 0.24,
                          background: OBJ.socket, boxShadow: `inset 0 2px 0 #87603F, 0 2px 0 ${OBJ.boxEdge}`,
                        }}
                      />
                    ))}
                  </div>

                  {CARDS.map((card, i) => {
                    const b = bricks[card.id];
                    const inTray = sprint.includes(card.id);
                    const lifted = held === card.id;
                    const asker = CAST.find((m) => m.id === card.who)!.name;
                    return (
                      <motion.button
                        key={card.id}
                        ref={(el) => { brickEls.current[card.id] = el; }}
                        type="button"
                        aria-pressed={inTray}
                        aria-label={`${card.title.replace(/\.$/, "")}, asked for by ${asker}. Costs ${card.cost} of 8.`}
                        onPointerDown={onDown(card.id)}
                        onPointerMove={onMove}
                        onPointerUp={onEnd}
                        onPointerCancel={onEnd}
                        onClick={onTap(card.id)}
                        className="sg-key group absolute left-0 top-0 cursor-grab rounded-[8px] text-left active:cursor-grabbing"
                        style={{
                          x: b.x, y: b.y, rotate: b.r, opacity: b.o,
                          zIndex: lifted ? 30 : inTray ? 10 : 11 + i, touchAction: "none", WebkitTouchCallout: "none",
                        }}
                      >
                        <BrickBody
                          tone={TONES[card.who]} cost={card.cost} w={card.cost * L.u - 3} h={L.bh} depth={L.depth} stud={L.stud}
                          className={`transition-transform duration-200 ${lifted ? "-translate-y-1 scale-[1.04]" : "[@media(hover:hover)]:group-hover:-translate-y-1"}`}
                        >
                          <BrickFace id={card.id} L={L} />
                        </BrickBody>
                      </motion.button>
                    );
                  })}

                  {/* ── Mood and ship ── */}
                  <div
                    className="absolute flex items-center"
                    style={{ left: L.tray.x, width: L.tray.w, top: L.footTop, height: L.footH, gap: c ? 12 : 22, color: OBJ.woodText }}
                  >
                    <div
                      className="min-w-0 flex-1"
                      role="meter"
                      aria-label="User happiness"
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={joy}
                      aria-valuetext={joyWords(joy)}
                    >
                      <div className={`flex items-baseline justify-between gap-2 whitespace-nowrap ${c ? "text-[12px]" : "text-[13.5px]"}`}>
                        {!c && <span>User happiness</span>}
                        <span className="font-semibold" style={{ color: OBJ.ink }}>{joyWords(joy)}</span>
                      </div>
                      <div
                        className={`relative mt-1.5 overflow-hidden rounded-full ${c ? "h-3" : "h-4"}`}
                        style={{ background: OBJ.box, boxShadow: "0 1px 0 rgba(255,255,255,.5)" }}
                      >
                        <motion.div
                          className="absolute inset-0 rounded-full"
                          style={{ background: joy >= 55 ? TONES.eng.main : joy >= 30 ? TONES.sales.main : TONES.ceo.main }}
                          initial={false}
                          animate={{ x: `${joy - 100}%` }}
                          transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 200, damping: 18 }}
                        />
                      </div>
                    </div>
                    <PushButton compact={c} onClick={ship} className={c ? "h-[36px] px-5 text-[14px]" : "h-[46px] px-9 text-[17px]"}>
                      Ship it
                    </PushButton>
                  </div>

                  {demoOn && (
                    <div className="pointer-events-none absolute inset-0 z-40 overflow-hidden" aria-hidden>
                      <motion.svg
                        viewBox="0 0 40 46"
                        className="absolute left-0 top-0"
                        style={{ x: handX, y: handY, opacity: handO, scale: handS, width: c ? 30 : 42, originX: 0.3, originY: 0 }}
                      >
                        <path
                          d="M12 4 C12 0.5 18 0.5 18 4 V19 C18 15 24 15.5 24 19 V21 C24 17.5 30 18 30 21.5 V23 C30 20 36 20.5 36 24 V32 C36 40 31 44 24 44 C17 44 14 41 11 36 L4 25 C2 21.5 6.5 19 9 22 L12 26Z"
                          fill="#fff" stroke={OBJ.ink} strokeWidth="2.4" strokeLinejoin="round"
                        />
                      </motion.svg>
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>

            {verdict && (
              <motion.div
                className="absolute z-20"
                style={{ left: L.ox + (c ? 7 : 14), width: L.w - (c ? 14 : 28), top: L.tableTop + (c ? 17 : 26), bottom: c ? 16 : 26 }}
                initial={{ opacity: 0, y: reduce ? 0 : 60, rotate: reduce ? 0 : -2 }}
                animate={{ opacity: 1, y: 0, rotate: 0 }}
                transition={reduce ? { duration: 0.3 } : { type: "spring", stiffness: 300, damping: 24 }}
              >
                <VerdictPanel ref={replayBtn} verdict={verdict} sprint={sprint} compact={c} width={L.w - (c ? 14 : 28)} height={L.H - L.tableTop - (c ? 33 : 52)} reduce={reduce} onReplay={replay} />
              </motion.div>
            )}
          </motion.div>
        </>
      )}
    </div>
  );
}

/** Birch top with a real front edge. */
function Tabletop({ L }: { L: Layout }) {
  const h = L.H - L.tableTop;
  const lip = L.compact ? 6 : 10;
  return (
    <div
      className={`absolute overflow-hidden ${L.compact ? "rounded-[14px]" : "rounded-[20px]"}`}
      style={{
        left: L.ox, width: L.w, top: L.tableTop, height: h, background: OBJ.wood,
        boxShadow: `inset 0 2px 0 #F2DAB6, inset 0 -${lip}px 0 ${OBJ.woodEdge}, 0 18px 30px -16px rgba(30,15,0,.6)`,
      }}
    >
      <svg className="absolute inset-x-0 top-0 w-full" height={h - lip} viewBox="0 0 600 440" preserveAspectRatio="none" aria-hidden>
        <g fill="none" stroke={OBJ.woodGrain} strokeWidth="1.6" opacity=".75">
          <path d="M0 34 C120 24 210 50 330 38 S520 22 600 36" />
          <path d="M0 74 C90 82 180 60 300 72 S500 92 600 76" />
          <path d="M0 122 C140 108 190 138 260 134 C330 130 350 104 430 112 S560 130 600 122" />
          <path d="M0 166 C140 176 190 158 262 160 C330 162 360 188 440 178 S560 158 600 168" />
          <path d="M250 147 C280 139 330 140 352 147 C330 156 280 156 250 147Z" />
          <path d="M0 214 C110 202 240 226 340 214 S520 206 600 218" />
          <path d="M0 262 C160 274 240 250 360 262 S540 276 600 260" />
          <path d="M0 312 C120 300 260 322 380 310 S540 304 600 314" />
          <path d="M0 362 C100 372 260 350 340 362 S520 374 600 360" />
          <path d="M0 408 C140 398 240 418 380 406 S540 402 600 410" />
        </g>
      </svg>
    </div>
  );
}

/** Somebody's coffee, seen from above. It has been a long meeting. */
function Mug({ L }: { L: Layout }) {
  const size = L.u * 1.3;
  return (
    <svg
      viewBox="0 0 100 100"
      className="pointer-events-none absolute overflow-visible"
      style={{ width: size, height: size, left: L.tray.x + 6.62 * L.u, top: L.pileTop + L.pitch * 2.42 - size / 2 }}
      aria-hidden
    >
      <circle cx="33" cy="56" r="38" fill="none" stroke={OBJ.woodEdge} strokeWidth="3" strokeDasharray="150 14 60 20" opacity=".45" />
      <g style={{ filter: "drop-shadow(0 7px 4px rgba(60,35,10,.45))" }}>
        <path d="M78 34 L94 22" stroke={OBJ.paperEdge} strokeWidth="13" strokeLinecap="round" />
        <circle cx="52" cy="50" r="38" fill={OBJ.paper} />
      </g>
      <circle cx="52" cy="50" r="31" fill={OBJ.boxEdge} />
      <circle cx="52" cy="52" r="29" fill="#7A4A28" />
      <path d="M36 42 C40 34 50 31 58 33" stroke="#B98253" strokeWidth="4" strokeLinecap="round" fill="none" />
    </svg>
  );
}

function BrickFace({ id, L }: { id: CardId; L: Layout }) {
  const { compact, bh } = L;
  const card = CARD[id];
  // In-between widths: keep the titles whole, drop the asides.
  const snug = !compact && (L.u < 69 || bh < 50);
  const tight = compact && L.u < 50;
  if (card.cost === 1)
    return (
      <span
        className={`w-full text-center font-bold leading-[1.1] ${tight ? "font-display text-[12px]" : "text-[13px]"}`}
        // One stud is about 30px wide on a phone, so it needs a narrower cut.
        style={tight ? { fontStretch: "80%" } : undefined}
      >
        {compact || snug ? <>Bigger<br />logo</> : card.title}
      </span>
    );
  const big = card.cost === 5;
  return (
    <span className={`flex w-full items-center justify-between ${compact ? (card.cost === 2 ? "px-1.5" : "gap-1.5 px-2") : card.cost === 2 ? "gap-1.5 px-3" : snug ? "gap-2 px-3" : "gap-2 px-3.5"}`}>
      <span className="min-w-0">
        <span
          className={`block font-bold tracking-[-0.01em] [text-wrap:balance] ${
            tight
              ? big ? "text-[14px] leading-[1.1]" : card.cost === 2 ? "text-[12px] leading-[1.05]" : "text-[12px] leading-[1.1]"
              : snug || compact
              ? big ? "text-[17px] leading-none" : "text-[13px] leading-[1.1]"
              : big ? "text-[20px] leading-none" : card.cost === 2 ? "text-[13.5px] leading-[1.08]" : "text-[14.5px] leading-[1.1]"
          }`}
        >
          {card.title}
        </span>
        {card.tag && !compact && card.id !== "sales" && (big || (card.cost > 2 && !snug)) && (
          <span className={`block whitespace-nowrap font-medium leading-none opacity-75 ${big ? `${snug ? "mt-1" : "mt-1.5"} text-[13px]` : "mt-1 text-[13px]"}`}>
            {card.tag}
          </span>
        )}
      </span>
      {(big || (!compact && !(snug && card.cost === 2))) && <BrickIcon id={id} size={Math.round(bh * (big ? 0.82 : card.cost === 2 ? 0.5 : 0.6))} />}
    </span>
  );
}

function Bubble({ say, L, reduce }: { say: Say; L: Layout; reduce: boolean }) {
  const i = CAST.findIndex((m) => m.id === say.who);
  const cx = L.ox + L.slot * (i + 0.5);
  const side = i < 2 ? "left" : i === 2 ? "mid" : "right";
  const inset = L.compact ? 24 : 38;
  const tail = { background: OBJ.paper };
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute z-10 flex"
      style={{
        top: L.bubbleTop, height: L.bubbleH,
        ...(side === "left" ? { left: Math.max(0, cx - inset) } : side === "right" ? { right: Math.max(0, L.W - cx - inset) } : { left: 0, right: 0, justifyContent: "center" }),
      }}
    >
      <motion.div
        key={say.key}
        className={`relative self-start whitespace-nowrap rounded-[10px] font-semibold ${L.compact ? "px-2.5 py-[3px] text-[12px]" : "px-3.5 py-1.5 text-[14px]"}`}
        style={{
          background: OBJ.paper, color: OBJ.ink, filter: "drop-shadow(0 0 .75px rgba(60,35,10,.7)) drop-shadow(0 2px 2px rgba(60,35,10,.28))",
          originX: side === "left" ? 0.15 : side === "right" ? 0.85 : 0.5, originY: 1,
        }}
        initial={{ opacity: 0, scale: reduce ? 1 : 0.6, y: reduce ? 0 : 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={reduce ? { duration: 0.2 } : { type: "spring", stiffness: 520, damping: 24 }}
      >
        {say.text}
        <span
          className="absolute -bottom-[5px] h-3 w-3 rotate-45 rounded-[2px]"
          style={side === "left" ? { ...tail, left: Math.min(inset, cx) - 6 } : side === "right" ? { ...tail, right: Math.min(inset, L.W - cx) - 6 } : { ...tail, left: "calc(50% - 6px)" }}
        />
      </motion.div>
    </div>
  );
}
