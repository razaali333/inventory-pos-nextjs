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

/* =========================
   Types
   ========================= */

interface InvoiceItem {
  id: string;
  item: string;          // item id (string)
  itemName?: string;     // snapshot name for print
  quantity: number;
  uom: string;           // unit name (or id string if no name)
  uomId?: number | null; // unit id
  unitPrice: number;
  discount: number;      // %
  netPrice: number;
  subTotal: number;
}
interface SelectOption {
  value: string;
  label: string;
}
interface Customer {
  id: number;
  name: string;
  mobile?: string | null;
  address?: string | null;
}
interface SalesRep {
  id: number;
  name: string;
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
  sprice: number;    // selling price (if available)
  nprice: number;    // normal price (if available)
  qtyOnHand: number; // stock quantity (if available)
  units: UnitOption[];
  unitsLoaded?: boolean; // mark if we tried extra unit endpoints
};
type InvoiceSummary = {
  id: number;
  order_no: string;
  customer: string;
  date: string;
};

// --- Loaded invoice shape you can pass into SalesReturn ---
type LoadedInvoice = {
  invoiceId: string;
  orderNumber: string;
  dateISO: string;
  dueDateISO: string;
  customerId: string;   // as string to match selects
  salesRepId: string;   // as string to match selects
  invoiceDiscount: number;
  paidAmount: number;
  items: InvoiceItem[];
  so_type?: string;    // "0" for sale, "1" for return
};

type SaleReturnPrintItem = {
  id: string | number;
  name: string;
  quantity: number;
  uom: string;
  unitPrice: number;
  discount: number;
  netPrice: number;
  subTotal: number;
};

