import { useEffect, useRef } from "react";
import { useCanvas } from "../../ui/Cloth";
import { FOUR, diamond, fit, rng, weave } from "../../ui/weave";

const STEPS = ["Request", "Purchase order", "Material issue", "Gate outward", "Inward receipt", "Closure"];
const TONES = ["--violet", "--sky", "--emerald", "--amber"].map((v) => `rgb(var(${v}))`);
const THREADS = 12;
const DROP_ORDER = [5, 8, 2, 10, 0, 7, 3, 11, 1, 9, 4, 6];

function layout(W: number) {
  const tall = W < 700;
  const a0 = 70;
  const ext = tall ? 20 : 70;
  const a1 = (tall ? 660 : W) - ext;
  const step = (a1 - a0) / 5;
  const rowA = tall ? W * 0.17 : 98;
  const rowB = tall ? W * 0.81 : 302;
  const band = tall ? 74 : 92;
  return { tall, a0, ext, a1, step, rowA, rowB, band, top: tall ? 18 : 0 };
}

/** The "after" cloth, on a canvas that lies under the whole svg at the same scale. */
function drawCloth(canvas: HTMLCanvasElement) {
  const { ctx, width } = fit(canvas);
  if (!ctx) return;
  const { tall, a0, ext, a1, step, rowB, band, top } = layout(width);
  if (tall) {
    const box = { x: rowB - band / 2, y: a0 - ext + 50 + top, w: band, h: a1 - a0 + ext * 2 };
    const q = step / 2.6;
    weave(ctx, box, 2.6, (a, b) => diamond(a, b, band / 2.6, q, FOUR[Math.floor(b / q) % 4]), FOUR, 3, 0.7);
  } else {
    const box = { x: 0, y: rowB - band / 2 + top, w: width, h: band };
    const shift = (step - a0) / 2.8;
    const p = step / 2 / 2.8;
    weave(ctx, box, 2.8, (a, b, _c, R) => diamond(a + shift, b, p, R, FOUR[Math.floor((a + shift) / p) % 4]), FOUR, 3, 0.7);
  }
}

/** Before: threads drop at every hand-off and knot at closure. After: one stitched cloth. */
function render(W: number) {
  const { tall, a0, ext, a1, step, rowA, rowB, band, top } = layout(W);
  const H = tall ? 760 : 392;
  const random = rng(9);
  const gap = tall ? 5.4 : 7.2;
  const tone = (i: number) => TONES[Math.floor(i / 3) % 4];

  const at = (u: number, w: number): [number, number] => (tall ? [w, u + 50] : [u, w]);
  const P = (u: number, w: number) => at(u, w).map((n) => n.toFixed(1)).join(" ");
  let s = "";
  for (let i = 0; i < THREADS; i++) {
    const o = (i - (THREADS - 1) / 2) * gap;
    const stop = Math.floor(DROP_ORDER.indexOf(i) / 2);
    const end = stop >= 5 ? a1 : a0 + step * (stop + 0.5);
    let d = `M${P(a0 - ext, rowA + o)} L${P(stop >= 5 ? a1 - 22 : Math.max(a0, end - step * 0.3), rowA + o)}`;
    if (stop < 5) {
      const drop = (tall ? 26 : 46) + random() * (tall ? 18 : 30);
      const side = tall && i < 6 ? -1 : 1;
      d += ` C${P(end, rowA + o)} ${P(end + step * 0.12, rowA + o + side * drop * 0.4)} ${P(end + step * (0.05 + random() * 0.14), rowA + o + side * drop)}`;
    }
    s += `<path d="${d}" fill="none" stroke="${tone(i)}" stroke-width="${tall ? 4 : 5}" stroke-linecap="round"/>`;
  }

  STEPS.forEach((label, i) => {
    const u = a0 + step * i;
    const [q, z] = at(u, rowA);
    if (i === 5) {
      s += `<circle cx="${q}" cy="${z}" r="30" fill="rgb(var(--surface))"/>`;
      for (let k = 0; k < 7; k++)
        s += `<ellipse cx="${q}" cy="${z}" rx="${30 - (k % 3) * 3}" ry="${11 + k}" transform="rotate(${k * 26} ${q} ${z})" fill="none" stroke="${tone(k * 2)}" stroke-width="3.2"/>`;
    } else {
      const h = (THREADS * gap) / 2 + 7;
      s += tall
        ? `<rect x="${q - h}" y="${z - 1.5}" width="${2 * h}" height="3" fill="rgb(var(--ink))"/>`
        : `<rect x="${q - 1.5}" y="${z - h}" width="3" height="${2 * h}" fill="rgb(var(--ink))"/>`;
    }
    const [bq, bz] = at(u, rowB);
    const h = band / 2 + 5;
    s += tall
      ? `<rect x="${bq - h}" y="${bz - 7.5}" width="${2 * h}" height="15" fill="rgb(var(--primary))"/>`
      : `<rect x="${bq - 7.5}" y="${bz - h}" width="15" height="${2 * h}" fill="rgb(var(--primary))"/>`;
    for (let k = 0; k < 5; k++) {
      const o = (k - 2) * ((2 * h) / 5.4);
      const X = tall ? bq + o : bq;
      const Z = tall ? bz : bz + o;
      s += `<path d="M${X - 4} ${Z - 4} l8 8 m0 -8 l-8 8" stroke="#1b2160" stroke-width="2"/>`;
    }
    if (tall) {
      const words = label.split(" ");
      words.forEach((w, k) => {
        s += `<text x="${W * 0.485}" y="${at(u, 0)[1] + 6 + (k - (words.length - 1) / 2) * 20}" text-anchor="middle" fill="rgb(var(--ink))">${w}</text>`;
      });
    } else s += `<text x="${Math.min(u, W - 34)}" y="226" text-anchor="middle" fill="rgb(var(--ink))">${label}</text>`;
  });

  const bold = 'fill="rgb(var(--ink))" font-weight="700"';
  const soft = `fill="rgb(var(--ink-dim))" font-size="${tall ? Math.min(17, W * 0.05) : 17}"`;
  s += tall
    ? `<text x="0" y="0" ${bold}>Before</text><text x="${W}" y="0" text-anchor="end" ${bold}>After</text><text x="0" y="22" ${soft}>matched at the end</text><text x="${W}" y="22" text-anchor="end" ${soft}>matched at every step</text>`
    : `<text x="0" y="22"><tspan ${bold}>Before.</tspan><tspan ${soft}> Six steps, and the quantities only have to agree at the end.</tspan></text><text x="0" y="${H - 4}"><tspan ${bold}>After.</tspan><tspan ${soft}> Issued, consumed, returned and scrap are reconciled against the bill of materials.</tspan></text>`;
  return `<svg viewBox="0 ${-top} ${W} ${H}" width="100%" style="display:block;position:relative;overflow:visible" font-family="Mukta,sans-serif" font-size="17" font-weight="500">${s}</svg>`;
}

export function LntFlow() {
  const ref = useRef<HTMLDivElement>(null);
  const cloth = useCanvas(drawCloth);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let width = 0;
    const ro = new ResizeObserver(() => {
      if (!el.clientWidth || el.clientWidth === width) return;
      width = el.clientWidth;
      el.innerHTML = render(width);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div
      role="img"
      aria-label="Before: six steps from request to closure, with quantities only matched at the end. After: issued, consumed, returned and scrap quantities are matched at every step against the bill of materials."
      className="relative"
    >
      <canvas ref={cloth} className="absolute inset-0 h-full w-full" />
      <div ref={ref} className="min-h-[392px]" />
    </div>
  );
}
