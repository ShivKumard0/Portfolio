import { DYE } from "../weave";
import { FoldPlan } from "./folds";
import { IkatPlan } from "./ikat";
import { LintPlan } from "./lint";

/** The ground of every section, top to bottom. Light ones are cloth on the loom, dark ones hang in folds. */
export interface Ground {
  at: string;
  ikat?: IkatPlan;
  folds?: FoldPlan;
  lint?: LintPlan;
  /** Landing: a gust as the page opens. Events: a stage curtain. */
  scene?: "landing" | "curtain";
}

/** On a phone the light cloth hangs in soft folds as well. */
const soft: FoldPlan = { cloth: "cotton", phone: true, k: 0.45, bow: [0, 16] };

export const PLAN: Ground[] = [
  {
    at: "#top",
    scene: "landing",
    folds: { cloth: "indigo", bow: [34, 20] },
    lint: { n: [46, 24], colours: [DYE.cotton], lies: true, drifts: true, dark: 0.74 },
  },
  { at: "#top ~ section", ikat: { a: "lac", b: "sky", k: 0, open: "none", rag: 1, small: true } },
  { at: "#work > :first-child", ikat: { a: "lac", b: "sky", k: 0.46, kPhone: 0.54, open: "edge", rag: 1, small: true, pass: true } },
  { at: "#case-sel", folds: { cloth: "indigo", bow: [26, 18] } },
  { at: "#case-lnt", ikat: { a: "madder", b: "lac", k: 0.42, open: "edge", rag: 0.9 }, folds: soft },
  { at: "#case-onc", folds: { cloth: "indigo", bow: [26, 18], vat: [56, 168, 128] } },
  { at: "#case-cittaa", ikat: { a: "sky", b: "leaf", k: 0.46, open: "edge", rag: 0.8 }, folds: soft },
  { at: "#about", folds: { cloth: "indigo", k: 0.6, bow: [20, 15] } },
  { at: "#thinking", ikat: { a: "madder", b: "turmeric", k: 0.34, kPhone: 0.46, open: "edge", rag: 0.7, small: "phone" }, folds: soft },
  { at: "#projects", ikat: { a: "lac", b: "leaf", k: 0.42, kPhone: 0.46, open: "edge", rag: 0.7, small: "phone" }, folds: soft },
  { at: "#research", folds: { cloth: "indigo", k: 0.62, bow: [14, 12], clear: "figure" } },
  { at: "#journey", ikat: { a: "leaf", b: "sky", k: 0.24, open: "bare", rag: 0.6 }, folds: soft },
  { at: "#gallery > div", scene: "curtain", folds: { cloth: "lac", bow: [20, 14] } },
  { at: "#skills", ikat: { a: "sky", b: "leaf", k: 0.24, open: "bare", rag: 0.5 }, folds: soft },
  { at: "#faq", ikat: { a: "lac", b: "sky", k: 0.4, kPhone: 0.44, open: "edge", rag: 0.5 }, folds: soft },
];
