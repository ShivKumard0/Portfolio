import { MouseEvent, useEffect, useLayoutEffect, useRef, useState } from "react";
import { minute, profile } from "../../data/content";
import type { ShortProps } from "../../ui/scroll/page";
import { copyText } from "../../utils/copy";
import { Picture } from "./Pictures";
import "./short.css";

const WIDE = "(min-width: 1080px) and (min-height: 570px)";
/** Where each line of `minute.also` leads, in its order. */
const ALSO = ["research", "projects", "gallery", "faq"];
const TEAM = "Send this to your team";

const OPEN = 940;
const CLOSE = 320;
const DROP = 180;
const SWING = 420;
const SETTLE = 120;

const ease = (x: number) => (1 - Math.cos(Math.PI * x)) / 2;
const cos = (deg: number) => Math.cos((deg * Math.PI) / 180);

/** A part's angle from moment to moment: over, a little past flat, and back to rest. */
const swing = (from: number, past: number) =>
  Array.from({ length: 28 }, (_, i) => {
    const t = (i / 27) * (SWING + SETTLE);
    return t < SWING ? from + (past - from) * ease(t / SWING) : past * (1 - ease((t - SWING) / SETTLE));
  });

/**
 * The fold, from closed to open. Every part lasts OPEN in all, so the same set played backwards closes it.
 * Light and shadow are worked out from the angle of the part that makes them. The first is the page going dark.
 */
function folds(root: HTMLElement, wide: boolean) {
  const move = (part: string, frames: PropertyIndexedKeyframes, delay: number, duration: number, easing = "linear") =>
    [...root.querySelectorAll(part)].map((el) =>
      el.animate(frames, { delay, duration, endDelay: OPEN - delay - duration, fill: "both", easing })
    );
  const turn = (angles: number[], delay: number, parts: Record<string, (deg: number) => string | number>) =>
    Object.entries(parts).flatMap(([part, at]) => {
      const values = angles.map(at);
      const frames = typeof values[0] === "number" ? { opacity: values } : { transform: values };
      return move(part, frames as PropertyIndexedKeyframes, delay, SWING + SETTLE);
    });
  const out = (deg: number) => Math.max(0, cos(deg));
  const shade = (deg: number) => 0.55 * (1 - Math.abs(cos(deg)));
  const cast = (deg: number) => 0.7 * Math.max(0, -cos(deg));
  const sag = (deg: number) => 2.5 * Math.sqrt(Math.max(0, 1 - cos(deg) ** 2));

  const drop = [
    move(".short-dim", { opacity: [0, 1] }, 0, 300),
    move(".short-stage", { opacity: [0, 1] }, 0, 50),
    move(".short-stage", { transform: ["translateY(-90px)", "none"] }, 0, DROP, "cubic-bezier(.45,.1,.6,1)"),
    // The shadow waits where the cloth will land.
    move(".short-shadow", { opacity: [0.2, 1], transform: ["translateY(90px)", "none"] }, 0, DROP, "cubic-bezier(.45,.1,.6,1)"),
    move(".short-x", { opacity: [0, 1] }, 780, 160),
  ];
  if (wide) {
    const spread = (deg: number) => `scaleX(${(1 + 2 * out(deg)) / 3})`;
    return [
      ...drop,
      // Folded, the left part lies on the right one: a hair's breadth between them keeps them from cutting through.
      turn(swing(176, -3), DROP, {
        ".short-l": (a) => `translateZ(${Math.abs(a) / 110}px) rotateY(${a}deg) skewY(${-sag(a)}deg)`,
        ".short-l .short-shade, .short-l .short-dusk": shade,
        ".short-r .short-cast": cast,
        ".short-shadow > :first-child": spread,
      }),
      turn(swing(-180, 3), DROP + 220, {
        ".short-r": (a) => `translateZ(${Math.abs(a) / 300}px) rotateY(${a}deg) skewY(${sag(a)}deg)`,
        ".short-r .short-shade, .short-r .short-dusk": shade,
        ".short-m .short-cast": cast,
        ".short-shadow > :last-child": spread,
      }),
    ].flat();
  }
  const flap = parseFloat(root.style.getPropertyValue("--flap"));
  const middle = root.clientHeight / 2;
  const head = root.clientHeight - flap;
  /** How far down the window the free edge is seen, at the perspective in short.css. */
  const edge = (deg: number) => {
    const near = 3600 / (3600 - flap * Math.sqrt(1 - cos(deg) ** 2));
    return Math.max(head, middle + (head + flap * cos(deg) - middle) * near);
  };
  return [
    ...drop,
    // It comes down softly, never past flat: the window's own edge would show beside it.
    turn(swing(176, 2), DROP, {
      ".short-b": (a) => `rotateX(${a}deg)`,
      ".short-b .short-shade, .short-b .short-dusk": shade,
      ".short-l .short-cast": cast,
      ".short-shadow > :first-child": (a) => `translateY(${Math.min(0, edge(a) - 2 * middle)}px)`,
    }),
    move(".short-bar", { transform: ["translateY(100%)", "none"] }, 680, 220, "cubic-bezier(.22,1,.36,1)"),
  ].flat();
}

