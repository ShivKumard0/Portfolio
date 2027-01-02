/**
 * The fourteen people of <SelCarry />. Cut paper with a cloth print and one 1.6 px ink line, the same hand as the things in the drawers.
 * Pure functions that return the inside of an <svg>; every word in them is written here.
 * 0,0 is the middle of the counter's front edge, up is minus. A person is 80 wide and about 165 high.
 */
const DK = "#12164a";
const L = `stroke="${DK}" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"`;
/** Prints and shadows, once for everybody. */
export const DEFS = `<defs>
<linearGradient id="selp-shade" x1="0" x2="0" y1="0" y2="1"><stop offset=".25" stop-color="${DK}" stop-opacity="0"/><stop offset="1" stop-color="${DK}" stop-opacity=".42"/></linearGradient>
<linearGradient id="selp-light" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".26"/><stop offset=".4" stop-color="#fff" stop-opacity="0"/><stop offset=".75" stop-color="${DK}" stop-opacity="0"/><stop offset="1" stop-color="${DK}" stop-opacity=".22"/></linearGradient>
<radialGradient id="selp-face" cx=".34" cy=".36" r=".75"><stop offset="0" stop-color="#fff" stop-opacity=".24"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="${DK}" stop-opacity=".24"/></radialGradient>
<pattern id="selp-stripe" width="6" height="6" patternUnits="userSpaceOnUse"><path d="M1.5 0V6" stroke="#3f93e6" stroke-width="1.3" stroke-opacity=".75"/></pattern>
<pattern id="selp-check" width="8" height="8" patternUnits="userSpaceOnUse"><path d="M2 0V8M0 2H8" stroke="#fff" stroke-width="1.6" stroke-opacity=".38"/><path d="M5.5 0V8M0 5.5H8" stroke="${DK}" stroke-width="1" stroke-opacity=".3"/></pattern>
<pattern id="selp-buti" width="11" height="11" patternUnits="userSpaceOnUse"><path d="M3 1L5 3 3 5 1 3Z M8.5 6.5L10.5 8.5 8.5 10.5 6.5 8.5Z" fill="#fff" fill-opacity=".6"/></pattern>
<pattern id="selp-ikat" width="10" height="12" patternUnits="userSpaceOnUse"><path d="M5 0.5H6V2H7.5V4H9V8H7.5V10H6V11.5H4V10H2.5V8H1V4H2.5V2H4V.5Z" fill="#ffc63d"/><path d="M4 4H6V8H4Z" fill="#a81b58"/></pattern></defs>`;

export interface Look {
  skin: string;
  top: string;
  sleeve?: string;
  print?: string;
  wear: keyof typeof clothes;
  drape?: string;
  zari?: string;
  pen?: string;
  long?: boolean;
  hair: string;
  brow?: string;
  back?: keyof typeof back;
  front?: keyof typeof front;
  cloth?: string;
  scarf?: string;
  beard?: keyof typeof beards;
  specs?: string;
  bindi?: boolean;
  ring?: boolean;
  bangle?: boolean;
  headset?: boolean;
  /** not fed up yet, only waiting */
  calm?: boolean;
}

