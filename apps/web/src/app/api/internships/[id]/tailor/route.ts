import { NextRequest, NextResponse } from "next/server";
import {
  prisma,
  serializeInternship,
  serializeUserProfile,
} from "@/lib/prisma";
import { calculateSkillMatch } from "@/lib/matcher";
import type { InternshipDTO, TailorResultDTO } from "@/lib/types";
import { normalizeScraperUrl } from "@/lib/utils";

export const dynamic = "force-dynamic";

function buildLocalFallback(
  internship: InternshipDTO,
  matchedSkills: string[],
  missingSkills: string[]
): TailorResultDTO {
  const domainLabel =
    internship.domain === "AI/ML"
      ? "AI/ML"
      : internship.domain.toLowerCase();
  const primary =
    matchedSkills.slice(0, 3).length > 0
      ? matchedSkills.slice(0, 3)
      : internship.mustHaveSkills.slice(0, 3).length > 0
        ? internship.mustHaveSkills.slice(0, 3)
        : [domainLabel];
  const secondary =
    missingSkills.slice(0, 2).length > 0
      ? missingSkills.slice(0, 2)
      : internship.niceToHaveSkills.slice(0, 2);

  const bullet1 = `Built and deployed a hands-on ${domainLabel} project using ${primary.join(", ")}, delivering clean modular code aligned with ${internship.company}'s ${internship.title} stack — [add metric].`;
  const bullet2 = `Designed reusable components, structured data schemas, and documented APIs using ${primary[0]}${primary[1] ? ` and ${primary[1]}` : ""} with Git workflows and automated testing.`;
  const bullet3 =
    secondary.length > 0
      ? `Expanded practical proficiency in ${secondary.join(", ")} through focused prototypes and coursework to ramp up quickly for the ${internship.title} role.`
      : `Collaborated via Git pull requests and code reviews to improve reliability and reduce debugging turnaround — [add outcome].`;

  const matchedPhrase =
    matchedSkills.length > 0
      ? `hands-on experience in ${matchedSkills.slice(0, 3).join(", ")}`
      : `strong foundations aligned with ${primary.join(", ")}`;
  const gapPhrase =
    secondary.length > 0
      ? ` I am also actively practicing ${secondary.join(", ")} so I can contribute smoothly from week one.`
      : " I enjoy learning production engineering workflows quickly and shipping maintainable code.";

  const coverNote = `Hi ${internship.company} team, I am a B.Tech student excited to apply for the ${internship.title} internship because it matches my focus on practical ${domainLabel} engineering. Through my recent projects, I bring ${matchedPhrase} that maps directly to this role.${gapPhrase} I would love to share my GitHub projects and discuss how I can support your team.`;

  return {
    bullets: [bullet1, bullet2, bullet3],
    coverNote,
    matchedSkills,
    missingSkills,
    generatorUsed: "local_fallback",
  };
}

export async function POST(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const [row, profileRow] = await Promise.all([
      prisma.internship.findUnique({
        where: { id: params.id },
        include: { tracker: true },
      }),
      prisma.userProfile.findUnique({ where: { id: "default" } }),
    ]);

    if (!row) {
      return NextResponse.json(
        { error: "Internship not found" },
        { status: 404 }
      );
    }

    const internship = serializeInternship(row);
    const profile = profileRow
      ? serializeUserProfile(profileRow)
      : { id: "default", resumeText: "", skills: [], updatedAt: "" };

    const match = calculateSkillMatch(
      internship.mustHaveSkills,
      internship.niceToHaveSkills,
      profile.resumeText,
      profile.skills
    );

    const scraperBase = normalizeScraperUrl(process.env.SCRAPER_API_URL);

    try {
      const scraperRes = await fetch(`${scraperBase}/tailor`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: internship.title,
          company: internship.company,
          domain: internship.domain,
          summary: internship.summary,
          rawDescription: internship.rawDescription,
          mustHaveSkills: internship.mustHaveSkills,
          niceToHaveSkills: internship.niceToHaveSkills,
          resumeText: profile.resumeText,
          userSkills: profile.skills,
        }),
        signal: AbortSignal.timeout(25000),
      });

      if (scraperRes.ok) {
        const data = await scraperRes.json();
        if (
          Array.isArray(data.bullets) &&
          data.bullets.length >= 1 &&
          typeof data.coverNote === "string" &&
          data.coverNote.trim()
        ) {
          return NextResponse.json({
            bullets: data.bullets,
            coverNote: data.coverNote,
            matchedSkills: Array.isArray(data.matchedSkills)
              ? data.matchedSkills
              : match.matchedSkills,
            missingSkills: Array.isArray(data.missingSkills)
              ? data.missingSkills
              : match.missingSkills,
            generatorUsed:
              typeof data.generatorUsed === "string"
                ? data.generatorUsed
                : "template_fallback",
          } satisfies TailorResultDTO);
        }
      }
    } catch (err) {
      console.warn(
        "FastAPI /tailor unavailable; using local Next.js template fallback:",
        err
      );
    }

    return NextResponse.json(
      buildLocalFallback(internship, match.matchedSkills, match.missingSkills)
    );
  } catch (error) {
    console.error("POST /api/internships/[id]/tailor failed:", error);
    return NextResponse.json(
      { error: "Failed to tailor resume bullet points." },
      { status: 500 }
    );
  }
}
