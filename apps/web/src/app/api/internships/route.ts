import { NextRequest, NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import {
  prisma,
  serializeInternship,
  serializeUserProfile,
} from "@/lib/prisma";
import { calculateSkillMatch } from "@/lib/matcher";
import type { InternshipDTO } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const q = (sp.get("q") || "").trim().toLowerCase();
    const domain = (sp.get("domain") || "").trim();
    const mode = (sp.get("mode") || "").trim();
    const source = (sp.get("source") || "").trim();
    const duration = (sp.get("duration") || "").trim();
    const minStipendRaw = Number(sp.get("minStipend") || "0");
    const minStipend = Number.isFinite(minStipendRaw) ? Math.max(0, minStipendRaw) : 0;
    const onlyNew = sp.get("onlyNew") === "true" || sp.get("onlyNew") === "1";
    const sort = (sp.get("sort") || "newest").trim().toLowerCase();

    const where: Prisma.InternshipWhereInput = {};
    if (domain && domain !== "All") where.domain = domain;
    if (mode && mode !== "All") where.mode = mode;
    if (source && source !== "All") where.source = source;
    if (duration && duration !== "All") where.duration = duration;
    if (minStipend > 0) where.stipendMax = { gte: minStipend };
    if (onlyNew) {
      where.postedDate = {
        gte: new Date(Date.now() - 24 * 60 * 60 * 1000),
      };
    }

    const [rows, profileRow] = await Promise.all([
      prisma.internship.findMany({
        where,
        include: { tracker: true },
        orderBy: { postedDate: "desc" },
      }),
      prisma.userProfile.findUnique({ where: { id: "default" } }),
    ]);

    const profile = profileRow
      ? serializeUserProfile(profileRow)
      : { id: "default", resumeText: "", skills: [], updatedAt: "" };

    let items: InternshipDTO[] = rows.map((row) => {
      const dto = serializeInternship(row);
      const match = calculateSkillMatch(
        dto.mustHaveSkills,
        dto.niceToHaveSkills,
        profile.resumeText,
        profile.skills
      );
      return {
        ...dto,
        matchScore: match.score,
        matchedSkills: match.matchedSkills,
        missingSkills: match.missingSkills,
        matchedNiceSkills: match.matchedNiceSkills,
      };
    });

    if (q) {
      items = items.filter((item) => {
        const haystack = [
          item.title,
          item.company,
          item.location,
          item.domain,
          item.source,
          item.summary,
          ...item.mustHaveSkills,
          ...item.niceToHaveSkills,
        ]
          .join(" ")
          .toLowerCase();
        return haystack.includes(q);
      });
    }

    if (sort === "stipend") {
      items.sort((a, b) => b.stipendMax - a.stipendMax || b.stipendMin - a.stipendMin);
    } else if (sort === "match") {
      items.sort(
        (a, b) =>
          (b.matchScore ?? 0) - (a.matchScore ?? 0) ||
          new Date(b.postedDate).getTime() - new Date(a.postedDate).getTime()
      );
    } else {
      items.sort(
        (a, b) =>
          new Date(b.postedDate).getTime() - new Date(a.postedDate).getTime()
      );
    }

    return NextResponse.json({
      items,
      total: items.length,
      hasResumeData:
        profile.resumeText.trim().length > 0 || profile.skills.length > 0,
    });
  } catch (error) {
    console.error("GET /api/internships failed:", error);
    return NextResponse.json(
      { error: "Failed to load internships. Verify database connection." },
      { status: 500 }
    );
  }
}