const limb = (d: string, c: string, w: number) => `<path d="${d}" fill="none" stroke="${DK}" stroke-width="${w+3.2}" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
export const fist = (x: number, y: number, skin: string, r = 0) => `<g transform="translate(${x} ${y}) rotate(${r})"><path d="M-7 -6C-4 -9 5 -9 7 -5C9 -1 8 6 4 8C0 9 -5 8 -7 5C-9 2 -9 -3 -7 -6Z" fill="${skin}" ${L}/><path d="M-3 -7V-2M1 -7.6V-2M5 -6.4V-2" fill="none" stroke="${DK}" stroke-width="1.2" stroke-opacity=".7"/></g>`;
const TORSO = "M-40 20V6C-43 -38 -42 -74 -29 -88C-20 -95 -10 -96 -8 -101L8 -101C10 -96 20 -95 29 -88C42 -74 43 -38 40 6V20Z";
const FACE = "M-16 -139C-17 -157 17 -157 16 -139C16.5 -126 10.5 -111 0 -110.5C-10.5 -111 -16.5 -126 -16 -139Z";
const clothes = {
  kurta: (o: Look) => `<path d="M-7 -101C-5 -93 5 -93 7 -101L4 -60H-4Z" fill="url(#selp-ikat)" stroke="${DK}" stroke-width="1.2"/><path d="M-9 -101C-6 -91 6 -91 9 -101" fill="none" stroke="#ffc63d" stroke-width="3.4"/><path d="M0 -84v0M0 -76v0M0 -68v0" stroke="#f7f5ee" stroke-width="3" stroke-linecap="round"/>`,
  shirt: (o: Look) => `<path d="M-9 -102L0 -90L-12 -84L-16 -95ZM9 -102L0 -90L12 -84L16 -95Z" fill="${o.top}" ${L}/><path d="M0 -90V6" stroke="${DK}" stroke-width="1.3" stroke-opacity=".7"/><path d="M12 -70H27V-54L19.5 -50 12 -54Z" fill="${o.top}" ${L} stroke-width="1.3"/><path d="M16 -78V-62M21 -77V-62" stroke="${o.pen||"#a81b58"}" stroke-width="2.6" stroke-linecap="round"/>`,
  sari: (o: Look) => `<path d="M-9 -101C-6 -90 6 -90 9 -101" fill="${o.skin}" ${L}/><path d="M10 -99C26 -97 41 -84 41 -44V6H-38C-34 -30 -12 -76 10 -99Z" fill="${o.drape}" ${L}/><path d="M10 -99C26 -97 41 -84 41 -44V6H-38C-34 -30 -12 -76 10 -99Z" fill="url(#selp-buti)"/><path d="M8 -96C-12 -74 -32 -30 -35 6" fill="none" stroke="${DK}" stroke-width="8.4"/><path d="M8 -96C-12 -74 -32 -30 -35 6" fill="none" stroke="#ffc63d" stroke-width="6"/><path d="M8 -96C-12 -74 -32 -30 -35 6" fill="none" stroke="${o.zari||"#a81b58"}" stroke-width="3" stroke-dasharray="3 3.4"/>`,
  dupatta: (o: Look) => `<path d="M-30 -88C-20 -70 20 -70 30 -88C22 -97 14 -96 11 -100C6 -86 -6 -86 -11 -100C-14 -96 -22 -97 -30 -88Z" fill="${o.drape}" ${L}/><path d="M-27 -86C-16 -72 16 -72 27 -86" fill="none" stroke="#ffc63d" stroke-width="2.6" stroke-dasharray="3 2.4"/>`,
  gamcha: (o: Look) => `<path d="M-9 -102L0 -90L-12 -84L-16 -95ZM9 -102L0 -90L12 -84L16 -95Z" fill="${o.top}" ${L}/><path d="M0 -90V6" stroke="${DK}" stroke-width="1.3" stroke-opacity=".7"/><path d="M-10 -103C-24 -98 -28 -90 -25 -44L-11 -42C-13 -80 -8 -90 0 -91C8 -90 13 -80 11 -42L25 -44C28 -90 24 -98 10 -103C5 -96 -5 -96 -10 -103Z" fill="${o.drape}" ${L}/><path d="M-10 -103C-24 -98 -28 -90 -25 -44L-11 -42C-13 -80 -8 -90 0 -91C8 -90 13 -80 11 -42L25 -44C28 -90 24 -98 10 -103C5 -96 -5 -96 -10 -103Z" fill="url(#selp-check)"/>`,
};
const HAIR = "#1d1a2b";
const back = {
  bun: (o: Look) => `<circle cx="0" cy="-162" r="9" fill="${o.hair}" ${L}/>`,
  bob: (o: Look) => `<path d="M-21 -113C-26 -150 -15 -164 0 -164C15 -164 26 -150 21 -113C12 -106 -12 -106 -21 -113Z" fill="${o.hair}" ${L}/>`,
  braid: (o: Look) => `<path d="M-19 -120C-24 -150 -14 -163 0 -163C14 -163 24 -150 19 -120Z" fill="${o.hair}" ${L}/>`,
};
const front = {
  neat: (o: Look) => `<path d="M-17 -134C-21 -158 -9 -165 5 -163C19 -161 21 -147 17 -134C15.5 -141 14.5 -146 11 -149C2 -146 -7 -147 -12 -151C-15 -147 -15 -141 -17 -134Z" fill="${o.hair}" ${L}/><path d="M-9 -158C-3 -161 6 -161 11 -157" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="2" stroke-linecap="round"/>`,
  part: (o: Look) => `<path d="M-17.5 -130C-21 -156 -11 -162 0 -162C11 -162 21 -156 17.5 -130C16 -142 10 -149 0 -155C-10 -149 -16 -142 -17.5 -130Z" fill="${o.hair}" ${L}/><path d="M-11 -156C-14 -152 -15 -148 -16 -143M11 -156C14 -152 15 -148 16 -143" fill="none" stroke="#fff" stroke-opacity=".25" stroke-width="1.6" stroke-linecap="round"/>`,
  sides: (o: Look) => `<path d="M-16 -128C-20.5 -138 -19 -148 -14 -151C-14 -144 -14.5 -136 -14 -128ZM16 -128C20.5 -138 19 -148 14 -151C14 -144 14.5 -136 14 -128Z" fill="${o.hair}" ${L} stroke-width="1.3"/><path d="M-6 -151C-2 -153 3 -153 6 -151" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="2.4" stroke-linecap="round"/>`,
  fringe: (o: Look) => `<path d="M-17 -133C-20 -156 -8 -162 3 -161C16 -160 21 -150 17 -133C15 -139 15 -143 13 -147C6 -142 -8 -141 -14 -145C-15 -141 -16 -137 -17 -133Z" fill="${o.hair}" ${L}/>`,
  curly: (o: Look) => `<path d="M-17 -136C-23 -140 -21 -149 -17 -151C-17 -158 -9 -162 -5 -160C-1 -165 8 -164 10 -160C17 -160 20 -153 18 -149C22 -145 21 -138 17 -136C16 -142 13 -147 9 -148C3 -145 -4 -148 -8 -147C-13 -147 -16 -141 -17 -136Z" fill="${o.hair}" ${L}/>`,
  turban: (o: Look) => `<path d="M-19 -137C-26 -160 -11 -175 3 -174C19 -173 25 -157 19 -137C13 -146 6 -150 0 -154C-6 -150 -13 -146 -19 -137Z" fill="${o.cloth}" ${L}/><path d="M0 -154C-9 -162 -18 -161 -20 -150M0 -154C-6 -168 -14 -169 -17 -163M0 -154C8 -161 18 -160 21 -149M0 -154C6 -167 14 -168 18 -162" fill="none" stroke="${DK}" stroke-width="1.3" stroke-opacity=".6" stroke-linecap="round"/>`,
};
const SCARF = "M0 -165C-22 -165 -24 -144 -21 -127C-19 -113 -31 -103 -30 -88C-14 -76 14 -76 30 -88C31 -103 19 -113 21 -127C24 -144 22 -165 0 -165Z";
const beards = {
  short: (o: Look) => `<path d="M-16.3 -134C-16.5 -117 -9.5 -108.5 0 -108.5C9.5 -108.5 16.5 -117 16.3 -134C14.5 -126 12 -123.5 7 -123.6C3 -125.5 -3 -125.5 -7 -123.6C-12 -123.5 -14.5 -126 -16.3 -134Z" fill="${o.hair}"/>`,
  full: (o: Look) => `<path d="M-16.3 -136C-20 -112 -10 -99 0 -99C10 -99 20 -112 16.3 -136C14.5 -126 12 -123.5 7 -123.6C3 -126 -3 -126 -7 -123.6C-12 -123.5 -14.5 -126 -16.3 -136Z" fill="${o.hair}" ${L} stroke-width="1.2"/>`,
  mous: (o: Look) => `<path d="M0 -124.5C-4 -127 -9 -125 -10.5 -119.5C-6 -121 -3 -120.5 0 -121.5C3 -120.5 6 -121 10.5 -119.5C9 -125 4 -127 0 -124.5Z" fill="${o.hair}"/>`,
};
/** Two faces in one: tired and eased. --tired and --eased say which shows, --lx moves the pupils. */
const face = (o: Look) => {
  const eye = (s: number, lid: number) =>
    `<g transform="translate(${6.8 * s} -134)"><path d="M-4 .4C-2.4 -3.4 2.4 -3.4 4 .4C2.4 3 -2.4 3 -4 .4Z" fill="#fff"/><circle r="2.25" fill="${DK}" style="transform:translate(var(--lx,0px),.2px)"/>${lid ? `<path d="M-5 -4.6H5V${-3.6 + lid * 3.6}H-5Z" fill="${o.skin}"/>` : ""}<path d="M-4.4 ${lid ? `${-3.6 + lid * 3.6}H4.4` : ".2C-2.5 -4 2.5 -4 4.4 .2"}" fill="none" stroke="${DK}" stroke-width="1.5" stroke-linecap="round"/><path d="M-4.6 ${-6.6 - (lid && s < 0 ? 0.6 : 0)}C-1.5 ${-8.6 + lid * 1.2} 2 ${-8.6 + lid * 1.2} 4.6 ${-6.4 + lid * 0.6}" fill="none" stroke="${o.brow || o.hair}" stroke-width="2" stroke-linecap="round"/></g>`;
  const mouth = (d: string) => `<path d="${d}" fill="none" stroke="${o.beard && o.beard !== "mous" ? "#f0b9a6" : "#7d1f2c"}" stroke-width="1.9" stroke-linecap="round"/>`;
  const lid = o.calm ? 0.32 : 0.48;
  const tired = `${eye(-1, lid)}${eye(1, lid)}${mouth(o.calm ? "M-4 -117.6H4" : "M-4.4 -116.4C-2 -118.6 2 -118.6 4.4 -116.4")}`;
  const eased = `${eye(-1, 0)}${eye(1, 0)}${mouth("M-5 -118.6C-2.5 -115 2.5 -115 5 -118.6")}`;
  const cheek = (x: number) => `<ellipse cx="${x}" cy="-126" rx="3.6" ry="2.6" fill="#d8413f" opacity=".16"/>`;
  return `${cheek(-10)}${cheek(10)}${o.beard ? beards[o.beard](o) : ""}<g style="visibility:var(--tired)">${tired}</g><g style="visibility:var(--eased)">${eased}</g><path d="M.2 -132C1.3 -128 3.2 -126 .2 -125.4" fill="none" stroke="${DK}" stroke-opacity=".65" stroke-width="1.4" stroke-linecap="round"/>${o.bindi ? `<circle cx="0" cy="-143" r="1.8" fill="#c4231c"/>` : ""}${o.specs ? `<g fill="#fff" fill-opacity=".18" stroke="${o.specs}" stroke-width="1.7"><circle cx="-7" cy="-133.6" r="6.2"/><circle cx="7" cy="-133.6" r="6.2"/><path d="M-.9 -134.4C-.3 -135.4 .3 -135.4 .9 -134.4M-13.2 -135L-16 -137M13.2 -135L16 -137" fill="none"/></g>` : ""}`;
};
const torso = (o: Look) => `<path d="${TORSO}" fill="${o.top}" ${L}/>${o.print?`<path d="${TORSO}" fill="url(#${o.print})"/>`:""}<path d="${TORSO}" fill="url(#selp-light)"/>`;
const head = (o: Look, size: number, tilt: number) => {
  const inner = o.scarf
    ?`<path d="${SCARF}" fill="${o.scarf}" ${L}/><path d="M-26 -93C-12 -98 4 -96 20 -112M-24 -88C-8 -90 10 -92 24 -100" fill="none" stroke="${DK}" stroke-width="1.2" stroke-opacity=".45"/><g transform="translate(0 -6) scale(.9 .93) translate(0 -3)"><path d="${FACE}" fill="${o.skin}" ${L}/>${face(o)}</g><path d="M-14.6 -138C-15 -157 15 -157 14.6 -138" fill="none" stroke="#f7f5ee" stroke-width="2.4"/>`
    :`${o.back ? back[o.back](o) : ""}<ellipse cx="-16.4" cy="-133" rx="3.4" ry="5" fill="${o.skin}" ${L}/><ellipse cx="16.4" cy="-133" rx="3.4" ry="5" fill="${o.skin}" ${L}/><path d="${FACE}" fill="${o.skin}" ${L}/><path d="${FACE}" fill="url(#selp-face)"/><path d="M9 -151C17 -146 17 -128 9 -114C15 -119 16.5 -128 16 -139C16 -146 13 -150 9 -151Z" fill="${DK}" opacity=".13"/>${face(o)}${o.front ? front[o.front](o) : ""}${o.ring?`<circle cx="-16.8" cy="-126.4" r="2" fill="#ffc63d" ${L} stroke-width="1"/><circle cx="16.8" cy="-126.4" r="2" fill="#ffc63d" ${L} stroke-width="1"/>`:""}${o.headset?`<path d="M-18 -134C-20 -170 20 -170 18 -134" fill="none" stroke="${DK}" stroke-width="5"/><path d="M-18 -134C-20 -170 20 -170 18 -134" fill="none" stroke="#f7f5ee" stroke-width="2"/><rect x="-22" y="-140" width="7" height="13" rx="3" fill="#ffc63d" ${L}/><rect x="15" y="-140" width="7" height="13" rx="3" fill="#ffc63d" ${L}/><path d="M-19 -127C-18 -118 -12 -115 -7 -116" fill="none" stroke="${DK}" stroke-width="2"/>`:""}`;
  // --hx, --hy and --hr turn the head on its neck: only the one who stays uses them
  return `<g transform="translate(0 -106) rotate(${tilt}) scale(${size})"><g style="transform:translate(var(--hx,0px),var(--hy,0px)) rotate(var(--hr,0deg))"><g transform="translate(0 106)">${inner}</g></g></g>`;
};
const neck = (o: Look) => o.scarf?"":`<path d="M-8 -116V-101C-5 -95 5 -95 8 -101V-116Z" fill="${o.skin}" ${L}/><path d="M-7 -110C-3 -104 3 -104 7 -110V-101C4 -98 -4 -98 -7 -101Z" fill="${DK}" opacity=".22"/>`;
/** Body and head. The arms are drawn later, in front of the threads. */
export const body = (o: Look, size: number, tilt = 0) =>
  `<g transform="translate(5 4)" opacity=".2"><path d="${TORSO}" fill="${DK}"/><ellipse cx="0" cy="-136" rx="20" ry="27" fill="${DK}"/></g>${torso(o)}${neck(o)}${clothes[o.wear](o)}<path d="${TORSO}" fill="url(#selp-shade)"/>${head(o, size, tilt)}`;

