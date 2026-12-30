// Fictional requests, fictional people. Only `SHIV_RULE` is about Shiv, and it
// is quoted from howIThink in data/content.ts.

export type Who = "ceo" | "sales" | "brand" | "eng" | "user";
export type CardId = "ceo" | "undo" | "ai" | "logo" | "checkout" | "sales" | "debt";
export type Mood = "happy" | "flat" | "cross" | "worried" | "shock" | "thrilled";

// ── Object colours ─────────────────────────────────────────
// The game is a physical thing (birch table, toy bricks, paper), so these stay
// put whatever the site theme does. Page-level text uses Tailwind tokens.
export interface Tone {
  main: string;
  edge: string;
  light: string;
}
export const TONES: Record<Who, Tone> = {
  ceo: { main: "#EE6A50", edge: "#B23F29", light: "#FA9A85" },
  sales: { main: "#F5BC3B", edge: "#BC8212", light: "#FFD97F" },
  brand: { main: "#6BA5EE", edge: "#356DB6", light: "#A1C8F9" },
  eng: { main: "#56B889", edge: "#2B7F57", light: "#8DD8B2" },
  user: { main: "#F5A3BC", edge: "#C4647F", light: "#FFCBDA" },
};
export const OBJ = {
  ink: "#1F1A17",
  paper: "#FBF5E9",
  paperEdge: "#D9CDB8",
  wood: "#E3C193",
  woodGrain: "#D2AB77",
  woodEdge: "#A97A45",
  woodText: "#573A1C",
  box: "#5A3B24",
  boxEdge: "#3E2716",
  socket: "#6D4A30",
  good: "#2F8F5E",
  fair: "#D08A12",
  bad: "#C9412A",
  flame: "#F0542D",
  suit: "#3F5378",
  silver: "#C5BFB8",
  hairDark: "#33231C",
  hairNavy: "#2C3566",
  hoodie: "#2D7A67",
  plum: "#8D5BA8",
} as const;

export const CAPACITY = 8;

export const CAST: { id: Who; plate: string; name: string }[] = [
  { id: "ceo", plate: "CEO", name: "the CEO" },
  { id: "sales", plate: "Sales", name: "Sales" },
  { id: "brand", plate: "Brand", name: "Brand" },
  { id: "eng", plate: "Eng", name: "Engineering" },
  { id: "user", plate: "A user", name: "an actual user" },
];

export interface Card {
  id: CardId;
  who: Who;
  title: string;
  /** One or two words, for the shipped tower. */
  chip: string;
  tag: string;
  cost: number;
  /** Change to user happiness, in points out of 100. */
  joy: number;
  yes: string;
  no: string;
  /** Resting place on the table: column in brick units, row, tilt in degrees. */
  home: [col: number, row: number, tilt: number];
}

export const CARDS: Card[] = [
  {
    id: "ceo", who: "ceo", cost: 5, joy: -12,
    title: "The CEO saw it on a flight", chip: "Flight thing",
    tag: "Urgent! From seat 2A",
    yes: "Visionary. Me, I mean.", no: "I'll remember this. Warmly.",
    home: [0.2, 0, -1.6],
  },
  {
    id: "undo", who: "user", cost: 2, joy: 22,
    title: "Let me undo. Please.", chip: "Undo",
    tag: "No rush",
    yes: "Wait, you read those?", no: "It's fine. I'll just be careful.",
    home: [5.65, 0, 3.2],
  },
  {
    id: "ai", who: "brand", cost: 3, joy: -8,
    title: "Add AI. Somewhere.", chip: "AI, somewhere",
    tag: "Urgent! It's trending",
    yes: "It has a sparkle icon now!", no: "But the slide says AI.",
    home: [0.05, 1, 2.1],
  },
  {
    id: "logo", who: "brand", cost: 1, joy: 0,
    title: "Make the logo bigger", chip: "Logo",
    tag: "",
    yes: "Bigger. No, bigger.", no: "The logo is whispering.",
    home: [3.45, 1, -5],
  },
  {
    id: "checkout", who: "user", cost: 3, joy: 36,
    title: "Fix the checkout crash", chip: "Checkout fix",
    tag: "Sorry to bother you",
    yes: "I can finally give you money!", no: "I'll try again next year.",
    home: [4.85, 1, -1.8],
  },
  {
    id: "sales", who: "sales", cost: 3, joy: -6,
    title: "Build what Sales already sold", chip: "Already sold",
    tag: "Urgent! Demo is Friday",
    yes: "Love it. I also sold another.", no: "Define 'sold'.",
    home: [0.95, 2, -2.2],
  },
  {
    id: "debt", who: "eng", cost: 2, joy: 10,
    title: "Fix the scary code", chip: "Scary code",
    tag: "Asked in March",
    yes: "I may cry. Good crying.", no: "Nobody open that file.",
    home: [4.5, 2, 2.6],
  },
];

