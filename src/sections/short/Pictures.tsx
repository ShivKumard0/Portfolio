import { CSSProperties, ReactNode } from "react";
import { DYE, FOUR } from "../../ui/weave";

/*
 * One small paper picture for each line on the sheet, 88 by 64.
 * While its row is pointed at or pressed, a part inside <Go> moves from `from` to `to`, and a pulse is drawn again (short.css).
 */

const INK = DYE.indigo;
const PAPER = "#fffefa";
const SKIN = "#a8683f";

const Go = ({ from, to, ms, children }: { from?: string; to?: string; ms?: number; children: ReactNode }) => (
  <g className="short-go" style={{ "--from": from ?? "none", "--to": to ?? "none", "--ms": `${ms ?? 180}ms` } as CSSProperties}>
    {children}
  </g>
);

/** Eight drawers, and one cloth over all of them. */
const sel = (
  <>
    {Array.from({ length: 8 }, (_, i) => {
      const [x, y] = [12 + (i % 4) * 16, 14 + Math.floor(i / 4) * 23];
      return (
        <g key={i}>
          <rect x={x} y={y} width="16" height="23" fill={DYE[FOUR[(i + Math.floor(i / 4) * 2) % 4]]} />
          <path d={`M${x + 5} ${y + 13}h6`} stroke={PAPER} strokeWidth="2.5" />
        </g>
      );
    })}
    <Go to="translateY(-4px)">
      <path d="M5.5 41v6M9.5 41v6M78.5 41v6M82.5 41v6" />
      <path d="M3 41V9q0-5 5-5h72q5 0 5 5v32h-9V16H12v25z" fill={DYE.turmeric} />
      <path d="M12.5 10h63" stroke={DYE.lac} strokeWidth="3.5" strokeDasharray="5 6.5" />
      <path d="M7.5 21v13M80.5 21v13" stroke={DYE.lac} strokeWidth="3.5" strokeDasharray="3 7" />
    </Go>
  </>
);

const heap = (x: number, w: number, h: number, fill: string) => (
  <path d={`M${x} 59q${w * 0.1} ${-h} ${w / 2} ${-h}q${w * 0.4} 0 ${w / 2} ${h}z`} fill={fill} />
);

/** One sack of material, and the three smaller piles that have to add up to it. */
const lnt = (
  <>
    <path d="M13 19C5 27 1 39 3 50q1 9 10 9h19q9 0 10-9c2-11-2-23-10-31z" fill="#f2dca4" />
    <path d="M22.5 31l8 8-8 8-8-8z" fill={DYE.madder} stroke="none" />
    <path d="M13 18L9 7q7 3 13.5 0q6.5 3 13.5 0l-4 11z" fill="#f2dca4" />
    <path d="M12 19h21" stroke={DYE.lac} strokeWidth="4.5" />
    <Go to="translateX(-6px)" ms={260}>
      {heap(47, 17, 24, DYE.leaf)}
    </Go>
    <Go to="translateX(-12px)" ms={330}>
      {heap(65, 13, 17, DYE.sky)}
    </Go>
    <Go to="translateX(-18px)" ms={400}>
      {heap(79, 11, 11, DYE.madder)}
    </Go>
  </>
);

/** A phone reading down a bill, with the card beside them. */
const onc = (
  <>
    <path d="M4 5h32v53l-5.3-4-5.3 4-5.4-4-5.3 4-5.4-4L4 58z" fill={PAPER} />
    <path d="M10 13h16M10 21h6M10 29h6M10 37h6M10 45h6" strokeWidth="2.5" />
    <rect x="19" y="9" width="28" height="46" rx="4" fill={INK} />
    <path d="M23 15h20v32H23z" fill="#d5e8fd" stroke="none" />
    <path d="M28 26h10M28 32h10M28 38h6" />
    <Go to="translateY(24.5px)" ms={480}>
      <path d="M23 18.8h20" stroke={DYE.leaf} strokeWidth="4" strokeLinecap="butt" />
    </Go>
    <rect x="52" y="31" width="34" height="24" rx="3" fill={DYE.lac} />
    <path d="M57 37h7v6h-7z" fill={DYE.turmeric} strokeWidth="1.5" />
    <path d="M57 49.5h14" stroke={PAPER} strokeWidth="2.5" />
  </>
);

/** Five places taken, one still open, and the piece that fits it. */
const cittaa = (
  <>
    <rect x="2" y="23" width="84" height="37" fill={PAPER} />
    {[0, 1, 2, 3, 4, 5].map((i) => (
      <rect key={i} x={6 + i * 13} y="29" width="11" height="25" fill={i === 3 ? DYE.deep : "#9fb0e6"} />
    ))}
    <Go from="translateY(-26px)" ms={220}>
      <rect x="45" y="29" width="11" height="25" fill={DYE.turmeric} />
      <path d="M50.5 38l3 3.5-3 3.5-3-3.5z" fill={INK} stroke="none" />
    </Go>
  </>
);

