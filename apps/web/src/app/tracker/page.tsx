"use client";

import React from "react";
import Link from "next/link";
import {
  Building2,
  ExternalLink,
  KanbanSquare,
  Table2,
  Trash2,
  ArrowUpRight,
  Bookmark,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { SkillMatchBadge } from "@/components/SkillMatchBadge";
import { InternshipDrawer } from "@/components/InternshipDrawer";
import {
  TRACKER_STATUSES,
  type InternshipDTO,
  type TrackerStatus,
} from "@/lib/types";
import { cn, formatRelativeDate, isValidHttpUrl } from "@/lib/utils";

interface TrackerRow {
  id: string;
  internshipId: string;
  status: TrackerStatus;
  notes: string | null;
  updatedAt: string;
  internship: InternshipDTO;
}

const COLUMN_ACCENTS: Record<TrackerStatus, string> = {
  Saved: "border-t-sky-500",
  Applied: "border-t-blue-500",
  Interviewing: "border-t-amber-500",
  Rejected: "border-t-red-500",
};

const STATUS_TEXT_CLASS: Record<TrackerStatus, string> = {
  Saved: "text-slate-600 dark:text-slate-300",
  Applied: "text-blue-600 dark:text-blue-400",
  Interviewing: "text-amber-600 dark:text-amber-400",
  Rejected: "text-red-600 dark:text-red-400",
};

export default function TrackerPage() {
  const [rows, setRows] = React.useState<TrackerRow[]>([]);
  const [hasResumeData, setHasResumeData] = React.useState(false);
  const [loading, setLoading] = React.useState(true);
  const [view, setView] = React.useState<"kanban" | "table">("kanban");
  const [selectedInternship, setSelectedInternship] =
    React.useState<InternshipDTO | null>(null);

  const loadTracker = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/tracker", { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to load tracker");
      const data = await res.json();
      setRows(Array.isArray(data.items) ? data.items : []);
      setHasResumeData(Boolean(data.hasResumeData));
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not load application tracker"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    loadTracker();
  }, [loadTracker]);

  async function handleStatusChange(internshipId: string, status: TrackerStatus) {
    try {
      const res = await fetch("/api/tracker", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ internshipId, status }),
      });
      if (!res.ok) throw new Error("Failed to update status");
      setRows((prev) =>
        prev.map((row) =>
          row.internshipId === internshipId
            ? {
                ...row,
                status,
                updatedAt: new Date().toISOString(),
                internship: {
                  ...row.internship,
                  tracker: {
                    id: row.id,
                    internshipId,
                    status,
                    notes: row.notes,
                    updatedAt: new Date().toISOString(),
                  },
                },
              }
            : row
        )
      );
      toast.success(`Moved to "${status}"`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Status update failed");
    }
  }

  async function handleRemove(internshipId: string) {
    try {
      const res = await fetch(
        `/api/tracker?internshipId=${encodeURIComponent(internshipId)}`,
        { method: "DELETE" }
      );
      if (!res.ok) throw new Error("Failed to remove entry");
      setRows((prev) => prev.filter((r) => r.internshipId !== internshipId));
      setSelectedInternship((prev) =>
        prev?.id === internshipId ? null : prev
      );
      toast.success("Removed from tracker");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Remove failed");
    }
  }

  function handleDrawerTrackerChange(
    internshipId: string,
    status: TrackerStatus | null,
    notes: string | null
  ) {
    if (status === null) {
      setRows((prev) => prev.filter((r) => r.internshipId !== internshipId));
      setSelectedInternship(null);
      return;
    }
    setRows((prev) =>
      prev.map((row) =>
        row.internshipId === internshipId
          ? {
              ...row,
              status,
              notes,
              updatedAt: new Date().toISOString(),
              internship: {
                ...row.internship,
                tracker: {
                  id: row.id,
                  internshipId,
                  status,
                  notes,
                  updatedAt: new Date().toISOString(),
                },
              },
            }
          : row
      )
    );
    setSelectedInternship((prev) => {
      if (!prev || prev.id !== internshipId) return prev;
      return {
        ...prev,
        tracker: {
          id: prev.tracker?.id || `local-${internshipId}`,
          internshipId,
          status,
          notes,
          updatedAt: new Date().toISOString(),
        },
      };
    });
  }

  const counts = TRACKER_STATUSES.reduce(
    (acc, status) => {
      acc[status] = rows.filter((r) => r.status === status).length;
      return acc;
    },
    {} as Record<TrackerStatus, number>
  );

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">
            Application Tracker
          </h1>
          <p className="text-sm text-muted-foreground">
            Track every saved, applied, interviewing, and rejected internship in
            one place.
          </p>
        </div>

        <Tabs
          value={view}
          onValueChange={(v) => setView(v as "kanban" | "table")}
        >
          <TabsList>
            <TabsTrigger value="kanban" className="gap-1.5">
              <KanbanSquare className="h-3.5 w-3.5" />
              Board
            </TabsTrigger>
            <TabsTrigger value="table" className="gap-1.5">
              <Table2 className="h-3.5 w-3.5" />
              Table
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {/* Quick summary pills */}
      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {TRACKER_STATUSES.map((status) => (
          <div
            key={status}
            className={cn(
              "rounded-lg border border-t-2 border-border bg-card px-4 py-3",
              COLUMN_ACCENTS[status]
            )}
          >
            <div className="text-xs font-medium text-muted-foreground">
              {status}
            </div>
            <div className="mt-1 font-mono text-2xl font-semibold">
              {loading ? "–" : counts[status]}
            </div>
          </div>
        ))}
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          {TRACKER_STATUSES.map((st) => (
            <div
              key={st}
              className="space-y-3 rounded-xl border border-border bg-card/50 p-4"
            >
              <Skeleton className="h-5 w-24" />
              <Skeleton className="h-28 w-full" />
              <Skeleton className="h-28 w-full" />
            </div>
          ))}
        </div>
      ) : rows.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card px-6 py-20 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-muted">
            <Bookmark className="h-6 w-6 text-muted-foreground" />
          </div>
          <h3 className="text-sm font-semibold">No tracked internships yet</h3>
          <p className="mt-1 max-w-sm text-xs text-muted-foreground">
            Bookmark any internship on the main feed or change its status in the
            detail drawer to start tracking applications.
          </p>
          <Button asChild size="sm" className="mt-4">
            <Link href="/">Browse Internship Feed</Link>
          </Button>
        </div>
      ) : view === "kanban" ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          {TRACKER_STATUSES.map((status) => {
            const colRows = rows.filter((r) => r.status === status);
            return (
              <div
                key={status}
                className={cn(
                  "flex flex-col rounded-xl border border-t-2 border-border bg-muted/30 p-3",
                  COLUMN_ACCENTS[status]
                )}
              >
                <div className="mb-3 flex items-center justify-between px-1">
                  <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    {status}
                  </span>
                  <span className="rounded-full bg-background px-2 py-0.5 font-mono text-[11px] font-semibold">
                    {colRows.length}
                  </span>
                </div>

                <div className="flex flex-1 flex-col gap-2.5">
                  {colRows.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-border/80 bg-background/40 px-3 py-6 text-center text-xs text-muted-foreground">
                      Nothing in {status}
                    </div>
                  ) : (
                    colRows.map((row) => (
                      <div
                        key={row.id}
                        className="rounded-lg border border-border bg-card p-3.5 shadow-sm transition-colors hover:border-primary/40"
                      >
                        <div className="mb-1.5 flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedInternship(row.internship)}
                            className="text-left text-sm font-semibold leading-snug hover:text-primary"
                          >
                            {row.internship.title}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemove(row.internshipId)}
                            aria-label="Remove from tracker"
                            className="shrink-0 text-muted-foreground hover:text-destructive"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <div className="mb-2 flex items-center gap-1.5 text-xs text-muted-foreground">
                          <Building2 className="h-3 w-3" />
                          <span className="truncate">{row.internship.company}</span>
                        </div>

                        <div className="mb-2.5 flex flex-wrap items-center gap-1.5">
                          <Badge variant="outline" className="text-[10px]">
                            {row.internship.source}
                          </Badge>
                          <SkillMatchBadge
                            score={row.internship.matchScore}
                            hasResumeData={hasResumeData}
                            className="text-[10px]"
                          />
                        </div>

                        {row.notes && (
                          <p className="mb-2.5 line-clamp-2 rounded bg-muted/60 px-2 py-1.5 text-[11px] text-muted-foreground">
                            {row.notes}
                          </p>
                        )}

                        <div className="flex items-center justify-between gap-2 pt-1">
                          <Select
                            value={row.status}
                            onValueChange={(val) =>
                              handleStatusChange(
                                row.internshipId,
                                val as TrackerStatus
                              )
                            }
                          >
                            <SelectTrigger className="h-7 text-[11px]">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {TRACKER_STATUSES.map((st) => (
                                <SelectItem key={st} value={st} className="text-xs">
                                  {st}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>

                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7 shrink-0"
                            onClick={() => setSelectedInternship(row.internship)}
                            aria-label="Open details"
                          >
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-card shadow-sm">
          <table className="w-full min-w-[780px] text-left text-sm">
            <thead className="border-b border-border bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-medium">Role & Company</th>
                <th className="px-4 py-3 font-medium">Source</th>
                <th className="px-4 py-3 font-medium">Match</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Notes</th>
                <th className="px-4 py-3 font-medium">Updated</th>
                <th className="px-4 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((row) => (
                <tr key={row.id} className="hover:bg-muted/30">
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => setSelectedInternship(row.internship)}
                      className="text-left font-medium hover:text-primary"
                    >
                      {row.internship.title}
                    </button>
                    <div className="text-xs text-muted-foreground">
                      {row.internship.company} · {row.internship.stipendText}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant="outline" className="text-xs">
                      {row.internship.source}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">
                    <SkillMatchBadge
                      score={row.internship.matchScore}
                      hasResumeData={hasResumeData}
                    />
                  </td>
                  <td className="px-4 py-3">
                    <div className="w-36">
                      <Select
                        value={row.status}
                        onValueChange={(val) =>
                          handleStatusChange(
                            row.internshipId,
                            val as TrackerStatus
                          )
                        }
                      >
                        <SelectTrigger className="h-8 text-xs">
                          <span
                            className={cn(
                              "font-medium",
                              STATUS_TEXT_CLASS[row.status]
                            )}
                          >
                            <SelectValue />
                          </span>
                        </SelectTrigger>
                        <SelectContent>
                          {TRACKER_STATUSES.map((st) => (
                            <SelectItem key={st} value={st} className="text-xs">
                              {st}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </td>
                  <td className="max-w-[220px] px-4 py-3 text-xs text-muted-foreground">
                    <span className="line-clamp-2">{row.notes || "—"}</span>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-xs text-muted-foreground">
                    {formatRelativeDate(row.updatedAt)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1">
                      <Button asChild variant="ghost" size="icon" className="h-8 w-8">
                        <a
                          href={
                            isValidHttpUrl(row.internship.applyUrl)
                              ? row.internship.applyUrl
                              : "#"
                          }
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Apply on ${row.internship.source}`}
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-muted-foreground hover:text-destructive"
                        onClick={() => handleRemove(row.internshipId)}
                        aria-label="Remove entry"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <InternshipDrawer
        internship={selectedInternship}
        hasResumeData={hasResumeData}
        onClose={() => setSelectedInternship(null)}
        onTrackerChange={handleDrawerTrackerChange}
      />
    </div>
  );
}
