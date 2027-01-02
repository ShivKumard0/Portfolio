import { CSSProperties, ReactNode, memo, useMemo } from "react";
import { COLOUR, Woven, awningMotif, counterMotif, garlandMotif, hangingMotif, pilesMotif, wallMotif } from "./CittaaStreetCloth";
import type { StallDye } from "./CittaaStreetCloth";
import type { StallBox } from "./CittaaStreetGeometry";

export const place = (w: number, h: number, transform: string, style?: CSSProperties): CSSProperties => ({
  width: w,
  height: h,
  transform,
  ...style,
});

/** The pitch of the awning cloth, shared with the loop that unrolls it. */
export const awning = (b: StallBox) => {
  const run = b.depth * 0.6 + b.over;
  const drop = b.bt - b.top;
  return { run, drop, len: Math.hypot(run, drop), at: `translate3d(0,${b.top}px,${-b.depth * 0.6}px)`, pitch: (Math.atan2(run, drop) * 180) / Math.PI };
};

/** Where a phone name cloth hangs, far enough out to turn without cutting into the stall. */
export const hungAt = (b: StallBox) => `translate3d(${b.w / 2}px,${b.bb}px,${b.over + 9}px)`;

export const Stall = memo(function Stall({
  id,
  box: b,
  dye,
  phone,
  end,
  inside = COLOUR.deep,
  wall = "#232a72",
  size,
  kind,
  banner,
  garland = false,
  children,
}: {
  id: string;
  box: StallBox;
  dye: StallDye;
  phone: boolean;
  /** which outer side can ever be seen */
  end?: "left" | "right";
  inside?: string;
  wall?: string;
  size: number;
  /** which cloths hang and lie in it, so no two stalls are copies */
  kind: number;
  /** phone only: the name hangs on its own cloth, this share of the stall wide */
  banner?: number;
  garland?: boolean;
  children: ReactNode;
}) {
  const { w, depth, over } = b;
  const cell = phone ? 2.4 : 3;
  const roof = awning(b);
  const hang = { w: w * 0.92, h: (b.ct - b.bb) * (phone ? 0.86 : 0.74) };
  const piles = { w: w * 0.84, h: (b.ct - b.bb) * 0.3 };
  const side = { w: depth * 0.6, h: (b.ct - b.bt) * 0.72 };
  const m = useMemo(
    () => ({
      hang: hangingMotif(hang.w, hang.h, dye, phone, kind),
      garland: garlandMotif(w, phone),
      counter: counterMotif(w, -b.ct, dye, phone),
      awning: awningMotif(w, roof.len, dye, phone),
      piles: pilesMotif(piles.w, piles.h, dye, kind),
      side: wallMotif(side.w, side.h, dye),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [b, dye, phone, kind]
  );
  // where the awning passes over the front edge of the wall
  const eave = ((roof.drop * depth * 0.6) / roof.run / -b.top) * 100;
  const planks = `repeating-linear-gradient(90deg,${COLOUR.woodEnd} 0 ${depth / 4 - 2}px,#653a15 ${depth / 4 - 2}px ${depth / 4}px)`;

  return (
    <div data-id={id} style={{ transform: `translate3d(${b.x}px,0,${b.z}px)` }}>
      <div data-id={`${id}-shade`} style={place(w * 1.02, depth + over * 1.2, `translate3d(0,-0.5px,${-depth}px) rotateX(90deg)`, { background: "rgba(18,22,74,.36)" })} />
      <div data-id={`${id}-body`}>
        <div style={place(w, -b.top, `translate3d(0,${b.top}px,${-depth}px)`, { background: inside })} />
        {end === "right" && (
          <div
            style={place(depth, -b.top, `translate3d(${w}px,${b.top}px,${-depth}px) rotateY(-90deg)`, {
              background: wall,
              clipPath: `polygon(0 0,40% 0,100% ${eave.toFixed(2)}%,100% 100%,0 100%)`,
            })}
          />
        )}
        {end === "right" && !phone && (
          <Woven
            w={side.w}
            h={side.h}
            cell={cell}
            motif={m.side}
            seed={13}
            flat={COLOUR[dye]}
            style={{ transform: `translate3d(${w + 1}px,${b.bt + 6}px,${-depth * 0.8}px) rotateY(-90deg)` }}
          />
        )}
        <Woven id={`${id}-hang`} w={hang.w} h={hang.h} cell={cell} motif={m.hang} seed={3} style={{ transform: `translate3d(${w * 0.04}px,${b.bb}px,${-depth * 0.55}px)` }} />
        <div style={place(w, depth * 0.55, `translate3d(0,${b.ct}px,${-depth * 0.55}px) rotateX(90deg)`, { background: COLOUR.woodLight })} />
        {!phone && (
          <Woven w={piles.w} h={piles.h} cell={cell} motif={m.piles} seed={21} feather={0.12} style={{ transform: `translate3d(${w * 0.08}px,${b.ct - piles.h + 1}px,${-depth * 0.2}px)` }} />
        )}
        <div data-id={`${id}-base`} style={{ transform: `translate3d(0,${b.ct}px,0)` }}>
          <Woven w={w} h={-b.ct} cell={cell} motif={m.counter} seed={9} feather={0.3} flat={COLOUR.wood} />
          {end && <div style={place(depth, -b.ct, `translate3d(${end === "right" ? w + 0.5 : -0.5}px,0,${-depth}px) rotateY(-90deg)`, { background: planks })} />}
        </div>
        <div data-id={`${id}-posts`} style={{ transform: `translate3d(0,${b.bt}px,0)` }}>
          <div style={place(depth, -b.bt, `translate3d(0,0,${-depth}px) rotateY(-90deg)`, { background: wall })} />
          {[0.012, 0.965].map((x) => (
            <div key={x} style={place(w * 0.024, -b.bt, `translate3d(${w * x}px,0,${over * 0.8}px)`, { background: COLOUR.post })} />
          ))}
        </div>
      </div>
      <Woven id={`${id}-awning`} w={w} h={roof.len} cell={cell} motif={m.awning} seed={5} flat={COLOUR[dye]} style={{ transform: `${roof.at} rotateX(${roof.pitch}deg)` }} />
      <div data-id={`${id}-board`} style={{ transform: "translate3d(0,0,0)" }}>
        <div
          className="font-display"
          style={place(w, b.bb - b.bt, `translate3d(0,${b.bt}px,${over}px)`, { ...cotton, fontSize: size, boxShadow: `inset 0 ${-4 * b.k}px ${COLOUR[dye]}` })}
        >
          {!banner && <span data-name>{children}</span>}
        </div>
        {garland && (
          <Woven w={w} h={phone ? 24 : 38} cell={cell} motif={m.garland} seed={31} feather={0.1} style={{ transform: `translate3d(0,${b.bb - 1}px,${over + 1}px)` }} />
        )}
        {banner && (
          // hung from one point, so it turns to face the visitor as the street turns
          <div data-id={`${id}-name`} style={{ transform: hungAt(b) }}>
            <div
              className="font-display"
              style={place(w * banner, 136 * b.k, `translate3d(${(-w * banner) / 2}px,0,0)`, {
                ...cotton,
                fontSize: size,
                writingMode: "vertical-rl",
                boxShadow: `inset 0 0 0 2px ${COLOUR[dye]}`,
              })}
            >
              <span data-name>{children}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
});

const cotton: CSSProperties = {
  display: "grid",
  placeItems: "center",
  background: COLOUR.cotton,
  color: COLOUR.indigo,
  fontWeight: 700,
  lineHeight: 1.05,
  textAlign: "center",
  whiteSpace: "nowrap",
};
