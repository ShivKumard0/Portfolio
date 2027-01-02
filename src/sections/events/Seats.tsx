import { MouseEvent, PointerEvent, memo, useLayoutEffect, useMemo, useRef, useState } from "react";

/*
 * The back of the hall. Two rows of chairs seen from behind; a few people sit down for every photo
 * the reader reaches. Press one and a wave runs out from there.
 * Everything is drawn in units: a person is 48 wide and 86 tall, feet at y 0.
 */

const TALL = 108;
const BACK = { up: 27, scale: 0.88 };
const PHOTO_GROUND = "#5c1230";
const SHIRTS = ["#e0467f", "#f7f5ee", "#1fa070", "#1d1a3c", "#ffc63d", "#3f93e6", "#ee6a35", "#2c3a86"];
const SKIN = ["#8a5636", "#b27a50", "#6b4029", "#9c6540"];
const HAIR = ["#1a1430", "#2b1a22", "#15101f"];
const HEADS = [
  "short", "long", "crop", "curly", "bun", "short", "plait", "cap", "crop", "tail", "curly", "short", "long",
  "turban", "crop", "bald", "plait",
];

/** The same colour with less light on it, for the row that is further off. */
const dim = (hex: string, k: number) =>
  `rgb(${[1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * k)).join(" ")})`;

const SHORT =
  "M-11.6-68C-13.4-82-7.5-86.5 0-86.5S13.4-82 11.6-68C11.4-61.5 8.4-58 5.8-57.2L0-58.4-5.8-57.2C-8.4-58-11.4-61.5-11.6-68Z";

function Head({ kind, hair, cloth, rim }: { kind: string; hair: string; cloth: string; rim: string }) {
  const edge = { fill: hair, stroke: rim, strokeWidth: 0.9 };
  const line = { fill: "none", stroke: rim, strokeWidth: 0.8, strokeLinecap: "round" as const, opacity: 0.7 };
  switch (kind) {
    case "long":
      return (
        <>
          <path {...edge} d="M-12-70C-13-83-7-86.5 0-86.5S13-83 12-70C12.4-58 15-51 14-41 9-36.5 5-38.6 0-37-5-38.6-9-36.5-14-41-15-51-12.4-58-12-70Z" />
          <path {...line} d="M0-84C-1-70-1-56-3-42M5-80C7-66 7-56 8-44" />
        </>
      );
    case "crop":
      return (
        <>
          <path fill={hair} opacity=".55" d="M-11.2-70C-11-63-8.5-60-6-59.4L6-59.4C8.5-60 11-63 11.2-70Z" />
          <path {...edge} d="M-11.6-69C-13.6-83-7-87 0-87S13.6-83 11.6-69C9-66.4 5-65 0-65S-9-66.4-11.6-69Z" />
        </>
      );
    case "curly":
      return (
        <path
          {...edge}
          d="M-10-60a4.6 4.6 0 0 1-3.4-6.4 5 5 0 0 1-.6-8 5.2 5.2 0 0 1 3.8-7.6 5.6 5.6 0 0 1 7-4.2 6 6 0 0 1 7.2.4 5.4 5.4 0 0 1 6.6 4.2 5.2 5.2 0 0 1 3.2 7.6 5 5 0 0 1-.8 7.6 4.6 4.6 0 0 1-3.6 6.2 5 5 0 0 1-6.6 2 5 5 0 0 1-6.2 0 5 5 0 0 1-6.6-1.8Z"
        />
      );
    case "bun":
      return (
        <>
          <ellipse {...edge} cx="0" cy="-88" rx="6.6" ry="5.6" />
          <path {...edge} d={SHORT} />
          <path {...line} d="M-5-60C-7-70-5-79-1.5-83M5-60C7-70 5-79 1.5-83M0-59V-82" />
        </>
      );
    case "plait":
      return (
        <>
          <path {...edge} d={SHORT} />
          <path {...line} d="M0-86V-66" />
          {[-60, -54, -48, -42].map((y, i) => {
            const r = 5.4 - i * 0.4;
            return <path key={y} {...edge} d={`M0 ${y - 4.4}C${r} ${y - 4} ${r} ${y + 1.6} 0 ${y + 3.6}C${-r} ${y + 1.6} ${-r} ${y - 4} 0 ${y - 4.4}Z`} />;
          })}
          <path stroke="#ffc63d" strokeWidth="2.4" strokeLinecap="round" d="M-2-37.6H2" />
        </>
      );
    case "tail":
      return (
        <>
          <path {...edge} d={SHORT} />
          <path {...line} d="M-8-66C-7-72-4-75-2-75.6M8-66C7-72 4-75 2-75.6" />
          <path {...edge} d="M-2.4-76C-7.4-67-6.4-52-1-43 1-42.6 1.4-43 2-44 6.4-53 7.2-67 2.4-76Z" />
          <path stroke="#ee6a35" strokeWidth="2.6" strokeLinecap="round" d="M-2.4-75.4H2.4" />
        </>
      );
    case "cap":
      return (
        <>
          <path fill={hair} d="M-11.4-72C-11.4-62-8.4-58.4-5.8-57.8L5.8-57.8C8.4-58.4 11.4-62 11.4-72Z" />
          <path {...edge} fill={cloth} d="M-12.4-68.6C-13.6-83.4-7-88 0-88S13.6-83.4 12.4-68.6C9-67.2-9-67.2-12.4-68.6Z" />
          <path fill={hair} d="M-5-68C-5-75.4 5-75.4 5-68Z" />
          <path stroke={cloth} strokeWidth="2" d="M-5.4-68.6H5.4" />
          <circle cx="0" cy="-87.6" r="1.3" fill={rim} />
        </>
      );
    case "turban":
      return (
        <>
          <path fill={hair} d="M-9-66V-60C-6-57.6 6-57.6 9-60V-66Z" />
          <path {...edge} fill={cloth} d="M-12.6-65C-17-79-9-90.5 0-90.5S17-79 12.6-65C7-61.4-7-61.4-12.6-65Z" />
          <path fill="none" stroke="#1a0410" strokeOpacity=".4" strokeWidth="1" d="M-13.6-70C-5-69 6-75 9.6-86M-14-75.6C-6-75 2-80 5-89.6M13.6-70C8-69 3-71 0-73.6M-11-65C-3-63.6 5-66 13-73" />
        </>
      );
    case "bald":
      return (
        <>
          <path fill={hair} d="M-11.8-72C-12-63-8.6-58.4-5.8-57.8L5.8-57.8C8.6-58.4 12-63 11.8-72 8-67-8-67-11.8-72Z" />
          <path fill="none" stroke="#fff" strokeOpacity=".28" strokeWidth="1.8" strokeLinecap="round" d="M-4.6-82.4C-2-84 2-84 4-83" />
        </>
      );
    default:
      return <path {...edge} d={SHORT} />;
  }
}

