/** Ravi, Meera and one office file, for the Vantage piece. Drawn at a fixed size; a face's origin is its chin. */
import type { MutableRefObject } from "react";
import { DYE } from "../../ui/weave";

const TAPES = [DYE.madder, DYE.lac, DYE.sky, DYE.madder, DYE.leaf, DYE.lac];
/** A few pixels out of line, as a pile really sits. */
export const JIG = [0, 3, -2, 4, -3, 1, -4, 2, -1, 3, 1, -3, 2, -1];

/** A file seen from its spine: buff card covers, paper between, cotton tape, a paper tab. Origin: middle of its bottom edge. */
export function OfficeFile({ id, w, h }: { id: number; w: number; h: number }) {
  return (
    <>
      <rect x={-w / 2 + 4} y={-h + 3} width={w - 8} height={h - 5} fill="#fffdf6" />
      <path d={`M${-w / 2 + 6} ${-h + 5.8}H${w / 2 - 6}M${-w / 2 + 5} ${-h + 8}H${w / 2 - 8}M${-w / 2 + 7} ${-h + 10.2}H${w / 2 - 6}`} stroke="#d9d2bd" strokeWidth="1" />
      <rect x={-w / 2} y={-h} width={w} height="4" rx="1.5" fill={id % 2 ? "#e3b877" : "#d9a864"} />
      <rect x={-w / 2} y="-3.5" width={w} height="3.5" rx="1.5" fill={id % 2 ? "#c08a45" : "#b47d3a"} />
      <rect x={-w / 2 + w * 0.2 + (id % 3) * 6} y={-h} width="7" height={h} fill={TAPES[id % 6]} />
      <rect x={w / 2 - 46 - (id % 2) * 8} y={-h - 1} width="26" height="5" rx="1" fill={DYE.cotton} stroke="#b9ab84" strokeWidth=".8" />
    </>
  );
}

export interface Face {
  head: SVGGElement | null;
  body: SVGGElement | null;
  eyes: SVGGElement | null;
}
interface PersonProps {
  calm: boolean;
  face: MutableRefObject<Face>;
}

export function Ravi({ calm, face }: PersonProps) {
  return (
    <>
      <g ref={(e) => (face.current.body = e)} stroke="#a9bbdc" fill="none">
        <path d="M-92 96C-90 48 -62 34 -26 26H26C62 34 90 48 92 96V170H-92Z" fill="#fbfcff" stroke="none" />
        <path d="M60 40C80 52 91 66 92 96V170H52C58 130 62 80 60 40Z" fill="#dfe9f8" stroke="none" />
        <path d="M-26 26L0 58L26 26L17 8H-17Z" fill="#9a5c38" stroke="none" />
        <path d="M-28 22L-40 34L-14 66L0 52ZM28 22L40 34L14 66L0 52Z" fill="#fff" strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M0 56V170M-60 70C-58 100 -60 130 -56 170M60 70C58 100 60 130 56 170" strokeWidth="2" />
      </g>
      <g ref={(e) => (face.current.head = e)} fill="none" strokeLinecap="round">
        <path d="M-17 -8H17V24C10 34 -10 34 -17 24Z" fill="#9a5c38" />
        <path d="M-51 -46A7 12 0 0 0 -37 -46A7 12 0 0 0 -51 -46ZM37 -46A7 12 0 0 0 51 -46A7 12 0 0 0 37 -46Z" fill="#9a5c38" />
        <path d="M-43 -62C-44 -94 -26 -104 0 -104C26 -104 44 -94 43 -62C44 -28 28 0 0 1C-28 0 -44 -28 -43 -62Z" fill="#b87548" />
        <path d="M0 1C28 0 44 -28 43 -62C43 -70 42 -78 38 -85C39 -44 26 -12 0 1Z" fill="#9a5c38" opacity=".5" />
        <path d="M-46 -58C-52 -92 -40 -116 -8 -118C22 -122 48 -110 46 -58L41 -52C40 -64 40 -76 38 -84C24 -78 8 -84 -4 -90C-16 -80 -30 -80 -38 -78C-40 -72 -40 -64 -41 -52L-46 -58Z" fill="#231a2c" />
        <path d="M-30 -106C-20 -112 -4 -113 10 -111" stroke="#4d3f5e" strokeWidth="3" />
        {/* brows: raised in the middle when worried */}
        <path d={calm ? "M-31 -62Q-21 -67 -11 -62M11 -62Q21 -67 31 -62" : "M-31 -62Q-22 -69 -11 -69M11 -69Q22 -69 31 -62"} stroke="#231a2c" strokeWidth="4" />
        {calm ? (
          <path d="M-30 -48Q-21 -56 -12 -48M12 -48Q21 -56 30 -48" stroke="#2b1620" strokeWidth="3.2" />
        ) : (
          <>
            <path d="M-30.500 -49A9.500 7 0 0 0 -11.500 -49A9.500 7 0 0 0 -30.500 -49ZM11.500 -49A9.500 7 0 0 0 30.500 -49A9.500 7 0 0 0 11.500 -49Z" fill="#fff8ec" />
            <g ref={(e) => (face.current.eyes = e)} fill="#2b1620">
              <circle cx="-21" cy="-49" r="4.4" />
              <circle cx="21" cy="-49" r="4.4" />
            </g>
            <path d="M-31 -50Q-21 -60 -11 -50M11 -50Q21 -60 31 -50" stroke="#2b1620" strokeWidth="2.8" />
            <path d="M-28 -39Q-21 -36 -14 -39M14 -39Q21 -36 28 -39" stroke="#8a4e2e" strokeWidth="2" />
          </>
        )}
        <path d="M1 -48C3 -38 8 -32 2 -29Q-2 -27.500 -5 -30" stroke="#7d4427" strokeWidth="2.8" />
        <path d="M-17 -21C-10 -26 -4 -25 0 -23C4 -25 10 -26 17 -21C10 -19 4 -20 0 -20C-4 -20 -10 -19 -17 -21Z" fill="#231a2c" />
        <path d={calm ? "M-12 -14Q0 -4 12 -14" : "M-8 -11Q0 -14 8 -11"} stroke="#5c2a20" strokeWidth="3" />
      </g>
    </>
  );
}

