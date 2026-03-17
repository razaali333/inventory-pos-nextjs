// app/orders/page.tsx
"use client";

import * as React from "react";
import Link from "next/link";
import { useMemo, useState } from "react";
import DefaultLayout from "@/components/Layouts/DefaultLaout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

// 🔎 shadcn "search dropdown" pieces
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
} from "@/components/ui/command";
import { Check, ChevronsUpDown, X as XIcon } from "lucide-react";

/* ======================= Types ======================= */

type Status = "All" | "Paid" | "Un-Paid";

type OrderRow = {
  order: string;
  orderDate: string; // ISO: "YYYY-MM-DD"
  status: Exclude<Status, "All">;
  customer: string;
  dueDate: string; // ISO
  total: number;
  paid: number;
};

type Option = { value: string; label: string };

const qbWindowClass =
  "overflow-hidden rounded-sm border border-[#6e94b6] bg-[linear-gradient(180deg,#f8fbfe_0%,#dceaf6_100%)] shadow-[inset_0_1px_0_rgba(255,255,255,0.88),0_2px_6px_rgba(15,54,88,0.14)]";
const qbHeaderClass =
  "border-b border-[#6f94b3] bg-[linear-gradient(180deg,#d8ebfb_0%,#91b6d7_100%)] shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]";
const qbButtonClass =
  "rounded-sm border border-[#7ca1bf] bg-[linear-gradient(180deg,#fefefe,#d8e6f2)] text-[#234a68] shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] hover:border-[#6489aa] hover:bg-[linear-gradient(180deg,#ffffff,#cddfed)]";
const qbInputClass =
  "h-7 rounded-sm border border-[#7ca1bf] bg-white px-2 text-xs text-[#1f3f5b] shadow-[inset_0_1px_2px_rgba(15,54,88,0.08)] focus-visible:ring-1 focus-visible:ring-[#7da5c4]";

/* ======================= Mock Data ======================= */

const ORDERS: OrderRow[] = [
  { order: "INV-14", orderDate: "2025-08-22", status: "Paid",    customer: "Walk In Customer (Contact Number)", dueDate: "2025-08-29", total: 250.0,    paid: 250.0 },
  { order: "INV-13", orderDate: "2025-04-28", status: "Un-Paid", customer: "SADAM MEDICOSE",                    dueDate: "2025-05-05", total: 586.5,    paid: 0 },
  { order: "INV-12", orderDate: "2025-04-28", status: "Paid",    customer: "Walk In Customer (Contact Number)", dueDate: "2025-05-05", total: 250.0,    paid: 250.0 },
  { order: "INV-11", orderDate: "2025-04-13", status: "Un-Paid", customer: "CATEGORY C HOSPITAL WARI",          dueDate: "2025-04-20", total: 49770.0,  paid: 0 },
  { order: "INV-10", orderDate: "2025-04-12", status: "Un-Paid", customer: "AL TAJ MEDICINE COMPANY",            dueDate: "2025-04-19", total: 45151.0,  paid: 0 },
  { order: "INV-9",  orderDate: "2025-04-12", status: "Un-Paid", customer: "AL TAJ MEDICINE COMPANY",            dueDate: "2025-04-19", total: 43422.0,  paid: 0 },
  { order: "INV-8",  orderDate: "2025-04-11", status: "Un-Paid", customer: "AL TAJ MEDICINE COMPANY",            dueDate: "2025-04-18", total: 2472649.0,paid: 0 },
  { order: "INV-7",  orderDate: "2025-04-11", status: "Un-Paid", customer: "CATEGORY C HOSPITAL WARI",          dueDate: "2025-04-18", total: 99222.0,  paid: 0 },
  { order: "INV-6",  orderDate: "2025-04-05", status: "Un-Paid", customer: "SEHAT CARD PLUS PHARMACY",           dueDate: "2025-04-12", total: 629903.5, paid: 0 },
  { order: "INV-5",  orderDate: "2025-04-05", status: "Un-Paid", customer: "SEHAT CARD PLUS PHARMACY",           dueDate: "2025-04-12", total: 556113.0, paid: 0 },
  { order: "INV-4",  orderDate: "2025-04-05", status: "Un-Paid", customer: "DIR SEHAT CARD PHARMACY",            dueDate: "2025-04-12", total: 149850.0, paid: 0 },
  { order: "INV-3",  orderDate: "2025-04-05", status: "Un-Paid", customer: "DIR SEHAT CARD PHARMACY",            dueDate: "2025-04-12", total: 580989.0, paid: 0 },
  { order: "INV-2",  orderDate: "2025-04-05", status: "Un-Paid", customer: "CATEGORY C HOSPITAL WARI",          dueDate: "2025-04-12", total: 99320.0,  paid: 0 },
  { order: "INV-1",  orderDate: "2025-04-05", status: "Un-Paid", customer: "CATEGORY C HOSPITAL WARI",          dueDate: "2025-04-12", total: 700000.0, paid: 0 },
];

