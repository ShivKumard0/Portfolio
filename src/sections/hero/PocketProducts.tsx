import type { CSSProperties, ReactNode } from "react";
import { DYE } from "../../ui/weave";
import { PRODUCTS } from "./PocketData";
import type { ProductId } from "./PocketData";
import { clamp } from "./PocketGeometry";
import type { Geo } from "./PocketGeometry";

/*
 * Each piece is cut to its own outline and sewn on the wall above a cloth name tag.
 * The drawing plays once as it lands and once more on hover or focus.
 * d: a line that draws itself. f: a fill that settles in after it.
 */
const CSS = `
.pk-piece{outline:none;text-decoration:none;visibility:hidden}
.pk-on{visibility:visible;animation:pk-sew .24s cubic-bezier(.2,1.5,.5,1) var(--at) backwards}
@keyframes pk-sew{from{opacity:0;transform:scale(1.22) rotate(var(--off))}}
.pk-art,.pk-tag{transition:transform .18s ease-out}
.pk-art .cut{fill:#f7f5ee;stroke:#f7f5ee;stroke-width:9;stroke-linejoin:round;stroke-linecap:round}
.pk-art .under .cut{fill:#0a0b30;stroke:#0a0b30}
.pk-art .d{stroke-dasharray:1;animation:pk-d .45s ease-out var(--at) both}
.pk-art .f{animation:pk-f .3s ease-out calc(var(--at) + .16s) both}
.pk-art .scan{opacity:0}
.pk-art .flag{transform-box:fill-box;transform-origin:0 50%}
.pk-tag{position:relative;box-shadow:0 2px 0 #0a0b30,0 4px 8px rgba(6,6,36,.5)}
.pk-tag::after{content:"";position:absolute;inset:3px;border:1.5px dashed rgba(27,33,96,.42);pointer-events:none}
.pk-tag b{text-decoration:underline;text-decoration-thickness:2px;text-underline-offset:.16em}
.pk-piece:hover .pk-art,.pk-piece:focus-visible .pk-art{transform:translateY(-7px) scale(1.05)}
.pk-piece:hover .pk-tag b{text-decoration-thickness:4px}
.pk-piece:focus-visible .pk-tag{box-shadow:0 0 0 4px #ffc63d,0 0 0 7px #0a0b30}
.pk-piece:focus-visible .pk-tag::after{border:3px solid #1b2160;inset:0}
.pk-piece:hover .scan,.pk-piece:focus-visible .scan{animation:pk-scan .6s ease-in-out}
.pk-piece:hover .sheet,.pk-piece:focus-visible .sheet{animation:pk-sheet .6s cubic-bezier(.3,0,.3,1)}
.pk-piece:hover .flag,.pk-piece:focus-visible .flag{animation:pk-flag .6s ease-in-out}
.pk-piece:hover .run,.pk-piece:focus-visible .run{animation:pk-d .6s ease-in-out}
@keyframes pk-d{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}
@keyframes pk-f{from{opacity:0;transform:translateY(3px)}to{opacity:1;transform:none}}
@keyframes pk-scan{0%{opacity:1;transform:translateY(0)}90%{opacity:1}100%{opacity:0;transform:translateY(38px)}}
@keyframes pk-sheet{0%{transform:translateY(-9px) rotate(-3deg)}65%{transform:translateY(2px)}100%{transform:none}}
@keyframes pk-flag{0%,100%{transform:none}25%{transform:skewY(11deg) scaleX(.9)}55%{transform:skewY(-9deg)}80%{transform:skewY(5deg) scaleX(.95)}}
@media (prefers-reduced-motion:reduce){.pk-piece,.pk-piece *{animation:none!important;transition:none!important}.pk-piece:hover .pk-art,.pk-piece:focus-visible .pk-art{transform:none}}
`;

const FLAGS = [[9, 38], [22, 34], [35, 38], [48, 34], [61, 38]];
const DROP = "M6 6h120v20l-7.5 5-7.5-5-7.5 5-7.5-5-7.5 5-7.5-5-7.5 5-7.5-5-7.5 5-7.5-5-7.5 5-7.5-5-7.5 5-7.5-5-7.5 5-7.5-5z";
const signal = (i: number) => `M6 ${10 + i * 11}h8l3.5-5 5 10 3.5-5h5C48 ${10 + i * 11} 46 32 66 32`;

