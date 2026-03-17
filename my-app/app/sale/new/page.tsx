"use client";

import React, { useState, useEffect, useRef, useCallback, useMemo } from "react";
import dynamic from "next/dynamic";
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
  Plus,
  Check,
  X as XIcon,
  FileText,
  Printer,
  Save as SaveIcon,
  Trash2,
  ChevronLeft,
  ChevronRight,
  ChevronsUpDown,
  Loader2,
  Star,
} from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { DiscountModal } from "./_components/DiscountModal";
import { InvoiceItemCard } from "./_components/InvoiceItemCard";
import { LoadingSkeleton } from "./_components/LoadingSkeleton";
import { PrintableInvoice } from "./_components/PrintableInvoice";
import { SearchableSelect } from "./_components/SearchableSelect";

/* =========================
   Types
   ========================= */

const SearchSidebar = dynamic(
  () => import("./_components/SearchSidebar").then((mod) => mod.SearchSidebar),
  { ssr: false }
);

interface InvoiceItem {
  id: string;
  item: string;
  itemName?: string;
  quantity: number;
  uom: string;
  uomId?: number | null;
  unitPrice: number;
  discount: number;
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
  sprice: number;
  nprice: number;
  qtyOnHand: number;
  units: UnitOption[];
  unitsLoaded?: boolean;
};
type InvoiceSummary = {
  id: number;
  order_no: string;
  customer: string;
  date: string;
};
type LoadedInvoice = {
  invoiceId: string;
  orderNumber: string;
  dateISO: string;
  dueDateISO: string;
  customerId: string;
  salesRepId: string;
  invoiceDiscount: number;
  paidAmount: number;
  items: InvoiceItem[];
};
type LooseRecord = Record<string, unknown>;

function asRecord(value: unknown): LooseRecord {
  return typeof value === "object" && value !== null ? (value as LooseRecord) : {};
}

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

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
   Async item search
   ========================= */

type Option = { value: string; label: string; price?: number };

async function searchItems(q = "", page = 1, limit = 20) {
  const params = new URLSearchParams({ q, page: String(page), limit: String(limit) });
  const res = await fetch(`${API_BASE}/items/search?${params.toString()}`, { cache: "no-store" });
  if (!res.ok) throw new Error(`Search failed (${res.status})`);
  const json = (await res.json()) as unknown;
  const root = asRecord(json);
  const list = Array.isArray(json) ? json : ((root.items ?? root.data ?? root.result ?? root.rows ?? []) as unknown[]);
  const total = Number(root.totalCount ?? root.total ?? list.length);

  const items: Option[] = list
    .map((r) => {
      const record = asRecord(r);
      return {
        value: String(record.id ?? record.item_id ?? record.code),
        label: String(record.item ?? record.item_name ?? record.name ?? record.product_name ?? "").trim(),
        price: safeNum(record.sprice ?? record.sale_price ?? record.price ?? record.unit_price ?? record.nprice ?? record.normal_price, 0),
      };
    })
    .filter((r) => r.value && r.label);

  return { items, total };
}

