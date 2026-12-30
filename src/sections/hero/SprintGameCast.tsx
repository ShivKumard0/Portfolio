import { memo, useEffect, type ReactNode } from "react";
import { motion, useAnimationControls, useTransform, type MotionValue } from "framer-motion";
import { OBJ, TONES, type Mood, type Who } from "./SprintGameData";

const INK = OBJ.ink;
const PAPER = OBJ.paper;

interface FaceProps {
  x: number; y: number; gap: number; mood: Mood;
  px: MotionValue<number>; py: MotionValue<number>;
  eye?: number; brow?: number; mouthY?: number; blink: number;
}

/** Eyes, brows and mouth. The gaze follows whatever is being moved around. */
function Face({ x, y, gap, mood, px, py, eye = 8, brow = 3.4, mouthY = 19, blink }: FaceProps) {
  const tilt = mood === "cross" ? 20 : mood === "worried" ? -20 : 0;
  const lift = mood === "shock" || mood === "thrilled" ? -5 : mood === "happy" ? -3 : mood === "cross" ? 2 : 0;
  return (
    <g>
      <g className="sg-blink" style={{ animationDelay: `${blink}s` }}>
        {[-1, 1].map((s) => (
          <circle key={s} cx={x + s * gap} cy={y} r={mood === "shock" ? eye + 1.5 : eye} fill="#fff" />
        ))}
        <motion.g style={{ x: px, y: py }}>
          {[-1, 1].map((s) => (
            <circle key={s} cx={x + s * gap} cy={y} r={mood === "shock" ? 2.8 : 4} fill={INK} />
          ))}
        </motion.g>
      </g>
      {[-1, 1].map((s) => (
        <g
          key={s}
          className="sg-brow"
          style={{ transform: `translate(${x + s * gap}px, ${y - eye - 4 + lift}px) rotate(${-s * tilt}deg)` }}
        >
          <line x1={-6.5} x2={6.5} y1={0} y2={0} stroke={INK} strokeWidth={brow} strokeLinecap="round" />
        </g>
      ))}
      <g transform={`translate(${x} ${y + mouthY})`}>
        <Mouth mood={mood} />
      </g>
    </g>
  );
}

function Mouth({ mood }: { mood: Mood }) {
  const line = { fill: "none", stroke: INK, strokeWidth: 3.2, strokeLinecap: "round" as const };
  switch (mood) {
    case "thrilled":
      return (
        <>
          <path d="M-13 -4 H13 C13 7 7 12 0 12 C-7 12 -13 7 -13 -4Z" fill={INK} />
          <path d="M-10 -4 H10 V-0.5 H-10Z" fill="#fff" />
          <path d="M-6 9 C-3 4 3 4 6 9 C3 12 -3 12 -6 9Z" fill={OBJ.flame} />
        </>
      );
    case "happy":
      return <path d="M-10 -2 C-6 7 6 7 10 -2" {...line} />;
    case "cross":
      return <path d="M-9 5 C-5 -3 5 -3 9 5" {...line} />;
    case "worried":
      return <path d="M-9 2 C-6 -3 -3 -3 0 2 C3 6 6 6 9 1" {...line} />;
    case "shock":
      return <ellipse cx={0} cy={3} rx={5.5} ry={7} fill={INK} />;
    default:
      return <path d="M-8 1 H8" {...line} />;
  }
}

const EYES: Record<Who, { x: number; y: number }> = {
  ceo: { x: 50, y: 48 },
  sales: { x: 50, y: 52 },
  brand: { x: 50, y: 52 },
  eng: { x: 50, y: 53 },
  user: { x: 46, y: 60 },
};

