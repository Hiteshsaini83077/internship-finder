import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  prisma,
  serializeInternship,
  serializeUserProfile,
} from "@/lib/prisma";
import { calculateSkillMatch } from "@/lib/matcher";
import { TRACKER_STATUSES } from "@/lib/types";

export const dynamic = "force-dynamic";

const upsertTrackerSchema = z.object({
  internshipId: z.string().min(1, "internshipId is required"),
  status: z.enum(TRACKER_STATUSES),
  notes: z.string().max(4000).optional().nullable(),
});

export async function GET() {
  try {
    const [entries, profileRow] = await Promise.all([
      prisma.trackerEntry.findMany({
        include: {
          internship: {
            include: { tracker: true },
          },
        },
        orderBy: { updatedAt: "desc" },
      }),
      prisma.userProfile.findUnique({ where: { id: "default" } }),
    ]);

    const profile = profileRow
      ? serializeUserProfile(profileRow)
      : { id: "default", resumeText: "", skills: [], updatedAt: "" };

    const items = entries.map((entry) => {
      const dto = serializeInternship(entry.internship);
      const match = calculateSkillMatch(
        dto.mustHaveSkills,
        dto.niceToHaveSkills,
        profile.resumeText,
        profile.skills
      );
      return {
        id: entry.id,
        internshipId: entry.internshipId,
        status: entry.status,
        notes: entry.notes ?? null,
        updatedAt: entry.updatedAt.toISOString(),
        internship: {
          ...dto,
          matchScore: match.score,
          matchedSkills: match.matchedSkills,
          missingSkills: match.missingSkills,
          matchedNiceSkills: match.matchedNiceSkills,
        },
      };
    });

    return NextResponse.json({
      items,
      hasResumeData:
        profile.resumeText.trim().length > 0 || profile.skills.length > 0,
    });
  } catch (error) {
    console.error("GET /api/tracker failed:", error);
    return NextResponse.json(
      { error: "Failed to load tracker entries." },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = upsertTrackerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid tracker payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { internshipId, status, notes } = parsed.data;

    const exists = await prisma.internship.findUnique({
      where: { id: internshipId },
      select: { id: true },
    });
    if (!exists) {
      return NextResponse.json(
        { error: "Referenced internship not found" },
        { status: 404 }
      );
    }

    const entry = await prisma.trackerEntry.upsert({
      where: { internshipId },
      update: {
        status,
        ...(notes !== undefined ? { notes } : {}),
      },
      create: {
        internshipId,
        status,
        notes: notes ?? null,
      },
    });

    return NextResponse.json({
      id: entry.id,
      internshipId: entry.internshipId,
      status: entry.status,
      notes: entry.notes ?? null,
      updatedAt: entry.updatedAt.toISOString(),
    });
  } catch (error) {
    console.error("POST /api/tracker failed:", error);
    return NextResponse.json(
      { error: "Failed to update tracker status." },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    let internshipId = req.nextUrl.searchParams.get("internshipId") || "";
    if (!internshipId) {
      const body = await req.json().catch(() => null);
      if (body && typeof body.internshipId === "string") {
        internshipId = body.internshipId;
      }
    }

    if (!internshipId) {
      return NextResponse.json(
        { error: "internshipId is required" },
        { status: 400 }
      );
    }

    await prisma.trackerEntry.deleteMany({
      where: { internshipId },
    });

    return NextResponse.json({ deleted: true, internshipId });
  } catch (error) {
    console.error("DELETE /api/tracker failed:", error);
    return NextResponse.json(
      { error: "Failed to remove tracker entry." },
      { status: 500 }
    );
  }
}
