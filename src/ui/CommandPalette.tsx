import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { profile } from "../data/content";
import { useToast } from "./Toast";
import { copyText } from "../utils/copy";
import { cover, jump, loadShort } from "./scroll/page";

interface Command {
  id: string;
  label: string;
  /** Extra words the filter matches, never shown. */
  keywords: string;
  hint: string;
  run: () => void;
}

const TERMINAL_HELP = [
  "whoami        who this is",
  "projects      what he's built",
  "skills        what he works with",
  "resume        open the PDF",
  "contact       email and links",
  "sudo hire-me  try it",
  "clear, exit",
];

function runTerminal(cmd: string): string[] {
  const c = cmd.trim().toLowerCase();
  switch (c) {
    case "help":
    case "ls":
      return TERMINAL_HELP;
    case "whoami":
      return ["Dunna Shiv Kumar, business analyst at OpenDhi, Hyderabad.", "Moving into product. IEEE author."];
    case "projects":
      return [
        "praxis    retail analytics and supply chain",
        "mindmate  research turned into a stress-score app",
        "vantage   portfolio dashboard, live on Vercel",
        "capintel  DCF valuation in the browser",
      ];
    case "skills":
      return [
        "product    discovery, roadmaps, PRDs, RICE, MoSCoW",
        "analytics  SQL, A/B testing, funnels, GA4, Power BI",
        "build      Python, TypeScript, React, LLMs",
      ];
    case "resume":
      window.open(profile.resumeUrl, "_blank");
      return ["Opened in a new tab."];
    case "contact":
      return [profile.email, "linkedin.com/in/shivkumard", "github.com/ShivKumard0"];
    case "sudo hire-me":
      return ["Permission granted. Next step: " + profile.email];
    case "":
      return [];
    default:
      return [`No command called "${c}". Try help.`];
  }
}

