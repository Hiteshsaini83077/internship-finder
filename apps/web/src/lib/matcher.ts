/**
 * Deterministic client/server resume skill matcher & extractor.
 * Mirrors the Python skill taxonomy so UI badges stay consistent with scraped data.
 */

export const KNOWN_SKILLS: string[] = [
  "Python",
  "JavaScript",
  "TypeScript",
  "Java",
  "C++",
  "C",
  "Go",
  "Rust",
  "SQL",
  "HTML",
  "CSS",
  "Tailwind CSS",
  "React",
  "Next.js",
  "Vue.js",
  "Angular",
  "Node.js",
  "Express.js",
  "FastAPI",
  "Django",
  "Flask",
  "Spring Boot",
  "GraphQL",
  "REST API",
  "PostgreSQL",
  "MySQL",
  "MongoDB",
  "Redis",
  "Prisma",
  "SQLite",
  "Docker",
  "Kubernetes",
  "AWS",
  "GCP",
  "Azure",
  "Git",
  "GitHub",
  "Linux",
  "CI/CD",
  "PyTorch",
  "TensorFlow",
  "Scikit-learn",
  "Pandas",
  "NumPy",
  "Matplotlib",
  "Seaborn",
  "Power BI",
  "Tableau",
  "Excel",
  "Jupyter",
  "NLP",
  "LLMs",
  "LangChain",
  "RAG",
  "OpenCV",
  "Computer Vision",
  "XGBoost",
  "Feature Engineering",
  "Statistics",
  "Data Visualization",
  "Network Security",
  "OWASP",
  "Burp Suite",
  "Wireshark",
  "Nmap",
  "Metasploit",
  "SIEM",
  "Penetration Testing",
  "Cryptography",
  "IAM",
  "SOC",
  "Web Security",
  "System Design",
  "Microservices",
  "Kafka",
  "Celery",
  "JWT",
  "OAuth",
  "WebSockets",
  "Testing",
  "Jest",
  "Pytest",
  "Playwright",
  "Figma",
  "Responsive Design",
  "Streamlit",
  "Hugging Face",
  "MLflow",
  "Airflow",
  "Spark",
  "ETL",
];

const SKILL_ALIASES: Record<string, string[]> = {
  "node.js": ["nodejs", "node js", "node"],
  "next.js": ["nextjs", "next js"],
  "express.js": ["expressjs", "express js", "express"],
  "vue.js": ["vuejs", "vue js", "vue"],
  "react": ["reactjs", "react.js", "react js"],
  "tailwind css": ["tailwindcss", "tailwind"],
  "rest api": ["rest apis", "restful api", "restful apis", "restful"],
  "postgresql": ["postgres", "psql"],
  "mongodb": ["mongo"],
  "javascript": ["js", "ecmascript"],
  "typescript": ["ts"],
  "c++": ["cpp"],
  "scikit-learn": ["sklearn", "scikit learn"],
  "computer vision": ["cv", "image processing"],
  "llms": ["llm", "large language models", "large language model", "genai", "generative ai"],
  "rag": ["retrieval augmented generation"],
  "nlp": ["natural language processing"],
  "ci/cd": ["cicd", "github actions", "jenkins"],
  "penetration testing": ["pentesting", "pentest", "vapt"],
  "web security": ["appsec", "application security"],
  "network security": ["netsec"],
  "data visualization": ["data viz"],
  "hugging face": ["huggingface", "transformers"],
  "statistics": ["stats", "statistical analysis"],
  "html": ["html5"],
  "css": ["css3"],
  "aws": ["amazon web services"],
  "gcp": ["google cloud", "google cloud platform"],
};

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildSkillPattern(term: string): RegExp {
  const escaped = escapeRegex(term.trim());
  // Use custom boundaries so tokens like "C++", "Next.js", and "CI/CD" match accurately.
  return new RegExp(`(?:^|[^a-z0-9+#/])${escaped}(?:$|[^a-z0-9+#/])`, "i");
}

export function normalizeSkill(skill: string): string {
  return skill.trim().toLowerCase().replace(/\s+/g, " ");
}

