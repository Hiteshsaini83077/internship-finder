import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatINR(amount: number): string {
  if (!amount || amount <= 0) return "Unpaid";
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatRelativeDate(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return "Recently";
  const diffMs = Date.now() - date.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  if (diffDays <= 0) return "Today";
  if (diffDays === 1) return "1d ago";
  if (diffDays < 30) return `${diffDays}d ago`;
  const months = Math.floor(diffDays / 30);
  return months === 1 ? "1mo ago" : `${months}mo ago`;
}

export function formatRelativeTime(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return "unknown";
  const diffSec = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (diffSec < 60) return "just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  return diffDays === 1 ? "1d ago" : `${diffDays}d ago`;
}

export function isNewToday(isoDate: string): boolean {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return false;
  const diffMs = Date.now() - date.getTime();
  // Within last 24 hours (allowing tiny clock skew up to +10 min)
  return diffMs >= -10 * 60 * 1000 && diffMs <= 24 * 60 * 60 * 1000;
}

export function isValidHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

/**
 * Sanitizes SCRAPER_API_URL (handles accidental trailing slashes, whitespace,
 * surrounding quotes, or pasted Markdown links like `[url](url)`).
 */
export function normalizeScraperUrl(raw?: string): string {
  let value = (raw || "http://localhost:8000").trim();
  // Strip surrounding quotes if accidentally included in hosting env UI
  value = value.replace(/^["']+|["']+$/g, "").trim();
  // Extract URL from accidental markdown link: [label](https://...)
  const mdMatch = value.match(/^\[[^\]]*\]\((https?:\/\/[^)\s]+)\)$/i);
  if (mdMatch) {
    value = mdMatch[1].trim();
  }
  return value.replace(/\/+$/, "");
}

/**
 * Returns true when `url` points to a specific individual job/internship posting
 * rather than a generic search/category index page.
 */
export function isDirectListingUrl(url: string): boolean {
  if (!isValidHttpUrl(url)) return false;
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();
    const path = parsed.pathname.toLowerCase().replace(/\/+$/, "");

    if (host.includes("internshala.com")) {
      return path.includes("/internship/detail/") || path.includes("/job/detail/");
    }
    if (host.includes("indeed.com")) {
      return (
        path.includes("/viewjob") ||
        (path.includes("/rc/clk") && parsed.searchParams.has("jk"))
      );
    }
    if (host.includes("naukri.com")) {
      return path.includes("job-listings-");
    }
    if (host.includes("remotive.com")) {
      return /\/remote-jobs\/[^/]+\/.+-\d+$/.test(path);
    }
    if (host.includes("unstop.com")) {
      return path.includes("/internships/") || path.includes("/jobs/");
    }
    if (host.includes("jobicy.com")) {
      return /\/jobs\/\d+/.test(path);
    }
    if (host.includes("weworkremotely.com")) {
      return path.includes("/remote-jobs/") && path.split("/").length >= 3;
    }
    if (host.includes("himalayas.app")) {
      return path.includes("/companies/") && path.includes("/jobs/");
    }
    if (host.includes("arbeitnow.")) {
      return path.includes("/jobs/companies/") || path.split("/").length >= 4;
    }
    return path.length > 1;
  } catch {
    return false;
  }
}

export function sourceToApiSlug(source: string): string {
  switch (source) {
    case "Internshala":
      return "internshala";
    case "Unstop":
      return "unstop";
    case "Indeed":
      return "indeed";
    case "Naukri":
      return "naukri";
    case "WeWorkRemotely":
      return "weworkremotely";
    case "Jobicy":
      return "jobicy";
    case "Himalayas":
      return "himalayas";
    case "PublicAPI":
      return "public_api";
    default:
      return source.toLowerCase();
  }
}
