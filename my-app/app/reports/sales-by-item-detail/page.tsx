// app/reports/sale-by-item-detail/page.tsx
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
type SaleByItemDetailRecord = {
  item_id?: string;
  invoice?: string;
  date?: string;
  customer?: string;
  qty?: string;
  price?: string;
  balance?: string;
  product_name?: string;
  pamout_name?: string;
  item_total?: string;
  total?: string;
  total_amount?: string;
  is_type: string;
};

type SaleByItemDetailResponse = {
  report_id: string;
  report_name: string;
  start_date: string;
  end_date: string;
  print_category_report: string;
  company_name: string;
  records: SaleByItemDetailRecord[];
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
export default function SaleByItemDetailPage(): JSX.Element {
  const [invOpen, setInvOpen] = useState<boolean>(true);
  const [startDateIso, setStartDateIso] = useState<string>(todayIso());
  const [endDateIso, setEndDateIso] = useState<string>(todayIso());
  const [invLoading, setInvLoading] = useState<boolean>(false);
  const [invError, setInvError] = useState<string | null>(null);
  const [invData, setInvData] = useState<SaleByItemDetailResponse | null>(null);

  // Filter states
  const [selectCategory, setSelectCategory] = useState<string>("");
  const [selectProduct, setSelectProduct] = useState<string>("");
  const [selectWarehouse, setSelectWarehouse] = useState<string>("-1");

  // Dropdown options
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [products, setProducts] = useState<ProductOption[]>([]);
  const [warehouses, setWarehouses] = useState<WarehouseOption[]>([]);

  const REPORT_URL: string = `${process.env.NEXT_PUBLIC_API_BASE}/reports/sale-by-item-detail`;
  const CATEGORIES_URL: string = `${process.env.NEXT_PUBLIC_API_BASE}/categories`;
  const PRODUCTS_URL: string = `${process.env.NEXT_PUBLIC_API_BASE}/items/reportItems`;
  const WAREHOUSES_URL: string = `${process.env.NEXT_PUBLIC_API_BASE}/warehouses`;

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
          report_id: "28",
          report_name: "Sale By Item Detail",
          start_date,
          end_date,
          category_id: selectCategory,
          item_id: selectProduct,
          warehouse: selectWarehouse,
          print_category_report: "0",
        }),
      });
      
      if (!res.ok) {
        const msg = (await res.text()) || "Failed to generate Sale By Item Detail Report";
        throw new Error(msg);
      }
      
      const data: SaleByItemDetailResponse = await res.json();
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
        <div className="mb-4 text-lg font-semibold text-[#1f3f5b]">Sale By Item Detail</div>
        <Button onClick={() => setInvOpen(true)} className={`${desktopButtonClass} mb-4 h-9 px-4`}>
          Generate Report
        </Button>
        <div className="text-[#607f99]">
          Select filters to generate a detailed item sales report.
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
          <span className="font-semibold text-[#31597b]">From Date:</span> {formatDisplayDate(invData.start_date)}
        </p>
        <p className="text-[13px] text-[#496b88]">
          <span className="font-semibold text-[#31597b]">To Date:</span> {formatDisplayDate(invData.end_date)}
        </p>
        <h1 className="mt-2 text-lg font-bold text-[#1f3f5b]">{invData.company_name}</h1>
      </div>

      <div className="w-full overflow-x-auto rounded-sm border border-[#9db8cf] bg-white shadow-[inset_0_1px_0_rgba(255,255,255,0.88)] print:border-0 print:shadow-none">
        <table className="min-w-full text-sm border-collapse">
          <thead className="bg-[linear-gradient(180deg,#eef5fb_0%,#d7e6f2_100%)] text-xs uppercase tracking-wide text-[#496b88]">
            <tr>
              <th className="text-left py-3 px-4 font-semibold">Inv No</th>
              <th className="text-left py-3 px-4 font-semibold">Date</th>
              <th className="text-left py-3 px-4 font-semibold">Customer Name</th>
              <th className="text-right py-3 px-4 font-semibold">Qty</th>
              <th className="text-right py-3 px-4 font-semibold">Amount</th>
              <th className="text-right py-3 px-4 font-semibold">Balance</th>
            </tr>
          </thead>
          <tbody>
            {invData.records.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-[#607f99]">
                  No sales records found
                </td>
              </tr>
            ) : (
              invData.records.map((record, idx) => {
                if (record.is_type === "item_name") {
                  return (
                    <tr key={`item-name-${idx}`} className="bg-[#eef5fb] font-medium text-[#355676]">
                      <td colSpan={6} className="py-2 px-4 text-sm">{record.product_name}</td>
                    </tr>
                  );
                } else if (record.is_type === "product") {
                  return (
                    <tr key={`product-${idx}`} className="border-b border-[#d6e2ec] text-[#355676] hover:bg-[#eef5fb]">
                      <td className="py-2 px-4 text-[13px]">{record.invoice}</td>
                      <td className="py-2 px-4 text-[13px]">{record.date}</td>
                      <td className="py-2 px-4 text-[13px]">{record.customer}</td>
                      <td className="py-2 px-4 text-right text-[13px] tabular-nums">{record.qty}</td>
                      <td className="py-2 px-4 text-right text-[13px] tabular-nums">{record.price}</td>
                      <td className="py-2 px-4 text-right text-[13px] tabular-nums font-medium text-[#21425f]">{record.balance}</td>
                    </tr>
                  );
                } else if (record.is_type === "item_total") {
                  return (
                    <tr key={`item-total-${idx}`} className="border-t-2 border-[#d9c38f] bg-[#fdf0c8] font-semibold text-[#6d5b2a]">
                      <td colSpan={5} className="py-2 px-4 text-sm text-right">{record.pamout_name}</td>
                      <td className="py-2 px-4 text-right text-sm tabular-nums font-semibold">{record.item_total}</td>
                    </tr>
                  );
                } else if (record.is_type === "total") {
                  return (
                    <tr key={`total-${idx}`} className="border-t-[3px] border-double border-[#6f94b3] bg-[#d8ead3] font-bold text-base text-[#2f5a2f]">
                      <td colSpan={5} className="py-3 px-4 text-base font-bold text-right">{record.total}</td>
                      <td className="py-3 px-4 text-right text-base font-bold tabular-nums">{record.total_amount}</td>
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
                <h1 className="text-xl font-semibold text-[#1f3f5b]">Sale By Item Detail</h1>
                <p className="text-xs text-[#2f5878]">Review invoice-level item sales, balances, and item totals in a QuickBooks-style sales detail workspace.</p>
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
            <DialogTitle className="text-base text-[#1f3f5b]">Sale By Item Detail</DialogTitle>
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

            {/* Products Filters */}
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
                    <option value="">All Products</option>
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
                    <option value="">All Categories</option>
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
                    <option value="-1">All Warehouses</option>
                    {warehouses.map((warehouse, idx) => (
                      <option key={`warehouse-${warehouse.warehouse_id || idx}`} value={warehouse.warehouse_id}>
                        {warehouse.warehouse_name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          </div>

          {invError && (
            <div className="mx-4 rounded-sm border border-[#d7b3b3] bg-[#fff3f3] p-3 text-sm text-[#9b3d3d]">
              {invError}
            </div>
          )}
          
          <DialogFooter className="border-t border-[#9db8cf] bg-[#e7f0f7] px-4 py-3">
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
