import { along } from "./LabArtery";

/*
 * What the body wears, and the few lines that are cut by hand over its picture. Strings of SVG in body units, where the
 * figure is 352 wide and 532 tall. Nothing in them comes from outside this file.
 */

const EDGE = "#0d1140", GEL = "#e9ddc6", STEEL = "#dfe3ec", DARK = "#1d2350", GOLD = "#dcab4a";
const BRAIN = "#62b2f4", HEART = "#f0608f", SKIN = "#4fc68f", PRESSURE = "#f2854f";
const n = (v: number) => +v.toFixed(2);

const P = (d: string, fill = "none", stroke = "none", width = 0.7, more = "") => `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}" ${more}/>`;
const Box = (x: number, y: number, w: number, h: number, fill = "none", stroke = EDGE, width = 0.7, r = 0) =>
  `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" rx="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`;
const Ring = (x: number, y: number, r: number, fill = "none", stroke = EDGE, width = 0.7, more = "") =>
  `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${fill}" stroke="${stroke}" stroke-width="${width}" ${more}/>`;
const at = (x: number, y: number, inside: string, turn = 0) => `<g transform="translate(${x} ${y})${turn ? ` rotate(${turn})` : ""}">${inside}</g>`;
const times = (count: number, f: (i: number) => string) => Array.from({ length: count }, (_, i) => f(i)).join("");

/*
 * Everything worn is cut the way the bones are: no line runs round it at one weight. A form is a flat colour over its own
 * dark, which shows at the lower right, and its roundness is hatching that closes up towards the edge turned from the light.
 */
const form = (d: string, fill: string, drop = 0.9) =>
  P(d, EDGE, "none", 0, `transform="translate(${n(drop * 0.8)} ${drop})"`) + P(d, fill, EDGE, 0.3);
/** Hatching on the far side of a disc: short chords, closer and closer to the rim. */
const turnAway = (x: number, y: number, r: number, width = 0.42, colour = "#2b2547") =>
  P(times(Math.max(4, Math.round(r * 1.1)), (i) => {
    const count = Math.max(4, Math.round(r * 1.1)), t = r * (0.28 + 0.66 * (1 - (1 - (i + 0.5) / count) ** 1.5)), h = Math.sqrt(r * r - t * t) * 0.93, q = Math.SQRT1_2;
    return `M${n(x + q * t + q * h)} ${n(y + q * t - q * h)}L${n(x + q * t - q * h)} ${n(y + q * t + q * h)}`;
  }), "none", colour, width);
const disc = (x: number, y: number, r: number, fill: string, drop = 0.9) =>
  Ring(x + drop * 0.8, y + drop, r, EDGE, "none") + Ring(x, y, r, fill, EDGE, 0.25) + turnAway(x, y, r) +
  P(`M${n(x - r * 0.84)} ${n(y + r * 0.1)}A${n(r * 0.85)} ${n(r * 0.85)} 0 0 1 ${n(x + r * 0.1)} ${n(y - r * 0.84)}`, "none", "#fff", Math.min(0.7, r * 0.12), 'opacity=".9" stroke-linecap="round"');
/** Strokes along a round limb, side by side as they are on its surface: they crowd together towards its edges. */
const round = (w: number, from: number, to: number, step: number, y: (x: number) => [number, number]) =>
  times(Math.floor((to - from) / step) + 1, (i) => { const x = w * Math.sin(((from + i * step) * Math.PI) / 180), [a, b] = y(x); return `M${n(x)} ${n(a)}V${n(b)}`; });
const lead = (d: string, colour: string) => P(d, "none", EDGE, 2.6) + P(d, "none", colour, 1.1);

/** Scalp contact from the side: a lens of gel, and the metal snap its lead is pressed on to. */
const cup = (x: number, y: number, turn: number) =>
  at(x, y,
    form("M-5.3 1.7C-4.6 -.9 4.6 -.9 5.3 1.7C4 3.5 -4 3.5 -5.3 1.7Z", GEL, 0.8) +
    P("M1 .1V3M2 .2V2.9M2.9 .5V2.7M3.7 .8V2.5M4.4 1.1V2.2", "none", "#2b2547", 0.35) +
    form("M-2.5 .2L-2 -2.6C-1.6 -3.9 1.6 -3.9 2 -2.6L2.5 .2Z", STEEL, 0.5) + P("M.5 -3.2V0M1.1 -3V.1M1.7 -2.5V.1", "none", "#2b2547", 0.35) +
    Ring(0, -3.5, 1, BRAIN, EDGE, 0.3), turn);

