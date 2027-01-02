import { memo, useEffect, useRef, type ReactNode } from "react";
import { motion, type MotionValue } from "framer-motion";
import { ICON, PENCIL } from "./SprintGameBrick";
import { LOOM, OBJ, SKIN, TONES, type CardId } from "./SprintGameData";
import type { Layout } from "./SprintGameLayout";

/*
 * The product. Whatever goes into the sprint is seen here, each brick in a place of its own: in pencil while it is
 * only being thought about, for real once it is in. Drawn in a box of 108 by 216, the glass 96 by 200 inside it.
 */

export type Ink = "off" | "pencil" | "real";
export type Inks = Record<CardId, Ink>;

const PAPER = OBJ.paper;
const line = { fill: "none", strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
const drawn = { fill: "url(#sg-paper)", stroke: PENCIL, strokeWidth: 2, strokeDasharray: "5 3" };

const Glass = ({ on, children }: { on: boolean; children: ReactNode }) => <g className="sg-glass" style={{ opacity: on ? 1 : 0 }}>{children}</g>;

/** The same thing twice, in pencil and for real. */
const Both = ({ ink, children }: { ink: Ink; children: (pencil: boolean) => ReactNode }) => (
  <>
    <Glass on={ink === "pencil"}>{children(true)}</Glass>
    <Glass on={ink === "real"}>{children(false)}</Glass>
  </>
);

const diamond = (r: number) => `M0 ${-r}L${r} 0L0 ${r}L${-r} 0Z`;
const Logo = ({ x, y, r, pencil }: { x: number; y: number; r: number; pencil?: boolean }) => (
  <g transform={`translate(${x} ${y})`}>
    <path d={diamond(r)} {...(pencil ? drawn : { fill: LOOM.turmeric })} />
    <path d={diamond(r * 0.6)} fill={pencil ? "none" : LOOM.lac} stroke={pencil ? PENCIL : undefined} strokeWidth="1.6" />
    <path d={diamond(r * 0.25)} fill={pencil ? PENCIL : PAPER} />
  </g>
);

/** What the shop sells: three lengths of ikat, folded. */
const Cloth = () => (
  <>
    <rect x="5" width="86" height="84" rx="5" fill="#F6CF74" />
    <g transform="translate(48 46)">
      <ellipse cy="27" rx="37" ry="5" fill="#9C6B12" opacity=".4" />
      {[LOOM.lac, LOOM.indigo, LOOM.leaf].map((c, i) => {
        const row = (r: number, fx: number, fy: number) => [-24, -12, 0, 12, 24].map((q) => `M${q} ${22 - i * 15 - r}l${fx} ${fy} ${-fx} ${fy} ${-fx} ${-fy}Z`).join("");
        return (
          <g key={c}>
            <path d={`M-34 ${16 - i * 15}q-3 6 1 12H33q4 -6 1 -12Z`} fill={c} />
            <path d={row(4.6, 5, 4.6)} fill={PAPER} />
            <path d={row(2.4, 2.4, 2.4)} fill={i === 1 ? LOOM.lac : LOOM.turmeric} />
          </g>
        );
      })}
      <path d="M-34 -14q34 -11 68 0l-4 3q-30 -7 -60 0Z" fill="#257449" />
    </g>
  </>
);

/** What holds it together. In pencil it is about to come off. */
const Tape = ({ at, pencil }: { at: string; pencil?: boolean }) => (
  <g transform={at}>
    <path d="M-23 -8l3 2-2 3 2 3-3 3 2 4H23l-2-4 3-3-3-3 2-3-2-2Z" {...(pencil ? { ...drawn, strokeDasharray: "4 2.4" } : { fill: "#F2D98E", opacity: 0.94 })} />
    {!pencil && <path d="M-19 -4H19M-19 2H19" stroke="#D9B65A" strokeWidth=".8" />}
  </g>
);
const CRACK = "M108 54L90 62L96 72L78 84M90 62L84 52M96 72L106 80";
const WIRES = ["M96 214q12 8 8 -6q-3 -9 8 -12", "M92 214q16 14 16 -2"];

const PAY_Y = 154;

interface PhoneProps {
  L: Layout; inks: Inks;
  /** Pressed, and it worked. Or pressed, and it crashed. */
  paid: boolean; broke: boolean;
  /** Lifted by its owner, px, and shaken, degrees. */
  lift: MotionValue<number>; shake: MotionValue<number>;
}

export const Phone = memo(function Phone({ L, inks, paid, broke, lift, shake }: PhoneProps) {
  const { x, y, w, h } = L.phone;
  const small = w < 70;
  // Never under 14px on the glass, whatever the size of the phone.
  const text = small ? 24 : Math.max(16, Math.ceil((14.2 * 108) / w));
  const on = (id: CardId) => inks[id] !== "off";
  const big = on("logo"), works = on("checkout");
  const word = { textAnchor: "middle" as const, fontWeight: 700 };
  const cart = <g transform="translate(-16 -29) scale(.8)">{ICON.checkout}</g>;
  const undo = (
    <Both ink={inks.undo}>
      {(pencil) => (
        // While it crashes there is no Pay to stand beside, and the ribbon keeps its word.
        <g className="sg-slide" style={{ transform: works ? "translate(21px, 170px)" : `translate(${big && on("sales") ? 76 : 20}px, 106px)` }}>
          <circle r="15" {...(pencil ? drawn : { fill: LOOM.turmeric })} />
          <g transform="translate(-11.4 -12) scale(.56)">{ICON.undo}</g>
        </g>
      )}
    </Both>
  );
  const pay = (pencil: boolean) => {
    const px = on("undo") ? 40 : 8, pw = 88 - px, mid = px + pw / 2;
    return (
      <>
        {!pencil && <rect x={px} y={PAY_Y + 2} width={pw} height="32" rx="8" fill="#1C5F3D" />}
        {/* Pressed, it goes down onto its own edge and comes up as a tick. */}
        <g className={paid && !pencil ? "sg-press" : ""}>
          <rect x={px} y={PAY_Y} width={pw} height={pencil ? 32 : 31} rx="8" {...(pencil ? drawn : { fill: LOOM.leaf })} />
          <text x={mid} y={PAY_Y + 22 + (text > 20 ? 1.5 : 0)} fontSize={small ? text : text + 3} {...word} fill={pencil ? "#1C6E46" : "#fff"} className="sg-glass" style={{ opacity: paid && !pencil ? 0 : 1 }}>Pay</text>
          {!pencil && <path className="sg-tick" d={`M${mid - 10} ${PAY_Y + 16}l7 7 13 -14`} stroke="#fff" strokeWidth="5" {...line} style={{ opacity: paid ? 1 : 0 }} />}
        </g>
      </>
    );
  };
  const hx = 1.5 * L.sc, hy = h * 0.66;
  // It turns in the hand that holds it.
  const held = useRef<SVGGElement>(null);
  useEffect(() => shake.on("change", (turn) => held.current?.setAttribute("transform", `rotate(${turn} ${hx} ${hy})`)), [shake, hx, hy]);
  return (
    // The box is a plain one: a motion.svg keeps the first size it was given, whatever happens to the window.
    <motion.div className="pointer-events-none absolute" style={{ left: x, top: y, width: w, height: h, y: lift }} aria-hidden>
      <svg className="block overflow-visible" width={w} height={h}>
        {/* The palm is behind it, the fingers are in front. */}
        <ellipse cx={hx - 3 * L.sc} cy={hy - 2 * L.sc} rx={9 * L.sc} ry={15 * L.sc} fill={SKIN.user.b} />
        <g ref={held}>
          <g transform={`rotate(3 ${w / 2} ${h}) scale(${w / 108})`}>
            <rect x="1" y="3" width="110" height="218" rx="17" fill="#3C230A" opacity=".16" />
            <rect x="1" y="2" width="108" height="217" rx="16" fill="#3C230A" opacity=".3" />

            {/* The frame is drawn over the glass, so nothing on it needs to be cut to shape. */}
            <g transform="translate(6 8)">
              <rect x="-2" y="-2" width="100" height="204" fill="#FBF7EE" />
              <g className="sg-slide" style={{ transform: big ? "translate(4.8px, 60px) scale(.9, .83)" : "translate(0, 34px)" }}><Cloth /></g>
              <path className="sg-glass" d="M11 127H57M11 138H41" stroke="#D5CAB5" strokeWidth="6" strokeLinecap="round" style={{ opacity: big ? 0 : 1 }} />

              <rect x="-2" y="-2" width="100" height="32" fill={LOOM.indigo} />
              <Glass on={!big}>
                <Logo x={15} y={16} r={9} />
                <path d="M74 10h3l3 9h8l2 -6h-11" stroke="#fff" strokeWidth="1.8" {...line} />
                <path d="M81.6 22.6h0m5.4 0h0" stroke="#fff" strokeWidth="3" {...line} />
              </Glass>
              <Both ink={inks.logo}>
                {(pencil) => (
                  <>
                    <rect width="96" height="58" fill={pencil ? "#EFE6D2" : LOOM.indigo} />
                    <Logo x={48} y={30} r={25} pencil={pencil} />
                  </>
                )}
              </Both>

              {/* The Pay that does not work, under the card that says so. */}
              <rect x="8" y={PAY_Y + 6} width="80" height="30" rx="8" fill="#9BB5A6" transform={`rotate(5 88 ${PAY_Y})`} className="sg-glass" style={{ opacity: works ? 0 : 1 }} />
              <Both ink={inks.checkout}>{pay}</Both>
              {works && undo}

              <Both ink={inks.ceo}>
                {(pencil) => (
                  <g className="sg-slide" style={{ transform: `translate(48px, ${big ? 96 : 78}px)` }}>
                    <rect x="-29" y="-40" width="58" height="76" rx="27" {...(pencil ? drawn : { fill: "#F4EEE2", stroke: "#B8AC96", strokeWidth: 2 })} />
                    <rect x="-20" y="-31" width="40" height="58" rx="19" fill={pencil ? "none" : "url(#sg-sky)"} stroke={pencil ? PENCIL : undefined} strokeWidth="2" />
                    {pencil ? (
                      <path d="M-14 2L9 -8L14 -5L-8 8Z" stroke={PENCIL} strokeWidth="2" {...line} />
                    ) : (
                      <>
                        <path d="M-20 12C-13 2 -7 10 -1 6C6 0 13 7 20 8C20 20 12 27 0 27C-12 27 -20 20 -20 12Z" fill="#fff" />
                        <path d="M-20 4L9 -8L14 -5L-12 9Z" fill="#DDE3EE" stroke="#7D879E" />
                        <path d="M-20 -16q20 -20 40 0v-4q-3 -11 -20 -11q-17 0 -20 11Z" fill="#E9E0CE" />
                      </>
                    )}
                  </g>
                )}
              </Both>

              <Both ink={inks.sales}>
                {(pencil) => (
                  <g className="sg-slide" style={{ transform: `translateY(${big ? 58 : 30}px)` }}>
                    <path d="M0 34L34 0H66L0 66Z" {...(pencil ? drawn : { fill: LOOM.lac })} />
                    {!small && <text transform="translate(25.5 25.5) rotate(-45)" y="6" fontSize={text + 1} {...word} fill={pencil ? PENCIL : "#fff"}>Sold</text>}
                  </g>
                )}
              </Both>

              <Both ink={inks.ai}>
                {(pencil) => (
                  <g className="sg-slide" style={{ transform: `translate(68px, ${big ? 104 : 96}px)` }}>
                    <path d="M-22 -14q0 -8 8 -8h26q8 0 8 8v14q0 8 -8 8h-4l-2 9 -9 -9h-11q-8 0 -8 -8Z" {...(pencil ? drawn : { fill: "#fff", stroke: LOOM.indigo, strokeWidth: 2 })} />
                    {small ? <g transform="translate(-15 -21) scale(.7)">{ICON.ai}</g> : <text x="-1" y="-1" fontSize={text + 1} {...word} fill={OBJ.ink}>Arr!</text>}
                  </g>
                )}
              </Both>

              <Glass on={!works}>
                <g style={{ transform: `translate(48px, ${small ? 152 : 156}px)` }}>
                  <g className={broke ? "sg-fell" : ""} style={broke ? { transform: "translateY(8px)" } : undefined}>
                    <g transform="rotate(-4)">
                      <rect x="-41" y="-29" width="86" height="68" rx="7" opacity=".35" />
                      <rect x="-43" y="-33" width="86" height="68" rx="7" fill="#FFFDF6" />
                      {cart}
                      {small
                        ? <path d="M-9 17l18 12M9 17l-18 12" stroke={LOOM.lac} strokeWidth="5" {...line} />
                        : <text y="25" fontSize={Math.max(18, text)} {...word} fill="#B5341F">Crashed</text>}
                    </g>
                  </g>
                </g>
              </Glass>
              {!works && undo}
              <path d="M0 0H40L0 120Z" fill="#fff" opacity=".1" />
            </g>
            <path
              fillRule="evenodd" fill="#23252F"
              d="M15 0H93a15 15 0 0 1 15 15V201a15 15 0 0 1 -15 15H15a15 15 0 0 1 -15 -15V15a15 15 0 0 1 15 -15Z M15 8a9 9 0 0 0 -9 9V199a9 9 0 0 0 9 9H93a9 9 0 0 0 9 -9V17a9 9 0 0 0 -9 -9Z"
            />
            <path d="M3.4 205V15Q3.4 3.4 15 3.2H38" stroke="#5D6070" strokeWidth="1.6" {...line} />
            <rect x="1" y="1" width="106" height="214" rx="14" fill="none" stroke="#454857" strokeWidth="1.2" />
            <rect x="40" y="2.6" width="28" height="3.4" rx="1.7" fill="#0C0D12" />

            {/* The state the code is in. */}
            <Glass on={inks.debt === "off"}>
              <path d={WIRES[0]} stroke={LOOM.lac} strokeWidth="2.4" {...line} />
              <path d={WIRES[1]} stroke={LOOM.turmeric} strokeWidth="2.4" {...line} />
              <Tape at="translate(97 8) rotate(42)" />
              <Tape at="translate(9 206) rotate(40)" />
              <path d={CRACK} stroke="#fff" strokeWidth="1.1" fill="none" opacity=".75" />
            </Glass>
            <Glass on={inks.debt === "pencil"}>
              <path d={WIRES.join("")} stroke={PENCIL} strokeWidth="1.8" strokeDasharray="4 3" fill="none" />
              <Tape pencil at="translate(101 -1) rotate(24)" />
              <Tape pencil at="translate(3 213) rotate(58)" />
              <path d={CRACK} stroke={PENCIL} strokeWidth="1.8" strokeDasharray="4 3" fill="none" />
            </Glass>
          </g>
        </g>
        <g fill={SKIN.user.l} stroke={SKIN.user.s} strokeWidth={L.sc}>
          {[0, 1, 2, 3].map((i) => (
            <rect key={i} x={hx - 8 * L.sc} y={hy + (i * 7.2 - 15) * L.sc} width={(i === 3 ? 15 : 17) * L.sc} height={7.4 * L.sc} rx={3.7 * L.sc} />
          ))}
        </g>
      </svg>
    </motion.div>
  );
});

/** The user's other arm, from behind the table to the phone. It goes up with the phone. */
export const PhoneArm = memo(function PhoneArm({ L, lift }: { L: Layout; lift: MotionValue<number> }) {
  const { sc, phone: P } = L;
  const cx = L.slot * 4.5, hx = P.x + 1.5 * sc, hy = P.y + P.h * 0.66, foot = L.tableTop + 10 * sc;
  const d = `M${cx + 46 * sc} ${foot + 24 * sc}L${cx + 48 * sc} ${foot}C${cx + 74 * sc} ${foot - 4 * sc} ${hx - 14 * sc} ${hy + 34 * sc} ${hx - 3 * sc} ${hy + 12 * sc}`;
  return (
    <motion.svg className="pointer-events-none absolute inset-0 h-full w-full overflow-visible" style={{ y: lift }} aria-hidden>
      <path d={d} stroke={TONES.user.edge} strokeWidth={22.5 * sc} {...line} />
      <path d={d} stroke={TONES.user.main} strokeWidth={20 * sc} {...line} />
    </motion.svg>
  );
});
