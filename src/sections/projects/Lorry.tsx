import { memo } from "react";
import type { CSSProperties, ReactNode } from "react";
import { DYE } from "../../ui/weave";
import { ikatImage } from "./kit";

/**
 * A toy lorry built from flat CSS boxes, so it really turns as it drives.
 * The camera looks down from the front: ground depth shows at 0.6, height at 0.8. No perspective.
 * It points along +x: tailgate at -39, cab from 17 to 41.
 */
export const LEAN = "rotateX(53.13deg)";
const solid: CSSProperties = { position: "absolute", left: 0, top: 0, transformStyle: "preserve-3d" };
const face: CSSProperties = { position: "absolute", left: 0, top: 0, transformOrigin: "0 0", backfaceVisibility: "hidden" };
const cover: CSSProperties = { position: "absolute", inset: 0 };

interface BoxProps {
  /** centre, and height above the road */
  at: [x: number, y: number, z: number];
  size: [long: number, wide: number, high: number];
  top: string;
  side: string;
  end: string;
  /** drawn with the front of the lorry on the right; the far side gets its mirror image */
  sideArt?: ReactNode;
  backArt?: ReactNode;
}

function Box({ at: [x, y, z], size: [l, w, h], top, side, end, sideArt, backArt }: BoxProps) {
  const up = z + h;
  const t = (dx: number, dy: number, turn: string) => `translate3d(${x + dx}px,${y + dy}px,${up}px) ${turn}`;
  return (
    <>
      <div style={{ ...face, width: l, height: w, background: top, transform: t(-l / 2, -w / 2, "") }} />
      <div style={{ ...face, width: l, height: h, background: side, transform: t(-l / 2, w / 2, "rotateX(-90deg)") }}>{sideArt}</div>
      <div style={{ ...face, width: l, height: h, background: side, transform: t(l / 2, -w / 2, "rotateZ(180deg) rotateX(-90deg)") }}>
        {sideArt && <div style={{ ...cover, transform: "scaleX(-1)" }}>{sideArt}</div>}
      </div>
      <div style={{ ...face, width: w, height: h, background: end, transform: t(l / 2, w / 2, "rotateZ(-90deg) rotateX(-90deg)") }} />
      <div style={{ ...face, width: w, height: h, background: end, transform: t(-l / 2, -w / 2, "rotateZ(90deg) rotateX(-90deg)") }}>{backArt}</div>
    </>
  );
}

const shade = (a: number) => `linear-gradient(rgb(6 6 36/${a}),rgb(6 6 36/${a}))`;
const ROPES = `linear-gradient(90deg,transparent 24%,${DYE.indigo} 24% 28%,transparent 28% 72%,${DYE.indigo} 72% 76%,transparent 76%)`;
const GLASS = "#23306f";
const DARK = "#0c0d1c";
const WOOD = { top: "#e0ab67", side: "#b9783a", end: "#9c6029" };
const PLANKS = "repeating-linear-gradient(90deg,#c98b4b 0 7px,#9c6029 7px 8px)";
const wheel = (left: number, bottom = -5): CSSProperties => ({
  position: "absolute",
  left,
  bottom,
  width: 13,
  height: 13,
  borderRadius: "50%",
  background: `radial-gradient(circle,#c3cae6 0 2.4px,${DARK} 2.6px)`,
});