const sleeve = (o: Look) => o.sleeve ?? o.top;
/** The forearm that lies on the counter. */
export const rest = (o: Look) =>
  `${limb("M-36 -70C-43 -44 -41 -22 -35 -14", sleeve(o), 15)}${limb("M-35 -12L-8 -7", o.long ? sleeve(o) : o.skin, 10)}<path d="M-12 -12C-4 -13 6 -11 8 -7C6 -2 -6 -1 -12 -3Z" fill="${o.skin}" ${L}/>`;
/** A hand that lies flat on the other one. */
export const flat = (o: Look) => `<path d="M14 -9C6 -10 -4 -7 -5 -3C-2 1 8 2 14 0Z" fill="${o.skin}" ${L}/>`;
const band = (x0: number, y0: number, x1: number, y1: number) => {const f=.62,l=Math.hypot(x1-x0,y1-y0),nx=-(y1-y0)/l*5.6,ny=(x1-x0)/l*5.6,x=x0+(x1-x0)*f,y=y0+(y1-y0)*f;return `<path d="M${x-nx} ${y-ny}L${x+nx} ${y+ny}" stroke="${DK}" stroke-width="6.4"/><path d="M${x-nx} ${y-ny}L${x+nx} ${y+ny}" stroke="#ffc63d" stroke-width="3.6"/>`};
/** Both arms, twice: folded while nothing has happened yet, and with a fist on the thread. --fold and --hold say which shows. */
export const arms = (o: Look, [x, y]: readonly [number, number]) =>
  `${rest(o)}<g style="visibility:var(--fold)">${limb("M36 -70C43 -44 41 -22 35 -14", sleeve(o), 15)}${limb("M35 -12L10 -4", o.long ? sleeve(o) : o.skin, 10)}${flat(o)}</g><g style="visibility:var(--hold)">${limb("M36 -70C43 -50 43 -32 37 -24", sleeve(o), 15)}${limb(`M37 -24L${x + 1} ${y + 8}`, o.long ? sleeve(o) : o.skin, 10)}${o.bangle ? band(37, -24, x + 1, y + 8) : ""}${fist(x, y, o.skin, -16)}</g>`;
