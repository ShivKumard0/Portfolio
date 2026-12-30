import { Cloth } from "../../ui/Cloth";
import type { Dye } from "../../ui/weave";

const SYSTEMS: { name: string; dye: Dye }[] = [
  { name: "ERP", dye: "lac" },
  { name: "HR", dye: "sky" },
  { name: "CRM", dye: "leaf" },
];

/** One translucent layer laid over three separate cloths. */
export function SelLayer() {
  return (
    <div className="relative pb-2">
      <div className="grid grid-cols-3 gap-4 md:gap-10">
        {SYSTEMS.map((s, i) => (
          <div key={s.name}>
            <Cloth motif="diamonds" dyes={[s.dye]} cell={4} seed={5 + i} className="h-[300px] md:h-[360px]" />
            <p className="mt-3 text-center font-display text-2xl font-bold">{s.name}</p>
          </div>
        ))}
      </div>
      <div className="glass-light absolute -inset-x-2 top-[86px] flex min-h-[128px] flex-col items-center justify-center px-5 py-5 text-center text-[#1b2160] md:-inset-x-5 md:top-[112px] md:min-h-[136px]">
        <p className="font-display text-2xl font-bold leading-tight md:text-4xl">One governed layer</p>
        <p className="mt-1 font-medium leading-snug">Designed to run journeys across all three. Core systems stay untouched.</p>
      </div>
    </div>
  );
}

const WALLETS = [
  { name: "Meal", tone: "--violet" },
  { name: "Fuel", tone: "--amber" },
  { name: "Travel", tone: "--sky" },
  { name: "Reimbursement", tone: "--emerald" },
  { name: "Other purposes", tone: "--primary" },
];

/** Five purpose wallets run into one card. */
export function OncCard() {
  return (
    <div className="grid grid-cols-[auto_1fr] items-stretch md:grid-cols-[auto_1fr_minmax(0,440px)]">
      <ul className="flex flex-col justify-between py-3 pr-4 text-lg font-medium leading-none md:pr-6">
        {WALLETS.map((w) => (
          <li key={w.name} className="flex h-10 items-center">
            {w.name}
          </li>
        ))}
      </ul>
      <div aria-hidden className="flex min-h-[270px] flex-col justify-between py-3">
        {WALLETS.map((w) => (
          <div key={w.name} className="flex h-10 items-center">
            <span className="thread w-full !rounded-none" style={{ ["--c" as string]: `var(${w.tone})` }} />
          </div>
        ))}
      </div>
      <div className="relative col-span-2 flex min-h-[220px] flex-col justify-between overflow-hidden rounded-[18px] bg-[#fff] p-7 text-[#1b2160] md:col-span-1">
        <p className="font-display text-3xl font-bold leading-none">One RuPay card</p>
        <div aria-hidden className="absolute inset-x-0 top-1/2 h-11 -translate-y-1/2">
          <Cloth motif="chevron" dyes={["lac", "turmeric"]} cell={2.6} feather={0.16} className="h-11" />
        </div>
        <p className="font-medium leading-snug">Bills captured by OCR. Approvals escalate before they stall.</p>
      </div>
    </div>
  );
}

const RIVALS = ["Amaha", "YourDOST", "Lissun", "Wysa", "Lyra Health"];

/** Five undyed threads and the one opening. */
export function CittaaThreads() {
  return (
    <div className="space-y-3">
      <p>
        <strong className="font-bold">Five established names.</strong>{" "}
        <span className="text-ink-dim">I compared what each offers and how it sells to companies, then looked for the space between them.</span>
      </p>
      {RIVALS.map((r) => (
        <div key={r} className="grid grid-cols-[7.5rem_1fr] items-center gap-4 md:grid-cols-[11rem_1fr]">
          <span className="font-medium">{r}</span>
          <span aria-hidden className="h-px bg-ink-faint/60" />
        </div>
      ))}
      <div className="grid grid-cols-1 items-center gap-x-4 gap-y-2 pt-2 md:grid-cols-[11rem_1fr]">
        <span className="font-display text-xl font-bold leading-tight">CITTAA: early detection</span>
        <Cloth motif="diamonds" cell={2.6} className="h-[72px]" />
      </div>
    </div>
  );
}
