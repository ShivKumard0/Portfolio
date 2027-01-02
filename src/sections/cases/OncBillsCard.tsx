/**
 * The card in <OncPhone />: five named wallets woven one by one over bare threads.
 * It is drawn once at its opened size. While playing, its lips stand lower and cover the
 * upper cloth, so opening it only uncovers what is already there.
 */
import { memo, useEffect, useRef } from "react";
import type { MutableRefObject } from "react";
import { KEEP } from "../../ui/revive";
import { DYE, weave } from "../../ui/weave";
import { BILLS, STUCK, pocketCloth } from "./OncBillsArt";
import type { Plan, Reg } from "./OncPhoneLayout";

type Paint = (ctx: CanvasRenderingContext2D, ratio: number) => void;

/** How wide the light on the waiting card is, px, and how far it leans. */
export const SHEEN = { w: 46, lean: 16 };

/** Cloth on a canvas sized from its layout box, so an enlarged card stays sharp. */
export function Loom({ w, h, z, near, paint, keep }: { w: number; h: number; z: number; near: boolean; paint: Paint; keep?: (n: HTMLCanvasElement | null) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const job = useRef(paint);
  job.current = paint;
  useEffect(() => {
    const c = ref.current;
    const ctx = c?.getContext("2d", KEEP);
    if (!c || !ctx || !near) return;
    const ratio = Math.min(2, Math.max(1.3, window.devicePixelRatio || 1) * z);
    c.width = Math.round(w * ratio);
    c.height = Math.round(h * ratio);
    ctx.scale(ratio, ratio);
    job.current(ctx, ratio);
  }, [w, h, z, near]);
  const hold = (n: HTMLCanvasElement | null) => {
    (ref as MutableRefObject<HTMLCanvasElement | null>).current = n;
    keep?.(n);
  };
  return <canvas ref={hold} className="absolute inset-0 h-full w-full" />;
}

/** An empty loom: threads are strung, nothing is woven yet. */
function strung(ctx: CanvasRenderingContext2D, ratio: number, w: number, h: number) {
  ctx.fillStyle = "rgb(247 245 238 / .4)";
  for (let x = 2; x < w; x += 5) ctx.fillRect(Math.round(x * ratio) / ratio, 0, Math.max(1, Math.round(ratio)) / ratio, h);
  ctx.fillStyle = "rgb(247 245 238 / .13)";
  for (let y = h - 25; y > 0; y -= 26) ctx.fillRect(0, Math.round(y * ratio) / ratio, w, 1);
}

/** Turmeric chip with one stepped diamond cut into it. */
function Chip({ w, h, shine }: { w: number; h: number; shine?: boolean }) {
  const [base, line] = shine ? ["#fffbe9", "#ffe9a8"] : [DYE.turmeric, "#a86a00"];
  return (
    <svg width={w} height={h} viewBox="0 0 56 44" className="absolute" style={{ right: 0, top: 0 }}>
      <rect x="1" y="1" width="54" height="42" rx="7" fill={base} stroke={line} strokeWidth="1.6" />
      <path d="M1 15h11M1 29h11M44 15h11M44 29h11M28 1v5M28 38v5" stroke={line} strokeWidth="1.6" />
      <path d="M26 7h4v3h4v3h4v3h4v3h3v6h-3v3h-4v3h-4v3h-4v3h-4v-3h-4v-3h-4v-3h-4v-3h-3v-6h3v-3h4v-3h4v-3h4z" fill="none" stroke={line} strokeWidth="1.6" />
      <path d="M26 17h4v3h4v4h-4v3h-4v-3h-4v-4h4z" fill={line} />
    </svg>
  );
}

const box = "absolute inset-x-0";

/** Everything behind the slips: the card's shadow and the far side of its wallets. */
export const CardBack = memo(function CardBack({ p, reg }: { p: Plan; reg: Reg }) {
  const { top, base, lip } = p.card;
  const r = p.narrow ? 14 : 20;
  return (
    <>
      <div ref={reg("cardShade")} className={box} style={{ willChange: "transform", top: top + lip, height: base - top - lip, borderRadius: r, background: DYE.deep, boxShadow: "0 1px 0 #0d1140, 0 2px 0 #0d1140, 0 3px 0 #0b0e38, 0 4px 0 #0b0e38, 0 5px 0 #090b30, 0 22px 30px -12px rgb(4 6 34 / .75)" }} />
      <div ref={reg("cardFar")} className="absolute" style={{ willChange: "transform", left: 6, right: 6, top: top - 7, height: lip, borderRadius: "11px 11px 0 0", background: "#2c348a", boxShadow: `inset 0 1.5px 0 ${DYE.cotton}` }} />
    </>
  );
});

/** Everything in front of the slips: cloth, foot and stitching hang from the base, the lips move on their own. */
export const CardFront = memo(function CardFront({ p, reg, near }: { p: Plan; reg: Reg; near: boolean }) {
  const { w, lip, cloth, foot, bw, top, base, cell } = p.card;
  const small = p.narrow;
  const pad = small ? 16 : 24;
  const cross = small ? 6 : 8;
  const chipY = Math.round((foot - (small ? 30 : 40)) / 2) - (small ? 2 : 3);
  const r = small ? 14 : 20;
  const [inset, bend] = [6, small ? 9 : 14];
  const full = lip + cloth + foot;
  const [bottom, right] = [full - inset, w - inset];
  const gold = { fill: "none", strokeWidth: small ? 1.8 : 2.2, strokeDasharray: small ? "6 4" : "8 5", strokeLinecap: "round" as const };
  const sides = `M${inset} ${lip}V${bottom - bend}a${bend} ${bend} 0 0 0 ${bend} ${bend}H${right - bend}a${bend} ${bend} 0 0 0 ${bend} ${-bend}V${lip}`;
  const over = `M${inset} ${lip}V${inset + bend}a${bend} ${bend} 0 0 1 ${bend} ${-bend}H${right - bend}a${bend} ${bend} 0 0 1 ${bend} ${bend}V${lip}`;
  // a whole picture ends one row above the foot
  const rows = cloth / cell;
  const cloths = useRef<(HTMLCanvasElement | null)[]>([]);
  return (
    <>
      <div ref={reg("cardPane")} className={`${box} overflow-hidden`} style={{ top: base - full, height: full, willChange: "transform" }}>
      <div ref={reg("cardBody")} className="absolute inset-0 overflow-hidden" style={{ borderRadius: r, willChange: "transform" }}>
        <div className={box} style={{ top: lip, height: cloth, background: DYE.deep }}>
          {/* Above the patterns that wait under it, which are made last, from the cloths themselves. */}
          <div className="absolute inset-0" style={{ zIndex: 1 }}>
            <Loom w={w} h={cloth} z={p.z} near={near} paint={(ctx, ratio) => strung(ctx, ratio, w, cloth)} />
          </div>
        </div>
        {BILLS.map((b, k) => (
          <div key={b.pocket} className="absolute overflow-hidden" style={{ left: k * bw, top: lip, width: bw, height: cloth, zIndex: 2 }}>
            <div ref={reg(`band${k}`)} className="absolute inset-0" style={{ clipPath: "inset(100% 0 0 0)" }}>
              <Loom keep={(n) => void (cloths.current[k] = n)} w={bw} h={cloth} z={p.z} near={near} paint={(ctx) => weave(ctx, { x: 0, y: 0, w: bw, h: cloth }, cell, (x, y) => pocketCloth(k, x, y - rows + 34), [], 11 + k, 0.16)} />
            </div>
            <div ref={reg(`weft${k}`)} className={`${box} top-0 h-[2px] opacity-0`} style={{ willChange: "transform, opacity", background: "#fffdf4" }} />
          </div>
        ))}
        {/* what each wallet will be, faint under the bare threads until it is woven */}
        {BILLS.map((b, k) => (
          <div key={b.pocket} ref={reg(`ghost${k}`)} className="absolute" style={{ left: k * bw, top: lip, width: bw, height: cloth, opacity: 0.2, willChange: "opacity" }}>
            <Loom w={bw} h={cloth} z={p.z} near={near} paint={(ctx) => cloths.current[k] && ctx.drawImage(cloths.current[k]!, 0, 0, bw, cloth)} />
          </div>
        ))}
        <div
          className={`${box} bottom-0`}
          style={{
            zIndex: 3,
            height: foot,
            color: DYE.indigo,
            boxShadow: "0 -1px 0 #0a0d38",
            background: `repeating-linear-gradient(90deg, rgb(27 33 96 / .05) 0 1px, transparent 1px 3px), repeating-linear-gradient(180deg, rgb(27 33 96 / .04) 0 1px, transparent 1px 3px), linear-gradient(180deg, ${DYE.cotton}, #ece8db)`,
          }}
        >
          <div className="absolute whitespace-nowrap font-display font-bold" style={{ left: pad, top: small ? 10 : foot / 2 - 21, fontSize: small ? 23 : 28, lineHeight: 1 }}>
            One RuPay card
          </div>
          <svg className="absolute" style={{ left: pad, top: small ? 35 : foot / 2 + 9 }} width={16 * cross * 1.6 + 60} height={cross}>
            {Array.from({ length: 16 }, (_, i) => {
              const x = i * cross * 1.45 + Math.floor(i / 4) * cross * 1.5;
              return <path key={i} d={`M${x + 1} 1l${cross - 2} ${cross - 2}m0 ${2 - cross}l${2 - cross} ${cross - 2}`} stroke={DYE.lac} strokeWidth={small ? 1.6 : 2} strokeLinecap="round" />;
            })}
          </svg>
          <div className="absolute" style={{ right: pad, top: chipY, width: 0, height: 0 }}>
            <Chip w={small ? 38 : 50} h={small ? 30 : 40} />
          </div>
        </div>
        {/* gold running stitch, with a thread's shadow under it */}
        <svg className="absolute inset-0" width={w} height={full} style={{ zIndex: 3 }}>
          <path d={sides} {...gold} stroke="#5a3a00" opacity=".45" transform="translate(0 1.2)" />
          <path d={sides} {...gold} stroke={DYE.turmeric} />
        </svg>
      </div>
      </div>

      <div ref={reg("cardLips")} className={`${box} overflow-hidden`} style={{ willChange: "transform", top, height: lip + 4, borderRadius: `${r}px ${r}px 0 0` }}>
        {BILLS.map((b, k) => (
          <div
            key={b.pocket}
            className="absolute flex items-center justify-center text-center"
            style={{
              left: k * bw, top: 0, width: bw, height: lip,
              background: `linear-gradient(180deg, #fff 0 2px, ${DYE.cotton} 2px, #ebe7da)`,
              borderRight: k < 4 ? "1px solid rgb(27 33 96 / .38)" : undefined,
              boxShadow: "0 1px 0 #0a0d38, 0 4px 0 rgb(6 8 44 / .38)",
              color: DYE.indigo,
              paddingTop: small ? 9 : 8,
              fontFamily: '"Anek Latin", Mukta, sans-serif',
              fontStretch: small ? "75%" : k === STUCK ? "80%" : "88%", // the long name stays clear of the stitching
              fontWeight: 600,
              fontSize: small ? 14.5 : 16.5,
              letterSpacing: "-.01em",
              lineHeight: small ? "13.5px" : "20px",
            }}
          >
            {small && k === STUCK ? (
              <span>
                Reimburse-
                <br />
                ment
              </span>
            ) : (
              b.pocket
            )}
          </div>
        ))}
        <svg className="absolute inset-0" width={w} height={lip}>
          <path d={over} {...gold} stroke="#5a3a00" opacity=".45" transform="translate(0 1.2)" />
          <path d={over} {...gold} stroke={DYE.turmeric} />
        </svg>
      </div>

      {/* While it waits, the card catches the light: a narrow band goes over it as it tilts, and shows on the gold. */}
      <div ref={reg("sheen")} className={`${box} overflow-hidden`} style={{ top, height: base - top, borderRadius: r, opacity: 0.001, willChange: "opacity" }}>
        <div ref={reg("sheenBar")} className="absolute left-0 top-0 overflow-hidden" style={{ width: SHEEN.w, height: base - top, background: "rgb(247 245 238 / .22)", willChange: "transform" }}>
          <div ref={reg("sheenGold")} className="absolute left-0 top-0" style={{ width: w, height: base - top, willChange: "transform" }}>
            <svg className="absolute left-0 top-0 overflow-visible" width={w} height={base - top}>
              <path d={over} {...gold} stroke="#fffdf4" />
              <path d={sides} {...gold} stroke="#fffdf4" transform={`translate(0 ${base - full - top})`} />
            </svg>
          </div>
        </div>
      </div>

      {/* one band of light runs over the gold when the money is back */}
      <div ref={reg("shine")} className={box} style={{ top: base - full, height: full, opacity: 0.001, willChange: "transform, opacity" }}>
        <svg className="absolute inset-0" width={w} height={full}>
          <path d={sides} {...gold} stroke="#fffdf4" />
          <path d={over} {...gold} stroke="#fffdf4" />
        </svg>
        <div className="absolute" style={{ right: pad, bottom: foot - chipY, width: 0, height: 0 }}>
          <Chip shine w={small ? 38 : 50} h={small ? 30 : 40} />
        </div>
      </div>
    </>
  );
});
