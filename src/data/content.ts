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
  location: "Hyderabad, India",
  email: "shivkumard1824@gmail.com",
  phone: "+91 91319 85377",
  linkedin: "https://www.linkedin.com/in/shivkumard",
  github: "https://github.com/ShivKumard0",
  resumeUrl: "/Dunna_Shiv_Kumar_Resume.pdf",
  availability: "Open to Product roles",
  about: [
    "My final-year research combined heart-rate variability, EDA, EEG and other signals into one real-time Stress Score. It was published at IEEE ICSCSS 2025, became the basis of a patent filing, and led to MINDMATE, an app I scoped from 20+ student interviews.",
    "I'm now a Business Analyst at OpenDhi in Hyderabad, working on enterprise SaaS. I redesigned L&T's sub-contracting flow, drove the build of an expense platform with RBL Bank, and helped define a layer that runs journeys across ERP, HR and CRM without touching the core systems. I presented that proof of concept to CXOs.",
    "Next I want a product role where I own a problem from discovery to the dashboard that shows whether it worked.",
  ],
};

export const metrics = [
  { value: 40, suffix: "%", label: "better process efficiency on L&T's sub-contracting flow" },
  { value: 35, suffix: "%", label: "less material wastage and reconciliation effort" },
  { value: 30, suffix: "L", prefix: "₹", label: "monthly recurring revenue my marketing sprints contributed to" },
  { value: 1, suffix: "", label: "IEEE publication, now the basis of a patent filing" },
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
  skills: string[];
  accent: string; // tailwind-safe accent key
}

