import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { serializeSyncLog } from "@/lib/sync";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const logs = await prisma.syncLog.findMany({
      orderBy: { syncedAt: "desc" },
      take: 10,
    });

    const serialized = logs.map(serializeSyncLog);
    return NextResponse.json({
      lastSync: serialized[0] ?? null,
      history: serialized,
    });
  } catch (error) {
    console.error("GET /api/sync/status failed:", error);
    return NextResponse.json(
      { error: "Failed to load sync history." },
      { status: 500 }
    );
  }
}
