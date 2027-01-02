import { forwardRef, useImperativeHandle, useLayoutEffect, useRef } from "react";
import { reducedMotion } from "../../ui/scroll/page";

/*
 * One question, and its answer on a letter folded in three. It is a plain details element: at rest the
 * answer is ordinary text on paper. Only while it moves do three flaps with copies of it stand in.
 */

const OPENING = 490;
const CLOSING = 300;
/** The last flap lands here, ms. The rest is its one bounce, and folding up skips it. */
const LANDS = 378;
/** Folded flat, less a little so that no two sheets lie in exactly the same place. */
const FOLDED = 177;

const clamp = (v: number) => Math.min(1, Math.max(0, v));
const drop = (v: number) => 1 - (1 - clamp(v)) ** 2;
/** Gathers speed until it lands. */
const fall = (v: number) => clamp(v) ** 1.9;
const sin = (deg: number) => Math.sin((deg * Math.PI) / 180);
const cos = (deg: number) => Math.cos((deg * Math.PI) / 180);

/** The angle of each flap against the one above it, `t` ms into the opening. */
const anglesAt = (t: number) => {
  const bounce = clamp((t - LANDS) / (OPENING - LANDS));
  return [
    -90 * (1 - clamp(t / 150) ** 1.3),
    FOLDED * (1 - fall((t - 55) / 205)),
    FOLDED * (1 - fall((t - 180) / (LANDS - 180))) + 14 * 4 * bounce * (1 - bounce),
  ];
};

/** Shade on a sheet, 0 to 1, for light that comes from above and in front. */
const shade = (deg: number, back: boolean) => clamp(1 - ((sin(deg) * 0.5 + cos(deg) * 0.87) * (back ? -1 : 1)) / 0.87);

/** The two gaps between lines where the letter folds. The middle is never the smallest part. */
function folds(letter: HTMLElement): [number, number] {
  const style = getComputedStyle(letter);
  const line = parseFloat(style.lineHeight);
  const top = parseFloat(style.paddingTop);
  const lines = Math.max(3, Math.round((letter.offsetHeight - top - parseFloat(style.paddingBottom)) / line));
  const third = Math.floor(lines / 3);
  return [top + third * line, top + (lines - third) * line];
}

const div = (className: string, parent: Element) => {
  const el = document.createElement("div");
  el.className = className;
  parent.append(el);
  return el;
};

/** Puts the three flaps in place of the letter. Returns how to pose them and how to take them away. */
function build(room: HTMLElement, letter: HTMLElement) {
  const gap = parseFloat(getComputedStyle(room).paddingBottom);
  const tall = letter.offsetHeight;
  const cuts = [0, ...folds(letter), tall];
  const stage = div("faq-stage", room);
  stage.setAttribute("aria-hidden", "true");
  const ground = div("faq-under", stage);
  const edge = div("faq-edge", stage);
  edge.style.height = `${tall}px`;
  let parent: Element = stage;
  const flaps = [0, 1, 2].map((i) => {
    const high = cuts[i + 1] - cuts[i];
    const flap = div("faq-flap", parent);
    flap.style.height = `${high}px`;
    flap.style.top = `${i ? cuts[i] - cuts[i - 1] : 0}px`;
    const front = div("faq-face", flap);
    const copy = letter.cloneNode(true) as HTMLElement;
    copy.style.cssText += `;position:absolute;left:0;right:0;margin:0;opacity:1;top:${-cuts[i]}px;height:${tall}px`;
    front.append(copy);
    const cast = div("faq-cast", front);
    const dim = div("faq-dim", front);
    const back = div("faq-face faq-back", flap);
    const backDim = div("faq-dim", back);
    parent = flap;
    return { flap, high, cast, dim, backDim };
  });
  letter.style.opacity = "0";

  return {
    pose(p: number) {
      const angles = anglesAt(p * OPENING);
      let world = 0;
      let y = 0;
      let z = 0;
      let low = 0;
      let off = 0;
      flaps.forEach((f, i) => {
        world += angles[i];
        y += f.high * cos(world);
        z += f.high * sin(world);
        low = Math.max(low, y);
        off = Math.max(off, Math.abs(z));
        f.flap.style.transform = `rotateX(${angles[i]}deg)`;
        // A flap just off the cloth is darkest at its fold.
        f.dim.style.opacity = `${Math.min(0.3, shade(world, false) * 0.3 + Math.max(0, sin(world)) * 0.7)}`;
        f.backDim.style.opacity = `${shade(world, true) * 0.3}`;
        // What the next flap throws on this one while it stands off it.
        f.cast.style.opacity = `${i < 2 ? Math.max(0, sin(angles[i + 1])) * 0.9 : 0}`;
      });
      // Its shadow is wide, soft and pale while the paper is high, thin and dark just before it lands.
      const high = clamp(off / 55);
      ground.style.transform = `translateY(${low}px) scale(${0.96 + 0.05 * high},${0.2 + 0.8 * high})`;
      ground.style.opacity = `${clamp(high * 7) * (1 - 0.55 * high)}`;
      // The edge it has at rest is there as soon as it lies flat, so nothing changes when it stops.
      edge.style.transform = `translateY(${low - tall}px)`;
      edge.style.opacity = `${clamp((p * OPENING - LANDS + 35) / 35)}`;
      // The rows below rest on the edge of the paper, so they move as it does.
      room.style.height = `${low + gap * drop(p * 2.4)}px`;
    },
    remove() {
      stage.remove();
      room.style.height = "";
      letter.style.opacity = "";
    },
  };
}

