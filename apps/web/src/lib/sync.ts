import { z } from "zod";
import { fromStringArray, prisma } from "@/lib/prisma";
import type { SyncLogDTO } from "@/lib/types";

export const scraperItemSchema = z.object({
  dedupeHash: z.string().min(16),
  title: z.string().min(1),
  company: z.string().min(1),
  source: z.string().min(1),
  applyUrl: z
    .string()
    .url()
    .refine(
      (u) => u.startsWith("https://") || u.startsWith("http://"),
      "applyUrl must be http or https"
    ),
  location: z.string().min(1),
  mode: z.string().min(1),
  stipendMin: z.number().int().nonnegative().default(0),
  stipendMax: z.number().int().nonnegative().default(0),
  stipendText: z.string().default("Check listing"),
  duration: z.string().default("3 Months"),
  domain: z.string().min(1),
  postedDate: z.string().optional(),
  rawDescription: z.string().default(""),
  summary: z.string().default(""),
  mustHaveSkills: z.array(z.string()).default([]),
  niceToHaveSkills: z.array(z.string()).default([]),
  resumeChecklist: z.array(z.string()).default([]),
});

export function serializeSyncLog(row: {
  id: string;
  trigger: string;
  syncedAt: Date;
  itemsFound: number;
  itemsAdded: number;
  itemsUpdated: number;
  status: string;
  errors: string | null;
}): SyncLogDTO {
  let errors: string[] = [];
  if (row.errors) {
    try {
      const parsed: unknown = JSON.parse(row.errors);
      if (Array.isArray(parsed)) {
        errors = parsed.filter((e): e is string => typeof e === "string");
      } else {
        errors = [String(row.errors)];
      }
    } catch {
      errors = [row.errors];
    }
  }
  return {
    id: row.id,
    trigger: row.trigger,
    syncedAt: row.syncedAt.toISOString(),
    itemsFound: row.itemsFound,
    itemsAdded: row.itemsAdded,
    itemsUpdated: row.itemsUpdated,
    status: row.status,
    errors,
  };
}

export async function upsertScrapedItems(rawItems: unknown[]): Promise<{
  createdCount: number;
  updatedCount: number;
}> {
  let createdCount = 0;
  let updatedCount = 0;

  for (const rawItem of rawItems) {
    const valid = scraperItemSchema.safeParse(rawItem);
    if (!valid.success) continue;
    const item = valid.data;

    const parsedDate = item.postedDate ? new Date(item.postedDate) : new Date();
    const safeDate = Number.isNaN(parsedDate.getTime())
      ? new Date()
      : parsedDate;

    const existing = await prisma.internship.findUnique({
      where: { dedupeHash: item.dedupeHash },
      select: { id: true },
    });

    await prisma.internship.upsert({
      where: { dedupeHash: item.dedupeHash },
      update: {
        title: item.title,
        company: item.company,
        source: item.source,
        applyUrl: item.applyUrl,
        location: item.location,
        mode: item.mode,
        stipendMin: item.stipendMin,
        stipendMax: item.stipendMax,
        stipendText: item.stipendText,
        duration: item.duration,
        domain: item.domain,
        postedDate: safeDate,
        rawDescription: item.rawDescription,
        summary: item.summary,
        mustHaveSkills: fromStringArray(item.mustHaveSkills),
        niceToHaveSkills: fromStringArray(item.niceToHaveSkills),
        resumeChecklist: fromStringArray(item.resumeChecklist),
      },
      create: {
        dedupeHash: item.dedupeHash,
        title: item.title,
        company: item.company,
        source: item.source,
        applyUrl: item.applyUrl,
        location: item.location,
        mode: item.mode,
        stipendMin: item.stipendMin,
        stipendMax: item.stipendMax,
        stipendText: item.stipendText,
        duration: item.duration,
        domain: item.domain,
        postedDate: safeDate,
        rawDescription: item.rawDescription,
        summary: item.summary,
        mustHaveSkills: fromStringArray(item.mustHaveSkills),
        niceToHaveSkills: fromStringArray(item.niceToHaveSkills),
        resumeChecklist: fromStringArray(item.resumeChecklist),
      },
    });

    if (existing) {
      updatedCount++;
    } else {
      createdCount++;
    }
  }

  return { createdCount, updatedCount };
}