export const CARD = Object.fromEntries(CARDS.map((c) => [c.id, c])) as Record<CardId, Card>;

export const usedBy = (sprint: CardId[]) => sprint.reduce((n, id) => n + CARD[id].cost, 0);

export const joyOf = (sprint: CardId[]) =>
  Math.max(4, Math.min(100, sprint.reduce((n, id) => n + CARD[id].joy, 32)));

export const joyWords = (joy: number) =>
  joy < 20 ? "Uninstalling, slowly"
  : joy < 35 ? "Drafting a 1-star review"
  : joy < 55 ? "Refreshing. Still broken."
  : joy < 75 ? "Cautiously hopeful"
  : joy < 95 ? "Telling a friend"
  : "Naming a child after you";

export function moodOf(who: Who, sprint: CardId[], done: boolean): Mood {
  const has = (id: CardId) => sprint.includes(id);
  if (who === "user") {
    const joy = joyOf(sprint);
    if (done && !has("checkout")) return "cross";
    return joy >= 75 ? "thrilled" : joy >= 55 ? "happy" : joy < 30 ? "cross" : "worried";
  }
  if (who === "eng") {
    if (done && !sprint.length) return "thrilled";
    if (has("debt")) return "happy";
    return has("ceo") || has("ai") || has("sales") ? "shock" : done ? "worried" : "flat";
  }
  if (CARDS.some((c) => c.who === who && has(c.id))) return done ? "thrilled" : "happy";
  return done || usedBy(sprint) >= 5 ? "cross" : "flat";
}

export interface Verdict {
  name: string;
  line: string;
  says: { who: Who; text: string };
}

export function judge(sprint: CardId[]): Verdict {
  const has = (...ids: CardId[]) => ids.every((id) => sprint.includes(id));

  if (!sprint.length)
    return {
      name: "The Monk",
      line: "You shipped nothing. Zero bugs, zero complaints, zero users by Thursday.",
      says: { who: "eng", text: "Honestly? Best sprint ever." },
    };
  if (has("checkout", "undo", "debt", "logo"))
    return {
      name: "The Diplomat",
      line: "Crash fixed, users calm, and the logo grew two pixels. The frowning will pass.",
      says: { who: "user", text: "It… it just works?" },
    };
  if (has("checkout", "undo"))
    return {
      name: "The Bouncer",
      line: "The loud ones waited outside. The quiet one with the broken checkout walked straight in.",
      says: { who: "ceo", text: "Who approved all this quality?" },
    };
  if (has("checkout", "ceo"))
    return {
      name: "The Tightrope",
      line: "You fixed the crash and fed the CEO. No net, no slack, no lunch.",
      says: { who: "eng", text: "I live here now." },
    };
  if (has("checkout"))
    return {
      name: "The Firefighter",
      line: "You put the fire out. Then you handed round a few matches, to be polite.",
      says: { who: "user", text: "It works! What's all this, though?" },
    };
  if (has("ceo"))
    return {
      name: "The Co-Pilot",
      line: "The CEO is thrilled. The checkout is still on fire, but at a very high altitude.",
      says: { who: "user", text: "It crashed. Beautifully." },
    };
  if (has("ai"))
    return {
      name: "The Hype Chef",
      line: "The checkout still crashes. Now it apologises in the voice of a pirate.",
      says: { who: "user", text: "The chatbot said 'arr'." },
    };
  if (has("sales"))
    return {
      name: "The Yes Machine",
      line: "You built the promise. Nobody can check out to buy it, but what a promise.",
      says: { who: "sales", text: "Great news, I sold three more." },
    };
  return {
    name: "The Tidy One",
    line: "Neat, sensible, lovely little sprint. The checkout is still on fire behind you.",
    says: { who: "user", text: "Um. Behind you." },
  };
}

/** Out of eight studs, the same unit as everything else in the game. */
export function scores(sprint: CardId[]) {
  const has = (id: CardId) => sprint.includes(id);
  const clamp = (n: number) => Math.max(1, Math.min(8, Math.round(n)));
  const joy = joyOf(sprint) - (has("checkout") ? 0 : 22);
  const room = CAST.filter((c) => c.id !== "user" && CARDS.some((k) => k.who === c.id && has(k.id)));
  const sleep =
    7 + (has("debt") || !sprint.length ? 1 : 0) - (has("ceo") ? 4 : 0) - (has("ai") ? 2 : 0) - (has("sales") ? 2 : 0) - (usedBy(sprint) === 8 ? 1 : 0);
  return [
    { label: "Happy users", value: clamp((joy / 100) * 8) },
    { label: "Happy colleagues", value: clamp(room.length * 2) },
    { label: "Team sleep", value: clamp(sleep) },
  ];
}

export const SHIV_RULE = "RICE and MoSCoW give me permission to say no.";
