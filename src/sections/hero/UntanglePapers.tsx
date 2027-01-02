/** Faces for <Untangle />: the messy papers, the scraps, and the clean step cards. */
import type { CSSProperties, ReactNode } from "react";
import type { Geo } from "./UntangleGeometry";

/**
 * Every colour and typeface that belongs to a physical object (or to the pictured
 * product) lives here. Page chrome around them uses the Tailwind theme tokens.
 */
export const OBJ = {
  string: { core: "#D93A2B", twist: "#8E1A10", edge: "#6E150D" },
  bead: { light: "#E9B77A", mid: "#C98B4B", dark: "#8A5524", ink: "#3B210B" },
  pins: ["#2F6FE0", "#F2B21B", "#2E9E63", "#2F6FE0", "#F2B21B", "#2E9E63"],
  ink: "#1F1D1A",
  pen: "#23409A",
  red: "#C4231C",
  notebook: { bg: "linear-gradient(160deg,#FFFDF4,#EFE7D2)", rule: "#B9CBE3", margin: "#E58A8A" },
  excel: { bar: "#1D7A46", head: "#DDEFE2", line: "#D9DEDA", gutter: "#EEF0EE", bad: "#FFE1DE", warn: "#FFF2A8" },
  sticky: { bg: "linear-gradient(175deg,#F2C230 0,#FFD94A 16%,#FFE36E 70%,#FFD543 100%)", ink: "#2B2408" },
  orange: { bg: "linear-gradient(175deg,#F0783A,#FF9A5C 20%,#FFA76E)", ink: "#3A1503" },
  carbon: { bg: "linear-gradient(165deg,#FFC9D6,#FFAEC2)", ink: "#6B1D38" },
  challan: { bg: "linear-gradient(170deg,#D3ECFB,#A9D7F2)", ink: "#123A52" },
  manila: "linear-gradient(170deg,#F0D9A8,#DFBE82)",
  chat: { grey: "#ECEBFA", green: "#D6F8CE" },
  shadow: "0 1px 2px rgba(20,14,8,.28), 0 12px 22px -8px rgba(20,14,8,.5)",
  hand: '"Segoe Print","Bradley Hand","Chalkboard SE","Noteworthy","Comic Neue",casual,cursive',
  typed: '"Courier New",Courier,monospace',
  office: 'Calibri,"Segoe UI",Arial,sans-serif',
  /** the pictured product */
  ui: {
    window: "linear-gradient(165deg,#F8F5EE,#EBE6DA)",
    border: "#D8D1C1",
    card: "#FFFFFF",
    text: "#1F1D1A",
    dim: "#635D52",
    dark: "#22201C",
    onDark: "#F6F2E9",
    onDarkDim: "#BDB6A8",
    open: { bg: "#FFE3A3", fg: "#5B3B00" },
    tints: ["#F1DFB4", "#C4E6CF", "#FFDC57", "#FFBFCE", "#B9DFF5", "#F6F2E9"],
    split: ["#2F86BF", "#8FC3E4", "#E9A23B"],
    stamp: "#9FE0B4",
    metric: ["#FFDC57", "#B9DFF5"],
  },
} as const;

type P = { c: boolean };
const hand = (size: number, color: string, extra: CSSProperties = {}): CSSProperties => ({
  fontFamily: OBJ.hand,
  fontSize: size,
  lineHeight: 1.25,
  color,
  fontWeight: 700,
  whiteSpace: "nowrap",
  ...extra,
});

function Sheet({ style, children }: { style?: CSSProperties; children: ReactNode }) {
  return (
    <div className="absolute inset-0 overflow-hidden" style={{ boxShadow: OBJ.shadow, color: OBJ.ink, ...style }}>
      {children}
    </div>
  );
}

