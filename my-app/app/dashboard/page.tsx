"use client";

import * as React from "react";
import Link from "next/link";
import {
  LineChart,
  Line,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
} from "recharts";

import DefaultLayout from "@/components/Layouts/DefaultLaout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { X as XIcon } from "lucide-react";

/* ------------------------- Dummy data enabled ------------------------- */
const SEED_DEMO = true;

type OrderItem = { name: string; qty: number; unitPrice: number };
type Order = { id: number; date: string; customer: string; items: OrderItem[] };

const demoItems = ["Shampoo", "Serum", "Body Lotion", "Sunscreen", "Mask", "Cleanser", "Toner"];
const demoCustomers = ["Aisha", "Hamad", "Noor", "Omar", "Fatima", "Zayed", "Lina"];

function seedOrders(): Order[] {
  if (!SEED_DEMO) return [];

  const rng = (min: number, max: number) => Math.floor(Math.random() * (max - min + 1)) + min;
  const orders: Order[] = [];

  // Ensure "This Week" has data (7 days)
  for (let dOffset = 0; dOffset < 7; dOffset++) {
    const d = new Date();
    d.setDate(d.getDate() - dOffset);
    for (let k = 0; k < rng(2, 4); k++) {
      orders.push(makeOrder(d, orders.length + 1));
    }
  }

  // Add additional orders over the last 90 days
  for (let i = 0; i < 250; i++) {
    const d = new Date();
    d.setDate(d.getDate() - rng(0, 90));
    orders.push(makeOrder(d, orders.length + 1));
  }

  return orders;

  function makeOrder(d: Date, id: number): Order {
    const items: OrderItem[] = Array.from({ length: rng(1, 4) }, () => {
      const name = demoItems[rng(0, demoItems.length - 1)];
      return { name, qty: rng(1, 5), unitPrice: rng(20, 120) };
    });
    return {
      id,
      date: d.toISOString(),
      customer: demoCustomers[rng(0, demoCustomers.length - 1)],
      items,
    };
  }
}

const ALL_ORDERS: Order[] = seedOrders();

/* ------------------------------ Helpers ------------------------------ */

type RangeKey = "this_week" | "this_month" | "last_30" | "last_90" | "this_year" | "all";
const RANGE_OPTIONS: { label: string; value: RangeKey }[] = [
  { label: "This Week", value: "this_week" },
  { label: "This Month", value: "this_month" },
  { label: "Last 30 Days", value: "last_30" },
  { label: "Last 90 Days", value: "last_90" },
  { label: "This Year", value: "this_year" },
  { label: "All", value: "all" },
];

const desktopWindowClass =
  "overflow-hidden rounded-sm border border-[#6e94b6] bg-[linear-gradient(180deg,#f8fbfe_0%,#dceaf6_100%)] shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_2px_6px_rgba(15,54,88,0.14)]";

const desktopHeaderClass =
  "border-b border-[#6f94b3] bg-[linear-gradient(180deg,#d8ebfb_0%,#91b6d7_100%)] shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]";

function rangeStart(key: RangeKey): Date | null {
  const now = new Date();
  const d = new Date(now);
  switch (key) {
    case "this_week": {
      const day = (now.getDay() + 6) % 7; // Monday=0
      d.setDate(now.getDate() - day);
      d.setHours(0, 0, 0, 0);
      return d;
    }
    case "this_month":
      return new Date(now.getFullYear(), now.getMonth(), 1);
    case "last_30":
      d.setDate(now.getDate() - 30);
      return d;
    case "last_90":
      d.setDate(now.getDate() - 90);
      return d;
    case "this_year":
      return new Date(now.getFullYear(), 0, 1);
    case "all":
      return null;
  }
}



function inRange(dateISO: string, key: RangeKey) {
  const start = rangeStart(key);
  const t = new Date(dateISO).getTime();
  return start ? t >= start.getTime() : true;
}

