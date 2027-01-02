// ─────────────────────────────────────────────────────────────
// Single source of truth for all portfolio content.
// ─────────────────────────────────────────────────────────────

export const profile = {
  name: "Dunna Shiv Kumar",
  shortName: "Shiv Kumar",
  initials: "SK",
  role: "Business Analyst → Product",
  tagline: "I turn messy enterprise processes into products people actually use.",
  headlineWords: ["Product Thinker", "Business Analyst", "Builder", "Problem Solver"],
  location: "anywhere in India",
  email: "shivkumard1824@gmail.com",
  phone: "+91 91319 85377",
  linkedin: "https://www.linkedin.com/in/shivkumard",
  github: "https://github.com/ShivKumard0",
  resumeUrl: "/Dunna_Shiv_Kumar_Resume.pdf",
  availability: "Open to Product, Analyst and Business Analyst roles",
  about: [
    "I'm a Business Analyst at OpenDhi in Hyderabad, working on enterprise SaaS. I redesigned L&T's sub-contracting flow, drove the build of an expense platform with RBL Bank, and was a major contributor to SEL, one governed layer over a company's systems that leaves the core ones alone.",
    "My research before OpenDhi turned heart-rate variability, skin response (EDA), brain activity (EEG) and other signals into one real-time Stress Score. It was published at the 2025 IEEE International Conference on Sustainable Computing and Smart Systems and became the basis of a patent filing. It also led to MINDMATE, an app I scoped from 20+ student interviews.",
    "Next I want a product role where I own a problem from discovery to the dashboard that shows whether it worked.",
  ],
};

/** `to` is where the number comes from, `door` the words in the label that lead there. */
export const metrics = [
  {
    value: 40, suffix: "%", label: "better process efficiency on L&T's sub-contracting flow",
    to: "#case-lnt", door: "L&T's sub-contracting flow",
  },
  {
    value: 35, suffix: "%", label: "less material wastage and reconciliation effort",
    to: "#case-lnt", door: "material wastage and reconciliation effort",
  },
  {
    value: 30, suffix: "L", prefix: "₹", label: "monthly recurring revenue my marketing sprints contributed to",
    to: "#journey", door: "my marketing sprints",
  },
  {
    value: 1, suffix: "", label: "IEEE publication, now the basis of a patent filing",
    to: "#research", door: "IEEE publication",
  },
];

export interface CaseStudy {
  id: string;
  tag: string;
  title: string;
  org: string;
  period?: string;
  hook: string;
  problem: string;
  actions: string[];
  /** One line for the index at the top of the section. */
  result: string;
  impact: { stat: string; detail: string }[];
  /** Figures the product is expected to reach, kept apart from what was reached. */
  estimates?: { heading: string; items: { upTo?: boolean; stat: string; detail: string }[] };
  skills: string[];
  accent: string; // tailwind-safe accent key
}

