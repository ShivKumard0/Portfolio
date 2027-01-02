/** What the visitor wrote, and the email it turns into. Nothing here leaves the browser. */
export interface Words {
  name: string;
  role: string;
  mess: string;
}
export const EMPTY: Words = { name: "", role: "", mess: "" };

/** The words in the select, and the subject each one gives the email. */
export const ROLES: [words: string, subject: string][] = [
  ["a Product role", "Product role"],
  ["an Analyst role", "Analyst role"],
  ["a Business Analyst role", "Business Analyst role"],
  ["another role", ""],
];

const GREETING = "Hi Shiv,";
/** Some mail apps drop or cut links longer than this. */
const LONGEST = 1900;

/** Half an emoji, left behind by a length limit, would make encodeURIComponent throw. */
const whole = (s: string) =>
  Array.from(s)
    .filter((c) => c.length > 1 || c < "\ud800" || c > "\udfff")
    .join("");
const stop = (s: string) => (/[.!?…।]$/.test(s) ? s : `${s}.`);

export const isEmpty = (w: Words) => !w.name.trim() && !w.role && !w.mess.trim();

/** What is left of the creases. Every blank that is filled takes out a third. */
export const creased = (w: Words) =>
  [1, 0.66, 0.33, 0][[w.name.trim(), w.role, w.mess.trim()].filter(Boolean).length];

export function letter(w: Words) {
  const name = whole(w.name).replace(/\s+/g, " ").trim();
  const mess = whole(w.mess).replace(/\r\n?/g, "\n").trim();
  const lines = [
    name && `I'm ${stop(name)}`,
    w.role && `I'm hiring for ${w.role}.`,
    mess && `The mess: ${stop(mess)}`,
  ].filter(Boolean);
  return lines.length ? `${GREETING}\n\n${lines.join("\n")}` : GREETING;
}

const subject = (w: Words) =>
  ROLES.find(([words]) => words === w.role)?.[1] || (w.mess.trim() ? "Here's the mess" : "Hi Shiv");

export interface Mail {
  href: string;
  /** Too long for a link: the letter has to be pasted in. */
  paste: boolean;
}

export function mail(to: string, w: Words): Mail {
  const link = (body: string) =>
    `mailto:${to}?subject=${encodeURIComponent(subject(w))}&body=${encodeURIComponent(body.replace(/\n/g, "\r\n"))}`;
  const href = link(letter(w));
  return href.length > LONGEST ? { href: link(`${GREETING}\n\n`), paste: true } : { href, paste: false };
}
