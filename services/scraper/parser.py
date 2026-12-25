from __future__ import annotations

import json
import logging
import os
import re
from typing import Dict, List, Optional, Tuple

logger = logging.getLogger("scraper.parser")

# Mirrors apps/web/src/lib/matcher.ts taxonomy so badge matching stays exact.
SKILL_KEYWORDS: List[str] = [
    "Python",
    "JavaScript",
    "TypeScript",
    "Java",
    "C++",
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
    "Jest",
    "Pytest",
    "Playwright",
    "Figma",
    "Responsive Design",
    "Streamlit",
    "Hugging Face",
    "MLflow",
    "ETL",
]

SKILL_ALIASES: Dict[str, List[str]] = {
    "node.js": ["nodejs", "node js"],
    "next.js": ["nextjs", "next js"],
    "express.js": ["expressjs", "express js"],
    "vue.js": ["vuejs", "vue js"],
    "react": ["reactjs", "react.js"],
    "tailwind css": ["tailwindcss", "tailwind"],
    "rest api": ["rest apis", "restful api", "restful apis", "restful"],
    "postgresql": ["postgres", "psql"],
    "mongodb": ["mongo"],
    "c++": ["cpp"],
    "scikit-learn": ["sklearn", "scikit learn"],
    "llms": ["llm", "large language model", "large language models", "genai", "generative ai"],
    "nlp": ["natural language processing"],
    "rag": ["retrieval augmented generation"],
    "ci/cd": ["cicd", "github actions", "jenkins"],
    "penetration testing": ["pentest", "pentesting", "vapt"],
    "web security": ["appsec", "application security"],
    "aws": ["amazon web services"],
    "gcp": ["google cloud", "google cloud platform"],
    "hugging face": ["huggingface", "transformers"],
}

DOMAIN_KEYWORDS: Dict[str, List[str]] = {
    "AI/ML": [
        "machine learning",
        "deep learning",
        "pytorch",
        "tensorflow",
        "llm",
        "genai",
        "rag",
        "langchain",
        "nlp",
        "computer vision",
        "opencv",
        "ai intern",
        "ml intern",
        "hugging face",
    ],
    "Data Science": [
        "data scien",
        "data analy",
        "pandas",
        "power bi",
        "tableau",
        "xgboost",
        "forecasting",
        "feature engineering",
        "business intelligence",
        "statistics",
        "sql analyst",
    ],
    "Cybersecurity": [
        "cyber",
        "security",
        "owasp",
        "burp suite",
        "wireshark",
        "siem",
        "soc ",
        "pentest",
        "vapt",
        "appsec",
        "iam ",
        "infosec",
    ],
    "Full Stack": [
        "full stack",
        "fullstack",
        "full-stack",
        "mern",
        "mean stack",
        "next.js",
        "end-to-end",
    ],
    "Python Developer": [
        "python",
        "django",
        "fastapi",
        "flask",
        "celery",
        "scrapy",
        "beautifulsoup",
    ],
    "Backend": [
        "backend",
        "back-end",
        "spring boot",
        "golang",
        "microservice",
        "distributed",
        "api engineer",
        "kafka",
        "redis",
        "system design",
    ],
    "Web Development": [
        "frontend",
        "front-end",
        "web dev",
        "react",
        "vue",
        "angular",
        "html",
        "css",
        "tailwind",
        "ui developer",
    ],
}

DOMAIN_DEFAULT_SKILLS: Dict[str, Tuple[List[str], List[str]]] = {
    "Web Development": (["HTML", "CSS", "JavaScript", "React"], ["TypeScript", "Tailwind CSS", "Git"]),
    "Python Developer": (["Python", "SQL", "REST API", "Git"], ["FastAPI", "Docker", "Pytest"]),
    "Full Stack": (["React", "Node.js", "SQL", "REST API"], ["TypeScript", "PostgreSQL", "Docker"]),
    "AI/ML": (["Python", "PyTorch", "Scikit-learn", "NumPy"], ["LLMs", "RAG", "FastAPI"]),
    "Data Science": (["Python", "Pandas", "SQL", "Statistics"], ["Scikit-learn", "Power BI", "XGBoost"]),
    "Cybersecurity": (["Linux", "Network Security", "OWASP", "Git"], ["Burp Suite", "Wireshark", "Python"]),
    "Backend": (["REST API", "PostgreSQL", "Git", "Docker"], ["Redis", "Node.js", "System Design"]),
}

