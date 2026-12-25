"use client";

import React from "react";
import Link from "next/link";
import { useTheme } from "next-themes";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  BarChart3,
  Bookmark,
  BriefcaseBusiness,
  CheckCircle2,
  FileText,
  Flame,
  Send,
  Sparkles,
  Target,
  TrendingUp,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { DOMAINS } from "@/lib/types";
import { cn } from "@/lib/utils";

interface AnalyticsData {
  hasResumeData: boolean;
  summary: {
    totalListings: number;
    highMatchListings: number;
    saved: number;
    applied: number;
    interviewing: number;
    rejected: number;
  };
  topSkills: {
    skill: string;
    count: number;
    matchedByUser: boolean;
  }[];
  domainCounts: Record<string, number>;
  listingsForGap: {
    domain: string;
    mustHaveSkills: string[];
    missingSkills: string[];
  }[];
}

export default function AnalyticsPage() {
  const { resolvedTheme } = useTheme();
  const [data, setData] = React.useState<AnalyticsData | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [selectedDomains, setSelectedDomains] = React.useState<string[]>([]);
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  React.useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const res = await fetch("/api/analytics", { cache: "no-store" });
        if (!res.ok) throw new Error("Failed to load analytics");
        const json = (await res.json()) as AnalyticsData;
        setData(json);
      } catch (err) {
        toast.error(
          err instanceof Error ? err.message : "Could not load analytics"
        );
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  function toggleDomain(domain: string) {
    setSelectedDomains((prev) =>
      prev.includes(domain)
        ? prev.filter((d) => d !== domain)
        : [...prev, domain]
    );
  }

  const gapAnalysis = React.useMemo(() => {
    if (!data) {
      return { totalScoped: 0, ranked: [] as { skill: string; count: number; pct: number }[] };
    }
    const scoped =
      selectedDomains.length === 0
        ? data.listingsForGap
        : data.listingsForGap.filter((l) => selectedDomains.includes(l.domain));

    const counts = new Map<string, { skill: string; count: number }>();
    for (const item of scoped) {
      const uniqueInListing = new Set<string>();
      for (const skill of item.missingSkills) {
        const key = skill.trim().toLowerCase();
        if (!key || uniqueInListing.has(key)) continue;
        uniqueInListing.add(key);
        const existing = counts.get(key);
        if (existing) existing.count += 1;
        else counts.set(key, { skill, count: 1 });
      }
    }

    const totalScoped = scoped.length;
    const ranked = Array.from(counts.values())
      .sort((a, b) => b.count - a.count || a.skill.localeCompare(b.skill))
      .slice(0, 12)
      .map((entry) => ({
        ...entry,
        pct: totalScoped > 0 ? Math.round((entry.count / totalScoped) * 100) : 0,
      }));

    return { totalScoped, ranked };
  }, [data, selectedDomains]);

  const isDark = mounted ? resolvedTheme === "dark" : true;
  const tickColor = isDark ? "#94a3b8" : "#475569";
  const gridColor = isDark ? "rgba(148, 163, 184, 0.14)" : "rgba(15, 23, 42, 0.08)";
  const tooltipBg = isDark ? "#0f172a" : "#ffffff";
  const tooltipBorder = isDark ? "#1e293b" : "#e2e8f0";
  const tooltipText = isDark ? "#f8fafc" : "#0f172a";

  const statCards = data
    ? [
        {
          label: "Total Listings",
          value: data.summary.totalListings,
          icon: BriefcaseBusiness,
          accent: "text-foreground",
          ring: "bg-muted",
        },
        {
          label: "High-Match (70%+)",
          value: data.hasResumeData ? data.summary.highMatchListings : "—",
          icon: Sparkles,
          accent: "text-emerald-600 dark:text-emerald-400",
          ring: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
          hint: data.hasResumeData ? "Based on saved resume" : "Add resume first",
        },
        {
          label: "Saved",
          value: data.summary.saved,
          icon: Bookmark,
          accent: "text-sky-600 dark:text-sky-400",
          ring: "bg-sky-500/10 text-sky-600 dark:text-sky-400",
        },
        {
          label: "Applied",
          value: data.summary.applied,
          icon: Send,
          accent: "text-blue-600 dark:text-blue-400",
          ring: "bg-blue-500/10 text-blue-600 dark:text-blue-400",
        },
        {
          label: "Interviewing",
          value: data.summary.interviewing,
          icon: Target,
          accent: "text-amber-600 dark:text-amber-400",
          ring: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
        },
      ]
    : [];

  return (
    <div className="mx-auto max-w-[1440px] space-y-6 px-4 py-6 sm:px-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-semibold tracking-tight">
            <BarChart3 className="h-5 w-5 text-primary" />
            Search Analytics
          </h1>
          <p className="text-sm text-muted-foreground">
            Track your application funnel and see which skills give you the
            highest return across scraped internships.
          </p>
        </div>

        <Button asChild variant="outline" size="sm">
          <Link href="/resume">
            <FileText className="h-3.5 w-3.5" />
            Update My Resume
          </Link>
        </Button>
      </div>

      {/* Resume prompt */}
      {!loading && data && !data.hasResumeData && (
        <div className="flex flex-col items-start justify-between gap-3 rounded-xl border border-primary/25 bg-primary/5 px-4 py-3 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2.5 text-sm">
            <Sparkles className="h-4 w-4 shrink-0 text-primary" />
            <span>
              Upload or paste your resume on{" "}
              <span className="font-semibold">My Resume</span> to unlock your
              High-Match count and personalized Skill Gap Priority ranking.
            </span>
          </div>
          <Button asChild size="sm" variant="outline">
            <Link href="/resume">Add Resume</Link>
          </Button>
        </div>
      )}

      {/* 5 Summary Stat Cards */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5">
        {loading
          ? Array.from({ length: 5 }).map((_, i) => (
              <div
                key={i}
                className="rounded-xl border border-border bg-card p-4 shadow-sm"
              >
                <Skeleton className="h-4 w-24" />
                <Skeleton className="mt-3 h-8 w-16" />
              </div>
            ))
          : statCards.map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.label}
                  className="rounded-xl border border-border bg-card p-4 shadow-sm"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-muted-foreground">
                      {card.label}
                    </span>
                    <div
                      className={cn(
                        "flex h-7 w-7 items-center justify-center rounded-lg",
                        card.ring
                      )}
                    >
                      <Icon className="h-3.5 w-3.5" />
                    </div>
                  </div>
                  <div
                    className={cn(
                      "mt-2 font-mono text-3xl font-semibold tracking-tight",
                      card.accent
                    )}
                  >
                    {card.value}
                  </div>
                  {card.hint && (
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      {card.hint}
                    </p>
                  )}
                </div>
              );
            })}
      </div>

      {/* Main Analytics Grid: Top 10 Skills Bar Chart + Skill Gap Priority */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.35fr_1fr]">
        {/* Recharts Bar Chart */}
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle className="text-base">
                  Top 10 Most Requested Skills
                </CardTitle>
                <CardDescription>
                  Must-have skill frequency across all scraped internships.
                </CardDescription>
              </div>
              {data?.hasResumeData && (
                <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" />
                    On resume
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm bg-blue-500" />
                    Missing
                  </span>
                </div>
              )}
            </div>
          </CardHeader>
          <CardContent>
            {loading ? (
              <Skeleton className="h-[340px] w-full rounded-lg" />
            ) : !data || data.topSkills.length === 0 ? (
              <div className="flex h-[340px] flex-col items-center justify-center rounded-lg border border-dashed border-border text-center text-xs text-muted-foreground">
                No skill data yet. Seed or sync internships on the Feed page.
              </div>
            ) : (
              <div className="h-[340px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={data.topSkills}
                    margin={{ top: 10, right: 16, left: -12, bottom: 28 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke={gridColor}
                      vertical={false}
                    />
                    <XAxis
                      dataKey="skill"
                      tick={{ fill: tickColor, fontSize: 11 }}
                      axisLine={{ stroke: gridColor }}
                      tickLine={false}
                      interval={0}
                      angle={-25}
                      textAnchor="end"
                      height={56}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fill: tickColor, fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      cursor={{ fill: gridColor }}
                      contentStyle={{
                        backgroundColor: tooltipBg,
                        border: `1px solid ${tooltipBorder}`,
                        borderRadius: "8px",
                        color: tooltipText,
                        fontSize: "12px",
                      }}
                      formatter={(value) => [
                        `${value} listing${Number(value) === 1 ? "" : "s"}`,
                        "Requested in",
                      ]}
                    />
                    <Bar dataKey="count" radius={[6, 6, 0, 0]} maxBarSize={42}>
                      {data.topSkills.map((entry) => (
                        <Cell
                          key={entry.skill}
                          fill={
                            data.hasResumeData && entry.matchedByUser
                              ? "#10b981"
                              : "#3b82f6"
                          }
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Skill Gap Priority */}
        <Card className="flex flex-col">
          <CardHeader>
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-primary" />
              <CardTitle className="text-base">Skill Gap Priority</CardTitle>
            </div>
            <CardDescription>
              {data?.hasResumeData
                ? "Skills missing from your resume, ranked by demand in your selected domains."
                : "Most requested skills in your selected domains (add your resume to filter to gaps only)."}
            </CardDescription>

            {/* Domain multi-select chips */}
            <div className="flex flex-wrap gap-1.5 pt-2">
              <button
                type="button"
                onClick={() => setSelectedDomains([])}
                className={cn(
                  "rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors",
                  selectedDomains.length === 0
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-background text-muted-foreground hover:border-primary/40 hover:text-foreground"
                )}
              >
                All Domains
              </button>
              {DOMAINS.map((domain) => {
                const active = selectedDomains.includes(domain);
                const count = data?.domainCounts[domain] ?? 0;
                return (
                  <button
                    key={domain}
                    type="button"
                    onClick={() => toggleDomain(domain)}
                    className={cn(
                      "rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors",
                      active
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-background text-muted-foreground hover:border-primary/40 hover:text-foreground"
                    )}
                  >
                    {domain}{" "}
                    <span className="font-mono opacity-70">{count}</span>
                  </button>
                );
              })}
            </div>
          </CardHeader>

          <CardContent className="flex-1">
            {loading ? (
              <div className="space-y-3">
                {Array.from({ length: 6 }).map((_, i) => (
                  <Skeleton key={i} className="h-12 w-full rounded-lg" />
                ))}
              </div>
            ) : gapAnalysis.totalScoped === 0 ? (
              <div className="rounded-lg border border-dashed border-border px-4 py-10 text-center text-xs text-muted-foreground">
                No listings found in the selected domains.
              </div>
            ) : gapAnalysis.ranked.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-emerald-500/40 bg-emerald-500/5 px-4 py-10 text-center">
                <CheckCircle2 className="mb-2 h-6 w-6 text-emerald-500" />
                <p className="text-sm font-medium text-emerald-700 dark:text-emerald-300">
                  Zero missing must-have skills!
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Your saved resume covers every must-have skill in the selected
                  domains.
                </p>
              </div>
            ) : (
              <ul className="space-y-2.5">
                {gapAnalysis.ranked.map((item, idx) => {
                  const isTop = idx < 3;
                  return (
                    <li
                      key={item.skill}
                      className="rounded-lg border border-border bg-muted/25 p-3"
                    >
                      <div className="mb-1.5 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-background font-mono text-[10px] font-semibold text-muted-foreground border border-border">
                            {idx + 1}
                          </span>
                          <span className="truncate font-mono text-xs font-semibold">
                            {item.skill}
                          </span>
                          {isTop && (
                            <Badge variant="warning" className="gap-0.5 text-[10px]">
                              <Flame className="h-2.5 w-2.5" />
                              Learn next
                            </Badge>
                          )}
                        </div>
                        <span className="shrink-0 font-mono text-[11px] text-muted-foreground">
                          {item.count}/{gapAnalysis.totalScoped} ({item.pct}%)
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                        <div
                          className={cn(
                            "h-full rounded-full transition-all",
                            isTop ? "bg-amber-500" : "bg-primary/80"
                          )}
                          style={{ width: `${Math.max(4, item.pct)}%` }}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