/** They stand higher up, so their clothes go on further down, as far as the counter. */
export const longer = (o: Look) => {
  const d = "M-40 19V66H40V19";
  return `<path d="${d}" fill="${o.top}" ${L}/>${o.print ? `<path d="${d}" fill="url(#${o.print})"/>` : ""}<path d="${d}" fill="${DK}" opacity=".42"/>`;
};
/** Those behind hold the thread up on their outer side: a whole arm on their own shoulder, next to the one in front. */
export const raised = (o: Look, side: number) =>
  `<g transform="scale(${side} 1)">${limb("M36 -70C43 -50 43 -32 37 -24", sleeve(o), 15)}${limb("M37 -24L16 -54", o.long ? sleeve(o) : o.skin, 10)}</g>`;
/** The fourth has no room for an arm: a wrist that comes over the shoulder of the one in front. */
export const over = (o: Look, [x, y]: readonly [number, number]) => limb(`M${x + 16} ${y - 32}L${x + 1} ${y - 4}`, sleeve(o), 10);

/** One thing on each counter: pencils, tea, stamp, bell, tape, keys, register, calculator */
export const THING = [
  `<path d="M-4 -12L-6 -24M0 -12L1 -26M4 -12L7 -23" stroke="${DK}" stroke-width="5"/><path d="M-4 -12L-6 -23.4" stroke="#ffc63d" stroke-width="2.6"/><path d="M0 -12L1 -25.4" stroke="#e0467f" stroke-width="2.6"/><path d="M4 -12L7 -22.4" stroke="#1fa070" stroke-width="2.6"/><path d="M-7 -14H7L6 0H-6Z" fill="#3f93e6" ${L}/>`,
  `<path d="M-7 -19H7L5 0H-5Z" fill="#C98B4B" ${L}/><path d="M-8.4 -19H8.4V-16H-8.4Z" fill="#E9B77A" ${L}/><path d="M-4 -13L-3 -3" stroke="#f6dcb4" stroke-width="1.8" stroke-linecap="round"/>`,
  `<path d="M-3 -9C-4 -14 -6 -15 -6 -18.5C-6 -24 6 -24 6 -18.5C6 -15 4 -14 3 -9Z" fill="#a83814" ${L}/><path d="M-8 -9H8V-3H-8Z" fill="#C98B4B" ${L}/><path d="M-9 -3H9V0H-9Z" fill="#a81b58" ${L}/>`,
  `<path d="M-9 -3C-9 -16 9 -16 9 -3Z" fill="#E9B77A" ${L}/><path d="M-10.5 -3H10.5V0H-10.5Z" fill="#8A5524" ${L}/><circle cx="0" cy="-14.4" r="2.2" fill="#C98B4B" ${L}/><path d="M-5 -6C-4 -10 -2 -11 0 -11.4" fill="none" stroke="#fff" stroke-opacity=".8" stroke-width="1.6" stroke-linecap="round"/>`,
  `<circle cx="0" cy="-9.5" r="9.5" fill="#E9B77A" ${L}/><circle cx="0" cy="-9.5" r="4.6" fill="#f7f5ee" ${L}/><path d="M8.6 -5L14 0H2" fill="#E9B77A" ${L}/>`,
  `<path d="M-8 0V-6H8V0Z" fill="#ee6a35" ${L}/><path d="M-6 -6V-11H9V-6Z" fill="#f7f5ee" ${L}/><path d="M-9 -11V-16H6V-11Z" fill="#3f93e6" ${L}/>`,
  `<path d="M-9 0V-7H9V0Z" fill="#1fa070" ${L}/><path d="M-7 -7V-13H10V-7Z" fill="#ffc63d" ${L}/><path d="M-4 -3.5H5M-2 -10H6" stroke="${DK}" stroke-width="1.4"/>`,
  `<path d="M-8 0L-6.5 -20H8L9 0Z" fill="#4c5589" ${L}/><path d="M-4 -17H5.6V-12.6H-4.4Z" fill="#d8efd0" stroke="${DK}" stroke-width="1"/><path d="M-4 -8.5v0M.6 -8.5v0M5.2 -8.5v0M-4.4 -4v0M.6 -4v0M5.4 -4v0" stroke="#f7f5ee" stroke-width="2.6" stroke-linecap="round"/>`];
