import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties, MouseEvent } from "react";
import { flushSync } from "react-dom";
import { useReducedMotion } from "framer-motion";
import { useToast } from "../ui/Toast";
import { onPageScroll } from "../ui/scroll/page";
import { copyText } from "../utils/copy";
import { profile } from "../data/content";
import { PHOTO } from "./hero/PocketGeometry";
import { catchBall, toss } from "./ending/carry";
import { allWoven, medallion, paintGround, paintHalf, paintWhole, sheetBox, useWoven } from "./ending/cloths";
import { Box, Layout, Measured, layout } from "./ending/layout";
import { Creases, Letter, LetterHandle, Printed } from "./ending/Letter";
import { EMPTY, creased, isEmpty, letter, mail } from "./ending/letterText";
import { Ending, Parts } from "./ending/motion";
import "./ending/ending.css";

/** Opens the visitor's own mail app, already written. Nothing is sent from here. */
function openMail(href: string) {
  const a = document.createElement("a");
  a.href = href;
  document.body.append(a);
  a.click();
  a.remove();
}

const px = ({ x, y, w, h }: Box) => ({ left: x, top: y, width: w, height: h });

const Ground = () => <canvas ref={useWoven(paintGround)} aria-hidden className="end-cloth" />;
const Whole = ({ photo }: { photo: Box }) => <canvas ref={useWoven((c) => paintWhole(c, photo))} aria-hidden className="end-cloth" />;
function Half({ photo, upright, ragged }: { photo: Box; upright?: boolean; ragged: number }) {
  const ref = useWoven((c) => paintHalf(c, !!upright, medallion(photo).a, ragged));
  return <canvas ref={ref} aria-hidden className="block h-full w-full" />;
}

const Tag = ({ lines }: { lines: string[] }) => <span>{lines.map((l) => <span key={l}>{l} </span>)}</span>;

type Phase = "write" | "film" | "sent" | "back";

