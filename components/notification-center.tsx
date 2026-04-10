"use client";

/**
 * components/notification-center.tsx
 *
 * A slide-over notification panel with three sections:
 *  1. Budget Alerts — categories approaching or over their monthly limits
 *  2. Upcoming Bills — bills due within 7 days
 *  3. Water Filter Alerts — cartridges at ≥80% of max lifespan
 *
 * Triggered by the Bell icon in the dashboard header.
 */

import { useEffect, useState } from "react";
import { Bell, X, AlertTriangle, TrendingDown, Receipt, CheckCircle, Droplets } from "lucide-react";
import { cn } from "@/lib/utils";
import { useBudgetAlerts } from "@/lib/use-budget-alerts";
import { fetchBills, type BillWithDue } from "@/lib/bills-store";
import { useCurrency } from "@/contexts/currency-context";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  getFilterAlerts,
  getFilterProgress,
  getFilterDaysRemaining,
  type WaterFilterCartridge,
} from "@/lib/water-filter-store";

export function NotificationCenter() {
  const { formatPrice } = useCurrency();
  const { alerts, hasAlerts, isLoading: budgetsLoading } = useBudgetAlerts();
  const [bills, setBills] = useState<BillWithDue[]>([]);
  const [filterAlerts, setFilterAlerts] = useState<WaterFilterCartridge[]>([]);
  const [open, setOpen] = useState(false);

  // Only show bills due within 7 days
  const upcomingBills = bills.filter((b) => b.daysRemaining <= 7 && b.daysRemaining >= 0);
  const totalBadge = alerts.filter((a) => a.level !== "SAFE").length + upcomingBills.length + filterAlerts.length;

  useEffect(() => {
    fetchBills().then(setBills).catch(() => {});
    setFilterAlerts(getFilterAlerts());
  }, []);

  return (
    <>
      {/* Trigger Button */}
      <button
        id="notification-bell"
        aria-label="Open notifications"
        onClick={() => setOpen(true)}
        className="relative p-2 rounded-full hover:bg-muted/60 transition-colors"
      >
        <Bell className="h-5 w-5 text-muted-foreground" />
        {totalBadge > 0 && (
          <span className="absolute -top-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-rose-500 text-[10px] font-bold text-white">
            {totalBadge > 9 ? "9+" : totalBadge}
          </span>
        )}
      </button>

      {/* Backdrop */}
      {open && (
        <div
          className="fixed inset-0 z-40 bg-black/30 backdrop-blur-sm"
          onClick={() => setOpen(false)}
        />
      )}

      {/* Slide-over Panel */}
      <div
        className={cn(
          "fixed right-0 top-0 z-50 h-full w-full max-w-sm bg-card shadow-2xl border-l border-border transition-transform duration-300",
          open ? "translate-x-0" : "translate-x-full"
        )}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b bg-muted/30">
          <div className="flex items-center gap-2">
            <Bell className="h-5 w-5" />
            <h2 className="font-semibold text-base">Notifications</h2>
            {totalBadge > 0 && (
              <Badge variant="destructive" className="text-xs px-1.5 py-0">
                {totalBadge} new
              </Badge>
            )}
          </div>
          <Button variant="ghost" size="icon" onClick={() => setOpen(false)} className="h-8 w-8">
            <X className="h-4 w-4" />
          </Button>
        </div>

        {/* Scrollable Content */}
        <div className="overflow-y-auto h-[calc(100%-65px)] p-4 space-y-6">

          {/* ── Budget Alerts ───────────────────────────────────── */}
          <section>
            <h3 className="text-xs font-bold uppercase tracking-widest text-muted-foreground mb-3 flex items-center gap-2">
              <TrendingDown className="h-3.5 w-3.5" />
              Budget Alerts
            </h3>
            {budgetsLoading ? (
              <p className="text-sm text-muted-foreground italic">Loading budgets…</p>
            ) : alerts.filter((a) => a.level !== "SAFE").length === 0 ? (
              <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 text-sm bg-emerald-50 dark:bg-emerald-950/20 rounded-lg p-3">
                <CheckCircle className="h-4 w-4 shrink-0" />
                All budgets on track this month.
              </div>
            ) : (
              <div className="space-y-2">
                {alerts
                  .filter((a) => a.level !== "SAFE")
                  .map((a) => (
                    <div
                      key={a.category}
                      className={cn(
                        "rounded-xl p-3 border text-sm",
                        a.level === "OVER"
                          ? "bg-rose-50 border-rose-200 dark:bg-rose-950/20 dark:border-rose-900/50"
                          : "bg-amber-50 border-amber-200 dark:bg-amber-950/20 dark:border-amber-900/50"
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <AlertTriangle
                            className={cn(
                              "h-4 w-4 shrink-0",
                              a.level === "OVER" ? "text-rose-500" : "text-amber-500"
                            )}
                          />
                          <span className="font-semibold">{a.category}</span>
                        </div>
                        <Badge
                          variant="outline"
                          className={cn(
                            "text-[10px] border-0 px-1.5 font-bold",
                            a.level === "OVER"
                              ? "bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-400"
                              : "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400"
                          )}
                        >
                          {a.level === "OVER" ? "OVER BUDGET" : "WARNING"}
                        </Badge>
                      </div>
                      <div className="mt-2 text-xs text-muted-foreground space-y-1 pl-6">
                        <div className="flex justify-between">
                          <span>Spent</span>
                          <span className="font-medium">{formatPrice(a.spent)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Limit</span>
                          <span className="font-medium">{formatPrice(a.limit)}</span>
                        </div>
                        {/* Progress bar */}
                        <div className="w-full bg-muted rounded-full h-1.5 mt-1">
                          <div
                            className={cn(
                              "h-1.5 rounded-full transition-all",
                              a.level === "OVER" ? "bg-rose-500" : "bg-amber-500"
                            )}
                            style={{ width: `${Math.min(100, a.percentUsed)}%` }}
                          />
                        </div>
                        <p className="text-right font-medium">
                          {a.level === "OVER"
                            ? `${formatPrice(Math.abs(a.remaining))} over`
                            : `${Math.round(a.percentUsed)}% used`}
                        </p>
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </section>

          {/* ── Upcoming Bills ──────────────────────────────────── */}
          <section>
            <h3 className="text-xs font-bold uppercase tracking-widest text-muted-foreground mb-3 flex items-center gap-2">
              <Receipt className="h-3.5 w-3.5" />
              Bills Due Soon (7 days)
            </h3>
            {upcomingBills.length === 0 ? (
              <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 text-sm bg-emerald-50 dark:bg-emerald-950/20 rounded-lg p-3">
                <CheckCircle className="h-4 w-4 shrink-0" />
                No bills due in the next 7 days.
              </div>
            ) : (
              <div className="space-y-2">
                {upcomingBills.map((bill) => (
                  <div
                    key={bill.id}
                    className={cn(
                      "rounded-xl p-3 border text-sm flex items-center justify-between",
                      bill.daysRemaining === 0
                        ? "bg-rose-50 border-rose-200 dark:bg-rose-950/20 dark:border-rose-900/50"
                        : bill.daysRemaining <= 3
                        ? "bg-amber-50 border-amber-200 dark:bg-amber-950/20 dark:border-amber-900/50"
                        : "bg-muted/50 border-border"
                    )}
                  >
                    <div>
                      <p className="font-semibold">{bill.name}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {bill.daysRemaining === 0
                          ? "Due today!"
                          : `Due in ${bill.daysRemaining} day${bill.daysRemaining === 1 ? "" : "s"}`}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold tabular-nums">{formatPrice(bill.amount)}</p>
                      <Badge
                        variant="outline"
                        className={cn(
                          "text-[10px] border-0 mt-1",
                          bill.daysRemaining === 0
                            ? "bg-rose-100 text-rose-700 dark:text-rose-400"
                            : bill.daysRemaining <= 3
                            ? "bg-amber-100 text-amber-700 dark:text-amber-400"
                            : "bg-muted text-muted-foreground"
                        )}
                      >
                        {bill.daysRemaining === 0 ? "TODAY" : `DAY ${bill.daysRemaining}`}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* ── Water Filter Alerts ─────────────────────────────── */}
          <section>
            <h3 className="text-xs font-bold uppercase tracking-widest text-muted-foreground mb-3 flex items-center gap-2">
              <Droplets className="h-3.5 w-3.5" />
              Water Filter Alerts
            </h3>
            {filterAlerts.length === 0 ? (
              <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 text-sm bg-emerald-50 dark:bg-emerald-950/20 rounded-lg p-3">
                <CheckCircle className="h-4 w-4 shrink-0" />
                All filter cartridges are within lifespan.
              </div>
            ) : (
              <div className="space-y-2">
                {filterAlerts.map((f) => {
                  const progress = getFilterProgress(f);
                  const daysLeft = getFilterDaysRemaining(f);
                  const isCritical = progress >= 100;
                  return (
                    <div
                      key={f.id}
                      className={cn(
                        "rounded-xl p-3 border text-sm",
                        isCritical
                          ? "bg-rose-50 border-rose-200 dark:bg-rose-950/20 dark:border-rose-900/50"
                          : "bg-amber-50 border-amber-200 dark:bg-amber-950/20 dark:border-amber-900/50"
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Droplets
                            className={cn(
                              "h-4 w-4 shrink-0",
                              isCritical ? "text-rose-500" : "text-amber-500"
                            )}
                          />
                          <span className="font-semibold">{f.name}</span>
                        </div>
                        <Badge
                          variant="outline"
                          className={cn(
                            "text-[10px] border-0 px-1.5 font-bold",
                            isCritical
                              ? "bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-400"
                              : "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400"
                          )}
                        >
                          {isCritical ? "REPLACE NOW" : "REPLACE SOON"}
                        </Badge>
                      </div>
                      <div className="mt-2 text-xs text-muted-foreground space-y-1 pl-6">
                        <div className="flex justify-between">
                          <span>Life used</span>
                          <span className="font-medium">{Math.round(progress)}%</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Days remaining</span>
                          <span className="font-medium">{daysLeft}</span>
                        </div>
                        <div className="w-full bg-muted rounded-full h-1.5 mt-1">
                          <div
                            className={cn(
                              "h-1.5 rounded-full transition-all",
                              isCritical ? "bg-rose-500" : "bg-amber-500"
                            )}
                            style={{ width: `${Math.min(100, progress)}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </>
  );
}
