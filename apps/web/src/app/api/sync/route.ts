import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { serializeSyncLog, upsertScrapedItems } from "@/lib/sync";
import { DOMAINS } from "@/lib/types";
import { normalizeScraperUrl } from "@/lib/utils";

export const dynamic = "force-dynamic";

const syncRequestSchema = z.object({
  domains: z.array(z.string()).optional(),
  sources: z.array(z.string()).optional(),
  limit_per_source: z.number().int().min(1).max(30).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.json().catch(() => ({}));
    const parsedReq = syncRequestSchema.safeParse(rawBody);
    if (!parsedReq.success) {
      return NextResponse.json(
        { error: "Invalid sync request body", details: parsedReq.error.flatten() },
        { status: 400 }
      );
    }

    const scraperBase = normalizeScraperUrl(process.env.SCRAPER_API_URL);

    const payload = {
      domains:
        parsedReq.data.domains && parsedReq.data.domains.length > 0
          ? parsedReq.data.domains
          : [...DOMAINS],
      sources:
        parsedReq.data.sources && parsedReq.data.sources.length > 0
          ? parsedReq.data.sources
          : [
              "internshala",
              "unstop",
              "indeed",
              "naukri",
              "weworkremotely",
              "jobicy",
              "himalayas",
              "public_api",
            ],
      limit_per_source: parsedReq.data.limit_per_source ?? 8,
    };

    let scraperRes: Response;
    try {
      scraperRes = await fetch(`${scraperBase}/scrape`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(60000),
      });
    } catch (networkErr) {
      console.error("Could not reach FastAPI scraper:", networkErr);
      const errMsg = `Scraper service unreachable at ${scraperBase}. Start FastAPI with: uvicorn main:app --reload --port 8000`;
      await prisma.syncLog
        .create({
          data: {
            trigger: "manual",
            itemsFound: 0,
            itemsAdded: 0,
            itemsUpdated: 0,
            status: "failed",
            errors: JSON.stringify([errMsg]),
          },
        })
        .catch(() => null);
      return NextResponse.json({ error: errMsg }, { status: 503 });
    }

    if (!scraperRes.ok) {
      const text = await scraperRes.text().catch(() => "");
      const errMsg = `Scraper returned HTTP ${scraperRes.status}: ${text.slice(0, 200)}`;
      await prisma.syncLog
        .create({
          data: {
            trigger: "manual",
            itemsFound: 0,
            itemsAdded: 0,
            itemsUpdated: 0,
            status: "failed",
            errors: JSON.stringify([errMsg]),
          },
        })
        .catch(() => null);
      return NextResponse.json({ error: errMsg }, { status: 502 });
    }

    const data = await scraperRes.json();
    const rawItems: unknown[] = Array.isArray(data.items) ? data.items : [];
    const warnings: string[] = Array.isArray(data.warnings) ? data.warnings : [];

    const { createdCount, updatedCount } = await upsertScrapedItems(rawItems);
    const itemsFound = data.synced_count ?? createdCount + updatedCount;

    const logRow = await prisma.syncLog.create({
      data: {
        trigger: "manual",
        itemsFound,
        itemsAdded: createdCount,
        itemsUpdated: updatedCount,
        status: warnings.length > 0 ? "partial" : "success",
        errors: warnings.length > 0 ? JSON.stringify(warnings) : null,
      },
    });

    return NextResponse.json({
      synced_count: itemsFound,
      upserted_count: createdCount + updatedCount,
      created_count: createdCount,
      updated_count: updatedCount,
      sources_summary: data.sources_summary ?? {},
      warnings,
      syncLog: serializeSyncLog(logRow),
    });
  } catch (error) {
    console.error("POST /api/sync failed:", error);
    return NextResponse.json(
      { error: "Failed to sync live listings." },
      { status: 500 }
    );
  }
}
