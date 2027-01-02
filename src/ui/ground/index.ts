import { onRevive } from "../revive";
import { Page, covered, onPageMeasure, onPageScroll, reducedMotion } from "../scroll/page";
import { STOPS } from "../thread/stops";
import { Folds } from "./folds";
import { Ikat } from "./ikat";
import { Air, Room, clamp, look, near, smooth, topOf } from "./kit";
import { Lint, patches } from "./lint";
import { Ground, PLAN } from "./plan";

/*
 * What lies behind every section: cloth on the loom behind the light ones, folds behind the dark ones, and
 * lint on the landing page. Scrolling stirs all of it, and within two seconds it has settled. Nothing here
 * takes a press, adds height or stands in front of anything.
 */

/** The scroll speed at which everything is stirred up as far as it goes, px/s. */
const FULL = 2200;
/** The dye sinks in above this line, as a part of the window. */
const LINE = 0.7;
const GUST = 1.6;
/** How far the cursor drags the threads of a margin, px, and how much of its own way that is. */
const DRAG = 26;
const TAKE = 0.4;

interface Layer {
  plan: Ground;
  sec: HTMLElement;
  host: HTMLElement;
  /** What the section's place on the page is read from. The curtain is pinned inside its section. */
  track: HTMLElement;
  top: number;
  H: number;
  stale: boolean;
  room?: Room;
  ikat?: Ikat;
  folds?: Folds;
  lint: Lint[];
  photos?: HTMLElement | null;
}

const STYLE =
  // No weight of its own: a section that is already placed or pinned stays as it is.
  ":where([data-ground]){position:relative;isolation:isolate}" +
  "@media (prefers-contrast:more),(forced-colors:active){[data-ground-host]{display:none}}";

