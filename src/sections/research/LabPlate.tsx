import { CSSProperties, SVGProps, memo, useState } from "react";
import { Layout } from "./BodyLayout";
import { SIGNALS } from "./BodyWaves";
import { ON_BODY, PLATE, PULSE, TO_FINGER, UPPER_ARM } from "./LabArtery";
import { BREATH_LINE, CUT_BONE, HIDDEN_TUBE, LEADS, SENSORS, SHOULDER, SKULL_EDGE, SWEAT, VAULT } from "./LabWorn";

/*
 * The body and what it wears, in layers, so that each can move without the others being drawn again.
 * Skeleton after a public domain plate by T. Milton, 1808 (Wellcome Collection txa5xa7u); heart after J. Maclise, 1841/44
 * (kyttbpmq); brain after W. H. Lizars, about 1827 (mtjk2745). BodyEngine.ts moves what is marked data-*.
 */

const SRC = "/research/";
const html = (svg: string) => ({ dangerouslySetInnerHTML: { __html: svg } });

/** The body's own box: its pictures reach from x -40 to 352 and y 0 to 532. */
const WIDE = 392, HIGH = 532;
const share = (x: number, y: number, w: number, h: number): CSSProperties => ({
  position: "absolute", maxWidth: "none",
  left: `${((x + 40) / WIDE) * 100}%`, top: `${(y / HIGH) * 100}%`, width: `${(w / WIDE) * 100}%`, height: `${(h / HIGH) * 100}%`,
});
const from = (x: number, y: number) => `${((x + 40) / WIDE) * 100}% ${(y / HIGH) * 100}%`;
const Sheet = ({ children, ...rest }: SVGProps<SVGSVGElement>) => (
  <svg viewBox={`-40 0 ${WIDE} ${HIGH}`} className="absolute inset-0 h-full w-full" style={{ overflow: "visible" }} {...rest}>
    {children}
  </svg>
);
const Picture = ({ name, style, onLoad }: { name: string; style: CSSProperties; onLoad?: () => void }) => (
  <img src={`${SRC}${name}.webp`} alt="" draggable={false} loading="lazy" decoding="async" style={style} onLoad={onLoad} onError={onLoad} />
);

const ORGAN = "transition-opacity duration-150";
const FAR_EDGE = "linear-gradient(90deg, transparent 63%, rgba(0,0,0,.85) 76%)";