/** Chest contact: a gel disc with its peeling tab, a metal snap, and the lead's own clasp on it. `way` is where the lead goes. */
function pad(x: number, y: number, way: number) {
  const r = 8, a = (way * Math.PI) / 180;
  return at(x, y, form("M-7.4 -3.4C-9.6 -5.8 -9.8 -8 -8.4 -9C-7 -10 -4.8 -9.4 -3 -7.6Z", GEL, 0.7)) + disc(x, y, r, GEL, 1.3) +
    at(x, y, P("M0 0H7.6", "none", EDGE, 3.4) + P("M0 0H7.4", "none", HEART, 2.2) + P("M1 -.6H7.2", "none", "#fff", 0.4, 'opacity=".6"'), n((a * 180) / Math.PI)) +
    disc(x, y, 3.5, STEEL, 0.7) + Ring(x - 0.2, y - 0.2, 1.1, "#f8f9fc", "none");
}

/** The cuff: cloth round an arm, swollen where its air bag fills, its end lapped over and its arrow on the artery. */
function cuff() {
  const w = 22.6, sag = 3.6;
  const row = (y: number, q = w) => `M${-q} ${n(y)}A${q} ${sag} 0 0 0 ${q} ${n(y)}`;
  const shape = `M${-w} -25A${w} ${sag} 0 0 0 ${w} -25C${w + 2.6} -16 ${w + 2.4} 10 ${w + 0.4} 20A${w + 0.4} ${sag} 0 0 1 ${-w - 0.4} 20C${-w - 2.4} 10 ${-w - 2.6} -16 ${-w} -25Z`;
  const dip = (x: number) => sag * Math.sqrt(Math.max(0, 1 - (x / (w + 1)) ** 2));
  const full = (x: number): [number, number] => [-25 + dip(x), 20 + dip(x)];
  const STUB = "M12 -22C12.4 -30 14.6 -37 18.4 -43.4";
  return `<clipPath id="lab-cuff"><path d="${shape}"/></clipPath>` + at(46, 250,
    // The air tube leaves through a brass elbow, and goes on behind the chest.
    P(STUB, "none", EDGE, 6.6) + P(STUB, "none", "#8f3f22", 5) + P(STUB, "none", PRESSURE, 3.4, 'transform="translate(-.4 -.2)"') + P(STUB, "none", "#ffd3b8", 0.9, 'transform="translate(-1.3 -.4)"') +
    form(shape, "#cb7652", 1.6) +
    `<g clip-path="url(#lab-cuff)">` +
      P(times(23, (i) => row(-26.6 + i * 2.1, w + 2.4)), "none", "#7a2c16", 0.45, 'opacity=".8"') + P(times(23, (i) => row(-27.3 + i * 2.1, w + 2.4)), "none", "#f2b191", 0.35, 'opacity=".75"') +
      P(round(w + 2, -84, 84, 7, full), "none", "#7a2c16", 0.3, 'opacity=".55"') +
      // The side turned from the light, and the nearer edge where the arm curves away.
      P(round(w + 2, 24, 87, 4.5, full), "none", "#35101a", 0.55) + P(round(w + 2, 50, 87, 4, full), "none", "#1d0a22", 0.6) + P(round(w + 2, -86, -62, 5, full), "none", "#35101a", 0.45) +
      // The air bag swells the cloth towards the light.
      P("M-13.5 -14C-15 -6 -14.8 5 -13.2 13M-12.2 -11C-13.4 -5 -13.2 3 -12 9", "none", "#ffe0cc", 0.5, 'opacity=".6" stroke-linecap="round"') +
      // The lapped end: its edge, its shadow on the turn beneath, one row of stitches.
      P("M12.6 -24C13.8 -10 13.8 8 12.8 26", "none", "#1d0a22", 1) + P(times(21, (i) => `M${n(13 + Math.sin(i * 0.15) * 0.8)} ${n(-22 + i * 2.1)}l2.8 .8`), "none", "#1d0a22", 0.5) +
      P("M10.9 -23.6C12 -10 12 8 11.1 24", "none", "#f9e4d2", 0.55, 'stroke-dasharray="1.9 1.3"') +
      P(row(-23.2, w + 1) + row(18.2, w + 2), "none", "#6a2412", 0.8) +
    "</g>" +
    P("M4.7 10.6V18.8M2.7 16.2L4.7 19L6.7 16.2", "none", "#fff4e2", 0.9, 'stroke-linecap="round" stroke-linejoin="round"') +
    form("M9 -23.4L9.6 -26.6C11.4 -27.6 13.6 -27.6 15.2 -26.8L15.6 -23.6C13.6 -22.6 11 -22.4 9 -23.4Z", GOLD, 0.6) + P("M10.2 -25.8C11.6 -26.5 13 -26.5 14 -26.2", "none", "#fff3cf", 0.6) + P("M13.4 -26.6V-23M14.3 -26.6V-23.2", "none", "#5e4212", 0.4), 15);
}