/** `again` starts over, for when a section has been taken out of the page and put back new. */
function build(again: () => void): () => void {
  const still = reducedMotion();
  const layers: Layer[] = [];
  const style = document.createElement("style");
  style.textContent = STYLE;
  document.head.append(style);
  for (const plan of PLAN) {
    const sec = document.querySelector<HTMLElement>(plan.at);
    if (!sec) continue;
    sec.dataset.ground = "";
    const host = document.createElement("div");
    host.dataset.groundHost = "";
    host.setAttribute("aria-hidden", "true");
    host.style.cssText = "position:absolute;inset:0;z-index:-2;overflow:clip;pointer-events:none;contain:strict";
    sec.append(host);
    layers.push({
      plan,
      sec,
      host,
      track: plan.scene === "curtain" ? sec.parentElement! : sec,
      top: 0,
      H: 0,
      stale: true,
      ikat: plan.ikat && new Ikat(host, plan.ikat),
      folds: plan.folds && new Folds(host, plan.folds),
      lint: [],
      photos: plan.scene === "curtain" ? sec.querySelector<HTMLElement>(":scope > h2 + *") : null,
    });
  }

  const air: Air = { alive: !still, y: -1, vh: 1, lead: 0, slip: 0, blow: 0, wave: 0, lift: 0, wind: 0, out: 0, rush: 0 };
  let speed = 0;
  let last = 0;
  let frame = 0;
  let timer = 0;
  let asleep = 0;
  let beat = 0;
  let page: Page;
  /** 0 everything, 1 half the lint, 2 the folds every third frame. */
  let spare = 0;
  let slow = 0;
  const opened = performance.now() + 300;

  const fit = (l: Layer) => {
    l.stale = false;
    const room = (l.room = look(l.sec));
    const hangs = STOPS.find((s) => s.at === l.plan.at);
    l.ikat?.fit(room, hangs?.side === -1 ? 1 : -1, hangs?.weaves ? (hangs.low ? 36 : 40) : 0);
    if (l.folds) {
      const stage = l.plan.scene === "landing" && room.things.find((t) => !t.text && t.w > 300 && t.h > 300 && t.x > 40);
      l.folds.fit(room, stage ? Math.ceil(stage.x) : room.W);
    }
    l.lint.forEach((p) => p.canvas.remove());
    l.lint = [];
    const { lint, scene } = l.plan;
    if (!lint || (still && !lint.lies)) return;
    const spots = patches(room, scene === "landing" ? "landing" : scene ? "events" : l.ikat ? "loom" : "cloth");
    const all = spots.reduce((s, p) => s + p.w * p.h, 0);
    const n = still ? 8 : lint.n[room.phone ? 1 : 0] * (room.H > 1600 ? room.H / 1100 : 1);
    l.lint = spots.map((p, i) => new Lint(l.host, p, lint, Math.max(still ? 1 : scene === "landing" ? 4 : 2, Math.round((n * p.w * p.h) / all)), 3 + i * 11, lint.dark === undefined ? undefined : (x, y) => l.folds!.shine(x, y)));
  };

  /** `rest`: nothing is stirred up any more, so this is the picture that stays. */
  const render = (now: number, dt: number, jumped: boolean, rest: boolean) => {
    const { y, vh } = air;
    let moving = false;
    layers.forEach((l, i) => {
      if (!l.sec.isConnected) return;
      const from = l.top - y;
      const to = from + l.H;
      if (from > vh * 1.7 || to < -vh * 0.7) {
        l.ikat?.release();
        l.folds?.release();
      }
      // Made ready half a window ahead.
      if (from > vh * 1.5 || to < -40) {
        l.lint.forEach((p) => p.clear());
        // Passed in one jump: it is dyed by the time anyone comes back.
        if (to < 0) {
          [l.ikat, l.folds].forEach((g) => g && (g.dyed = 1e6));
          l.ikat?.soak(0);
        }
        return;
      }
      const seen = from < vh + 30;
      // Laid out while the page is quiet. In the middle of a scroll only if there is nothing to show without it.
      if (!l.room && seen) fit(l);
      const { room } = l;
      if (!room) return;
      // Folds are soft and slow: nobody sees that they are drawn every second frame while the page moves.
      // Two sections in one window take turns, and so do the folds and the diamonds of one section. Every third on a phone.
      const turn = rest || jumped || (beat + i) % (spare > 1 || room.phone ? 3 : 2) === 0;

      // How far the dye has come. It never goes back.
      const done = still || jumped;
      if (l.ikat) {
        if (l.plan.ikat!.pass) {
          // Just behind the shuttle, which crosses here. The same sum as in the thread's own code.
          const c = smooth(clamp((0.82 - to / vh) / 0.36));
          const lane = clamp(room.L * 0.48, 9, 110);
          const x = lane + (room.W - 2 * lane) * c - (room.phone ? 25 : 46) + clamp((c - 0.97) / 0.03) * 320;
          l.ikat.dyed = Math.max(l.ikat.dyed, done && c > 0.5 ? 1e6 : c > 0 ? x : -1e6);
          if (l.ikat.soak(done ? 0 : dt)) moving = true;
        }
        if (seen || !l.ikat.there) l.ikat.draw(l.top, air, rest || !turn || !l.folds || !room.phone);
      }
      if (l.folds) {
        const f = l.folds;
        if (l.plan.folds!.vat) f.dyed = Math.max(f.dyed, done && seen ? 1e6 : LINE * vh - from);
        if (l.plan.scene === "landing" && !still) {
          // One gust as the page opens, in and out again.
          const t = (now - opened) / 1000 / GUST;
          f.gust = t > 0 && t < 1 ? 22 * Math.sin(Math.PI * Math.sqrt(t)) : 0;
          if (t < 1) moving = true;
        }
        if (l.plan.scene === "curtain") {
          const t = still ? 1 : smooth(clamp((1 - from / vh) / 0.85));
          f.tight = 0.45 + 0.55 * t;
          const gone = l.photos
            ? l.photos.scrollLeft - (parseFloat(l.photos.style.transform.match(/translateX\((-?[\d.]+)/)?.[1] ?? "0") || 0)
            : 0;
          f.slide = gone * 0.35;
        }
        if (seen || !f.canvas.width) f.draw(l.plan.scene === "curtain" ? y : l.top, air, room.phone, turn);
      }
      if (seen)
        for (const p of l.lint) {
          const top = l.plan.scene === "curtain" ? y + Math.max(from, Math.min(72, to - l.sec.offsetHeight)) : l.top;
          if (p.draw(top, air, dt, spare > 0)) moving ||= !still;
        }
    });
    return moving;
  };

  /** The cursor on the dyed margin. The threads under it go along, and spring back into line once it has left. */
  const hand = { on: null as Layer | null, l: null as Layer | null, x: 0, y: 0, tx: 0, from: 0, v: 0 };
  const feel = (e: PointerEvent) => {
    if (e.pointerType !== "mouse" || still) return;
    const y = e.clientY + page.y;
    const over =
      e.type === "pointermove"
        ? layers.find((l) => y > l.top && y < l.top + l.H && l.ikat?.column && e.clientX > l.ikat.column[0] - 16 && e.clientX < l.ikat.column[0] + l.ikat.column[1] + 16)
        : undefined;
    if (!over && !hand.on) return;
    if (over && over !== hand.on) {
      if (hand.l && hand.l !== over) hand.l.ikat!.hand.pull = 0;
      Object.assign(hand, { l: over, from: e.clientY, x: e.clientX });
    }
    Object.assign(hand, { on: over ?? null, tx: e.clientX, y: e.clientY });
    if (!tugging) {
      tugging = true;
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      frame = requestAnimationFrame(loop);
    }
  };
  let tugging = false;
  const tug = (dt: number) => {
    const h = hand.l?.ikat?.hand;
    if (!h) return false;
    const aim = hand.on ? clamp((hand.y - hand.from) * TAKE, -DRAG, DRAG) : 0;
    hand.x += (hand.tx - hand.x) * near(dt, 0.05);
    h.x = hand.x;
    if (hand.on) {
      // It never lags behind the hand by more than it can be dragged, so turning back is felt at once.
      if (Math.abs(hand.y - hand.from) * TAKE > DRAG) hand.from = hand.y - (Math.sign(hand.y - hand.from) * DRAG) / TAKE;
      hand.v = 0;
      h.pull += (aim - h.pull) * near(dt, 0.05);
    } else {
      // Back past its place once, and then it lies still.
      hand.v += (-190 * h.pull - 15 * hand.v) * dt;
      h.pull += hand.v * dt;
    }
    const busy = Math.abs(aim - h.pull) > 0.3 || Math.abs(hand.v) > 6 || (!!h.pull && Math.abs(hand.tx - hand.x) > 0.6);
    if (!busy) {
      h.pull = aim;
      if (!hand.on) hand.l = null;
    }
    return busy;
  };

  /** One frame. Called by the scroll itself and, while things settle, by our own loop: once for each. */
  const step = (now: number, force = false) => {
    // What the page's own listener has read already: asking the browser again would make it lay out the page again.
    const { y, vh } = page;
    // Twice in one frame only if the page was moved in between, as a jump from the menu does.
    if (now === last && y === air.y && !force) return;
    const first = air.y < 0;
    const gone = first ? 0 : y - air.y;
    const jumped = first || Math.abs(gone) > vh * 1.5;
    // After a rest the time since the last frame says nothing.
    const since = (now - last) / 1000;
    const dt = last && since > 0 && since < 0.25 ? Math.max(0.004, since) : 1 / 60;
    last = now;
    Object.assign(air, { y, vh });
    if (jumped || still) speed = air.lead = air.slip = air.blow = air.lift = air.wind = air.out = air.rush = 0;
    else {
      speed += (gone / dt - speed) * near(dt, 0.05);
      if (Math.abs(speed) < 4) speed = 0;
      // Going down, the header hides the part that is given up at the top.
      air.lead = Math.round(clamp(speed * 0.06, -80, 130));
      // Quick to be pulled out of place, slow to settle.
      const go = (is: number, aim: number, up: number, down: number) =>
        is + (aim - is) * near(dt, Math.abs(aim) > Math.abs(is) || aim * is < 0 ? up : down);
      air.slip = go(air.slip, clamp(speed * 0.03, -46, 46), 0.07, 0.26);
      // Cloth gives to a light wind already, and a strong one does not do much more.
      air.blow = go(air.blow, Math.sign(speed) * Math.sqrt(clamp(Math.abs(speed) / FULL)), 0.12, 0.34);
      air.lift = go(air.lift, clamp(Math.abs(speed) / 700), 0.08, 0.34);
      air.wind = go(air.wind, clamp(speed * 0.35, -420, 420), 0.1, 0.27);
      air.out = go(air.out, Math.abs(speed) > 250 ? 1 : 0, 0.09, 0.32);
      air.rush = go(air.rush, clamp((Math.abs(speed) - FULL) / 600), 0.1, 0.2);
      air.wave += Math.abs(air.blow) * 7 * dt * Math.sign(speed || 1);
      if (!speed) {
        if (Math.abs(air.slip) < 0.6) air.slip = 0;
        if (Math.abs(air.blow) < 0.012) air.blow = 0;
        if (air.lift < 0.015) air.lift = 0;
        if (Math.abs(air.wind) < 2) air.wind = 0;
        if (air.out < 0.02) air.out = 0;
        if (air.rush < 0.02) air.rush = 0;
      }
    }
    if (layers.some((l) => !l.sec.isConnected)) return again();
    beat++;
    const live = !!(speed || air.slip || air.blow || air.lift || air.wind || air.out || air.rush);
    tugging = tug(Math.min(dt, 0.04));
    const begun = performance.now();
    const drifting = render(now, Math.min(dt, 0.05), jumped, !live);
    const took = performance.now() - begun;
    // Our own drawing only. The rest of the page may be slow, and that is not for us to answer.
    slow = took > 4 ? slow + 1 : 0;
    if (slow >= 20 && spare < 2) {
      spare++;
      slow = 0;
    }
    if (import.meta.env.DEV) log(took, layers);
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    if (live || tugging) frame = requestAnimationFrame(loop);
    // Only lint is still adrift: thirty times a second is enough.
    else if (drifting) timer = window.setTimeout(() => (frame = requestAnimationFrame(loop)), now < opened + GUST * 1000 ? 0 : 24);
  };

  /** True when the last frame was drawn by the scroll. Then this one most likely will be too, a moment later. */
  let told = false;
  const loop = (now: number) => {
    clearTimeout(asleep);
    if (covered()) return void (asleep = window.setTimeout(() => (frame = requestAnimationFrame(loop)), 300));
    if (told) frame = requestAnimationFrame(loop);
    else step(now);
    told = false;
  };

  // Measuring and laying out a section takes a few milliseconds, so it is done ahead, one in each quiet moment.
  let quiet = 0;
  const later = window.requestIdleCallback ?? ((cb: () => void) => window.setTimeout(cb, 120));
  const ahead = () => {
    quiet = later(() => {
      const far = (l: Layer) => Math.max(l.top - air.y - air.vh, air.y - l.top - l.H);
      const next = layers.filter((l) => l.stale && l.sec.isConnected).sort((m, n) => far(m) - far(n))[0];
      if (!next) return void (quiet = 0);
      fit(next);
      ahead();
    });
  };

  // Words get wider or narrower when their letters arrive, without the section growing.
  let up = true;
  document.fonts?.ready.then(() => {
    if (!up) return;
    layers.forEach((l) => (l.stale = true));
    if (!quiet) ahead();
  });

  const clock = () => (document.timeline.currentTime as number) ?? performance.now();
  const here = (p?: Page) => {
    if (p) page = p;
    told = true;
    step(clock());
  };
  const slid = () => here();
  const offs = [
    onRevive(() => {
      layers.forEach((l) => [l.ikat, l.folds].forEach((g) => g?.again()));
      step(clock(), true);
    }),
    onPageMeasure((p) => {
      page = p;
      for (const l of layers) {
        l.top = topOf(l.track);
        const H = l.track.offsetHeight;
        const W = l.sec.clientWidth;
        // Only a section that has changed is laid out again.
        if (l.room && l.room.W !== W) l.room = undefined;
        if (H !== l.H || !l.room) l.stale = true;
        l.H = H;
      }
      // What is in the window has just changed its shape, as when a question is opened: in the same frame.
      if (air.y >= 0) {
        layers.forEach((l) => l.stale && l.sec.isConnected && l.top < p.y + p.vh && l.top + l.H > p.y && fit(l));
        step(clock(), true);
      }
      if (!quiet) ahead();
    }),
    onPageScroll(here),
  ];
  const main = document.getElementById("main");
  main?.addEventListener("pointermove", feel, { passive: true });
  main?.addEventListener("pointerleave", feel);
  const photos = layers.find((l) => l.photos)?.photos;
  photos?.addEventListener("scroll", slid, { passive: true });

  return () => {
    up = false;
    offs.forEach((off) => off());
    layers.forEach((l) => (l.stale = false));
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    clearTimeout(asleep);
    photos?.removeEventListener("scroll", slid);
    main?.removeEventListener("pointermove", feel);
    main?.removeEventListener("pointerleave", feel);
    for (const l of layers) {
      l.ikat?.release();
      l.folds?.release();
      l.lint.forEach((p) => p.clear());
      l.host.remove();
    }
    style.remove();
  };
}

/** While building the site only: window.__ground says what drawing costs. */
function log(took: number, layers: Layer[]) {
  const w = window as unknown as { __ground?: { t: number[]; bytes: () => number } };
  const g = (w.__ground ??= { t: [], bytes: () => 0 });
  g.t.push(took);
  if (g.t.length > 5000) g.t.splice(0, 2500);
  g.bytes = () => layers.reduce((s, l) => s + [...l.host.querySelectorAll("canvas")].reduce((a, c) => a + c.width * c.height * 4, 0), 0);
}

/** Lays the ground under the page. Returns the way to take it up again. */
export function mount() {
  let take = () => {};
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
  const again = () => {
    take();
    take = build(again);
  };
  again();
  calm.addEventListener("change", again);
  return () => {
    calm.removeEventListener("change", again);
    take();
  };
}