/* ======================= Utils ======================= */

const fmtDate = (iso: string): string =>
  new Date(`${iso}T00:00:00`).toLocaleDateString("en-GB");

const fmtMoney = (n: number): string =>
  new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n);

/* ======================= Searchable Select ======================= */

function SearchableSelect({
  value,
  onValueChange,
  options,
  placeholder = "Select…",
  className = `w-full justify-between ${qbInputClass}`,
}: {
  value: string;
  onValueChange: (v: string) => void;
  options: Option[];
  placeholder?: string;
  className?: string;
}) {
  const [open, setOpen] = useState<boolean>(false);
  const label =
    options.find((o) => o.value === value)?.label ?? (value ? value : "");

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className={className}
        >
          <span className="truncate">
            {label || <span className="text-muted-foreground">{placeholder}</span>}
          </span>
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-60" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0">
        <Command>
          <CommandInput placeholder={`Search ${placeholder.toLowerCase()}...`} className="h-8 text-xs" />
          <CommandEmpty>No results found.</CommandEmpty>
          <CommandGroup>
            {options.map((opt) => (
              <CommandItem
                key={opt.value}
                value={opt.label}
                onSelect={() => {
                  onValueChange(opt.value);
                  setOpen(false);
                }}
                className="cursor-pointer"
              >
                <Check
                  className={`mr-2 h-4 w-4 ${
                    value === opt.value ? "opacity-100" : "opacity-0"
                  }`}
                />
                {opt.label}
              </CommandItem>
            ))}
          </CommandGroup>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

/* ======================= Page ======================= */

export default function OrderListPage(): React.JSX.Element {
  // filters
  const [orderQuery, setOrderQuery] = useState<string>("");

  const statusOptions: Option[] = [
    { value: "All", label: "All" },
    { value: "Paid", label: "Paid" },
    { value: "Un-Paid", label: "Un-Paid" },
  ];
  const [status, setStatus] = useState<Status>("All");

  const customerOptions: Option[] = useMemo(() => {
    const set = new Set<string>(ORDERS.map((o) => o.customer));
    const arr = Array.from(set).sort();
    return [{ value: "All", label: "All" }, ...arr.map((c) => ({ value: c, label: c }))];
  }, []);
  const [customer, setCustomer] = useState<string>("All");

  // selection + details
  const [selected, setSelected] = useState<OrderRow | null>(null);
  const [detailsOpen, setDetailsOpen] = useState<boolean>(false);

  const filtered: OrderRow[] = useMemo(() => {
    return ORDERS.filter((o) => {
      const matchesOrder =
        orderQuery.trim().length === 0 ||
        o.order.toLowerCase().includes(orderQuery.toLowerCase());
      const matchesStatus = status === "All" ? true : o.status === status;
      const matchesCustomer = customer === "All" ? true : o.customer === customer;
      return matchesOrder && matchesStatus && matchesCustomer;
    });
  }, [orderQuery, status, customer]);

  const onRowClick = (row: OrderRow): void => setSelected(row);
  const onShow = (): void => {
    if (selected) setDetailsOpen(true);
  };

  return (
    <DefaultLayout>
      <div className="space-y-3 bg-[#dfe9f3] px-4 py-3 md:px-6">
        <div className={qbWindowClass}>
          <div className={`px-4 py-3 ${qbHeaderClass}`}>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#31597b]">Sales</p>
                <h1 className="text-base font-semibold text-[#1f3f5b]">Order List</h1>
              </div>
              <Button variant="ghost" className={`h-7 w-7 ${qbButtonClass}`} size="icon" asChild aria-label="Close and go home">
                <Link href="/dashboard">
                  <XIcon className="h-4 w-4" />
                </Link>
              </Button>
            </div>
          </div>
        </div>

        <div className={qbWindowClass}>
          <div className={`px-3 py-2 ${qbHeaderClass}`}>
            <div className="grid grid-cols-12 items-end gap-2">
          {/* Order # (kept as input) */}
          <div className="col-span-12 md:col-span-5">
            <label className="mb-1 block text-xs font-medium">Order #</label>
            <Input
              value={orderQuery}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                setOrderQuery(e.target.value)
              }
              className={qbInputClass}
            />
          </div>

          {/* Status — search dropdown */}
          <div className="col-span-6 md:col-span-3">
            <label className="mb-1 block text-xs font-medium">Status</label>
            <SearchableSelect
              value={status}
              onValueChange={(v) => setStatus(v as Status)}
              options={statusOptions}
              placeholder="Status"
            />
          </div>

          {/* Customer — search dropdown */}
          <div className="col-span-6 md:col-span-3">
            <label className="mb-1 block text-xs font-medium">Customer</label>
            <SearchableSelect
              value={customer}
              onValueChange={setCustomer}
              options={customerOptions}
              placeholder="Customer"
            />
          </div>

          {/* Buttons */}
          <div className="col-span-12 md:col-span-1 flex gap-2 md:justify-end">
            <Button className="h-7 px-3 text-[11px]">Search</Button>
            <Button
              variant="outline"
              className={`h-7 px-3 text-[11px] ${qbButtonClass}`}
              onClick={onShow}
              disabled={!selected}
            >
              Show
            </Button>
          </div>
        </div>
          </div>

          <div className="min-h-0">
            <ScrollArea className="h-[calc(100vh-250px)]">
              <div className="min-w-[920px] bg-white">
                <table className="w-full border-collapse text-sm">
                  <thead className="bg-[linear-gradient(180deg,#edf5fb_0%,#d8e7f3_100%)] text-[#496b88]">
                    <tr className="border-b [&>th]:px-3 [&>th]:py-2 [&>th]:text-left">
                  <th className="w-28">Order #</th>
                  <th className="w-32">Order Date</th>
                  <th className="w-24">Status</th>
                  <th>Customer</th>
                  <th className="w-32">Due Date</th>
                  <th className="w-32 text-right">Total</th>
                  <th className="w-28 text-right">Paid</th>
                  <th className="w-32 text-right">Balance</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((row) => {
                  const isSelected = selected?.order === row.order;
                  const balance = row.total - row.paid;
                  return (
                    <tr
                      key={row.order}
                      onClick={() => onRowClick(row)}
                      onDoubleClick={onShow}
                      className={[
                        "cursor-pointer border-b border-[#d6e2ec] text-[#355676] hover:bg-[#eef5fb]",
                        isSelected ? "bg-[#dce9f5]" : "",
                      ].join(" ")}
                    >
                      <td className="px-3 py-2">{row.order}</td>
                      <td className="px-3 py-2">{fmtDate(row.orderDate)}</td>
                      <td className="px-3 py-2">{row.status}</td>
                      <td className="px-3 py-2">{row.customer}</td>
                      <td className="px-3 py-2">{fmtDate(row.dueDate)}</td>
                      <td className="px-3 py-2 text-right">{fmtMoney(row.total)}</td>
                      <td className="px-3 py-2 text-right">{fmtMoney(row.paid)}</td>
                      <td className="px-3 py-2 text-right">{fmtMoney(balance)}</td>
                    </tr>
                  );
                })}
                {filtered.length === 0 && (
                  <tr>
                    <td
                      colSpan={8}
                      className="px-3 py-6 text-center text-[#607f99]"
                    >
                      No orders found.
                    </td>
                  </tr>
                )}
              </tbody>
                </table>
              </div>
            </ScrollArea>
          </div>
        </div>
      </div>

      {/* Details dialog */}
      <Dialog open={detailsOpen} onOpenChange={setDetailsOpen}>
        <DialogContent className="sm:max-w-lg border-[#6e94b6] bg-[linear-gradient(180deg,#f8fbfe_0%,#dceaf6_100%)] p-0 text-[#24435c] shadow-[0_20px_60px_rgba(15,54,88,0.24)]">
          <DialogHeader className={`px-4 py-3 ${qbHeaderClass}`}>
            <DialogTitle className="text-base text-[#1f3f5b]">Order Details</DialogTitle>
          </DialogHeader>
          {selected && (
            <div className="space-y-2 px-4 py-4 text-sm">
              <div className="grid grid-cols-3 gap-2">
                <span className="text-[#607f99]">Order #</span>
                <span className="col-span-2 font-medium">{selected.order}</span>

                <span className="text-[#607f99]">Order Date</span>
                <span className="col-span-2">{fmtDate(selected.orderDate)}</span>

                <span className="text-[#607f99]">Status</span>
                <span className="col-span-2">{selected.status}</span>

                <span className="text-[#607f99]">Customer</span>
                <span className="col-span-2">{selected.customer}</span>

                <span className="text-[#607f99]">Due Date</span>
                <span className="col-span-2">{fmtDate(selected.dueDate)}</span>

                <span className="text-[#607f99]">Total</span>
                <span className="col-span-2">{fmtMoney(selected.total)}</span>

                <span className="text-[#607f99]">Paid</span>
                <span className="col-span-2">{fmtMoney(selected.paid)}</span>

                <span className="text-[#607f99]">Balance</span>
                <span className="col-span-2">
                  {fmtMoney(selected.total - selected.paid)}
                </span>
              </div>
            </div>
          )}
          <DialogFooter className="border-t border-[#9db8cf] bg-[#e7f0f7] px-4 py-3">
            <Button onClick={() => setDetailsOpen(false)} className={qbButtonClass}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </DefaultLayout>
  );
}