/** Always the same number from 0 to 1 for the same person, so that no two of them do a thing alike. */
const own = (who: number, k: number) => {
  const v = Math.sin(who * 12.9898 + k * 78.233) * 43758.5453;
  return v - Math.floor(v);
};

/** Raised arms: most people put up two, one in six puts up one, one in eight claps over the head. */
function Arms({ who, skin, shirt }: { who: number; skin: string; shirt: string }) {
  const claps = who % 8 === 5;
  const sides = !claps && who % 6 === 2 ? [own(who, 1) < 0.5 ? -1 : 1] : [-1, 1];
  const line = { strokeLinecap: "round" as const, fill: "none" };
  return (
    <g className="hall-arms">
      {sides.map((side) =>
        claps ? (
          <g key={side} transform={`scale(${side} 1)`}>
            <g className="hall-clap">
              <path {...line} d="M20.6-62 5-89" stroke={skin} strokeWidth="6.2" />
              <path {...line} d="M3.6-91 2.6-98.5" stroke={skin} strokeWidth="5" />
            </g>
            <path {...line} d="M17.5-43 20.6-60" stroke={shirt} strokeWidth="9.6" />
          </g>
        ) : (
          <g key={side} transform={`scale(${side} 1) rotate(${(4 + own(who, side + 3) * 10).toFixed(1)} 17.5 -43)`}>
            <path {...line} d={`M21.5-62 20.4 ${(-84 + own(who, side + 6) * 10 - 5).toFixed(1)}`} stroke={skin} strokeWidth="6.2" />
            <g transform={`translate(0 ${(own(who, side + 6) * 10 - 5).toFixed(1)})`}>
              <path {...line} d="M18.4-87 17.2-92.6M20.6-87.6V-94M22.8-87 24-92.4M24-84.6 26.6-88" stroke={skin} strokeWidth="2.1" />
              <circle cx="20.6" cy="-86" r="4" fill={skin} />
            </g>
            <path {...line} d="M17.5-43 21.3-60" stroke={shirt} strokeWidth="9.6" />
          </g>
        )
      )}
    </g>
  );
}

