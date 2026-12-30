import { useEffect, useRef, useState } from "react";
import { profile } from "../data/content";

const links = [
  { id: "work", label: "Work" },
  { id: "about", label: "About" },
  { id: "projects", label: "Projects" },
  { id: "gallery", label: "Events" },
  { id: "contact", label: "Contact" },
];

export function Nav() {
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      toggle.current?.focus();
    };
    const onDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (!menu.current?.contains(target) && !toggle.current?.contains(target)) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onDown);
    };
  }, [open]);

  return (
    <header className="on-cotton sticky top-0 z-[70] bg-white text-ink shadow-[0_5px_0_rgb(10_13_55/0.45)]">
      <nav aria-label="Main" className="wrap flex h-16 items-center gap-4 min-[360px]:gap-5 lg:gap-8 md:h-[72px]">
        <a href="#top" className="mr-auto whitespace-nowrap font-display text-xl font-bold md:text-2xl">
          Shiv Kumar
        </a>
        {links.map((l) => (
          <a
            key={l.id}
            href={`#${l.id}`}
            className="hidden font-medium decoration-lime decoration-[3px] underline-offset-8 hover:underline lg:block"
          >
            {l.label}
          </a>
        ))}
        <a href={profile.resumeUrl} target="_blank" rel="noreferrer" className="sewn !min-h-[46px] !px-6">
          Resume
        </a>
        <button
          ref={toggle}
          className="-ml-4 min-h-[46px] px-2 font-semibold lg:hidden"
          aria-expanded={open}
          aria-controls="menu"
          onClick={() => setOpen((o) => !o)}
        >
          {open ? "Close" : "Menu"}
        </button>
      </nav>
      {/* Overlays the page: in flow, closing it on pointerdown would move the content under the finger before the click. */}
      <div
        ref={menu}
        id="menu"
        hidden={!open}
        className="absolute inset-x-0 top-full border-t border-surface-line bg-white shadow-[0_5px_0_rgb(10_13_55/0.45)] lg:hidden"
      >
        <ul className="wrap py-3">
          {links.map((l) => (
            <li key={l.id}>
              <a href={`#${l.id}`} onClick={() => setOpen(false)} className="block py-3 text-xl font-medium">
                {l.label}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </header>
  );
}