export const caseStudies: CaseStudy[] = [
  {
    id: "sel",
    tag: "0 → 1 Product",
    title: "SEL: one layer over every system",
    org: "OpenDhi · Enterprise manufacturing clients (L&T, Triveni Turbine, SS Power)",
    hook: "Nobody rips out their ERP. So I specified and prototyped a layer that sits on top.",
    problem:
      "SEL stands for Single Enterprise Landscape. Enterprise teams juggle ERP, HR and CRM systems with separate logins, duplicated access management and slow cross-system journeys. Replacing those systems is a non-starter. The business runs on them.",
    actions: [
      "On the project from inception: mapped how work runs today and how it should run across client systems, to define one AI-governed layer that runs journeys over ERP, HR and CRM without modifying the core systems.",
      "Wrote the business and functional requirements for the layer, assessing impact on existing workflows and consolidating user access in one place.",
      "Built the initial proof of concept through AI-assisted rapid prototyping and presented the cross-system data and process flow to CXO leadership; validated requirements with stakeholders and supported user acceptance testing.",
    ],
    result: "Demoed to CXO leadership",
    impact: [
      { stat: "1 governed layer", detail: "over ERP, HR and CRM, core systems untouched" },
      { stat: "Licence optimisation", detail: "access consolidated in one place, cutting turnaround time across systems" },
      { stat: "CXO demo", detail: "proof of concept built and presented to CXO leadership" },
    ],
    skills: ["Process mapping", "BRD/FRD", "AI prototyping", "Stakeholder management", "UAT"],
    accent: "violet",
  },
  {
    id: "lnt",
    tag: "Process Redesign",
    title: "L&T: sub-contracting, end to end",
    org: "OpenDhi · Larsen & Toubro",
    hook: "Six hand-offs, one flow, and every quantity checked against the bill of materials.",
    problem:
      "Sub-contracted material passes through six steps: request, purchase order, material issue, gate outward, inward receipt and closure. The quantities have to agree at the end of it.",
    actions: [
      "Redesigned the complete flow from request through closure, with reconciliation built into the process itself.",
      "Reconciled issued, consumed, returned and scrap quantities against bill-of-materials ratios.",
      "Wrote the functional requirements and the role-based access rules, and supported L&T's proof-of-concept testing.",
    ],
    result: "40% better process efficiency",
    impact: [
      { stat: "40%", detail: "improvement in process efficiency" },
      { stat: "35%", detail: "less material wastage & reconciliation effort" },
      { stat: "End-to-end", detail: "one flow from request to closure" },
    ],
    skills: ["Process redesign", "FRD", "RBAC", "BOM reconciliation", "PoC support"],
    accent: "amber",
  },
  {
    id: "onc",
    tag: "Fintech Build",
    title: "ONC: expense management with RBL Bank",
    org: "OpenDhi · RBL Bank",
    hook: "Expense reports die in inboxes. We added bill scanning and deadlines that escalate.",
    problem:
      "Corporate expense programmes stall on manual bill capture, untracked approvals and single-purpose cards. Employers needed one platform; employees needed one card that understands context.",
    actions: [
      "Drove the end-to-end build of the employer web app and employee mobile app, integrated with RBL Bank's multi-wallet RuPay prepaid card for meal, fuel, travel, reimbursement and other purpose wallets.",
      "Added an OCR module that reads bills, which cut the manual data entry.",
      "Designed deadlines that escalate on their own, so an approval can't silently stall.",
    ],
    result: "40% less manual effort",
    impact: [
      { stat: "40%", detail: "reduction in manual effort via OCR bill capture" },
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
    hook: "Five competitors benchmarked. One opening: catch it early.",
    problem:
      "CITTAA sells mental-health support to workplaces and schools, with a voice-AI product alongside it. Amaha, YourDOST, Lissun, Wysa and Lyra Health were already in the market. Who should it sell to first, and what should it lead with?",
    actions: [
      "Analysed India's workplace and school mental-health market, identified Hyderabad's global capability centres as the target segment and presented it to the founders.",
      "Benchmarked the offerings and B2B sales channels of five competitors, identifying early detection as the differentiation opportunity.",
      "Authored 3 client case studies on corporate deployments to support B2B sales of the employee assistance programme, and built a careers portal on React + Firebase.",
    ],
    result: "One clear position: early detection",
    impact: [
      { stat: "5 rivals", detail: "benchmarked on offering and B2B sales channel" },
      { stat: "3 case studies", detail: "written to support B2B sales" },
      { stat: "1 live portal", detail: "job board, applications and HR dashboard" },
    ],
    skills: ["Market research", "Segmentation", "Competitive benchmarking", "Sales enablement", "Firebase"],
    accent: "sky",
  },
];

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
      "Competitive analysis of legacy supply-chain tools, a PRD, and an MVP prioritised around one gap: replenishment visibility. Overstock risk down about 25%, decisions 35% faster. It has since grown to cover sales and CRM, with AI recommendations on churn, pricing and stock moves.",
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
      "Interactive discounted cash flow valuation with live cost-of-capital and growth sliders, a sensitivity heatmap, a 5-year ratio engine that flags deteriorating metrics, live news sentiment, an AI analyst chat and one-click equity-research PDF reports.",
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
      "Streams 5 physiological sensors (EDA, HRV, EEG, BP, SpO₂) from a Raspberry Pi over WebSockets into a fused 0–100 Stress Score with adaptive, journal-anchored baselines and high-stress alerts.",
    highlights: ["5-sensor fusion", "Research → product"],
    stack: ["FastAPI", "Next.js", "WebSockets", "Raspberry Pi"],
    github: "https://github.com/ShivKumard0/MINDMATE",
    size: "md",
  },
  {
    id: "vantage",
    name: "Vantage",
    subtitle: "PMO intelligence dashboard",
    description:
      "Stage-gate governance tracking, predictive risk scoring (probability × impact), team utilisation heatmaps and auto-generated executive status reports.",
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
      "Multi-channel campaigns, automated customer journeys, at-risk segmentation, loyalty-liability tracking and an AI next-best-action panel with predicted ROI.",
    highlights: ["Live demo", "AI next-best-action"],
    stack: ["JavaScript"],
    github: "https://github.com/ShivKumard0/Xeno-Product-manager",
    live: "https://xeno-product-manager.vercel.app",
    size: "md",
  },
  {
    id: "mindmate-care",
    name: "MINDMATE Care",
    subtitle: "Mental-health platform on MERN",
    description:
      "The app side of MINDMATE: portals for students, parents and counsellors, with counselling chat, resources and admin tools. Scoped from 20+ student interviews and tested with Jest and Selenium.",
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
      "Slack bot that onboards engineers: RAG over docs with citations, multi-turn memory, and a knowledge-gap analyser tracking per-domain confidence.",
    highlights: ["Semantic Kernel", "Azure OpenAI"],
    stack: ["Azure", "Terraform", "Docker"],
    github: "https://github.com/ShivKumard0/konveyor",
    size: "md",
  },
  {
    id: "subcon",
    name: "Subcon Prototype",
    subtitle: "18-stage workflow, clicked not typed",
    description:
      "The L&T thinking as a clickable prototype: request → approval → picking → gate-out → return → BOM reconciliation, with 9 roles and maker-checker approvals. Plain HTML, no framework.",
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
      "End-to-end recruitment portal: job board with deadline and auto-archive logic, candidate profiles that pre-fill applications, an HR dashboard with applicant tracking, interview scheduling and automated email notifications.",
    highlights: ["Live site", "HR + candidate flows"],
    stack: ["React 18", "Vite", "Firebase", "EmailJS"],
    live: "https://cittaa-d3702.web.app",
    size: "lg",
  },
];