function Person({ i, far }: { i: number; far: boolean }) {
  const k = far ? 0.76 : 1;
  const n = far ? i * 5 + 3 : i * 3 + 1;
  const plain = SHIRTS[n % SHIRTS.length];
  const shirt = dim(plain, k);
  const skin = dim(SKIN[(i * 7 + (far ? 2 : 0)) % SKIN.length], k);
  const hair = dim(HAIR[(i * 2 + (far ? 1 : 0)) % HAIR.length], k);
  const pale = plain === "#f7f5ee" || plain === "#ffc63d";
  const shade = pale ? "rgb(60 20 50 / .32)" : "rgb(16 4 24 / .4)";
  const dress = (i + (far ? 1 : 0)) % 4; // tee, collar, stripes, tee with a print
  return (
    <>
      <Arms who={i + (far ? 28 : 0)} skin={skin} shirt={shirt} />
      <path d="M-5.4-62H5.4V-51C5.4-47-5.4-47-5.4-51Z" fill={skin} />
      <path d="M-5.4-57.6H5.4V-54.4C2-52.4-2-52.4-5.4-54.4Z" fill="#1a0410" opacity=".34" />
      <path d="M-24 14V-34C-24-43.6-19-46-7-51-4-49 4-49 7-51 19-46 24-43.6 24-34V14Z" fill={shirt} />
      {dress === 2 && <path d="M-23.6-38.4H23.6M-23.6-32.6H23.6" stroke={shade} strokeWidth="2.2" />}
      {dress === 3 && (
        <path d="M-7-40H7M-4.4-36.4H4.4" stroke={pale ? PHOTO_GROUND : dim("#ffc63d", k)} strokeWidth="2" strokeLinecap="round" />
      )}
      <path d="M-15.6-28C-16.6-34-17-38-18.4-42M15.6-28C16.6-34 17-38 18.4-42" fill="none" stroke={shade} strokeWidth="1.5" strokeLinecap="round" />
      {dress === 1 ? (
        <path d="M-8.6-50.6C-5-54.4 5-54.4 8.6-50.6L7-47C3-48.6-3-48.6-7-47Z" fill={shirt} stroke={shade} strokeWidth="1" />
      ) : (
        <path d="M-7-51C-4-48.6 4-48.6 7-51" fill="none" stroke={i % 3 ? shade : dim("#ffc63d", k)} strokeWidth="2.2" strokeLinecap="round" />
      )}
      <path d="M-23.6-34C-23.6-43-18.6-45.6-8-50M23.6-34C23.6-43 18.6-45.6 8-50" fill="none" stroke="#fff" strokeOpacity={far ? 0.2 : 0.34} strokeWidth="1" />
      <g className="hall-head">
        <ellipse cx="-11.8" cy="-68.6" rx="2.2" ry="3.6" fill={skin} />
        <ellipse cx="11.8" cy="-68.6" rx="2.2" ry="3.6" fill={skin} />
        <ellipse cx="0" cy="-71" rx="11.2" ry="14.2" fill={skin} />
        <Head
          kind={HEADS[(i + (far ? 8 : 0)) % HEADS.length]}
          hair={hair}
          cloth={dim(SHIRTS[(n + 4) % SHIRTS.length], k)}
          rim={far ? "#8d5470" : "#c0819b"}
        />
      </g>
    </>
  );
}

const Chair = ({ far }: { far: boolean }) => (
  <g data-chair>
    <path d="M-22.5 16V-22C-22.5-28.6-19-31-13-31.4-5-32 5-32 13-31.4 19-31 22.5-28.6 22.5-22V16Z" fill={far ? "#2b0718" : "#3a0a20"} />
    <path d="M-22-20C-22-27.6-19-30-13-30.5-5-31 5-31 13-30.5 19-30 22-27.6 22-20" fill="none" stroke={far ? "#8c4763" : "#be6886"} strokeWidth="1.9" strokeLinecap="round" />
    <path d="M-16.5 16V-19C-16.5-23-14.6-24.6-11-24.8-4-25.2 4-25.2 11-24.8 14.6-24.6 16.5-23 16.5-19V16" fill="none" stroke={far ? "#4a1029" : "#601836"} strokeWidth="1.4" />
  </g>
);

