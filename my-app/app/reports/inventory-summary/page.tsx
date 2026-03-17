"use client";

import * as React from "react";
import { useState, useEffect, useCallback } from "react";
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
import { debounce } from "lodash"; // Import debounce from lodash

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
type InventoryRecord = {
  item_id?: number;
  item_name?: string;
  item_barcode?: string;
  item_qty?: string;
  item_avg_cost?: string;
  item_sale_price?: string;
  item_asset_value?: string;
  item_percent_asset_value?: string;
  item_retail_value?: string;
  item_percent_retail_value?: string;
  warehouse?: string;
  warehouse_name?: string;
  category_name?: string;
  cat_total?: string;
  cat_qty?: string;
  cat_asset_value?: string;
  cat_retail_value?: string;
  cat_totalretail_value?: string;
  cat_totalasset_value?: string;
  ware_total?: string;
  ware_qty?: string;
  ware_asset_value?: string;
  ware_retail_value?: string;
  total?: string;
  total_qty?: string;
  total_asset_value?: string;
  total_retail_value?: string;
  net_total_asset?: string;
  net_total_retail?: string;
  is_type: string;
};

type InventoryResponse = {
  report_id: string;
  report_name: string;
  start_date: string;
  end_date: string;
  print_category_report: string;
  company_name: string;
  category_total_assets?: string;
  category_total_retail?: string;
  records: InventoryRecord[];
};