export const caseStudies: CaseStudy[] = [
  {
    id: "sel",
    tag: "0 → 1 Product",
    title: "SEL: one layer over every system",
    org: "OpenDhi · Enterprise manufacturing clients (L&T, Triveni Turbine, SS Power)",
    hook: "Nobody wants to rip out their ERP. So I specified and prototyped a layer that sits on top.",
    problem:
      "SEL stands for Single Enterprise Landscape. A big company runs on ERP, CRM, SCM, WMS, TMS, HRMS, VMS and PLM, each with its own login and its own access to manage. Procure to pay, order to cash, hire to retire and record to report all cross them, slowly. Replacing them all is a non-starter. The business runs on them.",
    actions: [
      "I worked on SEL from day one and was a major contributor to its architecture. I mapped how work crosses client systems today and how it should, to define one AI-governed layer. It is configured, not coded. It runs over all of them and leaves the core systems alone.",
      "I wrote the business and functional requirements: how the layer would change existing workflows, and how user access would sit in one place.",
      "I built the first proof of concept with AI-assisted prototyping and showed CXO leadership how data and work move across the systems. I also validated the requirements with stakeholders and supported user acceptance testing.",
    ],
    result: "Up to 40% lower cost, estimated",
    impact: [
      { stat: "1 governed layer", detail: "over eight kinds of enterprise system, core systems untouched" },
      { stat: "Access in one place", detail: "and licences put to better use" },
      { stat: "CXO demo", detail: "helped CXOs and management see that the product is viable" },
    ],
    // From his product slide of 2 January 2027, which calls them indicative. Not results reached yet: keep "up to" and the heading.
    estimates: {
      heading: "Estimated gains, and four ways to start",
      items: [
        { upTo: true, stat: "40%", detail: "lower cost to run the systems, for a sample company of 1,000 users" },
        { upTo: true, stat: "30%", detail: "lower AI token cost, with AI projects up to 30% faster" },
        { upTo: true, stat: "30%", detail: "higher productivity, as work also runs on a phone" },
        { stat: "4", detail: "ways to start: keep your ERP, upgrade it, start with a new one, or add a standby system inside India" },
      ],
    },
    skills: ["Process mapping", "BRD/FRD", "AI prototyping", "Stakeholder management", "UAT"],
    accent: "violet",
  },
  {
    id: "lnt",
    tag: "Process Redesign",
    title: "L&T: sub-contracting, end to end",
    org: "OpenDhi · Larsen & Toubro",
    hook: "Material goes out as one number and ends up as three: used, returned, scrap. I redesigned the flow so the count is built in.",
    problem:
      "Sub-contracted material passes through six steps: request, purchase order, material issue, gate outward, inward receipt and closure. The quantities have to agree at the end of it.",
    actions: [
      "I redesigned the whole flow and built the reconciliation into the process itself.",
      "It checks issued, consumed, returned and scrap quantities against bill-of-materials ratios.",
      "I wrote the functional requirements and role-based access rules, and supported L&T's proof-of-concept testing.",
    ],
    result: "40% better process efficiency",
    impact: [
      { stat: "40%", detail: "better process efficiency" },
      { stat: "35%", detail: "less material wasted, less effort reconciling" },
      { stat: "One flow", detail: "from request to closure" },
    ],
    skills: ["Process redesign", "FRD", "RBAC", "BOM reconciliation", "PoC support"],
    accent: "amber",
  },
  {
    id: "onc",
    tag: "Fintech Build",
    title: "ONC: expense management with RBL Bank",
    org: "OpenDhi · RBL Bank",
    hook: "Expense reports die in inboxes. I drove the build of an app that scans bills and escalates late approvals.",
    problem:
      "Expenses stall when bills are typed in by hand, approvals go untracked and each card does one job. Employers needed one platform. Employees needed one card that can tell lunch from fuel.",
    actions: [
      "I drove the build of a web app for employers and a mobile app for employees, both on RBL Bank's multi-wallet RuPay prepaid card for meal, fuel, travel and reimbursement.",
      "I added text recognition (OCR) for bills, which cut manual data entry.",
      "I designed deadlines that escalate on their own, so no approval can quietly stall.",
    ],
    result: "40% less manual effort",
    impact: [
      { stat: "40%", detail: "less manual effort, because bills are scanned" },
      { stat: "Multi-wallet", detail: "one RuPay card for meal, fuel, travel, reimbursement and more" },
      { stat: "Active SLAs", detail: "late approvals escalate automatically" },
    ],
    skills: ["Product delivery", "Banking integration", "OCR", "SLA design", "Mobile + Web"],
    accent: "emerald",
  },
  {
    id: "cittaa",
    tag: "Market & Go-to-market",
    title: "CITTAA: finding the opening in a crowded market",
    org: "CITTAA · Hyderabad · Internship",
    hook: "Five competitors, one opening: catch it early. I compared them and took the target market to the founders.",
    problem:
      "CITTAA sells mental-health support to workplaces and schools, with a voice-AI product alongside it. Amaha, YourDOST, Lissun, Wysa and Lyra Health were already in the market. CITTAA had to pick who to sell to first and what to lead with.",
    actions: [
      "I studied India's workplace and school mental-health market, picked Hyderabad's global capability centres as the target, and took that to the founders.",
      "I compared what the five competitors offer and how they sell to businesses. The opening was early detection.",
      "I wrote 3 client case studies on corporate deployments to help sell the employee assistance programme, and built a careers portal on React and Firebase.",
    ],
    result: "One clear position: early detection",
    impact: [
      { stat: "5 rivals", detail: "compared on what they sell and how" },
      { stat: "3 case studies", detail: "written to support B2B sales" },
      { stat: "1 live portal", detail: "job board, applications and HR dashboard" },
    ],
    skills: ["Market research", "Segmentation", "Competitive benchmarking", "Sales enablement", "Firebase"],
    accent: "sky",
  },
];

