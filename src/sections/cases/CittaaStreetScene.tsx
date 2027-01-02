import { CSSProperties, memo, useMemo } from "react";
import { BASKET, COLOUR, DAWN_HEM, Woven, basketMotif, borderMotif, dawnMotif, diamond, lightMotif, nightMotif, runnerMotif, sunMotif } from "./CittaaStreetCloth";
import type { StallDye } from "./CittaaStreetCloth";
import { rowStall, sixthStall } from "./CittaaStreetGeometry";
import type { Street } from "./CittaaStreetGeometry";
import { Stall, place } from "./CittaaStreetStall";

export const NAMES: [name: string, dye: StallDye][] = [
  ["Amaha", "sky"],
  ["YourDOST", "leaf"],
  ["Lissun", "lac"],
  ["Wysa", "madder"],
  ["Lyra Health", "peri"],
];
const ENDS = ["left", undefined, "right", undefined, "right"] as const;

const SOLID =
  "absolute left-1/2 [transform-style:preserve-3d] [&_div]:absolute [&_div]:left-0 [&_div]:top-0 [&_div]:origin-[0_0] [&_div]:[transform-style:preserve-3d] [&_canvas]:absolute [&_canvas]:left-0 [&_canvas]:top-0 [&_canvas]:origin-[0_0]";

