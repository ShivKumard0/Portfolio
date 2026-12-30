import { forwardRef, type ButtonHTMLAttributes } from "react";
import { motion } from "framer-motion";
import { BrickBody } from "./SprintGameBrick";
import { CARD, CARDS, OBJ, SHIV_RULE, TONES, scores, type CardId, type Verdict, type Who } from "./SprintGameData";

/** What you shipped, stacked. If checkout still crashes, it is on fire. */
function Tower({ sprint, compact, width, room, reduce }: { sprint: CardId[]; compact: boolean; width: number; room: number; reduce: boolean }) {
  const stack = [...sprint].sort((a, b) => CARD[b].cost - CARD[a].cost);
  const u = Math.floor((width - (compact ? 14 : 36)) / 5);
  const chips = !compact && u >= 34;
  const depth = compact ? 5 : 8, stud = depth, flag = compact ? 38 : 56;
  // Four bricks is the tallest possible sprint; leave room for the flag above it.
  const h = Math.max(16, Math.min(compact ? 27 : 44, Math.floor((room - flag - stud - (compact ? 16 : 28)) / 4) - depth));
  const step = h + depth;
  const top = stack.length * step;
  return (
    <div className="absolute inset-x-0 bottom-0 flex flex-col items-center">
      <div className="relative" style={{ width: u * 5, height: top + stud }}>
        {stack.map((id, i) => {
          const c = CARD[id];
          const w = c.cost * u;
          return (
            <motion.div
              key={id}
              className="absolute"
              style={{ bottom: i * step, left: (u * 5 - w) / 2 + (i ? (i % 2 ? 1 : -1) * u * 0.14 : 0), zIndex: i }}
              initial={{ opacity: 0, y: reduce ? 0 : -70, rotate: reduce ? 0 : i % 2 ? 6 : -6 }}
              animate={{ opacity: 1, y: 0, rotate: 0 }}
              transition={reduce ? { duration: 0.3 } : { type: "spring", stiffness: 380, damping: 22, delay: 0.3 + i * 0.13 }}
            >
              <BrickBody tone={TONES[c.who]} cost={c.cost} w={w} h={h} depth={depth} stud={stud}>
                {chips && <span className="w-full text-center text-[13px] font-semibold leading-none tracking-[-0.02em]">{c.chip}</span>}
              </BrickBody>
            </motion.div>
          );
        })}
        <motion.svg
          viewBox="0 0 60 60"
          className="absolute left-1/2 overflow-visible"
          style={{ bottom: top + (stack.length ? stud - 2 : 0), width: flag, height: flag, marginLeft: compact ? -4 : -6 }}
          initial={{ opacity: 0, y: reduce ? 0 : 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: reduce ? 0 : 0.45 + stack.length * 0.13, duration: 0.35 }}
          aria-hidden
        >
          <path d="M6 60 V6" stroke={OBJ.ink} strokeWidth="4" strokeLinecap="round" />
          <path d="M8 7 C22 0 34 16 54 8 V32 C34 40 22 24 8 31Z" fill={OBJ.paper} stroke={OBJ.ink} strokeWidth="3" strokeLinejoin="round" />
          <text x="31" y="25.5" textAnchor="middle" fontSize="15" fontWeight="700" fill={OBJ.ink}>{sprint.length ? "v1.0" : "v0.0"}</text>
        </motion.svg>
        {!sprint.includes("checkout") && sprint.length > 0 && (
          <svg viewBox="0 0 40 52" className="absolute bottom-0 z-10 overflow-visible" style={{ width: compact ? 26 : 46, right: compact ? -5 : -14 }} aria-hidden>
            <path className="sg-flame" d="M20 2 C22 14 36 18 36 34 C36 46 28 52 20 52 C12 52 4 46 4 35 C4 26 10 24 11 16 C16 18 18 10 20 2Z" fill={OBJ.flame} stroke={OBJ.ink} strokeWidth="2.5" />
            <path className="sg-flame" d="M20 26 C22 32 28 34 28 42 C28 48 24 51 20 51 C16 51 12 48 12 42 C12 37 18 34 20 26Z" fill={TONES.sales.main} />
          </svg>
        )}
      </div>
      <div className="w-full" style={{ height: compact ? 8 : 14, background: OBJ.ink }} />
    </div>
  );
}

const BACKDROPS: Who[] = ["sales", "brand", "eng", "user", "ceo"];