DOMAIN_CHECKLIST_TIPS: Dict[str, List[str]] = {
    "Web Development": [
      "Include 2 live deployed web apps with responsive mobile screenshots",
      "Highlight UI performance, accessibility, and REST API integration",
    ],
    "Python Developer": [
      "Feature a Python REST API, CLI tool, or automation script on GitHub",
      "Mention SQL schema design, clean typing, and automated unit tests",
    ],
    "Full Stack": [
      "Link one end-to-end project with auth, database migrations, and deployment",
      "Show how your frontend communicates cleanly with typed backend APIs",
    ],
    "AI/ML": [
      "Quantify model results (F1, ROC-AUC, mAP, latency, or eval accuracy)",
      "Include a live demo (Streamlit/Gradio) or well-documented notebook",
    ],
    "Data Science": [
      "Show an EDA + modeling project translating metrics into business takeaways",
      "Highlight SQL joins/CTEs, Pandas cleaning, and dashboarding skills",
    ],
    "Cybersecurity": [
      "Mention CTF rankings, PortSwigger labs, TryHackMe, or write-ups",
      "Demonstrate HTTP, OWASP Top 10, networking, and Linux fundamentals",
    ],
    "Backend": [
      "Highlight API design, caching (Redis), queues, or SQL indexing work",
      "Call out CS fundamentals: DBMS, OS, Computer Networks, and DSA",
    ],
}


def is_gemini_enabled() -> bool:
    return bool(os.getenv("GEMINI_API_KEY", "").strip())


def _contains_term(text: str, term: str) -> bool:
    escaped = re.escape(term.strip())
    pattern = rf"(?:^|[^a-z0-9+#/]){escaped}(?:$|[^a-z0-9+#/])"
    return re.search(pattern, text, flags=re.IGNORECASE) is not None


def detect_domain(text: str, hint: Optional[str] = None) -> str:
    lowered = text.lower()
    scores: Dict[str, int] = {}
    for domain, kws in DOMAIN_KEYWORDS.items():
        hits = sum(1 for kw in kws if kw in lowered)
        if hits > 0:
            scores[domain] = hits

    if scores:
        # Prioritize Full Stack / AI/ML / Cybersecurity if strongly matched
        best = max(scores.items(), key=lambda kv: kv[1])[0]
        return best

    if hint and hint in DOMAIN_KEYWORDS:
        return hint
    return "Web Development"


def parse_stipend_inr(text: str) -> Tuple[int, int, str]:
    """Best-effort stipend parser for Indian internship text (₹15,000 - ₹25,000/month)."""
    cleaned = (text or "").strip()
    if not cleaned:
        return 0, 0, "Check listing"
    lowered = cleaned.lower()
    if "unpaid" in lowered:
        return 0, 0, "Unpaid"

    # Extract numeric amounts (handling commas and 'k')
    nums: List[int] = []
    for m in re.finditer(r"(\d[\d,]*(?:\.\d+)?)\s*(k)?", lowered):
        raw_num = m.group(1).replace(",", "")
        try:
            val = float(raw_num)
        except ValueError:
            continue
        if m.group(2) == "k":
            val *= 1000
        iv = int(round(val))
        if 500 <= iv <= 500000:
            nums.append(iv)

    if not nums:
        return 0, 0, cleaned[:40]
    lo = nums[0]
    hi = nums[1] if len(nums) > 1 and nums[1] >= lo else lo
    return lo, hi, cleaned


def _extract_skills_regex(text: str) -> List[str]:
    found: List[str] = []
    for skill in SKILL_KEYWORDS:
        candidates = [skill] + SKILL_ALIASES.get(skill.lower(), [])
        if any(_contains_term(text, c) for c in candidates):
            found.append(skill)
    return list(dict.fromkeys(found))