/** Everything that is built once and then only moved. The loop finds its parts by data-id. */
export const Scene = memo(function Scene({ g, enlarge }: { g: Street; enlarge: number }) {
  const { phone } = g;
  const row = useMemo(() => NAMES.map((_, i) => rowStall(g, i)), [g]);
  const sixth = useMemo(() => sixthStall(g), [g]);
  const m = useMemo(
    () => ({
      night: nightMotif(g),
      dawn: dawnMotif(g),
      sun: sunMotif(g.sun.r),
      border: borderMotif(phone ? 18 : 24),
      runner: runnerMotif(g.runner, phone),
    }),
    [g, phone]
  );
  const sky = phone ? 3 : 4;
  const sun = g.sun.r * 2 + 12;
  const reach = g.roll.z - g.sixth.z;
  const slab = phone ? 110 : 290;
  const joint = phone ? 5 : 8;
  const ground = phone ? { w: 2600, h: 2100, near: 340 } : { w: 6600, h: 4400, near: 640 };

  return (
    <div aria-hidden className="absolute inset-0">
      <div className="absolute inset-x-0 top-0 overflow-hidden bg-[#12164a]" style={{ height: g.horizon }}>
        <Woven w={g.W} h={g.horizon} cell={sky} motif={m.night} seed={4} style={{ position: "absolute" }} />
        <Woven id="light" w={g.light.w} h={g.horizon - g.light.y} cell={4} motif={lightMotif} seed={9} style={{ position: "absolute", left: g.light.x, top: g.light.y }} />
        <Woven id="dawn" w={g.W} h={g.horizon + DAWN_HEM} cell={sky} motif={m.dawn} seed={4} style={{ position: "absolute", top: -DAWN_HEM, transform: "translate3d(0,105%,0)" }} />
        <Woven id="sun" w={sun} h={sun} cell={sky} motif={m.sun} seed={6} style={{ position: "absolute", left: g.sun.x - sun / 2, top: g.sun.y - sun / 2, transform: "translate3d(0,300px,0)" }} />
        {g.offices.map(([x, y, w], i) => (
          <Office key={x} id={`office${i}`} x={x} y={y} w={w} h={g.horizon - y} />
        ))}
      </div>

      {/* the ground is its own scene, cut off level, so the skyline never tilts as the street turns */}
      <div
        className="absolute inset-x-0 overflow-hidden"
        style={{ top: g.horizon, height: g.H - g.horizon, perspective: g.P, perspectiveOrigin: `50% ${g.eye - g.horizon}px`, background: "#d5daf0" }}
      >
        <div data-id="ground" className={SOLID} style={{ top: g.floor - g.horizon }}>
          <div style={{ transform: `translate3d(${-ground.w / 2}px,0,${ground.near - ground.h}px) rotateX(90deg)` }}>
            {Array.from({ length: Math.floor(ground.w / slab) }, (_, i) => (
              <div key={`x${i}`} style={place(joint, ground.h, `translate3d(${(i + 0.5) * slab}px,0,0)`, { background: "#c0c6e6" })} />
            ))}
            {Array.from({ length: Math.floor(ground.h / slab) }, (_, i) => (
              <div key={`y${i}`} style={place(ground.w, joint, `translate3d(0,${(i + 0.5) * slab}px,0)`, { background: "#c0c6e6" })} />
            ))}
          </div>
        </div>
      </div>

      <div className="absolute inset-0" style={{ perspective: g.P, perspectiveOrigin: `50% ${g.eye}px` }}>
        <div data-id="world" className={SOLID} style={{ top: g.floor }}>
          {NAMES.map(([name, dye], i) => (
            <Stall key={name} id={`stall${i}`} box={row[i]} dye={dye} phone={phone} end={ENDS[i]} kind={i} banner={phone ? 0.5 : undefined} size={(phone ? 21 : 28) * enlarge * row[i].k}>
              {name}
            </Stall>
          ))}
          <Woven
            id="runner"
            w={g.runner}
            h={reach}
            cell={3}
            motif={m.runner}
            feather={0.3}
            flat={COLOUR.turmeric}
            style={{ visibility: "hidden", transform: `translate3d(${g.sixth.x - g.runner / 2}px,-1px,${g.sixth.z}px) rotateX(90deg)` }}
          />
          {!phone && (
            <div style={{ transform: "translate3d(-120px,0,300px)" }}>
              <div data-id="basket">
                <div style={place(BASKET.w * 0.9, 46, `translate3d(${BASKET.w * -0.43}px,-0.6px,-36px) rotateX(90deg)`, { background: "rgba(18,22,74,.34)" })} />
                <Woven w={BASKET.w} h={BASKET.h} cell={3} motif={basketMotif} seed={8} feather={0.14} style={{ transform: `translate3d(${-BASKET.w / 2}px,${-BASKET.h}px,0)` }} />
              </div>
            </div>
          )}
          <Roll g={g} />
          <Stall id="sixth" box={sixth} dye="turmeric" phone={phone} end="right" inside="#5c1230" wall="#701c3e" kind={5} garland size={phone ? 27 * Math.min(1.06, enlarge) : 30}>
            <span style={{ fontSize: phone ? 27 * Math.min(1.06, enlarge) : 23 * Math.min(1.25, enlarge) }}>CITTAA</span>
            <br />
            Early {phone && <br />}
            detection
          </Stall>
        </div>
      </div>

      <Woven w={g.W} h={phone ? 18 : 24} cell={2.6} motif={m.border} seed={5} feather={0.16} flat={COLOUR.lac} style={{ position: "absolute", left: 0, bottom: 0 }} />
    </div>
  );
});

function Office({ id, x, y, w, h }: { id: string; x: number; y: number; w: number; h: number }) {
  const cols = Math.floor((w - 8) / 14);
  const lit: JSX.Element[] = [];
  for (let j = 0; j * 15 + 18 < h; j++)
    for (let i = 0; i < cols; i++)
      if ((i * 7 + j * 5 + x) % 4)
        lit.push(<rect key={`${i}-${j}`} x={8 + i * 14} y={10 + j * 15} width={8} height={8} fill={(i + j) % 3 ? COLOUR.turmeric : COLOUR.cotton} />);
  return (
    <svg data-id={id} width={w} height={h} className="absolute" style={{ left: x, top: y, transform: "translate3d(0,300px,0)" }}>
      <rect width={w} height={h} fill={COLOUR.indigo} />
      {lit}
    </svg>
  );
}