/** The wristband: a strap that narrows as it goes round the wrist, and a plain housing that the palm's leads run into. */
function band() {
  const w = 14.6, edge = (x: number): [number, number] => { const q = Math.sqrt(Math.max(0, 1 - (x / w) ** 2)); return [-4 - 1 * q + 1.6 * q, 4 + 1.2 * q + 1.6 * q]; };
  const strap = `M${-w} -4C${-w + 3} -3 -6 -3.4 0 -3.4S${w - 3} -3 ${w} -4L${w} 4C${w - 3} 6.4 6 6.9 0 6.9S${-w + 3} 6.4 ${-w} 4Z`;
  return at(290.5, 427,
    form(strap, "#3d8a68", 1.2) + P(round(w, -86, 86, 6, edge), "none", "#103a33", 0.45) + P(round(w, 44, 88, 4, edge), "none", EDGE, 0.5) +
    P(`M${-w + 0.6} -2.9C-9 -1.9 9 -1.9 ${w - 0.6} -2.9`, "none", "#b9f0d6", 0.45, 'opacity=".8"') +
    form("M-6.9 -2.6C-6.9 -6.4 -4.4 -7.6 0 -7.6S6.9 -6.4 6.9 -2.6V4C6.9 7.9 4.4 9.2 0 9.2S-6.9 7.9 -6.9 4Z", "#e6e1d6", 1.2) +
    P("M6.2 -3.6V5M5.4 -5V6.6M4.5 -5.8V7.6M3.5 -6.4V8.2M2.3 -3V8.6M1 1.6V8.8M-.4 5V8.9M-1.9 7V8.8", "none", "#4a4562", 0.42) +
    P("M-6 3.4V-2.6C-6 -5.4 -4 -6.7 0 -6.7", "none", "#fff", 0.7, 'stroke-linecap="round"') + P("M-4.4 9.9V7.8M-.9 10.4V8.6", "none", SKIN, 1.6), -26);
}
const palm = (x: number, y: number) => disc(x, y, 3.5, GEL, 0.9) + disc(x, y, 1.7, SKIN, 0.4);

/** The finger clip from the side: two sprung jaws on a pin, the fingertip between them, lamps in one and the sensor in the other. */
const clip = () => {
  const near = "M-5.2 -12C-8 -11.8 -9.8 -8.4 -9.9 -3.4L-9.6 7.4C-9.6 11 -9.2 13.6 -8 15.4L-4 14.6C-3.4 12 -3.8 9.4 -4.3 7L-4.6 -2.4C-4.6 -6 -4.6 -9.4 -5.2 -12Z";
  const far = "M6.2 -12C9 -11.8 10.8 -8.4 10.9 -3.4L10.6 7.4C10.6 11 10.2 13.6 9 15.4L5 14.6C4.4 12 4.8 9.4 5.3 7L5.6 -2.4C5.6 -6 5.6 -9.4 6.2 -12Z";
  return at(305, 513,
    // Light goes through the fingertip, from the lamps to the sensor.
    P("M-3.4 -5.4L5.4 -3.8", "none", "#ff5a66", 0.6, 'stroke-dasharray="1.3 1"') + P("M-3.4 -1.2L5.4 -2.8", "none", "#c0384c", 0.6, 'stroke-dasharray="1.3 1"') +
    form(near, "#d9bc80") + form(far, "#c9a968") +
    P("M-9 -4C-8.9 -7.6 -7.8 -10 -6.2 -11M-9 -2.4L-8.8 7M6.7 -10.8C6.3 -9 6.4 -6.6 6.4 -3.6", "none", "#fff3d2", 0.6) +
    P("M-6.4 -10.6C-5.8 -4 -5.8 2 -5.6 7.6L-5.2 14M-7 -9.6C-6.6 -3 -6.6 3 -6.3 8L-6 14.2M-7.6 1.6L-7 14.4M8.2 -10.2C9 -4 8.8 3 8.4 8L7.2 14.6M9 -9C9.7 -4 9.5 3 9.1 8L8 14.8M9.7 -7C10.2 -3 10.1 3 9.8 7.4L8.7 14.8M7.4 3L6.4 14.6", "none", "#5e4212", 0.42) +
    // Soft linings, and what is set in them.
    P("M-4.7 -9V5.6M5.7 -9V5.6", "none", DARK, 1.3) +
    Ring(-4.5, -5.6, 1.5, "#ff4452", EDGE, 0.3) + Ring(-4.9, -6.1, 0.45, "#fff") + Ring(-4.5, -1, 1.5, "#8c1730", EDGE, 0.3) +
    Box(4.7, -5.4, 1.9, 4.6, "#c7cffb", EDGE, 0.35, 0.4) +
    // The hinge: a steel bar between the jaws, on a small dark pin.
    form("M-4.5 8.7L5.5 8.7L5.3 12.1L-4.3 12.1Z", STEEL, 0.9) + P("M-4 9.3H5", "none", "#fff", 0.5) + P("M-3.9 11.4H5M-2.6 10.7H5M1.9 10H5", "none", "#4a4562", 0.4) +
    Ring(0.5, 10.4, 0.8, DARK, "none"), -1);
};

