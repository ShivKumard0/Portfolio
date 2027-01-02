/**
 * ONC case picture. You slide a phone over five crumpled bills. Each one goes flat inside its
 * screen, lands on the approver's desk, is stamped and falls into its own wallet on one card.
 * The last one is buried in other post, passes its deadline and moves up to the next person.
 * Then the card opens, one coin leaves the phone and drops into the wallet it is owed to.
 *
 * Only the phone follows the hand. A scan starts a clock for that bill, and everything that
 * happens to it afterwards is a function of the time since then: nothing can be undone by moving
 * back, and nothing can stop in mid air. One loop writes straight to transform, clip-path and
 * canvas, and only runs while something is moving and the piece is on screen.
 */
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent, PointerEvent as RPointerEvent } from "react";
import { useReducedMotion } from "framer-motion";
import { onRevive } from "../../ui/revive";
import { DYE, rng } from "../../ui/weave";
import { glideIntoView, useRoom } from "../../ui/stage/stage";
import { tellBusy, tellShown } from "../work/Marked";
import { passing, useRest } from "./rest";
import { clamp, easeInOut, easeOut, easeOutBack, lerp, span } from "../hero/UntangleGeometry";
import { BH, BILLS, BW, PAD, REPAID, STUCK, drawBill, dyeOf, makeSheet, mend } from "./OncBillsArt";
import type { Pt, Sheet } from "./OncBillsArt";
import { CardBack, CardFront, SHEEN } from "./OncBillsCard";
import { climb, onDesk, onHigh, plan } from "./OncPhoneLayout";
import type { Plan } from "./OncPhoneLayout";
import { Coin, Desks, Device, OnTop, Slip, WORDS, camera } from "./OncPhoneParts";
import type { Word } from "./OncPhoneParts";

const ALL = BILLS.map((_, k) => k);
const RAD = Math.PI / 180;
const SPECKS = 90;

/* ── times, ms ─────────────────────────────────────────────── */
/* since a scan */
const LAND = 620;
const TO_STAMP = 1120;
const BURIED = 1140;
/* since the stamp set off for a slip */
const INKED = 130;
const DROP = [330, 730];
const WEAVE = [380, 980];
const QUEUE = 320;
/* since the late one's clock started */
const DRAIN = 1400;
const CLIMB = [DRAIN + 120, DRAIN + 680];
const INKED2 = DRAIN + 1300; // "Late" is left standing on the taller desk long enough to be read
const DROP2 = [INKED2 + 200, INKED2 + 650];
const WEAVE2 = [INKED2 + 300, INKED2 + 850];
const OVER = INKED2 + 880;
/* from the last scan to the late one's clock, at least: time to read that they go for approval */
const SENT = 1500;
/* since the card began to open: one thing after the other */
const COIN = [740, 940, 1560]; // shows on the phone, leaves it, lands
const PAID = COIN[2] + 40;
const BUZZ = PAID + 200;
/** the line says it is approved together with the phone, and the next one comes when the money is in its wallet */
const HUSH = 120;
const TELL = BUZZ + 60;
const FINISHED = BUZZ + 980;

const CLOSE_MS = 520;
/* The bills and desks are there from the start; only the phone slides in, and later gives its one nudge. */
const SLIDE_IN = [150, 600];
const NUDGE = [1300, 1950];
/* on a touch screen one light goes over the card, once */
const GLINT = { after: 700, ms: 700 };
const ARRIVE_MS = 1950;
const AGAIN_MS = 640;
const ALONE_MS = 6000;
const PEEK_MS = 2400;
/** presses closer together than this are one press, and a run that has just begun is not wiped by the next one */
const ONE_PRESS = 600;
const JUST_BEGUN = 1500;

const SAY = [
  "Slide the phone over the bills.",
  "Nobody has looked at this one.",
  "Deadline passed. It moves up by itself.",
  "Tap a wallet to see its bill.",
  "This one was late, so it moved up.",
  "Now they go for approval.",
  "Approved. Now the money comes back.",
];
/** The line while the card opens and the money is on its way. */
const PAYING = 6;
const back = REPAID.map((k) => BILLS[k].say).join(" and ");

/** Where each thread lands in the cloth (fractions) and a little spread in time. */
const THREADS = BILLS.map((_, k) => {
  const random = rng(200 + k);
  return Array.from({ length: SPECKS }, () => ({ x: random(), y: random(), late: random(), arc: random() - 0.5 }));
});

const mix = (a: string, b: string, t: number) => {
  const at = (s: string, i: number) => parseInt(s.slice(1 + i * 2, 3 + i * 2), 16);
  return `rgb(${[0, 1, 2].map((i) => Math.round(lerp(at(a, i), at(b, i), t))).join()})`;
};
/** Last transform and opacity written to each element. */
const poses = new WeakMap<Element, string>();
const shades = new WeakMap<Element, number>();
/** The waiting card's patterns under the bare threads: at rest, and under the pointer. And how far it tilts. */
const FAINT = 0.2;
const CAUGHT = 0.45;
const TILT = 5;
const hump = (v: number) => Math.sin(Math.PI * v);
const quad = (a: Pt, c: Pt, b: Pt, t: number): Pt => [0, 1].map((i) => (1 - t) ** 2 * a[i] + 2 * t * (1 - t) * c[i] + t * t * b[i]) as Pt;
/** A little hop, a fall, and a small give at the bottom. */
const tip = (from: number, to: number, v: number) => from - 7 * hump(span(v, 0, 0.36)) + (to - from) * span(v, 0.14, 0.8) ** 2 + 6 * hump(span(v, 0.8, 1));

interface Glide { from: number; to: number; at: number; ms: number; scan: number }
interface Drag { id: number; grabbed: boolean; off: number; x: number; y: number; last: number; moved: boolean; touch: boolean; from: number; since: number }

const fresh = () => ({
  /** the clock all bills share; it only runs while something is on its way */
  t: 0,
  scan: ALL.map(() => -1),
  stamps: [] as { k: number; at: number }[],
  /** when the late one's clock starts, and when the card opens */
  clock: -1,
  finish: -1,
  end: 0,
  /** bill the phone was last taken to */
  at: -1,
});

