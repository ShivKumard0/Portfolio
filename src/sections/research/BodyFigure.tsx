import { CSSProperties, ReactNode, memo } from "react";
import { FIGURE } from "./BodyLayout";
import { SIGNALS } from "./BodyWaves";

/*
 * The woman and her five sensors, drawn in a 312 x 531 box. Her face is one drawing and never moves.
 * BodyEngine lifts the groups marked data-lift as she breathes, beats data-beat with her heart, and fastens the
 * sensors by their data-fasten.
 */

const INK = "#1b2160";
const PAPER = "#f7f5ee";
const SKIN = { main: "#b57850", shade: "#955b38", light: "#c98f68" };
const HAIR = "#231a2e";
const SHEEN = "#4a3d5c";
const VEST = { main: "#dfe5f5", shade: "#bfc9e8", fold: "#8f9dcc" };
const TROUSERS = { main: "#2f3a86", shade: "#222b6b", fold: "#5561ad" };
const [BRAIN, PRESSURE, HEART, SKIN_BAND, OXYGEN] = SIGNALS.map((s) => s.colour);

/** Her left arm is her right arm mirrored, hung a little closer to the body. */
const MIRROR = "rotate(-5 216 170) translate(300 0) scale(-1 1)";

const line = { fill: "none", stroke: INK, strokeLinecap: "round" } as const;

/** Inner edge of the upper arm, from the armpit down. Both arms start it where the vest's armhole ends. */
const INNER = "M94.8 212.6C88 240 74.5 270 68 302";

/** Arm and hand seen from the thumb side. The light comes from the right, so each arm is shaded on its own left. */
function Arm({ lit }: { lit?: boolean }) {
  return (
    <>
      <path d="M96 158C72 161 57 172 54 198C52 228 47 258 41 290C36 318 31 350 31 384L50 387C54 358 63 330 68 302C74.5 270 88 240 94.8 212.6Z" fill={SKIN.main} />
      {lit ? (
        <>
          <path d={`${INNER}C63 330 54 358 50 387L43 386C46 357 55 328 60 300C66 270 80 240 94.8 212.6Z`} fill={SKIN.shade} />
          <path d="M64 188C60 222 55 258 49 292C46 310 43 326 41 342" stroke={SKIN.light} strokeWidth="6" fill="none" strokeLinecap="round" opacity=".75" />
        </>
      ) : (
        <>
          <path d="M54 198C52 228 47 258 41 290C36 318 31 350 31 384L38 385C39 352 45 322 51 294C58 262 62 230 62 200C62 184 68 172 80 163C63 168 56 180 54 198Z" fill={SKIN.shade} />
          <path d="M84 176C80 204 76 236 68 264C62 288 56 312 52 334" stroke={SKIN.light} strokeWidth="6" fill="none" strokeLinecap="round" opacity=".75" />
        </>
      )}
      <g {...line}>
        <path d="M96 158C72 161 57 172 54 198C52 228 47 258 41 290C36 318 31 350 31 384" strokeWidth="2.4" />
        <path d={`${INNER}C63 330 54 358 50 387`} strokeWidth="1.8" />
        <path d="M46 290C52 295 58 296 64 293M49 298C53 301 57 301 60 300M51 284C54 286 57 287 60 286" strokeWidth="1.1" />
      </g>
      <path d="M31 382C26 396 23 410 24 424C25 436 28 446 32 452L46 450C49 440 52 428 53 416C54 404 53 394 50 385Z" fill={SKIN.main} />
      {lit ? (
        <path d="M43 384L50 385C54 391 57 398 59 405C52 400 46 393 43 384Z" fill={SKIN.shade} />
      ) : (
        <path d="M31 382C26 396 23 410 24 424L30 429C28 413 31 398 38 384Z" fill={SKIN.shade} />
      )}
      <path d="M24 422C23 438 25 456 30 466C33 471 38 469 38 463L37 440Z" fill={SKIN.shade} />
      <path d="M30 430C29 446 32 464 36 473C39 478 44 476 44 470L45 436Z" fill={SKIN.shade} />
      <path d="M36 428C36 446 39 466 42 476C44 481 50 480 50 474C51 460 51 444 50 428Z" fill={SKIN.main} />
      <path d="M50 386C57 396 61 408 61 420C61 430 60 438 57 443C54 446 50 443 50 438C50 428 48 418 44 410Z" fill={SKIN.light} />
      <g {...line} strokeLinejoin="round">
        <path d="M31 382C26 396 23 410 24 424C23 440 25 456 30 466C31 468 33 469 35 468" strokeWidth="2.2" />
        <path d="M36 432C35 448 38 466 42 476C44 481 50 480 50 474C51 462 51 452 50 442" strokeWidth="1.8" />
        <path d="M31 434C30 448 32 464 36 473C38 476 41 476 42 475" strokeWidth="1.4" />
        <path d="M50 386C57 396 61 408 61 420C61 430 60 438 57 443C54 446 50 443 50 438C50 428 48 418 44 410" strokeWidth="1.8" />
        <path d="M57 434C58 437 57 440 55 441M41 455Q45 457 49 455M42 459Q45 460.5 48 459M53 418Q56 419 59 417.5" strokeWidth=".9" />
      </g>
    </>
  );
}