interface Place {
  x: number;
  far: boolean;
  /** The photo these people come for. */
  block: number;
  /** Turn within its block. */
  turn: number;
  i: number;
}
const nameOf = (p: Place) => `${p.far ? "b" : "f"}${p.i}`;

const Hall = memo(function Hall({ places }: { places: Place[] }) {
  return (
    <>
      {places.map((p) => (
        <g
          key={nameOf(p)}
          transform={`translate(${p.x.toFixed(2)} ${p.far ? TALL - BACK.up : TALL})${p.far ? ` scale(${BACK.scale})` : ""}`}
        >
          <g data-seat style={{ visibility: "hidden" }}>
            <g className="hall-rise">
              <Person i={p.i} far={p.far} />
            </g>
          </g>
          <Chair far={p.far} />
        </g>
      ))}
    </>
  );
});

const SIT: Keyframe[] = [
  { transform: "translateY(118px)", easing: "cubic-bezier(.2,.75,.3,1)" },
  { transform: "translateY(-12px)", offset: 0.5, easing: "cubic-bezier(.5,0,.7,.6)" },
  { transform: "translateY(2px)", offset: 0.82, easing: "ease-out" },
  { transform: "translateY(0)" },
];

/** The moment in SIT when the weight comes down, ms. */
const LANDS = 410;
const GIVE: Keyframe[] = [
  { transform: "translateY(0)", easing: "ease-in" },
  { transform: "translateY(2.4px)", offset: 0.25, easing: "ease-out" },
  { transform: "translateY(0)" },
];
/** The neighbour looks round. */
const NOD: Keyframe[] = [
  { transform: "none", easing: "ease-out" },
  { transform: "translateX(2px) rotate(7deg)", offset: 0.35 },
  { transform: "translateX(2px) rotate(7deg)", offset: 0.6, easing: "ease-in-out" },
  { transform: "none" },
];
const CLAP: Keyframe[] = [0, 20, 0, 20, 0].map((a) => ({ transform: `rotate(${a}deg)`, easing: "ease-in-out" }));

/** Up with the hands, held for `hold` ms, and down again. Held for long, they sway `sway` degrees, once. */
function stand(hold: number, sway: number) {
  const all = 560 + hold;
  const up = 230 / all;
  const down = (230 + hold) / all;
  const body: Keyframe[] = [
    { transform: "translateY(0)", easing: "cubic-bezier(.2,.8,.3,1)" },
    { transform: "translateY(-11px)", offset: up },
    { transform: "translateY(-11px)", offset: down, easing: "cubic-bezier(.5,0,.6,1)" },
    { transform: "translateY(1.6px)", offset: down + (1 - down) * 0.75 },
    { transform: "translateY(0)" },
  ];
  const arms: Keyframe[] = [
    { transform: "translateY(48px)", opacity: 1, easing: "cubic-bezier(.2,.8,.3,1)" },
    { transform: "translateY(0)", opacity: 1, offset: up, easing: "ease-in-out" },
    ...(sway
      ? [-sway, sway].map((a, n) => ({
          transform: `translateY(0) rotate(${a}deg)`,
          opacity: 1,
          offset: up + ((down - up) * (n * 2 + 1)) / 4,
          easing: "ease-in-out",
        }))
      : []),
    { transform: "translateY(0)", opacity: 1, offset: down, easing: "cubic-bezier(.5,0,.7,1)" },
    { transform: "translateY(48px)", opacity: 1 },
  ];
  return { all, body, arms };
}