/** 132 by 64. `cut` is the outline of the cloth it is sewn on with. */
const ART: Record<ProductId, { cut: ReactNode; draw: ReactNode }> = {
  // a bill photographed on a phone, next to a plain card
  rbl: {
    cut: (
      <>
        <rect x="10" y="5" width="33" height="54" rx="5" transform="rotate(-7 26 32)" />
        <rect x="54" y="13" width="68" height="43" rx="5" transform="rotate(6 88 34)" />
      </>
    ),
    draw: (
      <>
        <g transform="rotate(6 88 34)" className="card">
          <rect x="54" y="13" width="68" height="43" rx="5" fill={DYE.madder} />
          <path d="M54 25h68" stroke={DYE.deep} strokeWidth="8" />
          <rect x="61" y="39" width="20" height="8" fill={DYE.cotton} />
          <path d="M100 47h15M100 41h15" stroke={DYE.turmeric} strokeWidth="3" />
        </g>
        <g transform="rotate(-7 26 32)">
          <rect x="10" y="5" width="33" height="54" rx="5" fill={DYE.indigo} />
          <path d="M14 10h25v43l-4.2-3-4.2 3-4.2-3-4.2 3-4.1-3-4.1 3z" fill="#fff" />
          <path className="d" pathLength={1} d="M18 17h17" stroke={DYE.indigo} strokeWidth="2.4" />
          <path className="d" pathLength={1} d="M18 24h17" stroke={DYE.indigo} strokeWidth="2.4" />
          <path className="d" pathLength={1} d="M18 31h9" stroke={DYE.indigo} strokeWidth="2.4" />
          <path className="d" pathLength={1} d="M18 40h17" stroke={DYE.madder} strokeWidth="4" />
          <path className="scan" d="M9 11h35" stroke={DYE.lac} strokeWidth="3" />
        </g>
      </>
    ),
  },
  // one cloth laid over eight cabinets, one per system
  sel: {
    cut: <rect x="6" y="6" width="120" height="53" />,
    draw: (
      <>
        <g className="f">
          {[DYE.sky, DYE.lac, DYE.leaf, DYE.madder, DYE.sky, DYE.leaf, DYE.lac, DYE.madder].map((c, i) => (
            <g key={i}>
              <rect x={7.2 + i * 15} y="20" width="12.6" height="39" fill={c} />
              <path d={`M${7.2 + i * 15} 45h12.6M${11.5 + i * 15} 38h4M${11.5 + i * 15} 52h4`} stroke={DYE.deep} strokeWidth="2" />
            </g>
          ))}
        </g>
        <g className="sheet">
          <path d={DROP} fill={DYE.turmeric} />
          <path className="d" pathLength={1} d="M10 12h112" stroke={DYE.indigo} strokeWidth="2.4" />
          <path className="d" pathLength={1} d="M10 20l7-4 7 4 7-4 7 4 7-4 7 4 7-4 7 4 7-4 7 4 7-4 7 4 7-4 7 4 7-4 7 4" fill="none" stroke={DYE.lac} strokeWidth="2.4" />
        </g>
      </>
    ),
  },
  // five flags huddled together, one standing clear
  cittaa: {
    cut: (
      <>
        <path d="M6 59h112M90 59V5h36l-8 10 8 10H90M9 59V38h13v-4h9v4h17v-4h9v4h14v9H61v12z" />
      </>
    ),
    draw: (
      <>
        {FLAGS.map(([x, y]) => (
          <g key={x}>
            <path className="d" pathLength={1} d={`M${x} 59V${y}`} stroke="#5b62a0" strokeWidth="2.4" />
            <path className="f" d={`M${x} ${y}h10v9H${x}z`} fill="#a4abd6" />
          </g>
        ))}
        <path className="d" pathLength={1} d="M90 59V4" stroke={DYE.indigo} strokeWidth="4" />
        <path className="flag" d="M92 5h35l-8 10 8 10H92z" fill={DYE.lac} />
        <path className="d" pathLength={1} d="M5 59h114" stroke={DYE.indigo} strokeWidth="3" />
      </>
    ),
  },
  // five body signals become one paper
  score: {
    cut: (
      <>
        {[0, 1, 2, 3, 4].map((i) => <path key={i} d={signal(i)} />)}
        <path d="M74 4h30l12 12v44H74z" />
      </>
    ),
    draw: (
      <>
        {[DYE.lac, DYE.sky, DYE.leaf, DYE.madder, DYE.indigo].map((c, i) => (
          <path key={c} className="d run" pathLength={1} d={signal(i)} fill="none" stroke={c} strokeWidth="3" />
        ))}
        <g className="f">
          <path d="M74 4h30l12 12v44H74z" fill="#fff" stroke={DYE.indigo} strokeWidth="3" strokeLinejoin="round" />
          <path d="M104 4v12h12" fill="none" stroke={DYE.indigo} strokeWidth="3" strokeLinejoin="round" />
          <path d="M81 16h16" stroke={DYE.indigo} strokeWidth="4" />
          <path d="M80 33h8l4-9 6 17 4-8h8" fill="none" stroke={DYE.lac} strokeWidth="3" strokeLinejoin="round" />
          <path d="M81 48h28" stroke={DYE.indigo} strokeWidth="2.6" />
        </g>
      </>
    ),
  },
};