export interface LetterHandle {
  /** Folds it up. Says whether it was open. */
  close: () => boolean;
}

/** `onOpen` closes the others where only one may be open, and says whether one was. */
export const Letter = forwardRef<LetterHandle, { q: string; a: string; open: boolean; onOpen: () => boolean }>(
  function Letter({ q, a, open, onOpen }, ref) {
    const details = useRef<HTMLDetailsElement>(null);
    const room = useRef<HTMLDivElement>(null);
    const letter = useRef<HTMLParagraphElement>(null);
    const now = useRef({ shown: open, p: open ? 1 : 0, frame: 0, moving: null as ReturnType<typeof build> | null });

    const rest = () => {
      const s = now.current;
      cancelAnimationFrame(s.frame);
      s.p = s.shown ? 1 : 0;
      s.moving?.remove();
      s.moving = null;
      details.current!.open = s.shown;
      details.current!.removeAttribute("data-moving");
      details.current!.removeAttribute("data-trade");
    };

    const turn = (show: boolean, atOnce = reducedMotion()) => {
      const s = now.current;
      const el = details.current!;
      if (show === s.shown) return;
      s.shown = show;
      el.toggleAttribute("data-show", show);
      if (show) {
        el.open = true;
        el.toggleAttribute("data-trade", onOpen());
      }
      if (atOnce) return rest();
      s.moving ??= build(room.current!, letter.current!);
      el.setAttribute("data-moving", "");
      if (!show) s.p = Math.min(s.p, LANDS / OPENING);
      s.moving.pose(s.p);
      cancelAnimationFrame(s.frame);
      let last = performance.now();
      const tick = (time: number) => {
        const passed = Math.max(0, time - last) / (show ? OPENING : CLOSING);
        last = Math.max(last, time);
        s.p = clamp(s.p + (show ? passed : -passed));
        if (s.p === (show ? 1 : 0)) return rest();
        s.moving!.pose(s.p);
        s.frame = requestAnimationFrame(tick);
      };
      s.frame = requestAnimationFrame(tick);
    };

    useImperativeHandle(ref, () => ({
      close: () => {
        const was = now.current.shown;
        turn(false);
        return was;
      },
    }));

    // Keeps the two creases between lines of text, whatever the width. Also runs when the letter opens.
    useLayoutEffect(() => {
      const el = letter.current!;
      const crease = () => {
        if (!el.offsetHeight) return;
        folds(el).forEach((y, i) => el.style.setProperty(`--fold-${i + 1}`, `${y}px`));
      };
      crease();
      const sizes = new ResizeObserver(crease);
      sizes.observe(el);
      const s = now.current;
      return () => {
        sizes.disconnect();
        cancelAnimationFrame(s.frame);
      };
    }, []);

    return (
      <details
        ref={details}
        open={open}
        data-show={open ? "" : undefined}
        // The browser opens it by itself when a word is searched for on the page.
        onToggle={() => !now.current.moving && turn(details.current!.open, true)}
      >
        <summary
          className="font-display"
          onClick={(e) => {
            e.preventDefault();
            turn(!now.current.shown);
          }}
        >
          {q}
          <svg aria-hidden viewBox="0 0 20 20" stroke="currentColor" strokeWidth="3">
            <path d="M1 10h18" />
            <path d="M10 1v18" />
          </svg>
        </summary>
        <div ref={room} className="faq-room">
          <p ref={letter} className="faq-letter">{a}</p>
        </div>
      </details>
    );
  }
);
