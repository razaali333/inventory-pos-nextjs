// app/reports/purchase-order-summary/page.tsx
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
type PurchaseOrderRecord = {
  sno?: number;
  po_date?: string;
  date?: string;
  po_vend_name?: string;
  vendor_name?: string;
  po_no?: string;
  invoice_no?: string;
  po_amount?: string;
  po_qty?: string;
  item_name?: string;
  barcode?: string;
  purchase_price?: string;
  sale_price?: string;
  quantity?: string;
  sub_total?: string;
  all_vend_total_po_amount?: string;
  all_vend_total_po_qty?: string;
  inv_sub_total?: string;
  inv_total_qty?: string;
  total?: string;
  total_qty?: string;
  is_type: string;
};

type PurchaseOrderSummaryResponse = {
  report_id: string;
  report_name: string;
  start_date: string;
  end_date: string;
  show_invoice_detail: string;
  company_name: string;
  records: PurchaseOrderRecord[];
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
export default function PurchaseOrderSummaryPage(): JSX.Element {
  const [invOpen, setInvOpen] = useState<boolean>(true);
  const [startDateIso, setStartDateIso] = useState<string>(todayIso());
  const [endDateIso, setEndDateIso] = useState<string>(todayIso());
  const [invLoading, setInvLoading] = useState<boolean>(false);
  const [invError, setInvError] = useState<string | null>(null);
  const [invData, setInvData] = useState<PurchaseOrderSummaryResponse | null>(null);

  // Filter states
  const [selectVendor, setSelectVendor] = useState<string>("-1");
  const [showInvoiceDetail, setShowInvoiceDetail] = useState<boolean>(false);

  // Dropdown options
  const [vendors, setVendors] = useState<VendorOption[]>([]);

  const REPORT_URL: string = `${process.env.NEXT_PUBLIC_API_BASE}/reports/purchase-order-summary`;
  const VENDORS_URL: string = `${process.env.NEXT_PUBLIC_API_BASE}/vendors`;

  const fetchVendors = async () => {
    if (vendors.length > 0) return;
    try {
      const res = await fetch(VENDORS_URL);
      if (res.ok) {
        const data = await res.json();
        setVendors(Array.isArray(data) ? data : []);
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
          report_name: "Purchase Order Summary",
          start_date,
          end_date,
          vendor_id: selectVendor,
          show_invoice_detail: showInvoiceDetail ? "1" : "0",
        }),
      });
      
      if (!res.ok) {
        const msg = (await res.text()) || "Failed to generate Purchase Order Summary";
        throw new Error(msg);
      }
      
      const data: PurchaseOrderSummaryResponse = await res.json();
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
        <div className="mb-4 text-lg font-semibold text-[#1f3f5b]">Purchase Order Summary</div>
        <Button onClick={() => setInvOpen(true)} className={`${desktopButtonClass} mb-4 h-9 px-4`}>
          Generate Report
        </Button>
        <div className="text-[#607f99]">
          Select filters to generate a Purchase Order Summary report.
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
          <span className="font-semibold text-[#31597b]">To Date:</span> {formatDisplayDate(invData.end_date)}
        </p>
        <h1 className="mt-2 text-lg font-bold text-[#1f3f5b]">{invData.company_name}</h1>
      </div>

      <div className="w-full overflow-x-auto rounded-sm border border-[#9db8cf] bg-white shadow-[inset_0_1px_0_rgba(255,255,255,0.88)] print:border-0 print:shadow-none">
        {invData.show_invoice_detail === "0" ? (
          // Summary View
          <table className="min-w-full text-sm border-collapse">
            <thead className="bg-[linear-gradient(180deg,#eef5fb_0%,#d7e6f2_100%)] text-xs uppercase tracking-wide text-[#496b88]">
              <tr>
                <th className="text-left py-3 px-4 font-semibold">S#</th>
                <th className="text-left py-3 px-4 font-semibold">Date</th>
                <th className="text-left py-3 px-4 font-semibold">Vendor Name</th>
                <th className="text-left py-3 px-4 font-semibold">PO #</th>
                <th className="text-right py-3 px-4 font-semibold">Amount</th>
                <th className="text-right py-3 px-4 font-semibold">Qty</th>
              </tr>
            </thead>
            <tbody>
              {invData.records.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-[#607f99]">
                    No purchase orders found
                  </td>
                </tr>
              ) : (
                invData.records.map((record, idx) => {
                  if (record.is_type === "entry") {
                    return (
                      <tr key={`entry-${idx}`} className="border-b border-[#d6e2ec] text-[#355676] hover:bg-[#eef5fb]">
                        <td className="py-2 px-4 text-[13px]">{record.sno}</td>
                        <td className="py-2 px-4 text-[13px]">{record.po_date}</td>
                        <td className="py-2 px-4 text-[13px]">{record.po_vend_name}</td>
                        <td className="py-2 px-4 text-[13px]">{record.po_no}</td>
                        <td className="py-2 px-4 text-right text-[13px] tabular-nums font-medium text-[#21425f]">{record.po_amount}</td>
                        <td className="py-2 px-4 text-right text-[13px] tabular-nums">{record.po_qty}</td>
                      </tr>
                    );
                  } else if (record.is_type === "total") {
                    return (
                      <tr key={`total-${idx}`} className="border-t-[3px] border-double border-[#6f94b3] bg-[#d8ead3] font-bold text-base text-[#2f5a2f]">
                        <td colSpan={4} className="py-3 px-4 text-base font-bold"></td>
                        <td className="py-3 px-4 text-right text-base font-bold tabular-nums">{record.all_vend_total_po_amount}</td>
                        <td className="py-3 px-4 text-right text-base font-bold tabular-nums">{record.all_vend_total_po_qty}</td>
                      </tr>
                    );
                  }
                  return null;
                })
              )}
            </tbody>
          </table>
        ) : (
          // Detail View
          <table className="min-w-full text-sm border-collapse">
            <thead className="bg-[linear-gradient(180deg,#eef5fb_0%,#d7e6f2_100%)] text-xs uppercase tracking-wide text-[#496b88]">
              <tr>
                <th className="text-left py-3 px-4 font-semibold">Date</th>
                <th className="text-left py-3 px-4 font-semibold">Vendor Name</th>
                <th className="text-left py-3 px-4 font-semibold">Item Name</th>
                <th className="text-left py-3 px-4 font-semibold">Barcode</th>
                <th className="text-left py-3 px-4 font-semibold">Invoice #</th>
                <th className="text-right py-3 px-4 font-semibold">Purchase Price</th>
                <th className="text-right py-3 px-4 font-semibold">Sale Price</th>
                <th className="text-right py-3 px-4 font-semibold">Quantity</th>
                <th className="text-right py-3 px-4 font-semibold">Sub Total</th>
              </tr>
            </thead>
            <tbody>
              {invData.records.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-[#607f99]">
                    No invoice details found
                  </td>
                </tr>
              ) : (
                invData.records.map((record, idx) => {
                  if (record.is_type === "purchase_invoice_detail") {
                    return (
                      <tr key={`detail-${idx}`} className="border-b border-[#d6e2ec] text-[#355676] hover:bg-[#eef5fb]">
                        <td className="py-2 px-4 text-[13px]">{record.date}</td>
                        <td className="py-2 px-4 text-[13px]">{record.vendor_name}</td>
                        <td className="py-2 px-4 text-[13px]">{record.item_name}</td>
                        <td className="py-2 px-4 text-[13px]">{record.barcode}</td>
                        <td className="py-2 px-4 text-[13px]">{record.invoice_no}</td>
                        <td className="py-2 px-4 text-right text-[13px] tabular-nums">{record.purchase_price}</td>
                        <td className="py-2 px-4 text-right text-[13px] tabular-nums">{record.sale_price}</td>
                        <td className="py-2 px-4 text-right text-[13px] tabular-nums">{record.quantity}</td>
                        <td className="py-2 px-4 text-right text-[13px] tabular-nums font-medium text-[#21425f]">{record.sub_total}</td>
                      </tr>
                    );
                  } else if (record.is_type === "inv_sub_total") {
                    return (
                      <tr key={`inv-total-${idx}`} className="border-t-2 border-[#d9c38f] bg-[#fdf0c8] font-semibold text-[#6d5b2a]">
                        <td colSpan={7} className="py-2 px-4 text-sm"></td>
                        <td className="py-2 px-4 text-right text-sm tabular-nums font-semibold">{record.inv_total_qty}</td>
                        <td className="py-2 px-4 text-right text-sm tabular-nums font-semibold">{record.inv_sub_total}</td>
                      </tr>
                    );
                  } else if (record.is_type === "total") {
                    return (
                      <tr key={`total-${idx}`} className="border-t-[3px] border-double border-[#6f94b3] bg-[#d8ead3] font-bold text-base text-[#2f5a2f]">
                        <td colSpan={7} className="py-3 px-4 text-base font-bold"></td>
                        <td className="py-3 px-4 text-right text-base font-bold tabular-nums">{record.total_qty}</td>
                        <td className="py-3 px-4 text-right text-base font-bold tabular-nums">{record.total}</td>
                      </tr>
                    );
                  }
                  return null;
                })
              )}
            </tbody>
          </table>
        )}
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
                <h1 className="text-xl font-semibold text-[#1f3f5b]">Purchase Order Summary</h1>
                <p className="text-xs text-[#2f5878]">Review vendor purchase orders and invoice details in a QuickBooks-style purchasing workspace.</p>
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
            <DialogTitle className="text-base text-[#1f3f5b]">Purchase Order Summary</DialogTitle>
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
                  <label className="mb-1 block text-sm font-medium">To Date:</label>
                  <Input
                    type="date"
                    value={endDateIso}
                    onChange={(e) => setEndDateIso(e.target.value)}
                    className={desktopInputClass}
                  />
                </div>
              </div>
            </div>

            {/* Vendor Filter */}
            <div className="rounded-sm border border-[#9db8cf] bg-white shadow-[inset_0_1px_0_rgba(255,255,255,0.88)]">
              <div className="border-b border-[#9db8cf] bg-[linear-gradient(180deg,#eef5fb_0%,#d7e6f2_100%)] px-3 py-2 text-[13px] font-medium text-[#496b88]">
                Vendor Filter
              </div>
              <div className="p-3">
                <label className="mb-1 block text-sm font-medium">Select Vendor:</label>
                <select
                  value={selectVendor}
                  onChange={(e) => setSelectVendor(e.target.value)}
                  onClick={() => fetchVendors()}
                  className={desktopSelectClass}
                >
                  <option value="-1">All Vendors</option>
                  {vendors.map((vendor, idx) => (
                    <option key={`vendor-${vendor.vendor_id || idx}`} value={vendor.vendor_id}>
                      {vendor.vendor_name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Display Options */}
            <div className="rounded-sm border border-[#9db8cf] bg-white shadow-[inset_0_1px_0_rgba(255,255,255,0.88)]">
              <div className="border-b border-[#9db8cf] bg-[linear-gradient(180deg,#eef5fb_0%,#d7e6f2_100%)] px-3 py-2 text-[13px] font-medium text-[#496b88]">
                Display Options
              </div>
              <div className="p-3">
                <label className="flex cursor-pointer items-center gap-2.5 rounded-sm p-2 text-sm hover:bg-[#eef5fb]">
                  <Checkbox
                    id="show-detail"
                    checked={showInvoiceDetail}
                    onCheckedChange={(checked) => setShowInvoiceDetail(checked === true)}
                    className="border-[#7ca1bf] data-[state=checked]:bg-[#2f6ea3] data-[state=checked]:text-white"
                  />
                  <span
                    className="font-medium leading-none"
                  >
                    Show Invoice Detail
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
