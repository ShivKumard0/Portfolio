import { ComponentType, useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence } from "framer-motion";
import { profile } from "../data/content";
import { Hem } from "../ui/scroll/Hem";
import { JumpPanel } from "../ui/scroll/JumpPanel";
import { ShortProps, loadShort, openOver, usePage, warmShort } from "../ui/scroll/page";

const links = [
  { id: "work", label: "Work" },
  { id: "about", label: "About" },
  { id: "projects", label: "Projects" },
  { id: "gallery", label: "Events" },
  { id: "contact", label: "Contact" },
];

const SHORT = "#short";

/** The one-minute sheet, opened from the header, from Jump to, from the search box, or by a link to /#short. */
function useShort(giveFocusBack: () => void) {
  const [sheet, setSheet] = useState<({ Sheet: ComponentType<ShortProps> } & ShortProps) | null>(null);
  const busy = useRef(false);
  const back = useRef(giveFocusBack);
  back.current = giveFocusBack;

  const open = useCallback(() => {
    if (!loadShort || busy.current) return;
    busy.current = true;
    loadShort().then(
      ({ default: Sheet }) => {
        const over = openOver(() => {
          busy.current = false;
          setSheet(null);
        }, SHORT);
        setSheet({ Sheet, onClose: over.leave, goTo: over.leaveTo });
      },
      () => (busy.current = false)
    );
  }, []);

  // Once the sheet is gone. A frame late, because going back to an address with a section in it makes the
  // browser drop the focus. After a jump, page.ts puts it on the section's heading, and there it stays.
  const shown = useRef(false);
  useEffect(() => {
    if (shown.current && !sheet)
      requestAnimationFrame(() => (document.activeElement ?? document.body) === document.body && back.current());
    shown.current = !!sheet;
  }, [sheet]);

  useEffect(() => {
    if (!loadShort) return;
    const atHash = () => {
      if (location.hash !== SHORT || busy.current) return;
      // The plain page goes underneath, so Back closes the sheet rather than leaving the site.
      history.replaceState(null, "", location.pathname + location.search);
      open();
    };
    atHash();
    window.addEventListener("hashchange", atHash);
    window.addEventListener("open-short", open);
    return () => {
      window.removeEventListener("hashchange", atHash);
      window.removeEventListener("open-short", open);
    };
  }, [open]);

  return { sheet, open };
}

export function Nav() {
  const { current } = usePage();
  // "cut" is shut in one frame: a row was chosen, and the page is already on its way.
  const [list, setList] = useState<"shut" | "open" | "cut">("shut");
  const open = list === "open";
  const header = useRef<HTMLElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const door = useRef<HTMLButtonElement>(null);
  const short = useShort(() => (door.current?.offsetParent ? door : toggle).current?.focus({ preventScroll: true }));
  const marked = current.id.startsWith("case-") ? "work" : current.id;

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setList("shut");
      toggle.current?.focus();
    };
    const onDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (!panel.current?.contains(target) && !toggle.current?.contains(target)) setList("shut");
    };
    // Tabbing on past the last row leaves the panel, so it must not stay open over what gets focus.
    const onFocus = (e: FocusEvent) => {
      if (!header.current?.contains(e.target as Node)) setList("shut");
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("focusin", onFocus);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("focusin", onFocus);
    };
  }, [open]);

  const search = () => {
    setList("cut");
    // The palette returns focus to whatever had it, and the row pressed is about to go.
    toggle.current?.focus({ preventScroll: true });
    window.dispatchEvent(new Event("open-palette"));
  };

  const openShort = () => {
    setList("cut");
    short.open();
  };

  return (
    // Fixed, with a spacer in the flow. Were it sticky, tabbing through it would scroll the page:
    // the header sits inside the scroll padding, which the browser counts as out of sight.
    <div className="h-16 md:h-[72px]">
      <header ref={header} className="on-cotton fixed inset-x-0 top-0 z-[70] bg-white text-ink">
        <a href="#work" className="sewn !absolute left-3 top-2 z-10 -translate-y-24 focus:translate-y-0">
          Skip to the work
        </a>
        <nav aria-label="Main" className="wrap flex h-16 items-center gap-2.5 min-[380px]:gap-4 md:h-[72px] lg:gap-8">
          <a href="#top" className="mr-auto whitespace-nowrap xl:mr-0 font-display text-xl font-bold md:text-2xl">
            Shiv Kumar
          </a>
          <div className="door-room">
            {loadShort && (
              <button
                ref={door}
                type="button"
                className="link door"
                onClick={openShort}
                onPointerEnter={warmShort}
                onPointerDown={warmShort}
                onFocus={warmShort}
              >
                The one-minute version
              </button>
            )}
          </div>
          {links.map((l) => (
            <a
              key={l.id}
              href={`#${l.id}`}
              aria-current={marked === l.id ? "location" : undefined}
              className={`hidden font-medium decoration-lime decoration-[3px] underline-offset-8 hover:underline lg:block ${
                marked === l.id ? "underline" : ""
              }`}
            >
              {l.label}
            </a>
          ))}
          <a
            href={profile.resumeUrl}
            target="_blank"
            rel="noreferrer"
            className="sewn !min-h-[46px] !px-4 min-[380px]:!px-6"
          >
            Resume
          </a>
          <button
            ref={toggle}
            type="button"
            className="group flex h-[52px] w-[92px] shrink-0 flex-col justify-center text-left leading-[1.25]"
            aria-expanded={open}
            aria-controls={open ? "jump-panel" : undefined}
            onClick={() => setList((l) => (l === "open" ? "shut" : "open"))}
          >
            <span className="flex w-full items-center justify-between text-base font-semibold leading-[1.25]">
              Jump to
              <svg
                aria-hidden
                viewBox="0 0 12 8"
                className={`h-2 w-3 transition-transform ${open ? "-scale-y-100" : "group-hover:translate-y-0.5"}`}
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
              >
                <path d="m1 1.5 5 5 5-5" />
              </svg>
            </span>{" "}
            <span className="whitespace-nowrap text-sm leading-[1.25] text-ink-dim">{current.name}</span>
          </button>
        </nav>
        <Hem />
        {/* Overlays the page: in flow, closing it on pointerdown would move the content under the finger before the click. */}
        <AnimatePresence custom={list === "cut"}>
          {open && <JumpPanel key="list" ref={panel} onChoose={() => setList("cut")} onSearch={search} onShort={openShort} />}
        </AnimatePresence>
      </header>
      {short.sheet && <short.sheet.Sheet onClose={short.sheet.onClose} goTo={short.sheet.goTo} />}
    </div>
  );
}