const CUPS: [number, number, number][] = [[112, 32, -52], [134, 17.4, -20], [156, 14, 2], [177, 22, 30], [190, 39, 62]];
const TO_CUPS = ["M108 27.5C110 12 138 3.5 168 3.5C198 3.5 216 16 227 29", "M132 12.5C146 6.5 196 5.5 227 30.4", "M156 8.5C176 7.5 206 12 227 32", "M180 18C194 15 212 22 227 33.5", "M195 37C206 32 216 33 227 35"];
/** The reference contact on the bone behind the ear. Its lead joins the others at the first cup. */
const REFERENCE = "M111.5 84C101 72 97.5 50 103 35C104.5 31 106 29 108 27.5";

export interface Worn {
  /** When it settles on, s into the arrival: head to finger. */
  when: number;
  /** A box round it, in body units. */
  box: [x: number, y: number, w: number, h: number];
  svg: string;
}
const worn = (when: number, x: number, y: number, r: number, svg: string): Worn => ({ when, box: [x - r, y - r, 2 * r, 2 * r], svg });
const CHEST: [number, number, number][] = [[101, 188, 94], [190, 188, 72], [196, 306, -26]];
export const SENSORS: Worn[] = [
  worn(0.6, 112, 85.5, 6, disc(112.2, 85.4, 3.5, GOLD, 0.8) + Ring(111.9, 85, 1.3, BRAIN, EDGE, 0.3)),
  ...CUPS.map(([x, y, turn], i) => worn(0.64 + i * 0.04, x, y, 8, cup(x, y, turn))),
  ...CHEST.map(([x, y, way], i) => worn(0.84 + i * 0.05, x, y, 12, pad(x, y, way))),
  worn(0.97, 217, 262.5, 8, at(216, 262, P("M-4 -4H5L9 -2V3L5 5H-4Z", DARK, EDGE, 0.8) + P("M-3 -2.8H4.6M-3 -1H6", "none", "#aab2de", 0.5))),
  worn(0.9, 48, 244, 42, cuff()),
  worn(1, 290.5, 427, 19, band()),
  worn(1.04, 300, 455, 6, palm(300, 455)),
  worn(1.06, 274, 462, 6, palm(274, 462)),
  worn(1.1, 305, 515, 18, clip()),
];
/** Leads that lie on the body, by row. */
export const LEADS: [row: number, svg: string][] = [
  [0, [REFERENCE, ...TO_CUPS].map((d) => lead(d, BRAIN)).join("")],
  [2, ["M101 188C96 226 108 268 136 281C164 292 196 284 216 262", "M190 188C198 210 200 240 216 262", "M196 306C208 300 208 280 216 262"].map((d) => lead(d, HEART)).join("")],
  [3, ["M296 452C288 446 286 440 288 434", "M275 460C276 448 280 442 284 436"].map((d) => lead(d, SKIN)).join("")],
];
/** Where the air tube goes on behind the chest and the neck: two dashed lines, the draughtsman's sign for what is hidden. */
export const HIDDEN_TUBE = (() => {
  const p = along("M74.2 212.6C80 193 86 173 101 161C120 147 168 164 195 153.9");
  const side = (by: number) => "M" + p.map(([x, y], i) => {
    const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return `${n(x - ((b[1] - a[1]) / l) * by)} ${n(y + ((b[0] - a[0]) / l) * by)}`;
  }).join("L");
  return side(-2) + side(2);
})();
/** The edge of the shoulder, which the tube comes out from behind. */
export const SHOULDER = [[150, 60], [166, 128], [165.5, 139], [170, 144.5], [180, 149.6], [190, 153], [200, 156], [210, 159], [217, 160.6], [229, 161], [240, 167], [250, 180]];