export function Meera({ calm, face, worried }: PersonProps & { worried: boolean }) {
  return (
    <>
      <path d="M-38 -88L-46 -58C-56 -10 -50 26 -40 40H40C52 24 54 -14 46 -58L38 -88Z" fill="#2a1c26" />
      <g ref={(e) => (face.current.body = e)} fill="none">
        <path d="M-86 96C-84 50 -56 36 -24 28H24C56 36 84 50 86 96V170H-86Z" fill="#c23a6c" />
        <path d="M-24 28C-18 48 18 48 24 28L15 8H-15Z" fill="#b87550" />
        <path d="M24 28C40 60 20 120 -20 170H70L86 96C84 50 56 36 24 28Z" fill={DYE.turmeric} />
        <path d="M24 28C40 60 20 120 -20 170" stroke="#c23a6c" strokeWidth="4" />
        <path d="M31 32C48 66 28 124 -8 170" stroke={DYE.indigo} strokeWidth="3" strokeDasharray="5 4" />
      </g>
      <g ref={(e) => (face.current.head = e)} fill="none" strokeLinecap="round">
        <path d="M-15 -8H15V22C9 32 -9 32 -15 22Z" fill="#b87550" />
        <path d="M-40 -60C-41 -92 -24 -102 0 -102C24 -102 41 -92 40 -60C41 -28 25 -1 0 1C-25 -1 -41 -28 -40 -60Z" fill="#d19468" />
        <path d="M0 1C25 -1 41 -28 40 -60C40 -68 39 -76 36 -83C37 -44 24 -12 0 1Z" fill="#b87550" opacity=".5" />
        <path d="M-47 -44C-54 -92 -32 -118 0 -118C32 -118 54 -92 47 -44C42 -62 36 -82 2 -100C-34 -84 -42 -62 -47 -44Z" fill="#2a1c26" />
        <path d="M2 -116V-101" stroke="#6a4a5c" strokeWidth="2" />
        <path d="M-32 -96C-26 -104 -18 -109 -8 -111" stroke="#58405a" strokeWidth="3" />
        <circle cx="1" cy="-73" r="3" fill="#c23a6c" />
        <path d={worried ? "M-29 -61Q-20 -67 -11 -67M11 -67Q20 -67 29 -61" : "M-29 -62Q-20 -68 -11 -63M11 -63Q20 -68 29 -62"} stroke="#2a1c26" strokeWidth="3" />
        {calm ? (
          <path d="M-28 -48Q-19 -56 -11 -48M11 -48Q19 -56 28 -48" stroke="#2b1620" strokeWidth="3" />
        ) : (
          <>
            <path d="M-28 -49A8.500 6.500 0 0 0 -11 -49A8.500 6.500 0 0 0 -28 -49ZM11 -49A8.500 6.500 0 0 0 28 -49A8.500 6.500 0 0 0 11 -49Z" fill="#fff8ec" />
            <g ref={(e) => (face.current.eyes = e)} fill="#2b1620">
              <circle cx="-19.500" cy="-49" r="4.200" />
              <circle cx="19.500" cy="-49" r="4.200" />
            </g>
            <path d="M-29 -49Q-20 -59 -11 -50M11 -50Q20 -59 29 -49" stroke="#2b1620" strokeWidth="3" />
          </>
        )}
        <path d="M0 -46C2 -37 6 -32 1 -29Q-2 -28 -4 -30" stroke="#a0623e" strokeWidth="2.500" />
        {worried ? (
          <path d="M-8 -11Q0 -15 8 -11" stroke="#a8324e" strokeWidth="3" />
        ) : (
          <path d="M-12 -16Q0 -5 12 -16Q0 -13 -12 -16Z" fill="#a8324e" stroke="#a8324e" strokeWidth="2.400" strokeLinejoin="round" />
        )}
        <circle cx="-42" cy="-30" r="4" fill={DYE.turmeric} />
        <circle cx="42" cy="-30" r="4" fill={DYE.turmeric} />
      </g>
    </>
  );
}