/** Keeps the page dark while it goes to another section, then lets the light in there. */
function lift(dim: Element) {
  const veil = dim.cloneNode() as HTMLElement;
  veil.className = "short-dim short-veil";
  document.body.append(veil);
  const light = () => {
    veil.animate({ opacity: [1, 0] }, { duration: 260, easing: "ease-out", fill: "forwards" }).onfinish = () => veil.remove();
  };
  requestAnimationFrame(() => requestAnimationFrame(light));
}

/** Opens as the sheet arrives. Gives back the way to close it, which calls `then` once it is folded. */
function useFold(wide: boolean) {
  const dialog = useRef<HTMLDialogElement>(null);
  const moves = useRef<Animation[]>([]);
  const closing = useRef(false);

  const play = (rate: number, then?: () => void, dark = false) => {
    const root = dialog.current!;
    const sheet = root.querySelector(".short-sheet")!;
    const fresh = !moves.current.length;
    if (fresh) {
      const first = root.querySelector<HTMLElement>(".short-l")!;
      root.style.setProperty("--flap", `${Math.max(0, root.clientHeight - first.offsetHeight)}px`);
      root.dataset.turning = "";
      moves.current = folds(root, root.dataset.tall === undefined);
    }
    sheet.scrollTop = 0;
    if (dark) {
      const [dim, ...rest] = moves.current;
      if (fresh) dim.finish();
      moves.current = rest;
    }
    const all = moves.current;
    all.forEach((a) => {
      a.playbackRate = rate;
      a.play();
    });
    Promise.all(all.map((a) => a.finished)).then(
      () => {
        if (all !== moves.current || all[0].playbackRate !== rate) return;
        if (then) return then();
        all.forEach((a) => a.cancel());
        moves.current = [];
        delete root.dataset.turning;
      },
      () => {}
    );
  };

  useLayoutEffect(() => {
    const root = dialog.current!;
    root.showModal();
    root.querySelector<HTMLElement>(".short-name")!.focus({ preventScroll: true });
    if (!still()) play(1);
    return () => {
      moves.current.forEach((a) => a.cancel());
      moves.current = [];
      delete root.dataset.turning;
      root.close();
    };
  }, []);

  // A window turned or resized half way through: the parts have changed, so the sheet is simply open.
  useLayoutEffect(() => {
    if (closing.current || !moves.current.length || moves.current[0].currentTime === 0) return;
    moves.current.forEach((a) => a.finish());
  }, [wide]);

  /** `dark` leaves the page behind in the dark, for when it is about to go somewhere else. */
  const close = (then: () => void, dark = false) => {
    if (closing.current) return;
    closing.current = true;
    const root = dialog.current!;
    if (still() || !root.open) return then();
    const sheet = root.querySelector(".short-sheet")!;
    // Read down a phone, the fold is out of sight above. The sheet goes back up as it is.
    if (sheet.scrollTop > 60) {
      const end: KeyframeAnimationOptions = { duration: 200, fill: "forwards", easing: "ease-in" };
      if (!dark) root.querySelector(".short-dim")!.animate({ opacity: [1, 0] }, end);
      const stage = root.querySelector(".short-stage")!;
      stage.animate({ opacity: [1, 0], transform: ["none", "translateY(-30px)"] }, end).onfinish = then;
    } else play(-OPEN / CLOSE, then, dark);
  };

  return { dialog, close };
}

const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function useWide() {
  const [wide, setWide] = useState(() => window.matchMedia(WIDE).matches);
  useEffect(() => {
    const query = window.matchMedia(WIDE);
    const on = () => setWide(query.matches);
    on();
    query.addEventListener("change", on);
    return () => query.removeEventListener("change", on);
  }, []);
  return wide;
}

/** The page behind keeps its place, and its width where the scroll bar takes room. */
function useHeldPage() {
  useLayoutEffect(() => {
    const { style } = document.documentElement;
    const before = [style.overflow, style.scrollbarGutter];
    if (window.innerWidth > document.documentElement.clientWidth) style.scrollbarGutter = "stable";
    style.overflow = "hidden";
    return () => {
      [style.overflow, style.scrollbarGutter] = before;
    };
  }, []);
}

function Send() {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  const send = async () => {
    const text = `${profile.shortName}. ${minute.open}`;
    const url = `${location.origin}/#short`;
    if (navigator.share && window.matchMedia("(pointer: coarse)").matches) {
      try {
        return await navigator.share({ text, url });
      } catch (e) {
        // Closing the share menu is an answer too.
        if ((e as Error).name === "AbortError") return;
      }
    }
    if (await copyText(`${text} ${url}`)) setCopied(true);
    else location.href = `mailto:?body=${encodeURIComponent(`${text} ${url}`)}`;
  };

  return (
    <button type="button" className="sewn sewn-plain" onClick={send}>
      <span aria-live="polite">{copied ? "Link copied" : TEAM}</span>
    </button>
  );
}

