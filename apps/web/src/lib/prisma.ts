import { PrismaClient } from "@prisma/client";
import type { InternshipDTO, TrackerStatus, UserProfileDTO } from "./types";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

/**
 * True when running against the SQLite fallback schema where string arrays
 * are stored as JSON-encoded strings.
 */
export function isSqliteProvider(): boolean {
  const provider = (process.env.DATABASE_PROVIDER || "").toLowerCase();
  if (provider === "sqlite") return true;
  const url = (process.env.DATABASE_URL || "").toLowerCase();
  return url.startsWith("file:");
}

/**
 * Reads either a native Postgres string[] or a SQLite JSON-string column
 * into a clean string[].
 */
export function toStringArray(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value
      .filter((item): item is string => typeof item === "string")
      .map((s) => s.trim())
      .filter(Boolean);
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return [];
    try {
      const parsed: unknown = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        return parsed
          .filter((item): item is string => typeof item === "string")
          .map((s) => s.trim())
          .filter(Boolean);
      }
    } catch {
      return trimmed
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
    }
  }
  return [];
}

/**
 * Formats a string[] for Prisma writes across PostgreSQL (string[]) and SQLite (JSON string).
 * Casts through `never` so strict TypeScript accepts either generated Prisma schema.
 */
export function fromStringArray(values: string[]): never {
  const clean = Array.from(
    new Set(values.map((s) => s.trim()).filter(Boolean))
  );
  return (isSqliteProvider() ? JSON.stringify(clean) : clean) as unknown as never;
}

interface RawTrackerRow {
  id: string;
  internshipId: string;
  status: string;
  notes?: string | null;
  updatedAt: Date | string;
}

interface RawInternshipRow {
  id: string;
  dedupeHash: string;
  title: string;
  company: string;
  source: string;
  applyUrl: string;
  location: string;
  mode: string;
  stipendMin: number;
  stipendMax: number;
  stipendText: string;
  duration: string;
  domain: string;
  postedDate: Date | string;
  rawDescription: string;
  summary: string;
  mustHaveSkills: unknown;
  niceToHaveSkills: unknown;
  resumeChecklist: unknown;
  createdAt: Date | string;
  tracker?: RawTrackerRow | null;
}

export function serializeInternship(row: RawInternshipRow): InternshipDTO {
  return {
    id: row.id,
    dedupeHash: row.dedupeHash,
    title: row.title,
    company: row.company,
    source: row.source,
    applyUrl: row.applyUrl,
    location: row.location,
    mode: row.mode,
    stipendMin: row.stipendMin,
    stipendMax: row.stipendMax,
    stipendText: row.stipendText,
    duration: row.duration,
    domain: row.domain,
    postedDate:
      row.postedDate instanceof Date
        ? row.postedDate.toISOString()
        : String(row.postedDate),
    rawDescription: row.rawDescription,
    summary: row.summary,
    mustHaveSkills: toStringArray(row.mustHaveSkills),
    niceToHaveSkills: toStringArray(row.niceToHaveSkills),
    resumeChecklist: toStringArray(row.resumeChecklist),
    createdAt:
      row.createdAt instanceof Date
        ? row.createdAt.toISOString()
        : String(row.createdAt),
    tracker: row.tracker
      ? {
          id: row.tracker.id,
          internshipId: row.tracker.internshipId,
          status: row.tracker.status as TrackerStatus,
          notes: row.tracker.notes ?? null,
          updatedAt:
            row.tracker.updatedAt instanceof Date
              ? row.tracker.updatedAt.toISOString()
              : String(row.tracker.updatedAt),
        }
      : null,
  };
}

interface RawUserProfileRow {
  id: string;
  resumeText?: string | null;
  skills: unknown;
  updatedAt: Date | string;
}

export function serializeUserProfile(row: RawUserProfileRow): UserProfileDTO {
  return {
    id: row.id,
    resumeText: row.resumeText ?? "",
    skills: toStringArray(row.skills),
    updatedAt:
      row.updatedAt instanceof Date
        ? row.updatedAt.toISOString()
        : String(row.updatedAt),
  };
}