/** What the SEL layer sits on, and the processes that run across it. */
export const selLandscape = {
  systems: [
    { short: "ERP", name: "Enterprise resource planning" },
    { short: "CRM", name: "Customer relationship management" },
    { short: "SCM", name: "Supply chain management" },
    { short: "WMS", name: "Warehouse management" },
    { short: "TMS", name: "Transport management" },
    { short: "HRMS", name: "Human resource management" },
    { short: "VMS", name: "Vendor management" },
    { short: "PLM", name: "Product lifecycle management" },
  ],
  processes: [
    { short: "P2P", name: "Procure to pay" },
    { short: "O2C", name: "Order to cash" },
    { short: "H2R", name: "Hire to retire" },
    { short: "R2R", name: "Record to report" },
  ],
};

export interface Project {
  id: string;
  name: string;
  subtitle: string;
  description: string;
  highlights: string[];
  stack: string[];
  github?: string;
  live?: string;
  size: "lg" | "md" | "sm"; // bento sizing
}

export const projects: Project[] = [
  {
    id: "praxis",
    name: "PRAXIS",
    subtitle: "Retail analytics & supply-chain platform",
    description:
      "I compared legacy supply-chain tools. The gap was replenishment visibility, so I wrote the PRD and built the MVP around it. Overstock risk fell about 25% and decisions got 35% faster. It now covers sales and CRM too, with AI recommendations on churn, pricing and stock moves.",
    highlights: ["~25% lower overstock risk", "35% faster decisions", "PRD → RICE → MVP"],
    stack: ["React 18", "TypeScript", "Flask", "Pandas", "XGBoost"],
    github: "https://github.com/ShivKumard0/Praxis",
    size: "lg",
  },
  {
    id: "capintel",
    name: "CapIntel",
    subtitle: "Company valuation in the browser",
    description:
      "The discounted cash flow valuation moves live with the growth and cost-of-capital sliders. A 5-year ratio engine flags what is slipping, and one click makes a research PDF. It has a sensitivity heatmap, live news sentiment and an AI analyst chat.",
    highlights: ["Live DCF sliders", "Sensitivity heatmap", "1-click PDF reports"],
    stack: ["Next.js 14", "TypeScript", "Zustand", "Framer Motion"],
    github: "https://github.com/ShivKumard0/CapIntel",
    size: "lg",
  },
  {
    id: "stress-monitor",
    name: "MINDMATE Monitor",
    subtitle: "My IEEE paper, running live at 1Hz",
    description:
      "A Raspberry Pi streams skin response, heart-rate variability, EEG, blood pressure and SpO₂ into one 0–100 Stress Score. The baseline adapts, and high stress raises an alert.",
    highlights: ["5-sensor fusion", "Research → product"],
    stack: ["FastAPI", "Next.js", "WebSockets", "Raspberry Pi"],
    github: "https://github.com/ShivKumard0/MINDMATE",
    size: "md",
  },
  {
    id: "vantage",
    name: "Vantage",
    subtitle: "Project-office dashboard",
    description:
      "It tracks stage gates, scores predicted risk (probability × impact) and maps how loaded each team is. The executive status report writes itself.",
    highlights: ["Live demo", "Risk scoring"],
    stack: ["React 18", "Vite"],
    github: "https://github.com/ShivKumard0/Vantage",
    live: "https://vantage-sigma.vercel.app/dashboard",
    size: "md",
  },
  {
    id: "xeno",
    name: "Xeno",
    subtitle: "Retail marketing command centre",
    description:
      "It runs multi-channel campaigns and automated journeys, flags at-risk customers and tracks loyalty liability. AI suggests a next move and predicts its ROI.",
    highlights: ["Live demo", "AI next-best-action"],
    stack: ["JavaScript"],
    github: "https://github.com/ShivKumard0/Xeno-Product-manager",
    live: "https://xeno-product-manager.vercel.app",
    size: "md",
  },
  {
    id: "mindmate-care",
    name: "MINDMATE Care",
    subtitle: "Mental-health platform",
    description:
      "MINDMATE's app side, scoped from 20+ student interviews. Students, parents and counsellors get portals with counselling chat and resources. It has admin tools, plus Jest and Selenium tests.",
    highlights: ["Live demo", "20+ user interviews"],
    stack: ["MongoDB", "Express", "React", "Node"],
    github: "https://github.com/ShivKumard0/PHYSIOLOGICAL-FULLSTACK-APPLICATION",
    live: "https://physiological-fullstack-application.vercel.app",
    size: "md",
  },
  {
    id: "konveyor",
    name: "konveyor",
    subtitle: "AI knowledge-transfer agent",
    description:
      "A Slack bot that onboards engineers. It answers from the docs and cites them, remembers the conversation and tracks where knowledge is thin.",
    highlights: ["Semantic Kernel", "Azure OpenAI"],
    stack: ["Azure", "Terraform", "Docker"],
    github: "https://github.com/ShivKumard0/konveyor",
    size: "md",
  },
  {
    id: "subcon",
    name: "Subcon Prototype",
    subtitle: "An 18-stage workflow you can click",
    description:
      "The L&T thinking as a prototype. It runs from request to bill-of-materials reconciliation, with 9 roles and maker-checker approvals. Plain HTML, no framework.",
    highlights: ["9 roles", "Maker-checker"],
    stack: ["HTML", "JS"],
    github: "https://github.com/ShivKumard0/SUBCONTRACTRING",
    size: "md",
  },
  {
    id: "cittaa-careers",
    name: "CITTAA Careers",
    subtitle: "A hiring platform for a mental-health startup",
    description:
      "Job posts have deadlines and archive themselves. A candidate's profile pre-fills the application. HR tracks applicants and schedules interviews from a dashboard, and the email notifications go out automatically.",
    highlights: ["Live site", "HR + candidate flows"],
    stack: ["React 18", "Vite", "Firebase", "EmailJS"],
    live: "https://cittaa-d3702.web.app",
    size: "lg",
  },
];