export const Plate = memo(function Plate({ at, row, label }: { at: Layout; row: number | null; label: string }) {
  const { s, k, ox, oy } = at;
  /** Until the skeleton is here, its sensors would hang in the air. */
  const [here, setHere] = useState(false);
  const fade = (i: number) => ({ opacity: row === null || row === i ? 1 : 0.25 });
  return (
    <>
      <div
        role="img"
        aria-label={label}
        className={`pointer-events-none absolute select-none transition-opacity duration-300 ${here ? "" : "opacity-0"}`}
        style={{ left: (ox - 40 * k) * s, top: oy * s, width: WIDE * k * s, height: HIGH * k * s }}
      >
        {/* A window that opens downward: it slides one way and what is in it the other, so nothing is drawn again. */}
        <div data-base className="absolute overflow-hidden" style={{ inset: "-20px -60px 0" }}>
        <div data-base-in className="absolute" style={{ inset: "20px 60px 0" }}>
          <Picture name="body" style={share(-40, 0, WIDE, HIGH)} onLoad={() => setHere(true)} />
          <div data-ribs className="absolute inset-0" style={{ transformOrigin: from(138, 172) }}>
            <Picture name="ribs" style={share(69.5, 163.5, 141, 159.5)} />
          </div>
          <Sheet data-breath style={{ overflow: "visible", opacity: 0.55 }}>
            <g transform={ON_BODY} {...html(BREATH_LINE)} />
          </Sheet>
          <Sheet>
            <clipPath id="lab-vault">
              <path d={VAULT} />
            </clipPath>
            <g {...html(SKULL_EDGE)} />
            <g transform={`translate(0 ${PLATE.y}) scale(${PLATE.scale}) translate(${PLATE.x} 0)`}>
              <path d={VAULT} fill="#0d1140" />
              <g clipPath="url(#lab-vault)">
                <image href={`${SRC}brain.webp`} x="690" y="42" width="202" height="146" preserveAspectRatio="none" />
                <image
                  href={`${SRC}brain.webp`} x="690" y="42" width="202" height="146" preserveAspectRatio="none"
                  className={ORGAN} style={{ filter: "brightness(1.3) saturate(1.5)", opacity: row === 0 ? 1 : 0 }}
                />
              </g>
              <g {...html(CUT_BONE)} />
            </g>
          </Sheet>
        </div>
        </div>

        <div data-arteries className="absolute inset-0">
          <canvas className="absolute inset-0 h-full w-full" />
          <canvas className="absolute inset-0 h-full w-full" />
          <Sheet>
            <g transform={ON_BODY} fill="none" stroke="#ffb9a6" strokeWidth="6" strokeLinecap="round">
              <path d={UPPER_ARM} className={ORGAN} style={{ opacity: row === 1 ? 1 : 0 }} />
              <path d={TO_FINGER} strokeWidth="4.5" className={ORGAN} style={{ opacity: row === 4 ? 1 : 0 }} />
            </g>
          </Sheet>
        </div>

        <div data-heart className="absolute inset-0" style={{ transformOrigin: from(147, 184) }}>
          <Picture name="heart" style={{ ...share(115, 172, 68, 100), filter: "brightness(0)", opacity: 0.45 }} />
          <Picture name="heart" style={share(118, 169, 66, 98)} />
          <div data-heart-busy className="absolute inset-0" style={{ opacity: 0 }}>
            <Picture name="heart" style={{ ...share(118, 169, 66, 98), filter: "brightness(1.18) saturate(1.25)" }} />
          </div>
          <div className={`absolute inset-0 ${ORGAN}`} style={{ opacity: row === 2 ? 1 : 0 }}>
            <Picture name="heart" style={{ ...share(118, 169, 66, 98), filter: "brightness(1.4) saturate(1.35)" }} />
          </div>
        </div>

        {/* The third to fifth ribs again, over the far edge of the heart: it sits inside the chest. */}
        <div data-ribs data-far className="absolute inset-0" style={{ transformOrigin: from(138, 172), mixBlendMode: "lighten" }}>
          <Picture
            name="ribs"
            style={{ ...share(69.5, 163.5, 141, 159.5), clipPath: "polygon(60% 25%, 84% 25%, 84% 68%, 60% 68%)", maskImage: FAR_EDGE, WebkitMaskImage: FAR_EDGE }}
          />
        </div>

        <Sheet>
          <g data-lead="tube" fill="none" stroke="#f2854f" strokeWidth="1.25" className={ORGAN} style={{ opacity: row === 1 ? 1 : row === null ? 0.85 : 0.3 }}>
            <g>
              <path d={HIDDEN_TUBE} stroke="#0d1140" strokeWidth="2" opacity="0.55" vectorEffect="non-scaling-stroke" />
              <path d={HIDDEN_TUBE} strokeDasharray="6 3" vectorEffect="non-scaling-stroke" />
              <path
                d={HIDDEN_TUBE} stroke="#ffc9a6" strokeWidth="1.5" strokeDasharray="6 3" vectorEffect="non-scaling-stroke"
                className={ORGAN} style={{ opacity: row === 1 ? 1 : 0 }}
              />
            </g>
          </g>
          {LEADS.map(([i, svg]) => (
            <g key={i} data-lead={i} className={ORGAN} style={fade(i)}>
              <g {...html(svg)} />
            </g>
          ))}
        </Sheet>
        {/* Each in its own small picture, so that it can settle on without the others being drawn again. */}
        {SENSORS.map(({ when, box: [x, y, w, h], svg }) => (
          <svg key={when} data-sensor={when} viewBox={`${x} ${y} ${w} ${h}`} style={{ ...share(x, y, w, h), overflow: "visible" }} {...html(svg)} />
        ))}
        <Sheet>
          <g fill="none" stroke="#a5f0c9" strokeWidth="1.3" className={ORGAN} style={{ opacity: row === 3 ? 1 : 0 }}>
            <circle cx="300" cy="455" r="6.4" />
            <circle cx="274" cy="462" r="6.4" />
          </g>
          {SWEAT.map((svg, i) => (
            <g key={i} data-sweat={i} style={{ opacity: 0 }} {...html(svg)} />
          ))}
        </Sheet>
        <Sheet data-pulse style={{ overflow: "visible", visibility: "hidden" }}>
          <path
            d={PULSE} transform={ON_BODY} pathLength="100" fill="none" stroke="#ffe3d8" strokeWidth="6.5" strokeLinecap="round"
            strokeDasharray="5 300"
          />
        </Sheet>
      </div>

      <svg
        aria-hidden
        className="pointer-events-none absolute left-0 top-0"
        style={{ overflow: "visible" }}
        width={at.w * s}
        height={at.h * s}
        viewBox={`0 0 ${at.w} ${at.h}`}
        fill="none"
      >
        <clipPath id="lab-shoulder">
          <path d={`M${SHOULDER.map(([x, y]) => `${ox + x * k} ${oy + y * k}`).join("L")}L${at.w} ${oy + 250 * k}V-20Z`} />
        </clipPath>
        {SIGNALS.map((signal, i) => {
          const way = cable(at, i);
          const hose = i === 1;
          const thin = at.phone;
          return (
            <g key={signal.key} data-cable={i} className={ORGAN} style={fade(i)} clipPath={hose ? "url(#lab-shoulder)" : undefined}>
              <path d={way} pathLength="1" stroke="#070a28" strokeWidth={hose ? (thin ? 4.6 : 6.5) : 4.2} />
              {hose && <path d={way} pathLength="1" stroke="#8f3f22" strokeWidth={thin ? 3.4 : 5} />}
              <path d={way} pathLength="1" stroke={signal.colour} strokeWidth={hose ? (thin ? 2.2 : 3.4) : 2} />
              <path d={way} pathLength="1" stroke={hose ? "#ffd3b8" : "#fff"} strokeWidth={hose ? 0.9 : 0.5} opacity={hose ? 1 : 0.6} transform={`translate(-.3 ${hose ? -1 : -0.5})`} />
              {/* The shoulder's own shadow, where the tube comes out from behind it. */}
              {hose && [0.125, 0.116, 0.107, 0.098, 0.089, 0.08, 0.071].map((q) => (
                <path key={q} d={way} pathLength="1" strokeDasharray={`${q} 2`} stroke="#14060f" strokeWidth={thin ? 3.6 : 5.4} opacity="0.17" />
              ))}
            </g>
          );
        })}
      </svg>
    </>
  );
});