/* Item detail fetching */
function pluckUnitsFromAnyShape(raw: unknown): UnitOption[] {
  const buckets: unknown[][] = [];
  const record = asRecord(raw);
  const data = asRecord(record.data);
  const result = asRecord(record.result);

  if (Array.isArray(raw)) buckets.push(raw);
  if (Array.isArray(record.item_units)) buckets.push(record.item_units as unknown[]);
  if (Array.isArray(record.units)) buckets.push(record.units as unknown[]);
  if (Array.isArray(data.item_units)) buckets.push(data.item_units as unknown[]);
  if (Array.isArray(result.item_units)) buckets.push(result.item_units as unknown[]);
  if (Array.isArray(record.rows)) buckets.push(record.rows as unknown[]);
  if (Array.isArray(record.items)) buckets.push(record.items as unknown[]);
  if (Array.isArray(data.rows)) buckets.push(data.rows as unknown[]);

  const flat = buckets.flat();
  const mapped: UnitOption[] = flat
    .map((u) => {
      const unit = asRecord(u);
      return {
        id: Number(unit.unit_id ?? unit.uom_id ?? unit.id ?? 0),
        name: String(unit.unit_name ?? unit.uom_name ?? unit.name ?? "").trim(),
        conv_from: safeNum(unit.conv_from ?? unit.factor ?? 1, 1),
        sprice: safeNum(unit.sprice ?? unit.sale_price ?? unit.price ?? 0, 0),
        nprice: safeNum(unit.nprice ?? unit.normal_price ?? 0, 0),
      };
    })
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
  const label = String((p && (p.item ?? p.item_name ?? p.name)) ?? labelHint ?? "").trim();
  const units = pluckUnitsFromAnyShape(p);
  const sprice = safeNum(p?.sprice ?? p?.sale_price, 0);
  const nprice = safeNum(p?.nprice ?? p?.normal_price, 0);
  const qtyOnHand = safeNum(p?.qtyOnHand ?? 0);
  const price = sprice || (units[0]?.sprice ?? 0) || nprice || safeNum(priceHint, 0);
  return { id: Number(p?.id ?? id), label, price, units, sprice, nprice, qtyOnHand, unitsLoaded: false };
}

function mapServerLineToInvoiceItem(line: unknown, idx: number): InvoiceItem {
  const record = asRecord(line);
  const qty = safeNum(record.item_quantity ?? record.qty ?? record.quantity, 1);
  const unitPrice = safeNum(record.unit_price ?? record.price ?? record.sprice ?? 0);
  const discountPct = safeNum(record.discount ?? record.disc_pct ?? 0);
  const netPrice = unitPrice - (unitPrice * discountPct) / 100;
  const subTotal = netPrice * qty;
  const uomName = String(record.unit_name ?? record.uom ?? record.uom_name ?? "").trim() || "";
  const uomId = Number(record.unit_id ?? record.uom_id ?? 0) || null;
  const itemId = String(record.item_id ?? record.id ?? record.code ?? "0");

  return {
    id: `${Date.now()}_${idx}`,
    item: itemId,
    itemName: String(record.item_name ?? record.name ?? "").trim(),
    quantity: qty,
    uom: uomName || (uomId ? String(uomId) : ""),
    uomId,
    unitPrice,
    discount: discountPct,
    netPrice,
    subTotal,
  };
}

async function fetchInvoiceDetail(invId: number | string): Promise<LoadedInvoice> {
  const candidates = [
    `${API_BASE}/invoices/${invId}`,
    `${API_BASE}/invoices/detail?id=${invId}`,
    `${API_BASE}/invoices/show/${invId}`,
    `${API_BASE}/invoices/getById?id=${invId}`,
  ];

  let json: unknown = null;
  for (const url of candidates) {
    try {
      const res = await fetch(url, { cache: "no-store" });
      if (!res.ok) continue;
      json = await res.json();
      if (json) break;
    } catch { /* ignore */ }
  }
  if (!json) throw new Error("Invoice detail not found");

  const jsonRecord = asRecord(json);
  const inv = asRecord(jsonRecord.data ?? jsonRecord.invoice ?? jsonRecord.result ?? jsonRecord.row ?? jsonRecord);
  const linesArr =
    (Array.isArray(inv.trans) && inv.trans) ||
    (Array.isArray(inv.items) && inv.items) ||
    (Array.isArray(inv.details) && inv.details) ||
    (Array.isArray(jsonRecord.items) && jsonRecord.items) ||
    (Array.isArray(jsonRecord.rows) && jsonRecord.rows) ||
    [];

  const items: InvoiceItem[] = linesArr.map((ln, i: number) =>
    mapServerLineToInvoiceItem(ln, i)
  );

  const invoiceId = String(inv?.invoice_id ?? inv?.inv_id ?? inv?.id ?? invId);
  const orderNumber = String(inv?.order_no_ui ?? inv?.order_no ?? inv?.invoice_no ?? `INV-${invoiceId}`).trim();
  const soDateAny = inv?.so_date ?? inv?.date ?? inv?.created_at ?? inv?.invoice_date ?? "";
  const dueDateAny = inv?.so_due_date ?? inv?.due_date ?? inv?.payment_due ?? "";
  const dateISO = anyToISO(String(soDateAny));
  const dueDateISO = dueDateAny ? anyToISO(String(dueDateAny)) : dateISO;
  const customerId = String(inv?.customer_id ?? inv?.cust_id ?? inv?.client_id ?? "0");
  const salesRepId = String(inv?.so_salesrep ?? inv?.salesrep_id ?? inv?.sales_rep_id ?? "1");
  const invoiceDiscount = safeNum(inv?.so_discount_invoice ?? inv?.invoice_discount ?? inv?.discount ?? 0, 0);
  const paidAmount = safeNum(inv?.so_paid ?? inv?.paid ?? inv?.amount_paid ?? 0, 0);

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
  };
}

