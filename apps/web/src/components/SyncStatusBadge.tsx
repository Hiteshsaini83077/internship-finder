"use client";

import React from "react";
import { RefreshCw } from "lucide-react";
import type { SyncLogDTO } from "@/lib/types";
import { cn, formatRelativeTime } from "@/lib/utils";

export const SYNC_UPDATED_EVENT = "internship-finder:synced";

export function SyncStatusBadge() {
  const [lastSync, setLastSync] = React.useState<SyncLogDTO | null>(null);
  const [loaded, setLoaded] = React.useState(false);
  const [, setTick] = React.useState(0);

  const loadStatus = React.useCallback(async () => {
    try {
      const res = await fetch("/api/sync/status", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      setLastSync(data.lastSync ?? null);
    } catch {
      // Non-fatal: keep badge quiet if DB is not ready yet
    } finally {
      setLoaded(true);
    }
  }, []);

  React.useEffect(() => {
    loadStatus();
    const poll = setInterval(loadStatus, 60_000);
    const tickTimer = setInterval(() => setTick((t) => t + 1), 30_000);
    const onSynced = () => {
      loadStatus();
    };
    window.addEventListener(SYNC_UPDATED_EVENT, onSynced);
    return () => {
      clearInterval(poll);
      clearInterval(tickTimer);
      window.removeEventListener(SYNC_UPDATED_EVENT, onSynced);
    };
  }, [loadStatus]);

  if (!loaded) {
    return (
      <span className="hidden items-center gap-1.5 rounded-full border border-border bg-muted/40 px-2.5 py-1 text-[11px] text-muted-foreground md:inline-flex">
        <RefreshCw className="h-3 w-3 animate-spin opacity-60" />
        Sync...
      </span>
    );
  }

  if (!lastSync) {
    return (
      <span
        title="No sync logged yet. Click 'Sync Live Listings' on the feed or wait for the 12-hour scheduler."
        className="hidden items-center gap-1.5 rounded-full border border-border bg-muted/40 px-2.5 py-1 text-[11px] text-muted-foreground md:inline-flex"
      >
        <span className="h-2 w-2 rounded-full bg-muted-foreground/60" />
        Last synced: Never
      </span>
    );
  }

  const dotClass =
    lastSync.status === "success"
      ? "bg-emerald-500"
      : lastSync.status === "partial"
        ? "bg-amber-500"
        : "bg-red-500";

  const borderClass =
    lastSync.status === "success"
      ? "border-emerald-500/25 bg-emerald-500/5 text-emerald-700 dark:text-emerald-300"
      : lastSync.status === "partial"
        ? "border-amber-500/30 bg-amber-500/5 text-amber-700 dark:text-amber-300"
        : "border-red-500/30 bg-red-500/5 text-red-700 dark:text-red-300";

  const tooltipLines = [
    `Trigger: ${lastSync.trigger}`,
    `At: ${new Date(lastSync.syncedAt).toLocaleString()}`,
    `Found: ${lastSync.itemsFound} | Added: ${lastSync.itemsAdded} | Updated: ${lastSync.itemsUpdated}`,
  ];
  if (lastSync.errors.length > 0) {
    tooltipLines.push(`Warnings: ${lastSync.errors.slice(0, 2).join(" | ")}`);
  }

  return (
    <button
      type="button"
      onClick={loadStatus}
      title={tooltipLines.join("\n")}
      className={cn(
        "hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-opacity hover:opacity-85 md:inline-flex",
        borderClass
      )}
    >
      <span className={cn("h-2 w-2 rounded-full", dotClass)} />
      <span>Last synced: {formatRelativeTime(lastSync.syncedAt)}</span>
    </button>
  );
}