function fmtDay(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/* ------------------------------ Aggregations ------------------------------ */

function getSalesOverTime(range: RangeKey) {
  const map = new Map<string, number>();
  ALL_ORDERS.filter(o => inRange(o.date, range)).forEach(o => {
    const day = fmtDay(new Date(o.date));
    const total = o.items.reduce((s, it) => s + it.qty * it.unitPrice, 0);
    map.set(day, (map.get(day) || 0) + total);
  });
  return Array.from(map.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([date, total]) => ({ date, total }));
}

type Measure = "amount" | "quantity";
function getBestSellingItems(range: RangeKey, measure: Measure) {
  const map = new Map<string, { qty: number; amount: number }>();
  ALL_ORDERS.filter(o => inRange(o.date, range)).forEach(o => {
    o.items.forEach(it => {
      if (!map.has(it.name)) map.set(it.name, { qty: 0, amount: 0 });
      const m = map.get(it.name)!;
      m.qty += it.qty;
      m.amount += it.qty * it.unitPrice;
    });
  });
  const sortKey = measure === "quantity" ? "qty" : "amount";
  return Array.from(map.entries())
    .map(([name, v]) => ({ name, qty: v.qty, amount: Math.round(v.amount * 100) / 100 }))
    .sort((a, b) => b[sortKey] - a[sortKey])
    .slice(0, 10);
}

function getTopCustomers(range: RangeKey) {
  const map = new Map<string, number>();
  ALL_ORDERS.filter(o => inRange(o.date, range)).forEach(o => {
    const total = o.items.reduce((s, it) => s + it.qty * it.unitPrice, 0);
    map.set(o.customer, (map.get(o.customer) || 0) + total);
  });
  return Array.from(map.entries())
    .map(([name, amount]) => ({ name, amount: Math.round(amount * 100) / 100 }))
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 10);
}

/* ------------------------------ Page ------------------------------ */

