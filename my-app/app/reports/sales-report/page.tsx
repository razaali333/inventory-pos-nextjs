// app/reports/sales-report/page.tsx
"use client";

import * as React from "react";
import { useState } from "react";
import Link from "next/link";
import DefaultLayout from "@/components/Layouts/DefaultLaout";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import {
  ArrowLeft,
  Printer,
  Home,
} from "lucide-react";

const desktopWindowClass =
  "overflow-hidden rounded-sm border border-[#6e94b6] bg-[linear-gradient(180deg,#f8fbfe_0%,#dceaf6_100%)] shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_2px_6px_rgba(15,54,88,0.14)]";
const desktopHeaderClass =
  "border-b border-[#6f94b3] bg-[linear-gradient(180deg,#d8ebfb_0%,#91b6d7_100%)] shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]";
const desktopButtonClass =
  "rounded-sm border border-[#7ca1bf] bg-[linear-gradient(180deg,#fefefe,#d8e6f2)] text-[#234a68] shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] hover:border-[#6489aa] hover:bg-[linear-gradient(180deg,#ffffff,#cddfed)]";
const desktopInputClass =
  "h-9 rounded-sm border border-[#7ca1bf] bg-white px-3 text-sm text-[#1f3f5b] shadow-[inset_0_1px_2px_rgba(15,54,88,0.08)] focus-visible:ring-1 focus-visible:ring-[#7da5c4]";
const desktopSelectClass =
  "h-9 w-full rounded-sm border border-[#7ca1bf] bg-white px-3 text-sm text-[#1f3f5b] shadow-[inset_0_1px_2px_rgba(15,54,88,0.08)] focus:outline-none focus:ring-1 focus:ring-[#7da5c4]";

/* ======================= Types ======================= */
type SalesReportRecord = {
  count?: number;
  item_id?: string;
  product_name?: string;
  qty?: string;
  sale?: string;
  discount?: string;
  sales?: string;
  cost?: string;
  avg_cogs?: string;
  revenue?: string;
  revenue_percent?: string;
  warehouse?: string;
  category_name?: string;
  service?: string;
  cat_total?: string;
  category_qty?: string;
  category_sale?: string;
  category_discount?: string;
  category_sales?: string;
  category_cost?: string;
  category_revenue?: string;
  ware_total?: string;
  warehouse_qty?: string;
  warehouse_sale?: string;
  warehouse_discount?: string;
  warehouse_sales?: string;
  warehouse_cost?: string;
  warehouse_revenue?: string;
  grand_total?: string;
  total_qty?: string;
  total_sale?: string;
  total_disc?: string;
  total_discount?: string;
  total_sales?: string;
  total_cost?: string;
  total_revenue?: string;
  sale_minus?: string;
  revenue_minus?: string;
  sale_return?: string;
  return_qty?: string;
  return_discount?: string;
  return_sale?: string;
  return_sales?: string;
  return_cost?: string;
  return_revenues?: string;
  net_sale?: string;
  net_qty?: string;
  net_salee?: string;
  net_discount?: string;
  net_sales?: string;
  net_cost?: string;
  net_revenue?: string;
  is_type: string;
};

type SalesReportResponse = {
  report_id: string;
  report_name: string;
  start_date: string;
  end_date: string;
  print_category_report: string;
  company_name: string;
  records: SalesReportRecord[];
};

type CategoryOption = {
  id: string;
  name: string;
};

type ProductOption = {
  id: string;
  item_name: string;
};

type WarehouseOption = {
  warehouse_id: string;
  warehouse_name: string;
};

type VendorOption = {
  vendor_id: string;
  vendor_name: string;
};

/* ======================= Helpers ======================= */
const todayIso = (): string => {
  const d = new Date();
  const mm = `${d.getMonth() + 1}`.padStart(2, "0");
  const dd = `${d.getDate()}`.padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
};

const isoToDMY = (iso: string): string => {
  const [y, m, d] = iso.split("-");
  return `${d}-${m}-${y}`;
};