/** Fine curved lines, only where she is in shade. */
const HATCH = [
  "M133 120C141 129 157 130 166 121", "M133 125C141 134 158 135 166 126", "M135 131C143 138 156 139 164 132",
  "M94 246Q101 251 109 250", "M96 256Q103 261 112 260", "M99 266Q106 271 114 270", "M101 276Q109 281 116 280",
  "M104 286Q110 291 118 290", "M105 296Q111 300 119 300", "M105 306Q112 311 119 310", "M104 318Q111 323 119 322",
  "M102 330Q109 335 118 334", "M100 342Q108 347 116 346", "M98 354Q106 359 115 358", "M96 366Q104 371 112 370",
  "M125 263C131 268 139 268 145 265", "M163 265C169 268 176 267 181 263",
];
const HATCH_LEGS = [
  "M92 398C86 426 82 454 80 482", "M97 402C91 432 87 462 85 496", "M102 408C96 440 91 472 90 514",
  "M155 482C158 498 160 514 161 530", "M160 490C163 504 165 518 167 531",
];

const Hatch = ({ lines, stroke = INK }: { lines: string[]; stroke?: string }) => (
  <path d={lines.join("")} fill="none" stroke={stroke} strokeWidth=".9" strokeLinecap="round" opacity=".45" />
);

const PLAIT = [0, 1, 2, 3, 4].map((i) => {
  const [x, y, w] = [117 - i * 2.6, 114 + i * 15, 10.5 - i * 1.1];
  return `M${x} ${y}C${x - w - 3} ${y + 3} ${x - w} ${y + 15} ${x} ${y + 20}C${x + w} ${y + 15} ${x + w + 3} ${y + 3} ${x} ${y}Z`;
});

/** The strap is knitted elastic: a rib every few px that follows its sag. Its two halves meet under the unit. */
const ribs = (from: number, to: number) => {
  let d = "";
  for (let x = from; x < to; x += 4.2) d += `M${x.toFixed(1)} ${(223.8 + 8 * (1 - ((x - 150) / 58) ** 2)).toFixed(1)}v12.5`;
  return d;
};
const STRAP = [
  { part: "strap-left", d: "M91.5 222C118 229.5 144 231.5 168 229.6L168 245.6C143 248 117 245.5 93 238Z", ribs: ribs(95.4, 150) },
  { part: "strap-right", d: "M168 229.6C183 228.6 197 225.6 208.5 222L207 238C196 241.6 183 244.6 168 245.6Z", ribs: ribs(189.8, 206) },
];

const pivot = (x: number, y: number): CSSProperties => ({ transformBox: "view-box", transformOrigin: `${x}px ${y}px` });

interface Props {
  scale: number;
  height: number;
  /** Row being looked at, if any. Its sensor lifts. The others stay solid: see-through, they look like glass. */
  active: number | null;
  /** On a phone she is cut at the thigh, above other things, so her trousers fade out. */
  fade: boolean;
  label: string;
}