export default function DashboardPage(): React.JSX.Element {
  const [rangeSales, setRangeSales] = React.useState<RangeKey>("this_week");
  const [rangeItems, setRangeItems] = React.useState<RangeKey>("this_week");
  const [rangeCustomers, setRangeCustomers] = React.useState<RangeKey>("this_week");
  const [measure, setMeasure] = React.useState<"amount" | "quantity">("amount");

  const salesOverTime = React.useMemo(() => getSalesOverTime(rangeSales), [rangeSales]);
  const bestItems = React.useMemo(() => getBestSellingItems(rangeItems, measure), [rangeItems, measure]);
  const topCustomers = React.useMemo(() => getTopCustomers(rangeCustomers), [rangeCustomers]);

  return (
    <DefaultLayout>
      <div className="space-y-4">
        <section className={desktopWindowClass}>
          <div className={`flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between ${desktopHeaderClass}`}>
            <div>
              <h1 className="mt-1 text-2xl font-bold text-[#153a58]">Sales Analytics Center</h1>
            </div>
            <Button
              asChild
              size="sm"
              className="rounded-sm border border-[#7ca1bf] bg-[linear-gradient(180deg,#fefefe,#d8e6f2)] px-3 text-[#234a68] shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] hover:border-[#6489aa] hover:bg-[linear-gradient(180deg,#ffffff,#cddfed)]"
            >
              <Link href="/">
                <XIcon className="mr-2 h-4 w-4" />
                Close Dashboard
              </Link>
            </Button>
          </div>
        
        </section>

        <section className={`${desktopWindowClass} p-3`}>
          <Card className="overflow-hidden rounded-sm border border-[#6e94b6] bg-[linear-gradient(180deg,#fefefe_0%,#edf4fa_100%)] shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]">
            <div className={`flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between ${desktopHeaderClass}`}>
              <div className="text-sm font-bold uppercase tracking-[0.1em] text-[#153a58]">Sale Over Time</div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-[0.1em] text-[#315979]">Date</span>
                <Select value={rangeSales} onValueChange={(v: RangeKey) => setRangeSales(v)}>
                  <SelectTrigger className="h-8 w-44 rounded-sm border-[#7ca1bf] bg-white text-[#234a68]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {RANGE_OPTIONS.map((o) => (
                      <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="h-[360px] w-full border-t border-[#c1d4e5] bg-[linear-gradient(180deg,#ffffff_0%,#eef5fb_100%)] p-3">
              {salesOverTime.length === 0 ? (
                <EmptyChartMessage />
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={salesOverTime} margin={{ top: 16, right: 24, left: 0, bottom: 8 }}>
                    <CartesianGrid stroke="#c6d6e5" strokeDasharray="3 3" />
                    <XAxis dataKey="date" tick={{ fill: "#35516b", fontSize: 12 }} />
                    <YAxis tick={{ fill: "#35516b", fontSize: 12 }} />
                    <Tooltip />
                    <Line type="monotone" dataKey="total" stroke="#2f6ea2" strokeWidth={2} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </div>
          </Card>
        </section>

        <section className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          <Card className={`${desktopWindowClass} p-0`}>
            <div className={`flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between ${desktopHeaderClass}`}>
              <div className="text-sm font-bold uppercase tracking-[0.1em] text-[#153a58]">Best Selling Items</div>
              <div className="flex flex-wrap items-center gap-2">
                <Select value={measure} onValueChange={(v: "amount" | "quantity") => setMeasure(v)}>
                  <SelectTrigger className="h-8 w-36 rounded-sm border-[#7ca1bf] bg-white text-[#234a68]">
                    <SelectValue placeholder="Measure" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="amount">Amount</SelectItem>
                    <SelectItem value="quantity">Quantity</SelectItem>
                  </SelectContent>
                </Select>

                <Select value={rangeItems} onValueChange={(v: RangeKey) => setRangeItems(v)}>
                  <SelectTrigger className="h-8 w-44 rounded-sm border-[#7ca1bf] bg-white text-[#234a68]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {RANGE_OPTIONS.map((o) => (
                      <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="h-[300px] w-full border-t border-[#c1d4e5] bg-[linear-gradient(180deg,#ffffff_0%,#eef5fb_100%)] p-3">
              {bestItems.length === 0 ? (
                <EmptyChartMessage />
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={bestItems} margin={{ top: 16, right: 24, left: 0, bottom: 8 }}>
                    <CartesianGrid stroke="#c6d6e5" strokeDasharray="3 3" />
                    <XAxis dataKey="name" tick={{ fill: "#35516b", fontSize: 12 }} />
                    <YAxis tick={{ fill: "#35516b", fontSize: 12 }} />
                    <Tooltip />
                    <Bar dataKey={measure === "amount" ? "amount" : "qty"} fill="#3d7cb2" radius={[2, 2, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </Card>

          <Card className={`${desktopWindowClass} p-0`}>
            <div className={`flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between ${desktopHeaderClass}`}>
              <div className="text-sm font-bold uppercase tracking-[0.1em] text-[#153a58]">Top Customer</div>
              <Select value={rangeCustomers} onValueChange={(v: RangeKey) => setRangeCustomers(v)}>
                <SelectTrigger className="h-8 w-44 rounded-sm border-[#7ca1bf] bg-white text-[#234a68]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {RANGE_OPTIONS.map((o) => (
                    <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="h-[300px] w-full border-t border-[#c1d4e5] bg-[linear-gradient(180deg,#ffffff_0%,#eef5fb_100%)] p-3">
              {topCustomers.length === 0 ? (
                <EmptyChartMessage />
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={topCustomers} margin={{ top: 16, right: 24, left: 0, bottom: 8 }}>
                    <CartesianGrid stroke="#c6d6e5" strokeDasharray="3 3" />
                    <XAxis dataKey="name" tick={{ fill: "#35516b", fontSize: 12 }} />
                    <YAxis tick={{ fill: "#35516b", fontSize: 12 }} />
                    <Tooltip />
                    <Bar dataKey="amount" fill="#5b94c1" radius={[2, 2, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </Card>
        </section>
      </div>
    </DefaultLayout>
  );
}

/* ------------------------------ UI bits ------------------------------ */

function EmptyChartMessage() {
  return (
    <div className="flex h-full w-full items-center justify-center text-sm text-muted-foreground">
      No Data Found
    </div>
  );
}
