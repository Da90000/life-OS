"use client";

/**
 * components/water-filter-section.tsx
 *
 * A sub-section for the Maintenance Tracker that displays 5 water filter
 * cartridges with progress bars, days remaining, and a "Mark Changed" button.
 */

import { useState, useCallback, useEffect } from "react";
import { format } from "date-fns";
import { Droplets, RefreshCw, Loader2, AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";
import { useCurrency } from "@/contexts/currency-context";
import { toast } from "@/hooks/use-toast";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import {
  loadFilters,
  markFilterChanged,
  getFilterProgress,
  getFilterDaysRemaining,
  getLifespanLabel,
  type WaterFilterCartridge,
} from "@/lib/water-filter-store";

type CardStatus = "critical" | "warning" | "healthy";

function getCardStatus(progress: number): CardStatus {
  if (progress >= 100) return "critical";
  if (progress >= 80) return "warning";
  return "healthy";
}

function statusGlow(status: CardStatus): string {
  if (status === "critical") return "border-l-rose-500";
  if (status === "warning") return "border-l-amber-500";
  return "border-l-emerald-500";
}

function progressIndicatorClass(status: CardStatus): string {
  if (status === "critical") {
    return "[&_[data-slot=progress-indicator]]:!bg-gradient-to-r [&_[data-slot=progress-indicator]]:!from-rose-500 [&_[data-slot=progress-indicator]]:!to-orange-400";
  }
  if (status === "warning") {
    return "[&_[data-slot=progress-indicator]]:!bg-gradient-to-r [&_[data-slot=progress-indicator]]:!from-amber-500 [&_[data-slot=progress-indicator]]:!to-yellow-400";
  }
  return "[&_[data-slot=progress-indicator]]:!bg-gradient-to-r [&_[data-slot=progress-indicator]]:!from-cyan-500 [&_[data-slot=progress-indicator]]:!to-blue-400";
}

function FilterCard({
  filter,
  onChanged,
}: {
  filter: WaterFilterCartridge;
  onChanged: () => void;
}) {
  const { currencySymbol } = useCurrency();
  const progress = getFilterProgress(filter);
  const daysRemaining = getFilterDaysRemaining(filter);
  const status = getCardStatus(progress);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [changeDate, setChangeDate] = useState(() => new Date().toISOString().split("T")[0]!);
  const [cost, setCost] = useState("");
  const [saving, setSaving] = useState(false);

  const handleMarkChanged = async () => {
    setSaving(true);
    try {
      const costVal = parseFloat(cost) || undefined;
      await markFilterChanged(filter.id, changeDate, costVal);
      toast({
        title: `${filter.name} marked as changed`,
        description: `Next replacement due in ~${filter.maxLifeDays} days`,
      });
      setDialogOpen(false);
      setCost("");
      onChanged();
    } finally {
      setSaving(false);
    }
  };

  const lastChanged = filter.lastChangedDate
    ? format(new Date(filter.lastChangedDate), "MMM d, yyyy")
    : "—";
  const installed = filter.installedDate
    ? format(new Date(filter.installedDate), "MMM d, yyyy")
    : "—";

  return (
    <div
      className={cn(
        "relative rounded-xl border border-border/50 bg-gradient-to-b from-card to-card/50 p-5 shadow-sm transition-all hover:shadow-md hover:border-border border-l-4",
        statusGlow(status)
      )}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div
            className={cn(
              "flex h-9 w-9 items-center justify-center rounded-lg",
              status === "critical"
                ? "bg-rose-100 text-rose-600 dark:bg-rose-950/30 dark:text-rose-400"
                : status === "warning"
                ? "bg-amber-100 text-amber-600 dark:bg-amber-950/30 dark:text-amber-400"
                : "bg-cyan-100 text-cyan-600 dark:bg-cyan-950/30 dark:text-cyan-400"
            )}
          >
            <Droplets className="h-4.5 w-4.5" />
          </div>
          <div>
            <h4 className="font-semibold text-base leading-tight">{filter.name}</h4>
            <p className="text-[11px] text-muted-foreground mt-0.5">
              Lifespan: {getLifespanLabel(filter)}
            </p>
          </div>
        </div>
        {status !== "healthy" && (
          <Badge
            variant="outline"
            className={cn(
              "text-[10px] uppercase font-bold border-0 px-1.5",
              status === "critical"
                ? "bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-400"
                : "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400"
            )}
          >
            {status === "critical" ? "REPLACE" : "SOON"}
          </Badge>
        )}
      </div>

      {/* Hero metric */}
      <div className="mt-4 flex items-baseline gap-1.5">
        <span
          className={cn(
            "font-mono text-3xl font-bold tabular-nums",
            status === "critical"
              ? "text-rose-500"
              : status === "warning"
              ? "text-amber-500"
              : "text-cyan-500"
          )}
        >
          {daysRemaining}
        </span>
        <span className="text-xs text-muted-foreground">
          {daysRemaining === 0 ? "days — replace now" : "days remaining"}
        </span>
        {status !== "healthy" && (
          <AlertTriangle
            className={cn(
              "ml-1 h-4 w-4 shrink-0",
              status === "critical" ? "text-rose-500" : "text-amber-500"
            )}
          />
        )}
      </div>

      {/* Progress bar */}
      <div className="mt-3 space-y-1">
        <div className="flex justify-between text-[11px] text-muted-foreground font-medium">
          <span>{Math.round(progress)}% used</span>
          <span>{filter.maxLifeDays} day max</span>
        </div>
        <Progress
          value={progress}
          className={cn(
            "h-2 w-full rounded-full !bg-secondary/50",
            progressIndicatorClass(status)
          )}
        />
      </div>

      {/* Dates */}
      <div className="mt-3 grid grid-cols-2 gap-2 text-[11px] text-muted-foreground">
        <div>
          <span className="block font-medium text-foreground/70">Installed</span>
          {installed}
        </div>
        <div>
          <span className="block font-medium text-foreground/70">Last Changed</span>
          {lastChanged}
        </div>
      </div>

      {/* Stats: total cost + change count */}
      <div className="mt-3 flex items-center gap-3 rounded-lg bg-muted/40 px-3 py-2">
        <div className="flex-1 text-center">
          <p className="text-[10px] uppercase tracking-wider font-bold text-muted-foreground">Changes</p>
          <p className="text-base font-bold tabular-nums text-foreground">
            {filter.changeHistory.length}
          </p>
        </div>
        <div className="w-px h-8 bg-border" />
        <div className="flex-1 text-center">
          <p className="text-[10px] uppercase tracking-wider font-bold text-muted-foreground">Total Spent</p>
          <p className="text-base font-bold tabular-nums text-foreground">
            {currencySymbol}
            {filter.changeHistory
              .reduce((sum, ch) => sum + (ch.cost ?? 0), 0)
              .toFixed(2)}
          </p>
        </div>
      </div>

      {/* Mark Changed button */}
      <div className="mt-4">
        <Button
          size="sm"
          variant="outline"
          className="w-full gap-2 text-xs font-semibold"
          onClick={() => {
            setChangeDate(new Date().toISOString().split("T")[0]!);
            setDialogOpen(true);
          }}
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Mark Changed
        </Button>
      </div>

      {/* Change Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Change {filter.name}</DialogTitle>
            <DialogDescription>
              Log the date and optional cost of this filter replacement.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor={`wf-date-${filter.id}`}>Change Date</Label>
              <Input
                id={`wf-date-${filter.id}`}
                type="date"
                value={changeDate}
                onChange={(e) => setChangeDate(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor={`wf-cost-${filter.id}`}>Cost ({currencySymbol}) — optional</Label>
              <Input
                id={`wf-cost-${filter.id}`}
                type="number"
                step="0.01"
                min="0"
                placeholder="0"
                value={cost}
                onChange={(e) => setCost(e.target.value)}
              />
            </div>
            {filter.changeHistory.length > 0 && (
              <div className="rounded-lg border bg-muted/30 p-3">
                <p className="text-xs font-semibold text-muted-foreground mb-2">Change History</p>
                <div className="space-y-1 max-h-32 overflow-y-auto">
                  {[...filter.changeHistory].reverse().map((ch, i) => (
                    <div key={i} className="flex justify-between text-xs text-muted-foreground">
                      <span>{format(new Date(ch.date), "MMM d, yyyy")}</span>
                      {ch.cost != null && <span>{currencySymbol}{ch.cost.toFixed(2)}</span>}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button onClick={handleMarkChanged} disabled={saving}>
              {saving ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Saving…
                </>
              ) : (
                "Confirm Change"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function WaterFilterSection() {
  const [filters, setFilters] = useState<WaterFilterCartridge[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchFilters = useCallback(async () => {
    setLoading(true);
    try {
      const data = await loadFilters();
      setFilters(data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchFilters();
  }, [fetchFilters]);

  const handleChanged = useCallback(() => {
    fetchFilters();
  }, [fetchFilters]);

  return (
    <section className="space-y-4">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 shadow-sm">
          <Droplets className="h-5 w-5 text-white" />
        </div>
        <div>
          <h2 className="text-lg font-bold tracking-tight text-foreground">Water Filter</h2>
          <p className="text-xs text-muted-foreground">RO purifier cartridge lifecycle</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {loading ? (
          <p className="text-sm text-muted-foreground col-span-full">Loading filter data…</p>
        ) : (
          filters.map((f) => (
            <FilterCard key={f.id} filter={f} onChanged={handleChanged} />
          ))
        )}
      </div>
    </section>
  );
}
