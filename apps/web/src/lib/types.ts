export const DOMAINS = [
  "Web Development",
  "Python Developer",
  "Full Stack",
  "AI/ML",
  "Data Science",
  "Cybersecurity",
  "Backend",
] as const;

export type Domain = (typeof DOMAINS)[number];

export const SOURCES = [
  "Internshala",
  "Unstop",
  "Indeed",
  "Naukri",
  "WeWorkRemotely",
  "Jobicy",
  "Himalayas",
  "PublicAPI",
] as const;
export type Source = (typeof SOURCES)[number];

export const WORK_MODES = ["Remote", "Hybrid", "Onsite"] as const;
export type WorkMode = (typeof WORK_MODES)[number];

export const TRACKER_STATUSES = [
  "Saved",
  "Applied",
  "Interviewing",
  "Rejected",
] as const;
export type TrackerStatus = (typeof TRACKER_STATUSES)[number];

export const DURATIONS = [
  "2 Months",
  "3 Months",
  "4 Months",
  "6 Months",
] as const;

export const SORT_OPTIONS = [
  { value: "newest", label: "Newest" },
  { value: "stipend", label: "Highest Stipend" },
  { value: "match", label: "Best Resume Match" },
] as const;
export type SortOption = (typeof SORT_OPTIONS)[number]["value"];

export interface TrackerEntryDTO {
  id: string;
  internshipId: string;
  status: TrackerStatus;
  notes: string | null;
  updatedAt: string;
}

export interface InternshipDTO {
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
  postedDate: string;
  rawDescription: string;
  summary: string;
  mustHaveSkills: string[];
  niceToHaveSkills: string[];
  resumeChecklist: string[];
  createdAt: string;
  tracker: TrackerEntryDTO | null;
  matchScore?: number;
  matchedSkills?: string[];
  missingSkills?: string[];
  matchedNiceSkills?: string[];
}

export interface UserProfileDTO {
  id: string;
  resumeText: string;
  skills: string[];
  updatedAt: string;
}

export interface SyncResponseDTO {
  synced_count: number;
  upserted_count: number;
  created_count: number;
  updated_count: number;
  sources_summary?: Record<string, string>;
  warnings?: string[];
  syncLog?: SyncLogDTO;
}

export interface SyncLogDTO {
  id: string;
  trigger: "manual" | "scheduled" | string;
  syncedAt: string;
  itemsFound: number;
  itemsAdded: number;
  itemsUpdated: number;
  status: "success" | "partial" | "failed" | string;
  errors: string[];
}

export interface TailorResultDTO {
  bullets: string[];
  coverNote: string;
  matchedSkills: string[];
  missingSkills: string[];
  generatorUsed: "gemini" | "template_fallback" | "local_fallback" | string;
}
