/**
 * lib/use-budget-alerts.ts
 *
 * React hook that compares current-month spending (per category) against
 * configured budget limits and returns a list of alerts.
 *
 * Usage:
 *   const { alerts, isLoading } = useBudgetAlerts()
 *
 * Alerts are sorted: OVER_BUDGET first, then WARNING (>80%), then SAFE.
 */

import { useState, useEffect, useMemo } from "react";
import { fetchBudgets, type CategoryBudget } from "@/lib/budgets-store";
import { fetchLedger } from "@/lib/ledger-store";

export type BudgetAlertLevel = "OVER" | "WARNING" | "SAFE";

export interface BudgetAlert {
  category: string;
  limit: number;
  spent: number;
  remaining: number;
  percentUsed: number;
  level: BudgetAlertLevel;
}

export function useBudgetAlerts() {
  const [budgets, setBudgets] = useState<CategoryBudget[]>([]);
  const [spending, setSpending] = useState<Record<string, number>>({});
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setIsLoading(true);
      try {
        const currentMonthPrefix = new Date().toISOString().substring(0, 7);

        const [budgetData, ledgerData] = await Promise.all([
          fetchBudgets(),
          fetchLedger(),
        ]);

        if (cancelled) return;

        // Aggregate current-month expense spending per category
        const spendMap: Record<string, number> = {};
        for (const entry of ledgerData) {
          if (
            entry.transaction_type === "expense" &&
            entry.date?.startsWith(currentMonthPrefix)
          ) {
            const cat = (entry.category || "Other").trim();
            spendMap[cat] = (spendMap[cat] ?? 0) + entry.amount;
          }
        }

        setBudgets(budgetData);
        setSpending(spendMap);
      } catch {
        // Silently degrade — budget alerts are informational, not critical
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, []);

  const alerts = useMemo<BudgetAlert[]>(() => {
    return budgets
      .map((b) => {
        const spent = spending[b.category] ?? 0;
        const remaining = b.amount - spent;
        const percentUsed = b.amount > 0 ? (spent / b.amount) * 100 : 0;
        const level: BudgetAlertLevel =
          percentUsed >= 100 ? "OVER" : percentUsed >= 80 ? "WARNING" : "SAFE";
        return { category: b.category, limit: b.amount, spent, remaining, percentUsed, level };
      })
      .sort((a, b) => {
        const order: Record<BudgetAlertLevel, number> = { OVER: 0, WARNING: 1, SAFE: 2 };
        return order[a.level] - order[b.level];
      });
  }, [budgets, spending]);

  const hasAlerts = alerts.some((a) => a.level !== "SAFE");

  return { alerts, isLoading, hasAlerts };
}