export function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const [terminal, setTerminal] = useState(false);
  const [history, setHistory] = useState<{ cmd: string; out: string[] }[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const termRef = useRef<HTMLDivElement>(null);
  const toast = useToast();

  useEffect(() => {
    if (termRef.current) termRef.current.scrollTop = termRef.current.scrollHeight;
  }, [history]);

  const commands = useMemo<Command[]>(() => {
    const go = (id: string) => () => {
      setOpen(false);
      jump(id, { cut: true });
    };
    return [
      ...(loadShort
        ? [
            {
              id: "short",
              label: "The one-minute version",
              keywords: "short summary quick brief recruiter",
              hint: "Sheet",
              run: () => {
                setOpen(false);
                window.dispatchEvent(new Event("open-short"));
              },
            },
          ]
        : []),
      { id: "work", label: "Go to Work (case studies)", keywords: "case study problems clients", hint: "Section", run: go("work") },
      { id: "case-sel", label: "Go to SEL", keywords: "case study single enterprise landscape erp crm", hint: "Case", run: go("case-sel") },
      { id: "case-lnt", label: "Go to L&T", keywords: "case study larsen toubro sub-contracting material", hint: "Case", run: go("case-lnt") },
      { id: "case-onc", label: "Go to ONC", keywords: "case study rbl bank expense card fintech", hint: "Case", run: go("case-onc") },
      { id: "case-cittaa", label: "Go to CITTAA", keywords: "case study market go-to-market mental health", hint: "Case", run: go("case-cittaa") },
      { id: "about", label: "Go to About", keywords: "bio who shiv", hint: "Section", run: go("about") },
      { id: "thinking", label: "Go to How I Think", keywords: "process approach method", hint: "Section", run: go("thinking") },
      { id: "projects", label: "Go to Projects", keywords: "builds apps praxis mindmate vantage capintel", hint: "Section", run: go("projects") },
      { id: "research", label: "Go to Research", keywords: "paper ieee publication", hint: "Section", run: go("research") },
      { id: "journey", label: "Go to Journey", keywords: "experience jobs education timeline career", hint: "Section", run: go("journey") },
      { id: "gallery", label: "Go to Events", keywords: "gallery photos", hint: "Section", run: go("gallery") },
      { id: "skills", label: "Go to Skills", keywords: "tools stack sql", hint: "Section", run: go("skills") },
      { id: "faq", label: "Go to FAQ", keywords: "questions answers", hint: "Section", run: go("faq") },
      { id: "contact", label: "Go to Contact", keywords: "email phone hire message", hint: "Section", run: go("contact") },
      {
        id: "email",
        label: "Copy email address",
        keywords: "contact mail clipboard",
        hint: "Action",
        run: () => {
          copyText(profile.email).then((ok) =>
            toast(ok ? "Email copied" : `Email: ${profile.email}`)
          );
          setOpen(false);
        },
      },
      {
        id: "resume",
        label: "Download resume (PDF)",
        keywords: "cv open",
        hint: "Action",
        run: () => {
          window.open(profile.resumeUrl, "_blank");
          setOpen(false);
        },
      },
      {
        id: "github",
        label: "Open GitHub",
        keywords: "code repos source",
        hint: "Link",
        run: () => {
          window.open(profile.github, "_blank");
          setOpen(false);
        },
      },
      {
        id: "linkedin",
        label: "Open LinkedIn",
        keywords: "profile social connect",
        hint: "Link",
        run: () => {
          window.open(profile.linkedin, "_blank");
          setOpen(false);
        },
      },
      {
        id: "terminal",
        label: "Open terminal",
        keywords: "shell console command line",
        hint: "Easter egg",
        run: () => {
          setTerminal(true);
          setQuery("");
          setHistory([{ cmd: "help", out: TERMINAL_HELP }]);
        },
      },
    ];
  }, [toast]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return commands;
    return commands.filter((c) => `${c.label} ${c.keywords}`.toLowerCase().includes(q));
  }, [commands, query]);

  useEffect(() => {
    const reset = () => {
      setQuery("");
      setIndex(0);
      setTerminal(false);
      setHistory([]);
    };
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
        reset();
      }
      if (e.key === "Escape") setOpen(false);
    };
    // Fired by "Search" in the header's menu.
    const onOpen = () => {
      setOpen(true);
      reset();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("open-palette", onOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("open-palette", onOpen);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    cover(true);
    return () => {
      cover(false);
      // The input outlives this by the exit animation, so it has to give up focus either way.
      inputRef.current?.blur();
      // preventScroll: a "Go to" command is already scrolling somewhere else.
      previous?.focus({ preventScroll: true });
    };
  }, [open]);

  // Each mode has its own input. Must stay below the effect that remembers the previous focus.
  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open, terminal]);

  useEffect(() => setIndex(0), [query]);

  const active = filtered[index];
  useEffect(() => {
    if (active) document.getElementById(`command-${active.id}`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const onInputKey = (e: React.KeyboardEvent) => {
    if (e.nativeEvent.isComposing) return;
    if (terminal) {
      if (e.key === "Enter") {
        const cmd = query.trim();
        if (cmd.toLowerCase() === "exit") {
          setTerminal(false);
          setHistory([]);
          setQuery("");
          return;
        }
        if (cmd.toLowerCase() === "clear") {
          setHistory([]);
          setQuery("");
          return;
        }
        setHistory((h) => [...h, { cmd, out: runTerminal(cmd) }]);
        setQuery("");
      }
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setIndex((i) => Math.min(i + 1, filtered.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setIndex((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter" && active) {
      // Running closes the palette and moves focus; without this the same Enter would press what gets it.
      e.preventDefault();
      active.run();
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="fixed inset-0 z-[95] flex items-start justify-center bg-[#0b0e3a]/70 px-4 pt-[18vh]"
          onClick={() => setOpen(false)}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: -12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: -8 }}
            transition={{ duration: 0.18 }}
            role="dialog"
            aria-modal="true"
            aria-label="Command palette"
            tabIndex={-1}
            className="w-full max-w-lg on-cotton ground overflow-hidden rounded-[3px] shadow-2xl outline-none"
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => {
              // The input is the only tab stop, so trapping Tab means staying on it.
              if (e.key !== "Tab") return;
              e.preventDefault();
              inputRef.current?.focus();
            }}
          >
            {terminal ? (
              <>
                <div ref={termRef} className="max-h-80 overflow-y-auto px-5 py-4 font-mono text-[13px] leading-relaxed">
                  <p className="text-ink-faint">shiv@portfolio ~ interactive mode. "exit" to leave.</p>
                  {history.map((h, i) => (
                    <div key={i} className="mt-2">
                      <p>
                        <span className="text-ink">❯</span>{" "}
                        <span className="text-ink">{h.cmd}</span>
                      </p>
                      {h.out.map((line, j) => (
                        <p key={j} className="whitespace-pre-wrap text-ink-dim">
                          {line}
                        </p>
                      ))}
                    </div>
                  ))}
                </div>
                <div className="flex items-center gap-2 border-t border-surface-line px-5 py-3">
                  <span className="font-mono text-sm text-ink">❯</span>
                  <input
                    ref={inputRef}
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    onKeyDown={onInputKey}
                    aria-label="Terminal command"
                    placeholder="help"
                    spellCheck={false}
                    className="w-full bg-transparent font-mono text-sm text-ink outline-none placeholder:text-ink-faint"
                  />
                </div>
              </>
            ) : (
              <>
                <input
                  ref={inputRef}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={onInputKey}
                  role="combobox"
                  aria-label="Search commands"
                  aria-autocomplete="list"
                  aria-expanded={filtered.length > 0}
                  aria-controls="command-list"
                  aria-activedescendant={active && `command-${active.id}`}
                  placeholder="Type a command…"
                  className="w-full border-b border-surface-line bg-transparent px-5 py-4 text-lg text-ink outline-none placeholder:text-ink-faint"
                />
                {filtered.length === 0 && (
                  <div className="px-6 py-8 text-center text-ink-faint">
                    Nothing matches. Try "resume".
                  </div>
                )}
                <div
                  id="command-list"
                  role="listbox"
                  aria-label="Commands"
                  hidden={filtered.length === 0}
                  className="max-h-[50vh] scroll-py-2 overflow-y-auto p-2"
                >
                  {filtered.map((c, i) => (
                    <button
                      key={c.id}
                      id={`command-${c.id}`}
                      role="option"
                      aria-selected={i === index}
                      tabIndex={-1}
                      onClick={c.run}
                      onMouseDown={(e) => e.preventDefault()}
                      // Not mouseenter: that also fires when the arrow keys scroll a row under a still pointer.
                      onMouseMove={() => setIndex(i)}
                      className={`flex w-full items-center justify-between rounded-[3px] px-4 py-3 text-left transition-colors ${
                        i === index ? "bg-surface-line/50 text-ink" : "text-ink-dim"
                      }`}
                    >
                      <span>{c.label}</span>
                      <span className="text-sm text-ink-faint">
                        {c.hint}
                      </span>
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-4 border-t border-surface-line px-5 py-2.5 text-sm text-ink-faint">
                  <span>↑↓ navigate</span>
                  <span>↵ select</span>
                  <span>esc close</span>
                  <span className="ml-auto text-ink">try: open terminal</span>
                </div>
              </>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