/* 1 ── notebook page */
function RequestNote({ c }: P) {
  const line = c ? 19 : 25;
  const m = c ? 10 : 27;
  const { bg, rule, margin } = OBJ.notebook;
  return (
    <>
      <Sheet
        style={{
          borderRadius: 3,
          background: `linear-gradient(90deg, transparent ${m}px, ${margin} ${m}px ${m + 1.2}px, transparent ${m + 1.2}px), repeating-linear-gradient(180deg, transparent 0 ${line - 1}px, ${rule} ${line - 1}px ${line}px), ${bg}`,
        }}
      >
        <div style={{ padding: c ? "19px 0 0 14px" : "25px 0 0 37px" }}>
          <div style={hand(c ? 14 : 17, OBJ.pen, { lineHeight: `${line}px` })}>
            need job work
            <br />
            done, <span style={{ color: OBJ.red, textDecoration: "underline" }}>URGENT!!</span>
            <br />
            which plant??
            <br />
            <span style={{ textDecoration: "line-through", opacity: 0.6 }}>drawing v2</span> v4?
          </div>
        </div>
      </Sheet>
      <div
        className="absolute"
        style={{ width: c ? 38 : 62, height: c ? 13 : 20, left: "62%", top: c ? -6 : -10, transform: "rotate(5deg)", background: "rgba(250,236,190,.72)", boxShadow: "0 1px 2px rgba(0,0,0,.22)" }}
      />
    </>
  );
}

/* 2 ── spreadsheet scrap */
function PoSheet({ c }: P) {
  const x = OBJ.excel;
  const rows: [string, string, string, CSSProperties?][] = [
    ["Item", "Qty", "Rate", { fontWeight: 700, background: x.head }],
    ["Bracket", "see mail", "old?"],
    ["Flange", "#REF!", "TBC", { background: x.bad, color: OBJ.red, fontWeight: 700 }],
    ["Flange (2)", "same?", "", { background: x.warn }],
  ];
  return (
    <Sheet style={{ background: "#fff", borderRadius: 4, fontFamily: OBJ.office }}>
      <div className="flex items-center whitespace-nowrap font-bold" style={{ background: x.bar, color: "#fff", fontSize: c ? 14 : 16, height: c ? 22 : 30, padding: c ? "0 6px 0 26px" : "0 12px 0 52px" }}>
        PO copy (3) FINAL.xlsx
      </div>
      {rows.map((r, i) => (
        <div key={i} className="flex" style={{ height: c ? 21.5 : 31, fontSize: c ? 14 : 16, ...r[3] }}>
          <span className="flex shrink-0 items-center justify-center" style={{ width: c ? 18 : 26, background: x.gutter, color: "#5d625e", fontWeight: 400, borderRight: `1px solid ${x.line}`, borderBottom: `1px solid ${x.line}` }}>
            {i + 1}
          </span>
          {[r[0], r[1], r[2]].map((v, j) => (
            <span key={j} className="flex items-center whitespace-nowrap" style={{ flex: [c ? "1.16 1 0" : "1 1 0", "1 1 0", "0.7 1 0"][j], padding: c ? "0 3px" : "0 8px", borderRight: `1px solid ${x.line}`, borderBottom: `1px solid ${x.line}` }}>
              {v}
            </span>
          ))}
        </div>
      ))}
    </Sheet>
  );
}

/* 3 ── yellow sticky */
function MaterialSticky({ c }: P) {
  return (
    <Sheet style={{ background: OBJ.sticky.bg, borderRadius: "2px 2px 3px 26px / 2px 2px 3px 9px" }}>
      <div style={{ ...hand(c ? 14 : 21, OBJ.sticky.ink, { lineHeight: 1.22 }), padding: c ? "24px 0 0 15px" : "38px 0 0 16px" }}>
        material
        <br />
        issued??
        <br />
        <span style={{ textDecoration: "underline", textDecorationThickness: 2 }}>ask stores</span>
      </div>
    </Sheet>
  );
}

/* 4 ── pink carbon gate pass */
function GatePass({ c }: P) {
  const row = (label: string, v?: string) => (
    <div className="flex gap-1.5" style={{ marginTop: c ? 4 : 8 }}>
      <span>{label}</span>
      <span className="flex-1" style={{ borderBottom: "1.5px dotted #A8506A", ...(v ? hand(c ? 14 : 16, OBJ.pen, { lineHeight: 1 }) : {}) }}>{v}</span>
    </div>
  );
  return (
    <Sheet style={{ background: OBJ.carbon.bg, borderRadius: 3 }}>
      <div className="font-bold" style={{ fontFamily: OBJ.typed, padding: c ? "8px 9px" : "12px 15px", color: OBJ.carbon.ink, fontSize: c ? 14 : 16, lineHeight: c ? 1.25 : 1.4 }}>
        <div style={{ fontSize: c ? 15 : 19 }}>Gate pass</div>
        {row("Item", "assorted")}
        {row("Vehicle")}
        {row("Sign")}
      </div>
      <div
        className="absolute font-bold"
        style={{ fontFamily: OBJ.typed, right: c ? 6 : 12, bottom: c ? 6 : 11, fontSize: c ? 14 : 19, color: OBJ.red, border: `${c ? 2 : 3}px solid ${OBJ.red}`, borderRadius: 4, padding: c ? "0 4px" : "1px 8px", transform: "rotate(-13deg)", opacity: 0.85 }}
      >
        NO SIGN
      </div>
    </Sheet>
  );
}