const C = ["#9a6440","#7b4a2f","#b67f55","#8a5636","#c39166","#6a3f2a"];
/** Who stands where: PLM SCM VMS CRM WMS TMS HRMS ERP. The first is the one who stays. */
export const CAST: Look[] = [
  {skin:C[0],top:"#1b2160",wear:"kurta",long:true,hair:HAIR,front:"neat",beard:"short",calm:true},
  {skin:C[1],top:"#a83814",sleeve:"#a83814",wear:"sari",drape:"#ee6a35",hair:HAIR,back:"bun",front:"part",bindi:true,ring:true,bangle:true},
  {skin:C[2],top:"#f7f5ee",print:"selp-stripe",wear:"shirt",hair:"#8a8ca3",front:"sides",beard:"mous",specs:"#12164a"},
  {skin:C[4],top:"#1fa070",print:"selp-buti",wear:"dupatta",drape:"#ffe08a",hair:"#2b1a18",back:"bob",front:"fringe",headset:true,calm:true},
  {skin:C[2],top:"#c9a86a",wear:"shirt",pen:"#12164a",hair:HAIR,front:"turban",cloth:"#3f93e6",beard:"full"},
  {skin:C[5],top:"#7c86b4",wear:"gamcha",drape:"#e0467f",hair:HAIR,front:"curly",beard:"mous"},
  {skin:C[4],top:"#5b4a8c",print:"selp-buti",wear:"dupatta",drape:"#8d7cc4",scarf:"#8d7cc4",long:true,hair:HAIR,calm:true},
  {skin:C[0],top:"#a81b58",wear:"sari",drape:"#f7f5ee",zari:"#1fa070",hair:"#b9bac8",brow:"#8a8ca3",back:"bun",front:"part",specs:"#8A5524",bindi:true,bangle:true},
];
/** Who joins them: two at WMS, one at HRMS, three at ERP. */
export const EXTRA: Look[] = [
  {skin:C[1],top:"#3f93e6",print:"selp-check",wear:"shirt",hair:HAIR,front:"neat",calm:true},
  {skin:C[3],top:"#e0467f",print:"selp-buti",wear:"dupatta",drape:"#f7f5ee",hair:HAIR,back:"braid",front:"part",bindi:true},
  {skin:C[4],top:"#1fa070",print:"selp-check",wear:"shirt",hair:"#3a2420",front:"curly",specs:DK,calm:true},
  {skin:C[2],top:"#ffc63d",print:"selp-stripe",wear:"shirt",hair:HAIR,front:"neat",beard:"short"},
  {skin:C[5],top:"#ee6a35",print:"selp-buti",wear:"dupatta",drape:"#12164a",hair:HAIR,back:"bob",front:"fringe"},
  {skin:C[1],top:"#f7f5ee",print:"selp-stripe",wear:"shirt",hair:"#8a8ca3",front:"sides",beard:"mous"},
];
