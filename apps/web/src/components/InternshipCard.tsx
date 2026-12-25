"use client";

import React from "react";
import {
  Bookmark,
  BookmarkCheck,
  Building2,
  Clock,
  IndianRupee,
  MapPin,
  ArrowUpRight,
  Sparkles,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SkillMatchBadge } from "@/components/SkillMatchBadge";
import type { InternshipDTO } from "@/lib/types";
import { cn, formatRelativeDate, isNewToday } from "@/lib/utils";

interface InternshipCardProps {
  internship: InternshipDTO;
  hasResumeData: boolean;
  onViewDetails: (internship: InternshipDTO) => void;
  onToggleSave: (internship: InternshipDTO) => void;
  saving?: boolean;
}

const SOURCE_STYLES: Record<string, string> = {
  Internshala:
    "border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300",
  Unstop:
    "border-blue-500/30 bg-blue-500/10 text-blue-700 dark:text-blue-300",
  Indeed:
    "border-indigo-500/30 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300",
  Naukri:
    "border-violet-500/30 bg-violet-500/10 text-violet-700 dark:text-violet-300",
  WeWorkRemotely:
    "border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300",
  Jobicy:
    "border-cyan-500/30 bg-cyan-500/10 text-cyan-700 dark:text-cyan-300",
  Himalayas:
    "border-fuchsia-500/30 bg-fuchsia-500/10 text-fuchsia-700 dark:text-fuchsia-300",
  PublicAPI:
    "border-teal-500/30 bg-teal-500/10 text-teal-700 dark:text-teal-300",
};

const MODE_STYLES: Record<string, string> = {
  Remote:
    "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  Hybrid:
    "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300",
  Onsite:
    "border-slate-500/30 bg-slate-500/10 text-slate-700 dark:text-slate-300",
};

export function InternshipCard({
  internship,
  hasResumeData,
  onViewDetails,
  onToggleSave,
  saving = false,
}: InternshipCardProps) {
  const isTracked = Boolean(internship.tracker);
  const trackerStatus = internship.tracker?.status;
  const topSkills = internship.mustHaveSkills.slice(0, 3);
  const extraSkillCount = Math.max(0, internship.mustHaveSkills.length - 3);
  const matchedSet = new Set(
    (internship.matchedSkills || []).map((s) => s.toLowerCase())
  );

  return (
    <article className="group flex h-full flex-col rounded-xl border border-border bg-card p-5 shadow-sm transition-all hover:border-primary/40 hover:shadow-md">
      {/* Header Badges + Bookmark */}
      <div className="mb-3 flex items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge
            variant="outline"
            className={cn(
              "text-[11px]",
              SOURCE_STYLES[internship.source] || ""
            )}
          >
            {internship.source}
          </Badge>
          <Badge
            variant="outline"
            className={cn("text-[11px]", MODE_STYLES[internship.mode] || "")}
          >
            {internship.mode}
          </Badge>
          {isNewToday(internship.postedDate) && (
            <Badge
              variant="success"
              className="gap-1 border-emerald-500/40 bg-emerald-500/15 text-[11px] font-semibold"
            >
              <Sparkles className="h-3 w-3" />
              New Today
            </Badge>
          )}
          {trackerStatus && (
            <Badge variant="info" className="text-[11px]">
              {trackerStatus}
            </Badge>
          )}
        </div>

        <button
          type="button"
          onClick={() => onToggleSave(internship)}
          disabled={saving}
          aria-label={isTracked ? "Remove from saved" : "Save internship"}
          title={
            isTracked
              ? `Tracked as ${trackerStatus} — click to remove`
              : "Save internship"
          }
          className={cn(
            "rounded-md p-1.5 transition-colors disabled:opacity-50",
            isTracked
              ? "bg-primary/10 text-primary hover:bg-primary/20"
              : "text-muted-foreground hover:bg-accent hover:text-foreground"
          )}
        >
          {isTracked ? (
            <BookmarkCheck className="h-4 w-4" />
          ) : (
            <Bookmark className="h-4 w-4" />
          )}
        </button>
      </div>

      {/* Title & Company */}
      <div className="mb-3">
        <button
          type="button"
          onClick={() => onViewDetails(internship)}
          className="text-left focus:outline-none"
        >
          <h3 className="line-clamp-2 text-base font-semibold leading-snug tracking-tight transition-colors group-hover:text-primary">
            {internship.title}
          </h3>
        </button>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1 font-medium text-foreground/85">
            <Building2 className="h-3.5 w-3.5 text-muted-foreground" />
            {internship.company}
          </span>
          <span className="inline-flex items-center gap-1">
            <MapPin className="h-3.5 w-3.5" />
            {internship.location}
          </span>
        </div>
      </div>

      {/* Stipend, Duration, Match */}
      <div className="mb-4 flex flex-wrap items-center gap-2 text-xs">
        <span className="inline-flex items-center gap-1 rounded-md bg-muted px-2 py-1 font-mono text-[11px] font-medium text-foreground">
          <IndianRupee className="h-3 w-3 text-muted-foreground" />
          {internship.stipendText.replace(/^₹/, "")}
        </span>
        <span className="inline-flex items-center gap-1 rounded-md bg-muted px-2 py-1 text-[11px] text-muted-foreground">
          <Clock className="h-3 w-3" />
          {internship.duration}
        </span>
        <SkillMatchBadge
          score={internship.matchScore}
          hasResumeData={hasResumeData}
        />
      </div>

      {/* Top 3 Must-Have Skills */}
      <div className="mb-4 flex flex-wrap gap-1.5">
        {topSkills.map((skill) => {
          const matched = hasResumeData && matchedSet.has(skill.toLowerCase());
          return (
            <Badge
              key={skill}
              variant={matched ? "success" : "secondary"}
              className="font-mono text-[11px] font-normal"
            >
              {skill}
            </Badge>
          );
        })}
        {extraSkillCount > 0 && (
          <Badge variant="outline" className="font-mono text-[11px] text-muted-foreground">
            +{extraSkillCount} more
          </Badge>
        )}
      </div>

      {/* Footer */}
      <div className="mt-auto flex items-center justify-between gap-2 border-t border-border/70 pt-3">
        <span className="text-[11px] text-muted-foreground">
          {internship.domain} · {formatRelativeDate(internship.postedDate)}
        </span>
        <Button
          size="sm"
          variant="outline"
          onClick={() => onViewDetails(internship)}
          className="h-8 gap-1 text-xs"
        >
          View Details
          <ArrowUpRight className="h-3.5 w-3.5" />
        </Button>
      </div>
    </article>
  );
}