export const research = {
  heading: "Research",
  published: "Published in IEEE Xplore",
  title: "AI-Driven Real-Time Stress Prediction using Multimodal Physiological Signals",
  venue: "2025 IEEE International Conference on Sustainable Computing and Smart Systems (ICSCSS)",
  patent: "Now the basis of a patent filing",
  summary:
    "The paper's model reads five body signals against a baseline and adapts how much each sensor counts. Out comes one real-time Stress Score.",
  github: "https://github.com/ShivKumard0/Stress_Score-ICSCSS",
};

export interface TimelineItem {
  period: string;
  title: string;
  org: string;
  type: "work" | "education" | "leadership";
  points: string[];
}

export const timeline: TimelineItem[] = [
  {
    period: "Jun 2026 to Present",
    title: "Business Analyst",
    org: "OpenDhi, Hyderabad",
    type: "work",
    points: [
      "I redesigned L&T's sub-contracting flow, drove the build of an expense platform with RBL Bank, and was a major contributor to SEL.",
      "I research the market and write requirements, use cases and test cases for OpenDhi's SaaS in finance, HR, supply chain, procurement and product lifecycle.",
      "I developed marketing strategy and wrote the master research document \"Best Practices of AI in Marketing\".",
      "I ran multi-channel marketing and web requests in Agile sprints, with GA4, Search Console and Tag Manager. They contributed to ₹30L in monthly recurring revenue.",
    ],
  },
  {
    period: "May 2026 to Jun 2026",
    title: "Business Development Intern",
    org: "CITTAA, Hyderabad",
    type: "work",
    points: [
      "I studied India's workplace and school mental-health market for a voice-AI product and showed the founders who to target: Hyderabad's global capability centres.",
      "I compared Amaha, YourDOST, Lissun, Wysa and Lyra Health, and positioned early detection as what sets CITTAA apart.",
      "I also wrote 3 client case studies for B2B sales and built the careers portal.",
    ],
  },
  {
    period: "2022 to 2026",
    title: "B.Tech, Computer Science",
    org: "Vellore Institute of Technology, Chennai",
    type: "education",
    points: [
      "An IEEE paper and a patent filing by final year.",
      "Vice President, IEEE Robotics & Automation Society. I led 8+ members, ran 18+ events and head-organised RASCADE, a 200+ person international hackathon.",
      "Vice President, HackClub VIT. I head-organised HackNight\u00a0'25, a 500+ person national hackathon.",
      "Mentor, IEEE YESIST12 2024: 3 finalist teams.",
    ],
  },
];

