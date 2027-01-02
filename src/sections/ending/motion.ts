/** Moves everything in the last section. Draws only while something is moving and in sight. */
import { clamp, easeOut, lerp } from "../hero/PocketGeometry";
import { Layout, ease, span } from "./layout";

export interface Parts {
  root: HTMLElement | null;
  people: HTMLElement | null;
  business: HTMLElement | null;
  whole: HTMLElement | null;
  tagPeople: HTMLElement | null;
  tagBusiness: HTMLElement | null;
  gap: SVGGElement | null;
  fly: HTMLElement | null;
  sides: HTMLElement | null;
  flapL: HTMLElement | null;
  flapR: HTMLElement | null;
  halves: HTMLElement | null;
  lower: HTMLElement | null;
  tie: SVGSVGElement | null;
  after: HTMLElement | null;
}

/** The top of a name is never closer to the seam above than this, px. */
const UNDER = 14;
const ARRIVE = 900;
const LOCK = 200;
const THREAD = 420;
/** The letter, in ms from the press: folded in three, folded in half, tied, carried, dropped into the pocket. */
const THIRDS = 280;
const HALVED = 405;
const TIED = 690;
const THERE = 970;
const LANDED = 1060;
/** The mail app may cover the page, so it opens only after the letter has landed and the cloths have met. */
const OPENS = 1080;
const FILM = 1100;
/** If the picture stutters, the mail does not wait for it. */
const LATEST = 1300;
const BACK = 550;

type Mode = "arrive" | "film" | "sent" | "back";

const put = (el: HTMLElement | null, x: number, y: number) => {
  if (el) el.style.transform = x || y ? `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0)` : "none";
};

export class Ending {
  private mode: Mode = "arrive";
  /** How far the cloths have come, and how far the scroll says they should be. 0 to 1, never back. */
  private p = 0;
  private target = 0;
  /** ms since the cloths met. */
  private met = 0;
  private film = 0;
  private opened = false;
  private late = 0;
  private seen = false;
  /** The paper from the landing page is still in the air. The cloths wait for it to land. */
  private held = false;
  private id = 0;
  private last = 0;

  constructor(
    private parts: Parts,
    private g: Layout,
    still: boolean,
    private tell: { open: () => void; sent: () => void; back: () => void }
  ) {
    if (still) this.settle();
    this.paint();
  }

  private settle() {
    this.p = this.target = 1;
    this.met = LOCK + THREAD;
  }

  setLayout(g: Layout) {
    this.g = g;
    if (this.mode === "film" || this.mode === "back") this.skip();
    this.paint();
  }

  scrolled(target: number) {
    if (target <= this.target) return;
    this.target = Math.min(1, target);
    this.wake();
  }

  inSight(seen: boolean) {
    this.seen = seen;
    if (seen) this.wake();
  }

  hold(held: boolean) {
    this.held = held;
    // Their names come in with them, and are not left half under the header.
    for (const tag of [this.parts.tagPeople, this.parts.tagBusiness]) {
      if (!tag) continue;
      // Gone at once, back softly.
      tag.style.transition = held ? "none" : "";
      tag.style.opacity = held && this.p < 1 ? "0" : "";
    }
    if (!held) this.wake();
  }

  /** Ties up the letter and carries it to his pocket. `open` is called once on the way. */
  send() {
    this.settle();
    this.mode = "film";
    this.film = 0;
    this.opened = false;
    clearTimeout(this.late);
    this.late = window.setTimeout(() => this.openOnce(), LATEST);
    this.paint();
    this.wake();
  }

  /** The letter is already in his pocket, and the browser opens the mail by itself. */
  sendStill() {
    this.settle();
    this.mode = "sent";
    this.film = FILM;
    this.opened = true;
    this.paint();
  }

  takeBack(still: boolean) {
    this.mode = "back";
    this.film = 0;
    if (still) this.skip();
    else this.wake();
  }