/** The brain's window in the skull, in plate units. */
export const VAULT = "M888 120C894 111 887 95 880 84C873 73 862 61 848 54C834 47 812 44 794 44C776 44 756 47 742 54C728 61 716 72 708 84C700 96 697 111 696 124C695 137 695 154 700 164C705 174 714 180 724 182C734 184 748 183 760 176C772 169 782 148 796 142C810 136 829 142 844 138C859 134 882 129 888 120Z";
/** The cut edge of the skull round it: bone, and never the same thickness twice. */
export const CUT_BONE = (() => {
  const p = along(VAULT.replace("Z", ""));
  const mid = p.reduce(([a, b], [x, y]) => [a + x / p.length, b + y / p.length], [0, 0]);
  const outer = p.map(([x, y], i) => {
    const a = p[(i + p.length - 1) % p.length], b = p[(i + 1) % p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    let [nx, ny] = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
    // Outward, judged from a point that every part of the edge can see.
    if (nx * (x - mid[0]) + ny * (y - mid[1] + 20) < 0) [nx, ny] = [-nx, -ny];
    const thick = 4.6 + 1.9 * Math.sin(i * 0.46 + 1) + 1.1 * Math.sin(i * 1.7);
    return `${n(x + nx * thick)} ${n(y + ny * thick)}`;
  });
  return P(`M${outer.join("L")}Z${VAULT}`, "#fff4e2", EDGE, 1.6, 'fill-rule="evenodd" stroke-linejoin="round"');
})();

/** Light along the shadowed front of the skull, brow to chin, so that it stays whole. */
export const SKULL_EDGE = P(
  "M176.5 31C181.5 36 184.2 44 184.6 52C185 58 185.9 62 186 67C186.1 73 185.2 76 184.6 80C184 84 184 87 182.6 89.2C180 91.4 175.4 91 173.2 94C171.4 97 171.4 103 170.6 108C170.4 112 172.8 115.4 172 118.6",
  "none", "#fffaee", 0.8, 'opacity=".7" stroke-dasharray="9 1.5 4 1.2 13 1.8" stroke-linecap="round"'
);

/** The diaphragm: one fine double line, a little higher on the left of the picture. */
const DIAPHRAGM = "M626 756C630 694 662 660 714 655C748 652 768 666 790 670C812 666 838 659 868 663C914 670 944 702 950 756";
export const BREATH_LINE = P(DIAPHRAGM, "none", "#f7f2e6", 9.2) + P(DIAPHRAGM, "none", "#222768", 4.8);

/** Sweat on the palm and two finger pads, in the dark between the bones: few drops, large enough to be seen. Three waves. */
export const SWEAT = [
  [290, 466, 2.5], [302, 465.5, 2.6], [312.6, 466, 2.4], [279.8, 471, 2.2], [289.6, 476.4, 2.2], [302, 477, 2.3], [290.2, 453, 2.1], [286.9, 511, 1.9], [332.4, 482, 2.2],
].reduce((w, [x, y, r], i) => {
  // A drop: clear, lit at the top, dark along its lower rim.
  w[i % 3] += Ring(x, y, r + 0.35, EDGE, "none", 0, 'opacity=".7"') + Ring(x, y, r, "#bdf5e2", "none", 0, 'opacity=".85"') +
    P(`M${n(x + r * 0.85)} ${n(y - r * 0.15)}A${n(r * 0.86)} ${n(r * 0.86)} 0 0 1 ${n(x - r * 0.6)} ${n(y + r * 0.66)}`, "none", "#0c4a45", 0.7) +
    P(`M${n(x - r * 0.62)} ${n(y + r * 0.1)}A${n(r * 0.66)} ${n(r * 0.66)} 0 0 1 ${n(x + r * 0.2)} ${n(y - r * 0.6)}`, "none", "#fff", 0.95, 'stroke-linecap="round"');
  return w;
}, ["", "", ""]);

/** Middle of each sensor, for the mouse. */
export const TOUCH: [row: number, x: number, y: number][] = [[0, 126, 24], [0, 174, 22], [1, 48, 250], [2, 101, 188], [2, 190, 188], [2, 198, 306], [3, 290, 430], [4, 306, 512]];
