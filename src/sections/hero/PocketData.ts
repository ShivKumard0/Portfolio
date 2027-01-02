/** Every word, link and paper on the hero stage. Facts match src/data/content.ts. */
export interface PaperDef {
  rgb: [number, number, number];
  /** handwriting, one entry per line */
  lines: string[];
  linesPhone: string[];
  print: "grid" | "rules" | "none";
}

/** Invented, generic paperwork. The heap is dealt in this order, front to back rows mixed. */
export const PAPERS: PaperDef[] = [
  { rgb: [250, 214, 84], lines: ["qty??", "v7 FINAL"], linesPhone: ["v7", "FINAL"], print: "none" },
  { rgb: [163, 206, 243], lines: ["pw reset", "again"], linesPhone: ["pw", "reset"], print: "rules" },
  { rgb: [250, 249, 243], lines: ["same as", "last month"], linesPhone: ["qty??"], print: "grid" },
  { rgb: [247, 172, 200], lines: ["ask", "Finance"], linesPhone: ["ask", "Finance"], print: "rules" },
  { rgb: [246, 141, 92], lines: ["who", "signs?"], linesPhone: ["who", "signs?"], print: "none" },
  { rgb: [251, 250, 245], lines: ["which", "app?"], linesPhone: ["which", "app?"], print: "grid" },
];

export const SCRAP_WORDS = ["??", "v7", "FINAL", "ASAP", "tbc", "FYI", "qty", "urgent"];

export const HAND = '"Segoe Print","Bradley Hand","Chalkboard SE","Noteworthy","Comic Neue",casual,cursive';

export type ProductId = "rbl" | "sel" | "cittaa" | "score";
/** \n is where a tag breaks its line. A long name is set smaller, and narrower on a phone. */
export const PRODUCTS: { id: ProductId; name: string; long?: boolean; fact: string; factPhone: string; href: string }[] = [
  { id: "rbl", name: "Expense\nmanagement system", long: true, fact: "40% less manual effort", factPhone: "40% less\nmanual effort", href: "#case-onc" },
  { id: "sel", name: "SEL", fact: "Built to cut system\ncosts by up to 40%", factPhone: "Built to cut\nsystem costs\nby up to 40%", href: "#case-sel" },
  { id: "cittaa", name: "CITTAA", fact: "One clear position:\nearly detection", factPhone: "Early detection", href: "#case-cittaa" },
  { id: "score", name: "Research\npublication", long: true, fact: "Published at ICSCSS 2025", factPhone: "Published at\nICSCSS 2025", href: "#research" },
];

export const GROUP_LABEL =
  "Interactive: put crumpled paperwork in Shiv's shirt pocket and it comes out as four pieces of his work.";
export const DONE_LINE =
  "Done. Expense management system, 40% less manual effort. SEL, built to cut system costs by up to 40%. CITTAA, one clear position: early detection. Research publication, published at ICSCSS 2025. The last paper is blank, for yours.";