export const BodyFigure = memo(function BodyFigure({ scale, height, active, fade, label }: Props) {
  /** One sensor, which lifts when its row is looked at. */
  const sensor = (row: number, children: ReactNode) => (
    <g
      style={{
        transition: "transform .16s",
        transform: active === row ? "translateY(-3px)" : "none",
      }}
    >
      {children}
    </g>
  );

  return (
    <svg
      role="img"
      aria-label={label}
      width={FIGURE.w * scale}
      height={height}
      viewBox={`0 0 ${FIGURE.w} ${height / scale}`}
      strokeLinejoin="round"
      className="block"
    >
      <path d="M110 82C104 42 118 15 150 15C182 15 196 42 190 82L180 104L172 120L122 124L116 104Z" fill={HAIR} />
      <g data-lift="arms">
        <Arm />
        <g transform={MIRROR}>
          <Arm lit />
        </g>
      </g>

      <g data-lift="chest">
        <path d="M131 106L131 136C129 149 112 154 96 158C92.5 175 91.5 200 92 217L209 217C213 200 211 175 206 159.2C188 154.6 171 149 169 136L169 106Z" fill={SKIN.main} />
        <path d="M131 112C140 126 160 126 169 112L169 134C158 142 140 140 131 126Z" fill={SKIN.shade} />
        <path d="M131 120L131 136C129 149 112 154 96 158M169 120L169 136C171 149 188 154.6 206 159.2" {...line} strokeWidth="2.2" />
        <path d="M108 163C122 161 136 165 145 172M192 163C178 161 164 165 155 172M136 142C139 154 144 164 148 170M164 142C161 154 156 164 152 170" {...line} strokeWidth="1.2" opacity=".7" />
        <Hatch lines={HATCH.slice(0, 3)} />
      </g>

      <path d="M95 372C89 402 82 436 79 474L75 540L144 540L150 460L156 540L225 540L221 474C218 436 211 402 205 372Z" fill={TROUSERS.main} />
      <path d="M95 372C89 402 82 436 79 474L75 540L96 540C97 490 101 430 108 380ZM150 460L156 540L172 540C166 505 158 476 150 460Z" fill={TROUSERS.shade} />
      <Hatch lines={HATCH_LEGS} stroke="#9aa5e0" />
      <path d="M150 396L150 460M112 392C106 412 96 424 86 430M188 392C194 412 204 424 214 430M150 460C140 452 130 448 122 447M150 460C160 452 170 448 178 447M184 470C188 492 190 514 190 531M118 474C116 494 116 514 117 531" fill="none" stroke={TROUSERS.fold} strokeWidth="1.3" strokeLinecap="round" />
      <path d="M154 396L154 440C154 446 152 450 150 453" fill="none" stroke={TROUSERS.fold} strokeWidth="1" strokeDasharray="3 2.5" />
      <path d="M147 390C144 402 141 410 142 421M153 390C156 401 160 407 158 417" fill="none" stroke={PAPER} strokeWidth="1.8" strokeLinecap="round" />
      <path d="M142 420L141.5 425M158 416L157.5 421" stroke={PAPER} strokeWidth="3.2" strokeLinecap="round" />
      <path d="M95 372C89 402 82 436 79 474L75 540M205 372C211 402 218 436 221 474L225 540" fill="none" stroke={INK} strokeWidth="2.4" />
      {fade && (
        <>
          <linearGradient id="body-fade" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={PAPER} stopOpacity="0" />
            <stop offset=".9" stopColor={PAPER} />
          </linearGradient>
          <rect x="70" y="424" width="160" height="67" fill="url(#body-fade)" />
        </>
      )}

      <g data-lift="chest">
        <path d="M100 157C105 180 101 202 91 216C92 250 105 282 104 314C103 340 95 362 91 388C130 398 170 398 209 388C205 362 197 340 196 314C195 282 208 250 209 216C199 202 195 180 200 157L180 152C178 178 166 194 150 194C134 194 122 178 120 152Z" fill={VEST.main} />
        <path d="M91 216C92 250 105 282 104 314C103 340 95 362 91 388L112 392C115 364 120 340 120 314C120 280 108 250 106 214C104 206 108 180 107 156L100 157C105 180 101 202 91 216Z" fill={VEST.shade} />
        <Hatch lines={HATCH.slice(3)} />
        <path d="M118 258C130 268 142 268 150 260C158 268 172 268 184 256" fill="none" stroke={VEST.fold} strokeWidth="1.6" strokeLinecap="round" />
        <path d="M190 300C184 318 180 326 170 334M193 330C188 344 180 352 172 356M110 318C116 332 122 338 132 342M108 344C114 356 122 362 130 364M150 372C149 380 149 386 150 394" fill="none" stroke={VEST.fold} strokeWidth="1.3" strokeLinecap="round" />
        <path d="M124 153C126 177 136 190 150 190C164 190 174 177 176 153" fill="none" stroke={VEST.fold} strokeWidth="1" transform="translate(0 7.5)" />
        <path d="M100 157C105 180 101 202 91 216C92 250 105 282 104 314C103 340 95 362 91 388C130 398 170 398 209 388C205 362 197 340 196 314C195 282 208 250 209 216C199 202 195 180 200 157L180 152C178 178 166 194 150 194C134 194 122 178 120 152Z" fill="none" stroke={INK} strokeWidth="2.2" />
        <path d="M92 382C130 392 170 392 208 382" fill="none" stroke={INK} strokeWidth="1" strokeDasharray="4 3" />
      </g>

      <g data-face>
        <path d="M115 78C108 74 105 80 107 88C108 95 112 100 117 99ZM185 78C192 74 195 80 193 88C192 95 188 100 183 99Z" fill={SKIN.main} stroke={INK} strokeWidth="1.8" />
        <path d="M111 82C109 86 111 91 114 93M189 82C191 86 189 91 186 93" fill="none" stroke={INK} strokeWidth="1" />
        <circle cx="111.5" cy="100" r="1.9" fill="#e0a321" />
        <circle cx="188.5" cy="100" r="1.9" fill="#e0a321" />
        <path d="M114 68C113 96 124 116 139 122C146 125 154 125 161 122C176 116 187 96 186 68C184 40 116 40 114 68Z" fill={SKIN.main} />
        <path d="M114 68C113 96 124 116 139 122C142 123 146 124 150 124C134 112 126 92 126 62Z" fill={SKIN.shade} opacity=".75" />
        <path d="M114 72C113 97 124 116 139 122C146 125 154 125 161 122C176 116 187 97 186 72" fill="none" stroke={INK} strokeWidth="2" />
        <path d="M150 28C130 32 119 46 116 74C109 72 107 58 110 48C114 28 130 20 150 20C170 20 186 28 191 48C193 58 191 72 184 74C181 46 170 32 150 28Z" fill={HAIR} />
        <path d="M147 24C130 26 117 36 112 56M144 20C126 24 114 36 110 50M153 24C170 26 183 36 188 56M156 20C174 24 186 36 190 50" fill="none" stroke={SHEEN} strokeWidth="1.2" />
        <g fill="none" stroke="#2a1720" strokeLinecap="round">
          <path d="M124.5 76.5C129 73 136 72.3 142 73.8M175.5 76.5C171 73 164 72.3 158 73.8" strokeWidth="1.9" />
          <path d="M126 84C130 79.5 138 79.5 142 84M158 84C162 79.5 170 79.5 174 84" strokeWidth="2.2" />
          <path d="M128 86C132 88 137 88 140 86M160 86C163 88 168 88 172 86" strokeWidth="1" />
          <path d="M147 85C146 92 144 97 143 100C145 103 148 103.5 150 103.5C152 103.5 154 103 156 101" strokeWidth="1.3" stroke="#6d3f28" />
          <path d="M138.5 108.8C143 111.2 147 110.8 150 111.3C153 110.8 157 111.2 161.5 108.8" strokeWidth="1.7" stroke="#6e2a2c" />
          <path d="M145 115.5C148 117.3 152 117.3 155 115.5" strokeWidth="1.3" stroke="#7d4530" />
        </g>
        <circle cx="134.5" cy="83.6" r="3" fill="#2a1720" />
        <circle cx="165.5" cy="83.6" r="3" fill="#2a1720" />
        <circle cx="135.5" cy="82.6" r=".9" fill="#fff" />
        <circle cx="166.5" cy="82.6" r=".9" fill="#fff" />
      </g>

      <path d={PLAIT.join("")} fill={HAIR} stroke={SHEEN} strokeWidth="1.1" />
      <path d="M101 190Q103 200 101 208Q108 201 108 190Z" fill={HAIR} />
      <rect x="100" y="187" width="10" height="5" rx="2" fill={PRESSURE} />

      {sensor(
        0,
        <g data-fasten="band" style={pivot(150, 62)}>
          <path d="M109 53C128 63 172 63 191 53L192 65C172 75 128 75 108 65Z" fill={BRAIN} stroke={INK} strokeWidth="1.6" />
          <path d="M111 56.5C129 66 171 66 189 56.5M110.5 63C129 72.5 171 72.5 189.5 63" fill="none" stroke={PAPER} strokeWidth=".9" strokeDasharray="3 2.5" opacity=".7" />
          {[[122, 64], [150, 67.5], [178, 64]].map(([x, y]) => (
            <g key={x}>
              <circle cx={x} cy={y} r="4.2" fill={PAPER} stroke={INK} strokeWidth="1.4" />
              <circle cx={x} cy={y} r="1.5" fill={INK} />
            </g>
          ))}
        </g>
      )}

      {sensor(
        2,
        <g data-lift="chest">
          {STRAP.map((half) => (
            <g key={half.part} data-fasten={half.part}>
              <path d={half.d} fill={HEART} stroke={INK} strokeWidth="1.6" />
              <path d={half.ribs} stroke={PAPER} strokeWidth="1" opacity=".3" />
            </g>
          ))}
          <g data-fasten="lead">
            <path d="M160 246C156 270 168 300 176 326" fill="none" stroke={PAPER} strokeWidth="5" />
            <path d="M160 246C156 270 168 300 176 326" fill="none" stroke={HEART} strokeWidth="2.6" />
          </g>
          <g data-fasten="pad" style={pivot(177, 334)}>
            <circle cx="177" cy="334" r="11" fill={PAPER} stroke={INK} strokeWidth="1.8" />
            <circle cx="177" cy="334" r="4.5" fill={HEART} />
          </g>
          <g data-fasten="unit" style={pivot(170, 235)}>
            <g data-beat>
              <rect x="152" y="224" width="36" height="22" rx="6" transform="rotate(-3 170 235)" fill={PAPER} stroke={INK} strokeWidth="1.8" />
              <circle data-beat-dot cx="170" cy="235" r="4" fill={HEART} />
            </g>
          </g>
        </g>
      )}

      {sensor(
        1,
        <g data-lift="arms">
          <g transform="rotate(7 66 238)">
            <g data-fasten="cuff" style={pivot(66, 238)}>
              <rect x="45" y="212" width="42" height="50" rx="7" fill={PRESSURE} stroke={INK} strokeWidth="1.8" />
              <rect x="70" y="213" width="11" height="48" fill="#8a2c0f" />
              <path d="M46 222H86M46 252H86" stroke={PAPER} strokeWidth="1.2" strokeDasharray="4 3" />
              <path d="M52 228C50 234 50 241 52 247M59 229C58 235 58 240 59 246" fill="none" stroke="#7c260c" strokeWidth="1.2" strokeLinecap="round" />
            </g>
          </g>
        </g>
      )}

      {sensor(
        3,
        <g data-lift="arms">
          <g transform={MIRROR}>
            <g data-fasten="wrist" style={pivot(55, 375)}>
              <path d="M30 364C37 368 48 369 55 366L52 385C46 387 36 386 29 382Z" fill={SKIN_BAND} stroke={INK} strokeWidth="1.6" />
              <path d="M52.5 370.5L48.5 370.2L47.8 380.8L51.3 381" fill="none" stroke="#d9a62e" strokeWidth="1.3" />
              <rect x="33" y="367" width="14" height="15" rx="3" fill={PAPER} stroke={INK} strokeWidth="1.4" />
              <path d="M36.5 374.5H43.5" stroke={SKIN_BAND} strokeWidth="1.6" strokeLinecap="round" />
            </g>
          </g>
        </g>
      )}

      {sensor(
        4,
        <g data-lift="arms">
          <g transform={MIRROR}>
            {/* Two jaws on a hinge at the top. */}
            <g data-fasten="jaw-back" style={pivot(43.5, 455)}>
              <path d="M44 455.5L35 456L37 485C37.2 487.3 41 488.2 45.5 488Z" fill={OXYGEN} stroke={INK} strokeWidth="1.6" />
            </g>
            <g data-fasten="jaw-front" style={pivot(43.5, 455)}>
              <path d="M43 455.5L52 455L54 484C54 487 50 488 44.5 488Z" fill="#94630a" stroke={INK} strokeWidth="1.6" />
              <circle cx="48.8" cy="477" r="2.3" fill={PAPER} />
              <path d="M36 464.5L53 463.5" stroke={INK} strokeWidth="1.2" />
              <circle cx="43.8" cy="459.8" r="2" fill={PAPER} stroke={INK} strokeWidth="1" />
            </g>
          </g>
        </g>
      )}
    </svg>
  );
});