function Figure({ who, mood, face }: { who: Who; mood: Mood; face: (p: Partial<FaceProps>) => ReactNode }) {
  const t = TONES[who];
  const nose = { stroke: t.edge, strokeWidth: 2.6, fill: "none", strokeLinecap: "round" as const };
  switch (who) {
    case "ceo":
      return (
        <>
          <path d="M4 124 C4 96 20 88 36 86 H64 C80 88 96 96 96 124Z" fill={OBJ.suit} />
          <path d="M34 85 L50 112 L66 85Z" fill={PAPER} />
          <path d="M46 88 H54 L52 94 L56 112 L50 120 L44 112 L48 94Z" fill={TONES.sales.main} />
          <path d="M36 85 L26 99 L44 120 L50 108Z M64 85 L74 99 L56 120 L50 108Z" fill="#5A7099" />
          <rect x="24" y="20" width="52" height="68" rx="22" fill={t.main} />
          <circle cx="23" cy="54" r="6" fill={t.main} /><circle cx="77" cy="54" r="6" fill={t.main} />
          <path d="M22 42 C16 14 42 4 60 9 C80 8 84 26 78 42 C74 30 66 27 56 28 C44 30 30 28 22 42Z" fill={OBJ.silver} />
          <path d="M34 20 C42 12 56 12 66 16" stroke="#A19B95" strokeWidth="2.4" fill="none" strokeLinecap="round" />
          <path d="M47 58 Q50 64 54 59" {...nose} />
          {face({ gap: 11.5, brow: 4.6, mouthY: 23 })}
        </>
      );
    case "sales":
      return (
        <>
          <path d="M6 124 C6 98 20 90 36 88 H64 C80 90 94 98 94 124Z" fill={OBJ.plum} />
          <path d="M36 87 L50 106 L64 87Z" fill={PAPER} />
          <path d="M34 90 L50 124 L66 90" fill="none" stroke={TONES.brand.main} strokeWidth="4.5" />
          <rect x="17" y="28" width="66" height="60" rx="26" fill={t.main} />
          <path d="M16 46 C10 18 34 14 44 16 C62 2 90 14 84 46 C80 34 72 31 60 32 C46 34 26 30 16 46Z" fill={OBJ.hairDark} />
          <path d="M40 24 C52 14 68 16 76 26" stroke="#6B4A3A" strokeWidth="2.6" fill="none" strokeLinecap="round" />
          <rect x="9" y="49" width="10" height="19" rx="5" fill={TONES.ceo.main} />
          <path d="M14 67 C15 80 24 83 32 81" stroke={INK} strokeWidth="3" fill="none" />
          <circle cx="34" cy="80.5" r="3.6" fill={INK} />
          <path d="M47 60 Q51 66 55 60" {...nose} />
          {face({ gap: 13, mouthY: 21 })}
        </>
      );
    case "brand":
      return (
        <>
          <path d="M20 50 C12 92 16 100 26 102 H74 C84 100 88 92 80 50Z" fill={OBJ.hairNavy} />
          <path d="M10 124 C10 102 24 94 40 92 H60 C76 94 90 102 90 124Z" fill={TONES.sales.main} />
          <rect x="37" y="82" width="26" height="16" rx="7" fill={TONES.sales.edge} />
          <circle cx="50" cy="55" r="31" fill={t.main} />
          <path d="M19 54 C18 26 38 20 50 20 C64 20 82 26 81 54 C78 42 68 35 60 29 C50 35 26 36 19 54Z" fill={OBJ.hairNavy} />
          <path d="M14 28 C16 8 42 2 62 8 C84 12 90 24 80 28 C58 22 34 24 14 28Z" fill={TONES.ceo.main} />
          <path d="M52 7 L56 0" stroke={TONES.ceo.main} strokeWidth="5" strokeLinecap="round" />
          {face({ gap: 13, brow: 2.8, mouthY: 20, eye: 8 })}
          <g fill="none" stroke={INK} strokeWidth="2.8">
            <circle cx="37" cy="52" r="11.6" /><circle cx="63" cy="52" r="11.6" /><path d="M48.6 51 Q50 49 51.4 51" />
          </g>
        </>
      );
    case "eng":
      return (
        <>
          <path d="M2 124 C2 98 16 90 26 86 H74 C84 90 98 98 98 124Z" fill={OBJ.hoodie} />
          <path d="M14 62 C10 18 34 8 50 8 C66 8 90 18 86 62 C84 86 72 98 50 98 C28 98 16 86 14 62Z" fill="#378F79" />
          <circle cx="50" cy="56" r="29" fill={t.main} />
          <path d="M23 42 C28 28 40 23 50 24 C62 23 72 28 77 42 C66 33 58 36 50 32 C42 36 32 33 23 42Z" fill={OBJ.hairDark} />
          <path d="M14 56 C12 14 34 5 50 5 C66 5 88 14 86 56" fill="none" stroke={TONES.sales.main} strokeWidth="5" />
          <rect x="7" y="48" width="15" height="25" rx="7" fill={TONES.sales.main} /><rect x="78" y="48" width="15" height="25" rx="7" fill={TONES.sales.main} />
          <path d="M42 98 V112 M58 98 V112" stroke={PAPER} strokeWidth="2.8" strokeLinecap="round" />
          {face({ gap: 11.5, brow: 3, mouthY: 19 })}
          <path d="M31 64.5 Q38 68.5 45 64.5 M55 64.5 Q62 68.5 69 64.5" stroke={t.edge} strokeWidth="2.2" fill="none" strokeLinecap="round" />
        </>
      );
    default:
      return (
        <>
          <g className={mood === "thrilled" || mood === "happy" ? "sg-wave sg-wave-fast" : "sg-wave"}>
            <path d="M74 118 C88 100 89 78 86 56" stroke={TONES.brand.main} strokeWidth="13" fill="none" strokeLinecap="round" />
            <circle cx="86" cy="45" r="8.5" fill={t.main} />
            <path d="M80 42 L78 32 M86 39 L86 28 M92 42 L95 32" stroke={t.main} strokeWidth="5" strokeLinecap="round" />
          </g>
          <path d="M8 124 C8 106 22 98 34 96 H58 C74 98 84 106 84 124Z" fill={TONES.brand.main} />
          <path d="M11 112 H81 M8 121 H84" stroke={PAPER} strokeWidth="4" />
          <circle cx="46" cy="64" r="28" fill={t.main} />
          <g fill="#7A3E2B">
            <circle cx="23" cy="45" r="9" /><circle cx="33" cy="34" r="11" /><circle cx="48" cy="30" r="12" /><circle cx="61" cy="35" r="10.5" /><circle cx="69" cy="46" r="8.5" />
          </g>
          {mood === "cross" && <path className="sg-tear" d="M29 70 C25 77 26 81 29 81 C32 81 33 77 29 70Z" fill={TONES.brand.edge} />}
          {face({ gap: 11, brow: 3, mouthY: 18 })}
        </>
      );
  }
}

