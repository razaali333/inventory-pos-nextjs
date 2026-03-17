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
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";

import {
  Plus,
  Check,
  X as XIcon,
  FileText,
  Printer,
  Save,
  Trash2,
  Edit,
  ChevronsLeft,
  Search,
  ChevronLeft,
  ChevronRight,
  ChevronsUpDown,
} from "lucide-react";

/* ====================== Types & Helpers ====================== */

type SelectOption = { value: string; label: string };
type ProductOption = SelectOption & { price: number };

type EstimateItem = {
  id: string;
  item: string; // product id
  quantity: number; // positive for estimate
  uom: string;
  unitPrice: number;
  discount: number; // %
  netPrice: number;
  subTotal: number; // positive (qty * net)
};

type PrintableEstimateItem = {
  id: string;
  name: string;
  quantity: number;
  uom: string;
  unitPrice: number;
  discount: number;
  subTotal: number;
};

type PrintableEstimateData = {
  estimate: string;
  date: string;
  customer: string;
  items: PrintableEstimateItem[];
  totals: {
    qty: number;
    subTotal: number;
    itemDisc: number;
    totalAmount: number;
  };
};

const fmt = (n: number) =>
  n.toLocaleString("en-PK", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const qbWindowClass =
  "overflow-hidden rounded-sm border border-[#6e94b6] bg-[linear-gradient(180deg,#f8fbfe_0%,#dceaf6_100%)] shadow-[inset_0_1px_0_rgba(255,255,255,0.88),0_2px_6px_rgba(15,54,88,0.14)]";
const qbHeaderClass =
  "border-b border-[#6f94b3] bg-[linear-gradient(180deg,#d8ebfb_0%,#91b6d7_100%)] shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]";
const qbButtonClass =
  "rounded-sm border border-[#7ca1bf] bg-[linear-gradient(180deg,#fefefe,#d8e6f2)] text-[#234a68] shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] hover:border-[#6489aa] hover:bg-[linear-gradient(180deg,#ffffff,#cddfed)]";
const qbInputClass =
  "h-7 rounded-sm border border-[#7ca1bf] bg-white px-2 text-xs text-[#1f3f5b] shadow-[inset_0_1px_2px_rgba(15,54,88,0.08)] focus-visible:ring-1 focus-visible:ring-[#7da5c4]";

/* ====================== Mock Data ====================== */

const customers: SelectOption[] = [
  { value: "al-badar", label: "AL BADAR MEDICOSE" },
  { value: "walk-in", label: "Walk In Customer" },
  { value: "naaz", label: "NAAZ MEDICOSE" },
];

const salesReps: SelectOption[] = [
  { value: "default", label: "Default Rep" },
  { value: "john", label: "John Smith" },
  { value: "sarah", label: "Sarah Johnson" },
];

const uomOptions: SelectOption[] = [
  { value: "ea", label: "ea" },
  { value: "box", label: "box" },
  { value: "kg", label: "kg" },
];

const productOptions: ProductOption[] = [
  { value: "ac4-charcol", label: "AC4 CHARCOL", price: 408.0 },
  { value: "accu-check-active-meter", label: "ACCU CHECK ACTIVE METER", price: 3200.0 },
  { value: "abdominal-belt", label: "ABDOMINAL BELT", price: 250.0 },
];

const mockEstimates = [
  {
    estimateNumber: "EST-00013",
    date: "2024-05-10",
    customerValue: "naaz",
    total: 750,
    items: [
      {
        id: "prev1",
        item: "abdominal-belt",
        quantity: 3,
        uom: "ea",
        unitPrice: 250,
        discount: 0,
        netPrice: 250,
        subTotal: 750,
      },
    ],
  },
  {
    estimateNumber: "EST-00012",
    date: "2024-05-08",
    customerValue: "al-badar",
    total: 4216.0,
    items: [
      {
        id: "prev2",
        item: "ac4-charcol",
        quantity: 2,
        uom: "box",
        unitPrice: 408,
        discount: 0,
        netPrice: 408,
        subTotal: 816,
      },
      {
        id: "prev3",
        item: "accu-check-active-meter",
        quantity: 1,
        uom: "ea",
        unitPrice: 3400,
        discount: 0,
        netPrice: 3400,
        subTotal: 3400,
      },
    ],
  },
];


/* ====================== Printable (simple) ====================== */

const Printable = React.forwardRef<HTMLDivElement, { data: PrintableEstimateData }>(({ data }, ref) => {
  return (
    <div ref={ref} className="p-6 text-xs font-mono text-black bg-white">
      <div className="flex items-center justify-between">
        <h1 className="text-base font-bold">ESTIMATE / QUOTATION</h1>
        <span className="text-right">
          <div>Estimate #: {data.estimate}</div>
          <div>Date: {data.date}</div>
        </span>
      </div>

      <div className="mt-2">Customer: {data.customer}</div>
      <div className="mt-3 border-y border-dotted py-1 font-bold grid grid-cols-12 gap-2">
        <div className="col-span-6">Item</div>
        <div className="text-center col-span-1">Qty</div>
        <div className="text-center col-span-1">UOM</div>
        <div className="text-right col-span-2">Rate</div>
        <div className="text-right col-span-1">Disc</div>
        <div className="text-right col-span-1">Amount</div>
      </div>

      {data.items.map((it) => (
        <div key={it.id} className="border-b border-dotted py-1 grid grid-cols-12 gap-2">
          <div className="col-span-6">{it.name}</div>
          <div className="text-center col-span-1">{it.quantity}</div>
          <div className="text-center col-span-1">{it.uom}</div>
          <div className="text-right col-span-2">{fmt(it.unitPrice)}</div>
          <div className="text-right col-span-1">{it.discount.toFixed(0)}%</div>
          <div className="text-right col-span-1">{fmt(it.subTotal)}</div>
        </div>
      ))}

      <div className="mt-3 flex justify-end">
        <div className="w-56 space-y-1">
          <div className="flex justify-between">
            <span>Total Qty</span>
            <span>{data.totals.qty}</span>
          </div>
          <div className="flex justify-between">
            <span>Sub Total</span>
            <span>{fmt(data.totals.subTotal)}</span>
          </div>
          <div className="flex justify-between">
            <span>Item Discount</span>
            <span>{fmt(data.totals.itemDisc)}</span>
          </div>
          <div className="flex justify-between font-bold">
            <span>Total Amount</span>
            <span>{fmt(data.totals.totalAmount)}</span>
          </div>
        </div>
      </div>
    </div>
  );
});
Printable.displayName = "Printable";

/* ====================== Small Reusable UI ====================== */

function SearchableSelect({
  value,
  onValueChange,
  options,
  placeholder = "Select…",
}: {
  value: string;
  onValueChange: (v: string) => void;
  options: SelectOption[];
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const label = options.find((o) => o.value === value)?.label;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" role="combobox" className={`w-full justify-between ${qbInputClass}`}>
          <span className="truncate">{label ?? placeholder}</span>
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-60" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0">
        <Command>
          <CommandInput placeholder="Search…" />
          <CommandEmpty>No results.</CommandEmpty>
          <CommandGroup>
            {options.map((o) => (
              <CommandItem
                key={o.value}
                value={o.label}
                onSelect={() => {
                  onValueChange(o.value);
                  setOpen(false);
                }}
                className="cursor-pointer"
              >
                <Check
                  className={`mr-2 h-4 w-4 ${value === o.value ? "opacity-100" : "opacity-0"}`}
                />
                {o.label}
              </CommandItem>
            ))}
          </CommandGroup>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

function ItemCard({
  item,
  onEdit,
  onRemove,
}: {
  item: EstimateItem;
  onEdit: (it: EstimateItem, e: React.MouseEvent) => void;
  onRemove: (id: string, e: React.MouseEvent) => void;
}) {
  const name = productOptions.find((p) => p.value === item.item)?.label ?? "N/A";
  return (
    <div className="mb-2 rounded-lg border bg-white p-3 shadow-sm" onClick={(e) => onEdit(item, e)}>
      <div className="flex items-center justify-between border-b pb-2">
        <span className="text-sm font-bold">{name}</span>
        <div className="flex items-center gap-1">
          <Button size="icon" variant="ghost" className="h-6 w-6">
            <Edit className="h-3 w-3 text-blue-600" />
          </Button>
          <Button
            size="icon"
            variant="ghost"
            className="h-6 w-6"
            onClick={(e) => onRemove(item.id, e)}
          >
            <Trash2 className="h-3 w-3 text-red-600" />
          </Button>
        </div>
      </div>
      <div className="mt-2 grid grid-cols-2 text-xs">
        <div>Qty: {item.quantity}</div>
        <div className="text-right">UOM: {item.uom}</div>
        <div>Unit: {fmt(item.unitPrice)}</div>
        <div className="text-right">Disc: {item.discount.toFixed(2)}%</div>
        <div className="col-span-2 mt-1 border-t pt-1 font-semibold text-right">
          Amount: {fmt(item.subTotal)}
        </div>
      </div>
    </div>
  );
}

/* ====================== Overall Discount Dialog ====================== */

function DiscountDialog({
  open,
  onOpenChange,
  baseAmount,
  value,
  onApply,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  baseAmount: number;
  value: number;
  onApply: (n: number) => void;
}) {
  const [n, setN] = useState(value);
  useEffect(() => setN(value), [open, value]);
  const done = () => {
    onApply(Math.max(0, n || 0));
    onOpenChange(false);
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[380px]">
        <DialogHeader>
          <DialogTitle>Overall Discount</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 py-1">
          <div className="grid grid-cols-3 items-center gap-3">
            <Label className="text-right">Total Amount:</Label>
            <Input readOnly value={fmt(baseAmount)} className="col-span-2 h-8" />
          </div>
          <div className="grid grid-cols-3 items-center gap-3">
            <Label className="text-right">Discount:</Label>
            <Input
              type="number"
              value={n}
              onChange={(e) => setN(parseFloat(e.target.value) || 0)}
              className="col-span-2 h-8"
            />
          </div>
          <div className="grid grid-cols-3 items-center gap-3">
            <Label className="text-right font-semibold">Net Amount:</Label>
            <Input readOnly value={fmt(baseAmount - n)} className="col-span-2 h-8 font-semibold" />
          </div>
        </div>
        <DialogFooter>
          <Button onClick={done}>Done</Button>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ====================== Main Estimate Page ====================== */

export default function EstimatePage() {
  const router = useRouter();

  // Header fields
  const [customer, setCustomer] = useState<string>("al-badar");
  const [customerContact, setCustomerContact] = useState<string>("03068555515");
  const [salesRep, setSalesRep] = useState<string>("default");
  const [salesRepMobile, setSalesRepMobile] = useState<string>("");
  const [estimateNumber, setEstimateNumber] = useState<string>("EST-00014");
  const [date, setDate] = useState<string>(new Date().toISOString().split("T")[0]);

  // Items
  const [items, setItems] = useState<EstimateItem[]>([
    {
      id: "1",
      item: "ac4-charcol",
      quantity: 10,
      uom: "box",
      unitPrice: 408,
      discount: 0,
      netPrice: 408,
      subTotal: 4080,
    },
    {
      id: "2",
      item: "accu-check-active-meter",
      quantity: 2,
      uom: "ea",
      unitPrice: 3200,
      discount: 10,
      netPrice: 2880,
      subTotal: 5760,
    },
  ]);

  // Add/Edit state
  const blank: EstimateItem = {
    id: "",
    item: "",
    quantity: 1,
    uom: "ea",
    unitPrice: 0,
    discount: 0,
    netPrice: 0,
    subTotal: 0,
  };
  const [tempItem, setTempItem] = useState<EstimateItem>(blank);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showEditor, setShowEditor] = useState<boolean>(false);

  // Footer summary
  const [overallDiscount, setOverallDiscount] = useState<number>(0);
  const [paid, setPaid] = useState<number>(0);
  const [previousBalance, setPreviousBalance] = useState<number>(-309557.93);

  // Discount dialog state
  const [discountOpen, setDiscountOpen] = useState(false);

  // Sidebar search state
  const [searchEstimate, setSearchEstimate] = useState<string>("");
  const [searchCustomer, setSearchCustomer] = useState<string>("al-badar");

  // Totals
  const totals = items.reduce(
    (acc, it) => {
      acc.items += 1;
      acc.qty += it.quantity;
      acc.subTotal += it.unitPrice * it.quantity;
      acc.itemDisc += (it.unitPrice * it.quantity * it.discount) / 100;
      acc.total += it.subTotal;
      return acc;
    },
    { items: 0, qty: 0, subTotal: 0, itemDisc: 0, total: 0 }
  );

  const netTotal = totals.total - overallDiscount;
  const balance = netTotal - paid;
  const grandTotal = previousBalance + balance;

  // Editor helpers
  const openNew = () => {
    setEditingId(null);
    setTempItem({ ...blank, id: String(Date.now()) });
    setShowEditor(true);
  };

  const onSelectProduct = (v: string) => {
    const p = productOptions.find((x) => x.value === v);
    setTempItem((t) => ({
      ...t,
      item: v,
      unitPrice: p?.price ?? 0,
    }));
  };

  const applyItem = () => {
    if (!tempItem.item) return;

    const qty = Math.abs(tempItem.quantity || 1);
    const net = tempItem.unitPrice - (tempItem.unitPrice * (tempItem.discount || 0)) / 100;
    const sub = net * qty;

    const final: EstimateItem = {
      ...tempItem,
      quantity: qty,
      netPrice: net,
      subTotal: sub,
    };

    setItems((prev) =>
      editingId ? prev.map((r) => (r.id === editingId ? final : r)) : [...prev, final]
    );
    setShowEditor(false);
    setEditingId(null);
    setTempItem(blank);
  };

  const editItem = (it: EstimateItem, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingId(it.id);
    setTempItem({ ...it });
    setShowEditor(true);
  };

  const removeItem = (id: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setItems((prev) => prev.filter((r) => r.id !== id));
    if (editingId === id) {
      setShowEditor(false);
      setEditingId(null);
    }
  };

  const handleSearch = () => {
    alert("Search functionality is a placeholder.");
  };
  
  const loadEstimate = (estimateId: string) => {
    const estimate = mockEstimates.find((inv) => inv.estimateNumber === estimateId);
    if (estimate) {
      setEstimateNumber(estimate.estimateNumber);
      setDate(estimate.date);
      setCustomer(estimate.customerValue);
      setItems(estimate.items);
      setOverallDiscount(0);
      setPaid(0);
      setShowEditor(false);
      setEditingId(null);
      setSidebarOpen(false);
    }
  };

  /* -------- printing -------- */
  const printRef = useRef<HTMLDivElement>(null);
  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: `ESTIMATE-${estimateNumber}`,
  });
  const printData = {
    estimate: estimateNumber,
    date,
    customer: customers.find((c) => c.value === customer)?.label ?? "",
    items: items.map((i) => ({
      ...i,
      name: productOptions.find((p) => p.value === i.item)?.label ?? i.item,
    })),
    totals: {
      qty: totals.qty,
      subTotal: totals.subTotal,
      itemDisc: totals.itemDisc,
      totalAmount: netTotal,
    },
  };

  /* -------- sidebar state -------- */
  const [sidebarOpen, setSidebarOpen] = useState(false);

  /* ====================== Render ====================== */

  return (
    <DefaultLayout>
      <div className="flex h-[calc(100vh-88px)] overflow-hidden bg-[#dfe9f3] p-3">
      <aside
        className={`fixed inset-y-0 left-0 z-50 h-full border-r border-[#7e9fbb] bg-[linear-gradient(180deg,#f5f9fc_0%,#dbe7f2_100%)] transition-transform duration-300 md:relative md:z-auto md:h-full md:transition-all ${
          sidebarOpen ? "translate-x-0 md:w-64" : "-translate-x-full md:w-10 md:translate-x-0"
        }`}
      >
        {/* Expanded View Content */}
        {/* FIX: Changed from "invisible md:visible" to "hidden" to completely hide the content in collapsed mode on all screen sizes. */}
          <div className={`flex h-full flex-col ${!sidebarOpen && "hidden"}`}>
            <div className={`flex items-center justify-between px-2 py-2 ${qbHeaderClass}`}>
              <span className="text-sm font-semibold text-[#1f3f5b]">Search Estimates</span>
              <Button variant="ghost" size="icon" onClick={() => setSidebarOpen(false)} className="h-7 w-7">
                <ChevronsLeft className="h-4 w-4" />
              </Button>
            </div>
            <div className="flex-1 overflow-y-auto p-2">
              <div className="space-y-1.5">
                <div>
                  <label className="mb-1 block text-xs font-medium">Estimate #:</label>
                  <Input
                    className={qbInputClass}
                  value={searchEstimate}
                  onChange={(e) => setSearchEstimate(e.target.value)}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Customer:</label>
                <SearchableSelect
                  value={searchCustomer}
                  onValueChange={setSearchCustomer}
                  options={customers}
                />
              </div>
                <div className="flex flex-col gap-1.5">
                  <Button className="h-7 w-full text-[11px]" onClick={handleSearch}>
                    Search
                  </Button>
                </div>
              </div>

              <Separator className="my-3" />
              <div className="space-y-1.5">
                <h4 className="text-sm font-semibold">Recent Estimates</h4>
                <div className="space-y-1">
                {mockEstimates.map((est) => (
                  <div
                    key={est.estimateNumber}
                    onClick={() => loadEstimate(est.estimateNumber)}
                    className="cursor-pointer rounded-sm border border-transparent p-2 text-[11px] hover:border-[#c8d8e7] hover:bg-[#eef5fb]"
                  >
                    <div className="flex justify-between font-semibold">
                      <span>{est.estimateNumber}</span>
                      <span>{fmt(est.total)}</span>
                    </div>
                    <div className="text-muted-foreground">
                      {customers.find(c => c.value === est.customerValue)?.label}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
        
        {/* Collapsed View (Icon only) */}
        {!sidebarOpen && (
            <div className="absolute inset-0 hidden items-center justify-center bg-[#eef5fb] md:flex">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setSidebarOpen(true)}
              className="h-full w-full rounded-none"
              aria-label="Open search"
            >
              <Search className="h-5 w-5" />
            </Button>
          </div>
        )}
      </aside>

      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 md:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* MAIN */}
      <div className="ml-3 flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Toolbar */}
        <div className={`${qbWindowClass} flex-shrink-0`}>
          <div className={`px-3 py-2 ${qbHeaderClass}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="mr-1">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#31597b]">Sales</p>
                  <p className="text-sm font-semibold text-[#1f3f5b]">Estimate</p>
                </div>
                <Button size="sm" variant="outline" className={`h-7 px-2 text-[11px] ${qbButtonClass}`}>
                  <FileText className="mr-1 h-3 w-3" />
                  New
                </Button>
                <Button size="sm" variant="outline" className={`h-7 px-2 text-[11px] ${qbButtonClass}`} onClick={handlePrint}>
                  <Printer className="mr-1 h-3 w-3" />
                  Print
                </Button>
                <Button size="sm" variant="outline" className={`h-7 px-2 text-[11px] ${qbButtonClass}`}>
                  <Save className="mr-1 h-3 w-3" />
                  Save
                </Button>
                <Button size="sm" variant="outline" className={`h-7 px-2 text-[11px] ${qbButtonClass}`}>
                  <Save className="mr-1 h-3 w-3" />
                  Save &amp; New
                </Button>
                <Button size="sm" variant="outline" className={`h-7 px-2 text-[11px] ${qbButtonClass}`}>
                  <Save className="mr-1 h-3 w-3" />
                  Save &amp; Print
                </Button>
                <Button size="sm" variant="outline" className={`h-7 px-2 text-[11px] text-red-600 ${qbButtonClass}`} disabled>
                  <Trash2 className="mr-1 h-3 w-3" />
                  Delete
                </Button>
                <Button size="sm" variant="destructive" className="h-7 px-2 text-[11px]" onClick={() => router.push("/")}>
                  <XIcon className="mr-1 h-3 w-3" />
                  Close
                </Button>
              </div>

              <div className="flex items-center space-x-2">
                <Button
                  size="sm"
                  variant="outline"
                  className={`h-7 px-2 text-[11px] md:hidden ${qbButtonClass}`}
                  onClick={() => setSidebarOpen(true)}
                >
                  <Search className="mr-1 h-3 w-3" />
                  Search
                </Button>
                <div className="hidden lg:flex items-center space-x-1">
                  <Button size="sm" variant="outline" className={`h-7 px-2 text-[11px] ${qbButtonClass}`}>
                    <ChevronLeft className="mr-1 h-3 w-3" />
                    Prev
                  </Button>
                  <Button size="sm" variant="outline" className={`h-7 px-2 text-[11px] ${qbButtonClass}`}>
                    Next
                    <ChevronRight className="ml-1 h-3 w-3" />
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-auto pt-2">
          <div className="p-0">
            <Card className={`${qbWindowClass} overflow-hidden border-0 py-0 gap-0`}>
              <div className="border-b border-[#aac0d1] bg-[#eef5fb] p-2">
                <div className="grid grid-cols-12 gap-2">
                  <div className="col-span-12 space-y-1 lg:col-span-4">
                    <div>
                      <label className="mb-1 block text-xs font-medium">Customer</label>
                      <SearchableSelect
                        value={customer}
                        onValueChange={setCustomer}
                        options={customers}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">Contact Number</label>
                      <Input className={qbInputClass} value={customerContact} onChange={(e) => setCustomerContact(e.target.value)} />
                    </div>
                  </div>

                  <div className="hidden items-center justify-center lg:flex">
                    <Badge
                      variant="secondary"
                      className="border px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-blue-800 opacity-90"
                    >
                      ESTIMATE
                    </Badge>
                  </div>

                  <div className="col-span-12 space-y-1 lg:col-span-4">
                    <div>
                      <label className="mb-1 block text-xs font-medium">Sales Rep</label>
                      <SearchableSelect value={salesRep} onValueChange={setSalesRep} options={salesReps} />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">Sales Rep Mobile</label>
                      <Input className={qbInputClass} value={salesRepMobile} onChange={(e) => setSalesRepMobile(e.target.value)} />
                    </div>
                  </div>

                  <div className="col-span-12 space-y-1 lg:col-span-3 lg:col-start-10">
                    <div>
                      <label className="mb-1 block text-xs font-medium">Estimate #</label>
                      <Input className={qbInputClass} value={estimateNumber} onChange={(e) => setEstimateNumber(e.target.value)} />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">Date</label>
                      <Input type="date" className={qbInputClass} value={date} onChange={(e) => setDate(e.target.value)} />
                    </div>
                  </div>
                </div>
              </div>

              <div className="hidden border-b border-[#aac0d1] bg-[linear-gradient(180deg,#edf5fb_0%,#d8e7f3_100%)] md:block">
                <div className="grid min-w-[880px] grid-cols-12 gap-2 px-2 py-1.5 text-[11px] font-semibold text-[#45617a]">
                  <div className="col-span-5">Item</div>
                  <div className="col-span-1 text-center">Qty</div>
                  <div className="col-span-1 text-center">UOM</div>
                  <div className="col-span-2 text-right">Rate</div>
                  <div className="col-span-1 text-right">% Disc</div>
                  <div className="col-span-2 text-right">Amount</div>
                </div>
              </div>

              <div className="min-h-[300px] bg-[#f5f8fb] md:bg-transparent" onClick={() => !showEditor && openNew()}>
                {showEditor && (
                  <div className="border-b border-[#aac0d1] bg-[#eef5fb] px-2 py-2">
                    <div className="grid grid-cols-4 gap-1.5 md:grid-cols-12">
                      <div className="col-span-4 md:col-span-5">
                        <label className="mb-1 block text-xs">Item</label>
                        <SearchableSelect value={tempItem.item} onValueChange={onSelectProduct} options={productOptions} />
                      </div>
                      <div className="col-span-2 md:col-span-1">
                        <label className="mb-1 block text-xs">Qty</label>
                        <Input
                          type="number" className={`${qbInputClass} text-center`} value={tempItem.quantity}
                          onChange={(e) => setTempItem((t) => ({...t, quantity: Math.abs(parseFloat(e.target.value) || 1)}))}
                        />
                      </div>
                      <div className="col-span-2 md:col-span-1">
                        <label className="mb-1 block text-xs">UOM</label>
                        <SearchableSelect value={tempItem.uom} onValueChange={(v) => setTempItem((t) => ({ ...t, uom: v }))} options={uomOptions} />
                      </div>
                      <div className="col-span-2 md:col-span-2">
                        <label className="mb-1 block text-xs">Unit Price</label>
                        <Input type="number" className={`${qbInputClass} text-right`} value={tempItem.unitPrice} step="0.01"
                          onChange={(e) => setTempItem((t) => ({ ...t, unitPrice: parseFloat(e.target.value) || 0 }))}
                        />
                      </div>
                      <div className="col-span-2 md:col-span-1">
                        <label className="mb-1 block text-xs">Disc %</label>
                        <Input type="number" className={`${qbInputClass} text-right`} value={tempItem.discount} step="0.01"
                          onChange={(e) => setTempItem((t) => ({ ...t, discount: parseFloat(e.target.value) || 0 }))}
                        />
                      </div>
                      <div className="col-span-2 md:col-span-2">
                        <label className="mb-1 block text-xs">Sub-Total</label>
                        <div className="flex h-7 items-center justify-end rounded-sm border border-[#8eaac2] bg-white px-2 text-xs font-bold text-[#1f3f5b]">
                          {fmt((tempItem.unitPrice - (tempItem.unitPrice * (tempItem.discount || 0)) / 100) * (tempItem.quantity || 1))}
                        </div>
                      </div>
                    </div>
                    <div className="mt-2 flex gap-2">
                      <Button size="sm" className="h-7 px-2.5 text-[11px]" onClick={applyItem}> {editingId ? "Update" : "Add"} </Button>
                      <Button size="sm" variant="outline" className={`h-7 px-2.5 text-[11px] ${qbButtonClass}`} onClick={() => { setShowEditor(false); setEditingId(null); setTempItem(blank); }}> Cancel </Button>
                    </div>
                  </div>
                )}
                <div className="p-1 md:min-w-[880px] md:p-0">
                  {items.length === 0 && !showEditor ? (
                    <div className="flex h-20 cursor-pointer flex-col items-center justify-center text-sm text-muted-foreground" onClick={openNew}>
                      <span>No items have been added to this estimate.</span>
                      <span className="mt-1 flex items-center font-semibold text-blue-600"> <Plus className="mr-1 h-4 w-4" /> Add Item </span>
                    </div>
                  ) : (
                    items.map((row) => (
                      <React.Fragment key={row.id}>
                        <div className="block md:hidden"> <ItemCard item={row} onEdit={editItem} onRemove={removeItem} /> </div>
                        <div className="hidden cursor-pointer grid-cols-12 items-center gap-2 border-b border-[#d6e2ec] px-2 py-1 hover:bg-[#eef5fb] md:grid" onClick={(e) => editItem(row, e)}>
                          <div className="col-span-5 text-xs"> {productOptions.find((p) => p.value === row.item)?.label ?? row.item} </div>
                          <div className="col-span-1 text-center text-xs">{row.quantity}</div>
                          <div className="col-span-1 text-center text-xs">{row.uom}</div>
                          <div className="col-span-2 text-right text-xs">{fmt(row.unitPrice)}</div>
                          <div className="col-span-1 text-right text-xs">{row.discount.toFixed(2)}%</div>
                          <div className="col-span-2 flex items-center justify-end text-right text-xs font-semibold">
                            <span>{fmt(row.subTotal)}</span>
                            <Button size="icon" variant="ghost" className="ml-1 h-5 w-5" onClick={(e) => removeItem(row.id, e)}> <XIcon className="h-3 w-3 text-red-500" /> </Button>
                          </div>
                        </div>
                      </React.Fragment>
                    ))
                  )}
                </div>
              </div>

              <div className="border-t border-[#aac0d1] bg-[#eef5fb] p-2">
                <div className="grid grid-cols-1 gap-2 lg:grid-cols-12">
                  <div className="hidden lg:block lg:col-span-8">
                    <label className="mb-1 block text-xs font-medium">Notes / Terms</label>
                    <textarea className="h-20 w-full resize-none rounded-sm border border-[#8eaac2] p-2 text-xs text-[#1f3f5b]" />
                  </div>
                  <div className="lg:col-span-4">
                    <Card className="border-[#8eaac2] shadow-none">
                      <CardContent className="space-y-0.5 p-2 text-xs">
                        <div className="flex justify-between"> <span>Total Items</span> <span>{totals.items}</span> </div>
                        <div className="flex justify-between"> <span>Total Quantities</span> <span>{totals.qty}</span> </div>
                        <div className="flex justify-between"> <span>Sub Total</span> <span>{fmt(totals.subTotal)}</span> </div>
                        <div className="flex justify-between"> <span>Total Item Discount</span> <span>{fmt(totals.itemDisc)}</span> </div>
                         <div className="mx-[-4px] flex cursor-pointer justify-between rounded px-1 py-0.5 hover:bg-muted" onClick={() => setDiscountOpen(true)}>
                          <span>Overall Discount</span>
                          <span>{fmt(overallDiscount)}</span>
                        </div>
                        <Separator />
                        <div className="flex justify-between font-semibold"> <span>Total Amount</span> <span>{fmt(netTotal)}</span> </div>
                        <div className="flex items-center justify-between"> <span>Paid / Advance</span>
                           <Input type="number" className={`${qbInputClass} w-24 text-right`} value={paid} onChange={(e) => setPaid(Math.max(0, parseFloat(e.target.value) || 0))} />
                        </div>
                        <div className="flex justify-between"> <span>Previous Balance</span>
                           <Input type="number" className={`${qbInputClass} w-24 text-right`} value={previousBalance} onChange={(e) => setPreviousBalance(parseFloat(e.target.value) || 0)} />
                        </div>
                        <div className="flex justify-between text-sm font-bold text-blue-700"> <span>Grand Total</span> <span>{fmt(grandTotal)}</span> </div>
                      </CardContent>
                    </Card>
                  </div>
                </div>
              </div>
            </Card>
          </div>
        </div>
      </div>

      <DiscountDialog
        open={discountOpen} onOpenChange={setDiscountOpen} baseAmount={totals.total} value={overallDiscount} onApply={setOverallDiscount}
      />

       <div style={{ position: "absolute", left: "-9999px" }}>
         <Printable ref={printRef} data={printData} />
       </div>
      </div>
    </DefaultLayout>
  );
}