type SelectOption1 = {
  id: string;
  item_name: string;
};
type SelectOption2 = {
  id: string;
  name: string;
};
type SelectOption3 = {
  warehouse_id: string;
  warehouse_name: string;
};
type SelectOption4 = {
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
export default function InventorySummaryPage(): JSX.Element {
  const [invOpen, setInvOpen] = useState<boolean>(true);
  const [endDateIso, setEndDateIso] = useState<string>(todayIso());
  const [invLoading, setInvLoading] = useState<boolean>(false);
  const [invError, setInvError] = useState<string | null>(null);
  const [invData, setInvData] = useState<InventoryResponse | null>(null);

  // Filter states
  const [selectItem, setSelectItem] = useState<string>("");
  const [selectCategory, setSelectCategory] = useState<string>("");
  const [selectWarehouse, setSelectWarehouse] = useState<string>("-1");
  const [selectVendor, setSelectVendor] = useState<string>("-1");
  const [belowZero, setBelowZero] = useState<string>("No");
  const [showInCotton, setShowInCotton] = useState<boolean>(false);
  const [reportType] = useState<string>("31"); // 31=Inventory Summary, 60=Inventory by Warehouse, 37=Negative Inventory

  // Dropdown options and loading states
  const [items, setItems] = useState<SelectOption1[]>([]);
  const [categories, setCategories] = useState<SelectOption2[]>([]);
  const [warehouses, setWarehouses] = useState<SelectOption3[]>([]);
  const [vendors, setVendors] = useState<SelectOption4[]>([]);
  const [itemsLoading, setItemsLoading] = useState<boolean>(false);
  const [categoriesLoading, setCategoriesLoading] = useState<boolean>(false);
  const [warehousesLoading, setWarehousesLoading] = useState<boolean>(false);
  const [vendorsLoading, setVendorsLoading] = useState<boolean>(false);

  const INVENTORY_URL: string = `${process.env.NEXT_PUBLIC_API_BASE}/reports/inventory-summary`;
  const ITEMS_URL: string = `${process.env.NEXT_PUBLIC_API_BASE}/items/reportItems`;
  const CATEGORIES_URL: string = `${process.env.NEXT_PUBLIC_API_BASE}/product-categories`;
  const WAREHOUSES_URL: string = `${process.env.NEXT_PUBLIC_API_BASE}/warehouses`;
  const VENDORS_URL: string = `${process.env.NEXT_PUBLIC_API_BASE}/vendors/allVendors`;

  // Debounced fetch functions to prevent rapid API calls
  const fetchItems = useCallback(
    debounce(async () => {
      if (items.length > 0 || itemsLoading) return; // Skip if already loaded or loading
      setItemsLoading(true);
      try {
        const res = await fetch(ITEMS_URL);
        if (res.ok) {
          const data = await res.json();
          setItems(Array.isArray(data) ? data : []);
        }
      } catch (error) {
        console.error("Failed to fetch items:", error);
      } finally {
        setItemsLoading(false);
      }
    }, 300),
    [items, itemsLoading]
  );

  const fetchCategories = useCallback(
    debounce(async () => {
      if (categories.length > 0 || categoriesLoading) return; // Skip if already loaded or loading
      setCategoriesLoading(true);
      try {
        const res = await fetch(CATEGORIES_URL);
        if (res.ok) {
          const data = await res.json();
          setCategories(Array.isArray(data) ? data : []);
        }
      } catch (error) {
        console.error("Failed to fetch categories:", error);
      } finally {
        setCategoriesLoading(false);
      }
    }, 300),
    [categories, categoriesLoading]
  );

  const fetchWarehouses = useCallback(
    debounce(async () => {
      if (warehouses.length > 0 || warehousesLoading) return; // Skip if already loaded or loading
      setWarehousesLoading(true);
      try {
        const res = await fetch(WAREHOUSES_URL);
        if (res.ok) {
          const data = await res.json();
          setWarehouses(Array.isArray(data) ? data : []);
        }
      } catch (error) {
        console.error("Failed to fetch warehouses:", error);
      } finally {
        setWarehousesLoading(false);
      }
    }, 300),
    [warehouses, warehousesLoading]
  );

  const fetchVendors = useCallback(
    debounce(async () => {
      if (vendors.length > 0 || vendorsLoading) return; // Skip if already loaded or loading
      setVendorsLoading(true);
      try {
        const res = await fetch(VENDORS_URL);
        if (res.ok) {
          const data = await res.json();
          setVendors(Array.isArray(data) ? data : []);
        }
      } catch (error) {
        console.error("Failed to fetch vendors:", error);
      } finally {
        setVendorsLoading(false);
      }
    }, 300),
    [vendors, vendorsLoading]
  );

  async function generateInventoryReport(): Promise<void> {
    setInvError(null);
    setInvLoading(true);
    try {
      const end_date = isoToDMY(endDateIso);
      
      const res = await fetch(INVENTORY_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          "X-Requested-With": "XMLHttpRequest",
        },
        body: JSON.stringify({
          report_id: reportType,
          report_name: "Inventory Summary",
          start_date: "",
          end_date,
          product_id: selectItem,
          category_id: selectCategory,
          warehouse: selectWarehouse,
          vendor_id: selectVendor,
          below_zero_quantity: belowZero === "Yes" ? "1" : "0",
          show_in_coton: showInCotton,
          print_category_report: "0",
        }),
      });
      
      if (!res.ok) {
        const msg = (await res.text()) || "Failed to generate Inventory Summary";
        throw new Error(msg);
      }
      
      const data: InventoryResponse = await res.json();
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
        <div className="mb-4 text-lg font-semibold text-[#1f3f5b]">Inventory Summary</div>
        <Button onClick={() => setInvOpen(true)} className={`${desktopButtonClass} mb-4 h-9 px-4`}>
          Generate Report
        </Button>
        <div className="text-[#607f99]">
          Select filters to generate an Inventory Summary report.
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
          <span className="font-semibold text-[#31597b]">End Date:</span> {formatDisplayDate(invData.end_date)}
        </p>
        <h1 className="mt-2 text-lg font-bold text-[#1f3f5b]">{invData.company_name}</h1>
      </div>

      <div className="w-full overflow-x-auto rounded-sm border border-[#9db8cf] bg-white shadow-[inset_0_1px_0_rgba(255,255,255,0.88)] print:border-0 print:shadow-none">
        <table className="min-w-full text-sm border-collapse">
          <thead className="bg-[linear-gradient(180deg,#eef5fb_0%,#d7e6f2_100%)] text-xs uppercase tracking-wide text-[#496b88]">
            <tr>
              <th className="text-left py-3 px-4 font-semibold">Name</th>
              <th className="text-left py-3 px-4 font-semibold">Barcode</th>
              <th className="text-right py-3 px-4 font-semibold">On Hand</th>
              <th className="text-right py-3 px-4 font-semibold">Avg Cost</th>
              <th className="text-right py-3 px-4 font-semibold">Asset$ Value</th>
              <th className="text-right py-3 px-4 font-semibold">% of Tot Asset</th>
              <th className="text-right py-3 px-4 font-semibold">Sale Price</th>
              <th className="text-right py-3 px-4 font-semibold">Retail Value</th>
              <th className="text-right py-3 px-4 font-semibold">% of Tot Retail</th>
            </tr>
          </thead>
          <tbody>
            {invData.records.map((record, idx) => {
              if (record.is_type === "warehouse") {
                return (
                  <tr key={`warehouse-${idx}`} className="bg-[#dce9f5] font-semibold text-[#244a66]">
                    <td colSpan={9} className="py-2.5 px-4 text-sm">
                      {record.warehouse_name}
                    </td>
                  </tr>
                );
              } else if (record.is_type === "category") {
                return (
                  <tr key={`category-${idx}`} className="bg-[#eef5fb] font-medium text-[#355676]">
                    <td colSpan={9} className="py-2.5 px-4 text-sm">
                      {record.category_name}
                    </td>
                  </tr>
                );
              } else if (record.is_type === "entry") {
                return (
                  <tr key={`entry-${idx}`} className="border-b border-[#d6e2ec] text-[#355676] hover:bg-[#eef5fb]">
                    <td className="py-2 px-4 text-[13px]">{record.item_name}</td>
                    <td className="py-2 px-4 text-[13px]">{record.item_barcode}</td>
                    <td className="py-2 px-4 text-right text-[13px] tabular-nums">{record.item_qty}</td>
                    <td className="py-2 px-4 text-right text-[13px] tabular-nums">{record.item_avg_cost}</td>
                    <td className="py-2 px-4 text-right text-[13px] tabular-nums font-medium text-[#21425f]">{record.item_asset_value}</td>
                    <td className="py-2 px-4 text-right text-[13px] tabular-nums">{record.item_percent_asset_value}%</td>
                    <td className="py-2 px-4 text-right text-[13px] tabular-nums">{record.item_sale_price}</td>
                    <td className="py-2 px-4 text-right text-[13px] tabular-nums font-medium text-[#21425f]">{record.item_retail_value}</td>
                    <td className="py-2 px-4 text-right text-[13px] tabular-nums">{record.item_percent_retail_value}%</td>
                  </tr>
                );
              } else if (record.is_type === "ware_total") {
                return (
                  <tr key={`ware-total-${idx}`} className="border-t-2 border-[#b7cce0] bg-[#edf4fa] font-semibold text-[#30516d]">
                    <td colSpan={2} className="py-2 px-4 text-sm">{record.ware_total}</td>
                    <td className="py-2 px-4 text-right text-sm tabular-nums font-semibold">{record.ware_qty}</td>
                    <td className="py-2 px-4"></td>
                    <td className="py-2 px-4 text-right text-sm tabular-nums font-semibold">{record.ware_asset_value}</td>
                    <td className="py-2 px-4"></td>
                    <td className="py-2 px-4"></td>
                    <td className="py-2 px-4 text-right text-sm tabular-nums font-semibold">{record.ware_retail_value}</td>
                    <td className="py-2 px-4"></td>
                  </tr>
                );
              } else if (record.is_type === "cat_total") {
                return (
                  <tr key={`cat-total-${idx}`} className="border-t-2 border-[#d9c38f] bg-[#fdf0c8] font-semibold text-[#6d5b2a]">
                    <td colSpan={2} className="py-2 px-4 text-sm">{record.cat_total}</td>
                    <td className="py-2 px-4 text-right text-sm tabular-nums font-semibold">{record.cat_qty}</td>
                    <td className="py-2 px-4"></td>
                    <td className="py-2 px-4 text-right text-sm tabular-nums font-semibold">{record.cat_asset_value}</td>
                    <td className="py-2 px-4 text-right text-sm tabular-nums">{record.cat_totalasset_value}%</td>
                    <td className="py-2 px-4"></td>
                    <td className="py-2 px-4 text-right text-sm tabular-nums font-semibold">{record.cat_retail_value}</td>
                    <td className="py-2 px-4 text-right text-sm tabular-nums">{record.cat_totalretail_value}%</td>
                  </tr>
                );
              } else if (record.is_type === "total") {
                return (
                  <tr key={`total-${idx}`} className="grand-total-row border-t-[3px] border-double border-[#6f94b3] bg-[#d8ead3] font-bold text-base text-[#2f5a2f]">
                    <td colSpan={2} className="py-3 px-4 text-base font-bold">{record.total}</td>
                    <td className="py-3 px-4 text-right text-base font-bold tabular-nums">{record.total_qty}</td>
                    <td className="py-3 px-4"></td>
                    <td className="py-3 px-4 text-right text-base font-bold tabular-nums">{record.total_asset_value}</td>
                    <td className="py-3 px-4 text-right text-base font-bold tabular-nums">{record.net_total_asset}%</td>
                    <td className="py-3 px-4"></td>
                    <td className="py-3 px-4 text-right text-base font-bold tabular-nums">{record.total_retail_value}</td>
                    <td className="py-3 px-4 text-right text-base font-bold tabular-nums">{record.net_total_retail}%</td>
                  </tr>
                );
              }
              return null;
            })}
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
                <h1 className="text-xl font-semibold text-[#1f3f5b]">Inventory Summary</h1>
                <p className="text-xs text-[#2f5878]">Review warehouse, category, and valuation totals in a QuickBooks-style inventory report workspace.</p>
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
            <DialogTitle className="text-base text-[#1f3f5b]">Inventory Summary</DialogTitle>
          </DialogHeader>

          <div className="space-y-4 p-4">
            {/* Date Filter */}
            <div className="rounded-sm border border-[#9db8cf] bg-white shadow-[inset_0_1px_0_rgba(255,255,255,0.88)]">
              <div className="border-b border-[#9db8cf] bg-[linear-gradient(180deg,#eef5fb_0%,#d7e6f2_100%)] px-3 py-2 text-[13px] font-medium text-[#496b88]">
                Date Filters
              </div>
              <div className="p-3">
                <label className="mb-1 block text-sm font-medium">To Date:</label>
                <Input
                  type="date"
                  value={endDateIso}
                  onChange={(e) => setEndDateIso(e.target.value)}
                  className={desktopInputClass}
                />
              </div>
            </div>

            {/* Product Filters */}
            <div className="rounded-sm border border-[#9db8cf] bg-white shadow-[inset_0_1px_0_rgba(255,255,255,0.88)]">
              <div className="border-b border-[#9db8cf] bg-[linear-gradient(180deg,#eef5fb_0%,#d7e6f2_100%)] px-3 py-2 text-[13px] font-medium text-[#496b88]">
                Products Filters
              </div>
              <div className="space-y-3 p-3">
                <div>
                  <label className="mb-1 block text-sm font-medium">Select Item:</label>
                  <select
                    value={selectItem}
                    onChange={(e) => setSelectItem(e.target.value)}
                    onClick={() => fetchItems()}
                    className={desktopSelectClass}
                    disabled={itemsLoading}
                  >
                    <option value="">Select Item</option>
                    {itemsLoading && <option>Loading...</option>}
                    {items.map((item, idx) => (
                      <option key={`item-${item.id || idx}`} value={item.id}>{item.item_name}</option>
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
                    disabled={categoriesLoading}
                  >
                    <option value="">Select Category</option>
                    {categoriesLoading && <option>Loading...</option>}
                    {categories.map((cat, idx) => (
                      <option key={`cat-${cat.id || idx}`} value={cat.id}>{cat.name}</option>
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
                    disabled={warehousesLoading}
                  >
                    <option value="-1">All</option>
                    {warehousesLoading && <option>Loading...</option>}
                    {warehouses.map((wh, idx) => (
                      <option key={`wh-${wh.warehouse_id || idx}`} value={wh.warehouse_id}>{wh.warehouse_name}</option>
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
              <div className="space-y-3 p-3">
                <div>
                  <label className="mb-1 block text-sm font-medium">Below Zero:</label>
                  <select
                    value={belowZero}
                    onChange={(e) => setBelowZero(e.target.value)}
                    className={desktopSelectClass}
                  >
                    <option value="No">No</option>
                    <option value="Yes">Yes</option>
                  </select>
                </div>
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
                  disabled={vendorsLoading}
                >
                  <option value="-1">All</option>
                  {vendorsLoading && <option>Loading...</option>}
                  {vendors.map((vendor, idx) => (
                    <option key={`vendor-${vendor.vendor_id || idx}`} value={vendor.vendor_id}>{vendor.vendor_name}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Customize Filters */}
            <div className="rounded-sm border border-[#9db8cf] bg-white shadow-[inset_0_1px_0_rgba(255,255,255,0.88)]">
              <div className="border-b border-[#9db8cf] bg-[linear-gradient(180deg,#eef5fb_0%,#d7e6f2_100%)] px-3 py-2 text-[13px] font-medium text-[#496b88]">
                Customize Filters
              </div>
              <div className="p-3">
                <label className="flex cursor-pointer items-center gap-2.5 rounded-sm p-2 text-sm hover:bg-[#eef5fb]">
                  <input
                    type="checkbox"
                    checked={showInCotton}
                    onChange={(e) => setShowInCotton(e.target.checked)}
                    className="h-4 w-4 rounded border-[#7ca1bf] text-[#2f6ea3] focus:ring-[#7da5c4]"
                  />
                  <span>Show in Cotton</span>
                </label>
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
            <Button onClick={generateInventoryReport} disabled={invLoading} className={desktopButtonClass}>
              {invLoading ? "Generating..." : "Generate Report"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
