
"use client";
import React, { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { useReactToPrint } from "react-to-print";
import DefaultLayout from "@/components/Layouts/DefaultLaout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Plus,
  Check,
  X as XIcon,
  FileText,
  Printer,
  Save as SaveIcon,
  Trash2,
  Edit,
  ChevronsLeft,
  Search,
  ChevronLeft,
  ChevronRight,
  ChevronsUpDown,
  Loader2,
  Star,
} from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

import { Toaster } from "@/components/ui/sonner";
import { toast } from "sonner";
/* =========================
   Types
   ========================= */
interface PurchaseItem {
  id: string;
  item: string; // item id (string)
  itemName?: string; // snapshot name for print
  quantity: number;
  uom: string; // unit name (or id string if no name)
  uomId?: number | null; // unit id
  unitPrice: number;
  salePrice: number;
  discount: number; // %
  netPrice: number;
  subTotal: number;
}
interface SelectOption {
  value: string;
  label: string;
}
interface Vendor {
  id: number;
  name: string;
  mobile?: string | null;
  address?: string | null;
}
type UnitOption = {
  id: number;
  name: string;
  conv_from: number;
  sprice: number;
  nprice: number;
};
type CachedItemDetail = {
  id: number;
  label: string;
  price: number;
  sprice: number; // selling price (if available)
  nprice: number; // normal price (if available)
  qtyOnHand: number; // stock quantity (if available)
  units: UnitOption[];
  unitsLoaded?: boolean; // mark if we tried extra unit endpoints
};
type PurchaseOrderSummary = {
  id: number;
  order_no: string;
  vendor: string;
  date: string;
};
// --- Loaded purchase order shape ---
type LoadedPurchaseOrder = {
  purchaseOrderId: string;
  orderNumber: string;
  dateISO: string;
  dueDateISO: string;
  vendorId: string; // as string to match selects
  purchaseDiscount: number;
  paidAmount: number;
  items: PurchaseItem[];
};

type PurchaseOrderPrintItem = {
  id: string | number;
  name: string;
  quantity: number;
  uom: string;
  unitPrice: number;
  salePrice: number;
  discount: number;
  netPrice: number;
  subTotal: number;
};

type PurchaseOrderPrintData = {
  company: { name: string; address1: string; address2: string; address3: string; mob1: string; mob2: string };
  vendor: { name: string; mob: string; address: string };
  purchaseOrder: { region: string; number: string; date: string };
  items: PurchaseOrderPrintItem[];
  totals: { totalQuantities: number; subTotal: number; purchaseOrderDiscount: number; netTotal: number; paidAmount: number };
};
/* =========================
   Config / constants
   ========================= */
const API_BASE = process.env.NEXT_PUBLIC_API_BASE || "";
const uomFallback: SelectOption[] = [
  { value: "ea", label: "ea" },
  { value: "KG", label: "KG" },
  { value: "BOX", label: "BOX" },
];

const qbWindowClass =
  "overflow-hidden rounded-sm border border-[#6e94b6] bg-[linear-gradient(180deg,#f8fbfe_0%,#dceaf6_100%)] shadow-[inset_0_1px_0_rgba(255,255,255,0.88),0_2px_6px_rgba(15,54,88,0.14)]";
const qbHeaderClass =
  "border-b border-[#6f94b3] bg-[linear-gradient(180deg,#d8ebfb_0%,#91b6d7_100%)] shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]";
const qbButtonClass =
  "rounded-sm border border-[#7ca1bf] bg-[linear-gradient(180deg,#fefefe,#d8e6f2)] text-[#234a68] shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] hover:border-[#6489aa] hover:bg-[linear-gradient(180deg,#ffffff,#cddfed)]";
const qbInputClass =
  "h-7 rounded-sm border border-[#7ca1bf] bg-white px-2 text-xs text-[#1f3f5b] shadow-[inset_0_1px_2px_rgba(15,54,88,0.08)] focus-visible:ring-1 focus-visible:ring-[#7da5c4]";
/* =========================
   Utils
   ========================= */
const formatCurrency = (amount: number): string =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(amount);
function isoToDDMMYYYY(iso: string): string {
  if (!iso) return "";
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}
function todayDDMMYYYY(): string {
  const now = new Date();
  const d = String(now.getDate()).padStart(2, "0");
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const y = now.getFullYear();
  return `${d}/${m}/${y}`;
}
const isoToday = () => new Date().toISOString().split("T")[0];
function useDebounced<T>(value: T, ms = 300) {
  const [v, setV] = React.useState(value);
  React.useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}
const safeNum = (v: unknown, d = 0) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : d;
};
function ddmmyyyyToISO(s: string): string {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec((s || "").trim());
  if (!m) return s || "";
  const d = m[1].padStart(2, "0");
  const mo = m[2].padStart(2, "0");
  const y = m[3];
  return `${y}-${mo}-${d}`;
}
function anyToISO(s: string): string {
  if (!s) return "";
  if (s.includes("/")) return ddmmyyyyToISO(s);
  return s.split("T")[0];
}
/* =========================
   Printable Purchase Order
   ========================= */
const DottedSummaryRow = ({ label, value }: { label: string; value: string }) => (
  <div className="flex justify-between items-end">
    <span className="font-bold">{label}</span>
    <span className="flex-1 border-b border-dotted border-black mx-2 mb-1"></span>
    <span className="text-right">{value}</span>
  </div>
);
const PrintablePurchaseOrder = React.forwardRef<HTMLDivElement, { purchaseOrderData: PurchaseOrderPrintData | null | undefined }>(
  ({ purchaseOrderData }, ref) => {
    const defaultPurchaseOrderData: PurchaseOrderPrintData = {
      company: {
        name: "GREEN PHARMACY & SURGICAL",
        address1: "Main Bazar Thana Road Near",
        address2: 'Category "D" Hospital Wari,',
        address3: "Distt: Dir Upper",
        mob1: "Faheem 03108839388",
        mob2: "Taj Ali 03028825984",
      },
      vendor: { name: "N/A", mob: "N/A", address: "N/A" },
      purchaseOrder: {
        region: "N/A",
        number: "N/A",
        date: "",
      },
      items: [],
      totals: {
        totalQuantities: 0,
        subTotal: 0,
        purchaseOrderDiscount: 0,
        netTotal: 0,
        paidAmount: 0,
      },
    };
    const data = purchaseOrderData || defaultPurchaseOrderData;
    const [printedAt, setPrintedAt] = React.useState<string>("");
    React.useEffect(() => {
      setPrintedAt(
        new Intl.DateTimeFormat("en-GB", {
          day: "2-digit",
          month: "2-digit",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
          hour12: true,
        }).format(new Date())
      );
    }, []);
    return (
      <div ref={ref} className="p-6 font-mono text-xs bg-white text-black">
        <Toaster position="top-right" richColors />
        <div className="grid grid-cols-3 gap-4">
          <div className="col-span-1">
            <h1 className="font-bold text-base uppercase">{data.company.name}</h1>
            <p>{data.company.address1}</p>
            <p>{data.company.address2}</p>
            <p>{data.company.address3}</p>
            <p><span className="font-bold">Mob:</span> {data.company.mob1}</p>
            <p><span className="font-bold">Mob2:</span> {data.company.mob2}</p>
          </div>
          <div className="col-span-1 pt-5">
            <p><span className="font-bold">Vendor:</span> {data.vendor.name}</p>
            <p><span className="font-bold">Mob:</span> {data.vendor.mob}</p>
            <p><span className="font-bold">Address:</span> {data.vendor.address}</p>
            <br />
            <p>
              <span className="font-bold">Order Date:</span>{" "}
              <span suppressHydrationWarning>{data.purchaseOrder.date}</span>
            </p>
            <p>
              <span className="font-bold">Printed Date:</span>{" "}
              <span suppressHydrationWarning>{printedAt}</span>
            </p>
          </div>
          <div className="col-span-1 text-left">
            <h2 className="font-bold text-lg text-right">PURCHASE ORDER</h2>
            <p><span className="font-bold">Region:</span> {data.purchaseOrder.region}</p>
            <p><span className="font-bold">Order#:</span> {data.purchaseOrder.number}</p>
          </div>
        </div>
        <div className="mt-4">
          <div className="flex font-bold border-y-2 border-dotted border-black py-1">
            <div className="w-[5%]">No</div>
            <div className="w-[35%]">Item Name</div>
            <div className="w-[8%] text-center">Qty</div>
            <div className="w-[8%] text-center">UOM</div>
            <div className="w-[10%] text-right">Rate</div>
            <div className="w-[10%] text-right">Sale</div>
            <div className="w-[5%] text-right">Disc</div>
            <div className="w-[10%] text-right">Net</div>
            <div className="w-[9%] text-right">Amount</div>
          </div>
          {data.items.length > 0 ? (
            data.items.map((item, index: number) => (
              <div key={item.id} className="flex border-b border-dotted border-black py-1">
                <div className="w-[5%]">{index + 1}</div>
                <div className="w-[35%] uppercase">{item.name}</div>
                <div className="w-[8%] text-center">{item.quantity}</div>
                <div className="w-[8%] text-center">{item.uom}</div>
                <div className="w-[10%] text-right">{item.unitPrice.toFixed(2)}</div>
                <div className="w-[10%] text-right">{item.salePrice.toFixed(2)}</div>
                <div className="w-[5%] text-right">{item.discount > 0 ? `${item.discount.toFixed(0)}%` : "0%"}</div>
                <div className="w-[10%] text-right">{item.netPrice.toFixed(2)}</div>
                <div className="w-[9%] text-right">{item.subTotal.toFixed(2)}</div>
              </div>
            ))
          ) : (
            <div className="flex border-b border-dotted border-black py-1">
              <div className="w-full text-center">No items added</div>
            </div>
          )}
        </div>
        <div className="flex border-b-2 border-dotted border-black font-bold mt-1">
          <div className="w-[40%] pl-1">Total:</div>
          <div className="w-[8%] text-center">{data.totals.totalQuantities}</div>
          <div className="flex-1"></div>
          <div className="w-[9%] text-right">{data.totals.subTotal.toFixed(2)}</div>
        </div>
        <div className="flex justify-end mt-2">
          <div className="w-48">
            <DottedSummaryRow label="Disc:" value={`${data.totals.purchaseOrderDiscount.toFixed(2)} Rs.`} />
            <DottedSummaryRow label="Total:" value={`${data.totals.netTotal.toFixed(2)} Rs.`} />
            <DottedSummaryRow label="Paid:" value={`${data.totals.paidAmount.toFixed(2)} Rs.`} />
          </div>
        </div>
      </div>
    );
  }
);
PrintablePurchaseOrder.displayName = "PrintablePurchaseOrder";
/* =========================
   Discount modal
   ========================= */
