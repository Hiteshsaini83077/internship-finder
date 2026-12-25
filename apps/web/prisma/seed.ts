import crypto from "node:crypto";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

function normalize(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function makeDedupeHash(company: string, title: string, location: string): string {
  const key = `${normalize(company)}|${normalize(title)}|${normalize(location)}`;
  return crypto.createHash("sha256").update(key).digest("hex");
}

function isSqlite(): boolean {
  const provider = (process.env.DATABASE_PROVIDER || "").toLowerCase();
  if (provider === "sqlite") return true;
  return (process.env.DATABASE_URL || "").toLowerCase().startsWith("file:");
}

function encodeList(values: string[]): never {
  return (isSqlite() ? JSON.stringify(values) : values) as unknown as never;
}

function daysAgo(days: number): Date {
  const base = new Date();
  if (days === 0) {
    // Place "New Today" listings cleanly within the last 24 hours
    base.setHours(base.getHours() - 3);
    return base;
  }
  base.setDate(base.getDate() - days);
  return base;
}

interface SeedItem {
  title: string;
  company: string;
  source: "Internshala" | "Indeed" | "Naukri" | "PublicAPI";
  applyUrl: string;
  location: string;
  mode: "Remote" | "Hybrid" | "Onsite";
  stipendMin: number;
  stipendMax: number;
  stipendText: string;
  duration: string;
  domain:
    | "Web Development"
    | "Python Developer"
    | "Full Stack"
    | "AI/ML"
    | "Data Science"
    | "Cybersecurity"
    | "Backend";
  daysAgo: number;
  rawDescription: string;
  summary: string;
  mustHaveSkills: string[];
  niceToHaveSkills: string[];
  resumeChecklist: string[];
}

const SEED_INTERNSHIPS: SeedItem[] = [
  // --- Web Development (4) ---
  {
    title: "Frontend Web Development Intern",
    company: "PixelCraft Studio",
    source: "Internshala",
    applyUrl: "https://internshala.com/internships/web-development-internship/",
    location: "Bengaluru / Remote",
    mode: "Remote",
    stipendMin: 12000,
    stipendMax: 18000,
    stipendText: "₹12,000 - ₹18,000/month",
    duration: "3 Months",
    domain: "Web Development",
    daysAgo: 1,
    rawDescription:
      "Build responsive landing pages and SaaS UI screens using React, Next.js, TypeScript, and Tailwind CSS. Collaborate with designers in Figma, integrate REST APIs, and optimize Core Web Vitals.",
    summary:
      "You will build responsive marketing pages and dashboard interfaces for SaaS clients using React and Tailwind CSS. Great fit for students who enjoy translating Figma designs into fast, accessible web apps.",
    mustHaveSkills: ["React", "TypeScript", "Tailwind CSS", "HTML", "CSS"],
    niceToHaveSkills: ["Next.js", "Figma", "Responsive Design"],
    resumeChecklist: [
      "Link 2 deployed React or Next.js projects with live previews",
      "Highlight mobile responsiveness and Lighthouse performance scores",
      "Mention experience consuming REST APIs with loading and error states",
    ],
  },
  {
    title: "React.js UI Intern",
    company: "ZestPay Technologies",
    source: "Naukri",
    applyUrl: "https://www.naukri.com/react-js-internship-jobs",
    location: "Mumbai",
    mode: "Hybrid",
    stipendMin: 20000,
    stipendMax: 25000,
    stipendText: "₹20,000 - ₹25,000/month",
    duration: "6 Months",
    domain: "Web Development",
    daysAgo: 3,
    rawDescription:
      "Join ZestPay's merchant dashboard team to build reusable React components, manage form state, write Jest unit tests, and ship pixel-perfect fintech flows.",
    summary:
      "You will contribute to merchant-facing fintech dashboards built with React, JavaScript, and modern state management. Ideal for B.Tech students looking for production UI and testing experience.",
    mustHaveSkills: ["React", "JavaScript", "HTML", "CSS", "Git"],
    niceToHaveSkills: ["TypeScript", "Jest", "REST API"],
    resumeChecklist: [
      "Showcase reusable component libraries or dashboard UI projects",
      "Include any unit testing work using Jest or React Testing Library",
      "Highlight Git/PR collaboration from college clubs or open source",
    ],
  },
  {
    title: "Next.js Web Engineer Intern",
    company: "LaunchPad Labs",
    source: "PublicAPI",
    applyUrl: "https://remotive.com/remote-jobs/software-dev",
    location: "Remote (India)",
    mode: "Remote",
    stipendMin: 15000,
    stipendMax: 22000,
    stipendText: "₹15,000 - ₹22,000/month",
    duration: "3 Months",
    domain: "Web Development",
    daysAgo: 4,
    rawDescription:
      "Ship SEO-friendly App Router pages in Next.js 14+, integrate headless CMS endpoints, implement accessible components, and deploy previews on Vercel.",
    summary:
      "You will develop SEO-optimized App Router web applications in Next.js for early-stage startup clients. Strong focus on TypeScript, clean component composition, and web accessibility.",
    mustHaveSkills: ["Next.js", "React", "TypeScript", "Tailwind CSS"],
    niceToHaveSkills: ["GraphQL", "Playwright", "CI/CD"],
    resumeChecklist: [
      "Mention App Router, Server Components, or SSR/SSG in a project",
      "Add SEO and Core Web Vitals metrics you improved",
      "Include your GitHub with clean TypeScript commits",
    ],
  },
  {
    title: "Junior Frontend Developer Intern",
    company: "KalaDigital Solutions",
    source: "Indeed",
    applyUrl: "https://in.indeed.com/jobs?q=web+developer+intern",
    location: "Jaipur",
    mode: "Onsite",
    stipendMin: 0,
    stipendMax: 0,
    stipendText: "Unpaid",
    duration: "2 Months",
    domain: "Web Development",
    daysAgo: 9,
    rawDescription:
      "Assist our web agency in creating responsive websites using HTML, CSS, JavaScript, and basic Vue.js or React components for local SMB clients.",
    summary:
      "An entry-level agency internship focused on building static and interactive client websites from scratch. Well suited for 2nd-year students looking for their first structured internship certificate.",
    mustHaveSkills: ["HTML", "CSS", "JavaScript", "Responsive Design"],
    niceToHaveSkills: ["Vue.js", "React", "Git"],
    resumeChecklist: [
      "Include a personal portfolio website link",
      "Show 2-3 clean HTML/CSS/JS clones or client mockups",
      "Mention browser DevTools debugging and responsive CSS grids",
    ],
  },

  // --- Python Developer (4) ---
  {
    title: "Python Automation & API Intern",
    company: "DataWeave Systems",
    source: "Internshala",
    applyUrl: "https://internshala.com/internships/python-django-internship/",
    location: "Pune / Remote",
    mode: "Remote",
    stipendMin: 15000,
    stipendMax: 20000,
    stipendText: "₹15,000 - ₹20,000/month",
    duration: "3 Months",
    domain: "Python Developer",
    daysAgo: 2,
    rawDescription:
      "Write Python web scrapers, data cleanup scripts, and FastAPI microservices to power e-commerce price intelligence pipelines. Work with PostgreSQL and scheduled Celery tasks.",
    summary:
      "You will automate data collection and expose clean JSON endpoints using Python, FastAPI, and PostgreSQL. Great match if you have built web scrapers, bots, or small REST APIs in Python.",
    mustHaveSkills: ["Python", "FastAPI", "SQL", "REST API"],
    niceToHaveSkills: ["Docker", "Redis", "Celery"],
    resumeChecklist: [
      "Highlight a Python REST API or automation script project",
      "Mention SQL schema design and query optimization",
      "Note any experience with async HTTPX, BeautifulSoup, or scheduling",
    ],
  },
  {
    title: "Django Backend & Python Intern",
    company: "HealthBridge India",
    source: "Naukri",
    applyUrl: "https://www.naukri.com/python-internship-jobs",
    location: "Hyderabad",
    mode: "Hybrid",
    stipendMin: 18000,
    stipendMax: 24000,
    stipendText: "₹18,000 - ₹24,000/month",
    duration: "6 Months",
    domain: "Python Developer",
    daysAgo: 5,
    rawDescription:
      "Develop patient appointment APIs using Django REST Framework, PostgreSQL, and Pytest. Write migrations, optimize ORM queries, and document endpoints.",
    summary:
      "You will build healthcare scheduling APIs and admin tools using Django and PostgreSQL. Ideal for students comfortable with OOP in Python and relational databases.",
    mustHaveSkills: ["Python", "Django", "PostgreSQL", "REST API", "Git"],
    niceToHaveSkills: ["Pytest", "Docker", "AWS"],
    resumeChecklist: [
      "List a Django or Flask project with user authentication",
      "Show database modeling (ER diagrams or migrations)",
      "Mention automated unit testing with Pytest or unittest",
    ],
  },
  {
    title: "Python Scripting & Flask Intern",
    company: "FinEdge Analytics",
    source: "Indeed",
    applyUrl: "https://in.indeed.com/jobs?q=python+intern",
    location: "Noida",
    mode: "Onsite",
    stipendMin: 10000,
    stipendMax: 15000,
    stipendText: "₹10,000 - ₹15,000/month",
    duration: "4 Months",
    domain: "Python Developer",
    daysAgo: 6,
    rawDescription:
      "Maintain internal Flask utilities that automate Excel/CSV financial reporting, reconcile SQL records, and generate PDF statements.",
    summary:
      "You will automate internal finance reporting workflows using Python, Flask, Pandas, and SQL. Great for students who enjoy practical backend scripting and data wrangling.",
    mustHaveSkills: ["Python", "Flask", "SQL", "Pandas"],
    niceToHaveSkills: ["Excel", "Linux", "Docker"],
    resumeChecklist: [
      "Quantify time saved by any Python automation script you built",
      "Show CSV/JSON/Excel parsing experience using Pandas",
      "Include SQL joins and aggregation coursework or projects",
    ],
  },
  {
    title: "Remote Python Developer Intern",
    company: "OpenOrbit Tech",
    source: "PublicAPI",
    applyUrl: "https://www.arbeitnow.com/jobs",
    location: "Remote",
    mode: "Remote",
    stipendMin: 22000,
    stipendMax: 30000,
    stipendText: "₹22,000 - ₹30,000/month",
    duration: "3 Months",
    domain: "Python Developer",
    daysAgo: 1,
    rawDescription:
      "Build typed Python CLI tools and FastAPI webhooks for a developer observability SaaS. Write clean Pydantic models, async tests, and GitHub Actions workflows.",
    summary:
      "You will contribute to typed Python APIs and developer CLI utilities for a distributed SaaS engineering team. Strong emphasis on clean architecture, Pydantic validation, and CI/CD.",
    mustHaveSkills: ["Python", "FastAPI", "Git", "REST API", "Pytest"],
    niceToHaveSkills: ["Docker", "CI/CD", "PostgreSQL"],
    resumeChecklist: [
      "Emphasize type annotations, Pydantic, or async Python usage",
      "Link to open-source PRs or well-tested GitHub repos",
      "Mention CI/CD pipelines (GitHub Actions) if used",
    ],
  },

  // --- Full Stack (4) ---
  {
    title: "Full Stack Engineer Intern (MERN)",
    company: "QuickCart Commerce",
    source: "Internshala",
    applyUrl: "https://internshala.com/internships/full-stack-development-internship/",
    location: "Bengaluru",
    mode: "Hybrid",
    stipendMin: 20000,
    stipendMax: 30000,
    stipendText: "₹20,000 - ₹30,000/month",
    duration: "6 Months",
    domain: "Full Stack",
    daysAgo: 0,
    rawDescription:
      "Work across React, Node.js, Express.js, and MongoDB to build seller inventory tools, order tracking pages, and JWT-authenticated REST APIs.",
    summary:
      "You will own end-to-end features across the merchant web app and Node.js backend using the MERN stack. Excellent opportunity for pre-final-year students seeking a PPO track.",
    mustHaveSkills: ["React", "Node.js", "Express.js", "MongoDB", "JavaScript"],
    niceToHaveSkills: ["TypeScript", "Redis", "JWT"],
    resumeChecklist: [
      "Feature a complete MERN app with auth, CRUD, and deployment",
      "Explain how you secured routes (JWT/cookies/validation)",
      "Note MongoDB indexing or aggregation pipelines you built",
    ],
  },
  {
    title: "Full Stack TypeScript Intern",
    company: "StackFlow SaaS",
    source: "PublicAPI",
    applyUrl: "https://remotive.com/remote-jobs/software-dev",
    location: "Remote (India)",
    mode: "Remote",
    stipendMin: 25000,
    stipendMax: 35000,
    stipendText: "₹25,000 - ₹35,000/month",
    duration: "6 Months",
    domain: "Full Stack",
    daysAgo: 2,
    rawDescription:
      "Ship customer-facing workflow builders using Next.js, TypeScript, Prisma, and PostgreSQL. Own database migrations, API routes, and Tailwind UI components.",
    summary:
      "You will build full-stack B2B SaaS features in a modern TypeScript monorepo using Next.js, Prisma, and PostgreSQL. Perfect for students who can ship independently from schema to UI.",
    mustHaveSkills: ["Next.js", "TypeScript", "PostgreSQL", "Prisma", "Tailwind CSS"],
    niceToHaveSkills: ["Docker", "AWS", "Playwright"],
    resumeChecklist: [
      "Link a live full-stack Next.js + Prisma + Postgres project",
      "Describe relational schema design decisions in bullet points",
      "Highlight TypeScript strict-mode and Zod validation usage",
    ],
  },
  {
    title: "Software Development Intern (Full Stack)",
    company: "EduSphere Learning",
    source: "Naukri",
    applyUrl: "https://www.naukri.com/full-stack-developer-internship-jobs",
    location: "Gurugram",
    mode: "Hybrid",
    stipendMin: 16000,
    stipendMax: 22000,
    stipendText: "₹16,000 - ₹22,000/month",
    duration: "3 Months",
    domain: "Full Stack",
    daysAgo: 5,
    rawDescription:
      "Build interactive quiz modules and analytics dashboards using React on the frontend and Python FastAPI + MySQL on the backend.",
    summary:
      "You will pair a React frontend with Python FastAPI services to deliver student assessment features. Good crossover role if you know both JavaScript and Python.",
    mustHaveSkills: ["React", "Python", "FastAPI", "SQL", "Git"],
    niceToHaveSkills: ["MySQL", "Docker", "Tailwind CSS"],
    resumeChecklist: [
      "Show a project combining a React frontend with a Python API",
      "Highlight CORS, auth, and API contract design",
      "Mention measurable load times or active student/club users",
    ],
  },
  {
    title: "Product Engineering Intern",
    company: "ShipFast Logistics",
    source: "Indeed",
    applyUrl: "https://in.indeed.com/jobs?q=full+stack+intern",
    location: "Chennai",
    mode: "Onsite",
    stipendMin: 18000,
    stipendMax: 25000,
    stipendText: "₹18,000 - ₹25,000/month",
    duration: "4 Months",
    domain: "Full Stack",
    daysAgo: 7,
    rawDescription:
      "Develop real-time shipment status trackers using React, Node.js, WebSockets, and PostgreSQL for our logistics operations center.",
    summary:
      "You will build real-time fleet and shipment tracking screens backed by Node.js and WebSockets. Strong fit for builders who enjoy responsive ops tools and live updates.",
    mustHaveSkills: ["React", "Node.js", "PostgreSQL", "REST API", "WebSockets"],
    niceToHaveSkills: ["TypeScript", "Docker", "Redis"],
    resumeChecklist: [
      "Mention any real-time project (Socket.IO/WebSockets/SSE)",
      "Include PostgreSQL schema design and query basics",
      "Add deployed demo links with test credentials",
    ],
  },

  // --- AI/ML (4) ---
  {
    title: "Generative AI & LLM Intern",
    company: "NeuroSpark AI",
    source: "Internshala",
    applyUrl: "https://internshala.com/internships/machine-learning-internship/",
    location: "Bengaluru / Remote",
    mode: "Remote",
    stipendMin: 25000,
    stipendMax: 40000,
    stipendText: "₹25,000 - ₹40,000/month",
    duration: "6 Months",
    domain: "AI/ML",
    daysAgo: 0,
    rawDescription:
      "Design RAG pipelines with Python, LangChain, vector databases, and Gemini/LLM APIs. Evaluate hallucination rates, build FastAPI inference endpoints, and prototype demos in Streamlit.",
    summary:
      "You will build and evaluate production RAG and LLM agent workflows wrapped behind FastAPI services. Great opportunity for B.Tech students with applied GenAI project experience.",
    mustHaveSkills: ["Python", "LLMs", "RAG", "LangChain", "FastAPI"],
    niceToHaveSkills: ["Hugging Face", "Streamlit", "Docker"],
    resumeChecklist: [
      "Highlight a working RAG chatbot or document QA project",
      "Mention evaluation metrics (precision, faithfulness, latency)",
      "Include API deployment details (FastAPI, Streamlit, or Gradio)",
    ],
  },
  {
    title: "Machine Learning Research Intern",
    company: "VisionPulse Labs",
    source: "Naukri",
    applyUrl: "https://www.naukri.com/machine-learning-internship-jobs",
    location: "Bengaluru",
    mode: "Onsite",
    stipendMin: 30000,
    stipendMax: 50000,
    stipendText: "₹30,000 - ₹50,000/month",
    duration: "6 Months",
    domain: "AI/ML",
    daysAgo: 2,
    rawDescription:
      "Train and quantize object-detection models using PyTorch and OpenCV for industrial quality inspection. Track experiments with MLflow and write reproducible notebooks.",
    summary:
      "You will train and benchmark computer vision models in PyTorch for real-world defect detection cameras. Best suited for students with deep learning coursework and GPU training projects.",
    mustHaveSkills: ["Python", "PyTorch", "OpenCV", "Computer Vision", "NumPy"],
    niceToHaveSkills: ["MLflow", "Docker", "Linux"],
    resumeChecklist: [
      "Show vision model metrics (mAP, F1, inference FPS)",
      "Mention PyTorch training loops, augmentation, or transfer learning",
      "Link a Kaggle notebook, paper summary, or GitHub repo",
    ],
  },
  {
    title: "NLP & Applied ML Intern",
    company: "VernacAI",
    source: "Indeed",
    applyUrl: "https://in.indeed.com/jobs?q=machine+learning+intern",
    location: "Hyderabad / Hybrid",
    mode: "Hybrid",
    stipendMin: 20000,
    stipendMax: 28000,
    stipendText: "₹20,000 - ₹28,000/month",
    duration: "4 Months",
    domain: "AI/ML",
    daysAgo: 4,
    rawDescription:
      "Fine-tune multilingual transformer models for Indian language sentiment and intent classification using Hugging Face, PyTorch, and Scikit-learn.",
    summary:
      "You will curate datasets and fine-tune NLP models for regional Indian language customer support pipelines. Ideal for students interested in applied NLP and text preprocessing.",
    mustHaveSkills: ["Python", "NLP", "Hugging Face", "PyTorch", "Scikit-learn"],
    niceToHaveSkills: ["Pandas", "FastAPI", "Statistics"],
    resumeChecklist: [
      "Include an NLP classification or summarization project",
      "Specify baseline vs fine-tuned F1/accuracy improvements",
      "Mention data cleaning and class-imbalance handling",
    ],
  },
  {
    title: "AI Engineering Intern",
    company: "PromptGrid",
    source: "PublicAPI",
    applyUrl: "https://remotive.com/remote-jobs/ai-ml",
    location: "Remote",
    mode: "Remote",
    stipendMin: 30000,
    stipendMax: 45000,
    stipendText: "₹30,000 - ₹45,000/month",
    duration: "3 Months",
    domain: "AI/ML",
    daysAgo: 6,
    rawDescription:
      "Prototype structured extraction pipelines, tool-calling agents, and prompt regression tests in Python and TypeScript for enterprise document automation.",
    summary:
      "You will turn unstructured business documents into validated JSON using LLM APIs and automated eval suites. Strong fit for engineers who blend software engineering with AI.",
    mustHaveSkills: ["Python", "LLMs", "REST API", "TypeScript"],
    niceToHaveSkills: ["RAG", "Next.js", "Docker"],
    resumeChecklist: [
      "Highlight deterministic fallback or JSON-schema validation with LLMs",
      "Show full-stack AI app demos you built at hackathons",
      "List latency or token-cost optimizations if attempted",
    ],
  },

  // --- Data Science (3) ---
  {
    title: "Data Science Intern",
    company: "MetricFlow India",
    source: "Internshala",
    applyUrl: "https://internshala.com/internships/data-science-internship/",
    location: "Remote",
    mode: "Remote",
    stipendMin: 15000,
    stipendMax: 25000,
    stipendText: "₹15,000 - ₹25,000/month",
    duration: "3 Months",
    domain: "Data Science",
    daysAgo: 1,
    rawDescription:
      "Analyze customer churn and retention cohorts using Python, Pandas, SQL, and Scikit-learn. Present insights via interactive dashboards and clear executive summaries.",
    summary:
      "You will run exploratory data analysis, build churn prediction models, and publish stakeholder dashboards. Ideal for students comfortable turning raw SQL tables into business insights.",
    mustHaveSkills: ["Python", "Pandas", "SQL", "Scikit-learn", "Statistics"],
    niceToHaveSkills: ["XGBoost", "Power BI", "Data Visualization"],
    resumeChecklist: [
      "Include an end-to-end EDA + modeling project with business takeaways",
      "Highlight SQL window functions, CTEs, and cohort queries",
      "Show ROC-AUC, precision/recall, or RMSE metrics clearly",
    ],
  },
  {
    title: "Data Analytics & BI Intern",
    company: "RetailPulse",
    source: "Naukri",
    applyUrl: "https://www.naukri.com/data-science-internship-jobs",
    location: "Pune",
    mode: "Hybrid",
    stipendMin: 12000,
    stipendMax: 18000,
    stipendText: "₹12,000 - ₹18,000/month",
    duration: "4 Months",
    domain: "Data Science",
    daysAgo: 8,
    rawDescription:
      "Build weekly sales and inventory KPI dashboards in Power BI/Tableau, automate SQL ETL checks, and perform A/B pricing analysis in Python notebooks.",
    summary:
      "You will design executive BI dashboards and automate retail KPI reporting pipelines using SQL, Power BI, and Python. Great match if you enjoy storytelling with clean charts.",
    mustHaveSkills: ["SQL", "Python", "Power BI", "Excel", "Data Visualization"],
    niceToHaveSkills: ["Tableau", "Pandas", "ETL"],
    resumeChecklist: [
      "Link screenshots or live links to Power BI/Tableau dashboards",
      "Mention Excel pivot tables, SQL queries, and data cleaning",
      "Highlight an A/B testing or hypothesis-testing coursework project",
    ],
  },
  {
    title: "Applied Data Scientist Intern",
    company: "KisanGrid Insights",
    source: "Indeed",
    applyUrl: "https://in.indeed.com/jobs?q=data+science+intern",
    location: "Bengaluru",
    mode: "Onsite",
    stipendMin: 20000,
    stipendMax: 28000,
    stipendText: "₹20,000 - ₹28,000/month",
    duration: "6 Months",
    domain: "Data Science",
    daysAgo: 10,
    rawDescription:
      "Perform feature engineering and time-series forecasting on agri-commodity prices using Python, NumPy, Pandas, XGBoost, and Matplotlib.",
    summary:
      "You will forecast agricultural commodity prices using tabular ML and historical weather/market signals. Rewarding role for students who love feature engineering and real datasets.",
    mustHaveSkills: ["Python", "Pandas", "NumPy", "XGBoost", "Feature Engineering"],
    niceToHaveSkills: ["Matplotlib", "SQL", "Jupyter"],
    resumeChecklist: [
      "Highlight time-series or regression forecasting projects",
      "Detail feature engineering and cross-validation steps",
      "Mention handling missing values and seasonality",
    ],
  },

  // --- Cybersecurity (3) ---
  {
    title: "Web Application Security Intern",
    company: "ShieldByte Cyber",
    source: "Internshala",
    applyUrl: "https://internshala.com/internships/cyber-security-internship/",
    location: "Remote / Noida",
    mode: "Remote",
    stipendMin: 15000,
    stipendMax: 22000,
    stipendText: "₹15,000 - ₹22,000/month",
    duration: "3 Months",
    domain: "Cybersecurity",
    daysAgo: 2,
    rawDescription:
      "Assist senior pentesters in OWASP Top 10 web vulnerability assessments using Burp Suite, Nmap, and Python scripts. Draft remediation reports with reproducible PoCs.",
    summary:
      "You will learn real-world web application security testing by identifying OWASP Top 10 bugs and writing clear fix guides. Great fit for CTF players and security-minded B.Tech students.",
    mustHaveSkills: ["OWASP", "Burp Suite", "Web Security", "Linux", "Nmap"],
    niceToHaveSkills: ["Python", "Penetration Testing", "Network Security"],
    resumeChecklist: [
      "Mention CTF rankings, PortSwigger labs, or TryHackMe rooms",
      "Include a sample vulnerability write-up or security checklist",
      "Show understanding of HTTP, XSS, SQLi, CSRF, and auth flaws",
    ],
  },
  {
    title: "SOC Analyst & Network Security Intern",
    company: "SecureNest Infotech",
    source: "Naukri",
    applyUrl: "https://www.naukri.com/cyber-security-internship-jobs",
    location: "Mumbai",
    mode: "Onsite",
    stipendMin: 14000,
    stipendMax: 20000,
    stipendText: "₹14,000 - ₹20,000/month",
    duration: "6 Months",
    domain: "Cybersecurity",
    daysAgo: 7,
    rawDescription:
      "Monitor SIEM alerts, analyze packet captures in Wireshark, investigate suspicious IAM activity, and maintain incident response runbooks.",
    summary:
      "You will support a blue-team Security Operations Center by triaging alerts, inspecting network traffic, and documenting incidents. Strong entry point into cloud and enterprise security.",
    mustHaveSkills: ["Network Security", "SIEM", "Wireshark", "Linux", "SOC"],
    niceToHaveSkills: ["IAM", "Python", "AWS"],
    resumeChecklist: [
      "Highlight TCP/IP, DNS, TLS, and firewall fundamentals",
      "Mention hands-on Wireshark pcap analysis or home-lab SIEM",
      "List any relevant badges (CompTIA Security+, Google Cyber)",
    ],
  },
  {
    title: "Cloud & AppSec Intern",
    company: "VaultCore Systems",
    source: "PublicAPI",
    applyUrl: "https://www.arbeitnow.com/jobs",
    location: "Remote (India)",
    mode: "Remote",
    stipendMin: 22000,
    stipendMax: 32000,
    stipendText: "₹22,000 - ₹32,000/month",
    duration: "3 Months",
    domain: "Cybersecurity",
    daysAgo: 3,
    rawDescription:
      "Audit AWS IAM policies, automate dependency and secret scanning in GitHub Actions CI/CD, and review REST API authentication and cryptography usage.",
    summary:
      "You will embed security checks directly into developer CI/CD pipelines and review cloud permissions. Excellent for students bridging software engineering with DevSecOps.",
    mustHaveSkills: ["AWS", "IAM", "CI/CD", "Web Security", "Git"],
    niceToHaveSkills: ["Docker", "Cryptography", "Python"],
    resumeChecklist: [
      "Highlight any GitHub Actions security scan or Docker hardening work",
      "Mention least-privilege IAM, JWT, or OAuth implementation",
      "Show scripting ability in Python or Bash",
    ],
  },

  // --- Backend (3) ---
  {
    title: "Backend Engineering Intern (Go / Node)",
    company: "PayMatrix Fintech",
    source: "Indeed",
    applyUrl: "https://in.indeed.com/jobs?q=backend+developer+intern",
    location: "Bengaluru",
    mode: "Hybrid",
    stipendMin: 28000,
    stipendMax: 40000,
    stipendText: "₹28,000 - ₹40,000/month",
    duration: "6 Months",
    domain: "Backend",
    daysAgo: 1,
    rawDescription:
      "Build high-throughput ledger and webhook services using Go or Node.js, PostgreSQL, Redis, and Docker. Focus on idempotency, rate limiting, and clean API observability.",
    summary:
      "You will work on core payment webhook and ledger APIs with strict reliability and PostgreSQL indexing goals. Ideal for B.Tech students strong in DSA, OS, DBMS, and backend fundamentals.",
    mustHaveSkills: ["Node.js", "PostgreSQL", "Redis", "REST API", "Docker"],
    niceToHaveSkills: ["Go", "Kafka", "System Design"],
    resumeChecklist: [
      "Highlight a backend service with rate limiting, caching, or queues",
      "Mention PostgreSQL transactions, indexing, or query plans",
      "Include strong CS fundamentals (DBMS, OS, Networking, DSA)",
    ],
  },
  {
    title: "Java Spring Boot Backend Intern",
    company: "FinCore Enterprise",
    source: "Naukri",
    applyUrl: "https://www.naukri.com/backend-developer-internship-jobs",
    location: "Pune",
    mode: "Onsite",
    stipendMin: 18000,
    stipendMax: 25000,
    stipendText: "₹18,000 - ₹25,000/month",
    duration: "6 Months",
    domain: "Backend",
    daysAgo: 5,
    rawDescription:
      "Implement microservices in Java and Spring Boot backed by MySQL and Kafka. Write clean REST controllers, DTO mappers, and integration tests.",
    summary:
      "You will contribute to enterprise banking microservices built with Java, Spring Boot, and relational SQL databases. Strong fit for students preparing for core SDE roles.",
    mustHaveSkills: ["Java", "Spring Boot", "SQL", "REST API", "Git"],
    niceToHaveSkills: ["MySQL", "Kafka", "Microservices"],
    resumeChecklist: [
      "Include a Spring Boot REST API with layered architecture",
      "Mention SQL schema normalization and ACID transactions",
      "Highlight OAuth/JWT security filters or exception handling",
    ],
  },
  {
    title: "Systems & Backend API Intern",
    company: "CloudScale Infra",
    source: "PublicAPI",
    applyUrl: "https://remotive.com/remote-jobs/software-dev",
    location: "Remote",
    mode: "Remote",
    stipendMin: 24000,
    stipendMax: 34000,
    stipendText: "₹24,000 - ₹34,000/month",
    duration: "4 Months",
    domain: "Backend",
    daysAgo: 4,
    rawDescription:
      "Design event-driven ingestion APIs using Python or Node.js, PostgreSQL, Redis, and Docker on Linux. Benchmark throughput and write API architecture specs.",
    summary:
      "You will architect and benchmark scalable ingestion APIs and background workers for a cloud observability startup. Great match for core CS students who enjoy systems performance.",
    mustHaveSkills: ["PostgreSQL", "Docker", "Linux", "REST API", "System Design"],
    niceToHaveSkills: ["Python", "Redis", "Kubernetes"],
    resumeChecklist: [
      "Show benchmark numbers (req/sec, p95 latency) from a project",
      "Mention Docker Compose multi-service setups",
      "Describe caching or message-queue design trade-offs",
    ],
  },
];

async function main() {
  console.log(`Seeding ${SEED_INTERNSHIPS.length} internships...`);
  let count = 0;

  for (const item of SEED_INTERNSHIPS) {
    const dedupeHash = makeDedupeHash(item.company, item.title, item.location);
    await prisma.internship.upsert({
      where: { dedupeHash },
      update: {
        title: item.title,
        company: item.company,
        source: item.source,
        applyUrl: item.applyUrl,
        location: item.location,
        mode: item.mode,
        stipendMin: item.stipendMin,
        stipendMax: item.stipendMax,
        stipendText: item.stipendText,
        duration: item.duration,
        domain: item.domain,
        postedDate: daysAgo(item.daysAgo),
        rawDescription: item.rawDescription,
        summary: item.summary,
        mustHaveSkills: encodeList(item.mustHaveSkills),
        niceToHaveSkills: encodeList(item.niceToHaveSkills),
        resumeChecklist: encodeList(item.resumeChecklist),
      },
      create: {
        dedupeHash,
        title: item.title,
        company: item.company,
        source: item.source,
        applyUrl: item.applyUrl,
        location: item.location,
        mode: item.mode,
        stipendMin: item.stipendMin,
        stipendMax: item.stipendMax,
        stipendText: item.stipendText,
        duration: item.duration,
        domain: item.domain,
        postedDate: daysAgo(item.daysAgo),
        rawDescription: item.rawDescription,
        summary: item.summary,
        mustHaveSkills: encodeList(item.mustHaveSkills),
        niceToHaveSkills: encodeList(item.niceToHaveSkills),
        resumeChecklist: encodeList(item.resumeChecklist),
      },
    });
    count++;
  }

  // Ensure default user profile exists
  await prisma.userProfile.upsert({
    where: { id: "default" },
    update: {},
    create: {
      id: "default",
      resumeText: "",
      skills: encodeList([]),
    },
  });

  // Seed 2 starter tracker entries so /tracker feels immediately alive on first visit
  const starterInternships = await prisma.internship.findMany({
    take: 2,
    orderBy: { postedDate: "desc" },
  });
  if (starterInternships[0]) {
    await prisma.trackerEntry.upsert({
      where: { internshipId: starterInternships[0].id },
      update: {},
      create: {
        internshipId: starterInternships[0].id,
        status: "Saved",
        notes: "Strong match — tailor project bullets before applying.",
      },
    });
  }
  if (starterInternships[1]) {
    await prisma.trackerEntry.upsert({
      where: { internshipId: starterInternships[1].id },
      update: {},
      create: {
        internshipId: starterInternships[1].id,
        status: "Applied",
        notes: "Submitted application with updated resume PDF.",
      },
    });
  }

  console.log(`Seed complete: ${count} internships upserted.`);
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