def _regex_fallback_parse(
    raw_description: str,
    title: Optional[str] = None,
    company: Optional[str] = None,
    domain_hint: Optional[str] = None,
) -> Dict[str, object]:
    combined = f"{title or ''}\n{company or ''}\n{raw_description}".strip()
    domain = detect_domain(combined, hint=domain_hint)
    detected = _extract_skills_regex(combined)

    default_must, default_nice = DOMAIN_DEFAULT_SKILLS[domain]
    if len(detected) >= 4:
        must_have = detected[:5]
        nice_to_have = detected[5:9] or default_nice[:3]
    else:
        must_have = list(dict.fromkeys(detected + default_must))[:5]
        nice_to_have = [s for s in default_nice if s not in must_have][:3]

    # Build a crisp 2-sentence plain-English summary
    role_label = title.strip() if title else f"{domain} Intern"
    company_label = f" at {company.strip()}" if company else ""
    top_skills_str = ", ".join(must_have[:3])
    domain_label = domain if domain == "AI/ML" else domain.lower()
    summary = (
        f"This {role_label} role{company_label} focuses on hands-on {domain_label} "
        f"work using {top_skills_str}. "
        f"It is suited for B.Tech students who can ship small real-world features "
        f"and explain their project architecture clearly."
    )

    checklist = list(DOMAIN_CHECKLIST_TIPS[domain])
    if must_have:
        checklist.append(
            f"Explicitly list {', '.join(must_have[:3])} in your Skills and project bullets"
        )

    return {
        "summary": summary,
        "mustHaveSkills": must_have,
        "niceToHaveSkills": nice_to_have,
        "resumeChecklist": checklist[:4],
        "domain": domain,
        "parserUsed": "regex_fallback",
    }


def _call_gemini_json(api_key: str, model_name: str, prompt: str, temperature: float) -> str:
    """
    Calls Gemini using the google-genai SDK when installed, falling back to
    the official Generative Language REST endpoint over httpx so Gemini works
    even on Python environments without cryptography/google-genai wheels.
    """
    try:
        from google import genai
        from google.genai import types

        client = genai.Client(api_key=api_key)
        response = client.models.generate_content(
            model=model_name,
            contents=prompt,
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                temperature=temperature,
            ),
        )
        return (response.text or "").strip()
    except ImportError:
        import httpx

        url = (
            f"https://generativelanguage.googleapis.com/v1beta/models/"
            f"{model_name}:generateContent"
        )
        with httpx.Client(timeout=25.0) as client:
            resp = client.post(
                url,
                headers={"x-goog-api-key": api_key},
                json={
                    "contents": [{"parts": [{"text": prompt}]}],
                    "generationConfig": {
                        "responseMimeType": "application/json",
                        "temperature": temperature,
                    },
                },
            )
            resp.raise_for_status()
            data = resp.json()
            parts = (
                data.get("candidates", [{}])[0]
                .get("content", {})
                .get("parts", [{}])
            )
            return str(parts[0].get("text", "")).strip()


