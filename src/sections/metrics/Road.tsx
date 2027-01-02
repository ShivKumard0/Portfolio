/** 40%: a crumpled six-part road goes flat, and a parcel rolls from request to closure. */
import { useLayoutEffect, useRef } from "react";
import { clamp, easeInOut, easeOutBack, lerp, span } from "../hero/UntangleGeometry";
import { OBJ } from "../hero/UntanglePapers";
import { EDGE, INK, SHADE, TICK, TICK_D, board, pts, type } from "./kit";
import type { Pt, SceneProps } from "./kit";

const WIDE = { L: 40, x: 22, y: 126, d: [6, -20] as Pt, k: 1, sign: 1, pole: 86, flag: 66, fh: 22 };
const TIGHT = { L: 23, x: 14, y: 100, d: [4, -15] as Pt, k: 0.64, sign: 0.74, pole: 68, flag: 58, fh: 19 };
const START = 0.84; // stuck in the first dip
const END = 5.45;

export function Road({ wide, s, bind }: SceneProps) {
  const g = wide ? WIDE : TIGHT;
  const faces = useRef<(SVGPolygonElement | null)[]>([]);
  const signs = useRef<(SVGGElement | null)[]>([]);
  const wheels = useRef<(SVGGElement | null)[]>([]);
  const front = useRef<SVGPolygonElement>(null);
  const shadow = useRef<SVGPolygonElement>(null);
  const lines = useRef<(SVGPolylineElement | null)[]>([]);
  const cart = useRef<SVGGElement>(null);
  const badge = useRef<SVGGElement>(null);
  const pole = useRef<SVGGElement>(null);

  const draw = (p: number, kick: number) => {
    const a = ((50 * Math.PI) / 180) * (1 - easeInOut(span(p, 0, 0.6)));
    const { L, k } = g;
    const [dx, dy] = g.d;
    const P: Pt[] = Array.from({ length: 7 }, (_, i) => [g.x + i * L * Math.cos(a), g.y - (i % 2 ? 0 : L * Math.sin(a))]);
    const back = (t: number): Pt[] => P.map(([x, y]) => [x + dx * t, y + dy * t]);
    const far = back(1);
    faces.current.forEach((n, i) => n?.setAttribute("points", pts([P[i], P[i + 1], far[i + 1], far[i]])));
    front.current?.setAttribute("points", pts([...P, ...P.map(([x, y]): Pt => [x, y + 3.4 * Math.max(k, 0.8)]).reverse()]));
    shadow.current?.setAttribute("points", pts([[P[0][0] + 3, g.y + 4], [P[6][0] + 7, g.y + 4], [P[6][0] + 15 * k, g.y - 7], [P[0][0] + 12, g.y - 7]]));
    [0.5, 0.1, 0.9].forEach((t, i) => lines.current[i]?.setAttribute("points", pts(back(t))));

    // a point on the crown of the road, `t` counted in panels
    const on = (t: number): Pt => {
      const i = Math.min(5, Math.floor(clamp(t, 0, 6)));
      const f = t - i;
      return [lerp(P[i][0], P[i + 1][0], f) + dx * 0.42, lerp(P[i][1], P[i + 1][1], f) + dy * 0.42];
    };
    const at = lerp(START, END, easeInOut(span(p, 0.55, 1)));
    const w0 = on(at - (9 * k) / L);
    const w1 = on(at + (9 * k) / L);
    const tilt = Math.atan2(w1[1] - w0[1], w1[0] - w0[0]);
    const half = Math.hypot(w1[0] - w0[0], w1[1] - w0[1]) / 2 / k;
    const hop = Math.abs(kick) * 5;
    cart.current?.setAttribute("transform", `translate(${((w0[0] + w1[0]) / 2).toFixed(2)} ${((w0[1] + w1[1]) / 2 - hop).toFixed(2)}) rotate(${((tilt * 180) / Math.PI).toFixed(2)}) scale(${k})`);
    wheels.current.forEach((n, i) => n?.setAttribute("transform", `translate(${((i ? 1 : -1) * half).toFixed(2)} -4.4) rotate(${((at * L * 14) / k).toFixed(0)})`));

    signs.current.forEach((n, i) => {
      if (!n) return;
      const v = span(at, i + 0.9, i + 1.4);
      const [x, y] = [(far[i][0] + far[i + 1][0]) / 2, (far[i][1] + far[i + 1][1]) / 2];
      n.setAttribute("transform", `translate(${x.toFixed(2)} ${(y + 1).toFixed(2)}) scale(${g.sign * lerp(0.7, 1, v)} ${(g.sign * (v > 0 ? easeOutBack(v) : 0)).toFixed(3)})`);
      n.style.visibility = v > 0 ? "visible" : "hidden";
    });
    const b = span(p, 0.93, 1);
    badge.current?.setAttribute("transform", `translate(0 -23) scale(${(b > 0 ? easeOutBack(b) : 0).toFixed(3)})`);
    const end = back(0.5)[6];
    pole.current?.setAttribute("transform", `translate(${(end[0] - 3 * k).toFixed(2)} ${end[1].toFixed(2)}) rotate(${(kick * 3).toFixed(2)})`);
  };
  useLayoutEffect(() => bind(draw));

  const { light, mid, dark, ink } = OBJ.bead;
  const { fh, pole: ph } = g;
  const fw = g.flag + (type(s) - 14) * 3.4;
  return (
    <svg {...board(wide, s)} aria-hidden>
      <polygon ref={shadow} fill={SHADE} />
      {[0, 1, 2, 3, 4].map((i) => (
        <g key={i} ref={(n) => (signs.current[i] = n)}>
          <path d="M0 0V-24" stroke="#7A5A2A" strokeWidth={3} />
          <path d="M-10-45H15V-20H-10z" fill={SHADE} />
          <path d="M-12.5-47H12.5V-22H-12.5z" fill="#FFFDF8" stroke={EDGE} strokeWidth={1.1} />
          <path d={TICK_D} transform="translate(0 -34.5) scale(1.45)" fill="none" stroke={TICK} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
        </g>
      ))}
      <polygon ref={front} fill="#FFF9EC" stroke={EDGE} strokeWidth={0.8} strokeLinejoin="round" />
      {[0, 1, 2, 3, 4, 5].map((i) => {
        const c = i % 2 ? "#6B7690" : "#59637A";
        return <polygon key={i} ref={(n) => (faces.current[i] = n)} fill={c} stroke={c} strokeWidth={0.7} strokeLinejoin="round" />;
      })}
      <polyline ref={(n) => (lines.current[1] = n)} fill="none" stroke="#F1F3FA" strokeOpacity={0.75} strokeWidth={1.1} />
      <polyline ref={(n) => (lines.current[2] = n)} fill="none" stroke="#F1F3FA" strokeOpacity={0.75} strokeWidth={0.9} />
      <polyline ref={(n) => (lines.current[0] = n)} fill="none" stroke="#FFE9A6" strokeWidth={wide ? 2.2 : 1.7} strokeDasharray={wide ? "11 9" : "6.5 5"} strokeDashoffset={wide ? -5 : -3} />

      <g ref={pole}>
        <path d={`M0 0V${-ph}`} stroke="#5C4420" strokeWidth={wide ? 3.2 : 2.6} strokeLinecap="round" />
        <path d={`M-1 ${-ph + 4}H${-fw + 2}l7 ${fh / 2}l-7 ${fh / 2}H-1z`} fill={SHADE} />
        <path d={`M0 ${-ph + 1.5}H${-fw}l7 ${fh / 2}l-7 ${fh / 2}H0z`} fill="#FFFDF8" stroke={EDGE} strokeWidth={1.1} strokeLinejoin="round" />
        <text x={-(fw - 6) / 2} y={-ph + 1.5 + fh / 2 + type(s) * 0.34} textAnchor="middle" fontSize={type(s)} fontWeight={600} fill={INK}>
          Closure
        </text>
        <circle cy={-ph - 1} r={wide ? 3.4 : 2.6} fill="#C2185B" />
      </g>

      {/* the trolley, with the parcel from the landing piece */}
      <g ref={cart}>
        <path d="M-15-10L-22-33H-27" fill="none" stroke="#2A3070" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
        <path d="M-17-11.5H17V-8H-17z" fill="#2A3070" />
        {[0, 1].map((i) => (
          <g key={i} ref={(n) => (wheels.current[i] = n)}>
            <circle r={4.6} fill="#22242E" />
            <circle r={1.8} fill="#E9ECF6" />
            <path d="M-3.4 0H3.4" stroke="#E9ECF6" strokeWidth={0.9} />
          </g>
        ))}
        <path d="M-13.5-11.5V-34.5H11V-11.5z" fill={mid} />
        <path d="M-13.5-34.5l5-5.5H16l-5 5.5z" fill={light} />
        <path d="M11-34.5l5-5.5V-17l-5 5.5z" fill={dark} />
        <path d="M-4-34.5l5-5.5h5l-5 5.5V-11.5h-5z" fill="#F6DDB2" fillOpacity={0.9} />
        <path d="M-13.5-34.5l5-5.5H16V-17l-5 5.5H-13.5zM-13.5-34.5H11L16-40M11-34.5V-11.5" fill="none" stroke={ink} strokeWidth={1.1} strokeLinejoin="round" />
        <g ref={badge}>
          <circle r={10} fill={TICK} stroke="#fff" strokeWidth={1.8} />
          <path d={TICK_D} transform="scale(1.12)" fill="none" stroke="#fff" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
        </g>
      </g>
      <text x={g.x - 1} y={g.y + (wide ? 21 : 19)} fontSize={type(s)} fontWeight={600} fill={INK}>
        Request
      </text>
    </svg>
  );
}