/* =========================
   Async select (items)
   ========================= */

const AsyncItemSelect = React.memo(function AsyncItemSelect({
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
  }, [open]);

  useEffect(() => {
    if (!open) return;
    setPage(1);
    load(true);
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
});

/* =========================
   OPTIMIZED API helpers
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

// OPTIMIZED: Load minimal customer data (id, name only)
async function fetchCustomersMinimal(): Promise<Customer[]> {
  try {
    const res = await fetch(`${API_BASE}/customers/allCustomers?minimal=true&limit=100`, {
      method: "GET",
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`Failed (${res.status})`);
    const json = (await res.json()) as unknown;
    const root = asRecord(json);
    const arr: unknown[] = Array.isArray(json) ? json : ((root.data ?? root.customers ?? root.result ?? root.rows ?? []) as unknown[]);
    
    return arr
      .map((c) => {
        const customer = asRecord(c);
        return {
          id: Number(customer.id ?? customer.customer_id ?? 0),
          name: String(customer.name ?? customer.customer_name ?? "").trim(),
          mobile: null,
          address: null,
        };
      })
      .filter((c: Customer) => Number.isFinite(c.id) && !!c.name);
  } catch {
    return [];
  }
}

async function fetchSaleReps(): Promise<SalesRep[]> {
  try {
    const res = await fetch(`${API_BASE}/salesreps/all`, { method: "GET", cache: "no-store" });
    if (!res.ok) throw new Error(String(res.status));
    const json = (await res.json()) as unknown;
    const root = asRecord(json);
    const arr: unknown[] = Array.isArray(json) ? json : ((root.data ?? root.salesreps ?? root.result ?? root.rows ?? []) as unknown[]);
    return arr
      .map((s) => {
        const salesRep = asRecord(s);
        return {
          id: Number(salesRep.id ?? salesRep.salesrep_id ?? 0),
          name: String(salesRep.name ?? salesRep.salesrep_name ?? "").trim(),
        };
      })
      .filter((s: SalesRep) => Number.isFinite(s.id) && !!s.name);
  } catch {
    return [{ id: 1, name: "Default Rep" }];
  }
}

// OPTIMIZED: Paginated invoices
async function fetchInvoicesPaginated(page = 1, limit = 50): Promise<{ invoices: InvoiceSummary[]; hasMore: boolean }> {
  try {
    const res = await fetch(`${API_BASE}/invoices/all?page=${page}&limit=${limit}`, { cache: "no-store" });
    if (!res.ok) throw new Error(`Failed (${res.status})`);
    const json = (await res.json()) as unknown;
    const root = asRecord(json);
    const arr: unknown[] = Array.isArray(json) ? json : ((root.data ?? root.invoices ?? root.result ?? root.rows ?? []) as unknown[]);
    
    const invoices = arr.map((inv) => {
      const invoice = asRecord(inv);
      return {
        id: Number(invoice.id ?? invoice.invoice_id ?? 0),
        order_no: String(invoice.order_no ?? invoice.invoice_no ?? "").trim(),
        customer: String(invoice.customer ?? invoice.customer_name ?? "").trim(),
        date: String(invoice.date ?? invoice.created_at ?? "").split("T")[0],
      };
    });
    
    return {
      invoices,
      hasMore: invoices.length >= limit,
    };
  } catch {
    return { invoices: [], hasMore: false };
  }
}

async function fetchInvoiceCount(): Promise<number> {
  try {
    const res = await fetch(`${API_BASE}/invoices/count`, { method: "GET", cache: "no-store" });
    if (!res.ok) return 0;
    const json = await res.json();
    if (typeof json === 'number') return json;
    if (json && typeof json.count === 'number') return json.count;
    if (json && typeof json.total === 'number') return json.total;
    return 0;
  } catch {
    return 0;
  }
}

async function saveInvoice(payload: unknown): Promise<SaveResponse> {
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
   Main Sales Invoice Component (mostly unchanged, memoized)
   ========================= */

const SalesInvoice = React.memo(function SalesInvoice({
  onItemsChange,
  onClose,
  customersOptions,
  customersById,
  salesRepsOptions,
  orderNumber,
  setOrderNumber,
  loadedInvoice,
}: {
  onItemsChange?: (items: InvoiceItem[]) => void;
  onClose?: () => void;
  customersOptions: SelectOption[];
  customersById: Record<string, Customer>;
  salesRepsOptions: SelectOption[];
  orderNumber: string;
  setOrderNumber: React.Dispatch<React.SetStateAction<string>>;
  loadedInvoice?: LoadedInvoice | null;
}) {
  const [customerId, setCustomerId] = useState<string>("0");
  const [salesRep, setSalesRep] = useState(salesRepsOptions[0]?.value || "1");
  const [status, setStatus] = useState<"open" | "unpaid" | "partial" | "paid">("open");
  const [date, setDate] = useState<string>("");
  const [dueDate, setDueDate] = useState<string>("");
  const [items, setItems] = useState<InvoiceItem[]>([]);
  const [showItemSelector, setShowItemSelector] = useState(false);
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [invoiceDiscount, setInvoiceDiscount] = useState(0);
  const [isDiscountModalOpen, setIsDiscountModalOpen] = useState(false);
  const [paidAmount, setPaidAmount] = useState(0);
  const [isSaving, setIsSaving] = useState(false);
  const [invoiceId, setInvoiceId] = useState<string>("0");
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

  useEffect(() => {
    onItemsChange?.(items);
  }, [items, onItemsChange]);

  const selectedCustomer: Customer | null = customerId && customersById[customerId] ? customersById[customerId] : null;

  const resolveItemName = useCallback((id: string) => productCache[id]?.label ?? id, [productCache]);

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
        unitPrice: u ? (u.sprice || u.nprice) : (prev.unitPrice || detail?.price || 0),
      }));
    } catch {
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

  const totals = useMemo(() => 
    items.reduce(
      (acc, item) => ({
        totalItems: acc.totalItems + 1,
        totalQuantities: acc.totalQuantities + item.quantity,
        totalUnitAmount: acc.totalUnitAmount + item.unitPrice * item.quantity,
        totalItemDiscount: acc.totalItemDiscount + (item.unitPrice * item.quantity * item.discount) / 100,
        total: acc.total + item.subTotal,
      }),
      { totalItems: 0, totalQuantities: 0, totalUnitAmount: 0, totalItemDiscount: 0, total: 0 }
    ), [items]
  );

  const subTotalAfterItemDiscounts = totals.total;
  const netTotal = subTotalAfterItemDiscounts - invoiceDiscount;
  const balanceDue = netTotal - paidAmount;

  const printComponentRef = useRef<HTMLDivElement>(null);
  const handlePrint = useReactToPrint({
    contentRef: printComponentRef,
    documentTitle: `S-INVOICE-${orderNumber}`,
  });

  const preparePrintData = useCallback(() => ({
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
  }), [selectedCustomer, orderNumber, salesRepsOptions, salesRep, date, items, resolveItemName, totals, invoiceDiscount, netTotal, paidAmount]);

  const buildInvoicePayload = useCallback(() => {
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
        type: 1,
        normal_price: unit?.nprice ?? detail?.price ?? it.unitPrice,
      };
    });

    const so_date = date ? isoToDDMMYYYY(date) : todayDDMMYYYY();
    const so_due_date = dueDate ? isoToDDMMYYYY(dueDate) : todayDDMMYYYY();

    const data = {
      so_hidden_id: invoiceId,
      so_type: "0",
      customer_id: selectedCustomer?.id ?? 0,
      customer_contact: selectedCustomer?.name ?? "Walk In Customer",
      customer_mobile: selectedCustomer?.mobile ?? "",
      so_datetime_hidden,
      so_date,
      so_due_date,
      so_order_status: 2,
      so_status_val: 2,
      so_salesrep: salesRepToId(salesRep, salesRepsOptions),
      so_total: totals.total,
      so_discount: totals.totalItemDiscount,
      so_discount_invoice: invoiceDiscount,
      so_paid: paidAmount,
      so_payment_id: 1,
      so_remarks: "",
      so_allow_print: 1,
      so_allow_email: 0,
      prev_total_balance: 0,
      order_no_ui: orderNumber,
    };

    return { save_new: invoiceId === "0" ? 1 : 0, data, trans };
  }, [invoiceId, selectedCustomer, date, dueDate, salesRep, salesRepsOptions, totals, invoiceDiscount, paidAmount, orderNumber, items, productCache]);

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
      const payload = buildInvoicePayload();
      const res = await saveInvoice(payload);
      if (typeof res.invoice_id === "number") {
        setInvoiceId(String(res.invoice_id));
      }
      if (typeof res.inv_no === "number") {
        const padded = String(res.inv_no).padStart(5, "0");
        setOrderNumber(`INV-${padded}`);
      }

      if (paidAmount === 0 && netTotal > 0) setStatus("unpaid");
      else if (paidAmount > 0 && paidAmount < netTotal) setStatus("partial");
      else if (paidAmount >= netTotal && netTotal > 0) setStatus("paid");
      else setStatus("open");
      alert(res.msg || "Saved successfully.");

    } catch (err: unknown) {
      console.error(err);
      alert(getErrorMessage(err, "Save failed"));
    } finally {
      setIsSaving(false);
    }
  };

  let badgeLabel = "OPEN";
  let badgeClass = "text-xl px-6 py-3 font-bold border-2 opacity-90";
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
    if (!loadedInvoice) return;

    setInvoiceId(loadedInvoice.invoiceId);
    setOrderNumber(loadedInvoice.orderNumber);
    setDate(loadedInvoice.dateISO || isoToday());
    setDueDate(loadedInvoice.dueDateISO || loadedInvoice.dateISO || isoToday());
    setCustomerId(loadedInvoice.customerId || "0");

    const repExists = salesRepsOptions.some(r => r.value === loadedInvoice.salesRepId);
    if (repExists) setSalesRep(loadedInvoice.salesRepId);

    setInvoiceDiscount(loadedInvoice.invoiceDiscount || 0);
    setPaidAmount(loadedInvoice.paidAmount || 0);
    setItems(loadedInvoice.items || []);
    setShowItemSelector(false);
    setSelectedItemId(null);
  }, [loadedInvoice, salesRepsOptions, setOrderNumber]);

  return (
    <div className="flex h-full flex-col overflow-hidden bg-[#e9f1f7]">
      <div className={`${qbWindowClass} flex-shrink-0`}>
        <div className={`px-3 py-2 ${qbHeaderClass}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#31597b]">Sales</p>
                <h1 className="text-base font-semibold text-[#1f3f5b]">Sale Invoice</h1>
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
                    setOrderNumber("INV-NEW");
                    setInvoiceId("0");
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
                <Badge variant="secondary" className={badgeClass}>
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

          {/* Items section - same as before */}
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
                      <div className="mx-[-4px] flex cursor-pointer justify-between rounded px-1 py-0.5 text-red-600 hover:bg-gray-100" onClick={() => setIsDiscountModalOpen(true)}>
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
        <PrintableInvoice ref={printComponentRef} invoiceData={preparePrintData()} />
      </div>
    </div>
  );
});

/* =========================
   OPTIMIZED Page layout
   ========================= */

export default function SalesPageLayout() {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [invoiceItems, setInvoiceItems] = useState<InvoiceItem[]>([]);
  const [customersOptions, setCustomersOptions] = useState<SelectOption[]>([{ value: "0", label: "Walk In Customer" }]);
  const [repsOptions, setRepsOptions] = useState<SelectOption[]>([{ value: "1", label: "Default Rep" }]);
  const [customersById, setCustomersById] = useState<Record<string, Customer>>({
    "0": { id: 0, name: "Walk In Customer", mobile: "", address: "" },
  });
  const [loadingInitial, setLoadingInitial] = useState(true);
  const [orderNumber, setOrderNumber] = useState<string>("INV-00001");
  const [invoices, setInvoices] = useState<InvoiceSummary[]>([]);
  const [invoicePage, setInvoicePage] = useState(1);
  const [hasMoreInvoices, setHasMoreInvoices] = useState(false);
  const [isLoadingMoreInvoices, setIsLoadingMoreInvoices] = useState(false);
  const [loadedInvoice, setLoadedInvoice] = useState<LoadedInvoice | null>(null);
  const [isLoadingInvoice, setIsLoadingInvoice] = useState(false);

  const router = useRouter();

  // OPTIMIZED: Load only critical data on mount
  useEffect(() => {
    const loadCritical = async () => {
      try {
        setLoadingInitial(true);

        // Load only customers and reps (no invoices yet!)
        const [list, reps, count] = await Promise.all([
          fetchCustomersMinimal(),
          fetchSaleReps(),
          fetchInvoiceCount(),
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

        const nextInvoiceNum = count + 1;
        const padded = String(nextInvoiceNum).padStart(5, "0");
        setOrderNumber(`INV-${padded}`);
      } catch (e: unknown) {
        console.error("Failed to load initial data:", e);
      } finally {
        setLoadingInitial(false);
      }
    };
    loadCritical();
  }, []);

  // OPTIMIZED: Load invoices only when sidebar opens
  useEffect(() => {
    if (isSidebarOpen && invoices.length === 0 && !isLoadingMoreInvoices) {
      loadInvoices();
    }
  }, [isSidebarOpen]);

  const loadInvoices = async () => {
    try {
      setIsLoadingMoreInvoices(true);
      const { invoices: newInvoices, hasMore } = await fetchInvoicesPaginated(invoicePage, 50);
      setInvoices(prev => [...prev, ...newInvoices]);
      setHasMoreInvoices(hasMore);
      setInvoicePage(prev => prev + 1);
    } catch (e) {
      console.error("Failed to load invoices:", e);
    } finally {
      setIsLoadingMoreInvoices(false);
    }
  };

  const handleInvoiceSelect = async (id: number) => {
    try {
      setIsLoadingInvoice(true);
      const detail = await fetchInvoiceDetail(id);
      setLoadedInvoice(detail);
    } catch (e: unknown) {
      alert(getErrorMessage(e, "Failed to load invoice detail"));
    } finally {
      setIsLoadingInvoice(false);
    }
  };

  const handleClose = () => {
    if (invoiceItems.length > 0) {
      if (!window.confirm("Invoice has items. Are you sure you want to close?")) return;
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
          onInvoiceSelect={handleInvoiceSelect}
          hasMoreInvoices={hasMoreInvoices}
          onLoadMoreInvoices={loadInvoices}
          isLoadingMoreInvoices={isLoadingMoreInvoices}
        />
        <main className="ml-3 flex-1 overflow-hidden">
          {loadingInitial ? (
            <LoadingSkeleton />
          ) : isLoadingInvoice ? (
            <div className="flex h-full items-center justify-center text-sm text-gray-600">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Loading invoice...
            </div>
          ) : (
            <SalesInvoice
              customersOptions={customersOptions}
              customersById={customersById}
              salesRepsOptions={repsOptions}
              orderNumber={orderNumber}
              setOrderNumber={setOrderNumber}
              onItemsChange={setInvoiceItems}
              onClose={handleClose}
              loadedInvoice={loadedInvoice}
            />
          )}
        </main>
      </div>
    </DefaultLayout>
  );
}
