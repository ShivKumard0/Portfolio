import { Dye } from "../weave";

/*
 * Everything that arrives, stop by stop. Headings take dye, the lines the page already has are sewn, and here and
 * there text rises. Not in the cases and the projects: there the piece arrives, and the words are there to be read. What is not listed here is never touched: the pieces, the photos, the landing page, the ending.
 */
export interface Stop {
  at: string;
  dye: Dye;
  heads: string;
  /** Headings that take their dye a little longer. */
  loud?: boolean;
  /** Text that rises. A line that stands above a heading only fades in, or it would cross the heading. */
  rise?: string;
  /** Lines to sew, in the dye of the stop unless `dyes` says otherwise. */
  sew?: string;
  edge?: "top" | "bottom";
  dyes?: Dye[];
  /** Not on a phone, where that list is a row to swipe. */
  wide?: boolean;
}

const CASE = {
  heads: "header h3",
  sew: "dl, ul > li",
};

export const PLAN: Stop[] = [
  // That heading brings its own dye (sections/work/ProblemsTitle.tsx) and says so with "drawn". A plain one gets ours.
  { at: "#work > :first-child", dye: "lac", heads: "h2", loud: true },
  { at: "#case-sel", dye: "lac", ...CASE },
  { at: "#case-lnt", dye: "madder", ...CASE },
  { at: "#case-onc", dye: "leaf", ...CASE },
  { at: "#case-cittaa", dye: "sky", ...CASE },
  { at: "#about", dye: "turmeric", heads: "h2", rise: ".space-y-3 > p, dl", sew: "dl" },
  { at: "#thinking", dye: "madder", heads: "h2", rise: "ol > li" },
  { at: "#projects", dye: "lac", heads: "h2", loud: true, rise: "h2 + p" },
  { at: "#projects", dye: "leaf", heads: "", rise: "ul > li > *", wide: true },
  { at: "#projects", dye: "lac", heads: "", sew: ".wrap > ul", wide: true },
  { at: "#projects", dye: "lac", heads: "", sew: ".wrap > ul > li", edge: "bottom", dyes: ["sky", "leaf", "madder", "lac"], wide: true },
  { at: "#research", dye: "sky", heads: "h2", rise: ":has(> h2) > :not(h2)" },
  { at: "#journey", dye: "leaf", heads: "h2" },
  { at: "#gallery", dye: "turmeric", heads: "h2", loud: true },
  { at: "#skills", dye: "sky", heads: "h2" },
  { at: "#faq", dye: "sky", heads: "h2", loud: true, rise: "details" },
  { at: "#faq", dye: "lac", heads: "", sew: ".faq-list" },
  { at: "#faq", dye: "lac", heads: "", sew: "summary", edge: "bottom" },
];

export const NEVER = "[data-case-stage], .drawn, figure, .faq-sheet, .journey-list, .skills-list, .end";