function textContainsSkill(haystack: string, skill: string): boolean {
  const norm = normalizeSkill(skill);
  if (!norm) return false;
  const candidates = [norm, ...(SKILL_ALIASES[norm] ?? [])];
  return candidates.some((candidate) => {
    // Very short tokens like "c" require strict word boundary without matching stray letters easily
    if (candidate === "c") {
      return /(?:^|[\s,;/|(])c(?:[\s,;/|)]|$)/i.test(haystack) && !/c\+\+/i.test(haystack)
        ? true
        : /\bc\s+(programming|language)\b/i.test(haystack);
    }
    return buildSkillPattern(candidate).test(haystack);
  });
}

/**
 * Extracts recognized technical skills from raw resume text.
 */
export function extractSkillsFromText(text: string): string[] {
  if (!text || !text.trim()) return [];
  const found: string[] = [];
  for (const skill of KNOWN_SKILLS) {
    if (textContainsSkill(text, skill)) {
      found.push(skill);
    }
  }
  return Array.from(new Set(found));
}

export interface MatchResult {
  score: number;
  matchedSkills: string[];
  missingSkills: string[];
  matchedNiceSkills: string[];
  hasResumeData: boolean;
}

/**
 * Calculates how well a user's resume text + saved skills match an internship's
 * required skills. Weights must-have skills 80% and nice-to-have skills 20%.
 */
export function calculateSkillMatch(
  mustHaveSkills: string[],
  niceToHaveSkills: string[],
  resumeText: string,
  savedSkills: string[] = []
): MatchResult {
  const cleanResume = (resumeText || "").trim();
  const normalizedSaved = new Set(savedSkills.map(normalizeSkill).filter(Boolean));
  const hasResumeData = cleanResume.length > 0 || normalizedSaved.size > 0;

  if (!hasResumeData || mustHaveSkills.length === 0) {
    return {
      score: 0,
      matchedSkills: [],
      missingSkills: mustHaveSkills,
      matchedNiceSkills: [],
      hasResumeData,
    };
  }

  const userHasSkill = (skill: string): boolean => {
    const norm = normalizeSkill(skill);
    if (normalizedSaved.has(norm)) return true;
    const aliases = SKILL_ALIASES[norm] ?? [];
    if (aliases.some((alias) => normalizedSaved.has(alias))) return true;
    if (cleanResume && textContainsSkill(cleanResume, skill)) return true;
    return false;
  };

  const matchedSkills: string[] = [];
  const missingSkills: string[] = [];

  for (const skill of mustHaveSkills) {
    if (userHasSkill(skill)) {
      matchedSkills.push(skill);
    } else {
      missingSkills.push(skill);
    }
  }

  const matchedNiceSkills = niceToHaveSkills.filter(userHasSkill);
  const niceMatchedCount = matchedNiceSkills.length;

  const mustRatio =
    mustHaveSkills.length > 0 ? matchedSkills.length / mustHaveSkills.length : 1;
  const niceRatio =
    niceToHaveSkills.length > 0
      ? niceMatchedCount / niceToHaveSkills.length
      : mustRatio;

  const weighted =
    niceToHaveSkills.length > 0
      ? mustRatio * 0.8 + niceRatio * 0.2
      : mustRatio;

  return {
    score: Math.round(weighted * 100),
    matchedSkills,
    missingSkills,
    matchedNiceSkills,
    hasResumeData,
  };
}

export const SAMPLE_RESUME_TEXT = `Aarav Sharma
B.Tech Computer Science & Engineering (2023–2027) | Bengaluru, India
Email: aarav.sharma@example.edu | GitHub: github.com/aaravsharma

TECHNICAL SKILLS
Languages: Python, TypeScript, JavaScript, SQL, C++
Frontend: React, Next.js, HTML, CSS, Tailwind CSS, Responsive Design
Backend: FastAPI, Node.js, Express.js, REST API, Prisma, PostgreSQL, MongoDB
ML & Data: Pandas, NumPy, Scikit-learn, PyTorch, Jupyter, Git, GitHub, Docker, Linux

PROJECTS
1. CampusPulse — Full Stack Event & Attendance Platform (Next.js, TypeScript, PostgreSQL, Prisma, Tailwind CSS)
   - Built REST APIs with JWT auth, role-based dashboards, and deployed with Docker.
2. FinSight — Loan Default Predictor (Python, Pandas, Scikit-learn, FastAPI, Streamlit)
   - Trained XGBoost and Logistic Regression models achieving 0.89 ROC-AUC with SHAP explainability.
3. LogSentinel — API Rate-Limiter & Anomaly Watcher (Python, Redis, FastAPI, Linux)
   - Implemented sliding-window rate limiting and basic OWASP security headers.
`;
