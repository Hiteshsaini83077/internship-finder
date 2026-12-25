import { NextResponse } from "next/server";
import {
  prisma,
  serializeInternship,
  serializeUserProfile,
} from "@/lib/prisma";
import { calculateSkillMatch } from "@/lib/matcher";
import { DOMAINS } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [rows, profileRow] = await Promise.all([
      prisma.internship.findMany({
        include: { tracker: true },
        orderBy: { postedDate: "desc" },
      }),
      prisma.userProfile.findUnique({ where: { id: "default" } }),
    ]);

    const profile = profileRow
      ? serializeUserProfile(profileRow)
      : { id: "default", resumeText: "", skills: [], updatedAt: "" };

    const hasResumeData =
      profile.resumeText.trim().length > 0 || profile.skills.length > 0;

    let highMatchCount = 0;
    let savedCount = 0;
    let appliedCount = 0;
    let interviewingCount = 0;
    let rejectedCount = 0;

    const skillTotals = new Map<
      string,
      { skill: string; count: number; matchedByUser: boolean }
    >();
    const domainCounts: Record<string, number> = {};
    for (const d of DOMAINS) domainCounts[d] = 0;

    const listingsForGap: {
      domain: string;
      mustHaveSkills: string[];
      missingSkills: string[];
    }[] = [];

    for (const row of rows) {
      const dto = serializeInternship(row);
      const match = calculateSkillMatch(
        dto.mustHaveSkills,
        dto.niceToHaveSkills,
        profile.resumeText,
        profile.skills
      );

      if (hasResumeData && match.score >= 70) highMatchCount++;

      const st = dto.tracker?.status;
      if (st === "Saved") savedCount++;
      else if (st === "Applied") appliedCount++;
      else if (st === "Interviewing") interviewingCount++;
      else if (st === "Rejected") rejectedCount++;

      domainCounts[dto.domain] = (domainCounts[dto.domain] || 0) + 1;

      const matchedLower = new Set(
        match.matchedSkills.map((s) => s.toLowerCase())
      );

      for (const skill of dto.mustHaveSkills) {
        const key = skill.trim().toLowerCase();
        if (!key) continue;
        const existing = skillTotals.get(key);
        if (existing) {
          existing.count += 1;
          if (hasResumeData && matchedLower.has(key)) {
            existing.matchedByUser = true;
          }
        } else {
          skillTotals.set(key, {
            skill,
            count: 1,
            matchedByUser: hasResumeData && matchedLower.has(key),
          });
        }
      }

      listingsForGap.push({
        domain: dto.domain,
        mustHaveSkills: dto.mustHaveSkills,
        missingSkills: hasResumeData ? match.missingSkills : dto.mustHaveSkills,
      });
    }

    const topSkills = Array.from(skillTotals.values())
      .sort((a, b) => b.count - a.count || a.skill.localeCompare(b.skill))
      .slice(0, 10);

    return NextResponse.json({
      hasResumeData,
      summary: {
        totalListings: rows.length,
        highMatchListings: highMatchCount,
        saved: savedCount,
        applied: appliedCount,
        interviewing: interviewingCount,
        rejected: rejectedCount,
      },
      topSkills,
      domainCounts,
      listingsForGap,
    });
  } catch (error) {
    console.error("GET /api/analytics failed:", error);
    return NextResponse.json(
      { error: "Failed to load analytics data." },
      { status: 500 }
    );
  }
}
