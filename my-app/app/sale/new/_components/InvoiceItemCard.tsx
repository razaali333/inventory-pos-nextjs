"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Edit, Trash2 } from "lucide-react";
import { formatCurrency, InvoiceItem } from "./shared";

type InvoiceItemCardProps = {
  item: InvoiceItem;
  onEdit: (item: InvoiceItem, e: React.MouseEvent) => void;
  onRemove: (id: string, e: React.MouseEvent) => void;
  resolveName: (id: string) => string;
};

export const InvoiceItemCard = React.memo(function InvoiceItemCard({
  item,
  onEdit,
  onRemove,
  resolveName,
}: InvoiceItemCardProps) {
  const productName = item.itemName || resolveName(item.item) || "N/A";

  const DetailRow = ({ label, value }: { label: string; value: React.ReactNode }) => (
    <div className="flex justify-between items-center text-sm">
      <span className="text-gray-600">{label}</span>
      <span className="font-medium text-gray-800">{value}</span>
    </div>
  );

  return (
    <div className="bg-white p-3 border rounded-lg mb-2 shadow-sm" onClick={(e) => onEdit(item, e)}>
      <div className="flex justify-between items-center pb-2 border-b">
        <span className="font-bold text-sm text-gray-900">{productName}</span>
        <div className="flex items-center space-x-1">
          <Button size="icon" variant="ghost" className="h-6 w-6">
            <Edit className="h-3 w-3 text-blue-600" />
          </Button>
          <Button size="icon" variant="ghost" className="h-6 w-6" onClick={(e) => onRemove(item.id, e)}>
            <Trash2 className="h-3 w-3 text-red-600" />
          </Button>
        </div>
      </div>
      <div className="mt-3 space-y-2">
        <DetailRow label="Qty & UOM" value={`${item.quantity} ${item.uom}`} />
        <DetailRow label="Unit Price" value={formatCurrency(item.unitPrice)} />
        <DetailRow label="Discount" value={`${item.discount.toFixed(2)}%`} />
        <DetailRow label="Net Price" value={formatCurrency(item.netPrice)} />
      </div>
      <div className="mt-3 pt-2 border-t">
        <div className="flex justify-between items-center">
          <span className="text-sm font-semibold text-gray-700">Sub-Total</span>
          <span className="text-base font-bold text-blue-700">{formatCurrency(item.subTotal)}</span>
        </div>
      </div>
    </div>
  );
});