const formatDisplayDate = (dmy: string): string => {
  const [d, m, y] = dmy.split("-");
  const date = new Date(`${y}-${m}-${d}`);
  if (Number.isNaN(date.getTime())) return dmy;
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
};

/* ======================= Page ======================= */
export default function SalesReportPage(): JSX.Element {
  const [invOpen, setInvOpen] = useState<boolean>(true);
  const [startDateIso, setStartDateIso] = useState<string>(todayIso());
  const [endDateIso, setEndDateIso] = useState<string>(todayIso());
  const [invLoading, setInvLoading] = useState<boolean>(false);
  const [invError, setInvError] = useState<string | null>(null);
  const [invData, setInvData] = useState<SalesReportResponse | null>(null);

  // Filter states
  const [selectCategory, setSelectCategory] = useState<string>("");
  const [selectProduct, setSelectProduct] = useState<string>("");
  const [selectWarehouse, setSelectWarehouse] = useState<string>("-1");
  const [selectVendor, setSelectVendor] = useState<string>("");
  const [showInCoton, setShowInCoton] = useState<boolean>(false);
  const [printCategoryReport, setPrintCategoryReport] = useState<boolean>(false);

  // Dropdown options
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [products, setProducts] = useState<ProductOption[]>([]);
  const [warehouses, setWarehouses] = useState<WarehouseOption[]>([]);
  const [vendors, setVendors] = useState<VendorOption[]>([]);

  const REPORT_URL: string = `${process.env.NEXT_PUBLIC_API_BASE}/reports/sales-report`;
  const CATEGORIES_URL: string = `${process.env.NEXT_PUBLIC_API_BASE}/product-categories`;
  const PRODUCTS_URL: string = `${process.env.NEXT_PUBLIC_API_BASE}/items/reportItems`;
  const WAREHOUSES_URL: string = `${process.env.NEXT_PUBLIC_API_BASE}/warehouses`;
  const VENDORS_URL: string = `${process.env.NEXT_PUBLIC_API_BASE}/vendors/allVendors`;

  const fetchCategories = async () => {
    if (categories.length > 0) return;
    try {
      const res = await fetch(CATEGORIES_URL);
      if (res.ok) {
        const data = await res.json();
        setCategories(Array.isArray(data) ? data : []);
      }
    } catch (error) {
      console.error("Failed to fetch categories:", error);
    }
  };

  const fetchProducts = async () => {
    if (products.length > 0) return;
    try {
      const res = await fetch(PRODUCTS_URL);
      if (res.ok) {
        const data = await res.json();
        setProducts(Array.isArray(data) ? data : []);
      }
    } catch (error) {
      console.error("Failed to fetch products:", error);
    }
  };

  const fetchWarehouses = async () => {
    if (warehouses.length > 0) return;
    try {
      const res = await fetch(WAREHOUSES_URL);
      if (res.ok) {
        const data = await res.json();
        setWarehouses(Array.isArray(data) ? data : []);
      }
    } catch (error) {
      console.error("Failed to fetch warehouses:", error);
    }
  };

 const fetchVendors = async () => {
  try {
    const res = await fetch(VENDORS_URL);
    console.log("Fetching vendors from:", VENDORS_URL);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const data = await res.json();
    console.log("Vendor response:", data);

    // ✅ Handle both possible structures
    if (Array.isArray(data)) {
      setVendors(data);
    } else if (Array.isArray(data.vendors)) {
      setVendors(data.vendors);
    } else {
      console.error("Unexpected vendor response format:", data);
      setVendors([]);
    }
  } catch (error) {
    console.error("Failed to fetch vendors:", error);
  }
};

  async function generateReport(): Promise<void> {
    setInvError(null);
    setInvLoading(true);
    try {
      const start_date = isoToDMY(startDateIso);
      const end_date = isoToDMY(endDateIso);
      
      const res = await fetch(REPORT_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          "X-Requested-With": "XMLHttpRequest",
        },
        body: JSON.stringify({
          report_id: "26",
          report_name: "Sales Report",
          start_date,
          end_date,
          category_id: selectCategory,
          product_id: selectProduct,
          warehouse: selectWarehouse,
          vendor_id: selectVendor,
          show_in_coton: showInCoton,
          print_category_report: printCategoryReport ? "1" : "0",
        }),
      });
      
      if (!res.ok) {
        const msg = (await res.text()) || "Failed to generate Sales Report";
        throw new Error(msg);
      }
      
      const data: SalesReportResponse = await res.json();
      setInvData(data);
      setInvOpen(false);
    } catch (e: unknown) {
      setInvError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setInvLoading(false);
    }
  }

  const handlePrint = () => {
    window.print();
  };

  const Toolbar = (
    <div className={`${desktopHeaderClass} sticky top-0 z-10 flex items-center justify-between px-4 py-3 print:hidden`}>
      <div className="flex items-center gap-2">
        <Link href="/reports">
          <Button variant="ghost" size="sm" className={`${desktopButtonClass} gap-2`}>
            <ArrowLeft className="h-4 w-4" />
            Back to Reports
          </Button>
        </Link>
        <Link href="/dashboard">
          <Button variant="ghost" size="sm" className={`${desktopButtonClass} gap-2`}>
            <Home className="h-4 w-4" />
            Home
          </Button>
        </Link>
      </div>

      {invData && (
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            className={`${desktopButtonClass} gap-1`}
            onClick={handlePrint}
            title="Print Report"
          >
            <Printer className="h-4 w-4" />
            Print
          </Button>
          <Button
            onClick={() => setInvOpen(true)}
            variant="default"
            size="sm"
            className={desktopButtonClass}
          >
            Change Filters
          </Button>
        </div>
      )}
    </div>
  );

  const EmptyState = (
    <div className="grid min-h-[420px] place-items-center bg-[#eef5fb] text-sm">
      <div className="w-full max-w-lg rounded-sm border border-[#9db8cf] bg-white p-8 text-center shadow-[inset_0_1px_0_rgba(255,255,255,0.88)]">
        <div className="mb-4 text-lg font-semibold text-[#1f3f5b]">Sales Report</div>
        <Button onClick={() => setInvOpen(true)} className={`${desktopButtonClass} mb-4 h-9 px-4`}>
          Generate Report
        </Button>
        <div className="text-[#607f99]">
          Select filters to generate a Sales Report.
        </div>
      </div>
    </div>
  );

  const ReportBody = invData && (
    <div id="print-content" className="bg-[#eef5fb] p-4 print:bg-white print:p-8">
      <div className="report-header mb-8 text-center">
        <h2 className="text-base font-semibold text-[#1f3f5b]">{invData.report_name}</h2>
        <p className="mt-1 text-[13px] text-[#496b88]">
          <span className="font-semibold text-[#31597b]">Report Printed:</span> {formatDisplayDate(invData.end_date)}
        </p>
        <p className="text-[13px] text-[#496b88]">
          <span className="font-semibold text-[#31597b]">Start Date:</span> {formatDisplayDate(invData.start_date)}
        </p>
        <p className="text-[13px] text-[#496b88]">
          <span className="font-semibold text-[#31597b]">End Date:</span> {formatDisplayDate(invData.end_date)}
        </p>
        <h1 className="mt-2 text-lg font-bold text-[#1f3f5b]">{invData.company_name}</h1>
      </div>

      <div className="w-full overflow-x-auto rounded-sm border border-[#9db8cf] bg-white shadow-[inset_0_1px_0_rgba(255,255,255,0.88)] print:border-0 print:shadow-none">
        <table className="min-w-full text-sm border-collapse">
          <thead className="bg-[linear-gradient(180deg,#eef5fb_0%,#d7e6f2_100%)] text-xs uppercase tracking-wide text-[#496b88]">
            <tr>
              <th className="text-left py-3 px-4 font-semibold">Products</th>
              <th className="text-right py-3 px-4 font-semibold">Qty</th>
              <th className="text-right py-3 px-4 font-semibold">Net Price</th>
              <th className="text-right py-3 px-4 font-semibold">Discount</th>
              <th className="text-right py-3 px-4 font-semibold">Sub Total</th>
              <th className="text-right py-3 px-4 font-semibold">Cost</th>
              <th className="text-right py-3 px-4 font-semibold">Revenue</th>
              <th className="text-right py-3 px-4 font-semibold">Revenue %</th>
            </tr>
          </thead>
          <tbody>
            {invData.records.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-8 text-center text-[#607f99]">
                  No sales records found
                </td>
              </tr>
            ) : (
              invData.records.map((record, idx) => {
                if (record.is_type === "warehouse") {
                  return (
                    <tr key={`warehouse-${idx}`} className="bg-[#d7e6f2] font-semibold text-[#21425f]">
                      <td colSpan={8} className="py-2.5 px-4 text-sm">{record.warehouse}</td>
                    </tr>
                  );
                } else if (record.is_type === "category") {
                  return (
                    <tr key={`category-${idx}`} className="bg-[#eef5fb] font-medium text-[#2a4c68]">
                      <td colSpan={8} className="py-2 px-4 text-sm">{record.category_name}</td>
                    </tr>
                  );
                } else if (record.is_type === "service") {
                  return (
                    <tr key={`service-${idx}`} className="bg-[#f8fbfe] font-medium text-[#31597b]">
                      <td colSpan={8} className="py-2 px-4 text-sm">{record.service}</td>
                    </tr>
                  );
                } else if (record.is_type === "product") {
                  return (
                    <tr key={`product-${idx}`} className="border-b border-[#d6e2ec] text-[#355676] hover:bg-[#eef5fb]">
                      <td className="px-4 py-2 text-[13px]">{record.product_name}</td>
                      <td className="px-4 py-2 text-right text-[13px] tabular-nums">{record.qty}</td>
                      <td className="px-4 py-2 text-right text-[13px] tabular-nums">{record.sale}</td>
                      <td className="px-4 py-2 text-right text-[13px] tabular-nums">{record.discount}</td>
                      <td className="px-4 py-2 text-right text-[13px] tabular-nums font-medium text-[#21425f]">{record.sales}</td>
                      <td className="px-4 py-2 text-right text-[13px] tabular-nums">{record.cost}</td>
                      <td className="px-4 py-2 text-right text-[13px] tabular-nums">{record.revenue}</td>
                      <td className="px-4 py-2 text-right text-[13px] tabular-nums">{record.revenue_percent}%</td>
                    </tr>
                  );
                } else if (record.is_type === "cat_total") {
                  return (
                    <tr key={`cat-total-${idx}`} className="bg-[#fff4cf] font-semibold text-[#21425f]">
                      <td className="py-2 px-4 text-sm">Total {record.cat_total}</td>
                      <td className="py-2 px-4 text-right text-sm tabular-nums font-semibold">{record.category_qty}</td>
                      <td className="py-2 px-4 text-right text-sm tabular-nums font-semibold">{record.category_sale}</td>
                      <td className="py-2 px-4 text-right text-sm tabular-nums font-semibold">{record.category_discount}</td>
                      <td className="py-2 px-4 text-right text-sm tabular-nums font-semibold">{record.category_sales}</td>
                      <td className="py-2 px-4 text-right text-sm tabular-nums font-semibold">{record.category_cost}</td>
                      <td className="py-2 px-4 text-right text-sm tabular-nums font-semibold">{record.category_revenue}</td>
                      <td className="py-2 px-4"></td>
                    </tr>
                  );
                } else if (record.is_type === "ware_total") {
                  return (
                    <tr key={`ware-total-${idx}`} className="border-t-2 border-[#9db8cf] bg-[#d8ebfb] font-bold text-[#1f3f5b]">
                      <td className="py-2.5 px-4 text-sm">Total {record.ware_total}</td>
                      <td className="py-2.5 px-4 text-right text-sm tabular-nums font-bold">{record.warehouse_qty}</td>
                      <td className="py-2.5 px-4 text-right text-sm tabular-nums font-bold">{record.warehouse_sale}</td>
                      <td className="py-2.5 px-4 text-right text-sm tabular-nums font-bold">{record.warehouse_discount}</td>
                      <td className="py-2.5 px-4 text-right text-sm tabular-nums font-bold">{record.warehouse_sales}</td>
                      <td className="py-2.5 px-4 text-right text-sm tabular-nums font-bold">{record.warehouse_cost}</td>
                      <td className="py-2.5 px-4 text-right text-sm tabular-nums font-bold">{record.warehouse_revenue}</td>
                      <td className="py-2.5 px-4"></td>
                    </tr>
                  );
                } else if (record.is_type === "total_discount") {
                  return (
                    <tr key={`total-discount-${idx}`} className="bg-[#fde8e8] font-semibold text-[#8a3838]">
                      <td className="py-2 px-4 text-sm">{record.grand_total}</td>
                      <td className="py-2 px-4"></td>
                      <td className="py-2 px-4"></td>
                      <td className="py-2 px-4 text-right text-sm tabular-nums font-semibold">{record.total_discount}</td>
                      <td className="py-2 px-4 text-right text-sm tabular-nums font-semibold">({record.sale_minus})</td>
                      <td className="py-2 px-4"></td>
                      <td className="py-2 px-4 text-right text-sm tabular-nums font-semibold">({record.revenue_minus})</td>
                      <td className="py-2 px-4"></td>
                    </tr>
                  );
                } else if (record.is_type === "total") {
                  return (
                    <tr key={`total-${idx}`} className="border-t-[3px] border-double border-[#6f94b3] bg-[#dcefdc] text-base font-bold text-[#1f3f5b]">
                      <td className="py-3 px-4 text-base font-bold">{record.grand_total}</td>
                      <td className="py-3 px-4 text-right text-base font-bold tabular-nums">{record.total_qty}</td>
                      <td className="py-3 px-4 text-right text-base font-bold tabular-nums">{record.total_sale}</td>
                      <td className="py-3 px-4 text-right text-base font-bold tabular-nums">{record.total_disc}</td>
                      <td className="py-3 px-4 text-right text-base font-bold tabular-nums">{record.total_sales}</td>
                      <td className="py-3 px-4 text-right text-base font-bold tabular-nums">{record.total_cost}</td>
                      <td className="py-3 px-4 text-right text-base font-bold tabular-nums">{record.total_revenue}</td>
                      <td className="py-3 px-4"></td>
                    </tr>
                  );
                } else if (record.is_type === "total_return_sale") {
                  return (
                    <tr key={`sale-return-${idx}`} className="bg-[#fbe3c7] font-bold text-[#7b4e1d]">
                      <td className="py-2.5 px-4 text-sm font-bold">{record.sale_return}</td>
                      <td className="py-2.5 px-4 text-right text-sm tabular-nums font-bold">{record.return_qty}</td>
                      <td className="py-2.5 px-4 text-right text-sm tabular-nums font-bold">{record.return_sale}</td>
                      <td className="py-2.5 px-4 text-right text-sm tabular-nums font-bold">{record.return_discount}</td>
                      <td className="py-2.5 px-4 text-right text-sm tabular-nums font-bold">{record.return_sales}</td>
                      <td className="py-2.5 px-4 text-right text-sm tabular-nums font-bold">{record.return_cost}</td>
                      <td className="py-2.5 px-4 text-right text-sm tabular-nums font-bold">{record.return_revenues}</td>
                      <td className="py-2.5 px-4"></td>
                    </tr>
                  );
                } else if (record.is_type === "net_total") {
                  return (
                    <tr key={`net-total-${idx}`} className="border-t-[3px] border-double border-[#6f94b3] bg-[#cfe8cf] text-base font-bold text-[#1f3f5b]">
                      <td className="py-3 px-4 text-base font-bold">{record.net_sale}</td>
                      <td className="py-3 px-4 text-right text-base font-bold tabular-nums">{record.net_qty}</td>
                      <td className="py-3 px-4 text-right text-base font-bold tabular-nums">{record.net_salee}</td>
                      <td className="py-3 px-4 text-right text-base font-bold tabular-nums">{record.net_discount}</td>
                      <td className="py-3 px-4 text-right text-base font-bold tabular-nums">{record.net_sales}</td>
                      <td className="py-3 px-4 text-right text-base font-bold tabular-nums">{record.net_cost}</td>
                      <td className="py-3 px-4 text-right text-base font-bold tabular-nums">{record.net_revenue}</td>
                      <td className="py-3 px-4"></td>
                    </tr>
                  );
                }
                return null;
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );

  return (
    <>
      <style jsx global>{`
        @media print {
          @page {
            margin: 0.1in;
            size: landscape;
          }
          body * { visibility: hidden; }
          #print-content, #print-content * { visibility: visible; }
          #print-content {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
          }
          * {
            print-color-adjust: exact;
            -webkit-print-color-adjust: exact;
          }
        }
      `}</style>
      
      <DefaultLayout>
        <div className="space-y-4 text-sm text-[#24435c]">
          <div className={desktopWindowClass}>
            <div className={`${desktopHeaderClass} flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between`}>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#31597b]">Reports Center</p>
                <h1 className="text-xl font-semibold text-[#1f3f5b]">Sales Report</h1>
                <p className="text-xs text-[#2f5878]">Review sales activity, totals, returns, and revenue in a QuickBooks-style report workspace.</p>
              </div>
              {invData && (
                <div className="rounded-sm border border-[#8fb0ca] bg-white/70 px-2 py-1 text-xs font-semibold uppercase tracking-[0.14em] text-[#496b88]">
                  {invData.records.length} rows loaded
                </div>
              )}
            </div>
          </div>

          <div className={desktopWindowClass}>
            {Toolbar}
            {!invData ? EmptyState : <div className="overflow-auto print:overflow-visible">{ReportBody}</div>}
          </div>
        </div>
      </DefaultLayout>

      <Dialog open={invOpen} onOpenChange={setInvOpen}>
        <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto border-[#6e94b6] bg-[linear-gradient(180deg,#f8fbfe_0%,#dceaf6_100%)] p-0 text-[#24435c] shadow-[0_20px_60px_rgba(15,54,88,0.24)]">
          <DialogHeader className={`${desktopHeaderClass} px-4 py-3`}>
            <DialogTitle className="text-base text-[#1f3f5b]">Sales Report</DialogTitle>
          </DialogHeader>

          <div className="space-y-4 p-4">
            {/* Date Filters */}
            <div className="rounded-sm border border-[#9db8cf] bg-white shadow-[inset_0_1px_0_rgba(255,255,255,0.88)]">
              <div className="border-b border-[#9db8cf] bg-[linear-gradient(180deg,#eef5fb_0%,#d7e6f2_100%)] px-3 py-2 text-[13px] font-medium text-[#496b88]">
                Date Filters
              </div>
              <div className="space-y-3 p-3">
                <div>
                  <label className="mb-1 block text-sm font-medium">Start Date:</label>
                  <Input
                    type="date"
                    value={startDateIso}
                    onChange={(e) => setStartDateIso(e.target.value)}
                    className={desktopInputClass}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium">End Date:</label>
                  <Input
                    type="date"
                    value={endDateIso}
                    onChange={(e) => setEndDateIso(e.target.value)}
                    className={desktopInputClass}
                  />
                </div>
              </div>
            </div>

            {/* Additional Filters → Products Filters */}
            <div className="rounded-sm border border-[#9db8cf] bg-white shadow-[inset_0_1px_0_rgba(255,255,255,0.88)]">
              <div className="border-b border-[#9db8cf] bg-[linear-gradient(180deg,#eef5fb_0%,#d7e6f2_100%)] px-3 py-2 text-[13px] font-medium text-[#496b88]">
                Products Filters
              </div>
              <div className="space-y-3 p-3">
                <div>
                  <label className="mb-1 block text-sm font-medium">Select Item:</label>
                  <select
                    value={selectProduct}
                    onChange={(e) => setSelectProduct(e.target.value)}
                    onClick={() => fetchProducts()}
                    className={desktopSelectClass}
                  >
                    <option value="">Select Item</option>
                    {products.map((product, idx) => (
                      <option key={`product-${product.id || idx}`} value={product.id}>
                        {product.item_name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium">Select Category:</label>
                  <select
                    value={selectCategory}
                    onChange={(e) => setSelectCategory(e.target.value)}
                    onClick={() => fetchCategories()}
                    className={desktopSelectClass}
                  >
                    <option value="">Select Category</option>
                    {categories.map((category, idx) => (
                      <option key={`category-${category.id || idx}`} value={category.id}>
                        {category.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium">Select Warehouse:</label>
                  <select
                    value={selectWarehouse}
                    onChange={(e) => setSelectWarehouse(e.target.value)}
                    onClick={() => fetchWarehouses()}
                    className={desktopSelectClass}
                  >
                    <option value="-1">All</option>
                    {warehouses.map((warehouse, idx) => (
                      <option key={`warehouse-${warehouse.warehouse_id || idx}`} value={warehouse.warehouse_id}>
                        {warehouse.warehouse_name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Other Filters */}
            <div className="rounded-sm border border-[#9db8cf] bg-white shadow-[inset_0_1px_0_rgba(255,255,255,0.88)]">
              <div className="border-b border-[#9db8cf] bg-[linear-gradient(180deg,#eef5fb_0%,#d7e6f2_100%)] px-3 py-2 text-[13px] font-medium text-[#496b88]">
                Other Filters
              </div>
              <div className="p-3">
                <label className="mb-1 block text-sm font-medium">Category Report:</label>
                <select
                  value={printCategoryReport ? "yes" : "no"}
                  onChange={(e) => setPrintCategoryReport(e.target.value === "yes")}
                  className={desktopSelectClass}
                >
                  <option value="no">No</option>
                  <option value="yes">Yes</option>
                </select>
              </div>
            </div>

            {/* Customer Filters */}
            <div className="rounded-sm border border-[#9db8cf] bg-white shadow-[inset_0_1px_0_rgba(255,255,255,0.88)]">
              <div className="border-b border-[#9db8cf] bg-[linear-gradient(180deg,#eef5fb_0%,#d7e6f2_100%)] px-3 py-2 text-[13px] font-medium text-[#496b88]">
                Customer Filters
              </div>
              <div className="p-3">
                <label className="mb-1 block text-sm font-medium">Select Vendor:</label>
                <select
                  value={selectVendor}
                  onChange={(e) => setSelectVendor(e.target.value)}
                  onClick={() => fetchVendors()}
                  className={desktopSelectClass}
                >
                  <option value="">All Vendors</option>
                  {vendors.map((vendor, idx) => (
                    <option key={`vendor-${vendor.vendor_id || idx}`} value={vendor.vendor_id}>
                      {vendor.vendor_name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Display Options → Customize Filters */}
            <div className="rounded-sm border border-[#9db8cf] bg-white shadow-[inset_0_1px_0_rgba(255,255,255,0.88)]">
              <div className="border-b border-[#9db8cf] bg-[linear-gradient(180deg,#eef5fb_0%,#d7e6f2_100%)] px-3 py-2 text-[13px] font-medium text-[#496b88]">
                Customize Filters
              </div>
              <div className="p-3 space-y-3">
                <label className="flex cursor-pointer items-center gap-2.5 rounded-sm p-2 text-sm hover:bg-[#eef5fb]">
                  <Checkbox
                    id="show-coton"
                    checked={showInCoton}
                    onCheckedChange={(checked) => setShowInCoton(checked === true)}
                    className="border-[#7ca1bf] data-[state=checked]:bg-[#2f6ea3] data-[state=checked]:text-white"
                  />
                  <span
                    className="text-sm font-medium leading-none text-[#24435c]"
                  >
                    Show In Cotton
                  </span>
                </label>
              </div>
            </div>
          </div>

          {invError && (
            <div className="mx-4 rounded-sm border border-[#d7b3b3] bg-[#fff3f3] p-3 text-sm text-[#9b3d3d]">
              {invError}
            </div>
          )}
          
          <DialogFooter className="mt-4 gap-2 border-t border-[#9db8cf] bg-[#eef5fb] px-4 py-3">
            <Button variant="outline" onClick={() => setInvOpen(false)} className={desktopButtonClass}>
              Cancel
            </Button>
            <Button onClick={generateReport} disabled={invLoading} className={desktopButtonClass}>
              {invLoading ? "Generating..." : "Generate Report"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