/* 5 ── blue delivery challan, torn at the foot */
const TORN =
  "polygon(0 0,100% 0,100% 95%,95% 98%,89% 94%,82% 99%,75% 95%,68% 100%,60% 95%,53% 98%,46% 94%,38% 99%,30% 95%,23% 98%,15% 94%,8% 99%,0 95%)";
export const BARS = (ink: string) =>
  `repeating-linear-gradient(90deg,${ink} 0 2px,transparent 2px 4px,${ink} 4px 5px,transparent 5px 8px,${ink} 8px 11px,transparent 11px 13px)`;
function Challan({ c }: P) {
  const { bg, ink } = OBJ.challan;
  return (
    <div className="absolute inset-0" style={{ filter: "drop-shadow(0 8px 10px rgba(20,14,8,.4))" }}>
      <div className="absolute inset-0" style={{ background: bg, clipPath: TORN, color: ink, padding: c ? "20px 5px 0 14px" : "34px 15px 0" }}>
        <div className="font-bold" style={{ fontFamily: OBJ.typed, fontSize: c ? 14 : 19, lineHeight: 1.05 }}>
          Delivery
          <br />
          challan
        </div>
        <div style={{ borderTop: "1.5px dashed #5F9DBD", margin: c ? "6px 0" : "10px 0" }} />
        <div style={hand(c ? 14 : 17, OBJ.pen, { lineHeight: 1.3 })}>
          recd. short??
          <br />
          count again
        </div>
        <div style={{ marginTop: c ? 6 : 12, height: c ? 15 : 26, background: BARS(ink) }} />
      </div>
    </div>
  );
}

/* 6 ── the email thread */
function EmailThread({ c }: P) {
  return (
    <Sheet style={{ background: "#FCFBF8", borderRadius: c ? 5 : 7, fontFamily: OBJ.office }}>
      <div style={{ padding: c ? "9px 10px" : "14px 16px" }}>
        <div className="flex items-center" style={{ gap: c ? 6 : 10 }}>
          <span className="grid shrink-0 place-items-center rounded-full font-bold" style={{ width: c ? 20 : 30, height: c ? 20 : 30, background: "#7A6FC4", color: "#fff", fontSize: c ? 14 : 16 }}>
            ?
          </span>
          <span className="whitespace-nowrap font-bold" style={{ fontSize: c ? 14 : 17 }}>RE: RE: FW: closure??</span>
        </div>
        <div style={{ fontSize: c ? 14 : 16, lineHeight: 1.35, marginTop: c ? 5 : 8, color: "#3d3a34", whiteSpace: "nowrap" }}>
          Can we close this one?
          <br />
          Numbers still don't match...
        </div>
      </div>
      {/* coffee ring */}
      <div className="absolute rounded-full" style={{ width: c ? 46 : 78, height: c ? 46 : 78, right: c ? -10 : -14, bottom: c ? -14 : -22, border: `${c ? 3 : 5}px solid rgba(120,72,28,.34)`, boxShadow: "inset 0 0 0 1px rgba(120,72,28,.2)" }} />
    </Sheet>
  );
}

export const PAPERS = [RequestNote, PoSheet, MaterialSticky, GatePass, Challan, EmailThread];

/* ── loose scraps ── */
function Bubble({ c, bg, tail, children }: P & { bg: string; tail: "l" | "r"; children: ReactNode }) {
  return (
    <div
      className="absolute inset-0 flex items-center justify-center whitespace-nowrap"
      style={{
        fontFamily: OBJ.office,
        background: bg,
        color: OBJ.ink,
        fontSize: c ? 14 : 16,
        borderRadius: tail === "l" ? "12px 12px 12px 2px" : "12px 12px 2px 12px",
        boxShadow: OBJ.shadow,
        paddingRight: c ? 4 : 0, // clear of the string on small stages
      }}
    >
      {children}
    </div>
  );
}

