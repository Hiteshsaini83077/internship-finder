"use client";

import React from "react";
import Link from "next/link";
import {
  FileText,
  FileUp,
  Loader2,
  Plus,
  Save,
  Sparkles,
  Trash2,
  TrendingUp,
  X,
  ArrowRight,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import {
  calculateSkillMatch,
  extractSkillsFromText,
  SAMPLE_RESUME_TEXT,
} from "@/lib/matcher";
import type { InternshipDTO } from "@/lib/types";

export default function ResumePage() {
  const [resumeText, setResumeText] = React.useState("");
  const [savedSkills, setSavedSkills] = React.useState<string[]>([]);
  const [newSkill, setNewSkill] = React.useState("");
  const [internships, setInternships] = React.useState<InternshipDTO[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [uploadingPdf, setUploadingPdf] = React.useState(false);
  const [dragActive, setDragActive] = React.useState(false);
  const [lastUploadedMeta, setLastUploadedMeta] = React.useState<{
    filename: string;
    pageCount: number;
  } | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  React.useEffect(() => {
    async function loadAll() {
      setLoading(true);
      try {
        const [profileRes, feedRes] = await Promise.all([
          fetch("/api/resume", { cache: "no-store" }),
          fetch("/api/internships", { cache: "no-store" }),
        ]);
        if (!profileRes.ok) throw new Error("Failed to load resume profile");
        const profile = await profileRes.json();
        setResumeText(profile.resumeText || "");
        setSavedSkills(Array.isArray(profile.skills) ? profile.skills : []);

        if (feedRes.ok) {
          const feed = await feedRes.json();
          setInternships(Array.isArray(feed.items) ? feed.items : []);
        }
      } catch (err) {
        toast.error(
          err instanceof Error ? err.message : "Could not load resume settings"
        );
      } finally {
        setLoading(false);
      }
    }
    loadAll();
  }, []);

  const detectedFromText = React.useMemo(
    () => extractSkillsFromText(resumeText),
    [resumeText]
  );

  const combinedSkills = React.useMemo(
    () => Array.from(new Set([...savedSkills, ...detectedFromText])),
    [savedSkills, detectedFromText]
  );

  // Live gap insights across all internships
  const insights = React.useMemo(() => {
    const hasData =
      resumeText.trim().length > 0 || combinedSkills.length > 0;
    if (!hasData || internships.length === 0) {
      return { avgScore: 0, strongMatches: 0, topMissing: [] as [string, number][] };
    }

    let scoreSum = 0;
    let strongMatches = 0;
    const missingCounts = new Map<string, number>();

    for (const item of internships) {
      const m = calculateSkillMatch(
        item.mustHaveSkills,
        item.niceToHaveSkills,
        resumeText,
        combinedSkills
      );
      scoreSum += m.score;
      if (m.score >= 70) strongMatches++;
      for (const miss of m.missingSkills) {
        missingCounts.set(miss, (missingCounts.get(miss) || 0) + 1);
      }
    }

    const topMissing = Array.from(missingCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8);

    return {
      avgScore: Math.round(scoreSum / internships.length),
      strongMatches,
      topMissing,
    };
  }, [internships, resumeText, combinedSkills]);

  function handleAddSkill(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = newSkill.trim();
    if (!cleaned) return;
    if (
      savedSkills.some((s) => s.toLowerCase() === cleaned.toLowerCase())
    ) {
      setNewSkill("");
      return;
    }
    setSavedSkills((prev) => [...prev, cleaned]);
    setNewSkill("");
  }

  function handleRemoveSkill(skill: string) {
    setSavedSkills((prev) => prev.filter((s) => s !== skill));
  }

  function handleAutoExtract() {
    const extracted = extractSkillsFromText(resumeText);
    setSavedSkills((prev) => Array.from(new Set([...prev, ...extracted])));
    toast.success(`Detected ${extracted.length} skills from your resume text`);
  }

  function handleLoadSample() {
    setResumeText(SAMPLE_RESUME_TEXT);
    const extracted = extractSkillsFromText(SAMPLE_RESUME_TEXT);
    setSavedSkills(extracted);
    toast.info("Loaded sample B.Tech resume — click Save Resume to persist.");
  }

  async function handlePdfUpload(file: File | null | undefined) {
    if (!file) return;
    const isPdf =
      file.name.toLowerCase().endsWith(".pdf") ||
      file.type.toLowerCase() === "application/pdf";
    if (!isPdf) {
      toast.error("Please upload a .pdf file.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("PDF must be 5 MB or smaller.");
      return;
    }

    setUploadingPdf(true);
    const toastId = toast.loading(`Extracting text from ${file.name}...`);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/resume/upload", {
        method: "POST",
        body: formData,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Failed to parse PDF resume");
      }

      const profile = data.profile;
      setResumeText(profile?.resumeText || "");
      setSavedSkills(Array.isArray(profile?.skills) ? profile.skills : []);
      setLastUploadedMeta({
        filename: data.filename || file.name,
        pageCount: data.pageCount || 1,
      });
      toast.success(
        `Parsed ${data.filename || file.name} (${data.pageCount || 1} page${
          (data.pageCount || 1) === 1 ? "" : "s"
        }) & saved ${profile?.skills?.length ?? 0} skills!`,
        { id: toastId }
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not parse uploaded PDF",
        { id: toastId }
      );
    } finally {
      setUploadingPdf(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  }

  async function handleSave() {
    setSaving(true);
    try {
      const res = await fetch("/api/resume", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          resumeText,
          skills: combinedSkills,
        }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || "Failed to save resume");
      }
      const updated = await res.json();
      setSavedSkills(Array.isArray(updated.skills) ? updated.skills : []);
      toast.success(
        `Saved resume with ${updated.skills?.length ?? 0} tracked skills!`
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save resume");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
        <Skeleton className="h-8 w-56" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.4fr_1fr]">
          <Skeleton className="h-[460px] w-full rounded-xl" />
          <Skeleton className="h-[460px] w-full rounded-xl" />
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">My Resume</h1>
          <p className="text-sm text-muted-foreground">
            Paste your plain-text resume to power instant keyword match scores
            and gap analysis on every internship.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleLoadSample}>
            <Sparkles className="h-3.5 w-3.5" />
            Load Sample Resume
          </Button>
          <Button size="sm" onClick={handleSave} disabled={saving}>
            <Save className="h-3.5 w-3.5" />
            {saving ? "Saving..." : "Save Resume"}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.4fr_1fr]">
        {/* Left: Resume Text Input */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-primary" />
                <CardTitle className="text-base">Master Resume Text</CardTitle>
              </div>
              {resumeText && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setResumeText("");
                    setSavedSkills([]);
                  }}
                  className="h-7 px-2 text-xs text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="h-3 w-3" />
                  Clear
                </Button>
              )}
            </div>
            <CardDescription>
              Copy-paste text directly from your PDF or Overleaf LaTeX resume.
              Everything stays in your local database.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* PDF Upload Dropzone */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragActive(false);
                handlePdfUpload(e.dataTransfer.files?.[0]);
              }}
              className={`flex flex-col items-center justify-between gap-3 rounded-lg border border-dashed px-4 py-3.5 transition-colors sm:flex-row ${
                dragActive
                  ? "border-primary bg-primary/10"
                  : "border-border bg-muted/30"
              }`}
            >
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  {uploadingPdf ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <FileUp className="h-4 w-4" />
                  )}
                </div>
                <div className="text-xs">
                  <p className="font-medium text-foreground">
                    {lastUploadedMeta
                      ? `Uploaded: ${lastUploadedMeta.filename} (${lastUploadedMeta.pageCount}p)`
                      : "Upload PDF resume (automatic text extraction)"}
                  </p>
                  <p className="text-muted-foreground">
                    Drag & drop or choose a .pdf (max 5 MB) to auto-fill and
                    save your profile.
                  </p>
                </div>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,application/pdf"
                className="hidden"
                onChange={(e) => handlePdfUpload(e.target.files?.[0])}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={uploadingPdf}
                onClick={() => fileInputRef.current?.click()}
                className="shrink-0"
              >
                {uploadingPdf ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Parsing...
                  </>
                ) : (
                  <>
                    <FileUp className="h-3.5 w-3.5" />
                    Upload PDF
                  </>
                )}
              </Button>
            </div>

            <Textarea
              value={resumeText}
              onChange={(e) => setResumeText(e.target.value)}
              placeholder={`Paste your skills, projects, internships, and coursework here...\n\nExample:\nSkills: Python, FastAPI, React, TypeScript, SQL, Docker, Git\nProjects: Built a full-stack campus app using Next.js and PostgreSQL...`}
              className="min-h-[380px] font-mono text-xs leading-relaxed"
            />
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
              <span>{resumeText.length.toLocaleString()} characters</span>
              <Button
                variant="secondary"
                size="sm"
                onClick={handleAutoExtract}
                disabled={!resumeText.trim()}
              >
                <Sparkles className="h-3.5 w-3.5" />
                Extract Skills Now ({detectedFromText.length} detected)
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Right: Saved Skills + Live Gap Insights */}
        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Your Tracked Skills ({combinedSkills.length})
              </CardTitle>
              <CardDescription>
                Auto-detected from your resume plus any custom skills you add.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <form onSubmit={handleAddSkill} className="flex gap-2">
                <Input
                  value={newSkill}
                  onChange={(e) => setNewSkill(e.target.value)}
                  placeholder="Add a skill (e.g. Redis, Burp Suite)"
                  className="text-xs"
                />
                <Button type="submit" size="sm" variant="outline">
                  <Plus className="h-3.5 w-3.5" />
                  Add
                </Button>
              </form>

              {combinedSkills.length === 0 ? (
                <p className="rounded-lg border border-dashed border-border px-3 py-6 text-center text-xs text-muted-foreground">
                  No skills yet. Paste your resume or add skills above.
                </p>
              ) : (
                <div className="flex max-h-56 flex-wrap gap-1.5 overflow-y-auto pr-1">
                  {combinedSkills.map((skill) => {
                    const isExplicit = savedSkills.includes(skill);
                    return (
                      <Badge
                        key={skill}
                        variant={isExplicit ? "success" : "secondary"}
                        className="gap-1 font-mono text-xs"
                      >
                        {skill}
                        {isExplicit && (
                          <button
                            type="button"
                            onClick={() => handleRemoveSkill(skill)}
                            aria-label={`Remove ${skill}`}
                            className="ml-0.5 rounded-full hover:text-destructive"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        )}
                      </Badge>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-primary" />
                <CardTitle className="text-base">
                  Live Gap Analysis
                </CardTitle>
              </div>
              <CardDescription>
                Previewed across {internships.length} internships currently in
                your feed.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-lg border border-border bg-muted/40 p-3">
                  <div className="text-[11px] text-muted-foreground">
                    Avg Match
                  </div>
                  <div className="mt-0.5 font-mono text-2xl font-semibold text-primary">
                    {insights.avgScore}%
                  </div>
                </div>
                <div className="rounded-lg border border-border bg-muted/40 p-3">
                  <div className="text-[11px] text-muted-foreground">
                    Strong Fits (70%+)
                  </div>
                  <div className="mt-0.5 font-mono text-2xl font-semibold text-emerald-600 dark:text-emerald-400">
                    {insights.strongMatches}
                  </div>
                </div>
              </div>

              {insights.topMissing.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-medium text-muted-foreground">
                    Most Requested Skills Missing From Your Resume
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {insights.topMissing.map(([skill, count]) => (
                      <Badge
                        key={skill}
                        variant="warning"
                        className="font-mono text-xs"
                      >
                        {skill}{" "}
                        <span className="opacity-70">×{count}</span>
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              <Button asChild variant="outline" size="sm" className="w-full">
                <Link href="/">
                  Explore matched internships
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