  /** Whatever is moving is finished, now. */
  skip() {
    if (this.mode === "film") {
      this.film = FILM;
      this.openOnce();
      this.mode = "sent";
      this.paint();
      this.tell.sent();
    } else if (this.mode === "back") {
      this.mode = "arrive";
      this.paint();
      this.tell.back();
    }
  }

  destroy() {
    cancelAnimationFrame(this.id);
    clearTimeout(this.late);
    this.id = 0;
  }

  private openOnce() {
    if (this.opened) return;
    this.opened = true;
    clearTimeout(this.late);
    this.tell.open();
  }

  private get moving() {
    if (this.mode === "film" || this.mode === "back") return true;
    if (this.mode === "sent" || !this.seen || this.held) return false;
    return this.p < this.target || (this.p >= 1 && this.met < LOCK + THREAD);
  }

  private wake() {
    if (this.id || !this.moving) return;
    this.last = 0;
    this.id = requestAnimationFrame(this.tick);
  }

  private tick = (now: number) => {
    this.id = 0;
    const dt = this.last ? Math.min(now - this.last, this.mode === "arrive" ? 120 : 400) : 0;
    this.last = now;
    if (this.mode === "film") {
      this.film += dt;
      if (this.film >= OPENS) this.openOnce();
      if (this.film >= FILM) this.skip();
      else this.paint();
    } else if (this.mode === "back") {
      this.film += dt;
      if (this.film >= BACK) this.skip();
      else this.paint();
    } else {
      if (this.p < 1) this.p = Math.min(this.target, this.p + dt / ARRIVE);
      else this.met += dt;
      this.paint();
    }
    if (this.moving) this.id = requestAnimationFrame(this.tick);
  };

  paint() {
    const { mode, p, met } = this;
    const { phone } = this.g;
    let dx: number;
    let dy: number;
    let dip = 0;
    let whole: number;
    if (mode === "arrive") {
      const left = (1 - p) ** 1.5;
      dy = -(phone ? 70 : 180) * left;
      dx = (phone ? 110 : 260) * left;
      dip = 3 * Math.sin(Math.PI * clamp(met / LOCK));
      whole = clamp(met / LOCK);
    } else {
      const t = mode === "film" ? this.film : FILM;
      const out = easeOut(span(t, 0, THIRDS)) * (1 - ease(span(t, THERE - 60, LANDED - 20)));
      const k = phone ? 0.5 : 1;
      dy = -36 * k * out;
      dx = 48 * k * out;
      whole = t < THERE ? 1 - span(t, 0, 90) : span(t, THERE + 10, LANDED);
    }
    this.cloths(dx, dy, dip, whole);
    // The names came in with their cloths. They stay put when the cloths slip, or they would leave the window.
    // This one comes from above: it waits just under the seam for its cloth, so its words are never cut there.
    put(this.parts.tagPeople, 0, mode === "arrive" ? Math.max(dy, Math.min(0, UNDER - this.g.tags.top)) + dip : 0);
    put(this.parts.tagBusiness, mode === "arrive" ? dx : 0, dip);
    this.root("--crease", (1 - 0.2 * easeOut(p)).toFixed(3));

    // The thread comes out from behind him, goes under the card, and sews the blanks one after another.
    const t = mode === "film" ? this.film : mode === "back" ? this.rewound() : mode === "sent" ? FILM : 0;
    const sewn = met - LOCK;
    const gone = mode === "arrive" ? 0 : ease(span(t, 0, 120));
    for (let i = 0; i < 4; i++)
      this.root(`--s${i}`, (ease(span(sewn, (phone ? 0 : 110) + i * 62, (phone ? 0 : 110) + i * 62 + 120)) * (1 - gone)).toFixed(3));
    this.root("--faint", mode === "arrive" && sewn < THREAD ? "1" : "0");
    const run = ease(span(sewn, 0, 150));
    this.parts.gap?.setAttribute("stroke-dasharray", `0 ${gone.toFixed(3)} ${Math.max(0, run - gone).toFixed(3)} 2`);
    if (this.parts.gap) this.parts.gap.style.visibility = run > gone ? "visible" : "hidden";

    this.letter(mode === "arrive" ? -1 : t);
    const { after } = this.parts;
    if (after && mode !== "arrive") after.style.opacity = span(t, TIED + 20, TIED + 220).toFixed(3);
  }