export const skillGroups = [
  {
    title: "Product",
    accent: "violet",
    skills: [
      "Product strategy", "Roadmapping", "PRD", "Discovery", "RICE / MoSCoW",
      "Competitive analysis", "Go-to-market", "Prototyping",
    ],
  },
  {
    title: "Analytics",
    accent: "sky",
    skills: [
      "SQL", "A/B testing", "Product analytics", "Funnel analysis",
      "KPIs / OKRs / North Star", "Excel / Sheets", "Power BI", "Mixpanel", "GA4",
    ],
  },
  {
    title: "Delivery",
    accent: "emerald",
    skills: [
      "Agile / Scrum", "Sprint planning", "Backlog grooming", "BRD / FRD",
      "Use cases & test cases", "UAT", "Gap analysis", "Jira", "Confluence",
    ],
  },
  {
    title: "Technical & AI",
    accent: "amber",
    skills: [
      "Python", "TypeScript", "React", "Node.js", "PostgreSQL", "MongoDB",
      "APIs & integrations", "Docker", "LLMs & AI agents", "Prompt engineering",
      "LangChain", "XGBoost", "Figma", "Postman",
    ],
  },
];

export const galleryPhotos: { src: string; caption: string; tag: string; tall?: boolean; square?: boolean }[] = [
  { src: "/gallery/event-01.jpg", caption: "Hosting from the VIT Chennai podium, IEEE RAS session", tag: "STAGE" },
  { src: "/gallery/event-03.jpg", caption: "RASCADE hackathon floor, full house under the IEEE RAS banner", tag: "RASCADE" },
  { src: "/gallery/event-07.jpg", caption: "On the floor at HackNight\u00a0'25", tag: "HACKNIGHT", tall: true },
  { src: "/gallery/event-05.jpg", caption: "Packed auditorium at HackNight\u00a0'25, Hack Club VIT Chennai", tag: "HACKNIGHT" },
  { src: "/gallery/event-11.jpg", caption: "HackNight\u00a0'25, everyone together", tag: "HACKNIGHT" },
  { src: "/gallery/event-02.jpg", caption: "Running the show at RASCADE, IEEE RAS hackathon", tag: "RASCADE", tall: true },
  { src: "/gallery/event-04.jpg", caption: "RASCADE closing, organisers and volunteers on stage", tag: "RASCADE" },
  { src: "/gallery/event-12.jpg", caption: "On stage at HackNight\u00a0'25, with the team", tag: "HACKNIGHT", square: true },
  { src: "/gallery/event-15.jpg", caption: "The team behind HackNight\u00a0'25", tag: "HACKNIGHT" },
  { src: "/gallery/event-13.jpg", caption: "Mission Data Impossible, all of us on stage", tag: "IEEE" },
  { src: "/gallery/event-14.jpg", caption: "The IEEE RAS stall, with our homemade robot", tag: "IEEE" },
  { src: "/gallery/event-10.jpg", caption: "IEEE Robotics & Automation Society core team", tag: "IEEE" },
];