type SaleReturnPrintData = {
  company: { name: string; address1: string; address2: string; address3: string; mob1: string; mob2: string };
  customer: { name: string; mob: string; address: string };
  invoice: { region: string; number: string; salesRep: string; date: string };
  items: SaleReturnPrintItem[];
  totals: { totalQuantities: number; subTotal: number; invoiceDiscount: number; netTotal: number; paidAmount: number };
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

function salesRepToId(rep: string, repsOptions: SelectOption[]) {
  const found = repsOptions.find(r => r.value === rep);
  return found ? Number(found.value) : 1;
}
function uomToId(uom: string) {
  const map: Record<string, number> = { ea: 1, KG: 2, BOX: 3 };
  return map[uom] ?? 0;
}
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

// --- date helpers for loading existing invoices with various formats ---
function ddmmyyyyToISO(s: string): string {
  // "31/01/2025" -> "2025-01-31"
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
  // assume already ISO-like "YYYY-MM-DD" or "YYYY-MM-DDTHH:mm"
  return s.split("T")[0];
}

/* =========================
   Printable return
   ========================= */

const DottedSummaryRow = ({ label, value }: { label: string; value: string }) => (
  <div className="flex justify-between items-end">
    <span className="font-bold">{label}</span>
    <span className="flex-1 border-b border-dotted border-black mx-2 mb-1"></span>
    <span className="text-right">{value}</span>
  </div>
);

const PrintableReturn = React.forwardRef<HTMLDivElement, { invoiceData: SaleReturnPrintData | null | undefined }>(
  ({ invoiceData }, ref) => {
    const defaultInvoiceData: SaleReturnPrintData = {
      company: {
        name: "GREEN PHARMACY & SURGICAL",
        address1: "Main Bazar Thana Road Near",
        address2: 'Category "D" Hospital Wari,',
        address3: "Distt: Dir Upper",
        mob1: "Faheem 03108839388",
        mob2: "Taj Ali 03028825984",
      },
      customer: { name: "N/A", mob: "N/A", address: "N/A" },
      invoice: {
        region: "N/A",
        number: "N/A",
        salesRep: "N/A",
        date: "",
      },
      items: [],
      totals: {
        totalQuantities: 0,
        subTotal: 0,
        invoiceDiscount: 0,
        netTotal: 0,
        paidAmount: 0,
      },
    };
    const data = invoiceData || defaultInvoiceData;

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
            <p><span className="font-bold">Bill To</span> {data.customer.name}</p>
            <p><span className="font-bold">Mob:</span> {data.customer.mob}</p>
            <p><span className="font-bold">Address:</span> {data.customer.address}</p>
            <br />
            <p>
              <span className="font-bold">Return Date:</span>{" "}
              <span suppressHydrationWarning>{data.invoice.date}</span>
            </p>
            <p>
              <span className="font-bold">Printed Date:</span>{" "}
              <span suppressHydrationWarning>{printedAt}</span>
            </p>
          </div>
          <div className="col-span-1 text-left">
            <h2 className="font-bold text-lg text-right">S-RETURN</h2>
            <p><span className="font-bold">Region:</span> {data.invoice.region}</p>
            <p><span className="font-bold">Return#:</span> {data.invoice.number}</p>
            <p><span className="font-bold">Sales Rep:</span> {data.invoice.salesRep}</p>
          </div>
        </div>

        <div className="mt-4">
          <div className="flex font-bold border-y-2 border-dotted border-black py-1">
            <div className="w-[5%]">No</div>
            <div className="w-[35%]">Item Name</div>
            <div className="w-[8%] text-center">Qty</div>
            <div className="w-[8%] text-center">UOM</div>
            <div className="w-[11%] text-right">Rate</div>
            <div className="w-[8%] text-right">Disc</div>
            <div className="w-[11%] text-right">Net</div>
            <div className="w-[14%] text-right">Amount</div>
          </div>

          {data.items.length > 0 ? (
            data.items.map((item, index: number) => (
              <div key={item.id} className="flex border-b border-dotted border-black py-1">
                <div className="w-[5%]">{index + 1}</div>
                <div className="w-[35%] uppercase">{item.name}</div>
                <div className="w-[8%] text-center">{item.quantity}</div>
                <div className="w-[8%] text-center">{item.uom}</div>
                <div className="w-[11%] text-right">{item.unitPrice.toFixed(2)}</div>
                <div className="w-[8%] text-right">{item.discount > 0 ? `${item.discount.toFixed(0)}%` : "0%"}</div>
                <div className="w-[11%] text-right">{item.netPrice.toFixed(2)}</div>
                <div className="w-[14%] text-right">{item.subTotal.toFixed(2)}</div>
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
          <div className="w-[14%] text-right">{data.totals.subTotal.toFixed(2)}</div>
        </div>

        <div className="flex justify-end mt-2">
          <div className="w-48">
            <DottedSummaryRow label="Disc:" value={`${data.totals.invoiceDiscount.toFixed(2)} Rs.`} />
            <DottedSummaryRow label="Total:" value={`${data.totals.netTotal.toFixed(2)} Rs.`} />
            <DottedSummaryRow label="Paid:" value={`${data.totals.paidAmount.toFixed(2)} Rs.`} />
          </div>
        </div>
      </div>
    );
  }
);
PrintableReturn.displayName = "PrintableReturn";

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
   Simple searchable select (customers/UOM)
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
      price: safeNum(r.sprice ?? r.sale_price ?? r.price ?? r.unit_price ?? r.nprice ?? r.normal_price, 0),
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

/* --- map a server "line" to our InvoiceItem (for loaded returns) --- */
function mapServerLineToInvoiceItem(line: any, idx: number): InvoiceItem {
  const qty = safeNum(line?.item_quantity ?? line?.qty ?? line?.quantity, 1);
  const unitPrice = safeNum(line?.unit_price ?? line?.price ?? line?.sprice ?? 0);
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
    discount: discountPct,
    netPrice,
    subTotal,
  };
}

/* --- Fetch a single return detail and normalize --- */
async function fetchReturnDetail(invId: number | string): Promise<LoadedInvoice> {
  const candidates = [
    `${API_BASE}/invoices/${invId}`,
    `${API_BASE}/invoices/detail?id=${invId}`,
    `${API_BASE}/invoices/show/${invId}`,
    `${API_BASE}/invoices/getById?id=${invId}`,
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
  if (!json) throw new Error("Return detail not found");

  // Try to land on the core object that holds return fields
  const inv =
    json?.data ?? json?.invoice ?? json?.result ?? json?.row ?? json ?? {};

  // Try to find line items from common keys
  const linesArr =
    (Array.isArray(inv?.trans) && inv.trans) ||
    (Array.isArray(inv?.items) && inv.items) ||
    (Array.isArray(inv?.details) && inv.details) ||
    (Array.isArray(json?.items) && json.items) ||
    (Array.isArray(json?.rows) && json.rows) ||
    [];

  const items: InvoiceItem[] = linesArr.map((ln: any, i: number) =>
    mapServerLineToInvoiceItem(ln, i)
  );

  // Normalize scalar fields
  const invoiceId =
    String(inv?.invoice_id ?? inv?.inv_id ?? inv?.id ?? invId);

  const orderNumber =
    String(inv?.order_no_ui ?? inv?.order_no ?? inv?.invoice_no ?? `RET-${invoiceId}`).trim();

  const soDateAny =
    inv?.so_date ?? inv?.date ?? inv?.created_at ?? inv?.invoice_date ?? "";
  const dueDateAny =
    inv?.so_due_date ?? inv?.due_date ?? inv?.payment_due ?? "";

  const dateISO = anyToISO(String(soDateAny));
  const dueDateISO = dueDateAny ? anyToISO(String(dueDateAny)) : dateISO;

  const customerId = String(
    inv?.customer_id ?? inv?.cust_id ?? inv?.client_id ?? "0"
  );

  const salesRepId = String(
    inv?.so_salesrep ?? inv?.salesrep_id ?? inv?.sales_rep_id ?? "1"
  );

  const invoiceDiscount = safeNum(
    inv?.so_discount_invoice ?? inv?.invoice_discount ?? inv?.discount ?? 0,
    0
  );

  const paidAmount = safeNum(inv?.so_paid ?? inv?.paid ?? inv?.amount_paid ?? 0, 0);

  const so_type = String(inv?.so_type ?? inv?.type ?? "1"); // "1" for return

  return {
    invoiceId,
    orderNumber,
    dateISO,
    dueDateISO,
    customerId,
    salesRepId,
    invoiceDiscount,
    paidAmount,
    items,
    so_type,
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
        <Button variant="outline" role="combobox" className="w-full justify-between h-8 text-sm">
          {selected ? selected.label : placeholder}
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0">
        <Command>
          <CommandInput placeholder="Type to search..." value={q} onValueChange={setQ} />
          <CommandEmpty>{loading ? "Searching..." : "No items found."}</CommandEmpty>
          <CommandGroup>
            {options.map((option) => (
              <CommandItem
                key={option.value}
                value={option.label}
                onSelect={() => {
                  onValueChange(option.value, option); // pass id + full option
                  setOpen(false);
                }}
              >
                <Check className={`mr-2 h-4 w-4 ${value === option.value ? "opacity-100" : "opacity-0"}`} />
                {option.label}
              </CommandItem>
            ))}
            {canLoadMore && (
              <div className="p-2">
                <Button className="w-full h-8" variant="outline" onClick={() => load(false)} disabled={loading}>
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

function InvoiceItemCard({
  item,
  onEdit,
  onRemove,
  resolveName,
}: {
  item: InvoiceItem;
  onEdit: (item: InvoiceItem, e: React.MouseEvent) => void;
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
            <Edit className="h-3 h-3 text-blue-600" />
          </Button>
          <Button size="icon" variant="ghost" className="h-6 w-6" onClick={(e) => onRemove(item.id, e)}>
            <Trash2 className="h-3 h-3 text-red-600" />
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
}

/* =========================
   Search sidebar
   ========================= */

function SearchSidebar({
  isOpen,
  onToggle,
  customersOptions,
  invoices,
  onReturnSelect,        // Changed from onInvoiceSelect
}: {
  isOpen: boolean;
  onToggle: () => void;
  customersOptions: SelectOption[];
  invoices: InvoiceSummary[];
  onReturnSelect: (id: number) => void; // Changed from onInvoiceSelect
}) {
  const [searchCustomer, setSearchCustomer] = useState("0");

  useEffect(() => {
    if (customersOptions.length > 0 && !customersOptions.find((c) => c.value === searchCustomer)) {
      setSearchCustomer(customersOptions[0].value);
    }
  }, [customersOptions]);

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
              <label className="text-xs font-medium">Return #</label>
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
              <label className="text-xs font-medium">Customer</label>
              <Select value={searchCustomer} onValueChange={setSearchCustomer}>
                <SelectTrigger className={`w-full ${qbInputClass}`}><SelectValue /></SelectTrigger>
                <SelectContent>
                  {customersOptions.map((c) => (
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
            <div className="col-span-1">Customer</div>
            <div className="col-span-1">Date</div>
          </div>
          <div className="flex-1 overflow-y-auto">
            {invoices.map((inv) => (
              <div
                key={inv.id}
                className="grid cursor-pointer grid-cols-3 gap-2 border-b border-[#d6e2ec] p-2 text-[11px] hover:bg-[#eef5fb]"
                onClick={() => onReturnSelect(inv.id)}   // Changed from onInvoiceSelect
                role="button"
                tabIndex={0}
              >
                <div className="col-span-1 truncate">{inv.order_no}</div>
                <div className="col-span-1 truncate">{inv.customer}</div>
                <div className="col-span-1 truncate">{inv.date}</div>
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
  inv_no?: number;
  invoice_id?: number;
};

async function fetchCustomers(): Promise<Customer[]> {
  const res = await fetch(`${API_BASE}/customers/allCustomers`, { method: "GET", cache: "no-store" });
  if (!res.ok) throw new Error(`Failed to load customers (${res.status})`);

  let json: any;
  try { json = await res.json(); } catch { throw new Error("Invalid JSON from customers API"); }

  let arr: any[] = [];
  if (Array.isArray(json)) arr = json;
  else if (json && Array.isArray(json.data)) arr = json.data;
  else if (json && Array.isArray(json.customers)) arr = json.customers;
  else if (json && Array.isArray(json.result)) arr = json.result;
  else if (json && Array.isArray(json.rows)) arr = json.rows;

  const toNum = (v: any) => (v === null || v === undefined || v === "" ? NaN : Number(v));
  const normalized: Customer[] = arr
    .map((c: any) => ({
      id: toNum(c?.id ?? c?.customer_id ?? c?.cust_id),
      name: String(c?.name ?? c?.customer_name ?? c?.cust_name ?? "").trim(),
      mobile: c?.mobile ?? c?.phone ?? c?.contact ?? null,
      address: c?.address ?? c?.addr ?? null,
    }))
    .filter((c: Customer) => Number.isFinite(c.id) && !!c.name);

  return normalized;
}

async function fetchSaleReps(): Promise<SalesRep[]> {
  // If you wired this route: /salesreps/all -> [{id,name}]
  try {
    const res = await fetch(`${API_BASE}/salesreps/all`, { method: "GET", cache: "no-store" });
    if (!res.ok) throw new Error(String(res.status));
    const json = await res.json();
    let arr: any[] = [];
    if (Array.isArray(json)) arr = json;
    else if (json && Array.isArray(json.data)) arr = json.data;
    else if (json && Array.isArray(json.salesreps)) arr = json.salesreps;
    else if (json && Array.isArray(json.result)) arr = json.result;
    else if (json && Array.isArray(json.rows)) arr = json.rows;
    const normalized: SalesRep[] = arr
      .map((s: any) => ({ id: Number(s?.id ?? s?.salesrep_id ?? 0), name: String(s?.name ?? s?.salesrep_name ?? "").trim() }))
      .filter((s: SalesRep) => Number.isFinite(s.id) && !!s.name);
    return normalized;
  } catch {
    // fallback single default rep
    return [{ id: 1, name: "Default Rep" }];
  }
}
async function fetchAllReturns(): Promise<InvoiceSummary[]> {
  const res = await fetch(`${API_BASE}/invoices/all`, { cache: "no-store" });
  if (!res.ok) throw new Error(`Failed to load returns (${res.status})`);
  const json = await res.json();
  let arr: any[] = [];
  if (Array.isArray(json)) arr = json;
  else if (json && Array.isArray(json.data)) arr = json.data;
  else if (json && Array.isArray(json.invoices)) arr = json.invoices;
  else if (json && Array.isArray(json.result)) arr = json.result;
  else if (json && Array.isArray(json.rows)) arr = json.rows;
  return arr.map((inv: any) => ({
    id: Number(inv.id ?? inv.invoice_id ?? 0),
    order_no: String(inv.order_no ?? inv.invoice_no ?? inv.order ?? "").trim(),
    customer: String(inv.customer ?? inv.customer_name ?? "").trim(),
    date: String(inv.date ?? inv.created_at ?? "").split("T")[0],
  }));
}

async function fetchReturnCount(): Promise<number> {
  try {
    const res = await fetch(`${API_BASE}/invoices/count`, { method: "GET", cache: "no-store" });
    if (!res.ok) return 0;
    const json = await res.json();
    if (typeof json === 'number') return json;
    if (json && typeof json.count === 'number') return json.count;
    if (json && typeof json.total === 'number') return json.total;
    if (json && Array.isArray(json.invoices)) return json.invoices.length;
    return 0;
  } catch { return 0; }
}

async function saveReturn(payload: any): Promise<SaveResponse> {
  const res = await fetch(`${API_BASE}/invoices/save`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const json = (await res.json()) as SaveResponse;
  if (!res.ok || !json.success) throw new Error(json?.msg || "Save failed");
  return json;
}

/* =========================
   Main Sale Return
   ========================= */

function SaleReturn({
  onItemsChange,
  onClose,
  customersOptions,
  customersById,
  salesRepsOptions,
  orderNumber,
  setOrderNumber,
  loadedReturn,                 // Changed from loadedInvoice
}: {
  onItemsChange?: (items: InvoiceItem[]) => void;
  onClose?: () => void;
  customersOptions: SelectOption[];
  customersById: Record<string, Customer>;
  salesRepsOptions: SelectOption[];
  orderNumber: string;
  setOrderNumber: React.Dispatch<React.SetStateAction<string>>;
  loadedReturn?: LoadedInvoice | null;  // Changed from loadedInvoice
}) {
  const [customerId, setCustomerId] = useState<string>("0");
  const [salesRep, setSalesRep] = useState(salesRepsOptions[0]?.value || "1");

  const [status, setStatus] = useState<"open" | "unpaid" | "partial" | "paid">("open");

  // SSR-stable dates
  const [date, setDate] = useState<string>("");
  const [dueDate, setDueDate] = useState<string>("");

  const [items, setItems] = useState<InvoiceItem[]>([]);
  const [showItemSelector, setShowItemSelector] = useState(false);
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [invoiceDiscount, setInvoiceDiscount] = useState(0);
  const [isDiscountModalOpen, setIsDiscountModalOpen] = useState(false);
  const [paidAmount, setPaidAmount] = useState(0);
  const [isSaving, setIsSaving] = useState(false);
  const [invoiceId, setInvoiceId] = useState<string>("0"); // New state for invoice_id

  // cache for selected items (id -> detail)
  const [productCache, setProductCache] = useState<Record<string, CachedItemDetail>>({});
  const [unitsLoading, setUnitsLoading] = useState(false);

  const initialTempItemState: InvoiceItem = {
    id: "",
    item: "",
    itemName: "",
    quantity: 1,
    uom: "",
    uomId: null,
    unitPrice: 0,
    discount: 0,
    netPrice: 0,
    subTotal: 0,
  };
  const [tempItem, setTempItem] = useState<InvoiceItem>(initialTempItemState);

  useEffect(() => {
    const todayIso = isoToday();
    const d = new Date();
    d.setDate(d.getDate() + 7);
    const dueIso = d.toISOString().split("T")[0];
    setDate(todayIso);
    setDueDate(dueIso);
  }, []);

  useEffect(() => { onItemsChange?.(items); }, [items, onItemsChange]);

  const selectedCustomer: Customer | null =
    customerId && customersById[customerId] ? customersById[customerId] : null;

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

  // Main selection handler
  async function handleItemSelect(id: string, opt?: Option) {
    try {
      // optimistic minimal set from option so UI updates immediately
      setTempItem((prev) => ({
        ...prev,
        item: id,
        itemName: opt?.label ?? prev.itemName ?? "",
        uom: prev.uom || "", // will be set after detail
        uomId: prev.uomId ?? null,
        unitPrice: prev.unitPrice || safeNum(opt?.price, 0),
      }));

      // use cache or fetch detail
      let detail = productCache[id];
      if (!detail) {
        detail = await fetchItemDetail(id, opt?.label, opt?.price);
        setProductCache((prev) => ({ ...prev, [id]: detail! }));
      }

      if (!detail.units?.length) {
        await ensureUnitsLoaded(id);
        detail = productCache[id]; // refresh from cache
      }

      const u = detail?.units?.[0];
      setTempItem((prev) => ({
        ...prev,
        item: id,
        itemName: detail?.label || opt?.label || prev.itemName || "",
        uomId: u?.id ?? null,
        uom: u?.name ?? prev.uom ?? "",
        unitPrice: u ? (u.sprice || u.nprice) : (prev.unitPrice || detail?.price || 0),
      }));
    } catch {
      // Detail failed: keep selection with safe fallbacks
      setTempItem((prev) => ({
        ...prev,
        item: id,
        itemName: opt?.label ?? prev.itemName ?? "",
        uomId: null,
        uom: prev.uom || (uomFallback[0]?.label ?? "ea"),
        unitPrice: prev.unitPrice || safeNum(opt?.price, 0),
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
      unitPrice: u ? (u.sprice || u.nprice || prev.unitPrice) : prev.unitPrice,
    }));
  }

  const handleAddNewItem = () => {
    setTempItem({ ...initialTempItemState, id: Date.now().toString() });
    setSelectedItemId(null);
    setShowItemSelector(true);
  };

  const handleItemClick = (item: InvoiceItem, e: React.MouseEvent) => {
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
    const finalItem: InvoiceItem = { ...tempItem, netPrice, subTotal };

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
  const netTotal = subTotalAfterItemDiscounts - invoiceDiscount;
  const balanceDue = netTotal - paidAmount;

  // Print
  const printComponentRef = useRef<HTMLDivElement>(null);
  const handlePrint = useReactToPrint({
    contentRef: printComponentRef,
    documentTitle: `S-RETURN-${orderNumber}`,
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
    customer: {
      name: selectedCustomer?.name ?? "Walk In Customer",
      mob: selectedCustomer?.mobile ?? "N/A",
      address: selectedCustomer?.address ?? "N/A",
    },
    invoice: {
      region: "1",
      number: orderNumber,
      salesRep: salesRepsOptions.find((s) => s.value === salesRep)?.label || "Default Rep",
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
      invoiceDiscount: invoiceDiscount,
      netTotal: netTotal,
      paidAmount: paidAmount,
    },
  });

  const buildReturnPayload = () => {
    const now = new Date();
    const so_datetime_hidden = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")} ${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}:${String(now.getSeconds()).padStart(2, "0")}`;

    const trans = items.map((it) => {
      const detail = productCache[it.item];
      const unit = detail?.units?.find((u) => u.id === it.uomId);

      return {
        item_id: Number(it.item) || 0,
        item_name: it.itemName || detail?.label || it.item,
        item_quantity: it.quantity,
        conv_from: unit?.conv_from ?? 1,
        unit_id: unit?.id ?? uomToId(it.uom),
        unit_name: unit?.name ?? it.uom,
        unit_price: it.unitPrice,
        net_price: it.netPrice,
        sub_total: it.subTotal,
        bonus_quantity: 0,
        ware_id: 1,
        type: 1, // stock-affecting
        normal_price: unit?.nprice ?? detail?.price ?? it.unitPrice,
      };
    });

    const so_date = date ? isoToDDMMYYYY(date) : todayDDMMYYYY();
    const so_due_date = dueDate ? isoToDDMMYYYY(dueDate) : todayDDMMYYYY();

    const data = {
      so_hidden_id: invoiceId,
      so_type: "1", // Always "1" for return
      customer_id: selectedCustomer?.id ?? 0,
      customer_contact: selectedCustomer?.name ?? "Walk In Customer",
      customer_mobile: selectedCustomer?.mobile ?? "",
      so_datetime_hidden,
      so_date,
      so_due_date,
      so_order_status: 2,
      so_status_val: 2, // backend falls back to this if needed
      so_salesrep: salesRepToId(salesRep, salesRepsOptions),
      so_total: totals.total,
      so_discount: totals.totalItemDiscount,
      so_discount_invoice: invoiceDiscount,
      so_paid: paidAmount,
      so_payment_id: 1, // cash/bank account id (adjust if needed)
      so_remarks: "",
      so_allow_print: 1,
      so_allow_email: 0,
      prev_total_balance: 0,
      order_no_ui: orderNumber,
    };

    return { save_new: invoiceId === "0" ? 1 : 0, data, trans }; // save_new is 0 for updates
  };

  // Update status when paidAmount, netTotal, or items change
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
      const payload = buildReturnPayload();
      const res = await saveReturn(payload);
      if (typeof res.invoice_id === "number") {
        setInvoiceId(String(res.invoice_id)); // Store the returned invoice_id
      }
      if (typeof res.inv_no === "number") {
        const padded = String(res.inv_no).padStart(5, "0");
        setOrderNumber(`RET-${padded}`);
      }

      // Set status after save
      if (paidAmount === 0 && netTotal > 0) setStatus("unpaid");
      else if (paidAmount > 0 && paidAmount < netTotal) setStatus("partial");
      else if (paidAmount >= netTotal && netTotal > 0) setStatus("paid");
      else setStatus("open");
      alert(res.msg || "Saved successfully.");

    } catch (err: any) {
      console.error(err);
      alert(err?.message || "Save failed");
    } finally {
      setIsSaving(false);
    }
  };

  // Badge color and label logic - use blue for returns
  let badgeLabel = "OPEN";
  let badgeClass =
    "text-[11px] px-3 py-1.5 font-bold border uppercase tracking-[0.18em] opacity-90";
    
  if (status === "unpaid") {
    badgeLabel = "UNPAID";
    badgeClass += " bg-blue-100 text-blue-800 border-blue-300";
  } else if (status === "partial") {
    badgeLabel = "PARTIAL PAID";
    badgeClass += " bg-blue-100 text-blue-800 border-blue-300";
  } else if (status === "paid") {
    badgeLabel = "PAID";
    badgeClass += " bg-blue-100 text-blue-800 border-blue-300";
  } else {
    badgeLabel = "OPEN";
    badgeClass += " bg-blue-100 text-blue-800 border-blue-300";
  }

  const currentUnits = tempItem.item ? (productCache[tempItem.item]?.units ?? []) : [];

  // --- when parent loads a return, hydrate all UI state ---
  useEffect(() => {
    if (!loadedReturn) return;

    setInvoiceId(loadedReturn.invoiceId);
    setOrderNumber(loadedReturn.orderNumber);
    setDate(loadedReturn.dateISO || isoToday());
    setDueDate(loadedReturn.dueDateISO || loadedReturn.dateISO || isoToday());
    setCustomerId(loadedReturn.customerId || "0");

    // if salesRep id not in options, keep current; otherwise apply
    const repExists = salesRepsOptions.some(r => r.value === loadedReturn.salesRepId);
    if (repExists) setSalesRep(loadedReturn.salesRepId);

    setInvoiceDiscount(loadedReturn.invoiceDiscount || 0);
    setPaidAmount(loadedReturn.paidAmount || 0);
    setItems(loadedReturn.items || []);
    setShowItemSelector(false);
    setSelectedItemId(null);
  }, [loadedReturn, salesRepsOptions, setOrderNumber]);

  return (
    <div className="flex h-full flex-col overflow-hidden bg-[#e9f1f7]">
      <div className={`${qbWindowClass} flex-shrink-0`}>
        <div className={`px-3 py-2 ${qbHeaderClass}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#31597b]">Sales</p>
                <h1 className="text-base font-semibold text-[#1f3f5b]">Sale Return</h1>
              </div>
              <div className="flex flex-wrap items-center gap-1">
                <Button
                  size="sm"
                  variant="outline"
                  className={`h-7 px-2 text-[11px] ${qbButtonClass}`}
                  onClick={() => {
                    setItems([]);
                    setInvoiceDiscount(0);
                    setPaidAmount(0);
                    setOrderNumber("RET-NEW");
                    setInvoiceId("0"); // Reset invoiceId for new return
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
                      {invoiceId === "0" ? "Save" : "Update"}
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
                  <label className="block text-xs font-medium mb-1">Customer</label>
                  <SearchableSelect
                    value={customerId}
                    onValueChange={setCustomerId}
                    options={[{ value: "0", label: "Walk In Customer" }, ...customersOptions.filter(o => o.value !== "0")]}
                    placeholder="Pick a customer..."
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Sales Rep</label>
                  <SearchableSelect value={salesRep} onValueChange={setSalesRep} options={salesRepsOptions} />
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
                      Return #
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

          {/* Items */}
          <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
            <div className="hidden border-b border-[#aac0d1] md:block">
              <div className="overflow-x-auto">
                <div className="min-w-[700px] flex-shrink-0 bg-[linear-gradient(180deg,#edf5fb_0%,#d8e7f3_100%)]">
                  <div className="grid grid-cols-12 gap-2 px-2 py-1.5 text-[11px] font-semibold text-[#45617a]">
                    <div className="col-span-3">Item</div>
                    <div className="col-span-1 text-center">Qty</div>
                    <div className="col-span-2 text-center">UOM</div>
                    <div className="col-span-2 text-right">Unit Price</div>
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
                    {/* Item (async) */}
                    <div className="col-span-4 md:col-span-3">
                      <label className="block text-xs mb-1">Item</label>
                      <AsyncItemSelect value={tempItem.item} onValueChange={handleItemSelect} />
                    </div>

                    {/* Qty */}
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

                    {/* UOM (from item_units or fallback) */}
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

                    {/* Unit Price */}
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

                    {/* Discount */}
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

                    {/* Net price */}
                    <div className="col-span-2 md:col-span-2">
                      <label className="block text-xs mb-1">Net Price</label>
                      <div className="flex h-7 items-center justify-end rounded-sm border border-[#8eaac2] bg-white px-2 text-right text-xs font-medium text-[#1f3f5b]">
                        {formatCurrency(
                          tempItem.unitPrice - (tempItem.unitPrice * tempItem.discount) / 100
                        )}
                      </div>
                    </div>

                    {/* Subtotal */}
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

              {/* list */}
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
                          <InvoiceItemCard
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
                                      <b>Sale Price:</b>{" "}
                                      {formatCurrency(
                                        (productCache[item.item]?.sprice ??
                                          productCache[item.item]?.price ??
                                          item.unitPrice) || 0
                                      )}
                                    </div>
                                    <div>
                                      <b>Avg Cost:</b>{" "}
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
                          <div className="col-span-2 text-right text-xs">{formatCurrency(item.unitPrice)}</div>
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

          {/* Totals */}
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
                      <div className="mx-[-4px] flex justify-between rounded px-1 py-0.5 text-red-600 cursor-pointer hover:bg-gray-100" onClick={() => setIsDiscountModalOpen(true)}>
                        <span>Discount</span><span>- {formatCurrency(invoiceDiscount)}</span>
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
        currentDiscount={invoiceDiscount}
        onApplyDiscount={setInvoiceDiscount}
      />

      <div style={{ position: "absolute", left: "-9999px" }}>
        <PrintableReturn ref={printComponentRef} invoiceData={preparePrintData()} />
      </div>
    </div>
  );
}

/* =========================
   Page layout (bootstrap data)
   ========================= */

export default function SalesReturnPageLayout() {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [invoiceItems, setInvoiceItems] = useState<InvoiceItem[]>([]);
  const [customersOptions, setCustomersOptions] = useState<SelectOption[]>([{ value: "0", label: "Walk In Customer" }]);
  const [repsOptions, setRepsOptions] = useState<SelectOption[]>([{ value: "1", label: "Default Rep" }]);
  const [customersById, setCustomersById] = useState<Record<string, Customer>>({
    "0": { id: 0, name: "Walk In Customer", mobile: "", address: "" },
  });
  const [loadingCustomers, setLoadingCustomers] = useState(false);
  const [customersError, setCustomersError] = useState<string | null>(null);
  const [orderNumber, setOrderNumber] = useState<string>("RET-00001");
  const [invoices, setInvoices] = useState<InvoiceSummary[]>([]);

  // loaded return + loading flag
  const [loadedReturn, setLoadedReturn] = useState<LoadedInvoice | null>(null);
  const [isLoadingReturn, setIsLoadingReturn] = useState(false);

  const router = useRouter();

  useEffect(() => {
    const loadAll = async () => {
      try {
        setLoadingCustomers(true);
        setCustomersError(null);

        const [list, reps, allReturns] = await Promise.all([
          fetchCustomers(),
          fetchSaleReps(),
          fetchAllReturns(),
        ]);
        const options: SelectOption[] = [{ value: "0", label: "Walk In Customer" }].concat(
          list.map((c) => ({ value: String(c.id), label: c.name }))
        );
        const salesReps: SelectOption[] = reps.length
          ? reps.map((r) => ({ value: String(r.id), label: r.name }))
          : [{ value: "1", label: "Default Rep" }];

        const map: Record<string, Customer> = { "0": { id: 0, name: "Walk In Customer", mobile: "", address: "" } };
        list.forEach((c) => (map[String(c.id)] = c));

        setCustomersOptions(options);
        setRepsOptions(salesReps);
        setCustomersById(map);
        setInvoices(allReturns);
        // Optional: fetch next return number if you exposed /invoices/count
        const count = await fetchReturnCount();
        const nextReturnNum = count + 1;
        const padded = String(nextReturnNum).padStart(5, "0");
        setOrderNumber(`RET-${padded}`);
      } catch (e: any) {
        setCustomersError(e?.message || "Failed to load customers");
      } finally {
        setLoadingCustomers(false);
      }
    };
    loadAll();
  }, []);

  // clicking a return row → fetch detail → hydrate
  const handleReturnSelect = async (id: number) => {
    try {
      setIsLoadingReturn(true);
      const detail = await fetchReturnDetail(id);
      setLoadedReturn(detail);
    } catch (e: any) {
      alert(e?.message || "Failed to load return detail");
    } finally {
      setIsLoadingReturn(false);
    }
  };

  const handleClose = () => {
    if (invoiceItems.length > 0) {
      if (!window.confirm("Return has items. Are you sure you want to close?")) return;
    }
    router.push("/");
  };

  return (
    <DefaultLayout>
      <div className="flex h-[calc(100vh-88px)] overflow-hidden bg-[#dfe9f3] p-3">
        <SearchSidebar
          isOpen={isSidebarOpen}
          onToggle={() => setIsSidebarOpen(!isSidebarOpen)}
          customersOptions={customersOptions}
          invoices={invoices}
          onReturnSelect={handleReturnSelect}
        />
        <main className="ml-3 flex-1 overflow-hidden">
          {loadingCustomers ? (
            <div className="flex h-full items-center justify-center text-sm text-gray-600">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Loading customers...
            </div>
          ) : customersError ? (
            <div className="p-4 text-sm text-red-600">Customers error: {customersError}</div>
          ) : isLoadingReturn ? (
            <div className="flex h-full items-center justify-center text-sm text-gray-600">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Loading return...
            </div>
          ) : (
            <SaleReturn
              customersOptions={customersOptions}
              customersById={customersById}
              salesRepsOptions={repsOptions}
              orderNumber={orderNumber}
              setOrderNumber={setOrderNumber}
              onItemsChange={setInvoiceItems}
              onClose={handleClose}
              loadedReturn={loadedReturn}
            />
          )}
        </main>
      </div>
    </DefaultLayout>
  );
}
