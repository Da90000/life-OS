"use client";

import { useState, useEffect } from "react";
import { Loader2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { updateTransaction, type LedgerEntry } from "@/lib/ledger-store";
import { toast } from "@/hooks/use-toast";
import { useCurrency } from "@/contexts/currency-context";

interface EditTransactionDialogProps {
  open: boolean;
  transaction: LedgerEntry | null;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
  onDelete: (transaction: LedgerEntry) => void;
}

export function EditTransactionDialog({
  open,
  transaction,
  onOpenChange,
  onSuccess,
  onDelete,
}: EditTransactionDialogProps) {
  const { currencySymbol } = useCurrency();
  const [itemName, setItemName] = useState("");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("");
  const [date, setDate] = useState("");
  const [entityName, setEntityName] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (transaction) {
      setItemName(transaction.itemName);
      setAmount(String(transaction.amount));
      setCategory(transaction.category);
      setEntityName(transaction.entity_name || "");
      try {
        setDate(new Date(transaction.date).toISOString().split("T")[0] || "");
      } catch {
        setDate("");
      }
    }
  }, [transaction]);

  const handleOpenChange = (open: boolean) => {
    if (!open && !saving) {
      setItemName("");
      setAmount("");
      setCategory("");
      setDate("");
      setEntityName("");
    }
    onOpenChange(open);
  };

  const handleSave = async () => {
    if (!transaction) return;
    const num = parseFloat(amount);
    if (!itemName.trim() || !isFinite(num) || num <= 0 || !category) {
      toast({ title: "Enter valid values", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const updates: Record<string, unknown> = {
        item_name: itemName.trim(),
        category,
        amount: num,
      };
      if (date) updates.created_at = new Date(date + "T23:59:59").toISOString();
      if (entityName.trim()) updates.entity_name = entityName.trim();

      const { success, error } = await updateTransaction(transaction.id, updates as any);
      if (success) {
        toast({ title: "Transaction updated successfully" });
        onOpenChange(false);
        onSuccess();
      } else {
        toast({
          title: "Failed to update transaction",
          description: error instanceof Error ? error.message : String(error),
          variant: "destructive",
        });
      }
    } finally {
      setSaving(false);
    }
  };

  const isDebt = transaction?.transaction_type?.startsWith("debt_");

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit Transaction</DialogTitle>
        </DialogHeader>
        {transaction && (
          <div className="space-y-4">
            {isDebt && (
              <div className="rounded-md bg-amber-500/10 border border-amber-500/20 p-3">
                <p className="text-sm text-amber-700 dark:text-amber-400">
                  ⚠️ Warning: Changing the amount won&apos;t affect payments already recorded.
                </p>
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="et-name">{isDebt ? "Description" : "Item Name"}</Label>
              <Input
                id="et-name"
                placeholder="Enter name"
                value={itemName}
                onChange={(e) => setItemName(e.target.value)}
                disabled={saving}
              />
            </div>
            {isDebt && (
              <div className="space-y-2">
                <Label htmlFor="et-entity">Entity Name</Label>
                <Input
                  id="et-entity"
                  placeholder="Who gave/took the money"
                  value={entityName}
                  onChange={(e) => setEntityName(e.target.value)}
                  disabled={saving}
                />
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="et-amount">Amount ({currencySymbol})</Label>
              <Input
                id="et-amount"
                type="number"
                step="0.01"
                min="0"
                placeholder="Enter amount"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                disabled={saving}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="et-category">Category</Label>
              <Select value={category} onValueChange={setCategory} disabled={saving}>
                <SelectTrigger id="et-category">
                  <SelectValue placeholder="Select a category" />
                </SelectTrigger>
                <SelectContent>
                  {transaction.transaction_type === "income" ? (
                    <>
                      <SelectItem value="Income">Income</SelectItem>
                      <SelectItem value="Salary">Salary</SelectItem>
                      <SelectItem value="Bonus">Bonus</SelectItem>
                      <SelectItem value="Gift">Gift</SelectItem>
                      <SelectItem value="Other">Other</SelectItem>
                    </>
                  ) : isDebt ? (
                    <SelectItem value="Debt">Debt</SelectItem>
                  ) : (
                    <>
                      <SelectItem value="Food">Food</SelectItem>
                      <SelectItem value="Transport">Transport</SelectItem>
                      <SelectItem value="Utilities">Utilities</SelectItem>
                      <SelectItem value="Health">Health</SelectItem>
                      <SelectItem value="Entertainment">Entertainment</SelectItem>
                      <SelectItem value="Shopping">Shopping</SelectItem>
                      <SelectItem value="Other">Other</SelectItem>
                    </>
                  )}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="et-date">Date</Label>
              <Input
                id="et-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                disabled={saving}
              />
            </div>
          </div>
        )}
        <DialogFooter className="flex-col gap-2 sm:flex-row">
          <Button
            variant="outline"
            className="text-destructive hover:bg-destructive/10 hover:text-destructive w-full sm:w-auto sm:mr-auto"
            onClick={() => {
              onOpenChange(false);
              if (transaction) onDelete(transaction);
            }}
            disabled={saving}
          >
            <Trash2 className="mr-2 h-4 w-4" />
            Delete Entry
          </Button>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving} className="flex-1 sm:flex-none">
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={saving} className="flex-1 sm:flex-none">
              {saving ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Saving...</> : "Save Changes"}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
