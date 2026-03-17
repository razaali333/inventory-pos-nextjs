"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";

type DiscountModalProps = {
  isOpen: boolean;
  onClose: () => void;
  totalAmount: number;
  currentDiscount: number;
  onApplyDiscount: (discount: number) => void;
};

export function DiscountModal({
  isOpen,
  onClose,
  totalAmount,
  currentDiscount,
  onApplyDiscount,
}: DiscountModalProps) {
  const [discount, setDiscount] = useState(currentDiscount);

  useEffect(() => setDiscount(currentDiscount), [isOpen, currentDiscount]);

  const afterDiscount = totalAmount - (discount || 0);

  const handleApply = () => {
    onApplyDiscount(discount || 0);
    onClose();
  };

  const handleCancel = () => {
    setDiscount(currentDiscount);
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleCancel()}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Discount</DialogTitle>
        </DialogHeader>
        <div className="grid gap-6 py-4">
          <div className="grid grid-cols-3 items-center gap-4">
            <Label htmlFor="total" className="text-right font-bold text-lg">
              Total:
            </Label>
            <Input id="total" value={totalAmount.toFixed(2)} readOnly className="col-span-2" />
          </div>
          <div className="grid grid-cols-3 items-center gap-4">
            <Label htmlFor="discount" className="text-right text-sm">
              Discount:
            </Label>
            <Input
              id="discount"
              type="number"
              value={discount}
              onChange={(e) => setDiscount(Math.max(0, parseFloat(e.target.value) || 0))}
              className="col-span-2"
              autoFocus
              onKeyDown={(e) => e.key === "Enter" && handleApply()}
            />
          </div>
          <div className="grid grid-cols-3 items-center gap-4">
            <Label htmlFor="after-discount" className="text-right font-bold text-lg">
              After Discount:
            </Label>
            <Input
              id="after-discount"
              value={afterDiscount.toFixed(2)}
              readOnly
              className="col-span-2 font-semibold"
            />
          </div>
        </div>
        <DialogFooter>
          <Button onClick={handleApply}>Done</Button>
          <Button variant="outline" onClick={handleCancel}>
            Cancel
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
