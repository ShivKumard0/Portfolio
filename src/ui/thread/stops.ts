import { Dye, FOUR } from "../weave";

/** Where the red thread hangs, section by section. ui/ground reads it too: one margin is thread, the other is cloth. */
export interface Stop {
  at: string;
  /** The margin it hangs in: -1 left, 1 right. */
  side: -1 | 1;
  /** At its foot the shuttle crosses to the next stop and weaves the border between the two, in these dyes. */
  weaves?: Dye[];
  /** What is woven into it. Diamonds if nothing is said. */
  motif?: "temple" | "zigzag";
  /** A heading strip with little room under its words. */
  low?: boolean;
  /** Here the thread goes under the cloth, so that his own red string has the section to itself. */
  under?: boolean;
}

/** Every case adds its dye to the borders after it, and then the pattern changes too. The photos have no thread: it ends above them and starts again below. */
export const STOPS: Stop[] = [
  { at: "#top ~ section", side: -1 },
  { at: "#work > :first-child", side: -1, weaves: ["indigo", "lac"], low: true },
  { at: "#case-sel", side: 1, weaves: ["lac"] },
  { at: "#case-lnt", side: -1, weaves: ["lac", "madder"], under: true },
  { at: "#case-onc", side: 1, weaves: ["lac", "madder", "leaf"] },
  { at: "#case-cittaa", side: -1, weaves: FOUR },
  { at: "#about", side: 1, weaves: FOUR },
  { at: "#thinking", side: -1, weaves: FOUR },
  { at: "#projects", side: 1, weaves: FOUR, motif: "temple" },
  { at: "#research", side: -1, weaves: FOUR },
  { at: "#journey", side: 1 },
  { at: "#skills", side: -1 },
  { at: "#faq", side: -1, weaves: FOUR, motif: "zigzag" },
  { at: "#contact", side: 1 },
];
