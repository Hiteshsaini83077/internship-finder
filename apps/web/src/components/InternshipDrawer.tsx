"use client";

import React from "react";
import Link from "next/link";
import {
  Building2,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  IndianRupee,
  ListChecks,
  Loader2,
  MapPin,
  RefreshCw,
  Save,
  Sparkles,
  Trash2,
  Wand2,
  X,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SkillMatchBadge } from "@/components/SkillMatchBadge";
import {
  TRACKER_STATUSES,
  type InternshipDTO,
  type TailorResultDTO,
  type TrackerStatus,
} from "@/lib/types";
import {
  formatRelativeDate,
  isDirectListingUrl,
  isNewToday,
  isValidHttpUrl,
} from "@/lib/utils";

interface InternshipDrawerProps {
  internship: InternshipDTO | null;
  hasResumeData: boolean;
  onClose: () => void;
  onTrackerChange: (
    internshipId: string,
    status: TrackerStatus | null,
    notes: string | null
  ) => void;
}

export function InternshipDrawer({
  internship,
  hasResumeData,
  onClose,
  onTrackerChange,
}: InternshipDrawerProps) {
  const [status, setStatus] = React.useState<TrackerStatus>("Saved");
  const [notes, setNotes] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [tailoring, setTailoring] = React.useState(false);
  const [tailorResult, setTailorResult] =
    React.useState<TailorResultDTO | null>(null);
  const [copiedKey, setCopiedKey] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (internship) {
      setStatus(internship.tracker?.status ?? "Saved");
      setNotes(internship.tracker?.notes ?? "");
      setTailorResult(null);
      setCopiedKey(null);
    }
  }, [internship]);

  React.useEffect(() => {
    if (!internship) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [internship, onClose]);

  if (!internship) return null;

  const matchedSet = new Set(
    (internship.matchedSkills || []).map((s) => s.toLowerCase())
  );
  const matchedNiceSet = new Set(
    (internship.matchedNiceSkills || []).map((s) => s.toLowerCase())
  );
  const safeApplyUrl = isValidHttpUrl(internship.applyUrl)
    ? internship.applyUrl
    : "#";
  const isDirectUrl = isDirectListingUrl(internship.applyUrl);

  async function handleSaveTracker(nextStatus: TrackerStatus = status) {
    if (!internship) return;
    setSaving(true);
    try {
      const res = await fetch("/api/tracker", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          internshipId: internship.id,
          status: nextStatus,
          notes: notes.trim() || null,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Failed to save tracker status");
      }
      setStatus(nextStatus);
      onTrackerChange(internship.id, nextStatus, notes.trim() || null);
      toast.success(`Saved to tracker as "${nextStatus}"`);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not update tracker"
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleRemoveTracker() {
    if (!internship) return;
    setSaving(true);
    try {
      const res = await fetch(
        `/api/tracker?internshipId=${encodeURIComponent(internship.id)}`,
        { method: "DELETE" }
      );
      if (!res.ok) throw new Error("Failed to remove from tracker");
      setNotes("");
      onTrackerChange(internship.id, null, null);
      toast.success("Removed from tracker");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not remove tracker entry"
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleTailorResume() {
    if (!internship) return;
    setTailoring(true);
    try {
      const res = await fetch(
        `/api/internships/${encodeURIComponent(internship.id)}/tailor`,
        { method: "POST" }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Failed to generate tailored bullets");
      }
      setTailorResult(data as TailorResultDTO);
      toast.success(
        data.generatorUsed === "gemini"
          ? "Generated tailored bullets with Gemini AI!"
          : "Generated tailored bullets (template mode)."
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not tailor resume"
      );
    } finally {
      setTailoring(false);
    }
  }

  async function handleCopyText(key: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      toast.success("Copied to clipboard");
      setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 2000);
    } catch {
      toast.error("Clipboard access denied — select and copy manually.");
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-background/70 backdrop-blur-sm transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Slide-over Panel */}
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={`${internship.title} details`}
        className="relative z-10 flex h-full w-full max-w-xl flex-col border-l border-border bg-card shadow-2xl"
      >
        {/* Sticky Header */}
        <div className="flex items-start justify-between gap-4 border-b border-border px-6 py-4">
          <div className="min-w-0">
            <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
              <Badge variant="info">{internship.source}</Badge>
              <Badge variant="outline">{internship.mode}</Badge>
              <Badge variant="secondary">{internship.domain}</Badge>
              {isNewToday(internship.postedDate) && (
                <Badge
                  variant="success"
                  className="gap-1 border-emerald-500/40 bg-emerald-500/15 font-semibold"
                >
                  <Sparkles className="h-3 w-3" />
                  New Today
                </Badge>
              )}
              <SkillMatchBadge
                score={internship.matchScore}
                hasResumeData={hasResumeData}
              />
            </div>
            <h2 className="text-lg font-semibold leading-snug tracking-tight">
              {internship.title}
            </h2>
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1 font-medium text-foreground/85">
                <Building2 className="h-3.5 w-3.5" />
                {internship.company}
              </span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5" />
                {internship.location}
              </span>
              <span>Posted {formatRelativeDate(internship.postedDate)}</span>
            </div>
          </div>

          <Button
            variant="ghost"
            size="icon"
            onClick={onClose}
            aria-label="Close drawer"
            className="shrink-0"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        {/* Scrollable Content */}
        <div className="scrollbar-thin flex-1 space-y-6 overflow-y-auto px-6 py-5">
          {/* Quick Meta Strip */}
          <div className="grid grid-cols-2 gap-3 rounded-lg border border-border bg-muted/40 p-3.5">
            <div>
              <div className="text-[11px] font-medium text-muted-foreground">
                Stipend
              </div>
              <div className="mt-0.5 flex items-center gap-1 font-mono text-sm font-semibold">
                <IndianRupee className="h-3.5 w-3.5 text-muted-foreground" />
                {internship.stipendText.replace(/^₹/, "")}
              </div>
            </div>
            <div>
              <div className="text-[11px] font-medium text-muted-foreground">
                Duration
              </div>
              <div className="mt-0.5 flex items-center gap-1 text-sm font-semibold">
                <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                {internship.duration}
              </div>
            </div>
          </div>

          {/* Summary */}
          <section className="space-y-2">
            <h3 className="flex items-center gap-1.5 text-sm font-semibold">
              <Sparkles className="h-4 w-4 text-primary" />
              What this internship is for
            </h3>
            <p className="text-sm leading-relaxed text-muted-foreground">
              {internship.summary}
            </p>
          </section>

          <Separator />

          {/* Resume Requirements */}
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold">Resume Requirements</h3>
              {!hasResumeData && (
                <Link
                  href="/resume"
                  className="text-xs font-medium text-primary hover:underline"
                >
                  Add your resume →
                </Link>
              )}
            </div>

            <div className="space-y-2">
              <div className="text-xs font-medium text-muted-foreground">
                Must-Have Skills
              </div>
              <div className="flex flex-wrap gap-1.5">
                {internship.mustHaveSkills.map((skill) => {
                  const matched =
                    hasResumeData && matchedSet.has(skill.toLowerCase());
                  if (!hasResumeData) {
                    return (
                      <Badge
                        key={skill}
                        variant="secondary"
                        className="font-mono text-xs"
                      >
                        {skill}
                      </Badge>
                    );
                  }
                  return (
                    <Badge
                      key={skill}
                      variant={matched ? "success" : "destructive"}
                      className="font-mono text-xs"
                    >
                      {matched ? (
                        <CheckCircle2 className="h-3 w-3" />
                      ) : (
                        <XCircle className="h-3 w-3" />
                      )}
                      {skill}
                    </Badge>
                  );
                })}
              </div>
            </div>

            {internship.niceToHaveSkills.length > 0 && (
              <div className="space-y-2 pt-1">
                <div className="text-xs font-medium text-muted-foreground">
                  Nice-to-Have Skills
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {internship.niceToHaveSkills.map((skill) => {
                    const matched =
                      hasResumeData && matchedNiceSet.has(skill.toLowerCase());
                    if (!hasResumeData) {
                      return (
                        <Badge
                          key={skill}
                          variant="outline"
                          className="font-mono text-xs text-muted-foreground"
                        >
                          {skill}
                        </Badge>
                      );
                    }
                    return (
                      <Badge
                        key={skill}
                        variant={matched ? "success" : "warning"}
                        className="font-mono text-xs"
                      >
                        {matched ? (
                          <CheckCircle2 className="h-3 w-3" />
                        ) : null}
                        {skill}
                      </Badge>
                    );
                  })}
                </div>
              </div>
            )}

            {hasResumeData && (
              <p className="text-xs text-muted-foreground">
                Green = found in your saved resume. Red = missing must-have skill.
                Amber = missing nice-to-have bonus skill.
              </p>
            )}
          </section>

          <Separator />

          {/* Resume Checklist */}
          <section className="space-y-2.5">
            <h3 className="flex items-center gap-1.5 text-sm font-semibold">
              <ListChecks className="h-4 w-4 text-primary" />
              Resume Checklist
            </h3>
            <ul className="space-y-2">
              {internship.resumeChecklist.map((item, idx) => (
                <li
                  key={`${idx}-${item.slice(0, 12)}`}
                  className="flex items-start gap-2.5 rounded-lg border border-border/70 bg-muted/30 px-3 py-2 text-xs leading-relaxed text-foreground/90"
                >
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </section>

          <Separator />

          {/* AI Resume Tailoring & Cover Note */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-1.5 text-sm font-semibold">
                <Wand2 className="h-4 w-4 text-primary" />
                Tailor for {internship.company}
              </h3>
              {tailorResult && (
                <Badge
                  variant={
                    tailorResult.generatorUsed === "gemini"
                      ? "success"
                      : "secondary"
                  }
                  className="text-[10px]"
                >
                  {tailorResult.generatorUsed === "gemini"
                    ? "Gemini AI"
                    : tailorResult.generatorUsed === "local_fallback"
                      ? "Template (offline)"
                      : "Template fallback"}
                </Badge>
              )}
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleTailorResume}
              disabled={tailoring}
              className="w-full border-primary/40 bg-primary/5 text-primary hover:bg-primary/10 hover:text-primary"
            >
              {tailoring ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Generating tailored bullets & cover note...
                </>
              ) : tailorResult ? (
                <>
                  <RefreshCw className="h-3.5 w-3.5" />
                  Regenerate Tailored Bullets & Cover Note
                </>
              ) : (
                <>
                  <Wand2 className="h-3.5 w-3.5" />
                  Tailor Resume Bullet Points
                </>
              )}
            </Button>

            {tailorResult && (
              <div className="space-y-3 rounded-lg border border-border bg-muted/25 p-3.5">
                <div className="space-y-2">
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                    Tailored Resume Bullet Points
                  </div>
                  <ul className="space-y-2">
                    {tailorResult.bullets.map((bullet, idx) => {
                      const key = `bullet-${idx}`;
                      const copied = copiedKey === key;
                      return (
                        <li
                          key={key}
                          className="flex items-start justify-between gap-2 rounded-md border border-border bg-background p-2.5 text-xs leading-relaxed"
                        >
                          <span className="flex-1 text-foreground/90">
                            • {bullet}
                          </span>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => handleCopyText(key, bullet)}
                            aria-label={`Copy bullet point ${idx + 1}`}
                            className="h-7 shrink-0 px-2 text-[11px]"
                          >
                            {copied ? (
                              <>
                                <Check className="h-3 w-3 text-emerald-500" />
                                Copied
                              </>
                            ) : (
                              <>
                                <Copy className="h-3 w-3" />
                                Copy
                              </>
                            )}
                          </Button>
                        </li>
                      );
                    })}
                  </ul>
                </div>

                <Separator />

                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                      3-Sentence Cover Note
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        handleCopyText("cover-note", tailorResult.coverNote)
                      }
                      aria-label="Copy cover note"
                      className="h-7 px-2 text-[11px]"
                    >
                      {copiedKey === "cover-note" ? (
                        <>
                          <Check className="h-3 w-3 text-emerald-500" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          Copy
                        </>
                      )}
                    </Button>
                  </div>
                  <p className="rounded-md border border-border bg-background p-2.5 text-xs leading-relaxed text-foreground/90">
                    {tailorResult.coverNote}
                  </p>
                </div>
              </div>
            )}
          </section>

          <Separator />

          {/* Tracker Status & Notes */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">Application Tracker</h3>
              {internship.tracker && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleRemoveTracker}
                  disabled={saving}
                  className="h-7 px-2 text-xs text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="h-3 w-3" />
                  Remove
                </Button>
              )}
            </div>

            <div className="space-y-2">
              <label className="text-xs font-medium text-muted-foreground">
                Status
              </label>
              <Select
                value={status}
                onValueChange={(val) => setStatus(val as TrackerStatus)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TRACKER_STATUSES.map((st) => (
                    <SelectItem key={st} value={st}>
                      {st}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-medium text-muted-foreground">
                Personal Notes
              </label>
              <Textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Referral contact, tailored resume link, interview prep reminders..."
                className="min-h-[84px] resize-none text-xs"
              />
            </div>

            <Button
              variant="secondary"
              size="sm"
              onClick={() => handleSaveTracker(status)}
              disabled={saving}
              className="w-full"
            >
              <Save className="h-3.5 w-3.5" />
              {saving
                ? "Saving..."
                : internship.tracker
                  ? "Update Tracker Entry"
                  : `Save as "${status}"`}
            </Button>
          </section>

          {/* Raw description disclosure */}
          <details className="rounded-lg border border-border bg-muted/20 p-3 text-xs">
            <summary className="cursor-pointer font-medium text-muted-foreground hover:text-foreground">
              View original listing excerpt
            </summary>
            <p className="mt-2 whitespace-pre-wrap leading-relaxed text-muted-foreground">
              {internship.rawDescription}
            </p>
          </details>
        </div>

        {/* Sticky Primary Apply CTA */}
        <div className="flex flex-col gap-2 border-t border-border bg-background/95 px-6 py-4 backdrop-blur">
          <Button asChild size="lg" className="w-full">
            <a
              href={safeApplyUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              {isDirectUrl
                ? `Apply on ${internship.source}`
                : `Browse similar on ${internship.source}`}
              <ExternalLink className="h-4 w-4" />
            </a>
          </Button>
          {!isDirectUrl && (
            <p className="text-center text-[11px] text-muted-foreground">
              This is a sample listing link — click Sync Live Listings for exact
              direct postings.
            </p>
          )}
        </div>
      </aside>
    </div>
  );
}