export function Scrap({ id, c }: P & { id: string }) {
  if (id === "approved") return <Bubble c={c} bg={OBJ.chat.grey} tail="l">who approved this?</Bubble>;
  if (id === "version") return <Bubble c={c} bg={OBJ.chat.green} tail="r">using v2 or v3?</Bubble>;
  if (id === "stores")
    return (
      <Sheet style={{ background: OBJ.orange.bg, borderRadius: "2px 2px 18px 2px / 2px 2px 7px 2px" }}>
        <div style={{ ...hand(c ? 14 : 17, OBJ.orange.ink), padding: c ? "21px 0 0 16px" : "24px 0 0 13px" }}>
          call gate
          <br />
          before 5!
        </div>
      </Sheet>
    );
  if (id === "ref")
    return (
      <Sheet style={{ background: "#fff", borderRadius: 2, border: `2px solid ${OBJ.excel.bar}` }}>
        <div className="flex h-full items-center" style={{ fontFamily: OBJ.office, fontSize: c ? 14 : 16, padding: c ? "0 6px" : "0 10px" }}>
          =SUM(<span style={{ color: OBJ.red, fontWeight: 700 }}>#REF!</span>)
        </div>
      </Sheet>
    );
  // manila tag with a rubber stamp on it
  return (
    <Sheet style={{ background: OBJ.manila, borderRadius: c ? "11px 3px 3px 11px" : "18px 4px 4px 18px" }}>
      <span className="absolute rounded-full" style={{ width: c ? 8 : 11, height: c ? 8 : 11, left: c ? 6 : 9, top: "50%", marginTop: c ? -4 : -5.5, background: "#5a4524", boxShadow: "0 0 0 2px #b98f4f" }} />
      <div className="grid h-full place-items-center" style={{ paddingLeft: c ? 15 : 24 }}>
        <span className="font-bold" style={{ fontFamily: OBJ.typed, color: OBJ.red, border: `${c ? 2 : 3}px solid ${OBJ.red}`, borderRadius: 4, fontSize: c ? 14 : 21, lineHeight: 1.25, padding: c ? "0 4px" : "1px 8px", opacity: 0.88 }}>
          PENDING
        </span>
      </div>
    </Sheet>
  );
}

/* ── the clean product ─────────────────────────────────────── */

export const STEPS = [
  { name: "Request", sub: "One form, one owner, drawing attached" },
  { name: "Purchase order", sub: "Maker raises, checker approves" },
  { name: "Material issue", sub: "Issued against the BOM" },
  { name: "Gate outward", sub: "Scanned and signed before it leaves" },
  { name: "Inward receipt", sub: "Every piece counted" },
  { name: "Closure", sub: "Every quantity reconciled" },
];

const ICONS = [
  "M5 3h7l4 4v10H5zM12 3v4h4M8 11h5M8 14h5",
  "M4 4h12v12H4zM4 8h12M9 8v8",
  "M10 3l6 3.2v7.6L10 17l-6-3.2V6.2zM4 6.2l6 3.3 6-3.3M10 9.5V17",
  "M2 5h9v9H2zM11 8h4l3 3v3h-7M6 16a1.6 1.6 0 100-3.2A1.6 1.6 0 006 16zM14.5 16a1.6 1.6 0 100-3.2 1.6 1.6 0 000 3.2z",
  "M10 3v8M6.5 8L10 11.5 13.5 8M3 12v5h14v-5",
  "M4 10.5l4 4 8-9",
];

export const Tick = ({ s = 10, w = 1.9 }: { s?: number; w?: number }) => (
  <svg width={s} height={s} viewBox="0 0 10 10" fill="none" stroke={OBJ.ink} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M1.8 5.3l2.2 2.2 4.3-5" />
  </svg>
);

type Fit = { g: Geo };
/** the smallest type on the cards */
const small = (g: Geo) => 14 * g.z;

function Chip({ g, children, bg }: Fit & { children: ReactNode; bg: string }) {
  const { phone, z } = g;
  return (
    <span className="inline-flex items-center whitespace-nowrap font-medium" style={{ background: bg, color: OBJ.ink, borderRadius: phone ? 5 : 7 * z, fontSize: small(g), lineHeight: 1.5, padding: phone ? "2px 7px" : `${3 * z}px ${9 * z}px`, gap: phone ? 4 : 5 * z }}>
      <Tick s={10 * z} /> {children}
    </span>
  );
}

/** a box or a bar that nobody has filled in */
const NOT_YET = "#DDD7C9";

function StepVisual({ k, g, blank }: Fit & { k: number; blank?: boolean }) {
  const { tints, split, dim } = OBJ.ui;
  const { phone, z } = g;
  if (k === 0) return <Chip g={g} bg={tints[0]}>Raised</Chip>;
  if (k === 1)
    return (
      <span className="flex" style={{ gap: 5 * z }}>
        <Chip g={g} bg={tints[1]}>{g.W < 560 ? "Approved" : "Maker"}</Chip>
        {g.W >= 560 && <Chip g={g} bg={tints[1]}>Checker</Chip>}
      </span>
    );
  if (k === 2) {
    const box = phone ? 18 : 23 * z;
    return (
      <span className="flex items-center" style={{ gap: phone ? 3 : 4 * z }}>
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className="grid place-items-center" style={{ width: box, height: box, borderRadius: box / 4, background: blank ? NOT_YET : tints[2], transition: `background-color .25s ${i * 0.07}s` }}>
            <span style={{ opacity: blank ? 0 : 1, transition: `opacity .25s ${i * 0.07}s` }}><Tick s={box * 0.48} /></span>
          </span>
        ))}
      </span>
    );
  }
  if (k === 3) return <span className="block" style={{ width: phone ? 78 : 104 * z, height: phone ? 20 : 26 * z, background: BARS(OBJ.ink) }} />;
  if (k === 4)
    return (
      <span className="block" style={{ width: phone ? 81 : 158 * z }}>
        <span className="flex overflow-hidden" style={{ height: 11 * z, borderRadius: 3, gap: 2 }}>
          {[6, 2, 1.4].map((f, i) => (
            <i key={i} style={{ flex: f, background: blank ? NOT_YET : split[i], transition: `background-color .25s ${i * 0.1}s` }} />
          ))}
        </span>
        {!phone && (
          <span className="flex justify-between" style={{ marginTop: 3 * z, fontSize: small(g), lineHeight: 1.2, color: dim }}>
            <span>Used</span>
            <span>Returned</span>
            <span>Scrap</span>
          </span>
        )}
      </span>
    );
  return null;
}

