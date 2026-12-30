const faqs = [
  {
    q: "Why product, coming from business analysis?",
    a: "I already do the first half of the job: discovery, process mapping with the people who live it, specs and user testing. I want to own the rest: the roadmap, the trade-offs, and the metric that says it worked.",
  },
  {
    q: "What do you bring that other junior PMs don't?",
    a: "Enterprise experience. I've written requirements for ERP, CRM and SCM work with clients like L&T and RBL Bank, presented proofs of concept to CXOs, and seen what happens to a spec once people start testing it. I also build, so my PRDs come with working prototypes.",
  },
  {
    q: "What kind of team are you looking for?",
    a: "A B2B SaaS or fintech product team where an APM or junior PM owns one surface from discovery to delivery, with a senior PM to learn from. The quality of the problems matters more to me than the size of the logo.",
  },
  {
    q: "Where are you based, and would you relocate?",
    a: "Hyderabad, currently at OpenDhi. I'm open to relocating within India and to remote-first teams.",
  },
];

export function FAQ() {
  return (
    <section id="faq" className="on-cotton ground py-20 md:py-28">
      <div className="wrap grid grid-cols-1 gap-x-16 gap-y-8 lg:grid-cols-[1fr_1.6fr]">
        <h2 className="h2">Things recruiters ask me</h2>
        <div className="border-t-2 border-ink">
          {faqs.map((f, i) => (
            <details key={f.q} open={i === 0} className="group border-b border-surface-line">
              <summary className="flex cursor-pointer list-none items-start justify-between gap-6 py-5 font-display text-xl font-bold leading-snug [&::-webkit-details-marker]:hidden">
                {f.q}
                <svg aria-hidden viewBox="0 0 20 20" className="mt-1 h-5 w-5 shrink-0" stroke="currentColor" strokeWidth="3">
                  <path d="M1 10h18" />
                  <path d="M10 1v18" className="group-open:hidden" />
                </svg>
              </summary>
              <p className="max-w-[42rem] pb-6 text-ink-dim">{f.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