const Back = () => (
  <>
    <div aria-hidden className="short-back">
      <div className="short-dusk" />
      <div className="short-cast" />
    </div>
    <div aria-hidden className="short-shade" />
  </>
);

/** The one-minute version: a folded sheet that opens over the page. */
export default function Short({ onClose, goTo }: ShortProps) {
  const wide = useWide();
  const { dialog, close } = useFold(wide);
  useHeldPage();
  const pressed = useRef<EventTarget | null>(null);
  const leave = () => close(onClose);

  const row = (id: string) => ({
    href: `#${id}`,
    className: "short-row",
    onClick: (e: MouseEvent) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      close(() => {
        const sheet = dialog.current!;
        if (!still()) lift(sheet.querySelector(".short-dim")!);
        // Closed first, so the focus it gives back to the door does not come after the section has it.
        sheet.close();
        goTo(id);
      }, true);
    },
  });

  const call = `tel:${profile.phone.replace(/\s/g, "")}`;
  const intro = (
    <>
      <h2 className="short-name" tabIndex={-1}>
        {profile.shortName}
      </h2>
      <p className="short-promise">{profile.tagline}</p>
      <p className="short-open">{minute.open}</p>
    </>
  );
  const work = minute.work.map((w) => (
    <a key={w.id} {...row(w.id)}>
      <Picture of={w.id} />
      <span>
        <span className="short-to">{w.name}</span>
        <span className="block">{w.line}</span>
        <b>{w.result}</b>
      </span>
    </a>
  ));
  const also = minute.also.map((line, i) => (
    <a key={line} {...row(ALSO[i])}>
      <Picture of={ALSO[i]} />
      <span className="short-to">{line}</span>
    </a>
  ));
  const email = (
    <a className="sewn sewn-plain" href={`mailto:${profile.email}`}>
      Email <span>{profile.email}</span>
    </a>
  );
  const resume = (
    <a className="sewn sewn-plain" href={profile.resumeUrl} target="_blank" rel="noreferrer">
      Resume
      <svg aria-hidden className="ml-auto" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M3 13L13 3M5 3h8v8" />
      </svg>
    </a>
  );

  return (
    <dialog
      ref={dialog}
      aria-label="The one-minute version"
      className="short on-cotton"
      data-tall={wide ? undefined : ""}
      onKeyDown={(e) => {
        // The page's search would open underneath.
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
          e.preventDefault();
          e.stopPropagation();
          return;
        }
        if (e.key !== "Escape") return;
        e.preventDefault();
        leave();
      }}
      onCancel={(e) => {
        e.preventDefault();
        leave();
      }}
      // The browser may close it by itself. Not when it is only being opened again.
      onClose={() => !dialog.current?.open && leave()}
      onPointerDown={(e) => (pressed.current = e.target)}
    >
      <div className="short-dim" onClick={(e) => pressed.current === e.target && leave()} />
      <div className="short-stage">
        <div aria-hidden className="short-shadow">
          <div />
          <div />
        </div>
        {wide ? (
          <div className="short-sheet">
            <section className="short-part short-turns short-l">
              <div className="short-face short-intro">
                {intro}
                <div className="short-ways">
                  <a className="sewn" href={call}>
                    Call <span>{profile.phone}</span>
                  </a>
                  {email}
                  {resume}
                </div>
              </div>
              <Back />
            </section>
            <section className="short-part short-m">
              <div className="short-face">
                <div className="short-rows">{work}</div>
              </div>
              <div aria-hidden className="short-cast" />
            </section>
            <section className="short-part short-turns short-r">
              <div className="short-face">
                <div className="short-rows short-also">
                  {also}
                  <div className="short-send">
                    <Send />
                  </div>
                </div>
              </div>
              <Back />
            </section>
          </div>
        ) : (
          <div
            className="short-sheet"
            onScroll={(e) => e.currentTarget.parentElement!.toggleAttribute("data-read", e.currentTarget.scrollTop > 40)}
          >
            <section className="short-part short-l">
              <div className="short-face">{intro}</div>
              <div aria-hidden className="short-cast" />
            </section>
            <section className="short-part short-turns short-b">
              <div className="short-face">
                <div className="short-rows">{work}</div>
                <div className="short-rows short-also">{also}</div>
                <div className="short-ways">
                  {email}
                  {resume}
                </div>
              </div>
              <Back />
            </section>
            <div className="short-bar">
              <a className="sewn" href={call}>
                Call
              </a>
              <Send />
            </div>
          </div>
        )}
        {/* Read down a phone, the name stays with the way out, and no line runs under it. */}
        {!wide && (
          <div aria-hidden className="short-top">
            {profile.shortName}
          </div>
        )}
        <button type="button" className="short-x" aria-label="Close" onClick={leave}>
          <svg aria-hidden width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
            <path d="M2 2l14 14M16 2L2 16" />
          </svg>
        </button>
      </div>
    </dialog>
  );
}