/** `filled` blocks out of `blocks` have people in them. `still`: everybody is there and nobody moves. */
export function Seats({ blocks, filled, still }: { blocks: number; filled: number; still: boolean }) {
  const area = useRef<HTMLButtonElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });

  useLayoutEffect(() => {
    const el = area.current!;
    const read = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      setSize((s) => (s.w === w && s.h === h ? s : { w, h }));
    };
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const { places, scale, per } = useMemo(() => {
    const { w, h } = size;
    if (!w || h < 44) return { places: [] as Place[], scale: 1, per: 0 };
    const phone = w < 600;
    const fits = Math.min(132, h - (phone ? 2 : 15)) / TALL;
    const block = w / blocks;
    const per = phone ? 1 : Math.min(3, Math.max(1, Math.ceil(block / (57 * fits) - 0.15)));
    const scale = Math.min(fits, block / per / 50);
    const pitch = block / per / scale;
    const row = (far: boolean): Place[] =>
      Array.from({ length: blocks * per - (far ? 1 : 0) }, (_, i) => ({
        x: pitch * (i + (far ? 1 : 0.5)),
        far,
        block: Math.floor(i / per),
        turn: (i % per) * 2 + (far ? 0 : 1),
        i,
      }));
    return { places: [...row(true), ...row(false)], scale, per };
  }, [size, blocks]);

  const seats = () => [...(svg.current?.querySelectorAll<SVGGElement>("[data-seat]") ?? [])];
  /** When each person will have sat down. Missing while the chair is empty. */
  const settled = useRef(new Map<string, number>());
  const moving = useRef<Animation[]>([]);
  const ended = useRef(false);
  const shape = useRef(0);

  /** Returns nothing; runs out both ways from `from`, px, at `speed` ms a pixel. */
  const wave = (from: number, hold: number, speed: number) => {
    if (still) return;
    moving.current.forEach((a) => a.cancel());
    moving.current = [];
    const els = seats();
    const now = performance.now();
    const long = hold > 200;
    places.forEach((p, n) => {
      const at = settled.current.get(nameOf(p));
      if (at === undefined || at > now) return;
      const { all, body, arms } = stand(hold, long ? 3 + own(n, 9) * 2 : 0);
      const delay = Math.abs(p.x * scale - from) * speed;
      const how = { duration: all, delay };
      moving.current.push(els[n].animate(body, how), els[n].querySelector(".hall-arms")!.animate(arms, how));
      if (long)
        for (const g of els[n].querySelectorAll(".hall-clap"))
          moving.current.push(g.animate(CLAP, { duration: hold, delay: delay + 230 }));
    });
  };
  const latest = useRef(wave);
  latest.current = wave;

  useLayoutEffect(() => {
    if (!places.length) return;
    const els = seats();
    const now = performance.now();
    // After a change of window size there can be more chairs. People who were in stay in.
    const redrawn = shape.current !== 0 && shape.current !== per;
    shape.current = per;
    if (redrawn) settled.current.clear();
    let end = now;
    places.forEach((p, n) => {
      const on = still || p.block < filled;
      els[n].style.visibility = on ? "visible" : "hidden";
      if (!on || settled.current.has(nameOf(p))) return;
      if (still || redrawn) return void settled.current.set(nameOf(p), 0);
      const delay = p.turn * 62;
      els[n].animate(SIT, { duration: 500, delay, fill: "backwards" });
      els[n].nextElementSibling!.animate(GIVE, { duration: 160, delay: delay + LANDS - 40 });
      if (p.i && places[n - 1]?.far === p.far)
        els[n - 1].querySelector(".hall-head")!.animate(NOD, { duration: 480, delay: delay + LANDS - 130 });
      settled.current.set(nameOf(p), now + delay + 500);
      end = Math.max(end, now + delay + 500);
    });
    if (filled < blocks || still || ended.current) return;
    // The house is full. Every hand goes up, once.
    const t = window.setTimeout(() => {
      ended.current = true;
      latest.current(0, 480, 900 / size.w);
    }, end - now + 260);
    return () => clearTimeout(t);
  }, [places, filled, still, per, blocks, size.w]);

  // Under the mouse, heads come up a little.
  const over = useRef<SVGGElement[]>([]);
  const lift = (x: number | null) => {
    const next: SVGGElement[] = [];
    if (x !== null && !still) {
      const els = seats();
      places.forEach((p, n) => {
        const away = Math.abs(p.x - x / scale);
        if (away > 50) return;
        const g = els[n].firstElementChild as SVGGElement;
        g.style.transform = `translateY(${(-6 * (1 - away / 62)).toFixed(1)}px)`;
        next.push(g);
      });
    }
    over.current.forEach((g) => next.includes(g) || (g.style.transform = ""));
    over.current = next;
  };
  const xOf = (e: PointerEvent | MouseEvent) => e.clientX - area.current!.getBoundingClientRect().left;

  return (
    <button
      ref={area}
      type="button"
      aria-label="Start a wave"
      className="hall"
      onClick={(e) => wave(e.detail ? xOf(e) : size.w / 2, 90, Math.min(1.6, 900 / size.w))}
      onPointerMove={(e) => e.pointerType === "mouse" && lift(xOf(e))}
      onPointerLeave={() => lift(null)}
    >
      {places.length > 0 && (
        <svg ref={svg} aria-hidden width={size.w} height={TALL * scale} viewBox={`0 0 ${size.w / scale} ${TALL}`}>
          <Hall places={places} />
        </svg>
      )}
    </button>
  );
}
