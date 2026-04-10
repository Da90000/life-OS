"use client";

import { useState, useEffect, useMemo } from "react";
import { format } from "date-fns";
import { Plus, CheckCircle2, Receipt, CreditCard, MoreVertical, Pencil, Trash2, TrendingUp, Minus, Target } from "lucide-react";
import { BudgetView } from "@/components/budget-view";
import { fetchLedger, addTransaction, addDebtPayment, getTotalPaid, getRemainingAmount, deleteTransaction, updateTransaction, type LedgerEntry, type TransactionType } from "@/lib/ledger-store";
import { toast } from "@/hooks/use-toast";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Loader2 } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { useCurrency } from "@/contexts/currency-context";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import { FloatingActionBtn } from "@/components/ui/fab";
import { Badge } from "@/components/ui/badge";
import { TransactionCard } from "@/components/ui/transaction-card";
import { UnifiedTransactionDialog, type TransactionData } from "@/components/unified-transaction-dialog";
import { DebtPaymentDialog } from "@/components/ledger/debt-payment-dialog";
import { EditTransactionDialog } from "@/components/ledger/edit-transaction-dialog";

function formatDate(iso: string): string {
  try {
    return format(new Date(iso), "MMM d, yyyy");
  } catch {
    return iso;
  }
}

const LEDGER_LOADING_ROWS = 5;

type ViewType = "expenses" | "income" | "debt" | "budgets";

