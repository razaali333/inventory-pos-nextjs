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
  RotateCcw,
  AlertCircle,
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
interface ReturnItem {
  id: string;
  item: string;
  itemName?: string;
  quantity: number; // negative for returns
  uom: string;
  uomId?: number | null;
  unitPrice: number;
  salePrice: number;
  discount: number;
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
  sprice: number;
  nprice: number;
  qtyOnHand: number;
  units: UnitOption[];
  unitsLoaded?: boolean;
};

type PurchaseReturnSummary = {
  id: number;
  order_no: string;
  vendor: string;
  date: string;
};

type LoadedPurchaseReturn = {
  purchaseReturnId: string;
  returnNumber: string;
  dateISO: string;
  vendorId: string;
  returnDiscount: number;
  refundAmount: number;
  items: ReturnItem[];
};

type PurchaseReturnPrintItem = {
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

type PurchaseReturnPrintData = {
  company: { name: string; address1: string; address2: string; address3: string; mob1: string; mob2: string };
  vendor: { name: string; mob: string; address: string };
  purchaseReturn: { region: string; number: string; date: string };
  items: PurchaseReturnPrintItem[];
  totals: { totalQuantities: number; subTotal: number; returnDiscount: number; netTotal: number; refundAmount: number };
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
   Printable Purchase Return
   ========================= */
const DottedSummaryRow = ({ label, value }: { label: string; value: string }) => (
  <div className="flex justify-between items-end">
    <span className="font-bold">{label}</span>
    <span className="flex-1 border-b border-dotted border-black mx-2 mb-1"></span>
    <span className="text-right">{value}</span>
  </div>
);

const PrintablePurchaseReturn = React.forwardRef<HTMLDivElement, { purchaseReturnData: PurchaseReturnPrintData | null | undefined }>(
  ({ purchaseReturnData }, ref) => {
    const defaultData: PurchaseReturnPrintData = {
      company: {
        name: "GREEN PHARMACY & SURGICAL",
        address1: "Main Bazar Thana Road Near",
        address2: 'Category "D" Hospital Wari,',
        address3: "Distt: Dir Upper",
        mob1: "Faheem 03108839388",
        mob2: "Taj Ali 03028825984",
      },
      vendor: { name: "N/A", mob: "N/A", address: "N/A" },
      purchaseReturn: {
        region: "N/A",
        number: "N/A",
        date: "",
      },
      items: [],
      totals: {
        totalQuantities: 0,
        subTotal: 0,
        returnDiscount: 0,
        netTotal: 0,
        refundAmount: 0,
      },
    };

    const data = purchaseReturnData || defaultData;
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
              <span className="font-bold">Return Date:</span>{" "}
              <span suppressHydrationWarning>{data.purchaseReturn.date}</span>
            </p>
            <p>
              <span className="font-bold">Printed Date:</span>{" "}
              <span suppressHydrationWarning>{printedAt}</span>
            </p>
          </div>
          <div className="col-span-1 text-left">
            <h2 className="font-bold text-lg text-right text-red-600">PURCHASE RETURN</h2>
            <p><span className="font-bold">Region:</span> {data.purchaseReturn.region}</p>
            <p><span className="font-bold">Return#:</span> {data.purchaseReturn.number}</p>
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
            <div className="w-[6%] text-right">Disc</div>
            <div className="w-[10%] text-right">Net</div>
            <div className="w-[8%] text-right">Amount</div>
          </div>
          {data.items.length > 0 ? (
            data.items.map((item, index: number) => (
              <div key={item.id} className="flex border-b border-dotted border-black py-1">
                <div className="w-[5%]">{index + 1}</div>
                <div className="w-[35%] uppercase">{item.name}</div>
                <div className="w-[8%] text-center text-red-600">{Math.abs(item.quantity)}</div>
                <div className="w-[8%] text-center">{item.uom}</div>
                <div className="w-[10%] text-right">{item.unitPrice.toFixed(2)}</div>
                <div className="w-[10%] text-right">{item.salePrice.toFixed(2)}</div>
                <div className="w-[6%] text-right">{item.discount > 0 ? `${item.discount.toFixed(0)}%` : "0%"}</div>
                <div className="w-[10%] text-right">{item.netPrice.toFixed(2)}</div>
                <div className="w-[8%] text-right">{item.subTotal.toFixed(2)}</div>
              </div>
            ))
          ) : (
            <div className="flex border-b border-dotted border-black py-1">
              <div className="w-full text-center">No items returned</div>
            </div>
          )}
        </div>

        <div className="flex border-b-2 border-dotted border-black font-bold mt-1">
          <div className="w-[35%] pl-1">Total:</div>
          <div className="w-[8%] text-center text-red-600">{Math.abs(data.totals.totalQuantities)}</div>
          <div className="flex-1"></div>
          <div className="w-[10%] text-right">{Math.abs(data.totals.subTotal).toFixed(2)}</div>
        </div>

        <div className="flex justify-end mt-2">
          <div className="w-48">
            <DottedSummaryRow label="Disc:" value={`${data.totals.returnDiscount.toFixed(2)} Rs.`} />
            <DottedSummaryRow label="Total:" value={`${Math.abs(data.totals.netTotal).toFixed(2)} Rs.`} />
            <DottedSummaryRow label="Refund:" value={`${data.totals.refundAmount.toFixed(2)} Rs.`} />
          </div>
        </div>

        <div className="mt-6 text-center border-t-2 border-black pt-2">
          <p className="font-bold">*** PURCHASE RETURN DOCUMENT ***</p>
          <p className="text-xs mt-1">This document confirms the return of purchased goods</p>
        </div>
      </div>
    );
  }
);
PrintablePurchaseReturn.displayName = "PrintablePurchaseReturn";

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
        <DialogHeader><DialogTitle>Return Discount</DialogTitle></DialogHeader>
        <div className="grid gap-6 py-4">
          <div className="grid grid-cols-3 items-center gap-4">
            <Label htmlFor="total" className="text-right font-bold text-lg">Total:</Label>
            <Input id="total" value={Math.abs(totalAmount).toFixed(2)} readOnly className="col-span-2" />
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
   Simple searchable select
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
   Async item search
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
  const price = sprice || (units[0]?.sprice ?? 0) || nprice || safeNum(priceHint, 0);
  return { id: Number(p?.id ?? id), label, price, units, sprice, nprice, qtyOnHand, unitsLoaded: false };
}