  /** Taking the letter back is the same film, run backwards and faster. */
  private rewound() {
    const t = this.film / BACK;
    return t < 0.42 ? lerp(LANDED, TIED, ease(t / 0.42)) : lerp(TIED, 0, (t - 0.42) / 0.58);
  }

  private root(name: string, value: string) {
    const { root } = this.parts;
    if (root && root.style.getPropertyValue(name) !== value) root.style.setProperty(name, value);
  }

  private cloths(dx: number, dy: number, dip: number, whole: number) {
    const { people, business, whole: sharp } = this.parts;
    put(people, 0, dy + dip);
    put(business, dx, dip);
    put(sharp, 0, dip);
    if (sharp) sharp.style.opacity = whole.toFixed(3);
    for (const el of [people, business]) if (el) el.style.visibility = whole >= 1 ? "hidden" : "visible";
  }

  private letter(t: number) {
    const { fly, sides, flapL, flapR, halves, lower, tie } = this.parts;
    if (!fly || !sides || !flapL || !flapR || !halves || !lower || !tie) return;
    fly.style.visibility = t < 0 ? "hidden" : "visible";
    if (t < 0) return;
    const { paper, packet, phone } = this.g;
    fly.style.setProperty("--fold", span(t, 0, 150).toFixed(3));

    const turn = (el: HTMLElement, axis: string, k: number, lift: number) => {
      el.style.transform = k ? `translateZ(${lift}px) rotate${axis}(${(180 * k).toFixed(1)}deg)` : "none";
      el.style.setProperty("--shade", (Math.sin(Math.PI * Math.abs(k)) * 0.34).toFixed(3));
    };
    const flat = t >= THIRDS;
    sides.style.display = flat ? "none" : "block";
    halves.style.display = flat ? "block" : "none";
    turn(flapL, "Y", ease(span(t, 0, 190)), 0.4);
    turn(flapR, "Y", -ease(span(t, 95, THIRDS)), 0.8);
    turn(lower, "X", ease(span(t, THIRDS, HALVED)), 0.4);

    const k = ease(span(t, TIED, THERE));
    const scale = lerp(1, packet.scale, easeOut(span(t, TIED, THERE - 20)));
    const x0 = paper.x + paper.w / 2;
    const y0 = paper.y + paper.h / 4;
    const [x1, y1] = packet.above;
    // Low across his shirt, never near his face.
    const cx = phone ? x1 + 8 : lerp(x0, x1, 0.5);
    const cy = phone ? lerp(y0, y1, 0.35) : y1 - 12;
    const q = 1 - k;
    const drop = ease(span(t, THERE, LANDED)) * (packet.rest[1] - y1);
    const x = q * q * x0 + 2 * q * k * cx + k * k * x1;
    const y = q * q * y0 + 2 * q * k * cy + k * k * y1 + drop;
    fly.style.transform = `translate(${(x - x0).toFixed(2)}px,${(y - y0).toFixed(2)}px) scale(${scale.toFixed(4)}) rotate(${(Math.sin(Math.PI * k) * (phone ? 5 : 9) + k * 1.5).toFixed(2)}deg)`;
    fly.style.zIndex = t >= THERE ? "3" : "7";

    tie.style.visibility = t > HALVED ? "visible" : "hidden";
    const wide = lerp(3.4, 2.6 / packet.scale, span(scale, 1, packet.scale));
    tie.style.setProperty("--wide", wide.toFixed(2));
    const draw = (i: number, a: number, b: number) =>
      tie.style.setProperty(`--d${i}`, ((1 - ease(span(t, a, b))) * 1.05).toFixed(3));
    draw(0, HALVED, 500);
    draw(1, 495, 585);
    draw(2, 580, TIED);
  }
}