export const Lorry = memo(function Lorry({ dye }: { dye: string }) {
  const cloth = ikatImage(dye);
  return (
    <div style={solid}>
      {/* shadow on the road */}
      <div style={{ ...face, width: 82, height: 34, background: "rgb(6 6 36/.3)", transform: "translate3d(-37px,-13px,0)" }} />
      <Box
        at={[-11, 0, 5]}
        size={[56, 26, 4]}
        top={PLANKS}
        side="#23263f"
        end="#141629"
        sideArt={<><i style={wheel(5)} /><i style={wheel(19)} /></>}
      />
      {/* the load; its height is set from outside */}
      <div data-load style={{ ...solid, transform: "scaleZ(1)" }}>
        <Box at={[-12, 0, 9]} size={[47, 26, 17]} top={`${ROPES}, ${cloth}, ${dye}`} side={`linear-gradient(${DYE.indigo} 0 1px,transparent 1px), ${ROPES}, ${cloth}`} end={`${ROPES}, ${shade(0.2)}, ${dye}`} />
      </div>
      {/* side boards */}
      <Box
        at={[-12, 0, 8]}
        size={[52, 30, 8]}
        top="transparent"
        side={`linear-gradient(${WOOD.top} 0 2px,transparent 2px),linear-gradient(90deg,transparent 48%,${DYE.indigo} 48% 52%,transparent 52%),${WOOD.side}`}
        end="transparent"
      />
      {/* tailgate: a solid board with lights and a number plate */}
      <Box
        at={[-38.5, 0, 5]}
        size={[2.5, 30, 11]}
        top={WOOD.top}
        side={WOOD.end}
        end={WOOD.side}
        backArt={
          <i
            style={{
              ...cover,
              background: `linear-gradient(${WOOD.top},${WOOD.top}) 0 0/100% 2px no-repeat,linear-gradient(90deg,${DYE.madder} 0 5px,transparent 5px 9px,${DYE.cotton} 9px 21px,transparent 21px 25px,${DYE.madder} 25px) 0 5px/100% 4px no-repeat`,
            }}
          />
        }
      />
      {/* cab: doors and bonnet */}
      <Box
        at={[29, 0, 6]}
        size={[24, 29, 12]}
        top="#ffffff"
        side="#eef1fb"
        end="#cdd4ee"
        sideArt={
          <>
            <i style={{ position: "absolute", left: 0, right: 0, top: 5, height: 2.5, background: dye }} />
            <i style={{ position: "absolute", left: 1.5, width: 10, top: 0, bottom: 0, border: "solid #7d89c2", borderWidth: "0 1px" }} />
            <i style={{ position: "absolute", right: 0, width: 2, top: 3, height: 3.5, background: DYE.turmeric }} />
            <i style={{ position: "absolute", left: 8, bottom: 0, width: 16, height: 8, borderRadius: "8px 8px 0 0", background: "#3d4480" }} />
            <i style={wheel(9.5, -6)} />
          </>
        }
      />
      {/* cab: glass all round, a sloping windscreen, and a roof in the warehouse's colour */}
      <Box
        at={[28.5, 0, 18]}
        size={[23, 26, 13]}
        top={`linear-gradient(90deg,${dye} 0 16px,transparent 16px)`}
        side="transparent"
        end="transparent"
        sideArt={
          <svg width="23" height="13" viewBox="0 0 23 13" style={{ position: "absolute", left: 0, top: 0 }}>
            <path d="M0 0H16L23 13H0Z" fill="#fff" />
            <path d="M2 2H9V12H2ZM10.6 2H15L20.4 12H10.6Z" fill={GLASS} />
          </svg>
        }
        // Seen over the load when the lorry drives away from us.
        backArt={<i style={{ ...cover, background: `linear-gradient(${GLASS},${GLASS}) 4px 2px/18px 7px no-repeat,#eef1fb` }} />}
      />
      <div
        style={{
          ...face,
          width: 14.8,
          height: 26,
          background: `linear-gradient(${GLASS},${GLASS}) 1.5px 2px/12px 22px no-repeat,#fff`,
          transform: "translate3d(33px,-13px,31px) rotateY(61.7deg)",
        }}
      />
      {/* mirrors */}
      {[-16, 16].map((y) => (
        <Box key={y} at={[33.5, y, 19]} size={[1.5, 4, 7]} top={GLASS} side={GLASS} end={GLASS} />
      ))}
    </div>
  );
});
