import { CAPACITY, CARD, CARDS, CROWD, usedBy, type CardId } from "./SprintGameData";

const clamp = (lo: number, n: number, hi: number) => Math.max(lo, Math.min(hi, n));

/** Two rows, each brick near the person who asked for it. The cups take the last place. */
const WIDE_ROWS: CardId[][] = [["ceo", "undo", "checkout"], ["sales", "ai", "logo", "debt"]];

/** The darker foot of a brick, px. */
export const LIP = 5;

/** The board, in px, worked out from the box it is given. */
export function measure(W: number, H: number) {
  const wide = W >= 680;
  const depth = wide ? 7 : 5;
  const stud = depth;
  const pad = wide ? 18 : 8;

  let u: number, bh: number, castTop: number, castH: number, rowsTop: number, pitch: number;
  let countTop: number, tray, bench, sign, words, button, card, mug, phoneTop: number, phoneFoot: number;

  if (wide) {
    const signW = W >= 780 ? 220 : 196;
    u = Math.min(68, Math.floor((W - 60 - signW) / CAPACITY));
    bh = clamp(44, Math.round(H * 0.12 - 19), 64);
    castTop = 70;
    // In a low window the people are what is small, so they get what the table can spare.
    castH = Math.round(Math.min(W * 0.24, H - (H < 560 ? 270 : 280) - 3 * bh));
    const tableTop = castTop + castH;
    rowsTop = tableTop + 23;
    pitch = bh + 15;
    const footTop = H - 72;
    const trayH = bh + 28;
    tray = { x: pad, y: footTop - 12 - trayH, w: u * CAPACITY + 8, h: trayH };
    countTop = tray.y - 24;
    bench = { x: pad, y: footTop, w: tray.w, h: 48, rows: 1, rail: 14, scale: 1, up: 15, sink: 10 };
    sign = { x: W - pad - signW, y: tray.y - 34, w: signW, h: trayH + 34, size: H < 560 || signW < 220 ? 64 : 72 };
    words = null;
    button = { x: sign.x, y: footTop, w: signW, h: 46 };
    card = { x: pad, y: tableTop + 18, w: W - pad * 2, h: sign.y - 14 - tableTop - 18 };
    mug = 76;
    phoneTop = 34;
    phoneFoot = tableTop + 12;
  } else {
    u = Math.min(68, Math.floor((W - 24) / CAPACITY));
    bh = clamp(34, Math.floor((H - 338 - Math.min(W * 0.25, 120)) / 4), 52);
    castTop = 76;
    castH = Math.round(clamp(60, H - 338 - 4 * bh, W * 0.25));
    const spare = Math.max(0, H - 338 - 4 * bh - castH);
    const tableTop = castTop + castH;
    rowsTop = tableTop + 22;
    pitch = bh + 13;
    countTop = rowsTop + pitch * 3 + 5;
    const trayW = u * CAPACITY + 8;
    tray = { x: Math.round((W - trayW) / 2), y: countTop + 22, w: trayW, h: bh + 18 };
    const benchY = tray.y + tray.h + 8 + Math.round(spare / 2);
    const signW = clamp(110, Math.round(W * 0.337), 180);
    bench = { x: pad, y: benchY, w: W - pad * 2 - 12 - signW, h: 62, rows: 2, rail: 8, scale: 0.88, up: 11, sink: 6 };
    sign = { x: W - pad - signW, y: benchY, w: signW, h: 62, size: 40 };
    words = { x: pad + 2, y: benchY + 64 };
    button = { x: pad, y: benchY + 88, w: W - pad * 2, h: 46 };
    card = { x: pad, y: tableTop + 14, w: W - pad * 2, h: countTop - 16 - tableTop - 14 };
    mug = u * 1.3;
    phoneTop = 42;
    phoneFoot = tableTop + 8;
  }

  const tableTop = castTop + castH;
  // The shop everybody is arguing about stands at the end of the table. The five share what is left of it.
  const phoneH = phoneFoot - phoneTop;
  const phone = { x: W - (wide ? 10 : 2) - phoneH / 2, y: phoneTop, w: phoneH / 2, h: phoneH };
  const castW = W - phone.w - (wide ? 26 : 4);
  const slot = castW / 5;
  /** One unit of the drawings of the people, in px. */
  const sc = wide ? Math.min(slot / 142, castH / 180) : Math.min(slot / 118, castH / 188);
  const full = bh + depth + stud;
  const home = {} as Record<CardId, { x: number; y: number; r: number }>;
  let mugX: number;
  if (wide) {
    mugX = W - 26 - mug;
    WIDE_ROWS.forEach((row, r) => {
      const left = r ? 34 : 26;
      const taken = row.reduce((n, id) => n + CARD[id].cost * u, 0) + (r ? mug : 0);
      const gap = (W - 26 - left - taken) / (row.length - 1 + r);
      let x = left;
      row.forEach((id) => {
        home[id] = { x: Math.round(x), y: rowsTop + r * pitch, r: CARD[id].home[2] };
        x += CARD[id].cost * u + gap;
      });
    });
  } else {
    mugX = tray.x + 6.62 * u;
    CARDS.forEach((c) => {
      home[c.id] = { x: tray.x + 4 + c.home[0] * u, y: rowsTop + c.home[1] * pitch, r: c.home[2] };
    });
  }

  // Where each user sits, and where they stand once the sprint has shipped. Both are the centre of the head.
  const perRow = CROWD / bench.rows;
  const step = (bench.w - 8) / perRow;
  const rowH = bench.h / bench.rows;
  const stand = (tray.w - 8) / CROWD;
  const crowd = Array.from({ length: CROWD }, (_, i) => {
    const row = Math.floor(i / perRow);
    const back = !wide && i % 2 === 0;
    return {
      row, back,
      x: bench.x + 4 + ((i % perRow) + 0.5) * step,
      y: bench.y + row * rowH + bench.up,
      toX: tray.x + 4 + (i + 0.5) * stand,
      toY: tray.y - 23 * bench.scale - (back ? 10 : 0),
    };
  });

  // Behind the tray's far edge, past the last user who can be standing there. A narrow board keeps clear of the flag.
  const fire = wide
    ? { left: tray.x + tray.w - 92, top: tray.y - 42, width: 84, height: 56 }
    : { left: tray.x + tray.w - 110, top: tray.y - 32, width: 60, height: 40 };

  const mugY = rowsTop + (wide ? 1.42 : 2.42) * pitch - mug / 2;
  // Four cups, one in the other, have to stand clear of the brick above them.
  const cupsY = mugY + mug * 1.02 - (wide && bh < 50 ? 7 : 0);
  const clear = cupsY - (rowsTop + full + (wide ? 7 : pitch + 3));
  return {
    W, H, fire, wide, u, bh, depth, stud, full, slot, sc, phone, castTop, castH, tableTop, countTop,
    /** Of a brick: its flat top between the studs and the front, and the front less the lip at its foot. */
    top: bh < 50 ? 4 : 7, front: bh + stud - (bh < 50 ? 4 : 7) - LIP,
    /** As high as a speech bubble may go. */
    bubble: { top: castTop - (wide ? 41 : 28) },
    bell: wide ? { x: slot * 1.5 - 57 * Math.max(0.8, sc / 0.911), y: tableTop + 6, s: (0.95 * sc) / 0.911 } : null,
    cups: { x: mugX + (34 * mug) / 76, y: cupsY, s: Math.min((mug / 76) * 1.02, clear / 74) },
    rowH, tray, bench, sign, words, button, card, home, crowd,
    mug: { x: mugX, y: mugY, size: mug },
    order: (wide ? WIDE_ROWS.flat() : CARDS.map((c) => c.id)) as CardId[],
  };
}
export type Layout = ReturnType<typeof measure>;

/** Where a brick lives right now: its place in the tray, or at home on the table. */
export function spotFor(id: CardId, sprint: CardId[], L: Layout) {
  const at = sprint.indexOf(id);
  return at < 0 ? L.home[id] : traySpot(usedBy(sprint.slice(0, at)), L);
}
export const traySpot = (stud: number, L: Layout) => ({
  x: L.tray.x + 5.5 + stud * L.u,
  y: L.tray.y + (L.tray.h - L.full) / 2 - 1,
  r: 0,
});