export const certifications = [
  "IBM Generative AI with watsonx",
  "Anthropic Claude Code",
];

export const howIThink = [
  {
    step: "01",
    title: "Find the real problem",
    text: "I map the process as it runs today before I draw a better one, and I do it with the people who live in it. The gap between the documented workflow and the real one is usually where the product is.",
  },
  {
    step: "02",
    title: "Prioritise ruthlessly",
    text: "RICE and MoSCoW give me permission to say no. The PRAXIS MVP started from one gap, replenishment visibility, and nothing else.",
  },
  {
    step: "03",
    title: "Prototype before promising",
    text: "I put AI-assisted prototypes in front of stakeholders, CXOs included, before anyone commits to production code. Being wrong is cheaper at that stage.",
  },
  {
    step: "04",
    title: "Measure what ships",
    text: "On L&T that meant 40% better process efficiency and 35% less wastage and reconciliation effort. I want the number agreed before the build starts, so we know what to check after.",
  },
];

export const faqs = [
  {
    q: "Why product, after business analysis",
    a: "I already do the first half of the job: discovery, process mapping, specs and user testing. I want to own the rest, from the roadmap and its trade-offs to the metric that says it worked.",
  },
  {
    q: "The team I'm looking for",
    a: "A B2B SaaS or fintech product team where an APM or junior PM owns one surface from discovery to delivery, with a senior PM to learn from. The quality of the problems matters more to me than the size of the logo.",
  },
  {
    q: "What I've already done",
    a: "I've written requirements for ERP, CRM and supply-chain work with clients like L&T and RBL Bank, shown proofs of concept to CXOs, and seen what happens to a spec once people start testing it. I also build, so my PRDs come with working prototypes.",
  },
  {
    q: "Where I am, and where I'd work",
    a: "I'm at OpenDhi in Hyderabad now. I'm open to roles anywhere in India and to remote-first teams.",
  },
];

/** A sample request, the way it arrives and the part worth keeping. */
export const request = {
  before: "Hi, as discussed, we basically need some sort of dashboard ASAP so",
  kept: "the store team can see what is still out before month end.",
  after: "The store team can see what is still out before month end.",
};

/** The one-minute version. `id` is the section each line of work leads to. */
export const minute = {
  work: [
    { id: "case-sel", name: "SEL", line: "One layer over eight kinds of enterprise system", result: "Up to 40% lower cost, estimated" },
    { id: "case-lnt", name: "L&T", line: "Sub-contracting, end to end", result: "40% better process efficiency" },
    { id: "case-onc", name: "ONC", line: "Expenses with RBL Bank", result: "40% less manual effort" },
    { id: "case-cittaa", name: "CITTAA", line: "Five competitors compared", result: "One clear position: early detection" },
  ],
  also: [
    "IEEE paper, now the basis of a patent filing",
    "Nine projects I built",
    "HackNight\u00a0'25, a 500+ person hackathon I head-organised",
    "Looking for a B2B SaaS or fintech team",
  ],
  open: "Open to Product, Analyst and Business Analyst roles, anywhere in India.",
};
