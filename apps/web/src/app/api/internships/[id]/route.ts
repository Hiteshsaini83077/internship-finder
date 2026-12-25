import { NextRequest, NextResponse } from "next/server";
import {
  prisma,
  serializeInternship,
  serializeUserProfile,
} from "@/lib/prisma";
import { calculateSkillMatch } from "@/lib/matcher";

export const dynamic = "force-dynamic";

export async function GET(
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

    const dto = serializeInternship(row);
    const profile = profileRow
      ? serializeUserProfile(profileRow)
      : { id: "default", resumeText: "", skills: [], updatedAt: "" };

    const match = calculateSkillMatch(
      dto.mustHaveSkills,
      dto.niceToHaveSkills,
      profile.resumeText,
      profile.skills
    );

    return NextResponse.json({
      ...dto,
      matchScore: match.score,
      matchedSkills: match.matchedSkills,
      missingSkills: match.missingSkills,
      matchedNiceSkills: match.matchedNiceSkills,
      hasResumeData: match.hasResumeData,
    });
  } catch (error) {
    console.error("GET /api/internships/[id] failed:", error);
    return NextResponse.json(
      { error: "Failed to fetch internship details." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const existing = await prisma.internship.findUnique({
      where: { id: params.id },
      select: { id: true },
    });
    if (!existing) {
      return NextResponse.json(
        { error: "Internship not found" },
        { status: 404 }
      );
    }
    await prisma.internship.delete({ where: { id: params.id } });
    return NextResponse.json({ deleted: true, id: params.id });
  } catch (error) {
    console.error("DELETE /api/internships/[id] failed:", error);
    return NextResponse.json(
      { error: "Failed to delete internship." },
      { status: 500 }
    );
  }
}
