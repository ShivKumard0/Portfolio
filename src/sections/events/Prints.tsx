import { KeyboardEvent, PointerEvent, useRef } from "react";
import { cn } from "../../utils/cn";
import type { Ask } from "./Stage";

/** Small cut of the photo, so the row does not fetch nine full ones. Falls back to the photo itself. */
const small = (src: string) => {
  const name = src.split("/").pop()!.replace(/\.\w+$/, "");
  return new URL(`./prints/${name}.webp`, import.meta.url).href;
};

const KEYS: Record<string, (i: number, n: number) => number> = {
  ArrowRight: (i, n) => (i + 1) % n,
  ArrowDown: (i, n) => (i + 1) % n,
  ArrowLeft: (i, n) => (i - 1 + n) % n,
  ArrowUp: (i, n) => (i - 1 + n) % n,
  Home: () => 0,
  End: (_, n) => n - 1,
};

/** All the photos as small prints. Press one, run a finger along them, or use the arrow keys. */
export function Prints({
  photos,
  index,
  onReach,
  onShow,
}: {
  photos: { src: string; caption: string }[];
  index: number;
  /** A pointer is over a print, or a finger just went down on it. */
  onReach: (index: number) => void;
  onShow: (ask: Ask) => void;
}) {
  const row = useRef<HTMLDivElement>(null);
  /** The print a finger went down on, until it reaches another one. */
  const start = useRef<number | null>(null);
  const slid = useRef(false);

  const middle = (i: number) => {
    const box = row.current!.children[i].getBoundingClientRect();
    return box.left + box.width / 2;
  };
  const show = (i: number, cut = false) => i !== index && onShow({ index: i, from: middle(i), cut });

  const under = (e: PointerEvent) => {
    const el = document.elementFromPoint(e.clientX, e.clientY)?.closest("[data-print]");
    return el && row.current!.contains(el) ? [...row.current!.children].indexOf(el) : -1;
  };

  const onKeyDown = (e: KeyboardEvent) => {
    const move = KEYS[e.key];
    if (!move || e.altKey || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    const i = move(index, photos.length);
    (row.current!.children[i] as HTMLElement).focus({ preventScroll: true });
    show(i);
  };

  return (
    <div
      ref={row}
      role="group"
      aria-label="Event photos"
      className="ev-prints touch-pan-y select-none"
      onKeyDown={onKeyDown}
      onPointerDown={(e) => {
        slid.current = false;
        start.current = e.button ? null : under(e);
      }}
      onPointerMove={(e) => {
        if (start.current === null || !e.buttons) return;
        const i = under(e);
        if (i < 0 || (i === start.current && !slid.current)) return;
        slid.current = true;
        show(i, true);
      }}
      onPointerUp={() => (start.current = null)}
      onPointerCancel={() => (start.current = null)}
    >
      {photos.map((p, i) => {
        const on = i === index;
        return (
          <button
            key={p.src}
            type="button"
            data-print
            aria-label={p.caption}
            aria-pressed={on}
            tabIndex={on ? 0 : -1}
            className="group relative h-full min-w-0"
            onPointerEnter={() => onReach(i)}
            onClick={() => {
              if (!slid.current) show(i);
              slid.current = false;
            }}
          >
            <img
              src={small(p.src)}
              alt=""
              loading="lazy"
              draggable={false}
              onError={(e) => {
                if (!e.currentTarget.src.endsWith(p.src)) e.currentTarget.src = p.src;
              }}
              className={cn(
                "h-full w-full object-cover transition-transform duration-200 ease-out",
                on ? "-translate-y-1" : "[@media(hover:hover)]:group-hover:-translate-y-0.5"
              )}
            />
            <span
              aria-hidden
              className={cn(
                "absolute inset-x-0 bottom-0 h-1 origin-left bg-lime transition-transform duration-300 ease-out",
                on ? "scale-x-100" : "scale-x-0"
              )}
            />
          </button>
        );
      })}
    </div>
  );
}