def parse_job_description(
    raw_description: str,
    title: Optional[str] = None,
    company: Optional[str] = None,
    domain_hint: Optional[str] = None,
) -> Dict[str, object]:
    """
    Uses Gemini (google-genai SDK) to extract structured summary + resume requirements.
    Falls back cleanly to deterministic regex/keyword extraction if GEMINI_API_KEY
    is absent or the API request fails.
    """
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key:
        return _regex_fallback_parse(raw_description, title, company, domain_hint)

    model_name = os.getenv("GEMINI_MODEL", "gemini-2.5-flash").strip() or "gemini-2.5-flash"

    prompt = (
        "You are helping a B.Tech student in India evaluate a tech internship listing. "
        "Extract strict JSON with these exact keys:\n"
        '- "summary": string (exactly 2 clear plain-English sentences explaining what the internship is actually for)\n'
        '- "mustHaveSkills": array of 3-6 short technical skill strings\n'
        '- "niceToHaveSkills": array of 2-4 short bonus skill strings\n'
        '- "resumeChecklist": array of 3 concise, actionable resume-tailoring bullet strings\n'
        '- "domain": one of ["Web Development", "Python Developer", "Full Stack", "AI/ML", "Data Science", "Cybersecurity", "Backend"]\n\n'
        f"Role Title: {title or 'Unknown'}\n"
        f"Company: {company or 'Unknown'}\n"
        f"Domain Hint: {domain_hint or 'None'}\n"
        f"Job Description:\n{raw_description[:4500]}\n\n"
        "Respond with raw JSON only."
    )

    try:
        text = _call_gemini_json(api_key, model_name, prompt, temperature=0.2)
        if text.startswith("```"):
            text = re.sub(r"^```(?:json)?\s*|\s*```$", "", text, flags=re.IGNORECASE)

        data = json.loads(text)
        domain = data.get("domain")
        if domain not in DOMAIN_KEYWORDS:
            domain = detect_domain(f"{title or ''} {raw_description}", hint=domain_hint)

        must_have = [str(s).strip() for s in data.get("mustHaveSkills", []) if str(s).strip()][:6]
        nice_to_have = [str(s).strip() for s in data.get("niceToHaveSkills", []) if str(s).strip()][:5]
        checklist = [str(s).strip() for s in data.get("resumeChecklist", []) if str(s).strip()][:5]
        summary = str(data.get("summary", "")).strip()

        if not summary or not must_have:
            raise ValueError("Incomplete Gemini JSON response")

        return {
            "summary": summary,
            "mustHaveSkills": must_have,
            "niceToHaveSkills": nice_to_have,
            "resumeChecklist": checklist,
            "domain": domain,
            "parserUsed": "gemini",
        }
    except Exception as exc:
        logger.warning("Gemini parse failed (%s); falling back to regex parser.", exc)
        return _regex_fallback_parse(raw_description, title, company, domain_hint)


def extract_skills_from_text(text: str) -> List[str]:
    """Public wrapper returning recognized skills from a resume or JD string."""
    if not text or not text.strip():
        return []
    return _extract_skills_regex(text)


def _match_user_skills(
    must_have: List[str],
    nice_to_have: List[str],
    resume_text: str,
    user_skills: List[str],
) -> Tuple[List[str], List[str]]:
    norm_user = {s.strip().lower() for s in user_skills if s.strip()}
    if resume_text.strip():
        norm_user.update(s.lower() for s in _extract_skills_regex(resume_text))

    matched: List[str] = []
    missing: List[str] = []
    for skill in must_have:
        key = skill.strip().lower()
        candidates = [key] + SKILL_ALIASES.get(key, [])
        if key in norm_user or any(c in norm_user for c in candidates):
            matched.append(skill)
        elif resume_text.strip() and any(_contains_term(resume_text, c) for c in candidates):
            matched.append(skill)
        else:
            missing.append(skill)

    # Also record nice-to-have skills only if matched isn't empty? Keep matched focused on must-have.
    _ = nice_to_have
    return matched, missing


def _template_tailor_resume(
    title: str,
    company: str,
    domain: str,
    must_have_skills: List[str],
    nice_to_have_skills: List[str],
    resume_text: str,
    user_skills: List[str],
) -> Dict[str, object]:
    matched, missing = _match_user_skills(
        must_have_skills, nice_to_have_skills, resume_text, user_skills
    )
    primary = matched[:3] or must_have_skills[:3] or [domain]
    secondary = missing[:2] or nice_to_have_skills[:2]
    domain_label = domain if domain == "AI/ML" else domain.lower()

    bullet_1 = (
        f"Built and deployed a hands-on {domain_label} project using "
        f"{', '.join(primary)}, delivering clean, modular code aligned with "
        f"{company}'s {title} stack — [add metric, e.g., latency/accuracy/users]."
    )
    bullet_2 = (
        f"Designed reusable components, structured data models, and documented APIs "
        f"using {primary[0]}"
        + (f" and {primary[1]}" if len(primary) > 1 else "")
        + " with Git workflows, clear error handling, and end-to-end testing."
    )
    if secondary:
        bullet_3 = (
            f"Expanded core proficiency in {', '.join(secondary)} through focused "
            f"coursework and prototypes to ramp up quickly on production tasks for the "
            f"{title} role."
        )
    else:
        bullet_3 = (
            f"Collaborated in a team repository using Git pull requests and code reviews, "
            f"cutting manual debugging effort and improving reliability — [add outcome]."
        )

    matched_phrase = (
        f"hands-on experience in {', '.join(matched[:3])}"
        if matched
        else f"strong foundations aligned with {', '.join(must_have_skills[:3] or [domain_label])}"
    )
    gap_phrase = (
        f" I am also actively building with {', '.join(secondary)} so I can contribute smoothly from week one."
        if secondary
        else " I enjoy picking up production workflows quickly and writing clean, maintainable code."
    )
    cover_note = (
        f"Hi {company} team, I am a B.Tech student excited to apply for the {title} internship because it matches my interest in practical {domain_label} engineering. "
        f"Through my recent projects, I bring {matched_phrase} that translates directly to this role.{gap_phrase} "
        f"I would love to share my GitHub projects and discuss how I can support your team."
    )

    return {
        "bullets": [bullet_1, bullet_2, bullet_3],
        "coverNote": cover_note,
        "matchedSkills": matched,
        "missingSkills": missing,
        "generatorUsed": "template_fallback",
    }