/** `note` stands in for the usual line under the step's name; `mark` is what the closing box says; `blank` empties its boxes */
export function StepCard({ k, g, note, blank, mark = "tick" }: Fit & { k: number; note?: string; blank?: boolean; mark?: "tick" | "cross" | "empty" }) {
  const s = STEPS[k];
  const u = OBJ.ui;
  const { compact: c, phone, z } = g;
  const last = k === 5;
  const tile = Math.min(phone ? 28 : 38 * z, g.rows[k].h - 8);
  return (
    <div
      className="absolute inset-0 flex items-center font-sans"
      style={{
        gap: phone ? 9 : 13 * z,
        padding: phone ? "0 9px 0 6px" : `0 ${14 * z}px 0 ${8 * z}px`,
        borderRadius: c ? 9 : 12 * z,
        background: last ? u.dark : u.card,
        color: last ? u.onDark : u.text,
        boxShadow: "0 0 0 1px rgba(60,48,30,.07), 0 2px 4px rgba(60,48,30,.09)",
      }}
    >
      <span className="grid shrink-0 place-items-center" style={{ width: tile, height: tile, borderRadius: tile * 0.22, background: u.tints[k] }}>
        <svg width={tile * 0.58} height={tile * 0.58} viewBox="0 0 20 20" fill="none" stroke={OBJ.ink} strokeWidth={last ? 2.2 : 1.5} strokeLinejoin="round" strokeLinecap="round" aria-hidden>
          {last && mark !== "tick" ? mark === "cross" && <path d="M5 5l10 10M15 5L5 15" stroke={OBJ.red} strokeWidth={2.8} /> : <path d={ICONS[k]} />}
        </svg>
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold" style={{ fontSize: 16 * z, lineHeight: 1.2, letterSpacing: "-.01em" }}>{s.name}</span>
        {!phone && g.rows[k].h >= 38 && (
          <span className="block truncate" style={{ fontSize: small(g), lineHeight: 1.3, color: last ? u.onDarkDim : u.dim }}>{note ?? s.sub}</span>
        )}
      </span>
      <span className="flex shrink-0 items-center"><StepVisual k={k} g={g} blank={blank} /></span>
    </div>
  );
}
