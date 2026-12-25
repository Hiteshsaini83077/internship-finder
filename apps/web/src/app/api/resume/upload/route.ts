import { NextRequest, NextResponse } from "next/server";
import {
  fromStringArray,
  prisma,
  serializeUserProfile,
} from "@/lib/prisma";
import { extractSkillsFromText } from "@/lib/matcher";
import { normalizeScraperUrl } from "@/lib/utils";

export const dynamic = "force-dynamic";

const MAX_PDF_BYTES = 5 * 1024 * 1024; // 5 MB

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Please select a PDF file to upload." },
        { status: 400 }
      );
    }

    const filename = file.name || "resume.pdf";
    const isPdf =
      filename.toLowerCase().endsWith(".pdf") ||
      file.type.toLowerCase() === "application/pdf";

    if (!isPdf) {
      return NextResponse.json(
        { error: "Only PDF files (.pdf) are supported." },
        { status: 400 }
      );
    }

    if (file.size === 0) {
      return NextResponse.json(
        { error: "Uploaded PDF file is empty." },
        { status: 400 }
      );
    }

    if (file.size > MAX_PDF_BYTES) {
      return NextResponse.json(
        { error: "PDF file must be 5 MB or smaller." },
        { status: 413 }
      );
    }

    const scraperBase = normalizeScraperUrl(process.env.SCRAPER_API_URL);

    const outbound = new FormData();
    outbound.append("file", file, filename);

    let scraperRes: Response;
    try {
      scraperRes = await fetch(`${scraperBase}/resume/parse-pdf`, {
        method: "POST",
        body: outbound,
        signal: AbortSignal.timeout(60000),
      });
    } catch (networkErr) {
      console.error("FastAPI PDF parser unreachable:", networkErr);
      return NextResponse.json(
        {
          error: `PDF parser service unreachable at ${scraperBase}. Start FastAPI with: uvicorn main:app --reload --port 8000 (or paste your resume text manually below).`,
        },
        { status: 503 }
      );
    }

    const data = await scraperRes.json().catch(() => ({}));
    if (!scraperRes.ok) {
      return NextResponse.json(
        {
          error:
            typeof data.detail === "string"
              ? data.detail
              : `PDF extraction failed (HTTP ${scraperRes.status}).`,
        },
        { status: scraperRes.status }
      );
    }

    const resumeText =
      typeof data.resumeText === "string" ? data.resumeText.trim() : "";
    if (!resumeText) {
      return NextResponse.json(
        { error: "No readable text found in this PDF." },
        { status: 422 }
      );
    }

    const pySkills: string[] = Array.isArray(data.skills)
      ? data.skills.filter((s: unknown): s is string => typeof s === "string")
      : [];
    const tsSkills = extractSkillsFromText(resumeText);
    const mergedSkills = Array.from(new Set([...tsSkills, ...pySkills]));

    const updated = await prisma.userProfile.upsert({
      where: { id: "default" },
      update: {
        resumeText,
        skills: fromStringArray(mergedSkills),
      },
      create: {
        id: "default",
        resumeText,
        skills: fromStringArray(mergedSkills),
      },
    });

    return NextResponse.json({
      filename: typeof data.filename === "string" ? data.filename : filename,
      pageCount: typeof data.pageCount === "number" ? data.pageCount : 1,
      profile: serializeUserProfile(updated),
    });
  } catch (error) {
    console.error("POST /api/resume/upload failed:", error);
    return NextResponse.json(
      { error: "Failed to process uploaded PDF resume." },
      { status: 500 }
    );
  }
}
