import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { serializeSyncLog, upsertScrapedItems } from "@/lib/sync";

export const dynamic = "force-dynamic";

const ingestSchema = z.object({
  trigger: z.enum(["manual", "scheduled"]).default("scheduled"),
  synced_count: z.number().int().nonnegative().optional(),
  items: z.array(z.unknown()).default([]),
  warnings: z.array(z.string()).default([]),
  status: z.enum(["success", "partial", "failed"]).optional(),
});

/**
 * Webhook endpoint invoked by FastAPI's APScheduler background job
 * so scheduled 12-hour syncs persist directly to Prisma and SyncLog.
 */
export async function POST(req: NextRequest) {
  const secret = (process.env.SYNC_WEBHOOK_SECRET || "").trim();
  if (secret) {
    const provided = req.headers.get("x-sync-secret") || "";
    if (provided !== secret) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  try {
    const body = await req.json();
    const parsed = ingestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid ingest payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { trigger, items, warnings } = parsed.data;
    const { createdCount, updatedCount } = await upsertScrapedItems(items);
    const itemsFound = parsed.data.synced_count ?? items.length;
    const derivedStatus =
      parsed.data.status ?? (warnings.length > 0 ? "partial" : "success");

    const logRow = await prisma.syncLog.create({
      data: {
        trigger,
        itemsFound,
        itemsAdded: createdCount,
        itemsUpdated: updatedCount,
        status: derivedStatus,
        errors: warnings.length > 0 ? JSON.stringify(warnings) : null,
      },
    });

    return NextResponse.json({
      created_count: createdCount,
      updated_count: updatedCount,
      syncLog: serializeSyncLog(logRow),
    });
  } catch (error) {
    console.error("POST /api/sync/ingest failed:", error);
    return NextResponse.json(
      { error: "Failed to ingest scheduled sync items." },
      { status: 500 }
    );
  }
}