export function LedgerHistory() {
  const { formatPrice, currencySymbol } = useCurrency();
  const [view, setView] = useState<ViewType>("expenses");
  const [allLedgerItems, setAllLedgerItems] = useState<LedgerEntry[]>([]);
  const [loading, setLoading] = useState(true);

  // Unified Transaction Dialog (NEW)
  const [unifiedDialogOpen, setUnifiedDialogOpen] = useState(false);
  const [unifiedDialogType, setUnifiedDialogType] = useState<"expense" | "income" | "debt">("expense");

  // Add Income Dialog
  const [incomeOpen, setIncomeOpen] = useState(false);
  const [incomeAmount, setIncomeAmount] = useState("");
  const [incomeSource, setIncomeSource] = useState("");
  const [incomeSaving, setIncomeSaving] = useState(false);

  // Add Debt Dialog
  const [debtOpen, setDebtOpen] = useState(false);
  const [debtAmount, setDebtAmount] = useState("");
  const [debtEntity, setDebtEntity] = useState("");
  const [debtType, setDebtType] = useState<"debt_given" | "debt_taken">("debt_given");
  const [debtSaving, setDebtSaving] = useState(false);

  // Add Expense Dialog
  const [expenseOpen, setExpenseOpen] = useState(false);
  const [expenseItemName, setExpenseItemName] = useState("");
  const [expenseAmount, setExpenseAmount] = useState("");
  const [expenseCategory, setExpenseCategory] = useState("");
  const [expenseDate, setExpenseDate] = useState(() => new Date().toISOString().split("T")[0]!);
  const [expenseSaving, setExpenseSaving] = useState(false);

  // Edit Dialog
  const [editOpen, setEditOpen] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState<LedgerEntry | null>(null);

  // Payment Dialog
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [paymentDebtId, setPaymentDebtId] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    try {
      // Fetch all ledger items
      const allData = await fetchLedger();
      setAllLedgerItems(allData);
    } catch (error) {
      console.error("Failed to load ledger:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Filter data based on transaction type
  const expensesList = useMemo(() => {
    return allLedgerItems.filter(item => item.transaction_type === "expense" || !item.transaction_type);
  }, [allLedgerItems]);

  const incomeList = useMemo(() => {
    return allLedgerItems.filter(item => item.transaction_type === "income");
  }, [allLedgerItems]);

  const debtList = useMemo(() => {
    return allLedgerItems.filter(item =>
      (item.transaction_type === "debt_given" || item.transaction_type === "debt_taken") && !item.is_settled
    );
  }, [allLedgerItems]);

  const settledDebtList = useMemo(() => {
    return allLedgerItems.filter(item =>
      (item.transaction_type === "debt_given" || item.transaction_type === "debt_taken") && item.is_settled === true
    );
  }, [allLedgerItems]);

  const handleAddIncome = async () => {
    const amount = Number.parseFloat(incomeAmount);
    if (!incomeSource.trim() || !Number.isFinite(amount) || amount <= 0) {
      toast({ title: "Enter valid source and amount", variant: "destructive" });
      return;
    }

    setIncomeSaving(true);
    try {
      const { success, error, offline } = await addTransaction({
        item_name: incomeSource.trim(),
        category: "Income",
        amount,
        transaction_type: "income",
      });

      if (success) {
        toast({
          title: offline ? "Saved (Offline)" : "Income added successfully",
          description: offline ? "Transaction saved locally and will sync when online." : undefined
        });
        setIncomeOpen(false);
        setIncomeAmount("");
        setIncomeSource("");
        await loadData();
      } else {
        toast({
          title: "Failed to add income",
          description: error instanceof Error ? error.message : String(error),
          variant: "destructive",
        });
      }
    } finally {
      setIncomeSaving(false);
    }
  };

  const handleAddDebt = async () => {
    const amount = Number.parseFloat(debtAmount);
    if (!debtEntity.trim() || !Number.isFinite(amount) || amount <= 0) {
      toast({ title: "Enter valid entity name and amount", variant: "destructive" });
      return;
    }

    setDebtSaving(true);
    try {
      const { success, error, offline } = await addTransaction({
        item_name: debtType === "debt_given" ? `Given to ${debtEntity.trim()} ` : `Borrowed from ${debtEntity.trim()} `,
        category: "Debt",
        amount,
        transaction_type: debtType,
        entity_name: debtEntity.trim(),
      });

      if (success) {
        toast({
          title: offline ? "Saved (Offline)" : "Debt added successfully",
          description: offline ? "Transaction saved locally and will sync when online." : undefined
        });
        setDebtOpen(false);
        setDebtAmount("");
        setDebtEntity("");
        setDebtType("debt_given");
        await loadData();
      } else {
        toast({
          title: "Failed to add debt",
          description: error instanceof Error ? error.message : String(error),
          variant: "destructive",
        });
      }
    } finally {
      setDebtSaving(false);
    }
  };

  const handleAddExpense = async () => {
    const amount = Number.parseFloat(expenseAmount);
    if (!expenseItemName.trim() || !Number.isFinite(amount) || amount <= 0 || !expenseCategory) {
      toast({ title: "Enter valid item name, amount, and category", variant: "destructive" });
      return;
    }

    setExpenseSaving(true);
    try {
      // Create a date string in ISO format from the date input
      // Set time to end of day to ensure it's included in the selected date
      const selectedDate = expenseDate
        ? new Date(expenseDate + "T23:59:59").toISOString()
        : new Date().toISOString();

      const { success, error, offline } = await addTransaction({
        item_name: expenseItemName.trim(),
        category: expenseCategory,
        amount,
        transaction_type: "expense",
        created_at: selectedDate,
      });

      if (success) {
        toast({
          title: offline ? "Saved (Offline)" : "Expense Logged",
          description: offline ? "Transaction saved locally and will sync when online." : undefined
        });
        setExpenseOpen(false);
        setExpenseItemName("");
        setExpenseAmount("");
        setExpenseCategory("");
        setExpenseDate(new Date().toISOString().split("T")[0]!);
        await loadData();
      } else {
        toast({
          title: "Failed to log expense",
          description: error instanceof Error ? error.message : String(error),
          variant: "destructive",
        });
      }
    } finally {
      setExpenseSaving(false);
    }
  };

  const handleOpenPaymentDialog = (debtId: string) => {
    setPaymentDebtId(debtId);
    setPaymentOpen(true);
  };

  const handleEditClick = (transaction: LedgerEntry) => {
    setEditingTransaction(transaction);
    setEditOpen(true);
  };

  const handleDeleteClick = async (transaction: LedgerEntry) => {
    const isDebt = transaction.transaction_type?.startsWith("debt_");
    const confirmMessage = isDebt
      ? `Delete this debt entry ? This will also remove all associated payment records.`
      : `Delete this transaction ? `;

    if (!confirm(confirmMessage)) {
      return;
    }

    try {
      const { success, error } = await deleteTransaction(transaction.id);

      if (success) {
        toast({ title: "Transaction deleted successfully" });
        await loadData();
      } else {
        toast({
          title: "Failed to delete transaction",
          description: error instanceof Error ? error.message : String(error),
          variant: "destructive",
        });
      }
    } catch (error) {
      toast({
        title: "Error deleting transaction",
        description: error instanceof Error ? error.message : String(error),
        variant: "destructive",
      });
    }
  };

  // Helper function to handle FAB click based on current view
  const handleFabClick = () => {
    if (view === "expenses") {
      setUnifiedDialogType("expense");
      setUnifiedDialogOpen(true);
    } else if (view === "income") {
      setUnifiedDialogType("income");
      setUnifiedDialogOpen(true);
    } else if (view === "debt") {
      setUnifiedDialogType("debt");
      setUnifiedDialogOpen(true);
    }
  };

  // Handle unified dialog submission
  const handleUnifiedDialogSubmit = async (data: TransactionData) => {
    try {
      const { success, error, offline } = await addTransaction({
        item_name: data.type.startsWith("debt_")
          ? (data.debtType === "debt_given" ? `Given to ${data.entityName} ` : `Borrowed from ${data.entityName} `)
          : data.itemName,
        category: data.category,
        amount: data.amount,
        transaction_type: data.type,
        entity_name: data.entityName || undefined,
        created_at: data.date ? new Date(data.date + "T23:59:59").toISOString() : new Date().toISOString(),
      });

      if (success) {
        toast({
          title: offline ? "Saved (Offline)" : `${data.type.charAt(0).toUpperCase() + data.type.slice(1)} added successfully`,
          description: offline ? "Transaction saved locally and will sync when online." : undefined
        });
        await loadData();
      } else {
        toast({
          title: "Failed to add transaction",
          description: error instanceof Error ? error.message : String(error),
          variant: "destructive",
        });
      }
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : String(error),
        variant: "destructive",
      });
    }
  };

  const totalExpenses = expensesList.reduce((sum, r) => sum + r.amount, 0);
  const totalIncome = incomeList.reduce((sum, r) => sum + r.amount, 0);
  const totalDebt = debtList.reduce((sum, r) => {
    if (r.transaction_type === "debt_given" && !r.is_settled) return sum + r.amount;
    if (r.transaction_type === "debt_taken" && !r.is_settled) return sum - r.amount;
    return sum;
  }, 0);

  const renderExpenseRow = (r: LedgerEntry) => (
    <>
      <TableCell className="text-muted-foreground px-4 py-3">{formatDate(r.date)}</TableCell>
      <TableCell className="font-medium px-4 py-3">{r.itemName || "—"}</TableCell>
      <TableCell className="px-4 py-3">{r.category}</TableCell>
      <TableCell className="text-right tabular-nums font-medium text-rose-600 dark:text-rose-400 px-4 py-3">-{formatPrice(r.amount)}</TableCell>
      <TableCell className="text-right px-4 py-3">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="sm">
              <MoreVertical className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => handleEditClick(r)}>
              <Pencil className="mr-2 h-4 w-4" />
              Edit
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() => handleDeleteClick(r)}
              className="text-destructive focus:text-destructive"
            >
              <Trash2 className="mr-2 h-4 w-4" />
              Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </TableCell>
    </>
  );

  const renderIncomeRow = (r: LedgerEntry) => (
    <>
      <TableCell className="text-muted-foreground px-4 py-3">{formatDate(r.date)}</TableCell>
      <TableCell className="font-medium text-emerald-700 dark:text-emerald-400 px-4 py-3">{r.itemName || "—"}</TableCell>
      <TableCell className="px-4 py-3">{r.category}</TableCell>
      <TableCell className="text-right tabular-nums text-emerald-700 dark:text-emerald-400 px-4 py-3">
        +{formatPrice(r.amount)}
      </TableCell>
      <TableCell className="text-right px-4 py-3">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="sm">
              <MoreVertical className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => handleEditClick(r)}>
              <Pencil className="mr-2 h-4 w-4" />
              Edit
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() => handleDeleteClick(r)}
              className="text-destructive focus:text-destructive"
            >
              <Trash2 className="mr-2 h-4 w-4" />
              Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </TableCell>
    </>
  );

  const renderDebtSmartCard = (r: LedgerEntry) => {
    const isGiven = r.transaction_type === "debt_given";
    const isSettled = r.is_settled === true;
    const totalPaid = getTotalPaid(r);
    const remaining = getRemainingAmount(r);
    const progressPercent = r.amount > 0 ? (totalPaid / r.amount) * 100 : 0;

    // Theme colors
    const borderColor = isGiven ? "border-l-emerald-500" : "border-l-rose-500";
    const badgeClass = isGiven ? "bg-emerald-100 text-emerald-700 hover:bg-emerald-100" : "bg-rose-100 text-rose-700 hover:bg-rose-100";
    const amountClass = isGiven ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400";
    const progressClass = isGiven ? "bg-emerald-500" : "bg-rose-500";

    return (
      <div
        key={r.id}
        className={cn(
          "p-5 rounded-xl border bg-card shadow-sm hover:shadow-md transition-all flex flex-col gap-4 border-l-4",
          borderColor,
          isSettled && "opacity-60"
        )}
      >
        <div className="flex justify-between items-start">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="text-lg font-bold">{r.entity_name || r.itemName}</span>
              <Badge variant="outline" className={cn("border-0 px-2 py-0.5 text-[10px] uppercase tracking-wide font-bold", badgeClass)}>
                {isGiven ? "Owes You" : "You Owe"}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground">{formatDate(r.date)}</p>
          </div>
          <div className={cn("text-2xl font-bold font-mono tracking-tight", amountClass)}>
            {formatPrice(remaining)}
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex justify-between text-xs text-muted-foreground font-medium">
            <span>Progress</span>
            <span>{Math.round(progressPercent)}%</span>
          </div>
          <Progress
            value={progressPercent}
            className="h-2"
            indicatorClassName={progressClass}
          />
        </div>

        <div className="flex justify-between items-center pt-2 border-t mt-1">
          <div className="text-sm text-muted-foreground font-medium">
            Total: {formatPrice(r.amount)} • Paid: {formatPrice(totalPaid)}
          </div>
          <div className="flex items-center gap-2">
            {!isSettled && (
              <Button size="sm" variant="outline" onClick={() => handleOpenPaymentDialog(r.id)} className="h-8 shadow-sm">
                <CreditCard className="w-3.5 h-3.5 mr-2" /> Pay
              </Button>
            )}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="h-8 w-8">
                  <MoreVertical className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => handleEditClick(r)}>
                  <Pencil className="mr-2 h-4 w-4" /> Edit
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => handleDeleteClick(r)} className="text-destructive">
                  <Trash2 className="mr-2 h-4 w-4" /> Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </div>
    );
  };

  const renderMobileCard = (r: LedgerEntry, type: ViewType) => {
    const isGiven = r.transaction_type === "debt_given";
    const isSettled = r.is_settled === true;
    const isIncome = type === "income";
    const isDebt = type === "debt";
    const totalPaid = isDebt ? getTotalPaid(r) : 0;
    const remaining = isDebt ? getRemainingAmount(r) : 0;
    const progressPercent = isDebt && r.amount > 0 ? (totalPaid / r.amount) * 100 : 0;

    return (
      <div
        key={r.id}
        className={cn(
          "rounded-2xl border p-4 shadow-sm transition-all",
          isDebt && !isSettled
            ? "border-dashed border-2 " + (isGiven ? "border-rose-200 bg-rose-50 dark:border-rose-900/50 dark:bg-rose-950/20" : "border-emerald-200 bg-emerald-50 dark:border-emerald-900/50 dark:bg-emerald-950/20")
            : "border-border bg-card hover:bg-muted/40",
          isSettled && "opacity-60 bg-muted/20"
        )}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 space-y-1">
            <div className="flex items-center gap-2">
              <span className={cn(
                "flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold",
                isIncome ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400" :
                  isDebt ? (isGiven ? "bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-400" : "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400") :
                    "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-400"
              )}>
                {isIncome ? <TrendingUp className="h-4 w-4" /> :
                  isDebt ? <CreditCard className="h-4 w-4" /> :
                    <Receipt className="h-4 w-4" />}
              </span>
              <p className={cn(
                "font-semibold text-base",
                isSettled && "line-through text-muted-foreground",
                !isSettled && isIncome && "text-emerald-700 dark:text-emerald-400",
                !isSettled && isDebt && (isGiven ? "text-rose-700 dark:text-rose-400" : "text-emerald-700 dark:text-emerald-400"),
                !isSettled && !isIncome && !isDebt && "text-foreground"
              )}>
                {isDebt
                  ? isGiven
                    ? `Given to ${r.entity_name || r.itemName} `
                    : `Borrowed from ${r.entity_name || r.itemName} `
                  : r.itemName || "—"}
              </p>
            </div>

            <p className="text-xs text-muted-foreground pl-10">
              {formatDate(r.date)} · {r.category}
            </p>

            {isDebt && !isSettled && (
              <div className="mt-3 pl-10 space-y-2">
                <div className="text-xs text-muted-foreground flex items-center gap-2">
                  <span>Total: {formatPrice(r.amount)}</span>
                  <span>•</span>
                  <span>Paid: {formatPrice(totalPaid)}</span>
                </div>
                <div className="flex items-center justify-between text-xs font-medium">
                  <span>Remaining</span>
                  <span>{formatPrice(remaining)}</span>
                </div>
                <Progress value={progressPercent} className="h-2 w-full" />
              </div>
            )}
          </div>

          <div className="text-right">
            <p className={cn(
              "text-lg font-bold tabular-nums",
              isSettled && "text-muted-foreground",
              !isSettled && isIncome && "text-emerald-600 dark:text-emerald-400",
              !isSettled && isDebt && (isGiven ? "text-rose-600 dark:text-rose-400" : "text-emerald-600 dark:text-emerald-400"),
              !isSettled && !isIncome && !isDebt && "text-foreground"
            )}>
              {isIncome ? "+" : isDebt && !isGiven ? "+" : isDebt ? "-" : ""}{formatPrice(r.amount)}
            </p>
            {isDebt && !isSettled && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => handleOpenPaymentDialog(r.id)}
                className="mt-2 h-7 gap-1 text-[10px] uppercase font-bold tracking-wider"
              >
                Pay
              </Button>
            )}
          </div>
        </div>

        {/* Edit/Delete Menu */}
        <div className="mt-2 flex justify-end">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground">
                <MoreVertical className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => handleEditClick(r)}>
                <Pencil className="mr-2 h-4 w-4" />
                Edit
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => handleDeleteClick(r)}
                className="text-destructive focus:text-destructive"
              >
                <Trash2 className="mr-2 h-4 w-4" />
                Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Segmented Control / Tab Bar */}
      <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex rounded-lg border border-border bg-secondary p-1">
          <button
            type="button"
            onClick={() => setView("expenses")}
            className={cn(
              "flex items-center justify-center px-4 py-2 text-sm font-medium rounded-md transition-all min-h-[44px]",
              view === "expenses"
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            Ledger
          </button>
          <button
            type="button"
            onClick={() => setView("income")}
            className={cn(
              "flex items-center justify-center px-4 py-2 text-sm font-medium rounded-md transition-all min-h-[44px]",
              view === "income"
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            Income
          </button>
          <button
            type="button"
            onClick={() => setView("debt")}
            className={cn(
              "flex items-center justify-center px-4 py-2 text-sm font-medium rounded-md transition-all min-h-[44px]",
              view === "debt"
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            Debt
          </button>
          <button
            type="button"
            onClick={() => setView("budgets")}
            className={cn(
              "flex items-center justify-center px-4 py-2 text-sm font-medium rounded-md transition-all min-h-[44px]",
              view === "budgets"
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            Budgets
          </button>
        </div>

        {/* Add Buttons */}
        {view === "expenses" && (
          <Button onClick={() => { setUnifiedDialogType("expense"); setUnifiedDialogOpen(true); }} size="lg" className="hidden gap-2 sm:flex w-full sm:w-auto bg-rose-600 hover:bg-rose-700 text-white rounded-xl">
            <Minus className="h-5 w-5" />
            Log Expense
          </Button>
        )}
        {view === "income" && (
          <Button onClick={() => { setUnifiedDialogType("income"); setUnifiedDialogOpen(true); }} size="lg" className="hidden gap-2 sm:flex w-full sm:w-auto bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl">
            <Plus className="h-5 w-5" />
            Add Income
          </Button>
        )}
        {view === "debt" && (
          <Button onClick={() => { setUnifiedDialogType("debt"); setUnifiedDialogOpen(true); }} size="lg" className="hidden gap-2 sm:flex w-full sm:w-auto rounded-xl">
            <Plus className="h-5 w-5" />
            Add Debt
          </Button>
        )}
      </div>

      <div className="bg-card rounded-xl border shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-4">
            {[1, 2, 3].map(i => <Skeleton key={i} className="h-12 w-full rounded-lg" />)}
          </div>
        ) : view === "budgets" ? (
          <div className="p-4 sm:p-6">
            <BudgetView />
          </div>
        ) : view === "expenses" ? (
          <div className="space-y-6 p-4 sm:p-6">
            <Card className="p-6 mb-6">
              <div className="flex flex-col gap-2">
                <span className="text-sm font-medium text-muted-foreground">Total Expenses</span>
                <span className="text-3xl font-bold tracking-tight">{formatPrice(totalExpenses)}</span>
              </div>
            </Card>

            <Card className="p-6">
              <h3 className="text-lg font-semibold mb-4 text-foreground/80">Transaction Ledger</h3>
              <div>
                <div className="block space-y-3 md:hidden">
                  {expensesList.length === 0 ? (
                    <p className="py-8 text-center text-muted-foreground italic">No expenses recorded yet.</p>
                  ) : (
                    expensesList.map((r) => (
                      <TransactionCard
                        key={r.id}
                        title={r.itemName || "Expense"}
                        subtitle={formatDate(r.date)}
                        amount={r.amount}
                        category={r.category}
                        type="expense"
                        onClick={() => handleEditClick(r)}
                      />
                    ))
                  )}
                </div>

                <div className="hidden md:block">
                  <Table>
                    <TableHeader>
                      <TableRow className="hover:bg-transparent border-b">
                        <TableHead className="px-4 py-3 w-[150px]">Date</TableHead>
                        <TableHead className="px-4 py-3">Item Name</TableHead>
                        <TableHead className="px-4 py-3 w-[150px]">Category</TableHead>
                        <TableHead className="text-right px-4 py-3 w-[150px]">Amount</TableHead>
                        <TableHead className="text-right px-4 py-3 w-[50px]"></TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {expensesList.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={5} className="h-24 text-center text-muted-foreground italic">
                            No expenses recorded yet.
                          </TableCell>
                        </TableRow>
                      ) : (
                        expensesList.map((r) => (
                          <TableRow key={r.id} className="group transition-colors hover:bg-muted/30">
                            {renderExpenseRow(r)}
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
              </div>
            </Card>
          </div>
        ) : view === "income" ? (
          <div className="space-y-6 p-4 sm:p-6">
            <Card className="p-6 mb-6">
              <div className="flex flex-col gap-2">
                <span className="text-sm font-medium text-muted-foreground">Total Income</span>
                <span className="text-3xl font-bold tracking-tight text-emerald-700 dark:text-emerald-400">{formatPrice(totalIncome)}</span>
              </div>
            </Card>

            <Card className="p-6">
              <h3 className="text-lg font-semibold mb-4 text-foreground/80">Income History</h3>
              <div>
                <div className="block space-y-3 md:hidden">
                  {incomeList.length === 0 ? (
                    <p className="py-8 text-center text-muted-foreground italic">No income recorded yet.</p>
                  ) : (
                    incomeList.map((r) => (
                      <TransactionCard
                        key={r.id}
                        title={r.itemName || "Income"}
                        subtitle={formatDate(r.date)}
                        amount={r.amount}
                        category={r.category}
                        type="income"
                        onClick={() => handleEditClick(r)}
                      />
                    ))
                  )}
                </div>

                <div className="hidden md:block">
                  <Table>
                    <TableHeader>
                      <TableRow className="hover:bg-transparent border-b">
                        <TableHead className="px-4 py-3 w-[150px]">Date</TableHead>
                        <TableHead className="px-4 py-3">Source</TableHead>
                        <TableHead className="px-4 py-3 w-[150px]">Category</TableHead>
                        <TableHead className="text-right px-4 py-3 w-[150px]">Amount</TableHead>
                        <TableHead className="text-right px-4 py-3 w-[50px]"></TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {incomeList.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={5} className="h-24 text-center text-muted-foreground italic">
                            No income recorded yet.
                          </TableCell>
                        </TableRow>
                      ) : (
                        incomeList.map((r) => (
                          <TableRow key={r.id} className="group transition-colors hover:bg-muted/30">
                            {renderIncomeRow(r)}
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
              </div>
            </Card>
          </div>
        ) : (
          <div className="p-4 sm:p-6">
            <div className="grid gap-6">
              <div className="grid gap-4 sm:grid-cols-2">
                {debtList.length === 0 && settledDebtList.length === 0 ? (
                  <div className="col-span-full py-12 text-center text-muted-foreground italic">
                    No active debts or lending.
                  </div>
                ) : (
                  <>
                    {debtList.map(r => renderDebtSmartCard(r))}
                    {settledDebtList.length > 0 && (
                      <div className="col-span-full pt-8">
                        <h3 className="text-xs font-bold text-muted-foreground/60 mb-4 uppercase tracking-[0.2em]">Settled History</h3>
                        <div className="grid gap-4 sm:grid-cols-2">
                          {settledDebtList.map(r => renderDebtSmartCard(r))}
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </div>



      {/* Add Income Dialog */}
      <Dialog open={incomeOpen} onOpenChange={setIncomeOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Income</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="income-source">Source</Label>
              <Input
                id="income-source"
                placeholder="e.g., Salary, Freelance"
                value={incomeSource}
                onChange={(e) => setIncomeSource(e.target.value)}
                disabled={incomeSaving}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="income-amount">Amount ({currencySymbol})</Label>
              <Input
                id="income-amount"
                type="number"
                step="0.01"
                min="0"
                placeholder="e.g., 50000"
                value={incomeAmount}
                onChange={(e) => setIncomeAmount(e.target.value)}
                disabled={incomeSaving}
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setIncomeOpen(false)}
              disabled={incomeSaving}
            >
              Cancel
            </Button>
            <Button onClick={handleAddIncome} disabled={incomeSaving}>
              {incomeSaving ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Adding...
                </>
              ) : (
                "Add Income"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add Expense Dialog */}
      <Dialog
        open={expenseOpen}
        onOpenChange={(open) => {
          if (!open && !expenseSaving) {
            setExpenseItemName("");
            setExpenseAmount("");
            setExpenseCategory("");
            setExpenseDate(new Date().toISOString().split("T")[0]!);
          }
          setExpenseOpen(open);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Log Cash Expense</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="expense-item-name">Item Name</Label>
              <Input
                id="expense-item-name"
                placeholder="e.g., Rickshaw Fare"
                value={expenseItemName}
                onChange={(e) => setExpenseItemName(e.target.value)}
                disabled={expenseSaving}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="expense-amount">Amount ({currencySymbol})</Label>
              <Input
                id="expense-amount"
                type="number"
                step="0.01"
                min="0"
                placeholder="e.g., 50.00"
                value={expenseAmount}
                onChange={(e) => setExpenseAmount(e.target.value)}
                disabled={expenseSaving}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="expense-category">Category</Label>
              <Select value={expenseCategory} onValueChange={setExpenseCategory} disabled={expenseSaving}>
                <SelectTrigger id="expense-category">
                  <SelectValue placeholder="Select a category" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Food">Food</SelectItem>
                  <SelectItem value="Transport">Transport</SelectItem>
                  <SelectItem value="Utilities">Utilities</SelectItem>
                  <SelectItem value="Health">Health</SelectItem>
                  <SelectItem value="Other">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="expense-date">Date</Label>
              <Input
                id="expense-date"
                type="date"
                value={expenseDate}
                onChange={(e) => setExpenseDate(e.target.value)}
                disabled={expenseSaving}
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setExpenseOpen(false)}
              disabled={expenseSaving}
            >
              Cancel
            </Button>
            <Button onClick={handleAddExpense} disabled={expenseSaving}>
              {expenseSaving ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Logging...
                </>
              ) : (
                "Log Expense"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add Debt Dialog */}
      <Dialog open={debtOpen} onOpenChange={setDebtOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Debt</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="debt-type">Type</Label>
              <Select value={debtType} onValueChange={(value) => setDebtType(value as typeof debtType)} disabled={debtSaving}>
                <SelectTrigger id="debt-type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="debt_given">I Lent (Given to)</SelectItem>
                  <SelectItem value="debt_taken">I Borrowed (Taken from)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="debt-entity">
                {debtType === "debt_given" ? "Who did you lend to?" : "Who did you borrow from?"}
              </Label>
              <Input
                id="debt-entity"
                placeholder={debtType === "debt_given" ? "e.g., John, Friend" : "e.g., Bank, Family"}
                value={debtEntity}
                onChange={(e) => setDebtEntity(e.target.value)}
                disabled={debtSaving}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="debt-amount">Amount ({currencySymbol})</Label>
              <Input
                id="debt-amount"
                type="number"
                step="0.01"
                min="0"
                placeholder="e.g., 10000"
                value={debtAmount}
                onChange={(e) => setDebtAmount(e.target.value)}
                disabled={debtSaving}
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDebtOpen(false)}
              disabled={debtSaving}
            >
              Cancel
            </Button>
            <Button onClick={handleAddDebt} disabled={debtSaving}>
              {debtSaving ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Adding...
                </>
              ) : (
                "Add Debt"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Unified Transaction Dialog */}
      <UnifiedTransactionDialog
        isOpen={unifiedDialogOpen}
        onClose={() => setUnifiedDialogOpen(false)}
        onSubmit={handleUnifiedDialogSubmit}
        initialType={unifiedDialogType}
      />

      {/* Debt Payment Dialog (extracted sub-component) */}
      <DebtPaymentDialog
        open={paymentOpen}
        debtId={paymentDebtId}
        onOpenChange={setPaymentOpen}
        onSuccess={loadData}
      />

      {/* Edit Transaction Dialog (extracted sub-component) */}
      <EditTransactionDialog
        open={editOpen}
        transaction={editingTransaction}
        onOpenChange={setEditOpen}
        onSuccess={loadData}
        onDelete={handleDeleteClick}
      />

      {/* Floating Action Button for Mobile */}
      <FloatingActionBtn onClick={handleFabClick} />
    </div >
  );
}