/** The bolt of cloth: eight woven faces that really roll, tied with two red strings. */
function Roll({ g }: { g: Street }) {
  const w = g.runner;
  const r = g.roll.h / 2;
  const face = r * 2 * Math.tan(Math.PI / 8);
  const faces = useMemo(() => {
    const edge = g.phone ? 10 : 14;
    return Array.from({ length: 8 }, (_, i) => (x: number, y: number) => {
      if (x < 8 || x > w - 8) return "deep" as const;
      if (x < edge || x > w - edge) return "cotton" as const;
      return diamond(x, y - i * face, w / 2, face * 4, "turmeric");
    });
  }, [g, w, face]);
  const on = (i: number, out: number, x = 0) => `rotateX(${i * 45}deg) translate3d(${x}px,${-face / 2}px,${r + out}px)`;
  const plane = (i: number, background: string) => <div key={i} style={place(w, face + 0.6, on(i, 0.7), { background })} />;
  const band = g.phone ? 4 : 7;

  return (
    <div data-id="roll">
      <div data-id="roll-shade" style={place(w + 10, r * 2.6, `translate3d(-5px,-0.6px,${-r * 1.6}px) rotateX(90deg)`, { background: "rgba(18,22,74,.34)" })} />
      <div data-id="roll-tube">
        <div data-id="roll-turn">
          {faces.map((motif, i) => (
            <Woven key={i} w={w} h={face + 0.6} cell={3} motif={motif} feather={0.2} flat={COLOUR.turmeric} style={{ transform: on(i, 0) }} />
          ))}
          {[0, w].map((x) => (
            <div key={x} style={place(r * 2, r * 2, `translate3d(${x}px,${-r}px,${r}px) rotateY(90deg)`)}>
              <Spiral r={r} />
            </div>
          ))}
        </div>
        <div data-id="roll-light">{[plane(2, "rgba(255,255,255,.3)"), plane(1, "rgba(255,255,255,.14)"), plane(-1, "rgba(6,6,36,.42)")]}</div>
        {[0.24, 0.72].map((x, i) => (
          <div key={x} data-id={`string${i}`}>
            {[-1, 0, 1, 2].map((k) => (
              <div key={k} style={place(band, face + 1.4, on(k, 1.6, w * x), { background: k < 0 ? "#8f1c1f" : COLOUR.string })} />
            ))}
            <div style={place(44, 34, `translate3d(${w * x + band / 2 - 22 * (g.phone ? 0.6 : 1)}px,${-r * 0.95}px,${r + 4}px) scale(${g.phone ? 0.6 : 1})`)}>
              <svg width={44} height={34} fill="none" stroke={COLOUR.string} strokeWidth={4.5} strokeLinecap="round" className="block">
                <path d="M22 12C14 0 2 3 5 11s12 4 17 1c5 3 14 7 17-1S30 0 22 12M22 12l-8 17M22 12l9 16" />
              </svg>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Spiral({ r }: { r: number }) {
  let d = "";
  for (let a = 0; a <= Math.PI * 7; a += 0.3) {
    const q = 1 + (r * 0.92 * a) / (Math.PI * 7);
    d += `${a ? "L" : "M"}${(r + q * Math.cos(a)).toFixed(1)} ${(r + q * Math.sin(a)).toFixed(1)}`;
  }
  return (
    <svg width={r * 2} height={r * 2} className="block overflow-visible">
      <circle cx={r} cy={r} r={r * 1.05} fill={COLOUR.turmeric} />
      <path d={d} fill="none" stroke={COLOUR.deep} strokeWidth={r * 0.1} />
    </svg>
  );
}

export const SIGN: CSSProperties = {
  position: "absolute",
  display: "grid",
  placeItems: "center",
  textAlign: "center",
  background: COLOUR.cotton,
  color: COLOUR.indigo,
  fontWeight: 700,
  lineHeight: 1.18,
  boxShadow: `inset 0 -3px 0 ${COLOUR.turmeric}`,
};