/* =========================
   Async item select component
   ========================= */
function AsyncItemSelect({
  value,
  onValueChange,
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
   Return Item Card (mobile)
   ========================= */
function ReturnItemCard({
  item,
  onEdit,
  onRemove,
  resolveName,
}: {
  item: ReturnItem;
  onEdit: (item: ReturnItem, e: React.MouseEvent) => void;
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
    <div className="bg-white p-3 border-2 border-red-200 rounded-lg mb-2 shadow-sm" onClick={(e) => onEdit(item, e)}>
      <div className="flex justify-between items-center pb-2 border-b">
        <div className="flex items-center gap-2">
          <RotateCcw className="h-4 w-4 text-red-600" />
          <span className="font-bold text-sm text-gray-900">{productName}</span>
        </div>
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
        <DetailRow label="Qty & UOM" value={<span className="text-red-600 font-bold">{Math.abs(item.quantity)} {item.uom}</span>} />
        <DetailRow label="Unit Price" value={formatCurrency(item.unitPrice)} />
        <DetailRow label="Sale Price" value={formatCurrency(item.salePrice)} />
        <DetailRow label="Discount" value={`${item.discount.toFixed(2)}%`} />
        <DetailRow label="Net Price" value={formatCurrency(item.netPrice)} />
      </div>
      <div className="mt-3 pt-2 border-t">
        <div className="flex justify-between items-center">
          <span className="text-sm font-semibold text-gray-700">Return Amount</span>
          <span className="text-base font-bold text-red-700">{formatCurrency(Math.abs(item.subTotal))}</span>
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
  purchaseReturns,
  onPurchaseReturnSelect,
}: {
  isOpen: boolean;
  onToggle: () => void;
  vendorsOptions: SelectOption[];
  purchaseReturns: PurchaseReturnSummary[];
  onPurchaseReturnSelect: (id: number) => void;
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
            <h2 className="text-sm font-semibold text-[#1f3f5b]">Search Returns</h2>
            <Button variant="ghost" size="icon" onClick={onToggle} className="h-7 w-7">
              <ChevronsLeft className="h-5 w-5" />
            </Button>
          </div>
          <div className="space-y-1 p-1.5">
            <div>
              <label className="text-xs font-medium">Return #</label>
              <Input className={qbInputClass} placeholder="Search..." />
            </div>
            <div>
              <label className="text-xs font-medium">Status</label>
              <Select defaultValue="all">
                <SelectTrigger className={`w-full ${qbInputClass}`}><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All</SelectItem>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="approved">Approved</SelectItem>
                  <SelectItem value="refunded">Refunded</SelectItem>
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
            <div className="col-span-1">Return #</div>
            <div className="col-span-1">Vendor</div>
            <div className="col-span-1">Date</div>
          </div>
          <div className="flex-1 overflow-y-auto">
            {purchaseReturns.map((pr) => (
              <div
                key={pr.id}
                className="grid cursor-pointer grid-cols-3 gap-2 border-b border-[#d6e2ec] p-2 text-[11px] hover:bg-[#eef5fb]"
                onClick={() => onPurchaseReturnSelect(pr.id)}
                role="button"
                tabIndex={0}
              >
                <div className="col-span-1 truncate">{pr.order_no}</div>
                <div className="col-span-1 truncate">{pr.vendor}</div>
                <div className="col-span-1 truncate">{pr.date}</div>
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

async function fetchAllPurchaseReturns(): Promise<PurchaseReturnSummary[]> {
  // This would be your actual endpoint
  const res = await fetch(`${API_BASE}/purchase_returns/all`, { cache: "no-store" });
  if (!res.ok) return []; // Return empty if endpoint doesn't exist
  const json = await res.json();
  let arr: any[] = [];
  if (Array.isArray(json)) arr = json;
  else if (json && Array.isArray(json.data)) arr = json.data;
  else if (json && Array.isArray(json.purchase_returns)) arr = json.purchase_returns;
  else if (json && Array.isArray(json.result)) arr = json.result;
  else if (json && Array.isArray(json.rows)) arr = json.rows;

  return arr.map((pr: any) => ({
    id: Number(pr.id ?? pr.return_id ?? 0),
    order_no: String(pr.order_no ?? pr.order_no ?? "").trim(),
    vendor: String(pr.vendor ?? pr.vendor_name ?? "").trim(),
    date: String(pr.date ?? pr.created_at ?? "").split("T")[0],
  }));
}

async function fetchPurchaseReturnCount(): Promise<number> {
  try {
    const res = await fetch(`${API_BASE}/purchase_returns/count`, { method: "GET", cache: "no-store" });
    if (!res.ok) return 0;
    const json = await res.json();
    if (typeof json === 'number') return json;
    if (json && typeof json.count === 'number') return json.count;
    if (json && typeof json.total === 'number') return json.total;
    return 0;
  } catch { return 0; }
}

async function savePurchaseReturn(payload: any): Promise<SaveResponse> {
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
   Main Purchase Return Component
   ========================= */
function PurchaseReturn({
  onItemsChange,
  onClose,
  vendorsOptions,
  vendorsById,
  returnNumber,
  setReturnNumber,
  loadedPurchaseReturn,
}: {
  onItemsChange?: (items: ReturnItem[]) => void;
  onClose?: () => void;
  vendorsOptions: SelectOption[];
  vendorsById: Record<string, Vendor>;
  returnNumber: string;
  setReturnNumber: React.Dispatch<React.SetStateAction<string>>;
  loadedPurchaseReturn?: LoadedPurchaseReturn | null;
}) {
  const [vendorId, setVendorId] = useState<string>("0");
  const [status, setStatus] = useState<"pending" | "approved" | "refunded">("pending");
  const [date, setDate] = useState<string>("");
  const [items, setItems] = useState<ReturnItem[]>([]);
  const [showItemSelector, setShowItemSelector] = useState(false);
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [returnDiscount, setReturnDiscount] = useState(0);
  const [isDiscountModalOpen, setIsDiscountModalOpen] = useState(false);
  const [refundAmount, setRefundAmount] = useState(0);
  const [isSaving, setIsSaving] = useState(false);
  const [purchaseReturnId, setPurchaseReturnId] = useState<string>("0");

  const [productCache, setProductCache] = useState<Record<string, CachedItemDetail>>({});
  const [unitsLoading, setUnitsLoading] = useState(false);

  const initialTempItemState: ReturnItem = {
    id: "",
    item: "",
    itemName: "",
    quantity: -1, // Negative for returns
    uom: "",
    uomId: null,
    unitPrice: 0,
    salePrice: 0,
    discount: 0,
    netPrice: 0,
    subTotal: 0,
  };
  const [tempItem, setTempItem] = useState<ReturnItem>(initialTempItemState);

  useEffect(() => {
    setDate(isoToday());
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
    setTempItem({ ...initialTempItemState, id: Date.now().toString(), quantity: -1 });
    setSelectedItemId(null);
    setShowItemSelector(true);
  };

  const handleItemClick = (item: ReturnItem, e: React.MouseEvent) => {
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
    // Ensure quantity is negative
    const quantity = -Math.abs(tempItem.quantity);
    const netPrice = tempItem.unitPrice - (tempItem.unitPrice * tempItem.discount) / 100;
    const subTotal = netPrice * quantity; // This will be negative
    const finalItem: ReturnItem = { ...tempItem, quantity, netPrice, subTotal };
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
      totalQuantities: acc.totalQuantities + item.quantity, // Will be negative
      totalUnitAmount: acc.totalUnitAmount + (item.unitPrice * item.quantity), // Negative
      totalItemDiscount: acc.totalItemDiscount + ((item.unitPrice * Math.abs(item.quantity) * item.discount) / 100),
      total: acc.total + item.subTotal, // Negative
    }),
    { totalItems: 0, totalQuantities: 0, totalUnitAmount: 0, totalItemDiscount: 0, total: 0 }
  );

  const subTotalAfterItemDiscounts = totals.total; // Negative value
  const netTotal = subTotalAfterItemDiscounts + returnDiscount; // Less negative (discount reduces return amount)
  const balanceDue = Math.abs(netTotal) - refundAmount; // Amount still to be refunded

  const printComponentRef = useRef<HTMLDivElement>(null);
  const handlePrint = useReactToPrint({
    contentRef: printComponentRef,
    documentTitle: `PURCHASE-RETURN-${returnNumber}`,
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
    purchaseReturn: {
      region: "1",
      number: returnNumber,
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
      returnDiscount: returnDiscount,
      netTotal: netTotal,
      refundAmount: refundAmount,
    },
  });

  const buildPurchaseReturnPayload = () => {
    const now = new Date();
    const po_datetime_hidden = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")} ${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}:${String(now.getSeconds()).padStart(2, "0")}`;

    const trans = items.map((it) => {
      const detail = productCache[it.item];
      const unit = detail?.units?.find((u) => u.id === it.uomId);
      return {
        item_id: Number(it.item) || 0,
        item_name: it.itemName || detail?.label || it.item,
        item_quantity: Math.abs(it.quantity), // Store as positive
        conv_from: unit?.conv_from ?? 1,
        unit_id: unit?.id ?? 0,
        unit_name: unit?.name ?? it.uom,
        ware_id: 1,
        unit_price: it.unitPrice,
        net_price: it.netPrice,
        sale_price: unit?.sprice ?? detail?.sprice ?? it.salePrice,
        sub_total: Math.abs(it.subTotal),
        bonus_quantity: 0,
        normal_price: unit?.nprice ?? detail?.price ?? it.unitPrice,
      };
    });

    const po_date = date ? isoToDDMMYYYY(date) : todayDDMMYYYY();
    const po_due_date = date ? isoToDDMMYYYY(date) : todayDDMMYYYY(); // Same as return date

    const data = {
      po_hidden_id: purchaseReturnId === "0" ? 0 : Number(purchaseReturnId),
      po_type: 1, // Type 2 for returns (vs "0" for purchases)
      vendor_id: selectedVendor?.id ?? 0,
      vendor_contact: selectedVendor?.name ?? "N/A",
      vendor_mobile: selectedVendor?.mobile ?? "",
      po_datetime_hidden,
      po_date,
      po_due_date,
      po_order_status: 2,
      po_status_val: status === "refunded" ? 2 : 1, // 1=pending, 2=completed
      po_total: Math.abs(totals.total),
      po_discount: totals.totalItemDiscount,
      po_discount_purchase_order: returnDiscount,
      po_paid: refundAmount,
      po_payment_id: 1,
      po_remarks: "",
      po_allow_print: 1,
      po_allow_email: 0,
      prev_total_balance: 0,
      order_no_ui: returnNumber,
    };

    return { data, trans };
  };

  useEffect(() => {
    if (items.length === 0) {
      setStatus("pending");
      return;
    }
    const returnAmount = Math.abs(netTotal);
    if (refundAmount === 0 && returnAmount > 0) setStatus("pending");
    else if (refundAmount > 0 && refundAmount < returnAmount) setStatus("approved");
    else if (refundAmount >= returnAmount && returnAmount > 0) setStatus("refunded");
    else setStatus("pending");
  }, [refundAmount, netTotal, items.length]);

  const handleSave = async () => {
    try {
      if (items.length === 0) {
        alert("Please add at least one item before saving.");
        return;
      }
      setIsSaving(true);
      const payload = buildPurchaseReturnPayload();
      const res = await savePurchaseReturn(payload);
      
      // Update purchase return ID from response
      if (typeof res.obj_id === "number") {
        setPurchaseReturnId(String(res.obj_id));
      } else if (typeof res.purchase_order_id === "number") {
        setPurchaseReturnId(String(res.purchase_order_id));
      }
      
      // Update return number from response
      if (typeof res.po_no === "number") {
        const padded = String(res.po_no).padStart(5, "0");
        setReturnNumber(`PR-${padded}`);
      }
      
      // Update status based on payment
      if (refundAmount === 0 && netTotal < 0) setStatus("pending");
      else if (refundAmount > 0 && refundAmount < Math.abs(netTotal)) setStatus("approved");
      else if (refundAmount >= Math.abs(netTotal) && netTotal < 0) setStatus("refunded");
      else setStatus("pending");
      
      toast.success(res.msg || "Purchase return saved successfully.");
    } catch (err: any) {
      console.error(err);
      toast.error(err?.message || "Save failed");
    } finally {
      setIsSaving(false);
    }
  };

  let badgeLabel = "PENDING";
  let badgeClass = "text-[11px] px-3 py-1.5 font-bold border uppercase tracking-[0.18em] opacity-90";
  if (status === "pending") {
    badgeLabel = "PENDING APPROVAL";
    badgeClass += " bg-yellow-100 text-yellow-800 border-yellow-300";
  } else if (status === "approved") {
    badgeLabel = "APPROVED";
    badgeClass += " bg-blue-100 text-blue-800 border-blue-300";
  } else if (status === "refunded") {
    badgeLabel = "REFUNDED";
    badgeClass += " bg-green-100 text-green-800 border-green-300";
  }

  const currentUnits = tempItem.item ? (productCache[tempItem.item]?.units ?? []) : [];

  useEffect(() => {
    if (!loadedPurchaseReturn) return;
    setPurchaseReturnId(loadedPurchaseReturn.purchaseReturnId);
    setReturnNumber(loadedPurchaseReturn.returnNumber);
    setDate(loadedPurchaseReturn.dateISO || isoToday());
    setVendorId(loadedPurchaseReturn.vendorId || "0");
    setReturnDiscount(loadedPurchaseReturn.returnDiscount || 0);
    setRefundAmount(loadedPurchaseReturn.refundAmount || 0);
    setItems(loadedPurchaseReturn.items || []);
    setShowItemSelector(false);
    setSelectedItemId(null);
  }, [loadedPurchaseReturn, setReturnNumber]);

  return (
    <div className="flex h-full flex-col overflow-hidden bg-[#e9f1f7]">
      <div className={`${qbWindowClass} flex-shrink-0`}>
        <div className={`px-3 py-2 ${qbHeaderClass}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-2">
                <RotateCcw className="h-5 w-5 text-red-600" />
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#31597b]">Purchasing</p>
                  <h1 className="text-base font-semibold text-[#1f3f5b]">Purchase Return</h1>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-1">
                <Button
                  size="sm"
                  variant="outline"
                  className={`h-7 px-2 text-[11px] ${qbButtonClass}`}
                  onClick={() => {
                    setItems([]);
                    setReturnDiscount(0);
                    setRefundAmount(0);
                    setReturnNumber("PR-NEW");
                    setPurchaseReturnId("0");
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
                      {purchaseReturnId === "0" ? "Save" : "Update"}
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
                    if (confirm("Delete all return items?")) setItems([]);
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
                <Badge variant="secondary" className={badgeClass}>
                  {badgeLabel}
                </Badge>
              </div>

              <div className="col-span-1 space-y-1 lg:col-span-4">
                <div>
                  <div className="flex rounded-sm">
                    <span className="inline-flex min-w-fit items-center rounded-s-sm border border-e-0 border-[#8eaac2] bg-[#f7e5e5] px-2 text-xs font-medium text-red-700">
                      Return #
                    </span>
                    <Input
                      value={returnNumber}
                      onChange={(e) => setReturnNumber(e.target.value)}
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
              </div>
            </div>
          </div>

          <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
            <div className="hidden border-b border-[#aac0d1] md:block">
              <div className="overflow-x-auto">
                <div className="min-w-[800px] flex-shrink-0 bg-[linear-gradient(180deg,#edf5fb_0%,#d8e7f3_100%)]">
                  <div className="grid grid-cols-12 gap-2 px-2 py-1.5 text-[11px] font-semibold text-[#45617a]">
                    <div className="col-span-2">Item</div>
                    <div className="col-span-1 text-center">Qty</div>
                    <div className="col-span-1 text-center">UOM</div>
                    <div className="col-span-2 text-right">Unit Price</div>
                    <div className="col-span-2 text-right">Sale Price</div>
                    <div className="col-span-1 text-right">Disc %</div>
                    <div className="col-span-1 text-right">Net Price</div>
                    <div className="col-span-2 text-right">Return Amount</div>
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
                    <div className="col-span-4 md:col-span-2">
                      <label className="block text-xs mb-1">Item</label>
                      <AsyncItemSelect value={tempItem.item} onValueChange={handleItemSelect} />
                    </div>
                    <div className="col-span-2 md:col-span-1">
                      <label className="block text-xs mb-1">Return Qty</label>
                      <Input
                        type="number"
                        value={Math.abs(tempItem.quantity)}
                        onChange={(e) =>
                          setTempItem((prev) => ({
                            ...prev,
                            quantity: -Math.abs(parseFloat(e.target.value) || 1),
                          }))
                        }
                        className={`${qbInputClass} text-center font-bold text-red-600`}
                      />
                    </div>
                    <div className="col-span-2 md:col-span-1">
                      <label className="block text-xs mb-1">UOM</label>
                      {tempItem.item && unitsLoading && !currentUnits.length ? (
                          <Button variant="outline" className={`w-full justify-center ${qbInputClass}`} disabled>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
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
                    <div className="col-span-2 md:col-span-2">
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
                    <div className="col-span-2 md:col-span-2">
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
                    <div className="col-span-2 md:col-span-1">
                      <label className="block text-xs mb-1">Net Price</label>
                      <div className="flex h-7 items-center justify-end rounded-sm border border-[#8eaac2] bg-white px-2 text-right text-xs font-medium text-[#1f3f5b]">
                        {formatCurrency(
                          tempItem.unitPrice - (tempItem.unitPrice * tempItem.discount) / 100
                        )}
                      </div>
                    </div>
                   
                    <div className="col-span-2 md:col-span-2">
                      <label className="block text-xs mb-1">Return Amount</label>
                      <div className="flex h-7 items-center justify-end rounded-sm border border-red-300 bg-white px-2 text-right text-xs font-bold text-red-700">
                        {formatCurrency(
                          Math.abs((tempItem.unitPrice - (tempItem.unitPrice * tempItem.discount) / 100) *
                            tempItem.quantity)
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex space-x-2">
                    <Button size="sm" onClick={handleUpdateItem} className="h-7 px-2.5 text-[11px] bg-red-600 hover:bg-red-700">
                      {selectedItemId ? "Update" : "Add"}
                    </Button>
                    <Button size="sm" variant="outline" onClick={resetItemSelector} className={`h-7 px-2.5 text-[11px] ${qbButtonClass}`}>
                      Cancel
                    </Button>
                  </div>
                </div>
              )}

              <div className="md:overflow-x-auto">
                <div className="p-1 md:min-w-[800px] md:p-0">
                  {items.length === 0 && !showItemSelector ? (
                    <div
                      className="flex h-20 cursor-pointer flex-col items-center justify-center text-sm text-gray-500"
                      onClick={handleAddNewItem}
                    >
                      <span>No items added for return.</span>
                      <span className="flex items-center mt-1 text-red-600 font-semibold">
                        <Plus className="w-4 h-4 mr-1" />
                        Add Return Item
                      </span>
                    </div>
                  ) : (
                    items.map((item) => (
                      <React.Fragment key={item.id}>
                        <div className="block md:hidden">
                          <ReturnItemCard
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
                          <div className="col-span-2 text-xs font-medium text-gray-800">
                            {item.itemName || resolveItemName(item.item) || "N/A"}
                          </div>
                          <div className="col-span-1 text-center text-xs text-red-600 font-bold">{Math.abs(item.quantity)}</div>
                          <div className="col-span-1 text-center text-xs">{item.uom}</div>
                          <div className="col-span-2 text-right text-xs">{formatCurrency(item.unitPrice)}</div>
                          <div className="col-span-2 text-right text-xs">{formatCurrency(item.salePrice)}</div>
                          <div className="col-span-1 text-right text-xs">{item.discount.toFixed(2)}%</div>
                          <div className="col-span-1 text-right text-xs">{formatCurrency(item.netPrice)}</div>
                          <div className="col-span-2 flex justify-end items-center text-right text-xs font-semibold">
                            <span className="text-red-700">{formatCurrency(Math.abs(item.subTotal))}</span>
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
                  className="absolute bottom-3 right-3 h-10 w-10 rounded-full bg-red-600 text-white shadow-lg hover:bg-red-700 md:hidden"
                  onClick={handleAddNewItem}
                  aria-label="Add return item"
                >
                  <Plus className="h-6 w-6" />
                </Button>
              )}
            </div>
          </div>

          <div className="flex-shrink-0 border-t border-[#aac0d1] bg-[#eef5fb] px-2 py-2">
            <div className="grid grid-cols-1 gap-2 lg:grid-cols-12">
              <div className="hidden lg:block lg:col-span-8">
                <label htmlFor="notes" className="block text-xs font-medium mb-1">Return Notes / Remarks</label>
                <textarea id="notes" placeholder="Additional return details..." className="h-24 w-full resize-none rounded-sm border border-[#8eaac2] p-2 text-xs text-[#1f3f5b]" />
              </div>
              <div className="col-span-full lg:col-span-4">
                <Card className="gap-0 border-[#8eaac2] py-0 shadow-none">
                  <CardContent className="p-2">
                    <div className="space-y-0.5 text-xs">
                      <div className="flex justify-between"><span>Total Items</span><span>{totals.totalItems}</span></div>
                      <div className="flex justify-between text-red-600">
                        <span>Total Quantities</span>
                        <span className="font-bold">{Math.abs(totals.totalQuantities).toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between text-red-600">
                        <span>Gross Return Amount</span>
                        <span>{formatCurrency(Math.abs(totals.totalUnitAmount))}</span>
                      </div>
                      <div className="flex justify-between text-green-600">
                        <span>Item Discounts</span>
                        <span>- {formatCurrency(totals.totalItemDiscount)}</span>
                      </div>
                      <div className="mx-[-4px] flex cursor-pointer justify-between rounded px-1 py-0.5 text-green-600 hover:bg-gray-100" onClick={() => setIsDiscountModalOpen(true)}>
                        <span>Additional Discount</span>
                        <span>- {formatCurrency(returnDiscount)}</span>
                      </div>
                      <Separator />
                      <div className="flex justify-between font-bold text-sm text-red-700">
                        <span>Net Return Amount</span>
                        <span>{formatCurrency(Math.abs(netTotal))}</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span>Refunded</span>
                        <Input
                          type="number"
                          value={refundAmount}
                          onChange={(e) => setRefundAmount(Math.max(0, Math.min(Math.abs(netTotal), parseFloat(e.target.value) || 0)))}
                          className={`${qbInputClass} w-20 text-right`}
                          placeholder="0.00"
                        />
                      </div>
                      <div className="flex justify-between text-sm font-bold text-blue-700">
                        <span>Balance Due</span>
                        <span>{formatCurrency(balanceDue)}</span>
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
        totalAmount={Math.abs(subTotalAfterItemDiscounts)}
        currentDiscount={returnDiscount}
        onApplyDiscount={setReturnDiscount}
      />

      <div style={{ position: "absolute", left: "-9999px" }}>
        <PrintablePurchaseReturn ref={printComponentRef} purchaseReturnData={preparePrintData()} />
      </div>
    </div>
  );
}

/* =========================
   Page layout
   ========================= */
export default function PurchaseReturnPageLayout() {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [purchaseReturnItems, setPurchaseReturnItems] = useState<ReturnItem[]>([]);
  const [vendorsOptions, setVendorsOptions] = useState<SelectOption[]>([{ value: "0", label: "Select Vendor" }]);
  const [vendorsById, setVendorsById] = useState<Record<string, Vendor>>({
    "0": { id: 0, name: "Select Vendor", mobile: "", address: "" },
  });
  const [loadingVendors, setLoadingVendors] = useState(false);
  const [vendorsError, setVendorsError] = useState<string | null>(null);
  const [returnNumber, setReturnNumber] = useState<string>("PR-00001");
  const [purchaseReturns, setPurchaseReturns] = useState<PurchaseReturnSummary[]>([]);
  const [loadedPurchaseReturn, setLoadedPurchaseReturn] = useState<LoadedPurchaseReturn | null>(null);
  const [isLoadingPurchaseReturn, setIsLoadingPurchaseReturn] = useState(false);
  const router = useRouter();

  useEffect(() => {
    const loadAll = async () => {
      try {
        setLoadingVendors(true);
        setVendorsError(null);
        const [list, allPurchaseReturns] = await Promise.all([
          fetchVendors(),
          fetchAllPurchaseReturns(),
        ]);
        const options: SelectOption[] = [{ value: "0", label: "Select Vendor" }].concat(
          list.map((c) => ({ value: String(c.id), label: c.name }))
        );
        const map: Record<string, Vendor> = { "0": { id: 0, name: "Select Vendor", mobile: "", address: "" } };
        list.forEach((c) => (map[String(c.id)] = c));
        setVendorsOptions(options);
        setVendorsById(map);
        setPurchaseReturns(allPurchaseReturns);

        const count = await fetchPurchaseReturnCount();
        const nextReturnNum = count + 1;
        const padded = String(nextReturnNum).padStart(5, "0");
        setReturnNumber(`PR-${padded}`);
      } catch (e: any) {
        setVendorsError(e?.message || "Failed to load vendors");
      } finally {
        setLoadingVendors(false);
      }
    };
    loadAll();
  }, []);

  const handlePurchaseReturnSelect = async (id: number) => {
    // Implement loading purchase return detail if needed
    toast.info("Load purchase return detail not implemented yet");
  };

  const handleClose = () => {
    if (purchaseReturnItems.length > 0) {
      if (!window.confirm("Purchase return has items. Are you sure you want to close?")) return;
    }
    router.push("/");
  };

  return (
    <DefaultLayout>
      <Toaster position="top-right" richColors />
      <div className="flex h-[calc(100vh-88px)] overflow-hidden bg-[#dfe9f3] p-3">
        <SearchSidebar
          isOpen={isSidebarOpen}
          onToggle={() => setIsSidebarOpen(!isSidebarOpen)}
          vendorsOptions={vendorsOptions}
          purchaseReturns={purchaseReturns}
          onPurchaseReturnSelect={handlePurchaseReturnSelect}
        />
        <main className="ml-3 flex-1 overflow-hidden">
          {loadingVendors ? (
            <div className="flex h-full items-center justify-center text-sm text-gray-600">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Loading vendors...
            </div>
          ) : vendorsError ? (
            <div className="p-4 text-sm text-red-600">Vendors error: {vendorsError}</div>
          ) : isLoadingPurchaseReturn ? (
            <div className="flex h-full items-center justify-center text-sm text-gray-600">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Loading purchase return...
            </div>
          ) : (
            <PurchaseReturn
              vendorsOptions={vendorsOptions}
              vendorsById={vendorsById}
              returnNumber={returnNumber}
              setReturnNumber={setReturnNumber}
              onItemsChange={setPurchaseReturnItems}
              onClose={handleClose}
              loadedPurchaseReturn={loadedPurchaseReturn}
            />
          )}
        </main>
      </div>
    </DefaultLayout>
  );
}