export const research = {
  title: "AI-Driven Real-Time Stress Prediction using Multimodal Physiological Signals",
  venue: "IEEE ICSCSS 2025 · Published in IEEE Xplore",
  patent: "Now the basis of a patent filing",
  summary:
    "Fused HRV, EDA, EEG, SpO₂ and BP into a baseline-normalised Stress Score with adaptive sensor weighting for real-time stress detection.",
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
      "Market research, requirements, use cases and test cases for OpenDhi's SaaS platforms, across finance, HR, supply chain, procurement and product lifecycle.",
      "Developed marketing strategy; authored the master research document \"Best Practices of AI in Marketing\".",
      "Managed multi-channel marketing and web requests in Agile sprints (GA4, GSC, GTM), contributing to ₹30L in monthly recurring revenue.",
    ],
  },
  {
    period: "May 2026 to Jun 2026",
    title: "Business Development Intern",
    org: "CITTAA, Hyderabad",
    type: "work",
    points: [
      "Analysed India's workplace & school mental-health market for a voice-AI product, identified Hyderabad's global capability centres as the target segment and presented to the founders.",
      "Benchmarked Amaha, YourDOST, Lissun, Wysa and Lyra Health and positioned early detection as CITTAA's differentiator.",
      "Authored 3 client case studies supporting B2B sales of the employee assistance programme.",
    ],
  },
  {
    period: "2022 to 2026",
    title: "B.Tech, Computer Science",
    org: "Vellore Institute of Technology, Chennai",
    type: "education",
    points: [
      "Published IEEE researcher and patent filer by final year.",
      "Vice President, IEEE Robotics & Automation Society: led 8+ members, ran 18+ events, head-organised RASCADE international hackathon (200+ participants).",
      "Vice President, HackClub VIT: head-organised HackNight 25, a national hackathon with 500+ participants.",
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

export const galleryPhotos: { src: string; caption: string; tag: string; tall?: boolean }[] = [
  { src: "/gallery/event-01.jpg", caption: "Hosting from the VIT Chennai podium, IEEE RAS session", tag: "STAGE" },
  { src: "/gallery/event-03.jpg", caption: "RASCADE hackathon floor, full house under the IEEE RAS banner", tag: "RASCADE" },
  { src: "/gallery/event-07.jpg", caption: "On the floor at HackNight '25", tag: "HACKNIGHT", tall: true },
  { src: "/gallery/event-05.jpg", caption: "Packed auditorium at HackNight '25, Hack Club VIT Chennai", tag: "HACKNIGHT" },
  { src: "/gallery/event-02.jpg", caption: "Running the show at RASCADE, IEEE RAS hackathon", tag: "RASCADE" },
  { src: "/gallery/event-04.jpg", caption: "RASCADE closing, organisers and volunteers on stage", tag: "RASCADE" },
  { src: "/gallery/event-09.jpg", caption: "Hack Club VIT Chennai crew under the h. marquee", tag: "HACKNIGHT" },
  { src: "/gallery/event-08.jpg", caption: "The team behind HackNight '25", tag: "HACKNIGHT" },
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