/** A paper with a pulse in it, and a seal. */
const paper = (
  <>
    <rect x="20" y="3" width="46" height="57" fill={PAPER} />
    <path d="M27 12h32" strokeWidth="4" />
    <path d="M27 20h21" />
    <path className="short-pulse" d="M26 35h8l4-9 6 15 4-6h12" pathLength="1" strokeDasharray="1" stroke={DYE.lac} strokeWidth="2.5" />
    <path d="M27 46h17M27 52h12" />
    <path d="M57 54v9l5-3 5 3v-9z" fill={DYE.lac} />
    <circle cx="62" cy="48" r="9" fill={DYE.turmeric} />
    <path d="M62 44l4 4-4 4-4-4z" fill={INK} stroke="none" />
  </>
);

const NINE = [DYE.lac, DYE.turmeric, DYE.sky, DYE.leaf, DYE.madder, DYE.turmeric, DYE.sky, DYE.lac, DYE.leaf];
/** How far each tile lies from its place: across, down, turned. */
const ASKEW = [[-3, 1, -17], [1, -3, 12], [3, 2, -9], [-2, -1, 14], [0, 2, -12], [3, -1, 18], [-3, 2, -8], [1, 3, 15], [2, 1, -16]];
/** Nine pieces lying about, which fall into a square. */
const nine = NINE.map((fill, i) => {
  const [x, y, turn] = ASKEW[i];
  return (
    <Go key={i} from={`translate(${x}px,${y}px) rotate(${turn}deg)`} ms={260}>
      <rect x={15 + (i % 3) * 20.5} y={2.5 + Math.floor(i / 3) * 20.5} width="17" height="17" fill={fill} />
    </Go>
  );
});

const person = (x: number, y: number, fill: string) => (
  <g key={x} transform={`translate(${x} ${y})`}>
    <path d="M-6 9l-3-15M6 9l3-15" strokeWidth="7" />
    <path d="M-6 9l-3-15M6 9l3-15" stroke={SKIN} strokeWidth="3.2" />
    <path d="M-7.5 30V11q0-6 7.5-6t7.5 6v19z" fill={fill} />
    <circle r="5.5" fill={SKIN} />
  </g>
);

/** A hall with its hands up. */
const hall = (
  <svg width="88" height="62" overflow="hidden">
    <Go to="translateY(-3px)">
      {person(22, 17, DYE.leaf)}
      {person(44, 17, DYE.turmeric)}
      {person(66, 17, DYE.sky)}
    </Go>
    {person(11, 40, DYE.sky)}
    {person(33, 40, DYE.lac)}
    {person(55, 40, DYE.madder)}
    {person(77, 40, DYE.leaf)}
  </svg>
);

/** A team at its table, and the chair that is still free. */
const team = (
  <>
    {[14, 44].map((x, i) => (
      <g key={x}>
        <path d={`M${x - 10} 40v-9q0-8 10-8t10 8v9z`} fill={[DYE.leaf, DYE.lac][i]} />
        <circle cx={x} cy="13.5" r="7" fill={SKIN} />
      </g>
    ))}
    <Go from="translateX(7px)" ms={260}>
      <path d="M65 42V21q0-4 4-4h9q4 0 4 4v21z" fill={DYE.turmeric} />
      <path d="M69.5 23v13M77.5 23v13" />
      <path d="M67 43v17M80 43v17" strokeWidth="2.5" />
    </Go>
    <path d="M2 38h58v7H2z" fill={PAPER} />
    <path d="M8 45v15M54 45v15" strokeWidth="2.5" />
    <path d="M24 38v-5h11v5" fill={DYE.sky} />
  </>
);

const PICTURES: Record<string, ReactNode> = {
  "case-sel": sel,
  "case-lnt": lnt,
  "case-onc": onc,
  "case-cittaa": cittaa,
  research: paper,
  projects: nine,
  gallery: hall,
  faq: team,
};

/** `of` is the section the picture's line leads to. */
export const Picture = ({ of }: { of: string }) => (
  <svg
    aria-hidden
    className="short-pic"
    width="88"
    height="64"
    viewBox="0 0 88 64"
    fill="none"
    stroke={INK}
    strokeWidth="2"
    strokeLinejoin="round"
    strokeLinecap="round"
  >
    {PICTURES[of]}
  </svg>
);