/** From where each lead leaves the body to the front end it serves. */
function cable(L: Layout, i: number) {
  const body = (x: number, y: number) => [L.ox + x * L.k, L.oy + y * L.k];
  const e = L.bx, y = L.row[i], p = (...v: number[]) => v.map((q) => q.toFixed(1)).join(" ");
  const [a, b] = [body(227, 32), body(187, 158), body(224, 262), body(303, 420), body(315, 509)][i];
  const start = `M${p(a, b)}C`;
  if (L.phone) return start + [
    p(a + 29, b + 3, e - 38, y + 1, e, y),
    p(a + 20, b - 8, e - 44, y + 1, e, y),
    p(a + 29, b + 10, e - 42, y + 3, e, y),
    p(a + 21, b - 2, e - 32, y + 4, e, y),
    p(Math.max(a + 18, e - 14), b + 4, Math.min(a + 8, e - 18), y, e, y),
  ][i];
  return start + [
    p(a + 35 * L.k, b + 4, e - 60, y, e, y),
    p(a + 34 * L.k, b - 15 * L.k, e - 84, y, e, y),
    p(a + 34 * L.k, b + 2, e - 58, y, e, y),
    `${p(...body(332, 412), ...body(312, 300), e - 24, y + 7)}C${p(e - 20, y - 1, e - 13, y, e, y)}`,
    `${p(a + 30, b + 2, e + 8, y + 110, e - 4, y + 62)}C${p(e - 14, y + 24, e - 20, y, e, y)}`,
  ][i];
}