def tailor_resume_for_internship(
    title: str,
    company: str,
    domain: str,
    summary: str,
    raw_description: str,
    must_have_skills: List[str],
    nice_to_have_skills: List[str],
    resume_text: str,
    user_skills: List[str],
) -> Dict[str, object]:
    """
    Generates 2-3 tailored resume bullet points + a crisp 3-sentence cover note
    using Gemini (google-genai SDK), with a clean deterministic template fallback
    when GEMINI_API_KEY is absent or fails.
    """
    matched, missing = _match_user_skills(
        must_have_skills, nice_to_have_skills, resume_text, user_skills
    )
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key:
        return _template_tailor_resume(
            title,
            company,
            domain,
            must_have_skills,
            nice_to_have_skills,
            resume_text,
            user_skills,
        )

    model_name = os.getenv("GEMINI_MODEL", "gemini-2.5-flash").strip() or "gemini-2.5-flash"

    prompt = (
        "You are a career coach helping a B.Tech student in India tailor their resume "
        "for a specific tech internship. Do NOT invent fake companies or fake metrics; "
        "use honest phrasing based on their provided resume (or placeholder brackets like "
        "[add metric] if a number is unknown). Return strict JSON with exact keys:\n"
        '- "bullets": array of 3 crisp, action-verb resume bullet points tailored specifically to this internship (1 line each, max 30 words)\n'
        '- "coverNote": string (exactly 3 concise sentences tailored to the company and role, friendly professional tone, ready to paste into an application box)\n\n'
        f"Internship: {title} at {company} ({domain})\n"
        f"Summary: {summary}\n"
        f"Must-have skills: {', '.join(must_have_skills)}\n"
        f"Nice-to-have skills: {', '.join(nice_to_have_skills)}\n"
        f"Job Description excerpt: {raw_description[:2000]}\n"
        f"Student Matched Skills: {', '.join(matched) or 'None detected'}\n"
        f"Student Missing Skills: {', '.join(missing) or 'None'}\n"
        f"Student Resume Text:\n{resume_text[:3000] or '(No resume uploaded yet)'}\n\n"
        "Respond with raw JSON only."
    )

    try:
        text = _call_gemini_json(api_key, model_name, prompt, temperature=0.35)
        if text.startswith("```"):
            text = re.sub(r"^```(?:json)?\s*|\s*```$", "", text, flags=re.IGNORECASE)

        data = json.loads(text)
        bullets = [str(b).strip() for b in data.get("bullets", []) if str(b).strip()][:3]
        cover_note = str(data.get("coverNote", "")).strip()

        if len(bullets) < 2 or not cover_note:
            raise ValueError("Incomplete Gemini tailoring JSON")

        return {
            "bullets": bullets,
            "coverNote": cover_note,
            "matchedSkills": matched,
            "missingSkills": missing,
            "generatorUsed": "gemini",
        }
    except Exception as exc:
        logger.warning("Gemini tailor failed (%s); falling back to template.", exc)
        return _template_tailor_resume(
            title,
            company,
            domain,
            must_have_skills,
            nice_to_have_skills,
            resume_text,
            user_skills,
        )
