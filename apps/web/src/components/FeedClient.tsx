"use client";

import React from "react";
import Link from "next/link";
import {
  FileText,
  RefreshCw,
  Search,
  SlidersHorizontal,
  X,
  Inbox,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  FilterSidebar,
  type FilterState,
} from "@/components/FilterSidebar";
import { InternshipCard } from "@/components/InternshipCard";
import { InternshipDrawer } from "@/components/InternshipDrawer";
import { SYNC_UPDATED_EVENT } from "@/components/SyncStatusBadge";
import {
  DOMAINS,
  type InternshipDTO,
  type SyncResponseDTO,
  type TrackerStatus,
} from "@/lib/types";
import { cn } from "@/lib/utils";

const INITIAL_FILTERS: FilterState = {
  mode: "All",
  source: "All",
  minStipend: 0,
  duration: "All",
  sort: "newest",
  onlyNew: false,
};

export function FeedClient() {
  const [items, setItems] = React.useState<InternshipDTO[]>([]);
  const [hasResumeData, setHasResumeData] = React.useState(false);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [syncing, setSyncing] = React.useState(false);
  const [savingId, setSavingId] = React.useState<string | null>(null);

  const [searchInput, setSearchInput] = React.useState("");
  const [debouncedQuery, setDebouncedQuery] = React.useState("");
  const [selectedDomain, setSelectedDomain] = React.useState<string>("All");
  const [filters, setFilters] = React.useState<FilterState>(INITIAL_FILTERS);
  const [mobileFiltersOpen, setMobileFiltersOpen] = React.useState(false);

  const [selectedInternship, setSelectedInternship] =
    React.useState<InternshipDTO | null>(null);

  // Debounce search input
  React.useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchInput.trim());
    }, 250);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const fetchInternships = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (debouncedQuery) params.set("q", debouncedQuery);
      if (selectedDomain !== "All") params.set("domain", selectedDomain);
      if (filters.mode !== "All") params.set("mode", filters.mode);
      if (filters.source !== "All") params.set("source", filters.source);
      if (filters.duration !== "All") params.set("duration", filters.duration);
      if (filters.minStipend > 0)
        params.set("minStipend", String(filters.minStipend));
      if (filters.onlyNew) params.set("onlyNew", "true");
      if (filters.sort) params.set("sort", filters.sort);

      const res = await fetch(`/api/internships?${params.toString()}`, {
        cache: "no-store",
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || "Failed to load internships");
      }
      const data = await res.json();
      setItems(Array.isArray(data.items) ? data.items : []);
      setHasResumeData(Boolean(data.hasResumeData));
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Could not load internships";
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }, [debouncedQuery, selectedDomain, filters]);

  React.useEffect(() => {
    fetchInternships();
  }, [fetchInternships]);

  async function handleSyncLive() {
    setSyncing(true);
    const toastId = toast.loading("Syncing live internships from FastAPI scraper...");
    try {
      const domainsToSync =
        selectedDomain === "All"
          ? [...DOMAINS]
          : [selectedDomain];

      const res = await fetch("/api/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          domains: domainsToSync,
          sources: [
            "internshala",
            "unstop",
            "indeed",
            "naukri",
            "weworkremotely",
            "jobicy",
            "himalayas",
            "public_api",
          ],
          limit_per_source: 8,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as Partial<SyncResponseDTO> & {
        error?: string;
        hint?: string;
      };

      if (!res.ok) {
        throw new Error(
          data.error ||
            "Sync failed. Make sure the FastAPI scraper is running on port 8000."
        );
      }

      toast.success(
        `Synced ${data.synced_count ?? 0} listings (${data.created_count ?? 0} new, ${data.updated_count ?? 0} updated).`,
        { id: toastId }
      );
      if (data.warnings && data.warnings.length > 0) {
        const extra = data.warnings.length - 1;
        toast.info(
          extra > 0
            ? `${data.warnings[0]} (+${extra} more)`
            : data.warnings[0]
        );
      }
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent(SYNC_UPDATED_EVENT));
      }
      await fetchInternships();
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Scraper service unreachable on localhost:8000",
        { id: toastId }
      );
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent(SYNC_UPDATED_EVENT));
      }
    } finally {
      setSyncing(false);
    }
  }

  async function handleToggleSave(internship: InternshipDTO) {
    setSavingId(internship.id);
    const isCurrentlyTracked = Boolean(internship.tracker);
    try {
      if (isCurrentlyTracked) {
        const res = await fetch(
          `/api/tracker?internshipId=${encodeURIComponent(internship.id)}`,
          { method: "DELETE" }
        );
        if (!res.ok) throw new Error("Failed to remove bookmark");
        handleTrackerChange(internship.id, null, null);
        toast.success(`Removed "${internship.title}" from tracker`);
      } else {
        const res = await fetch("/api/tracker", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            internshipId: internship.id,
            status: "Saved",
          }),
        });
        if (!res.ok) throw new Error("Failed to save internship");
        handleTrackerChange(internship.id, "Saved", null);
        toast.success(`Saved "${internship.title}" to tracker`);
      }
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not update bookmark"
      );
    } finally {
      setSavingId(null);
    }
  }

  function handleTrackerChange(
    internshipId: string,
    status: TrackerStatus | null,
    notes: string | null
  ) {
    setItems((prev) =>
      prev.map((item) => {
        if (item.id !== internshipId) return item;
        return {
          ...item,
          tracker: status
            ? {
                id: item.tracker?.id || `local-${internshipId}`,
                internshipId,
                status,
                notes,
                updatedAt: new Date().toISOString(),
              }
            : null,
        };
      })
    );
    setSelectedInternship((prev) => {
      if (!prev || prev.id !== internshipId) return prev;
      return {
        ...prev,
        tracker: status
          ? {
              id: prev.tracker?.id || `local-${internshipId}`,
              internshipId,
              status,
              notes,
              updatedAt: new Date().toISOString(),
            }
          : null,
      };
    });
  }

  const activeFilterCount = [
    filters.mode !== "All",
    filters.source !== "All",
    filters.duration !== "All",
    filters.minStipend > 0,
    filters.onlyNew,
  ].filter(Boolean).length;

  function resetAllFilters() {
    setFilters(INITIAL_FILTERS);
    setSelectedDomain("All");
    setSearchInput("");
    setDebouncedQuery("");
  }

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6">
      {/* Top Action Bar: Search + Sync Live Listings */}
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-lg">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search role, company, city, or skill (e.g. FastAPI, React, Pune)..."
            className="pl-9 pr-8"
          />
          {searchInput && (
            <button
              type="button"
              onClick={() => setSearchInput("")}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setMobileFiltersOpen((v) => !v)}
            className="lg:hidden"
          >
            <SlidersHorizontal className="h-4 w-4" />
            Filters
            {activeFilterCount > 0 && (
              <span className="rounded-full bg-primary/15 px-1.5 text-[10px] font-semibold text-primary">
                {activeFilterCount}
              </span>
            )}
          </Button>

          <Button onClick={handleSyncLive} disabled={syncing} size="sm" className="h-9">
            <RefreshCw className={cn("h-4 w-4", syncing && "animate-spin")} />
            {syncing ? "Syncing..." : "Sync Live Listings"}
          </Button>
        </div>
      </div>

      {/* Resume prompt banner if empty */}
      {!loading && !hasResumeData && (
        <div className="mb-5 flex flex-col items-start justify-between gap-3 rounded-xl border border-primary/25 bg-primary/5 px-4 py-3 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2.5 text-sm">
            <FileText className="h-4 w-4 shrink-0 text-primary" />
            <span className="text-foreground/90">
              Add your resume once to see instant{" "}
              <span className="font-semibold">skill match % badges</span> and
              green/red gap analysis on every internship.
            </span>
          </div>
          <Button asChild size="sm" variant="outline">
            <Link href="/resume">Set up My Resume</Link>
          </Button>
        </div>
      )}

      {/* Domain Filter Chips */}
      <div className="scrollbar-none mb-6 flex items-center gap-2 overflow-x-auto pb-1">
        {["All", ...DOMAINS].map((domain) => {
          const active = selectedDomain === domain;
          return (
            <button
              key={domain}
              type="button"
              onClick={() => setSelectedDomain(domain)}
              className={cn(
                "shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors",
                active
                  ? "border-primary bg-primary text-primary-foreground shadow-sm"
                  : "border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground"
              )}
            >
              {domain}
            </button>
          );
        })}
      </div>

      {/* Main Layout: Sidebar + Card Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[260px_1fr]">
        {/* Desktop Sidebar */}
        <div className="hidden lg:block">
          <div className="sticky top-20">
            <FilterSidebar
              filters={filters}
              onChange={(next) => setFilters((prev) => ({ ...prev, ...next }))}
              onReset={resetAllFilters}
              activeCount={activeFilterCount}
              totalResults={items.length}
            />
          </div>
        </div>

        {/* Mobile Filters */}
        {mobileFiltersOpen && (
          <div className="lg:hidden">
            <FilterSidebar
              filters={filters}
              onChange={(next) => setFilters((prev) => ({ ...prev, ...next }))}
              onReset={resetAllFilters}
              activeCount={activeFilterCount}
              totalResults={items.length}
            />
          </div>
        )}

        {/* Results Grid */}
        <section>
          <div className="mb-4 flex items-center justify-between text-xs text-muted-foreground">
            <span>
              {loading
                ? "Loading internships..."
                : `Showing ${items.length} internship${items.length === 1 ? "" : "s"}${
                    selectedDomain !== "All" ? ` in ${selectedDomain}` : ""
                  }`}
            </span>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 6 }).map((_, idx) => (
                <div
                  key={idx}
                  className="flex flex-col gap-3 rounded-xl border border-border bg-card p-5"
                >
                  <div className="flex gap-2">
                    <Skeleton className="h-5 w-20" />
                    <Skeleton className="h-5 w-16" />
                  </div>
                  <Skeleton className="h-5 w-4/5" />
                  <Skeleton className="h-4 w-2/3" />
                  <div className="flex gap-2 pt-1">
                    <Skeleton className="h-6 w-24" />
                    <Skeleton className="h-6 w-20" />
                  </div>
                  <div className="flex gap-1.5 pt-2">
                    <Skeleton className="h-5 w-16" />
                    <Skeleton className="h-5 w-16" />
                    <Skeleton className="h-5 w-16" />
                  </div>
                  <div className="mt-3 flex items-center justify-between border-t border-border pt-3">
                    <Skeleton className="h-4 w-24" />
                    <Skeleton className="h-8 w-24" />
                  </div>
                </div>
              ))}
            </div>
          ) : error ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-destructive/40 bg-destructive/5 px-6 py-16 text-center">
              <p className="text-sm font-semibold text-destructive">{error}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Check that PostgreSQL/SQLite is configured and Prisma migrations
                + seed have been run.
              </p>
              <Button
                variant="outline"
                size="sm"
                onClick={fetchInternships}
                className="mt-4"
              >
                Retry
              </Button>
            </div>
          ) : items.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card px-6 py-16 text-center">
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-muted">
                <Inbox className="h-6 w-6 text-muted-foreground" />
              </div>
              <h3 className="text-sm font-semibold">No internships match your filters</h3>
              <p className="mt-1 max-w-sm text-xs text-muted-foreground">
                Try lowering the minimum stipend, clearing your search query, or
                syncing live listings from connected platforms.
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <Button variant="outline" size="sm" onClick={resetAllFilters}>
                  Reset filters
                </Button>
                <Button size="sm" onClick={handleSyncLive} disabled={syncing}>
                  <RefreshCw className={cn("h-3.5 w-3.5", syncing && "animate-spin")} />
                  Sync Live Listings
                </Button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {items.map((item) => (
                <InternshipCard
                  key={item.id}
                  internship={item}
                  hasResumeData={hasResumeData}
                  onViewDetails={setSelectedInternship}
                  onToggleSave={handleToggleSave}
                  saving={savingId === item.id}
                />
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Detail Slide-Over Drawer */}
      <InternshipDrawer
        internship={selectedInternship}
        hasResumeData={hasResumeData}
        onClose={() => setSelectedInternship(null)}
        onTrackerChange={handleTrackerChange}
      />
    </div>
  );
}