export const VerdictPanel = forwardRef<HTMLButtonElement, {
  verdict: Verdict; sprint: CardId[]; compact: boolean; width: number; height: number; reduce: boolean;
  onReplay: (viaKeyboard: boolean) => void;
}>(function VerdictPanel({ verdict, sprint, compact, width, height, reduce, onReplay }, ref) {
  // A backdrop no shipped brick shares, so the tower always stands out.
  const tone = TONES[BACKDROPS.find((w) => !sprint.some((id) => CARD[id].who === w)) ?? "sales"];
  const cut = CARDS.length - sprint.length;
  const towerW = Math.round(width * (compact ? 0.31 : 0.36));
  const column = width - towerW - (compact ? 24 : 48);
  // Whatever the longest label leaves, shared by eight dots and their gaps.
  const dot = Math.max(5, Math.min(compact ? 9 : 16, Math.floor((column - (compact ? 98 : 116) - 21) / 8)));
  const nameSize = Math.min(compact ? 25 : 46, Math.floor(column / (verdict.name.length * 0.56)));
  return (
    <div
      className="flex h-full flex-col overflow-hidden rounded-[12px]"
      style={{ background: OBJ.paper, color: OBJ.ink, boxShadow: `0 4px 0 ${OBJ.paperEdge}, 0 16px 24px -8px rgba(60,35,10,.55)` }}
    >
      <div className="flex min-h-0 flex-1">
        <div className="relative shrink-0 overflow-hidden" style={{ width: towerW, background: tone.main }}>
          <svg className="absolute inset-0 h-full w-full" aria-hidden>
            <defs>
              <pattern id="sg-studs" width={compact ? 18 : 28} height={compact ? 18 : 28} patternUnits="userSpaceOnUse">
                <circle cx={compact ? 9 : 14} cy={compact ? 9 : 14} r={compact ? 4.5 : 7} fill={tone.light} opacity=".6" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#sg-studs)" />
          </svg>
          <Tower sprint={sprint} compact={compact} width={towerW} room={height - (compact ? 68 : 90)} reduce={reduce} />
        </div>
        <div className={`flex min-w-0 flex-1 flex-col ${compact ? "p-3" : "p-6"}`}>
          <p className={`opacity-70 ${compact ? "text-[12px]" : "text-[14px]"}`}>Your kind of PM</p>
          <h3 className={`font-display font-semibold leading-[0.95] tracking-tight ${compact ? "mt-0.5" : "mt-1"}`} style={{ fontSize: nameSize }}>
            {verdict.name}
          </h3>
          <p className={`leading-snug opacity-85 ${compact ? "mt-1.5 text-[12px]" : "mt-3 text-[15.5px]"}`}>{verdict.line}</p>
          <dl className={`mt-auto ${compact ? "space-y-1 pt-2" : "space-y-1.5 pt-3"}`}>
            {scores(sprint).map((s) => (
              <div key={s.label} className="flex items-center justify-between gap-2">
                <dt className={`whitespace-nowrap font-medium ${compact ? "text-[12px]" : "text-[13.5px]"}`}>{s.label}</dt>
                <dd className="flex shrink-0 gap-[3px]">
                  <span className="sr-only">{s.value} out of 8</span>
                  {Array.from({ length: 8 }, (_, i) => (
                    <span
                      key={i}
                      className="rounded-full"
                      style={{
                        width: dot, height: dot,
                        background: i < s.value ? (s.value >= 6 ? OBJ.good : s.value >= 3 ? OBJ.fair : OBJ.bad) : OBJ.paperEdge,
                      }}
                    />
                  ))}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
      <div
        className={`flex items-center border-t-2 border-dashed ${compact ? "gap-2.5 px-3 py-2.5" : "gap-5 px-6 py-4"}`}
        style={{ borderColor: OBJ.paperEdge }}
      >
        <p className={`min-w-0 flex-1 leading-snug ${compact ? "text-[12px]" : "text-[14px]"}`}>
          <span className="opacity-75">You said no {cut} {cut === 1 ? "time" : "times"}. Shiv's take: </span>
          <span className="font-semibold">“{SHIV_RULE}”</span>
        </p>
        <PushButton ref={ref} compact={compact} onClick={(e) => onReplay(e.detail === 0)} className={compact ? "h-9 px-3 text-[12.5px]" : "h-12 px-5 text-[15px]"}>
          Play again
        </PushButton>
      </div>
    </div>
  );
});

/** A key you press down, not a flat pill. */
export const PushButton = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement> & { compact: boolean }>(
  function PushButton({ compact, className = "", style, ...rest }, ref) {
    return (
      <span className="relative shrink-0 rounded-[10px]" style={{ background: "#000", paddingBottom: compact ? 4 : 6 }}>
        <button
          ref={ref}
          type="button"
          className={`sg-key block rounded-[10px] font-semibold transition-transform duration-100 [@media(hover:hover)]:hover:-translate-y-0.5 active:translate-y-1 ${className}`}
          style={{ background: "#3A302A", color: OBJ.paper, boxShadow: "inset 0 2px 0 #6A5B51", ...style }}
          {...rest}
        />
      </span>
    );
  },
);