interface DiscountModalProps {
  isOpen: boolean;
  onClose: () => void;
  totalAmount: number;
  currentDiscount: number;
  onApplyDiscount: (discount: number) => void;
}
function DiscountModal({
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
        <DialogHeader><DialogTitle>Discount</DialogTitle></DialogHeader>
        <div className="grid gap-6 py-4">
          <div className="grid grid-cols-3 items-center gap-4">
            <Label htmlFor="total" className="text-right font-bold text-lg">Total:</Label>
            <Input id="total" value={totalAmount.toFixed(2)} readOnly className="col-span-2" />
          </div>
          <div className="grid grid-cols-3 items-center gap-4">
            <Label htmlFor="discount" className="text-right text-sm">Discount:</Label>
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
            <Label htmlFor="after-discount" className="text-right font-bold text-lg">After Discount:</Label>
            <Input id="after-discount" value={afterDiscount.toFixed(2)} readOnly className="col-span-2 font-semibold" />
          </div>
        </div>
        <DialogFooter>
          <Button onClick={handleApply}>Done</Button>
          <Button variant="outline" onClick={handleCancel}>Cancel</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
/* =========================
   Simple searchable select (vendors/UOM)
   ========================= */
function SearchableSelect({
  value,
  onValueChange,
  options,
  placeholder = "Select...",
}: {
  value: string;
  onValueChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" role="combobox" className={`w-full justify-between ${qbInputClass}`}>
          {value ? options.find((o) => o.value === value)?.label : placeholder}
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0">
        <Command>
          <CommandInput placeholder="Type to filter..." className="h-8 text-xs" />
          <CommandEmpty>No option found.</CommandEmpty>
          <CommandGroup>
            {options.map((option) => (
              <CommandItem
                key={option.value}
                value={option.label}
                onSelect={() => {
                  onValueChange(option.value);
                  setOpen(false);
                }}
              >
                <Check className={`mr-2 h-4 w-4 ${value === option.value ? "opacity-100" : "opacity-0"}`} />
                {option.label}
              </CommandItem>
            ))}
          </CommandGroup>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
/* =========================
   Async item search (type-ahead)
   ========================= */
type Option = { value: string; label: string; price?: number };
async function searchItems(q = "", page = 1, limit = 20) {
  const params = new URLSearchParams({ q, page: String(page), limit: String(limit) });
  const res = await fetch(`${API_BASE}/items/search?${params.toString()}`, { cache: "no-store" });
  if (!res.ok) throw new Error(`Search failed (${res.status})`);
  const json = await res.json();
  const list = Array.isArray(json) ? json : (json.items ?? json.data ?? json.result ?? json.rows ?? []);
  const total = json.totalCount ?? json.total ?? list.length;
  const items: Option[] = list
    .map((r: any) => ({
      value: String(r.id ?? r.item_id ?? r.code),
      label: String(r.item ?? r.item_name ?? r.name ?? r.product_name ?? "").trim(),
      price: safeNum(r.nprice ?? 0),
    }))
    .filter((r: Option) => r.value && r.label);
  return { items, total };
}
/* ---- robust item detail + units plucking ---- */
function pluckUnitsFromAnyShape(raw: any): UnitOption[] {
  const buckets: any[] = [];
  if (Array.isArray(raw)) buckets.push(raw);
  if (Array.isArray(raw?.item_units)) buckets.push(raw.item_units);
  if (Array.isArray(raw?.units)) buckets.push(raw.units);
  if (Array.isArray(raw?.data?.item_units)) buckets.push(raw.data.item_units);
  if (Array.isArray(raw?.result?.item_units)) buckets.push(raw.result.item_units);
  if (Array.isArray(raw?.rows)) buckets.push(raw.rows);
  if (Array.isArray(raw?.items)) buckets.push(raw.items);
  if (Array.isArray(raw?.data?.rows)) buckets.push(raw.data.rows);
  const flat = buckets.flat();
  const mapped: UnitOption[] = flat
    .map((u: any) => ({
      id: Number(u.unit_id ?? u.uom_id ?? u.id ?? 0),
      name: String(u.unit_name ?? u.uom_name ?? u.name ?? "").trim(),
      conv_from: safeNum(u.conv_from ?? u.factor ?? 1, 1),
      sprice: safeNum(u.sprice ?? u.sale_price ?? u.price ?? 0, 0),
      nprice: safeNum(u.nprice ?? u.normal_price ?? 0, 0),
    }))
    .filter((u: UnitOption) => u.id && u.name);
  const seen = new Set<number>();
  return mapped.filter((u) => (seen.has(u.id) ? false : (seen.add(u.id), true)));
}
async function tryFetchJson(url: string) {
  try {
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}
async function fetchItemDetailWithFallback(id: string | number) {
  const candidates = [
    `${API_BASE}/items/${id}`,
    `${API_BASE}/items/detail?id=${id}`,
    `${API_BASE}/items/show/${id}`,
    `${API_BASE}/items/getById?id=${id}`,
    `${API_BASE}/items/getItem/${id}`,
  ];
  for (const url of candidates) {
    const p = await tryFetchJson(url);
    if (p) return p;
  }
  return null;
}
async function fetchUnitsOnly(id: string | number) {
  const candidates = [
    `${API_BASE}/items/${id}/units`,
    `${API_BASE}/items/units?id=${id}`,
    `${API_BASE}/items/getUnits/${id}`,
    `${API_BASE}/items/get_item_units?id=${id}`,
  ];
  for (const url of candidates) {
    const p = await tryFetchJson(url);
    if (p) {
      const units = pluckUnitsFromAnyShape(p);
      if (units.length) return units;
    }
  }
  return [];
}
async function fetchItemDetail(id: string | number, labelHint?: string, priceHint?: number): Promise<CachedItemDetail> {
  const p = await fetchItemDetailWithFallback(id);
  const label = String(
    (p && (p.item ?? p.item_name ?? p.name)) ?? labelHint ?? ""
  ).trim();
  let units = pluckUnitsFromAnyShape(p);
  const sprice = safeNum(p?.sprice ?? p?.sale_price, 0);
  const nprice = safeNum(p?.nprice ?? p?.normal_price, 0);
  const qtyOnHand = safeNum(p?.qtyOnHand ?? 0);
  const price =
    sprice ||
    (units[0]?.sprice ?? 0) ||
    nprice ||
    safeNum(priceHint, 0);
  return { id: Number(p?.id ?? id), label, price, units, sprice, nprice, qtyOnHand, unitsLoaded: false };
}
/* --- map a server "line" to our PurchaseItem (for loaded purchase orders) --- */
function mapServerLineToPurchaseItem(line: any, idx: number): PurchaseItem {
  const qty = safeNum(line?.item_quantity ?? line?.qty ?? line?.quantity, 1);
  const unitPrice = safeNum(line?.unit_price ?? line?.price ?? line?.nprice ?? 0);
  const salePrice = safeNum(line?.sprice ?? line?.sale_price ?? line?.selling_price ?? 0);
  const discountPct = safeNum(line?.discount ?? line?.disc_pct ?? 0);
  const netPrice = unitPrice - (unitPrice * discountPct) / 100;
  const subTotal = netPrice * qty;
  const uomName = String(line?.unit_name ?? line?.uom ?? line?.uom_name ?? "").trim() || "";
  const uomId = Number(line?.unit_id ?? line?.uom_id ?? 0) || null;
  const itemId = String(line?.item_id ?? line?.id ?? line?.code ?? "0");
  return {
    id: `${Date.now()}_${idx}`,
    item: itemId,
    itemName: String(line?.item_name ?? line?.name ?? "").trim(),
    quantity: qty,
    uom: uomName || (uomId ? String(uomId) : ""),
    uomId,
    unitPrice,
    salePrice,
    discount: discountPct,
    netPrice,
    subTotal,
  };
}
/* --- Fetch a single purchase order detail and normalize --- */
async function fetchPurchaseOrderDetail(poId: number | string): Promise<LoadedPurchaseOrder> {
  const candidates = [
    `${API_BASE}/purchase_orders/${poId}`,
    `${API_BASE}/purchase_orders/detail?id=${poId}`,
    `${API_BASE}/purchase_orders/show/${poId}`,
    `${API_BASE}/purchase_orders/getById?id=${poId}`,
  ];
  let json: any = null;
  for (const url of candidates) {
    try {
      const res = await fetch(url, { cache: "no-store" });
      if (!res.ok) continue;
      json = await res.json();
      if (json) break;
    } catch { /* ignore */ }
  }
  if (!json) throw new Error("Purchase order detail not found");
  const po =
    json?.data ?? json?.purchase_order ?? json?.result ?? json?.row ?? json ?? {};
  const linesArr =
    (Array.isArray(po?.trans) && po.trans) ||
    (Array.isArray(po?.items) && po.items) ||
    (Array.isArray(po?.details) && po.details) ||
    (Array.isArray(json?.items) && json.items) ||
    (Array.isArray(json?.rows) && json.rows) ||
    [];
  const items: PurchaseItem[] = linesArr.map((ln: any, i: number) =>
    mapServerLineToPurchaseItem(ln, i)
  );
  const purchaseOrderId =
    String(po?.purchase_order_id ?? po?.po_id ?? po?.id ?? poId);
  const orderNumber =
    String(po?.order_no_ui ?? po?.order_no ?? po?.po_no ?? `PO-${purchaseOrderId}`).trim();
  const soDateAny =
    po?.po_date ?? po?.date ?? po?.created_at ?? po?.purchase_order_date ?? "";
  const dueDateAny =
    po?.po_due_date ?? po?.due_date ?? po?.payment_due ?? "";
  const dateISO = anyToISO(String(soDateAny));
  const dueDateISO = dueDateAny ? anyToISO(String(dueDateAny)) : dateISO;
  const vendorId = String(
    po?.vendor_id ?? po?.vend_id ?? po?.supplier_id ?? "0"
  );
  const purchaseDiscount = safeNum(
    po?.po_discount_purchase_order ?? po?.purchase_order_discount ?? po?.discount ?? 0,
    0
  );
  const paidAmount = safeNum(po?.po_paid ?? po?.paid ?? po?.amount_paid ?? 0, 0);
  return {
    purchaseOrderId,
    orderNumber,
    dateISO,
    dueDateISO,
    vendorId,
    purchaseDiscount,
    paidAmount,
    items,
  };
}
/* =========================
   Async select component (items)
   ========================= */
function AsyncItemSelect({
  value,
  onValueChange, // returns (id, option)
  placeholder = "Search item...",
  pageSize = 20,
}: {
  value: string;
  onValueChange: (id: string, option?: Option) => void;
  placeholder?: string;
  pageSize?: number;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const debouncedQ = useDebounced(q, 300);
  const [page, setPage] = useState(1);
  const [options, setOptions] = useState<Option[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const selected = options.find((o) => o.value === value);
  const canLoadMore = options.length < total;
  async function load(reset = false) {
    setLoading(true);
    try {
      const p = reset ? 1 : page;
      const { items, total } = await searchItems(debouncedQ, p, pageSize);
      setTotal(total);
      setOptions((prev) => (reset ? items : [...prev, ...items]));
      setPage(p + 1);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    if (open) {
      setPage(1);
      load(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  useEffect(() => {
    if (!open) return;
    setPage(1);
    load(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedQ]);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" role="combobox" className={`w-full justify-between ${qbInputClass}`}>
          {selected ? selected.label : placeholder}
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0">
        <Command>
          <CommandInput placeholder="Type to search..." value={q} onValueChange={setQ} className="h-8 text-xs" />
          <CommandEmpty>{loading ? "Searching..." : "No items found."}</CommandEmpty>
          <CommandGroup>
            {options.map((option) => (
              <CommandItem
                key={option.value}
                value={option.label}
                onSelect={() => {
                  onValueChange(option.value, option);
                  setOpen(false);
                }}
              >
                <Check className={`mr-2 h-4 w-4 ${value === option.value ? "opacity-100" : "opacity-0"}`} />
                {option.label}
              </CommandItem>
            ))}
            {canLoadMore && (
              <div className="p-2">
                <Button className={`w-full ${qbInputClass}`} variant="outline" onClick={() => load(false)} disabled={loading}>
                  {loading ? "Loading..." : "Load more"}
                </Button>
              </div>
            )}
          </CommandGroup>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
/* =========================
   Item card (mobile)
   ========================= */
function PurchaseItemCard({
  item,
  onEdit,
  onRemove,
  resolveName,
}: {
  item: PurchaseItem;
  onEdit: (item: PurchaseItem, e: React.MouseEvent) => void;
  onRemove: (id: string, e: React.MouseEvent) => void;
  resolveName: (id: string) => string;
}) {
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
        <DetailRow label="Sale Price" value={formatCurrency(item.salePrice)} />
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
}
/* =========================
   Search sidebar
   ========================= */
function SearchSidebar({
  isOpen,
  onToggle,
  vendorsOptions,
  purchaseOrders,
  onPurchaseOrderSelect,
}: {
  isOpen: boolean;
  onToggle: () => void;
  vendorsOptions: SelectOption[];
  purchaseOrders: PurchaseOrderSummary[];
  onPurchaseOrderSelect: (id: number) => void;
}) {
  const [searchVendor, setSearchVendor] = useState("0");
  useEffect(() => {
    if (vendorsOptions.length > 0 && !vendorsOptions.find((c) => c.value === searchVendor)) {
      setSearchVendor(vendorsOptions[0].value);
    }
  }, [vendorsOptions]);
  return (
    <div className={`flex flex-col border-r border-[#7e9fbb] bg-[linear-gradient(180deg,#f5f9fc_0%,#dbe7f2_100%)] transition-all duration-300 ease-in-out ${isOpen ? "w-64" : "w-10"}`}>
      {!isOpen && (
        <div className="flex flex-col items-center justify-center h-full">
          <Button variant="ghost" size="icon" onClick={onToggle} className="h-full w-full rounded-none">
            <Search className="h-5 w-5" />
          </Button>
        </div>
      )}
      {isOpen && (
        <div className="flex flex-col h-full">
          <div className={`flex items-center justify-between border-b px-2 py-2 ${qbHeaderClass}`}>
            <h2 className="text-sm font-semibold text-[#1f3f5b]">Search</h2>
            <Button variant="ghost" size="icon" onClick={onToggle} className="h-7 w-7">
              <ChevronsLeft className="h-5 w-5" />
            </Button>
          </div>
          <div className="space-y-1 p-1.5">
            <div>
              <label className="text-xs font-medium">Order #</label>
              <Input className={qbInputClass} />
            </div>
            <div>
              <label className="text-xs font-medium">Status</label>
              <Select defaultValue="all" >
                <SelectTrigger className={`w-full ${qbInputClass}`}><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All</SelectItem>
                  <SelectItem value="open">Open</SelectItem>
                  <SelectItem value="closed">Closed</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs font-medium">Vendor</label>
              <Select value={searchVendor} onValueChange={setSearchVendor}>
                <SelectTrigger className={`w-full ${qbInputClass}`}><SelectValue /></SelectTrigger>
                <SelectContent>
                  {vendorsOptions.map((c) => (
                    <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex gap-2">
              <Button className="h-7 flex-1 text-[11px]">Search</Button>
              <Button variant="outline" className={`h-7 flex-1 text-[11px] ${qbButtonClass}`}>Show All</Button>
            </div>
          </div>
          <Separator />
          <div className="grid grid-cols-3 gap-2 border-b border-[#aac0d1] bg-[#eef5fb] p-2 text-[11px] font-semibold text-[#45617a]">
            <div className="col-span-1">Order #</div>
            <div className="col-span-1">Vendor</div>
            <div className="col-span-1">Date</div>
          </div>
          <div className="flex-1 overflow-y-auto">
            {purchaseOrders.map((po) => (
              <div
                key={po.id}
                className="grid cursor-pointer grid-cols-3 gap-2 border-b border-[#d6e2ec] p-2 text-[11px] hover:bg-[#eef5fb]"
                onClick={() => onPurchaseOrderSelect(po.id)}
                role="button"
                tabIndex={0}
              >
                <div className="col-span-1 truncate">{po.order_no}</div>
                <div className="col-span-1 truncate">{po.vendor}</div>
                <div className="col-span-1 truncate">{po.date}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
/* =========================
   API helpers
   ========================= */
type SaveResponse = {
  success: boolean;
  msg: string;
  next_order_id?: number | null;
  pre_order_id?: number | null;
  obj_id?: number;
  po_no?: number;
  purchase_order_id?: number;
};
async function fetchVendors(): Promise<Vendor[]> {
  const res = await fetch(`${API_BASE}/vendors/allVendors`, { method: "GET", cache: "no-store" });
  if (!res.ok) throw new Error(`Failed to load vendors (${res.status})`);
  let json: any;
  try { json = await res.json(); } catch { throw new Error("Invalid JSON from vendors API"); }
  let arr: any[] = [];
  if (Array.isArray(json)) arr = json;
  else if (json && Array.isArray(json.data)) arr = json.data;
  else if (json && Array.isArray(json.vendors)) arr = json.vendors;
  else if (json && Array.isArray(json.result)) arr = json.result;
  else if (json && Array.isArray(json.rows)) arr = json.rows;
  const toNum = (v: any) => (v === null || v === undefined || v === "" ? NaN : Number(v));
  const normalized: Vendor[] = arr
    .map((c: any) => ({
      id: toNum(c?.id ?? c?.vendor_id ?? c?.vend_id),
      name: String(c?.name ?? c?.vendor_name ?? c?.vend_name ?? "").trim(),
      mobile: c?.mobile ?? c?.phone ?? c?.contact ?? null,
      address: c?.address ?? c?.addr ?? null,
    }))
    .filter((c: Vendor) => Number.isFinite(c.id) && !!c.name);
  return normalized;
}
async function fetchAllPurchaseOrders(): Promise<PurchaseOrderSummary[]> {
  const res = await fetch(`${API_BASE}/purchase_orders/all`, { cache: "no-store" });
  if (!res.ok) throw new Error(`Failed to load purchase orders (${res.status})`);
  const json = await res.json();
  let arr: any[] = [];
  if (Array.isArray(json)) arr = json;
  else if (json && Array.isArray(json.data)) arr = json.data;
  else if (json && Array.isArray(json.purchase_orders)) arr = json.purchase_orders;
  else if (json && Array.isArray(json.result)) arr = json.result;
  else if (json && Array.isArray(json.rows)) arr = json.rows;
  return arr.map((po: any) => ({
    id: Number(po.id ?? po.purchase_order_id ?? 0),
    order_no: String(po.order_no ?? po.po_no ?? po.order ?? "").trim(),
    vendor: String(po.vendor ?? po.vendor_name ?? "").trim(),
    date: String(po.date ?? po.created_at ?? "").split("T")[0],
  }));
}
async function fetchPurchaseOrderCount(): Promise<number> {
  try {
    const res = await fetch(`${API_BASE}/purchase_orders/count`, { method: "GET", cache: "no-store" });
    if (!res.ok) return 0;
    const json = await res.json();
    if (typeof json === 'number') return json;
    if (json && typeof json.count === 'number') return json.count;
    if (json && typeof json.total === 'number') return json.total;
    if (json && Array.isArray(json.purchase_orders)) return json.purchase_orders.length;
    return 0;
  } catch { return 0; }
}
async function savePurchaseOrder(payload: any): Promise<SaveResponse> {
  const res = await fetch(`${API_BASE}/purchase_orders/save`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const json = (await res.json()) as SaveResponse;
  if (!res.ok || !json.success) throw new Error(json?.msg || "Save failed");
  return json;
}
/* =========================
   Main Purchase Order
   ========================= */
function PurchaseOrder({
  onItemsChange,
  onClose,
  vendorsOptions,
  vendorsById,
  orderNumber,
  setOrderNumber,
  loadedPurchaseOrder,
}: {
  onItemsChange?: (items: PurchaseItem[]) => void;
  onClose?: () => void;
  vendorsOptions: SelectOption[];
  vendorsById: Record<string, Vendor>;
  orderNumber: string;
  setOrderNumber: React.Dispatch<React.SetStateAction<string>>;
  loadedPurchaseOrder?: LoadedPurchaseOrder | null;
}) {
  const [vendorId, setVendorId] = useState<string>("0");
  const [status, setStatus] = useState<"open" | "unpaid" | "partial" | "paid">("open");
  const [date, setDate] = useState<string>("");
  const [dueDate, setDueDate] = useState<string>("");
  const [items, setItems] = useState<PurchaseItem[]>([]);
  const [showItemSelector, setShowItemSelector] = useState(false);
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [purchaseDiscount, setPurchaseDiscount] = useState(0);
  const [isDiscountModalOpen, setIsDiscountModalOpen] = useState(false);
  const [paidAmount, setPaidAmount] = useState(0);
  const [isSaving, setIsSaving] = useState(false);
  const [purchaseOrderId, setPurchaseOrderId] = useState<string>("0");
 
  const [productCache, setProductCache] = useState<Record<string, CachedItemDetail>>({});
  const [unitsLoading, setUnitsLoading] = useState(false);
 
  const initialTempItemState: PurchaseItem = {
    id: "",
    item: "",
    itemName: "",
    quantity: 1,
    uom: "",
    uomId: null,
    unitPrice: 0,
    salePrice: 0,
    discount: 0,
    netPrice: 0,
    subTotal: 0,
  };
  const [tempItem, setTempItem] = useState<PurchaseItem>(initialTempItemState);
 
  useEffect(() => {
    const todayIso = isoToday();
    const d = new Date();
    d.setDate(d.getDate() + 7);
    const dueIso = d.toISOString().split("T")[0];
    setDate(todayIso);
    setDueDate(dueIso);
  }, []);
 
  useEffect(() => { onItemsChange?.(items); }, [items, onItemsChange]);
 
  const selectedVendor: Vendor | null =
    vendorId && vendorsById[vendorId] ? vendorsById[vendorId] : null;
   
  function resolveItemName(id: string) {
    return productCache[id]?.label ?? id;
  }
 
  async function ensureUnitsLoaded(id: string) {
    const cached = productCache[id];
    if (!cached) return;
    if ((cached.units?.length ?? 0) > 0 || cached.unitsLoaded) return;
    setUnitsLoading(true);
    try {
      const extraUnits = await fetchUnitsOnly(id);
      if (extraUnits.length) {
        setProductCache((prev) => ({
          ...prev,
          [id]: { ...prev[id], units: prev[id].units?.length ? prev[id].units : extraUnits, unitsLoaded: true },
        }));
      } else {
        setProductCache((prev) => ({ ...prev, [id]: { ...prev[id], unitsLoaded: true } }));
      }
    } finally {
      setUnitsLoading(false);
    }
  }
 
  async function handleItemSelect(id: string, opt?: Option) {
    try {
      setTempItem((prev) => ({
        ...prev,
        item: id,
        itemName: opt?.label ?? prev.itemName ?? "",
        uom: prev.uom || "",
        uomId: prev.uomId ?? null,
        unitPrice: prev.unitPrice || safeNum(opt?.price, 0),
        salePrice: prev.salePrice,
      }));
     
      let detail = productCache[id];
      if (!detail) {
        detail = await fetchItemDetail(id, opt?.label, opt?.price);
        setProductCache((prev) => ({ ...prev, [id]: detail! }));
      }
      if (!detail.units?.length) {
        await ensureUnitsLoaded(id);
        detail = productCache[id];
      }
      const u = detail?.units?.[0];
      setTempItem((prev) => ({
        ...prev,
        item: id,
        itemName: detail?.label || opt?.label || prev.itemName || "",
        uomId: u?.id ?? null,
        uom: u?.name ?? prev.uom ?? "",
        unitPrice: u ? (u.nprice) : (prev.unitPrice || detail?.price || 0),
        salePrice: u ? (u.sprice) : (prev.salePrice || detail?.sprice || 0),
      }));
    } catch {
      setTempItem((prev) => ({
        ...prev,
        item: id,
        itemName: opt?.label ?? prev.itemName ?? "",
        uomId: null,
        uom: prev.uom || (uomFallback[0]?.label ?? "ea"),
        unitPrice: prev.unitPrice || safeNum(opt?.price, 0),
        salePrice: prev.salePrice,
      }));
    }
  }
 
  function handleUomSelect(unitId: string) {
    const detail = productCache[tempItem.item];
    const u = detail?.units?.find((x) => String(x.id) === unitId);
    setTempItem((prev) => ({
      ...prev,
      uomId: u?.id ?? null,
      uom: u?.name ?? prev.uom,
      unitPrice: u ? (u.nprice || prev.unitPrice) : prev.unitPrice,
      salePrice: u ? (u.sprice || prev.salePrice) : prev.salePrice,
    }));
  }
 
  const handleAddNewItem = () => {
    setTempItem({ ...initialTempItemState, id: Date.now().toString() });
    setSelectedItemId(null);
    setShowItemSelector(true);
  };
 
  const handleItemClick = (item: PurchaseItem, e: React.MouseEvent) => {
    e.stopPropagation();
    setTempItem({ ...item });
    setSelectedItemId(item.id);
    setShowItemSelector(true);
    if (item.item) ensureUnitsLoaded(item.item);
  };
 
  const handleUpdateItem = () => {
    if (!tempItem.item) {
      alert("Please select an item.");
      return;
    }
    const netPrice = tempItem.unitPrice - (tempItem.unitPrice * tempItem.discount) / 100;
    const subTotal = netPrice * tempItem.quantity;
    const finalItem: PurchaseItem = { ...tempItem, netPrice, subTotal };
    if (selectedItemId) {
      setItems((prev) => prev.map((it) => (it.id === selectedItemId ? finalItem : it)));
    } else {
      setItems((prev) => [...prev, finalItem]);
    }
    resetItemSelector();
  };
 
  const resetItemSelector = () => {
    setShowItemSelector(false);
    setSelectedItemId(null);
    setTempItem(initialTempItemState);
  };
 
  const removeItem = (id: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setItems((prev) => prev.filter((item) => item.id !== id));
    if (selectedItemId === id) resetItemSelector();
  };
 
  const totals = items.reduce(
    (acc, item) => ({
      totalItems: acc.totalItems + 1,
      totalQuantities: acc.totalQuantities + item.quantity,
      totalUnitAmount: acc.totalUnitAmount + item.unitPrice * item.quantity,
      totalItemDiscount: acc.totalItemDiscount + (item.unitPrice * item.quantity * item.discount) / 100,
      total: acc.total + item.subTotal,
    }),
    { totalItems: 0, totalQuantities: 0, totalUnitAmount: 0, totalItemDiscount: 0, total: 0 }
  );
 
  const subTotalAfterItemDiscounts = totals.total;
  const netTotal = subTotalAfterItemDiscounts - purchaseDiscount;
  const balanceDue = netTotal - paidAmount;
 
  const printComponentRef = useRef<HTMLDivElement>(null);
  const handlePrint = useReactToPrint({
    contentRef: printComponentRef,
    documentTitle: `PURCHASE-ORDER-${orderNumber}`,
  });
 
  const preparePrintData = () => ({
    company: {
      name: "GREEN PHARMACY & SURGICAL",
      address1: "Main Bazar Thana Road Near",
      address2: 'Category "D" Hospital Wari,',
      address3: "Distt: Dir Upper",
      mob1: "Faheem 03108839388",
      mob2: "Taj Ali 03028825984",
    },
    vendor: {
      name: selectedVendor?.name ?? "N/A",
      mob: selectedVendor?.mobile ?? "N/A",
      address: selectedVendor?.address ?? "N/A",
    },
    purchaseOrder: {
      region: "1",
      number: orderNumber,
      date: (date ? new Date(date) : new Date()).toLocaleString("en-GB", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      }),
    },
    items: items.map((item) => ({
      ...item,
      name: item.itemName || resolveItemName(item.item) || "N/A",
    })),
    totals: {
      totalQuantities: totals.totalQuantities,
      subTotal: totals.total,
      purchaseOrderDiscount: purchaseDiscount,
      netTotal: netTotal,
      paidAmount: paidAmount,
    },
  });
 
  const buildPurchaseOrderPayload = () => {
    const now = new Date();
    const po_datetime_hidden = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")} ${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}:${String(now.getSeconds()).padStart(2, "0")}`;
    const trans = items.map((it) => {
      const detail = productCache[it.item];
      const unit = detail?.units?.find((u) => u.id === it.uomId);
      return {
        item_id: Number(it.item) || 0,
        item_name: it.itemName || detail?.label || it.item,
        item_quantity: it.quantity,
        conv_from: unit?.conv_from ?? 1,
        unit_id: unit?.id ?? 0,
        unit_name: unit?.name ?? it.uom,
        unit_price: it.unitPrice,
        sale_price: unit?.sprice ?? detail?.sprice ?? it.salePrice,
        net_price: it.netPrice,
        sub_total: it.subTotal,
        bonus_quantity: 0,
        ware_id: 1,
        type: 1,
        normal_price: unit?.nprice ?? detail?.price ?? it.unitPrice,
      };
    });
    const po_date = date ? isoToDDMMYYYY(date) : todayDDMMYYYY();
    const po_due_date = dueDate ? isoToDDMMYYYY(dueDate) : todayDDMMYYYY();
    const data = {
      po_hidden_id: purchaseOrderId,
      po_type: "0",
      vendor_id: selectedVendor?.id ?? 0,
      vendor_contact: selectedVendor?.name ?? "N/A",
      vendor_mobile: selectedVendor?.mobile ?? "",
      po_datetime_hidden,
      po_date,
      po_due_date,
      po_order_status: 2,
      po_status_val: 2,
      po_total: totals.total,
      po_discount: totals.totalItemDiscount,
      po_discount_purchase_order: purchaseDiscount,
      po_paid: paidAmount,
      po_payment_id: 1,
      po_remarks: "",
      po_allow_print: 1,
      po_allow_email: 0,
      prev_total_balance: 0,
      order_no_ui: orderNumber,
    };
    return { save_new: purchaseOrderId === "0" ? 1 : 0, data, trans };
  };
 
  useEffect(() => {
    if (items.length === 0) {
      setStatus("open");
      return;
    }
    if (paidAmount === 0 && netTotal > 0) setStatus("unpaid");
    else if (paidAmount > 0 && paidAmount < netTotal) setStatus("partial");
    else if (paidAmount >= netTotal && netTotal > 0) setStatus("paid");
    else setStatus("open");
  }, [paidAmount, netTotal, items.length]);
 
  const handleSave = async () => {
    try {
      if (items.length === 0) {
        alert("Please add at least one item before saving.");
        return;
      }
      setIsSaving(true);
      const payload = buildPurchaseOrderPayload();
      const res = await savePurchaseOrder(payload);
      if (typeof res.purchase_order_id === "number") {
        setPurchaseOrderId(String(res.purchase_order_id));
      }
      if (typeof res.po_no === "number") {
        const padded = String(res.po_no).padStart(5, "0");
        setOrderNumber(`PO-${padded}`);
      }
      if (paidAmount === 0 && netTotal > 0) setStatus("unpaid");
      else if (paidAmount > 0 && paidAmount < netTotal) setStatus("partial");
      else if (paidAmount >= netTotal && netTotal > 0) setStatus("paid");
      else setStatus("open");
      // alert();
      toast.success(res.msg || "Saved successfully.");
    } catch (err: any) {
      console.error(err);
      alert(err?.message || "Save failed");
    } finally {
      setIsSaving(false);
    }
  };
 
  let badgeLabel = "OPEN";
  let badgeClass = "text-[11px] px-3 py-1.5 font-bold border uppercase tracking-[0.18em] opacity-90";
  if (status === "unpaid") {
    badgeLabel = "UNPAID";
    badgeClass += " bg-red-100 text-red-800 border-red-300";
  } else if (status === "partial") {
    badgeLabel = "PARTIAL PAID";
    badgeClass += " bg-yellow-100 text-yellow-800 border-yellow-300";
  } else if (status === "paid") {
    badgeLabel = "PAID";
    badgeClass += " bg-green-100 text-green-800 border-green-300";
  } else {
    badgeLabel = "OPEN";
    badgeClass += " bg-gray-100 text-gray-800 border-gray-300";
  }
 
  const currentUnits = tempItem.item ? (productCache[tempItem.item]?.units ?? []) : [];
 
  useEffect(() => {
    if (!loadedPurchaseOrder) return;
    setPurchaseOrderId(loadedPurchaseOrder.purchaseOrderId);
    setOrderNumber(loadedPurchaseOrder.orderNumber);
    setDate(loadedPurchaseOrder.dateISO || isoToday());
    setDueDate(loadedPurchaseOrder.dueDateISO || loadedPurchaseOrder.dateISO || isoToday());
    setVendorId(loadedPurchaseOrder.vendorId || "0");
    setPurchaseDiscount(loadedPurchaseOrder.purchaseDiscount || 0);
    setPaidAmount(loadedPurchaseOrder.paidAmount || 0);
    setItems(loadedPurchaseOrder.items || []);
    setShowItemSelector(false);
    setSelectedItemId(null);
  }, [loadedPurchaseOrder, setOrderNumber]);
 
  return (
    <div className="flex h-full flex-col overflow-hidden bg-[#e9f1f7]">
      <div className={`${qbWindowClass} flex-shrink-0`}>
        <div className={`px-3 py-2 ${qbHeaderClass}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#31597b]">Purchasing</p>
                <h1 className="text-base font-semibold text-[#1f3f5b]">Purchase Order</h1>
              </div>
              <div className="flex flex-wrap items-center gap-1">
                <Button
                  size="sm"
                  variant="outline"
                  className={`h-7 px-2 text-[11px] ${qbButtonClass}`}
                  onClick={() => {
                    setItems([]);
                    setPurchaseDiscount(0);
                    setPaidAmount(0);
                    setOrderNumber("PO-NEW");
                    setPurchaseOrderId("0");
                  }}
                >
                  <FileText className="w-3 h-3 mr-1" />
                  New
                </Button>
                <Button size="sm" variant="outline" className={`h-7 px-2 text-[11px] ${qbButtonClass}`} onClick={handleSave} disabled={isSaving}>
                  {isSaving ? (
                    <>
                      <Loader2 className="w-3 h-3 mr-1 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <SaveIcon className="w-3 h-3 mr-1" />
                      {purchaseOrderId === "0" ? "Save" : "Update"}
                    </>
                  )}
                </Button>
                <Button size="sm" variant="outline" className={`h-7 px-2 text-[11px] ${qbButtonClass}`} onClick={handlePrint} disabled={isSaving}>
                  <Printer className="w-3 h-3 mr-1" />
                  Print
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className={`h-7 px-2 text-[11px] text-red-600 ${qbButtonClass}`}
                  onClick={() => {
                    if (confirm("Delete current items?")) setItems([]);
                  }}
                >
                  <Trash2 className="w-3 h-3 mr-1" />
                  Delete
                </Button>
                <Button size="sm" variant="destructive" className="h-7 px-2 text-[11px]" onClick={onClose} title="Close">
                  <XIcon className="w-3 h-3 mr-1" />
                  Close
                </Button>
              </div>
            </div>
            <div className="hidden lg:flex items-center space-x-1">
              <Button size="sm" variant="outline" className={`h-7 px-2 text-[11px] ${qbButtonClass}`}>
                <ChevronLeft className="w-3 h-3 mr-1" />
                Previous
              </Button>
              <Button size="sm" variant="outline" className={`h-7 px-2 text-[11px] ${qbButtonClass}`}>
                Next
                <ChevronRight className="w-3 h-3 ml-1" />
              </Button>
            </div>
          </div>
        </div>
      </div>
      <div className="flex-1 overflow-hidden pt-2">
        <Card className={`${qbWindowClass} flex h-full flex-col overflow-hidden border-0 py-0 gap-0`}>
          <div className="flex-shrink-0 border-b border-[#aac0d1] bg-[#eef5fb] px-2 py-2">
            <div className="grid grid-cols-2 gap-x-2 gap-y-1 lg:grid-cols-12">
              <div className="col-span-1 space-y-1 lg:col-span-4">
                <div>
                  <label className="block text-xs font-medium mb-1">Vendor</label>
                  <SearchableSelect
                    value={vendorId}
                    onValueChange={setVendorId}
                    options={[{ value: "0", label: "Select Vendor" }, ...vendorsOptions.filter(o => o.value !== "0")]}
                    placeholder="Pick a vendor..."
                  />
                </div>
              </div>
              <div className="hidden items-center justify-center lg:col-span-4 lg:flex">
                <Badge
                  variant="secondary"
                  className={badgeClass}
                >
                  {badgeLabel}
                </Badge>
              </div>
              <div className="col-span-1 space-y-1 lg:col-span-4">
                <div>
                  <div className="flex rounded-sm">
                    <span className="inline-flex min-w-fit items-center rounded-s-sm border border-e-0 border-[#8eaac2] bg-[#edf3f8] px-2 text-xs text-[#45617a]">
                      Order #
                    </span>
                    <Input
                      value={orderNumber}
                      onChange={(e) => setOrderNumber(e.target.value)}
                      className={`${qbInputClass} rounded-none border-[#8eaac2] pe-4`}
                    />
                  </div>
                </div>
                <div>
                  <div className="flex rounded-sm">
                    <span className="inline-flex min-w-fit items-center rounded-s-sm border border-e-0 border-[#8eaac2] bg-[#edf3f8] px-2 text-xs text-[#45617a]">
                      Date
                    </span>
                    <Input
                      type="date"
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      className={`${qbInputClass} rounded-none border-[#8eaac2] pe-4`}
                    />
                  </div>
                </div>
                <div>
                  <div className="flex rounded-sm">
                    <span className="inline-flex min-w-fit items-center rounded-s-sm border border-e-0 border-[#8eaac2] bg-[#edf3f8] px-2 text-xs text-[#45617a]">
                      Due Date
                    </span>
                    <Input
                      type="date"
                      value={dueDate}
                      onChange={(e) => setDueDate(e.target.value)}
                      className={`${qbInputClass} rounded-none border-[#8eaac2] pe-4`}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
         
          <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
            <div className="hidden border-b border-[#aac0d1] md:block">
              <div className="overflow-x-auto">
                <div className="min-w-[700px] flex-shrink-0 bg-[linear-gradient(180deg,#edf5fb_0%,#d8e7f3_100%)]">
                  <div className="grid grid-cols-12 gap-2 px-2 py-1.5 text-[11px] font-semibold text-[#45617a]">
                    <div className="col-span-3">Item</div>
                    <div className="col-span-1 text-center">Qty</div>
                    <div className="col-span-2 text-center">UOM</div>
                    <div className="col-span-1 text-right">Unit Price</div>
                    <div className="col-span-1 text-right">Sale Price</div>
                    <div className="col-span-1 text-right">Disc %</div>
                    <div className="col-span-2 text-right">Net Price</div>
                    <div className="col-span-1 text-right">Sub-Total</div>
                  </div>
                </div>
              </div>
            </div>
            <div
              className="relative flex-1 overflow-y-auto bg-[#f5f8fb] md:bg-white"
              onClick={!showItemSelector ? handleAddNewItem : undefined}
            >
              {showItemSelector && (
                <div className="border-b border-[#aac0d1] bg-[#eef5fb] px-2 py-2">
                  <div className="mb-2 grid grid-cols-4 items-start gap-1.5 md:grid-cols-12">
                    <div className="col-span-4 md:col-span-3">
                      <label className="block text-xs mb-1">Item</label>
                      <AsyncItemSelect value={tempItem.item} onValueChange={handleItemSelect} />
                    </div>
                    <div className="col-span-2 md:col-span-1">
                      <label className="block text-xs mb-1">Qty</label>
                      <Input
                        type="number"
                        value={tempItem.quantity}
                        onChange={(e) =>
                          setTempItem((prev) => ({
                            ...prev,
                            quantity: Math.max(0, parseFloat(e.target.value) || 1),
                          }))
                        }
                        className={`${qbInputClass} text-center`}
                      />
                    </div>
                    <div className="col-span-2 md:col-span-2">
                      <label className="block text-xs mb-1">UOM</label>
                      {tempItem.item && unitsLoading && !currentUnits.length ? (
                          <Button variant="outline" className={`w-full justify-center ${qbInputClass}`} disabled>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Loading units...
                        </Button>
                      ) : tempItem.item && currentUnits.length ? (
                        <SearchableSelect
                          value={tempItem.uomId ? String(tempItem.uomId) : ""}
                          onValueChange={handleUomSelect}
                          options={currentUnits.map((u) => ({
                            value: String(u.id),
                            label: u.name || `UOM#${u.id}`,
                          }))}
                          placeholder="Select UOM..."
                        />
                      ) : (
                        <SearchableSelect
                          value={tempItem.uom || uomFallback[0].value}
                          onValueChange={(v) => setTempItem((p) => ({ ...p, uom: v, uomId: null }))}
                          options={uomFallback}
                        />
                      )}
                    </div>
                    <div className="col-span-2 md:col-span-1">
                      <label className="block text-xs mb-1">Unit Price</label>
                      <Input
                        type="number"
                        value={tempItem.unitPrice}
                        onChange={(e) =>
                          setTempItem((prev) => ({
                            ...prev,
                            unitPrice: Math.max(0, parseFloat(e.target.value) || 0),
                          }))
                        }
                        className={`${qbInputClass} text-right`}
                        step="0.01"
                      />
                    </div>
                    <div className="col-span-2 md:col-span-1">
                      <label className="block text-xs mb-1">Sale Price</label>
                      <Input
                        type="number"
                        value={tempItem.salePrice}
                        onChange={(e) =>
                          setTempItem((prev) => ({
                            ...prev,
                            salePrice: Math.max(0, parseFloat(e.target.value) || 0),
                          }))
                        }
                        className={`${qbInputClass} text-right`}
                        step="0.01"
                      />
                    </div>
                    <div className="col-span-2 md:col-span-1">
                      <label className="block text-xs mb-1">Discount</label>
                      <Input
                        type="number"
                        value={tempItem.discount}
                        onChange={(e) =>
                          setTempItem((prev) => ({
                            ...prev,
                            discount: Math.max(0, parseFloat(e.target.value) || 0),
                          }))
                        }
                        className={`${qbInputClass} text-right`}
                        step="0.01"
                      />
                    </div>
                    <div className="col-span-2 md:col-span-2">
                      <label className="block text-xs mb-1">Net Price</label>
                      <div className="flex h-7 items-center justify-end rounded-sm border border-[#8eaac2] bg-white px-2 text-right text-xs font-medium text-[#1f3f5b]">
                        {formatCurrency(
                          tempItem.unitPrice - (tempItem.unitPrice * tempItem.discount) / 100
                        )}
                      </div>
                    </div>
                    <div className="col-span-2 md:col-span-1">
                      <label className="block text-xs mb-1">Sub-Total</label>
                      <div className="flex h-7 items-center justify-end rounded-sm border border-[#8eaac2] bg-white px-2 text-right text-xs font-bold text-[#1f3f5b]">
                        {formatCurrency(
                          (tempItem.unitPrice - (tempItem.unitPrice * tempItem.discount) / 100) *
                            tempItem.quantity
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex space-x-2">
                    <Button size="sm" onClick={handleUpdateItem} className="h-7 px-2.5 text-[11px] bg-blue-600 hover:bg-blue-700">
                      {selectedItemId ? "Update" : "Add"}
                    </Button>
                    <Button size="sm" variant="outline" onClick={resetItemSelector} className={`h-7 px-2.5 text-[11px] ${qbButtonClass}`}>
                      Cancel
                    </Button>
                  </div>
                </div>
              )}
             
              <div className="md:overflow-x-auto">
                <div className="p-1 md:min-w-[700px] md:p-0">
                  {items.length === 0 && !showItemSelector ? (
                    <div
                      className="flex h-20 cursor-pointer flex-col items-center justify-center text-sm text-gray-500"
                      onClick={handleAddNewItem}
                    >
                      <span>No items added.</span>
                      <span className="flex items-center mt-1 text-blue-600 font-semibold">
                        <Plus className="w-4 h-4 mr-1" />
                        Add Item
                      </span>
                    </div>
                  ) : (
                    items.map((item) => (
                      <React.Fragment key={item.id}>
                        <div className="block md:hidden">
                          <PurchaseItemCard
                            item={item}
                            onEdit={handleItemClick}
                            onRemove={removeItem}
                            resolveName={resolveItemName}
                          />
                        </div>
                        <div
                          className="hidden cursor-pointer grid-cols-12 gap-2 border-b border-[#d6e2ec] px-2 py-1 md:grid items-center hover:bg-[#eef5fb]"
                          onClick={(e) => handleItemClick(item, e)}
                        >
                          <div className="col-span-3 text-xs font-medium text-gray-800 flex items-center gap-1">
                            <TooltipProvider>
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <span>
                                    <Star className="w-4 h-4 text-yellow-400 mr-1" />
                                  </span>
                                </TooltipTrigger>
                                <TooltipContent side="top">
                                  <div className="text-xs">
                                    <div>
                                      <b>Price:</b>{" "}
                                      {formatCurrency(
                                        (productCache[item.item]?.sprice ??
                                          productCache[item.item]?.price ??
                                          item.unitPrice) || 0
                                      )}
                                    </div>
                                    <div>
                                      <b>Cost:</b>{" "}
                                      {formatCurrency(
                                        productCache[item.item]?.nprice ?? 0
                                      )}
                                    </div>
                                    <div>
                                      <b>Qty On Hand:</b>{" "}
                                      {productCache[item.item]?.qtyOnHand ?? "?"}
                                    </div>
                                  </div>
                                </TooltipContent>
                              </Tooltip>
                            </TooltipProvider>
                            {item.itemName || resolveItemName(item.item) || "N/A"}
                          </div>
                          <div className="col-span-1 text-center text-xs">{item.quantity}</div>
                          <div className="col-span-2 text-center text-xs">{item.uom}</div>
                          <div className="col-span-1 text-right text-xs">{formatCurrency(item.unitPrice)}</div>
                          <div className="col-span-1 text-right text-xs">{formatCurrency(item.salePrice)}</div>
                          <div className="col-span-1 text-right text-xs">{item.discount.toFixed(2)}%</div>
                          <div className="col-span-2 text-right text-xs">{formatCurrency(item.netPrice)}</div>
                          <div className="col-span-1 flex justify-end items-center text-right text-xs font-semibold">
                            <span>{formatCurrency(item.subTotal)}</span>
                            <Button size="icon" variant="ghost" className="ml-1 h-5 w-5" onClick={(e) => removeItem(item.id, e)}>
                              <XIcon className="w-3 h-3 text-red-500" />
                            </Button>
                          </div>
                        </div>
                      </React.Fragment>
                    ))
                  )}
                </div>
              </div>
             
              {!showItemSelector && (
                <Button
                  size="icon"
                  className="absolute bottom-3 right-3 h-10 w-10 rounded-full bg-blue-600 text-white shadow-lg hover:bg-blue-700 md:hidden"
                  onClick={handleAddNewItem}
                  aria-label="Add new item"
                >
                  <Plus className="h-6 w-6" />
                </Button>
              )}
            </div>
          </div>
         
          <div className="flex-shrink-0 border-t border-[#aac0d1] bg-[#eef5fb] px-2 py-2">
            <div className="grid grid-cols-1 gap-2 lg:grid-cols-12">
              <div className="hidden lg:block lg:col-span-8">
                <label htmlFor="notes" className="block text-xs font-medium mb-1">Notes / Terms</label>
                <textarea id="notes" placeholder="Additional notes..." className="h-24 w-full resize-none rounded-sm border border-[#8eaac2] p-2 text-xs text-[#1f3f5b]" />
              </div>
              <div className="col-span-full lg:col-span-4">
                <Card className="gap-0 border-[#8eaac2] py-0 shadow-none">
                  <CardContent className="p-2">
                    <div className="space-y-0.5 text-xs">
                      <div className="flex justify-between"><span>Total Items</span><span>{totals.totalItems}</span></div>
                      <div className="flex justify-between"><span>Total Quantities</span><span>{totals.totalQuantities.toFixed(2)}</span></div>
                      <div className="flex justify-between"><span>Gross Amount</span><span>{formatCurrency(totals.totalUnitAmount)}</span></div>
                      <div className="flex justify-between text-red-600"><span>Item Discounts</span><span>- {formatCurrency(totals.totalItemDiscount)}</span></div>
                      <div className="mx-[-4px] flex cursor-pointer justify-between rounded px-1 py-0.5 text-red-600 hover:bg-gray-100" onClick={() => setIsDiscountModalOpen(true)}>
                        <span>Discount</span><span>- {formatCurrency(purchaseDiscount)}</span>
                      </div>
                      <Separator />
                      <div className="flex justify-between font-bold text-sm"><span>Net Total</span><span>{formatCurrency(netTotal)}</span></div>
                      <div className="flex justify-between items-center">
                        <span>Paid</span>
                        <Input
                          type="number"
                          value={paidAmount}
                          onChange={(e) => setPaidAmount(Math.max(0, Math.min(netTotal, parseFloat(e.target.value) || 0)))}
                          className={`${qbInputClass} w-20 text-right`}
                          placeholder="0.00"
                        />
                      </div>
                      <div className="flex justify-between text-sm font-bold text-blue-700">
                        <span>Balance Due</span><span>{formatCurrency(balanceDue)}</span>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          </div>
        </Card>
      </div>
      <DiscountModal
        isOpen={isDiscountModalOpen}
        onClose={() => setIsDiscountModalOpen(false)}
        totalAmount={subTotalAfterItemDiscounts}
        currentDiscount={purchaseDiscount}
        onApplyDiscount={setPurchaseDiscount}
      />
      <div style={{ position: "absolute", left: "-9999px" }}>
        <PrintablePurchaseOrder ref={printComponentRef} purchaseOrderData={preparePrintData()} />
      </div>
    </div>
  );
}
/* =========================
   Page layout (bootstrap data)
   ========================= */
export default function PurchaseOrderPageLayout() {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [purchaseOrderItems, setPurchaseOrderItems] = useState<PurchaseItem[]>([]);
  const [vendorsOptions, setVendorsOptions] = useState<SelectOption[]>([{ value: "0", label: "Select Vendor" }]);
  const [vendorsById, setVendorsById] = useState<Record<string, Vendor>>({
    "0": { id: 0, name: "Select Vendor", mobile: "", address: "" },
  });
  const [loadingVendors, setLoadingVendors] = useState(false);
  const [vendorsError, setVendorsError] = useState<string | null>(null);
  const [orderNumber, setOrderNumber] = useState<string>("PO-00001");
  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrderSummary[]>([]);
  const [loadedPurchaseOrder, setLoadedPurchaseOrder] = useState<LoadedPurchaseOrder | null>(null);
  const [isLoadingPurchaseOrder, setIsLoadingPurchaseOrder] = useState(false);
  const router = useRouter();
 
  useEffect(() => {
    const loadAll = async () => {
      try {
        setLoadingVendors(true);
        setVendorsError(null);
        const [list, allPurchaseOrders] = await Promise.all([
          fetchVendors(),
          fetchAllPurchaseOrders(),
        ]);
        const options: SelectOption[] = [{ value: "0", label: "Select Vendor" }].concat(
          list.map((c) => ({ value: String(c.id), label: c.name }))
        );
        const map: Record<string, Vendor> = { "0": { id: 0, name: "Select Vendor", mobile: "", address: "" } };
        list.forEach((c) => (map[String(c.id)] = c));
        setVendorsOptions(options);
        setVendorsById(map);
        setPurchaseOrders(allPurchaseOrders);
        const count = await fetchPurchaseOrderCount();
        const nextOrderNum = count + 1;
        const padded = String(nextOrderNum).padStart(5, "0");
        setOrderNumber(`PO-${padded}`);
      } catch (e: any) {
        setVendorsError(e?.message || "Failed to load vendors");
      } finally {
        setLoadingVendors(false);
      }
    };
    loadAll();
  }, []);
 
  const handlePurchaseOrderSelect = async (id: number) => {
    try {
      setIsLoadingPurchaseOrder(true);
      const detail = await fetchPurchaseOrderDetail(id);
      setLoadedPurchaseOrder(detail);
    } catch (e: any) {
      alert(e?.message || "Failed to load purchase order detail");
    } finally {
      setIsLoadingPurchaseOrder(false);
    }
  };
 
  const handleClose = () => {
    if (purchaseOrderItems.length > 0) {
      if (!window.confirm("Purchase order has items. Are you sure you want to close?")) return;
    }
    router.push("/");
  };
 
  return (
    <DefaultLayout>
      <div className="flex h-[calc(100vh-88px)] overflow-hidden bg-[#dfe9f3] p-3">
        <SearchSidebar
          isOpen={isSidebarOpen}
          onToggle={() => setIsSidebarOpen(!isSidebarOpen)}
          vendorsOptions={vendorsOptions}
          purchaseOrders={purchaseOrders}
          onPurchaseOrderSelect={handlePurchaseOrderSelect}
        />
        <main className="ml-3 flex-1 overflow-hidden">
          {loadingVendors ? (
            <div className="flex h-full items-center justify-center text-sm text-gray-600">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Loading vendors...
            </div>
          ) : vendorsError ? (
            <div className="p-4 text-sm text-red-600">Vendors error: {vendorsError}</div>
          ) : isLoadingPurchaseOrder ? (
            <div className="flex h-full items-center justify-center text-sm text-gray-600">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Loading purchase order...
            </div>
          ) : (
            <PurchaseOrder
              vendorsOptions={vendorsOptions}
              vendorsById={vendorsById}
              orderNumber={orderNumber}
              setOrderNumber={setOrderNumber}
              onItemsChange={setPurchaseOrderItems}
              onClose={handleClose}
              loadedPurchaseOrder={loadedPurchaseOrder}
            />
          )}
        </main>
      </div>
    </DefaultLayout>
  );
}
