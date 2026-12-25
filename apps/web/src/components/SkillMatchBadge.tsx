"use client";

import React from "react";
import { Sparkles, CheckCircle2, AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";

interface SkillMatchBadgeProps {
  score?: number;
  hasResumeData?: boolean;
  className?: string;
}

export function SkillMatchBadge({
  score = 0,
  hasResumeData = false,
  className,
}: SkillMatchBadgeProps) {
  if (!hasResumeData) {
    return (
      <span
        title="Paste your resume on the My Resume page to unlock match scores"
        className={cn(
          "inline-flex items-center gap-1 rounded-md border border-dashed border-border bg-muted/50 px-2 py-0.5 text-[11px] font-medium text-muted-foreground",
          className
        )}
      >
        <Sparkles className="h-3 w-3" />
        Add resume
      </span>
    );
  }

  const tier =
    score >= 75
      ? {
          classes:
            "border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
          Icon: CheckCircle2,
        }
      : score >= 45
        ? {
            classes:
              "border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-300",
            Icon: AlertCircle,
          }
        : {
            classes:
              "border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300",
            Icon: AlertCircle,
          };

  const { Icon } = tier;

  return (
    <span
      title={`Estimated resume match: ${score}%`}
      className={cn(
        "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums",
        tier.classes,
        className
      )}
    >
      <Icon className="h-3 w-3" />
      {score}% match
    </span>
  );
}
