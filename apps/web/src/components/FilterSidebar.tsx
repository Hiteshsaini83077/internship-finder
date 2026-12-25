"use client";

import React from "react";
import { RotateCcw, SlidersHorizontal, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Separator } from "@/components/ui/separator";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DURATIONS,
  SORT_OPTIONS,
  SOURCES,
  WORK_MODES,
  type SortOption,
} from "@/lib/types";
import { formatINR } from "@/lib/utils";

export interface FilterState {
  mode: string;
  source: string;
  minStipend: number;
  duration: string;
  sort: SortOption;
  onlyNew: boolean;
}

interface FilterSidebarProps {
  filters: FilterState;
  onChange: (next: Partial<FilterState>) => void;
  onReset: () => void;
  activeCount: number;
  totalResults: number;
}

export function FilterSidebar({
  filters,
  onChange,
  onReset,
  activeCount,
  totalResults,
}: FilterSidebarProps) {
  return (
    <aside className="flex flex-col gap-5 rounded-xl border border-border bg-card p-4 shadow-sm">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <SlidersHorizontal className="h-4 w-4 text-primary" />
          <span>Filters</span>
          {activeCount > 0 && (
            <span className="rounded-full bg-primary/15 px-1.5 py-0.5 text-[10px] font-semibold text-primary">
              {activeCount}
            </span>
          )}
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={onReset}
          disabled={activeCount === 0 && filters.sort === "newest"}
          className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground"
        >
          <RotateCcw className="h-3 w-3" />
          Reset
        </Button>
      </div>

      <Separator />

      {/* Only New (Last 24h) Toggle */}
      <button
        type="button"
        onClick={() => onChange({ onlyNew: !filters.onlyNew })}
        aria-pressed={filters.onlyNew}
        className={`flex items-center justify-between rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
          filters.onlyNew
            ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
            : "border-border bg-background text-muted-foreground hover:border-primary/40 hover:text-foreground"
        }`}
      >
        <span className="inline-flex items-center gap-1.5">
          <Sparkles className="h-3.5 w-3.5" />
          Only New (24h)
        </span>
        <span
          className={`inline-flex h-4 w-7 items-center rounded-full p-0.5 transition-colors ${
            filters.onlyNew ? "bg-emerald-500" : "bg-muted-foreground/30"
          }`}
        >
          <span
            className={`h-3 w-3 rounded-full bg-background shadow transition-transform ${
              filters.onlyNew ? "translate-x-3" : "translate-x-0"
            }`}
          />
        </span>
      </button>

      {/* Sort */}
      <div className="space-y-2">
        <label className="text-xs font-medium text-muted-foreground">
          Sort By
        </label>
        <Select
          value={filters.sort}
          onValueChange={(value) => onChange({ sort: value as SortOption })}
        >
          <SelectTrigger>
            <SelectValue placeholder="Sort listings" />
          </SelectTrigger>
          <SelectContent>
            {SORT_OPTIONS.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>
                {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Work Mode */}
      <div className="space-y-2">
        <label className="text-xs font-medium text-muted-foreground">
          Work Mode
        </label>
        <div className="grid grid-cols-2 gap-1.5">
          {["All", ...WORK_MODES].map((mode) => {
            const active = filters.mode === mode;
            return (
              <button
                key={mode}
                type="button"
                onClick={() => onChange({ mode })}
                className={`rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border bg-background text-muted-foreground hover:border-primary/40 hover:text-foreground"
                }`}
              >
                {mode}
              </button>
            );
          })}
        </div>
      </div>

      {/* Source Platform */}
      <div className="space-y-2">
        <label className="text-xs font-medium text-muted-foreground">
          Source Platform
        </label>
        <Select
          value={filters.source}
          onValueChange={(value) => onChange({ source: value })}
        >
          <SelectTrigger>
            <SelectValue placeholder="All sources" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="All">All Platforms</SelectItem>
            {SOURCES.map((source) => (
              <SelectItem key={source} value={source}>
                {source === "PublicAPI"
                  ? "Public API (Remotive / Arbeitnow)"
                  : source === "WeWorkRemotely"
                    ? "We Work Remotely"
                    : source}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Minimum Stipend Slider */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <label className="text-xs font-medium text-muted-foreground">
            Minimum Stipend
          </label>
          <span className="font-mono text-xs font-semibold text-foreground">
            {filters.minStipend === 0
              ? "Any"
              : `${formatINR(filters.minStipend)}/mo`}
          </span>
        </div>
        <Slider
          value={[filters.minStipend]}
          min={0}
          max={40000}
          step={2500}
          onValueChange={(vals) => onChange({ minStipend: vals[0] ?? 0 })}
        />
        <div className="flex justify-between font-mono text-[10px] text-muted-foreground">
          <span>₹0</span>
          <span>₹20k</span>
          <span>₹40k+</span>
        </div>
      </div>

      {/* Duration */}
      <div className="space-y-2">
        <label className="text-xs font-medium text-muted-foreground">
          Duration
        </label>
        <Select
          value={filters.duration}
          onValueChange={(value) => onChange({ duration: value })}
        >
          <SelectTrigger>
            <SelectValue placeholder="Any duration" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="All">Any Duration</SelectItem>
            {DURATIONS.map((duration) => (
              <SelectItem key={duration} value={duration}>
                {duration}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <Separator />

      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>Matching listings</span>
        <span className="font-mono font-semibold text-foreground">
          {totalResults}
        </span>
      </div>
    </aside>
  );
}