function CastMemberBase({
  who, mood, gx, gy, cx, cy, jump, index,
}: {
  who: Who; mood: Mood;
  /** Shared look-at point, and this character's own centre, in stage pixels. */
  gx: MotionValue<number>; gy: MotionValue<number>; cx: number; cy: number;
  jump: number; index: number;
}) {
  const controls = useAnimationControls();
  const look = (axis: 0 | 1) => ([a, b]: number[]) => {
    const dx = a - cx, dy = b - cy, d = Math.hypot(dx, dy) || 1;
    return ((axis ? dy : dx) / d) * Math.min(3.8, d / 18);
  };
  const px = useTransform([gx, gy], look(0));
  const py = useTransform([gx, gy], look(1));

  useEffect(() => {
    if (jump) controls.start({ y: [0, -9, 2, 0], transition: { duration: 0.5, times: [0, 0.35, 0.75, 1] } });
  }, [jump, controls]);

  return (
    <motion.svg viewBox="0 -4 100 122" preserveAspectRatio="xMidYMax meet" className="block h-full w-full overflow-visible" animate={controls} aria-hidden>
      <g className="sg-bob" style={{ animationDelay: `${-index * 0.7}s` }}>
        <Figure
          who={who}
          mood={mood}
          face={(p) => <Face {...EYES[who]} gap={12} mood={mood} px={px} py={py} blink={-index * 1.3} {...p} />}
        />
      </g>
    </motion.svg>
  );
}

export const CastMember = memo(CastMemberBase);

export const CAST_CSS = `
.sg-root .sg-blink{transform-box:fill-box;transform-origin:center;animation:sgBlink 4.6s infinite}
.sg-root .sg-bob{animation:sgBob 3.4s ease-in-out infinite}
.sg-root .sg-brow{transition:transform .28s cubic-bezier(.22,1,.36,1)}
.sg-root .sg-wave{transform-box:view-box;transform-origin:76px 118px;animation:sgWave 2.6s ease-in-out infinite}
.sg-root .sg-wave-fast{animation-duration:.7s}
.sg-root .sg-tear{animation:sgTear 1.8s ease-in infinite}
.sg-root .sg-flame{transform-box:fill-box;transform-origin:50% 100%;animation:sgFlame .55s ease-in-out infinite alternate}
.sg-root .sg-key{outline:none}
/* Two-tone, so it shows on birch, paper and the dark tray. !important beats the inline shadow and stacking. */
.sg-root .sg-key:focus-visible{outline:3px solid ${OBJ.ink};outline-offset:3px;box-shadow:0 0 0 3px ${OBJ.paper}!important;z-index:25!important}
.sg-paused *{animation-play-state:paused!important}
@keyframes sgBlink{0%,94%,100%{transform:scaleY(1)}97%{transform:scaleY(.08)}}
@keyframes sgBob{0%,100%{transform:translateY(0)}50%{transform:translateY(2.4px)}}
@keyframes sgWave{0%,100%{transform:rotate(-1deg)}50%{transform:rotate(9deg)}}
@keyframes sgTear{0%{transform:translateY(-3px);opacity:0}25%{opacity:1}100%{transform:translateY(16px);opacity:0}}
@keyframes sgFlame{from{transform:scale(1,.92) skewX(-3deg)}to{transform:scale(.95,1.1) skewX(4deg)}}
@media (prefers-reduced-motion:reduce){.sg-root *{animation:none!important}}
`;
