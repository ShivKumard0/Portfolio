/** 1: a patent filing stands up out of the IEEE paper it is based on, like a page in a pop-up book. */
import { useLayoutEffect, useRef } from "react";
import { easeInOut, span } from "../hero/UntangleGeometry";
import { OBJ } from "../hero/UntanglePapers";
import { BOARD, EDGE, INK, pts, type } from "./kit";
import type { SceneProps } from "./kit";

/** paper w x h; `back` is how much of it lies behind the cut, `cut` where the cut sits on the artboard */
const WIDE = { w: 214, h: 118, back: 47, cut: 103, title: 27, fw: 138, fh: 92, name: 17, pad: 12 };
const TIGHT = { w: 146, h: 100, back: 45, cut: 80, title: 24, fw: 110, fh: 66, name: 14, pad: 7 };
const TILT = 52;

export function Folder({ wide, s, bind }: SceneProps) {
  const g = wide ? WIDE : TIGHT;
  const [bw, bh] = wide ? BOARD.wide : BOARD.tight;
  const cx = bw / 2;
  const folder = useRef<HTMLDivElement>(null);
  const shadow = useRef<HTMLDivElement>(null);
  const struts = useRef<(SVGPolygonElement | null)[]>([]);

  const draw = (p: number, kick: number) => {
    const e = easeInOut(span(p, 0, 0.85));
    const u = span(p, 0.85, 1);
    const rock = 3 * Math.sin(u * Math.PI * 2.5) * (1 - u) + kick * 3 * e;
    const a = 88 * (1 - e);
    const n = folder.current;
    if (n) {
      n.style.transform = `rotateX(${a.toFixed(2)}deg) rotateZ(${rock.toFixed(2)}deg)`;
      n.style.visibility = p > 0.004 ? "visible" : "hidden";
    }
    const up = Math.cos((a * Math.PI) / 180);
    struts.current.forEach((q, i) => {
      if (!q) return;
      const side = i ? 1 : -1;
      const x = cx + side * (g.fw / 2 - 4);
      const y = g.cut - g.fh * 0.6 * up;
      q.setAttribute("points", pts([[x, g.cut - 1], [x + rock * 0.8, y], [x + side * (wide ? 22 : 12) * e, g.cut - (wide ? 15 : 11)]]));
      q.style.opacity = span(e, 0.05, 0.2).toFixed(2);
    });
    if (shadow.current) {
      shadow.current.style.transform = `skewX(-24deg) scaleY(${e.toFixed(3)})`;
    }
  };
  useLayoutEffect(() => bind(draw));

  const rule = (w: number, dark = false) => <i className="block" style={{ width: `${w}%`, height: wide ? 4 : 3.6, background: dark ? "#8C93AD" : "#B9BED0" }} />;
  const column = (list: number[]) => <span className="flex flex-1 flex-col" style={{ gap: wide ? 5 : 4.6 }}>{list.map((w, i) => <span key={i}>{rule(w)}</span>)}</span>;
  const top = wide ? 13 : 10;
  return (
    <div aria-hidden className="relative font-sans" style={{ width: bw * s, height: bh * s }}>
      <div className="absolute left-0 top-0" style={{ width: bw, height: bh, transform: `scale(${s})`, transformOrigin: "0 0", perspective: 700, perspectiveOrigin: "50% 20%", color: INK }}>
        {/* the paper, lying down */}
        <div className="absolute" style={{ left: cx - g.w / 2, top: g.cut - g.back, width: g.w, height: g.h, transform: `rotateX(${TILT}deg)`, transformOrigin: `50% ${g.back}px`, background: "#FFFEFB", boxShadow: `0 0 0 .8px ${EDGE}, 0 5px 0 #D9D4C6, 0 5.8px 0 ${EDGE}, 3px 11px 0 3px rgba(31,29,26,.13)` }}>
          <div className="absolute inset-x-0 top-0 flex overflow-hidden" style={{ height: g.back - 7, padding: `9px ${g.pad}px 0`, gap: g.pad }}>
            {column([100, 94, 100, 88])}
            {column([100, 100, 92, 100])}
          </div>
          <div className="absolute inset-x-0 top-0 overflow-hidden" style={{ height: g.back }}>
            <div ref={shadow} className="absolute" style={{ left: (g.w - g.fw) / 2 + 2, width: g.fw, top: 4, height: g.back - 4, background: "rgba(31,29,26,.2)", transformOrigin: "50% 100%" }} />
          </div>
          {/* the cut the filing comes out of */}
          <div className="absolute" style={{ left: (g.w - g.fw) / 2 - 5, width: g.fw + 10, top: g.back - 2, height: 4, background: "rgba(31,29,26,.62)" }} />
          <div className="absolute inset-x-0" style={{ top: g.back + (wide ? 8 : 6), padding: `0 ${g.pad}px` }}>
            <div className="whitespace-nowrap text-center font-display font-bold" style={{ fontSize: Math.min(type(s * 0.62, g.title), wide ? 27 : 26), lineHeight: 1.02 }}>IEEE paper</div>
            <div className="flex" style={{ gap: g.pad, marginTop: wide ? 7 : 4 }}>
              {column(wide ? [100, 100, 90] : [100, 94])}
              {column(wide ? [100, 93, 100] : [100, 100])}
            </div>
          </div>
        </div>
        <svg className="absolute inset-0 overflow-visible" width={bw} height={bh}>
          {[0, 1].map((i) => (
            <polygon key={i} ref={(n) => (struts.current[i] = n)} fill={i ? "#E3DFD2" : "#F7F4EA"} stroke={EDGE} strokeWidth={1} strokeLinejoin="round" />
          ))}
        </svg>
        {/* the filing */}
        <div ref={folder} className="absolute" style={{ left: cx - g.fw / 2, top: g.cut - g.fh, width: g.fw, height: g.fh, transformOrigin: "50% 100%", backfaceVisibility: "hidden" }}>
          <div className="absolute left-0 top-0" style={{ width: "42%", height: top + 4, background: "#D3AF70", borderRadius: "4px 7px 0 0", boxShadow: `0 0 0 1px rgba(90,60,15,.6)` }} />
          <div className="absolute inset-x-0 bottom-0" style={{ top: top - 3, background: "#D3AF70", boxShadow: `0 0 0 1px rgba(90,60,15,.6)`, borderRadius: "0 3px 2px 2px" }} />
          <div className="absolute bottom-1" style={{ left: 5, right: 7, top: top + 1, background: "#FFFEFB", boxShadow: `0 0 0 .8px ${EDGE}` }} />
          <div className="absolute" style={{ left: 9, right: 4, bottom: 4, top: top + 4, background: "#F5F1E4", boxShadow: `0 0 0 .8px ${EDGE}` }} />
          <div className="absolute inset-x-0 bottom-0 grid place-items-center" style={{ top: top + (wide ? 9 : 8), background: OBJ.manila, borderRadius: "2px 2px 2px 2px", boxShadow: "0 0 0 1px rgba(90,60,15,.6), inset 0 1.5px 0 rgba(255,246,220,.9), inset 0 -3px 0 rgba(120,80,20,.22)" }}>
            <span className="whitespace-nowrap font-bold" style={{ fontSize: type(s, g.name), lineHeight: 1, padding: wide ? "7px 11px 5px" : "6px 7px 4px", background: "#FFFEFB", boxShadow: "0 0 0 1px rgba(90,60,15,.45)" }}>Patent filing</span>
          </div>
        </div>
      </div>
    </div>
  );
}