export default function PocketProducts({ g, on }: { g: Geo; on: boolean }) {
  const { short, W } = g;
  const phone = W < 600; // a tablet has the phone's layout but room for bigger type
  const pad = short ? "4px 8px 2px" : phone ? "6px 9px 4px" : "7px 14px 5px";
  return (
    <>
      <style>{CSS}</style>
      {PRODUCTS.map((p, i) => {
        const box = g.panels[i];
        // hung a little out of line, so it reads as things sewn on by hand
        const outer = i === 0 || i === 3;
        // below desktop his shoulders are close, so the tags keep to the outside edges
        const tagLeft = g.compact ? i < 2 : outer;
        const artLeft = g.compact && box.w > 130 ? tagLeft : outer;
        const art = ART[p.id];
        return (
          <a
            key={p.id}
            href={p.href}
            className={`pk-piece absolute flex flex-col justify-end ${on ? "pk-on" : ""}`}
            style={{
              left: box.x, top: box.y, width: box.w, height: box.h, color: DYE.indigo,
              ["--at" as string]: `${i * 110}ms`,
              ["--off" as string]: `${[-5, 4, 5, -4][i]}deg`,
            } as CSSProperties}
          >
            {on && (
              <svg
                aria-hidden
                viewBox="0 0 132 64"
                preserveAspectRatio={artLeft ? "xMinYMax meet" : "xMaxYMax meet"}
                className="pk-art relative z-[1] block w-full overflow-visible"
                style={{ flex: "1 1 0", minHeight: 0, maxHeight: box.w * (phone ? 0.46 : 0.4), marginBottom: phone ? -3 : -7 }}
              >
                <g className="under" transform="translate(0 3)" opacity=".55"><g className="cut">{art.cut}</g></g>
                <g className="cut">{art.cut}</g>
                {art.draw}
              </svg>
            )}
            <span
              className="pk-tag block"
              style={{ background: DYE.cotton, padding: pad, alignSelf: tagLeft ? "flex-start" : "flex-end", whiteSpace: "pre", lineHeight: 1.14 }}
            >
              <b className="block font-display" style={{ fontSize: (phone ? (short ? 15.5 : 17) : clamp(W * 0.034, 21, 36)) * (p.long ? (phone ? 0.94 : 0.84) : 1), fontStretch: p.long && phone ? "75%" : "100%" }}>
                {p.name}
              </b>
              <span className="block font-medium" style={{ fontSize: phone ? 14 : clamp(W * 0.0235, 15.5, 24), marginTop: p.long && !phone ? 4 : 0 }}>
                {phone ? p.factPhone : p.fact}
              </span>
            </span>
          </a>
        );
      })}
    </>
  );
}