export default function OncPhone() {
  const reduce = !!useReducedMotion();
  const { room, natural } = useRoom();
  const root = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [near, setNear] = useState(false);
  const [all, setAll] = useState(reduce);
  const [done, setDone] = useState(reduce);
  const [say, setSay] = useState(reduce ? 3 : 0);
  const [peeked, setPeeked] = useState(-1);
  const [loud, setLoud] = useState(false);
  const [looked, setLooked] = useState(false); // a wallet has been opened: the ending is not read out again

  const p = useMemo(() => (width ? plan(width, room, natural) : null), [width, room, natural]);
  const now = useRef(p);
  const els = useRef<Record<string, HTMLElement | SVGElement | null>>({});
  const reg = useCallback((k: string) => (n: HTMLElement | SVGElement | null) => void (els.current[k] = n), []);
  const sharp = useRef(0); // pixels per unit of the bill drawings, chosen once
  if (p && !sharp.current) sharp.current = clamp((window.devicePixelRatio || 1) * p.bill.sc * p.z * 1.15, 1.5, 2.2);
  const sheets = useRef<(Sheet | null)[]>(ALL.map(() => null));
  const drawn = useRef<string[]>([]);
  const inked = useRef(false);
  const drag = useRef<Drag | null>(null);
  const cardSeen = useRef(false); // nearly all of the piece is on screen, and the card is at its foot

  const sim = useRef({
    ...fresh(),
    /** the phone's centre */
    px: NaN,
    glide: null as Glide | null,
    lean: 0,
    run: false,
    wait: 0,
    /** ms since the bills began to drop in; -1 = not seen yet, Infinity = all there */
    arrive: reduce ? Infinity : -1,
    /** there is no mouse to catch the light with, so it passes once by itself: ms since the card came into view */
    glint: !reduce && window.matchMedia("(hover: none)").matches ? 0 : Infinity,
    again: false,
    /** 0 to 1 while everything is put back */
    close: -1,
    cleared: false,
    hover: -1,
    hoverV: ALL.map(() => 0),
    /** where the pointer is on that bill, from its corner */
    hoverAt: [0, 0] as Pt,
    tilt: [0, 0],
    tiltTo: [0, 0],
    /** the light on the waiting card, and the pocket under the pointer */
    sheen: 0,
    pocket: -1,
    pocketV: ALL.map(() => 0),
    peek: -1,
    peekLeft: 0,
    peekV: ALL.map(() => 0),
    acted: false,
    alone: 0,
    visible: false,
    /** the run nobody sees, before the piece comes on screen */
    trial: false,
    raf: 0,
    last: 0,
    slow: 0,
    /** place in SAY; -1 is no line at all */
    say: reduce ? 3 : 0,
    value: "",
    /** when the button was last pressed, and when it turned into "Start again" */
    pressed: -9999,
    turned: -9999,
  });

  /* ── draw one frame ──────────────────────────────────────── */
  const draw = useCallback(() => {
    const n = els.current;
    if (!p || !n.device) return;
    const s = sim.current;
    const { card, slip, device, bill, narrow } = p;
    if (Number.isNaN(s.px)) s.px = device.rest;
    // only what has changed is written, so things at rest cost nothing
    const put = (k: string, transform: string) => {
      const e = n[k];
      if (!e || poses.get(e) === transform) return;
      poses.set(e, transform);
      e.style.transform = transform;
    };
    const fade = (k: string, v: number) => {
      const e = n[k];
      if (!e || shades.get(e) === v) return;
      shades.set(e, v);
      // never quite nothing: it stays painted, so its first appearance costs no frame
      e.style.opacity = Math.max(0.001, v).toFixed(3);
    };
    const cutTo = (k: string, clip: string) => {
      const e = n[k];
      if (e && e.dataset.cut !== clip) e.style.clipPath = e.dataset.cut = clip;
    };

    const u = s.close < 0 ? 0 : easeInOut(s.close);
    const F = s.finish < 0 ? -1 : s.t - s.finish;
    const open = easeInOut(span(F, 200, 860)) * (1 - u);
    const c = s.clock < 0 ? -1 : s.t - s.clock;

    /* the card opens: its lips rise and uncover cloth that is already there */
    const top = lerp(card.top, card.openTop, open);
    const base = lerp(card.base, card.openBase, open);
    const mouth = top + card.lip;
    const seen = base - card.foot - mouth;
    const full = card.lip + card.cloth + card.foot;
    const dip = 3 * hump(span(F, COIN[2] - 20, COIN[2] + 190)); // the coin has weight
    put("cardLips", `translate3d(0,${(top - card.top + dip).toFixed(2)}px,0)`);
    put("cardFar", `translate3d(0,${(top - card.top).toFixed(2)}px,0)`);
    // a window that slides down over the cloth, and the cloth sliding back up inside it
    const hidden = top - (base - full) + card.lip / 2;
    put("cardPane", `translate3d(0,${(base - card.base + hidden).toFixed(2)}px,0)`);
    put("cardBody", `translate3d(0,${(-hidden).toFixed(2)}px,0)`);
    put("cardShade", `translate3d(0,${(base - card.base).toFixed(2)}px,0)`);
    // no perspective until it is tilted: switching it on repaints the whole card
    const tilted = s.tilt[0] || s.tilt[1];
    // closed, it turns about its own middle, which is lower than that of the open card
    const lower = (card.top + card.base - card.openTop - card.openBase) / 2;
    put(
      "deck",
      !tilted
        ? "none"
        : open > 0
          ? `perspective(1400px) rotateX(${(s.tilt[0] * open).toFixed(2)}deg) rotateY(${(s.tilt[1] * open).toFixed(2)}deg)`
          : `translateY(${lower}px) perspective(900px) rotateX(${s.tilt[0].toFixed(2)}deg) rotateY(${s.tilt[1].toFixed(2)}deg) translateY(${-lower}px)`
    );
    /* the light on it while it waits: under the pointer, or once across on a touch screen */
    const glint = span(s.glint, GLINT.after, GLINT.after + GLINT.ms);
    const passing = glint > 0 && glint < 1;
    fade("sheen", open > 0 || F >= 0 ? 0 : passing ? 1 : s.sheen);
    const room = SHEEN.w + 2 * (card.base - card.top) * Math.tan(SHEEN.lean * RAD);
    const shineX = (passing ? lerp(-room / 2, card.w + room / 2, glint) : card.w * (0.5 + s.tilt[1] / TILT / 2)) - SHEEN.w / 2;
    put("sheenBar", `translateX(${shineX.toFixed(1)}px) skewX(${-SHEEN.lean}deg)`);
    put("sheenGold", `skewX(${SHEEN.lean}deg) translateX(${(-shineX).toFixed(1)}px)`);
    ALL.forEach((k) => fade(`ghost${k}`, lerp(FAINT, CAUGHT, s.pocketV[k])));
    const light = F > BUZZ && F < FINISHED && u === 0 ? lerp(-20, 118, span(F, BUZZ, FINISHED)) : -20;
    fade("shine", light === -20 ? 0 : 1);
    const at = light === -20 ? 50 : light; // it waits, unseen, in the middle of the card: cut and painted already
    put("shine", `translate3d(0,${(base - card.base).toFixed(2)}px,0)`);
    cutTo("shine", `polygon(${at.toFixed(2)}% 0,${(at + 13).toFixed(2)}% 0,${(at - 3).toFixed(2)}% 100%,${(at - 16).toFixed(2)}% 100%)`);

    /* threads on their way to the cloth */
    const pen = (n.specks as unknown as HTMLCanvasElement | null)?.getContext("2d");
    if (pen && inked.current) {
      pen.clearRect(0, 0, p.W, p.H);
      inked.current = false;
    }
    const fly = (k: number, t: number, [ax, ay]: Pt) => {
      if (!pen || t <= 0 || t >= 1 || reduce || u > 0) return;
      inked.current = true;
      pen.lineCap = "round";
      const ink = dyeOf(k);
      for (let i = 0; i < (s.slow > 9 ? SPECKS / 3 : narrow ? SPECKS / 2 : SPECKS); i++) {
        const { x, y, late, arc } = THREADS[k][i];
        const land = 0.3 + 0.68 * (1 - y);
        const v = span(t, Math.max(0, land - 0.42 - late * 0.12), land);
        if (v <= 0 || v >= 1) continue;
        const a: Pt = [ax + late * (narrow ? 26 : 42), ay + (((i * 7) % 11) - 5)];
        const b: Pt = [card.x + (k + 0.06 + x * 0.88) * card.bw, mouth + y * seen];
        const pos = (w: number): Pt => [lerp(a[0], b[0], easeInOut(w)) + hump(w) * arc * 40, lerp(a[1], b[1], w * w * 0.75 + w * 0.25)];
        const [x1, y1] = pos(v);
        const [x0, y0] = pos(Math.max(0, v - 0.1));
        const d = Math.hypot(x1 - x0, y1 - y0) || 1;
        const len = Math.min(d, narrow ? 9 : 12) / d;
        pen.strokeStyle = v < 0.22 ? mix("#1f1d1a", ink, v / 0.22) : ink;
        pen.lineWidth = narrow ? 1.8 : 2.2;
        pen.beginPath();
        pen.moveTo(x1 - (x1 - x0) * len, y1 - (y1 - y0) * len);
        pen.lineTo(x1, y1 + 0.1);
        pen.stroke();
      }
    };

    const shown = Math.max(...s.peekV);
    const nearest = [...ALL].sort((a, b) => Math.abs(bill.xs[a] - s.px) - Math.abs(bill.xs[b] - s.px));
    const stampAt = (k: number) => s.stamps.find((e) => e.k === k)?.at ?? Infinity;

    ALL.forEach((k) => {
      const b = BILLS[k];
      const pk = s.peekV[k];
      const age = s.scan[k] < 0 ? -1 : s.t - s.scan[k];
      const late = k === STUCK;
      const since = late ? c - INKED2 : s.t - stampAt(k) - INKED; // since the stamp hit it
      const flat = easeOut(span(age, 60, 260));
      const feed = span(age, 260, LAND);
      const [deskX, deskY] = onDesk(p, k);

      /* the paper: crumpled on the table, and a flat copy at the same spot inside the phone's screen */
      const paper = n[`bill${k}`] as HTMLCanvasElement | null;
      const copy = n[`copy${k}`] as HTMLCanvasElement | null;
      const come = s.again ? span(s.arrive, k * 70, k * 70 + 320) : 1; // the first time they are there already
      let [x, y, r] = [lerp(bill.xs[k], deskX, easeInOut(feed)), lerp(bill.y, deskY, feed ** 1.6), b.rot * (1 - flat)];
      let [sx, sy] = [lerp(bill.sc, slip.w / BW, feed), lerp(bill.sc, slip.h / BH, feed)];
      // its own print goes first, then the slip's comes: never one over the other
      const print = 1 - span(age, 250, 330);
      const wipe = span(age, 330, 440);
      let seenBill = age < 0 ? span(come, 0, 0.3) : wipe < 1 ? 1 : 0;
      if (age < 0) {
        y -= 60 * (1 - come) ** 2 - 4 * hump(span(come, 0.75, 1)) + 4 * s.hoverV[k];
        r += (k % 2 ? 13 : -13) * (1 - easeOut(come)) - Math.sign(b.rot) * s.hoverV[k];
      }
      if (pk > 0) {
        // up out of its wallet, over to the free space, and open
        const go = easeInOut(span(pk, 0.06, 0.92));
        [x, y] = quad([slip.xs[k], top - slip.stand / 2], [lerp(slip.xs[k], p.show.x, 0.2), p.show.y - 70], [p.show.x, p.show.y], go);
        r = lerp(b.rot, b.rot * 0.35, go);
        sx = sy = lerp(bill.sc * 0.5, p.show.sc, easeOut(pk));
        seenBill = span(pk, 0, 0.18);
      }
      const pose = `translate3d(${(x - BW / 2 - PAD).toFixed(2)}px,${(y - BH / 2 - PAD).toFixed(2)}px,0) rotate(${r.toFixed(2)}deg) scale(${sx.toFixed(4)},${sy.toFixed(4)})`;
      const sheet = sheets.current[k];
      const depth = String(10 - nearest.indexOf(k));
      if (paper) {
        fade(`bill${k}`, sheet ? seenBill : 0);
        put(`bill${k}`, pose);
        // in the close row on a phone each one lies on the one before it, so the start of its words shows
        paper.style.zIndex = narrow && pk === 0 ? String(k + 1) : depth;
        cutTo(`bill${k}`, wipe > 0 && pk === 0 ? `inset(0 0 ${(PAD + wipe * BH).toFixed(1)}px 0)` : "none");
        const bent = pk > 0 ? 1 - easeInOut(span(pk, 0.3, 1)) : 1 - flat;
        const hv = pk > 0 || age >= 0 ? 0 : s.hoverV[k];
        const touch = hv > 0.02 ? { x: s.hoverAt[0], y: s.hoverAt[1], v: 0.92 * hv } : undefined;
        const key = bent.toFixed(2) + (pk > 0 ? "" : print.toFixed(1)) + (touch ? `|${Math.round(touch.x / 4)},${Math.round(touch.y / 4)},${hv.toFixed(1)}` : "");
        const ctx = sheet && seenBill > 0 && drawn.current[k] !== key ? paper.getContext("2d") : null;
        if (ctx && sheet) {
          drawBill(ctx, sheet, { light: BW, turn: b.rot * RAD, all: bent, ink: pk > 0 ? 1 : print, touch, lite: s.slow > 9 });
          drawn.current[k] = key;
        }
      }
      if (copy) {
        fade(`copy${k}`, sheet && feed < 1 && pk === 0 ? (age < 0 ? seenBill : 1) : 0);
        put(`copy${k}`, pose);
        copy.style.zIndex = depth;
        // as it is read, a box is drawn round the item and the amount
        const box = span(age, 40, 300);
        const key = box.toFixed(2);
        const ctx = sheet && drawn.current[k + 5] !== key ? copy.getContext("2d") : null;
        if (ctx && sheet) {
          drawBill(ctx, sheet, { light: BW, turn: 0, all: 0, ink: 1, box });
          drawn.current[k + 5] = key;
        }
      }

      /* the tidy slip */
      const dock: Pt = [slip.xs[k], top - lerp(slip.peep, slip.stand, open) + slip.h / 2];
      let [px, py, turn] = [x, y - 3 * hump(span(age, LAND, LAND + 140)), r];
      const fall = late ? span(c, DROP2[0], DROP2[1]) : span(s.t - stampAt(k), DROP[0], DROP[1]);
      if (age >= LAND) [px, py] = [deskX, deskY - 3 * hump(span(age, LAND, LAND + 140))];
      if (late && c >= DRAIN) {
        const e = easeInOut(span(c, CLIMB[0], CLIMB[1]));
        [px, py] = climb(p, k, e);
        px += 4 * Math.sin(span(c, DRAIN, DRAIN + 170) * Math.PI * 4);
        turn = 8 * hump(e) * (narrow ? -1 : 1);
      }
      py += 2.5 * hump(span(since, 0, 110));
      py -= 7 * easeOut(pk); // whose bill it is
      if (fall > 0) {
        if (late) {
          const from = onHigh(p);
          const m = easeInOut(fall) * 0.4 + fall ** 2 * 0.6;
          [px, py] = quad(from, narrow ? [from[0] + 90, deskY] : [lerp(dock[0], from[0], 0.35), from[1] - 60], dock, m);
          py += 6 * hump(span(fall, 0.86, 1));
          turn = (narrow ? 8 : -9) * hump(fall);
        } else {
          [px, py] = [dock[0], tip(py, dock[1], fall)];
          turn = (k % 2 ? -4 : 4) * hump(span(fall, 0, 0.8));
        }
      }
      if (fall >= 1 && REPAID.includes(k)) py += dip;
      const word: Word = since >= 0 ? "Approved" : late && c >= DRAIN ? "Late" : age >= LAND ? "Submitted" : "";
      put(`slip${k}`, `translate3d(${(px - slip.w / 2).toFixed(2)}px,${(py - slip.h / 2 + 34 * u).toFixed(2)}px,0) rotate(${turn.toFixed(2)}deg) scale(${age < LAND ? `${((BW * sx) / slip.w).toFixed(4)},${((BH * sy) / slip.h).toFixed(4)}` : 1})`);
      fade(`slip${k}`, wipe > 0 ? 1 - u : 0);
      cutTo(`slip${k}`, wipe > 0 && wipe < 1 ? `inset(${(100 * (1 - wipe)).toFixed(1)}% -4px -4px -4px)` : "none");
      fade(`tail${k}`, fall >= 1 ? 1 : 0);
      const label = n[`word${k}`];
      if (label) {
        if (label.dataset.word !== word || !label.firstChild) {
          label.dataset.word = word;
          label.textContent = word || " ";
          [label.style.background, label.style.color] = WORDS[word];
        }
        const ink = easeOut(span(since, 0, 190));
        label.style.transform = word === "Approved" && ink < 1 ? `rotate(${(-6 * (1 - ink)).toFixed(2)}deg) scale(${lerp(1.22, 1, ink).toFixed(3)})` : "none";
      }
      put(`paid${k}`, `translateY(${(101 * (1 - easeInOut(span(F, PAID, PAID + 260)))).toFixed(1)}%)`);

      /* its wallet is woven from the bottom up, out of the amount on the slip */
      const ink = late ? span(c, WEAVE2[0], WEAVE2[1]) : span(s.t - stampAt(k), WEAVE[0], WEAVE[1]);
      const w = span(ink, 0.27, 1) * (1 - u);
      const cut = w >= 1 ? 0 : w <= 0 ? card.cloth : card.cloth - Math.round((w * seen) / 4) * 4;
      const band = n[`band${k}`];
      const clip = `inset(${cut.toFixed(1)}px 0 0 0)`;
      if (band && band.dataset.clip !== clip) band.style.clipPath = band.dataset.clip = clip;
      put(`weft${k}`, `translate3d(0,${cut.toFixed(1)}px,0)`);
      fade(`weft${k}`, w > 0 && w < 1 ? 1 : 0);
      fly(k, ink, [px - slip.w / 2 + 10, py - slip.h / 2 + (narrow ? 34 : 40)]);

      /* the clock hangs on the late one until it is approved */
      if (late) {
        const on = age >= 0 ? span(age, 980, BURIED) * (1 - span(c, INKED2, INKED2 + 160)) * (1 - u) : 0;
        fade("clock", on > 0 ? 1 : 0);
        put("clock", `translate(${(px + slip.w / 2 + (narrow ? 4 : 5)).toFixed(2)}px,${(py - slip.h / 2 + (narrow ? 12 : 15)).toFixed(2)}px) rotate(${(12 * Math.sin(span(c, DRAIN, DRAIN + 240) * Math.PI * 5) * (1 - span(c, DRAIN, DRAIN + 240))).toFixed(1)}deg) scale(${on > 0 ? easeOutBack(on).toFixed(3) : 1})`);
        const gone = span(c, 0, DRAIN);
        n.ring?.setAttribute("stroke-dashoffset", gone.toFixed(3));
        n.ring?.setAttribute("stroke", gone < 0.55 ? DYE.turmeric : mix(DYE.turmeric, "#c4245f", span(gone, 0.55, 0.85)));
        put("minute", `rotate(${(720 * gone).toFixed(1)}deg)`);
        put("hour", `rotate(${(120 + 60 * gone).toFixed(1)}deg)`);

        /* other post is thrown on top of it, and shoved aside when it leaves */
        const shove = easeOut(span(c, CLIMB[0], CLIMB[0] + 260));
        [0, 1, 2].forEach((i) => {
          const v = age < 0 ? 0 : span(age, 700 + i * 100, 940 + i * 100);
          const [ex, ey] = [(1 - easeOut(v)) * (p.inside ? 16 : narrow ? 90 : 170), -(1 - v * v) * (p.inside ? 84 : narrow ? 40 : 74)];
          put(`post${i}`, `translate(${(deskX + ex + shove * [-9, 8, -3][i]).toFixed(2)}px,${(deskY + ey + shove * [3, 5, 7][i]).toFixed(2)}px) rotate(${((1 - v) * 26 + shove * [-5, 6, -3][i]).toFixed(2)}deg)`);
          fade(`post${i}`, u > 0 && F > 0 ? 0 : span(v, 0, 0.15) * (1 - u));
        });
        const walked = easeInOut(span(c, CLIMB[0], CLIMB[1]));
        n.trail?.setAttribute("d", walked > 0 && u === 0 ? `M${Array.from({ length: Math.ceil(walked * 24) + 1 }, (_, i) => climb(p, k, Math.min(walked, i / 24)).map((q) => q.toFixed(1)).join(" ")).join("L")}` : "");
        fade("trail", 1 - span(fall, 0, 0.7));
      }
    });

    /* the desks have done their work */
    const away = span(F, 0, 250) * (1 - u);
    const thud = s.again && s.arrive > 0 && s.arrive < Infinity ? span(s.arrive, 540, 760) : 0; // the last bill has come down
    for (const k of ["desks", "ontop"]) {
      fade(k, 1 - away);
      put(k, `translate3d(0,${(24 * away + 2 * hump(thud)).toFixed(2)}px,0)`);
    }
    // on a phone the taller desk comes in from the edge; beside the text it comes up where it stands
    const there = narrow ? easeOut(span(c, 0, 380)) * (1 - u) : 1;
    const [slide, sink] = p.inside ? [0, 16 * (1 - there)] : [-200 * (1 - there), 0];
    put("high", `translate(${slide.toFixed(1)}px,${sink.toFixed(1)}px)`);
    fade("high", p.inside ? there : 1);
    fade("stamp2", p.inside ? there : 1);

    /* the approver's stamp goes from slip to slip. It comes down beside the name and the amount, never on them */
    const beside = narrow ? 16 : 24;
    let [sx, up] = [p.desk.home, 0];
    s.stamps.forEach((e, i) => {
      const [before, after] = [s.stamps[i - 1]?.at ?? -Infinity, s.stamps[i + 1]?.at ?? Infinity];
      const start = Math.max(e.at - 220, before + INKED + 60);
      if (s.t < start) return;
      sx = lerp(sx, slip.xs[e.k] + beside, easeInOut(span(s.t, start, e.at + 60)));
      up = easeOut(span(s.t, start, start + 90)) * (1 - span(s.t, e.at + 60, e.at + INKED) ** 2);
      if (after - e.at < 900) up = Math.max(up, easeOut(span(s.t, e.at + INKED + 50, e.at + INKED + 130)));
      else {
        sx = lerp(sx, p.desk.home, easeInOut(span(s.t, e.at + INKED + 60, e.at + 620)));
        up = Math.max(up, hump(span(s.t, e.at + INKED + 50, e.at + 620)));
      }
    });
    if (u > 0) [sx, up] = [lerp(sx, p.desk.home, u), up * (1 - u)];
    const hop = 7 * hump(span(thud, 0.2, 1));
    put("stamp", `translate(${sx.toFixed(2)}px,${(p.desk.y - 1 - up * 24 - hop).toFixed(2)}px) rotate(${(up * 5).toFixed(2)}deg)`);

    const go = easeInOut(span(c, INKED2 - 240, INKED2 - 70)) - easeInOut(span(c, INKED2 + 70, INKED2 + 420));
    const up2 = Math.max(easeOut(span(c, INKED2 - 240, INKED2 - 140)) * (1 - span(c, INKED2 - 70, INKED2) ** 2), hump(span(c, INKED2 + 60, INKED2 + 420)));
    put("stamp2", `translate(${(lerp(p.high.home, p.high.slip + beside, go) + slide).toFixed(2)}px,${(p.high.y - 1 - up2 * 24 - hop + sink).toFixed(2)}px) rotate(${(up2 * 5).toFixed(2)}deg)`);

    /* the phone */
    const enter = s.again || s.arrive === Infinity ? 1 : s.arrive < 0 ? 0 : easeOut(span(s.arrive, SLIDE_IN[0], SLIDE_IN[1]));
    const nudge = s.acted || s.again || s.arrive === Infinity ? 0 : 12 * hump(easeInOut(span(s.arrive, NUDGE[0], NUDGE[1])));
    // beside the card it goes across first and down after, so it never passes in front of a slip
    const across = easeInOut(span(F, 0, 430)) * (1 - u);
    // on a phone it draws back as soon as the clock starts, so the late slip under it stands free
    const off = narrow ? Math.max(across, easeInOut(span(c, 0, 420)) * (1 - u)) : easeInOut(span(F, 260, 820)) * (1 - u);
    const aside = narrow ? easeInOut(shown) * off : 0;
    const buzz = F > BUZZ && F < BUZZ + 240 ? 2 * Math.sin(((F - BUZZ) / 240) * Math.PI * 8) : 0;
    const half = [device.w / 2, device.h / 2];
    const cx = lerp(s.px + nudge - 44 * (1 - enter), lerp(device.end.x, device.end.aside, aside), across) + buzz;
    const cy = lerp(device.y + half[1], device.end.y, off);
    const size = lerp(1, device.end.scale, off);
    const lean = s.lean * (1 - across);
    if (n.device) n.device.style.opacity = String(span(enter, 0, 0.4));
    put("device", `translate3d(${(cx - half[0]).toFixed(2)}px,${(cy - half[1]).toFixed(2)}px,0) rotate(${lean.toFixed(3)}deg) scale(${size.toFixed(4)})`);
    const eye = camera(p);
    put("lens", `translate(${half[0] - eye.x}px,${half[1] - eye.y}px) scale(${(1 / size).toFixed(5)}) rotate(${(-lean).toFixed(3)}deg) translate(${(-cx).toFixed(2)}px,${(-cy).toFixed(2)}px)`);
    const last = Math.max(...s.scan);
    const empty = s.scan.every((v) => v >= 0) ? s.t - last : -1; // since there was nothing left to scan
    // one screen has gone before the next one's words come
    fade("sent", span(empty, LAND - 80, LAND) * (1 - span(u, 0, 0.5)));
    fade("sentWords", span(empty, LAND, LAND + 130) * (1 - span(F, BUZZ - 170, BUZZ - 70)));
    fade("submitted", 1 - span(F, 0, 120));
    fade("approved", span(F, 120, 260));
    fade("papers", 1 - span(F, COIN[0] - 120, COIN[0])); // they turn into the money
    fade("message", span(F, BUZZ - 60, BUZZ + 60) * (1 - span(u, 0, 0.5)));

    /* the money: out of the phone, over, and down into the wallet it is owed to */
    REPAID.forEach((k) => {
      const v = span(F, COIN[1], COIN[2]);
      const [mx, my] = quad([cx, cy - 41 * size], [lerp(device.end.x, slip.xs[k], 0.8), top - slip.stand - (narrow ? 150 : 130)], [slip.xs[k], top + p.coin / 2 + 2], lerp(v, v * v, 0.45));
      const sunk = v > 0.5 ? clamp((my + p.coin / 2 - top) / p.coin) : 0;
      const out = F > COIN[0] && v < 1 && u === 0;
      fade(`coin${k}`, out ? 1 : 0);
      put(`coin${k}`, `translate3d(${mx.toFixed(2)}px,${my.toFixed(2)}px,0) scale(${out ? easeOutBack(span(F, COIN[0], COIN[0] + 150)).toFixed(3) : 1})`);
      put(`face${k}`, `perspective(300px) rotateY(${(360 * easeInOut(span(v, 0, 0.62))).toFixed(1)}deg)`);
      cutTo(`coin${k}`, sunk > 0 ? `inset(${-p.coin}px ${-p.coin}px ${(p.coin * (sunk - 0.5)).toFixed(1)}px ${-p.coin}px)` : "none");
    });
    put("glow", `translateY(${drag.current?.moved ? 5 : 0}px)`);
    const shot = Math.min(...s.scan.map((at) => (at >= 0 && s.t >= at ? s.t - at : Infinity)));
    fade("flash", reduce ? 0 : 0.5 * (1 - span(shot, 0, 140)));
    const snap = shot < 400 ? 4 * hump(span(shot, 0, 260)) : 0;
    [[1, 1], [-1, 1], [1, -1], [-1, -1]].forEach(([a, b], i) => put(`mark${i}`, `translate(${(a * snap).toFixed(2)}px,${(b * snap).toFixed(2)}px)`));

    if (s.trial) return;
    if (c >= CLIMB[1]) tellShown(root.current, 2); // the late one has moved up
    if (F >= 0) tellShown(root.current, 1); // all five are in their wallets
    /* words, only when they change */
    const next = u > 0 ? 0 : c < 0 ? (empty > 220 ? 5 : 0) : F >= TELL ? 3 : F >= HUSH ? PAYING : c >= DRAIN ? 2 : 1;
    if (next !== s.say) {
      s.say = next;
      setSay(next);
      setLoud(s.acted);
      setDone(next === 3);
    }
    const slider = n.slider;
    if (slider) {
      const k = s.at;
      const how = k < 0 ? "" : s.scan[k] < 0 || s.t < s.scan[k] ? "not scanned" : n[`word${k}`]?.dataset.word?.toLowerCase() || "scanned";
      const value = next === 3 ? `All five approved. ${back} is back on your card` : k < 0 ? "Not over a bill yet" : `${BILLS[k].item}, ${BILLS[k].say}, ${how}`;
      if (value !== s.value) {
        s.value = value;
        slider.setAttribute("aria-valuetext", value);
        slider.setAttribute("aria-valuenow", String(k + 1));
      }
    }
  }, [p, reduce]);

  /* ── the loop ────────────────────────────────────────────── */
  const drawRef = useRef(draw);
  drawRef.current = draw;

  const scan = useCallback((k: number, after = 0) => {
    const s = sim.current;
    if (s.scan[k] >= 0 || s.close >= 0) return;
    const at = s.t + after;
    s.scan[k] = at;
    s.at = k;
    s.end = Math.max(s.end, at + BURIED);
    if (k !== STUCK) {
      const from = Math.max(at + TO_STAMP, (s.stamps[s.stamps.length - 1]?.at ?? -Infinity) + QUEUE);
      s.stamps.push({ k, at: from });
      s.end = Math.max(s.end, from + WEAVE[1]);
    }
    if (s.scan.some((v) => v < 0)) return;
    // its clock only starts once the other four are approved
    s.clock = Math.max(s.scan[STUCK] + BURIED, s.stamps[s.stamps.length - 1].at + INKED + 150, Math.max(...s.scan) + SENT);
    s.finish = Math.max(s.clock + OVER, s.end);
    s.end = s.finish + FINISHED;
    s.run = false;
    s.turned = performance.now();
    setAll(true);
  }, []);

  const glideTo = useCallback((to: number, ms: number, then = -1) => {
    const s = sim.current;
    s.glide = { from: s.px, to, at: 0, ms: Math.abs(to - s.px) < 2 ? 1 : ms, scan: then };
  }, []);

  /** Nothing has been touched and nothing moves: the card may play with the light. */
  const calm = useCallback(() => {
    const s = sim.current;
    return s.arrive === Infinity && !s.end && s.close < 0 && !s.run && !s.glide && !drag.current;
  }, []);

  /** Moves everything one step. Returns true while anything is still on its way. */
  const advance = useCallback(
    (dt: number) => {
      const s = sim.current;
      const p = now.current;
      if (!p) return false;
      let busy = false;
      const was = s.px;
      if (s.close >= 0) {
        busy = true;
        s.close += dt / CLOSE_MS;
        if (s.close >= 1) Object.assign(s, fresh(), { close: -1, arrive: 0, again: true, cleared: false });
      } else if (s.t < s.end) {
        busy = true;
        s.t = Math.min(s.end, s.t + dt);
      }
      if (s.arrive >= 0 && s.arrive < Infinity) {
        busy = true;
        s.arrive += dt;
        if (s.arrive > (s.again ? AGAIN_MS : ARRIVE_MS)) s.arrive = Infinity;
      }
      if (s.acted || s.alone) s.glint = Infinity;
      else if (cardSeen.current && s.glint < GLINT.after + GLINT.ms && calm()) {
        busy = true;
        s.glint += dt;
      }
      const g = s.glide;
      const d = drag.current;
      if (g) {
        busy = true;
        g.at += dt;
        s.px = lerp(g.from, g.to, easeInOut(clamp(g.at / g.ms)));
        if (g.at >= g.ms) {
          s.glide = null;
          s.px = g.to;
          if (g.scan >= 0) scan(g.scan);
        }
      } else if (d && d.moved && !d.grabbed && d.since < 220) {
        // pressed away from the phone: it runs over to the hand
        busy = true;
        d.since += dt;
        s.px = lerp(d.from, clamp(d.last, p.device.rest, p.device.max), easeOut(clamp(d.since / 220)));
      } else if (s.run) {
        busy = true;
        s.wait -= dt;
        const k = s.scan.findIndex((v) => v < 0);
        if (k < 0) s.run = false;
        else if (s.wait <= 0) {
          glideTo(p.bill.xs[k], 380, k);
          s.at = k;
          s.wait = 140;
        }
      }
      // the parked phone steps aside so the late slip is in full view
      if (s.clock >= 0 && s.t >= s.clock && !s.cleared && !s.glide && !d) {
        s.cleared = true;
        if (p.narrow || s.px > p.device.clear) glideTo(p.device.clear, 420);
        busy = true;
      }
      // left alone: Lunch only, then the phone waits half over the next bill
      if (s.alone === 1 && s.scan[0] >= 0 && s.t >= s.scan[0] + TO_STAMP + WEAVE[1]) {
        s.alone = 2;
        glideTo(p.bill.xs[1] - 46, 700);
        busy = true;
      }

      const ease = (v: number, to: number, ms: number, close = 0.01) => {
        if (Math.abs(to - v) < close) return to;
        busy = true;
        return v + (to - v) * (1 - Math.exp(-dt / ms));
      };
      const speed = s.close >= 0 || s.finish >= 0 && s.t > s.finish ? 0 : clamp(((s.px - was) / dt) * 5, -4, 4);
      s.lean = reduce ? 0 : ease(s.lean, speed, 60, 0.03);
      s.hoverV = s.hoverV.map((v, k) => ease(v, s.hover === k && s.scan[k] < 0 ? 1 : 0, 70));
      if (!calm() && s.finish < 0) Object.assign(s, { tiltTo: [0, 0], pocket: -1 });
      // over the waiting card it follows at once and comes back slowly; over the finished one it is as it was
      const on = s.tiltTo[0] || s.tiltTo[1];
      s.tilt = s.tilt.map((v, i) => ease(v, s.tiltTo[i], s.finish >= 0 ? 120 : on ? 90 : 130, 0.02));
      s.sheen = ease(s.sheen, on && s.finish < 0 ? 1 : 0, 60);
      s.pocketV = s.pocketV.map((v, k) => ease(v, s.pocket === k ? 1 : 0, 70));
      if (s.peek >= 0 && s.peekV[s.peek] === 1) {
        busy = true;
        s.peekLeft -= dt;
        if (s.peekLeft <= 0) {
          s.peek = -1;
          setPeeked(-1);
        }
      }
      s.peekV = s.peekV.map((v, k) => {
        const to = s.peek === k ? 1 : 0;
        if (v === to) return v;
        busy = true;
        if (reduce) return to;
        return to ? Math.min(1, v + dt / 560) : Math.max(0, v - dt / 300);
      });
      return busy;
    },
    [reduce, scan, glideTo, calm]
  );

  const rest = useRest(root);
  const wake = useCallback(() => {
    const s = sim.current;
    if (s.raf || !s.visible) return;
    s.last = performance.now();
    const step = (time: number) => {
      if (rest.hold(wake)) return void (s.raf = 0);
      const gap = time - s.last;
      s.last = time;
      const busy = advance(clamp(gap, 1, 48));
      // a machine that keeps missing frames gets plainer shadows and fewer threads
      if (busy) s.slow = clamp(s.slow + (gap > 45 ? 1 : -0.5), 0, s.slow > 9 ? 99 : 10);
      drawRef.current();
      tellBusy(root.current, busy);
      s.raf = busy && s.visible ? requestAnimationFrame(step) : 0;
    };
    s.raf = requestAnimationFrame(step);
  }, [advance]);

  /** Reduced motion: whatever was started is finished at once. */
  const skip = useCallback(() => {
    const s = sim.current;
    if (s.glide) {
      s.px = s.glide.to;
      if (s.glide.scan >= 0) scan(s.glide.scan);
      s.glide = null;
    }
    s.t = s.end;
    drawRef.current();
  }, [scan]);

  useLayoutEffect(() => {
    const n = root.current?.parentElement;
    if (!n) return;
    const measure = () => setWidth(n.clientWidth);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(n);
    return () => ro.disconnect();
  }, []);

  // a new layout keeps the phone at the same place among the bills
  useLayoutEffect(() => {
    const s = sim.current;
    const old = now.current;
    now.current = p;
    if (!p) return;
    if (Number.isNaN(s.px)) s.px = p.device.rest;
    else if (old && old !== p) {
      s.glide = null;
      s.px = lerp(p.device.rest, p.device.max, span(s.px, old.device.rest, old.device.max));
      drawn.current = [];
    }
    if (reduce && !s.end && !s.acted) {
      ALL.forEach((k) => scan(k));
      s.t = s.end;
    }
  }, [p, reduce, scan]);

  // no deps on purpose: a React re-render must never leave a stale inline style behind
  useLayoutEffect(() => {
    draw();
    wake();
  });

  /* art: made in idle time once the piece is close, one bill at a time */
  useEffect(() => {
    const n = root.current;
    if (!n) return;
    let idle = 0;
    let timer = 0;
    let gone = false;
    const later = (f: () => void) => {
      idle = "requestIdleCallback" in window ? requestIdleCallback(f, { timeout: 250 }) : Number(setTimeout(f, 30));
    };
    // drawing a bill can cost a few frames, so it waits while another piece is moving in the window
    const inWay = (f: () => void) => {
      const fold = window.innerHeight;
      const { top } = n.getBoundingClientRect();
      // Nor does it stop the page while that runs past, as long as the piece itself is out of sight.
      if (top > fold && passing()) {
        timer = window.setTimeout(f, 100);
        return true;
      }
      if (top < fold * 1.5) return false; // it is needed soon
      const moving = [...document.querySelectorAll("[data-busy]")].some((e) => {
        const { top, bottom } = e.getBoundingClientRect();
        return e !== n && bottom > 0 && top < fold;
      });
      if (moving) timer = window.setTimeout(f, 300);
      return moving;
    };
    const make = () => {
      const k = sheets.current.findIndex((s) => !s);
      if (gone || inWay(make)) return;
      if (k < 0) return rehearse();
      if (sharp.current) {
        sheets.current[k] = makeSheet(k, sharp.current, 1);
        drawRef.current();
      }
      later(make);
    };
    // While it is still below the window the whole story runs through once in a few frames, so the graphics
    // card has met every kind of stroke, cut and turn before the first scan. Otherwise the first play stutters.
    const rehearse = () => {
      const s = sim.current;
      if (gone || reduce || s.visible || s.arrive !== -1 || s.acted || inWay(rehearse)) return;
      const stamps = ALL.slice(0, STUCK).map((k) => ({ k, at: TO_STAMP + QUEUE * k }));
      const clock = stamps[STUCK - 1].at + INKED + 200;
      const finish = clock + OVER;
      const acts = [150, 290, 390, 500, 660, 800, 1180, 1290, 1480, 1620, 1750, 2100, clock + 700, clock + CLIMB[0] + 200, clock + INKED2 + 50, clock + DROP2[0] + 200, clock + WEAVE2[0] + 300];
      const ends = [120, 420, 620, 820, 1150, 1480, PAID + 120, BUZZ + 30, BUZZ + 300, TELL + 100].map((f) => finish + f);
      const all = [...acts, ...ends];
      s.trial = true;
      const act = () => {
        const t = all.shift();
        const over = t === undefined || s.visible || gone;
        if (over) {
          Object.assign(s, fresh(), { tilt: [0, 0], sheen: 0 });
          s.trial = false;
        } else Object.assign(s, { tilt: t === acts[0] ? [2, 2] : [0, 0], sheen: t === acts[0] ? 1 : 0, scan: ALL.map(() => 0), stamps, clock, finish, t });
        drawRef.current();
        if (!over) requestAnimationFrame(act);
      };
      act();
    };
    const io = new IntersectionObserver(
      (list) => {
        if (!list[list.length - 1].isIntersecting) return;
        io.disconnect();
        setNear(true);
        later(make);
      },
      { rootMargin: "1400px" }
    );
    io.observe(n);
    return () => {
      gone = true;
      io.disconnect();
      clearTimeout(timer);
      if ("cancelIdleCallback" in window) cancelIdleCallback(idle);
      else clearTimeout(idle);
    };
  }, [reduce]);

  // the graphics went away and came back: the same moment, drawn again
  useEffect(
    () =>
      onRevive(() => {
        sheets.current.forEach((s) => s && mend(s));
        drawn.current = [];
        const specks = els.current.specks as unknown as HTMLCanvasElement | null;
        if (specks) {
          const r = specks.width / specks.clientWidth;
          specks.getContext("2d")?.setTransform(r, 0, 0, r, 0, 0);
        }
        drawRef.current();
      }),
    []
  );

  /* on screen or not; the first look; and what happens when nobody touches it */
  const alone = useRef(0);
  const settled = useRef(false); // enough of the piece is on screen to play by itself
  const waitAlone = useCallback(() => {
    clearTimeout(alone.current);
    const s = sim.current;
    if (!settled.current || s.acted || s.alone || reduce) return;
    alone.current = window.setTimeout(() => {
      const p = now.current;
      if (!p || s.acted || s.alone || s.scan[0] >= 0) return;
      s.alone = 1;
      glideTo(p.bill.xs[0], 620, 0);
      wake();
    }, ALONE_MS);
  }, [glideTo, reduce, wake]);
  useEffect(() => {
    const n = root.current;
    const s = sim.current;
    if (!n) return;
    const io = new IntersectionObserver(
      (list) => {
        // leaving and coming back can arrive together: only the last one is true now
        const e = list[list.length - 1];
        s.visible = e.isIntersecting;
        if (e.intersectionRatio >= 0.15 && s.arrive === -1) s.arrive = 0;
        settled.current = e.intersectionRatio >= 0.6;
        cardSeen.current = e.intersectionRatio >= 0.85;
        waitAlone();
        if (s.visible) wake();
      },
      { threshold: [0, 0.15, 0.6, 0.85] }
    );
    io.observe(n);
    return () => {
      io.disconnect();
      clearTimeout(alone.current);
      s.visible = false;
      cancelAnimationFrame(s.raf);
      s.raf = 0;
    };
  }, [wake, waitAlone]);

  /* ── controls ────────────────────────────────────────────── */
  const act = () => {
    const s = sim.current;
    clearTimeout(alone.current);
    if (!s.acted) glideIntoView(root.current);
    s.acted = true;
    s.visible = true; // it is being used, so it is on screen
    s.alone = 2;
    s.run = false;
    if (s.arrive < 0) s.arrive = 0;
    if (s.arrive < SLIDE_IN[1] && !s.again) s.arrive = SLIDE_IN[1]; // the phone is there as soon as it is wanted
  };
  const settle = () => (reduce ? skip() : wake());
  const goTo = (k: number, ms: number) => {
    const s = sim.current;
    if (!p) return;
    s.at = k;
    glideTo(p.bill.xs[k], ms, k);
    settle();
  };
  const toggle = () => {
    const s = sim.current;
    const now = performance.now();
    const again = now - s.pressed < ONE_PRESS;
    s.pressed = now;
    // already doing it, or the second press of two
    if (again || s.close >= 0 || s.run || (all && now - s.turned < JUST_BEGUN)) return;
    act();
    s.glide = null;
    if (!all) {
      if (reduce) ALL.forEach((k) => scan(k));
      s.run = !reduce;
      s.wait = 0;
      return settle();
    }
    s.peek = -1;
    s.tiltTo = [0, 0];
    setPeeked(-1);
    setLooked(false);
    setAll(false);
    if (reduce) {
      Object.assign(s, fresh(), { px: p?.device.rest, peekV: ALL.map(() => 0), cleared: false });
      return drawRef.current();
    }
    s.close = 0;
    if (p) s.finish >= 0 && s.t > s.finish + 820 ? (s.px = p.device.rest) : glideTo(p.device.rest, CLOSE_MS);
    wake();
  };

  /** The phone's way from a to b: every bill it passes over is scanned. */
  const sweep = (a: number, b: number) => {
    if (!p) return;
    const on = ALL.filter((k) => sim.current.scan[k] < 0 && Math.max(a, b) >= p.bill.xs[k] - p.bill.near && Math.min(a, b) <= p.bill.xs[k] + p.bill.near);
    (b < a ? on.reverse() : on).forEach((k, i) => scan(k, i * 70));
  };
  const stageX = (clientX: number) => (stage.current && p ? (clientX - stage.current.getBoundingClientRect().left) / p.z : 0);
  const reach = (x: number) => (p ? clamp(x, p.device.rest, p.device.max) : x);

  const onDown = (e: RPointerEvent<HTMLDivElement>) => {
    if (!p || (e.pointerType === "mouse" && e.button !== 0) || drag.current || sim.current.close >= 0) return;
    const s = sim.current;
    const x = stageX(e.clientX);
    const grabbed = Math.abs(x - s.px) < p.device.w / 2;
    drag.current = { id: e.pointerId, grabbed, off: grabbed ? x - s.px : 0, x: e.clientX, y: e.clientY, last: x, moved: false, touch: e.pointerType !== "mouse", from: s.px, since: 0 };
    e.currentTarget.setPointerCapture(e.pointerId);
    s.hover = -1;
    act();
    s.glide = null;
    settle();
  };
  const onMove = (e: RPointerEvent<HTMLDivElement>) => {
    const s = sim.current;
    const d = drag.current;
    if (!p) return;
    const x = stageX(e.clientX);
    if (!d) {
      if (e.pointerType !== "mouse" || reduce) return;
      const y = stage.current ? (e.clientY - stage.current.getBoundingClientRect().top) / p.z : 0;
      const over = Math.abs(x - s.px) < p.device.w / 2 ? -1 : ALL.findIndex((k) => Math.abs(x - p.bill.xs[k]) < 54 && Math.abs(y - p.bill.y) < 84 && s.scan[k] < 0);
      waitAlone();
      if (over < 0 && s.hover < 0) return;
      if (over >= 0) {
        // the same point on the sheet itself, which lies a little turned
        const [a, dx, dy] = [-BILLS[over].rot * RAD, (x - p.bill.xs[over]) / p.bill.sc, (y - p.bill.y) / p.bill.sc];
        s.hoverAt = [BW / 2 + dx * Math.cos(a) - dy * Math.sin(a), BH / 2 + dx * Math.sin(a) + dy * Math.cos(a)];
      }
      s.hover = over;
      return wake();
    }
    if (d.id !== e.pointerId) return;
    if (!d.moved) {
      if (Math.abs(e.clientX - d.x) < 6) return;
      d.moved = true;
      d.from = s.px;
    }
    const before = reach(d.last - d.off);
    d.last = x;
    const after = reach(x - d.off);
    if (d.grabbed || d.since >= 220 || reduce) s.px = after;
    sweep(before, after);
    if (s.scan.every((v) => v < 0)) s.at = -1;
    settle();
  };
  const onUp = (e: RPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (d?.id !== e.pointerId || !p) return;
    drag.current = null;
    const s = sim.current;
    if (d.moved) {
      if (!d.grabbed && d.since < 220) glideTo(reach(d.last), 220 - d.since);
      return settle();
    }
    // a tap: on a bill it scans that one, on the phone it scans the one next to it
    const x = d.grabbed ? s.px : d.last;
    const far = (k: number) => Math.abs(p.bill.xs[k] - x);
    const left = ALL.filter((k) => s.scan[k] < 0);
    // in the close row on a phone it is the sheet on top that was touched
    const on = p.narrow && !d.grabbed ? left.filter((k) => far(k) < (BW * p.bill.sc) / 2).pop() : undefined;
    const k = on ?? left.sort((a, b) => far(a) - far(b))[0];
    if (k !== undefined && (d.grabbed || far(k) < 58)) return goTo(k, 220);
    if (!d.grabbed) glideTo(reach(x), 220);
    settle();
  };
  // the finger was scrolling the page, not playing: the phone stays where it is
  const onCancel = (e: RPointerEvent<HTMLDivElement>) => {
    if (drag.current?.id === e.pointerId) drag.current = null;
    wake();
  };
  const onKey = (e: KeyboardEvent) => {
    const s = sim.current;
    const step: Record<string, number> = { ArrowRight: s.at + 1, ArrowUp: s.at + 1, ArrowLeft: s.at - 1, ArrowDown: s.at - 1, Home: 0, End: 4 };
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (!e.repeat) toggle();
    } else if (e.key in step) {
      e.preventDefault();
      if (s.close >= 0 || s.say === 3 || s.say === PAYING) return;
      act();
      goTo(clamp(step[e.key], 0, 4), 240);
    }
  };
  const onHover = (e: RPointerEvent) => {
    const s = sim.current;
    if (e.pointerType !== "mouse" || reduce || !p || p.narrow || !stage.current || !(done || calm())) return;
    const r = stage.current.getBoundingClientRect();
    if (!done) {
      const x = (e.clientX - r.left - p.card.x) / p.card.w;
      const y = (e.clientY - r.top - p.card.top) / (p.card.base - p.card.top);
      const over = x >= 0 && x < 1 && y >= 0 && y <= 1;
      if (!over && s.pocket < 0) return;
      s.pocket = over ? Math.floor(x * 5) : -1;
      s.tiltTo = over ? [-(y - 0.5) * 2 * TILT, (x - 0.5) * 2 * TILT] : [0, 0];
      waitAlone();
      return wake();
    }
    const x = (e.clientX - r.left - p.card.x - p.card.w / 2) / (p.card.w / 2);
    const y = (e.clientY - r.top - (p.card.openTop + p.card.openBase) / 2) / 190;
    s.tiltTo = Math.abs(x) < 1.1 && Math.abs(y) < 1.45 ? [-clamp(y, -1, 1) * 4, clamp(x, -1, 1) * 4] : [0, 0];
    wake();
  };
  const peek = (k: number) => {
    const s = sim.current;
    s.peek = s.peek === k ? -1 : k;
    s.peekLeft = PEEK_MS;
    setPeeked(s.peek);
    setLooked(true);
    act();
    wake();
  };

  if (!p) return <div ref={root} style={{ minHeight: 603 }} />;

  const { card, slip, device } = p;
  const pad = p.narrow ? 20 : 0; // a narrow picture is cut off just outside its column, where the page's margin ends
  const ratio = Math.min(1.5, window.devicePixelRatio || 1) * p.z;
  const told = peeked === STUCK ? 4 : say;
  const paper = (name: string) =>
    ALL.map((k) => (
      <canvas
        key={k}
        ref={(n) => {
          reg(`${name}${k}`)(n);
          if (!n || n.width !== 300) return;
          n.width = Math.round((BW + PAD * 2) * sharp.current);
          n.height = Math.round((BH + PAD * 2) * sharp.current);
          drawn.current[name === "bill" ? k : k + 5] = "";
        }}
        className="absolute left-0 top-0 max-w-none"
        style={{ width: BW + PAD * 2, height: BH + PAD * 2, opacity: 0.001, willChange: "transform, opacity" }}
      />
    ));

  return (
    <div
      ref={root}
      role="group"
      aria-label="Interactive picture. A phone scans five crumpled sample bills. Each is submitted, approved and filed in its own wallet on one RuPay card. One waits too long, passes its deadline and moves up to the next person, and its money comes back."
      className="relative isolate select-none"
      style={{ height: p.H * p.z, marginInline: -pad, overflowX: p.narrow ? "clip" : undefined }}
      onPointerMove={onHover}
      onPointerLeave={() => {
        const s = sim.current;
        s.tiltTo = [0, 0];
        s.hover = s.pocket = -1;
        wake();
      }}
    >
      <div ref={stage} className="absolute top-0" style={{ left: pad + p.left, width: p.W, height: p.H, transform: p.z === 1 ? undefined : `scale(${p.z})`, transformOrigin: "0 0" }}>
        <Sentence n={told} p={p} calm={reduce} />
        <p aria-live="polite" className="sr-only">
          {!loud || told < 0 || (say === 3 && looked && peeked !== STUCK) ? "" : `${say === 3 && !looked ? `${back} is back on your card. ` : ""}${SAY[told]}`}
        </p>

        {/* first in the tab order: the phone, as one slider */}
        <div
          ref={reg("device")}
          className="pointer-events-none absolute left-0 top-0"
          style={{ width: device.w, height: device.h, zIndex: 30, opacity: 0 }}
        >
          <div aria-hidden className="absolute inset-0">
            <Device p={p} reg={reg}>
              {/* filled below, once, so a re-render never touches it */}
              <Papers make={paper} name="copy" size={`${p.H}`} />
            </Device>
          </div>
          <div
            ref={reg("slider")}
            role="slider"
            tabIndex={0}
            aria-label="Slide the phone over the bills"
            aria-valuemin={0}
            aria-valuemax={5}
            aria-valuenow={0}
            onKeyDown={onKey}
            onFocus={() => clearTimeout(alone.current)}
            className="absolute inset-0"
            style={{ borderRadius: 24 }}
          />
        </div>
        <button type="button" onClick={toggle} className="sewn whitespace-nowrap" style={{ position: "absolute", zIndex: 41, left: p.btn.x, top: p.btn.y, width: p.btn.w, height: p.btn.h, minHeight: 0, padding: "2px 4px 0", fontSize: 17 }}>
          {all ? "Start again" : "Scan them for me"}
        </button>

        <div ref={reg("desks")} aria-hidden className="absolute left-0 top-0" style={{ zIndex: 1, willChange: "transform, opacity" }}>
          <Desks p={p} reg={reg} />
        </div>

        {/* the card, with the slips standing behind its lips */}
        <div ref={reg("deck")} className="pointer-events-none absolute left-0 top-0" style={{ width: p.W, height: p.H, zIndex: 10, willChange: "transform", transformOrigin: `${card.x + card.w / 2}px ${(card.openTop + card.openBase) / 2}px` }}>
          <div aria-hidden className="absolute inset-y-0" style={{ left: card.x, width: card.w, zIndex: 1 }}>
            <CardBack p={p} reg={reg} />
          </div>
          {ALL.map((k) => (
            <div key={k} ref={reg(`slip${k}`)} aria-hidden className="absolute left-0 top-0" style={{ width: slip.w, height: slip.h, opacity: 0.001, willChange: "transform, opacity", zIndex: 2 }}>
              <Slip k={k} p={p} reg={reg} />
            </div>
          ))}
          <div aria-hidden className="absolute inset-y-0" style={{ left: card.x, width: card.w, zIndex: 4 }}>
            <CardFront p={p} reg={reg} near={near} />
          </div>
          {done &&
            BILLS.map((b, k) => (
              <button
                key={b.pocket}
                type="button"
                aria-pressed={peeked === k}
                aria-label={`${b.pocket}: ${b.item}, ${b.say}. Show its bill.`}
                onClick={() => peek(k)}
                className="pointer-events-auto absolute cursor-pointer rounded-md"
                style={{ left: card.x + k * card.bw, top: card.openTop - slip.stand, width: card.bw, height: slip.stand + card.lip + card.cloth, zIndex: 6, outlineOffset: -3 }}
              />
            ))}
        </div>

        <div aria-hidden className="pointer-events-none absolute left-0 top-0" style={{ zIndex: 20 }}>
          <Papers make={paper} name="bill" size={`${p.H}`} />
        </div>
        <div ref={reg("ontop")} aria-hidden className="pointer-events-none absolute left-0 top-0" style={{ zIndex: 22, willChange: "transform, opacity" }}>
          <OnTop p={p} reg={reg} />
        </div>
        <canvas
          aria-hidden
          ref={(n) => {
            reg("specks")(n);
            if (!n) return;
            const [w, h] = [Math.round(p.W * ratio), Math.round(p.H * ratio)];
            if (n.width === w && n.height === h) return;
            n.width = w;
            n.height = h;
            n.getContext("2d")?.scale(ratio, ratio);
          }}
          className="pointer-events-none absolute left-0 top-0 max-w-none"
          style={{ width: p.W, height: p.H, zIndex: 25 }}
        />

        {REPAID.map((k) => (
          <div key={k} ref={reg(`coin${k}`)} aria-hidden className="pointer-events-none absolute left-0 top-0 h-px w-px" style={{ opacity: 0.001, willChange: "transform, opacity", transformOrigin: "0 0", zIndex: 32 }}>
            <div ref={reg(`face${k}`)} className="absolute left-0 top-0 h-px w-px" style={{ willChange: "transform", transformOrigin: "0 0" }}>
              <Coin d={p.coin} z={p.z} near={near} />
            </div>
          </div>
        ))}

        {/* the row of bills: press, drag or tap anywhere in it */}
        <div
          className={`absolute ${done ? "pointer-events-none" : "cursor-grab active:cursor-grabbing"}`}
          style={{ left: p.narrow ? -20 : -22, top: device.y - 2, width: p.narrow ? p.W + 40 : device.max + device.w / 2 + 22, height: device.h + 6, zIndex: 40, touchAction: "pan-y" }}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onCancel}
        />
      </div>
    </div>
  );
}

/** Five canvases that are drawn on by the loop; they stay mounted through every re-render. */
const Papers = memo(
  function Papers({ make, name }: { make: (name: string) => JSX.Element[]; name: string; size: string }) {
    return <>{make(name)}</>;
  },
  (a, b) => a.size === b.size
);

/** One sentence at a time; the old one fades before the next appears. */
function Sentence({ n, p, calm }: { n: number; p: Plan; calm: boolean }) {
  const [shown, setShown] = useState(n);
  useEffect(() => {
    if (n === shown) return;
    const t = setTimeout(() => setShown(n), calm ? 0 : 140);
    return () => clearTimeout(t);
  }, [n, shown, calm]);
  return (
    <p
      aria-hidden
      className="pointer-events-none absolute left-0 whitespace-nowrap font-display font-bold text-ink"
      style={{ zIndex: 24, opacity: n === shown ? 1 : 0, transition: "opacity .14s", top: p.say.y, width: p.say.w, fontSize: p.say.size, fontStretch: p.narrow ? "100%" : undefined, lineHeight: `${p.say.line}px` }}
    >
      {SAY[shown] ?? ""}
    </p>
  );
}
