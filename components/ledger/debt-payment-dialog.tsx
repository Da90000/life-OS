"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { addDebtPayment } from "@/lib/ledger-store";
import { toast } from "@/hooks/use-toast";
import { useCurrency } from "@/contexts/currency-context";

interface DebtPaymentDialogProps {
  open: boolean;
  debtId: string | null;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export function DebtPaymentDialog({ open, debtId, onOpenChange, onSuccess }: DebtPaymentDialogProps) {
  const { currencySymbol } = useCurrency();
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(() => new Date().toISOString().split("T")[0]!);
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  const reset = () => {
    setAmount("");
    setNote("");
    setDate(new Date().toISOString().split("T")[0]!);
  };

  const handleOpenChange = (open: boolean) => {
    if (!open && !saving) reset();
    onOpenChange(open);
  };

  const handleRecord = async () => {
    if (!debtId || !amount) {
      toast({ title: "Enter payment amount", variant: "destructive" });
      return;
    }
    const num = parseFloat(amount);
    if (!isFinite(num) || num <= 0) {
      toast({ title: "Enter a valid payment amount", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const { success, error, offline } = await addDebtPayment(
        debtId,
        num,
        note.trim() || undefined,
        date ? new Date(date + "T23:59:59").toISOString() : undefined
      );
      if (success) {
        toast({
          title: offline ? "Saved (Offline)" : "Payment recorded successfully",
          description: offline ? "Will sync when online." : undefined,
        });
        reset();
        onOpenChange(false);
        onSuccess();
      } else {
        toast({
          title: "Failed to record payment",
          description: error instanceof Error ? error.message : String(error),
          variant: "destructive",
        });
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Record Payment</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="dp-amount">Amount Paid ({currencySymbol})</Label>
            <Input
              id="dp-amount"
              type="number"
              step="0.01"
              min="0"
              placeholder="e.g., 300.00"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              disabled={saving}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="dp-date">Date</Label>
            <Input
              id="dp-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              disabled={saving}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="dp-note">Note (Optional)</Label>
            <Textarea
              id="dp-note"
              placeholder="e.g., First installment payment"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              disabled={saving}
              rows={2}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={handleRecord} disabled={saving}>
            {saving ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Saving...</> : "Save Payment"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