export function Contact() {
  const toast = useToast();
  const still = !!useReducedMotion();
  const parts = useRef({} as Parts);
  const ending = useRef<Ending | null>(null);
  const stage = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const slot = useRef<HTMLDivElement>(null);
  const field = useRef<LetterHandle>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const [m, setM] = useState<Measured | null>(null);
  const [words, setWords] = useState(EMPTY);
  const [phase, setPhase] = useState<Phase>("write");
  /** The browser would not copy, so the whole letter is laid out to copy by hand. */
  const [byHand, setByHand] = useState(false);
  const [refocus, setRefocus] = useState(0);
  /** Sent again while it was still coming back, so the name must not take the focus. */
  const leaving = useRef(false);

  const text = letter(words);
  const { href, paste } = mail(profile.email, words);
  const g: Layout | null = useMemo(() => (m ? layout(m) : null), [m]);
  const keep = <K extends keyof Parts>(key: K) => (el: Parts[K]) => void (parts.current[key] = el);

  useLayoutEffect(() => {
    const [root, s, c, p] = [parts.current.root!, stage.current!, card.current!, slot.current!];
    const wide = window.matchMedia("(min-width: 1024px)");
    const read = () => {
      const o = root.getBoundingClientRect();
      const rel = (el: Element): Box => {
        const r = el.getBoundingClientRect();
        return { x: r.left - o.left, y: r.top - o.top, w: r.width, h: r.height };
      };
      const label = root.querySelector<HTMLElement>("[data-mess-label]");
      if (label) root.style.setProperty("--mess-in", `${label.offsetWidth + 10}px`);
      const next: Measured = { W: o.width, stage: s.offsetHeight, phone: !wide.matches, card: rel(c), paper: rel(p) };
      setM((now) => (JSON.stringify(now) === JSON.stringify(next) ? now : next));
    };
    read();
    const ro = new ResizeObserver(read);
    [root, s, c, p].forEach((el) => ro.observe(el));
    document.fonts?.ready.then(read);
    return () => ro.disconnect();
  }, []);

  // Made once the stage has been measured; after that it only hears about new measurements.
  const ready = !!g;
  useLayoutEffect(() => {
    if (!g) return;
    const e = new Ending(parts.current, g, still, {
      open: () => openMail(latest.current.href),
      sent: () => setPhase("sent"),
      back: () => {
        setPhase("write");
        if (!leaving.current) setRefocus((n) => n + 1);
      },
    });
    ending.current = e;
    const root = parts.current.root!;
    const io = new IntersectionObserver((entries) => e.inSight(entries[entries.length - 1].isIntersecting), { threshold: 0.05 });
    io.observe(root);
    const off = onPageScroll(({ y, height }) => {
      // On a phone the page stops at the window's own height, not at the one `vh` is measured from.
      const tall = window.innerHeight;
      const shown = tall - root.getBoundingClientRect().top;
      const most = Math.min(root.offsetHeight, tall - 72);
      e.scrolled(y + tall >= height - 2 && shown > most * 0.5 ? 1 : (shown / most - 0.35) / 0.5);
    });
    const hidden = () => document.hidden && e.skip();
    document.addEventListener("visibilitychange", hidden);
    return () => {
      io.disconnect();
      off();
      document.removeEventListener("visibilitychange", hidden);
      e.destroy();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, still]);
  useLayoutEffect(() => {
    if (g) ending.current?.setLayout(g);
  }, [g]);

  const blank = !!g && !still && phase === "write" && !byHand && isEmpty(words);
  const latest = useRef({ href, g, blank });
  latest.current = { href, g, blank };
  // The blank paper from the landing page lands here and becomes this letter.
  useEffect(() => {
    let end: ReturnType<typeof toss> = null;
    const off = catchBall({
      ready: () => latest.current.blank,
      take(ball) {
        end?.();
        const { g, blank } = latest.current;
        const root = parts.current.root;
        const paper = field.current?.sheet();
        if (!g || !blank || !root || !paper) return false;
        ending.current?.hold(true);
        // Too quick for the loom: the cloths come in softly after the paper, not in one jump while it flies.
        root.toggleAttribute("data-bare", !allWoven());
        const landed = () => {
          root.removeAttribute("data-bare");
          ending.current?.hold(false);
        };
        end = toss(ball, {
          root,
          paper,
          g,
          landed,
          done: (by) => {
            end = null;
            landed();
            // After a mouse press the letter is ready to write in. Someone who is already typing starts there too.
            const typing = by instanceof KeyboardEvent && by.key.length === 1 && by.key !== " " && !by.ctrlKey && !by.metaKey && !by.altKey;
            const taken = document.activeElement?.closest("input, select, textarea, a, button");
            if (ball.by === "mouse" && (!by || typing) && !taken) field.current?.focusName();
          },
        });
        if (!end) landed();
        return !!end;
      },
    });
    return () => {
      off();
      end?.();
    };
  }, []);
  useEffect(() => {
    if (refocus) field.current?.focusName();
  }, [refocus]);
  useEffect(() => {
    if (!byHand) return;
    box.current?.focus({ preventScroll: true });
    box.current?.select();
  }, [byHand]);

  const copyLetter = async () => {
    const had = document.activeElement as HTMLElement | null;
    const ok = await copyText(text);
    // The fallback borrows the focus and then drops it.
    if (document.activeElement === document.body) had?.focus({ preventScroll: true });
    if (!ok) {
      setByHand(true);
      toast("Your letter is selected. Copy it.");
    }
    return ok;
  };
  const onCopy = async () => {
    if (isEmpty(words)) {
      toast("Your letter is empty");
      if (phase === "write") field.current?.focusName();
      return;
    }
    if (await copyLetter()) toast("Letter copied");
  };
  const copyEmail = async () => {
    const ok = await copyText(profile.email);
    toast(ok ? "Email copied" : profile.email);
  };

  const onOpen = (e: MouseEvent) => {
    if (e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    if (phase === "film") {
      e.preventDefault();
      ending.current?.skip();
      return;
    }
    if (paste) void copyLetter();
    if (phase === "sent") return;
    if (phase === "back") {
      leaving.current = true;
      flushSync(() => ending.current?.skip());
      leaving.current = false;
    }
    if (still || !ending.current) {
      setPhase("sent");
      ending.current?.sendStill();
      return;
    }
    e.preventDefault();
    // The blanks are about to go. Some browsers leave the focus in them when a link is pressed.
    const button = e.currentTarget as HTMLElement;
    if (document.activeElement !== button) button.focus({ preventScroll: true });
    flushSync(() => setPhase("film"));
    ending.current.send();
  };

  const change = () => {
    setByHand(false);
    if (phase === "write") return setRefocus((n) => n + 1);
    flushSync(() => setPhase("back"));
    ending.current?.takeBack(still);
  };

  const sent = phase === "sent";
  const first = paste ? "Now paste your letter and press send." : "Now press send in your mail app.";
  const sheet = g && sheetBox(g.photo);
  const woven = g && `${g.W} ${g.stage} ${g.photo.x} ${g.photo.y} ${g.photo.w}`;
  const flap = g ? g.paper.w / 3 : 0;
  const tieW = flap;
  const tieH = g ? g.paper.h / 2 : 0;
  const [kx, ky] = [tieW / 2, tieH * 0.35];

  return (
    <footer id="contact" ref={keep("root")} className="ground end" style={{ "--flat": creased(words) } as CSSProperties}>
      <Ground />
      <div key={`whole ${woven}`} ref={keep("whole")} className="end-cloth">{g && <Whole photo={g.photo} />}</div>

      <div ref={stage} className="end-stage">
        <div ref={card} className="end-card on-cotton text-ink">
          <h2>Send me the mess.</h2>
          <p>If you're hiring for a product or analyst role, write to me. I'll come with questions about your product.</p>
          <div ref={slot} className="end-slot">
            <Creases />
            {phase === "write" && !byHand && <Letter ref={field} words={words} onChange={setWords} />}
            {(phase !== "write" || byHand) && (
              <div ref={keep("after")} className="end-after" style={byHand ? { opacity: 1 } : undefined}>
                {byHand ? (
                  <textarea ref={box} readOnly aria-label="Your letter" value={text} />
                ) : (
                  <>
                    <b>{first}</b>
                    <p>{paste ? "It's already copied." : "If nothing opened, copy the letter and mail it to me."}</p>
                  </>
                )}
                <button type="button" className="link end-text-button" onClick={change}>Change the letter</button>
              </div>
            )}
          </div>
          <div className="end-buttons">
            <a href={href} onClick={onOpen} className="sewn">
              <span>
                <span aria-hidden className="invisible">Open it in your mail</span>
                <span>{sent ? "Open it again" : "Open it in your mail"}</span>
              </span>
            </a>
            <button type="button" onClick={onCopy} className="sewn sewn-plain">Copy the letter</button>
          </div>
          <div className="end-links">
            <a className="link end-email" href={`mailto:${profile.email}`}>{profile.email}</a>
            <button type="button" className="link" onClick={copyEmail}>Copy email</button>
          </div>
          <ul className="end-links">
            <li><a className="link" href={profile.linkedin} target="_blank" rel="noreferrer">LinkedIn</a></li>
            <li><a className="link" href={profile.github} target="_blank" rel="noreferrer">GitHub</a></li>
            <li><a className="link" href={profile.resumeUrl} target="_blank" rel="noreferrer">Resume</a></li>
            <li><a className="link" href={`tel:${profile.phone.replace(/\s/g, "")}`}>{profile.phone}</a></li>
          </ul>
          <span role="status" className="sr-only">{sent ? first : ""}</span>
        </div>
      </div>

      {g && sheet && (
        <>
          {!still && (
            <>
              <div key={`b ${woven}`} ref={keep("business")} className="end-sheet" style={px(sheet)}>
                <Half photo={g.photo} ragged={g.phone ? 9 : 14} />
              </div>
              <div key={`p ${woven}`} ref={keep("people")} className="end-sheet" style={px(sheet)}>
                <Half photo={g.photo} ragged={g.phone ? 9 : 14} upright />
              </div>
            </>
          )}
          {g.gap && (
            <svg aria-hidden className="end-gap">
              <g ref={keep("gap")}>
                <path d={g.gap} pathLength={1} stroke="#6d1236" strokeWidth={6} />
                <path d={g.gap} pathLength={1} stroke="#e0467f" strokeWidth={3.4} />
              </g>
            </svg>
          )}
          <img src={PHOTO.src} alt="Shiv Kumar" width={PHOTO.w} height={PHOTO.h} draggable={false} className="end-photo" style={px(g.photo)} />
          {/* The same photo in the same place, clipped to the pocket: the letter goes in behind it. */}
          <div aria-hidden className="end-pocket" style={{ ...px(g.photo), background: `url(${PHOTO.src}) 0 0 / 100% 100% no-repeat` }} />
          <div ref={keep("tagPeople")} className="end-tag" style={{ left: g.tags.left, top: g.tags.top }}>
            <Tag lines={["What people", "need"]} />
          </div>
          <div ref={keep("tagBusiness")} className="end-tag" style={{ left: g.tags.right, top: g.tags.top }}>
            <Tag lines={g.tags.three ? ["What the", "business", "can support"] : ["What the business", "can support"]} />
          </div>

          <div ref={keep("fly")} aria-hidden className="end-fly" style={px(g.paper)}>
            <div ref={keep("sides")} className="end-3d">
              <div className="end-turn">
                {[1, 0, 2].map((i) => (
                  <div
                    key={i}
                    ref={i === 0 ? keep("flapL") : i === 2 ? keep("flapR") : undefined}
                    className="end-third"
                    style={{ left: i * flap, width: flap, transformOrigin: i === 0 ? "100% 50%" : "0 50%" }}
                  >
                    <div className="end-face">
                      <div className="absolute inset-y-0" style={{ left: -i * flap, width: g.paper.w }}>
                        {phase !== "write" && <Printed words={words} />}
                      </div>
                    </div>
                    {i !== 1 && <div className="end-face" data-blank><i className="end-creases" /></div>}
                  </div>
                ))}
              </div>
            </div>
            <div ref={keep("halves")} className="end-3d">
              <div className="end-turn">
                <div className="end-half"><i className="end-creases" /></div>
                <div ref={keep("lower")} className="end-half" style={{ top: "50%", transformOrigin: "50% 0" }}>
                  <div className="end-face"><i className="end-creases" /></div>
                  <div className="end-face" data-blank><i className="end-creases" /></div>
                </div>
              </div>
            </div>
            <svg ref={keep("tie")} className="end-tie" viewBox={`0 0 ${tieW} ${tieH}`}>
              {[
                `M-1 ${ky}H${tieW + 1}`,
                `M${kx} -1V${tieH + 1}`,
                `M${kx} ${ky}c-10 -18 -38 -24 -40 -8c-1 13 26 13 40 8c10 -18 38 -24 40 -8c1 13 -26 13 -40 8c-6 7 -12 16 -22 20M${kx} ${ky}c6 7 12 14 23 17`,
              ].map((d, i) => (
                <g key={i}>
                  <path d={d} data-step={i} data-edge pathLength={1} />
                  <path d={d} data-step={i} pathLength={1} />
                </g>
              ))}
            </svg>
          </div>
        </>
      )}

      <p className="end-strip text-ink-dim">
        {profile.name}, {new Date().getFullYear()}.<span className="hidden lg:inline">&nbsp;Press Ctrl+K to jump around.</span>
      </p>
    </footer>
  );
}
