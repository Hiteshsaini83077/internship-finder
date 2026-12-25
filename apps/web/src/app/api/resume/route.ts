import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  fromStringArray,
  prisma,
  serializeUserProfile,
} from "@/lib/prisma";
import { extractSkillsFromText } from "@/lib/matcher";

export const dynamic = "force-dynamic";

const updateResumeSchema = z.object({
  resumeText: z.string().max(40000).default(""),
  skills: z.array(z.string().min(1).max(60)).optional(),
});

export async function GET() {
  try {
    const profile = await prisma.userProfile.upsert({
      where: { id: "default" },
      update: {},
      create: {
        id: "default",
        resumeText: "",
        skills: fromStringArray([]),
      },
    });
    return NextResponse.json(serializeUserProfile(profile));
  } catch (error) {
    console.error("GET /api/resume failed:", error);
    return NextResponse.json(
      { error: "Failed to load user resume profile." },
      { status: 500 }
    );
  }
}

export async function PUT(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = updateResumeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid resume payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { resumeText } = parsed.data;
    const finalSkills =
      parsed.data.skills !== undefined
        ? Array.from(
            new Set(parsed.data.skills.map((s) => s.trim()).filter(Boolean))
          )
        : extractSkillsFromText(resumeText);

    const updated = await prisma.userProfile.upsert({
      where: { id: "default" },
      update: {
        resumeText,
        skills: fromStringArray(finalSkills),
      },
      create: {
        id: "default",
        resumeText,
        skills: fromStringArray(finalSkills),
      },
    });

    return NextResponse.json(serializeUserProfile(updated));
  } catch (error) {
    console.error("PUT /api/resume failed:", error);
    return NextResponse.json(
      { error: "Failed to save resume profile." },
      { status: 500 }
    );
  }
}

export const POST = PUT;
