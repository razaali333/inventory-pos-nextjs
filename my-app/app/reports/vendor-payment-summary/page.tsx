// app/reports/vendor-payment-summary/page.tsx
"use client";

import * as React from "react";
import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import DefaultLayout from "@/components/Layouts/DefaultLaout";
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

/* ======================= Types ======================= */
type VendorPaymentRecord = {
  sno?: number;
  vendor_name?: string;
  pay_method?: string;
  pay_date?: string;
  pay_amount?: string;
  des?: string;
  text?: string;
  vendor_total_pay_amount?: string;
  total_pay_amount?: string;
  is_type: string;
};

type VendorPaymentSummaryResponse = {
  report_id: string;
  report_name: string;
  start_date: string;
  end_date: string;
  company_name: string;
  records: VendorPaymentRecord[];
};

type VendorOption = {
  vendor_id: string;
  vendor_name: string;
};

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
export default function VendorPaymentSummaryPage(): JSX.Element {
  const [invOpen, setInvOpen] = useState<boolean>(true);
  const [startDateIso, setStartDateIso] = useState<string>(todayIso());
  const [endDateIso, setEndDateIso] = useState<string>(todayIso());
  const [invLoading, setInvLoading] = useState<boolean>(false);
  const [invError, setInvError] = useState<string | null>(null);
  const [invData, setInvData] = useState<VendorPaymentSummaryResponse | null>(null);

  // Filter states
  const [selectVendor, setSelectVendor] = useState<string>("-1");

  // Dropdown options
  const [vendors, setVendors] = useState<VendorOption[]>([]);

  const REPORT_URL: string = `${process.env.NEXT_PUBLIC_API_BASE}/reports/vendor-payment-summary`;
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
          report_name: "Vendor Payment Summary",
          start_date,
          end_date,
          vendor_id: selectVendor,
        }),
      });
      
      if (!res.ok) {
        const msg = (await res.text()) || "Failed to generate Vendor Payment Summary";
        throw new Error(msg);
      }
      
      const data: VendorPaymentSummaryResponse = await res.json();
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
    <div className={`sticky top-0 z-10 flex items-center justify-between px-4 py-3 print:hidden ${desktopHeaderClass}`}>
      <div className="flex items-center gap-2">
        <Link href="/reports">
          <Button variant="ghost" size="sm" className={`gap-2 ${desktopButtonClass}`}>
            <ArrowLeft className="h-4 w-4" />
            Back to Reports
          </Button>
        </Link>
        <Link href="/dashboard">
          <Button variant="ghost" size="sm" className={`gap-2 ${desktopButtonClass}`}>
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
            className={`gap-1 ${desktopButtonClass}`}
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
    <div className="grid min-h-[360px] place-items-center text-sm text-[#607f99]">
      <div className="text-center p-6">
        <div className="mb-4 text-lg font-semibold text-[#1f3f5b]">Vendor Payment Summary</div>
        <Button onClick={() => setInvOpen(true)} className={desktopButtonClass}>
          Generate Report
        </Button>
        <div className="mt-4 text-[#607f99]">
          Select filters to generate a Vendor Payment Summary report.
        </div>
      </div>
    </div>
  );

  const ReportBody = invData && (
    <div id="print-content" className="p-4 print:p-8">
      <div className="report-header text-center mb-8">
        <h2 className="text-base font-semibold text-[#1f4f78]">{invData.report_name}</h2>
        <p className="mt-1 text-[13px] text-[#5f7c95]">
          <span className="font-semibold text-[#1f4f78]">Report Printed:</span> {formatDisplayDate(invData.end_date)}
        </p>
        <p className="text-[13px] text-[#5f7c95]">
          <span className="font-semibold text-[#1f4f78]">Start Date:</span> {formatDisplayDate(invData.start_date)}
        </p>
        <p className="text-[13px] text-[#5f7c95]">
          <span className="font-semibold text-[#1f4f78]">To Date:</span> {formatDisplayDate(invData.end_date)}
        </p>
        <h1 className="mt-2 text-lg font-bold text-[#153754]">{invData.company_name}</h1>
      </div>

      <div className="w-full overflow-x-auto rounded-sm border border-[#8eacc5] bg-white shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] print:border-0 print:shadow-none">
        <table className="min-w-full text-sm border-collapse">
          <thead className="bg-[linear-gradient(180deg,#eef5fb_0%,#d7e6f2_100%)] text-xs uppercase tracking-wide text-[#496b88]">
            <tr>
              <th className="text-left py-3 px-4 font-semibold">S#</th>
              <th className="text-left py-3 px-4 font-semibold">Vendor Name</th>
              <th className="text-left py-3 px-4 font-semibold">Pay Method</th>
              <th className="text-left py-3 px-4 font-semibold">Date</th>
              <th className="text-right py-3 px-4 font-semibold">Amount</th>
              <th className="text-left py-3 px-4 font-semibold">Remarks</th>
            </tr>
          </thead>
          <tbody>
            {invData.records.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-[#607f99]">
                  No payment records found
                </td>
              </tr>
            ) : (
              invData.records.map((record, idx) => {
                if (record.is_type === "entry") {
                  return (
                    <tr key={`entry-${idx}`} className="border-b border-[#d6e2ec] text-[#355676] hover:bg-[#eef5fb]">
                      <td className="px-4 py-2 text-[13px]">{record.sno}</td>
                      <td className="px-4 py-2 text-[13px]">{record.vendor_name}</td>
                      <td className="px-4 py-2 text-[13px]">{record.pay_method}</td>
                      <td className="px-4 py-2 text-[13px]">{record.pay_date}</td>
                      <td className="px-4 py-2 text-right text-[13px] font-medium tabular-nums">{record.pay_amount}</td>
                      <td className="px-4 py-2 text-[13px]">{record.des}</td>
                    </tr>
                  );
                } else if (record.is_type === "vendor_total") {
                  return (
                    <tr key={`vendor-total-${idx}`} className="border-y border-[#d8c79a] bg-[#fdf0c8] font-semibold text-[#745014]">
                      <td colSpan={4} className="px-4 py-2 text-sm">{record.text}</td>
                      <td className="px-4 py-2 text-right text-sm font-semibold tabular-nums">{record.vendor_total_pay_amount}</td>
                      <td className="px-4 py-2"></td>
                    </tr>
                  );
                } else if (record.is_type === "total") {
                  return (
                    <tr key={`total-${idx}`} className="border-t border-[#a7c49e] bg-[#d8ead3] text-base font-bold text-[#274a2b]">
                      <td colSpan={4} className="px-4 py-3 text-base font-bold"></td>
                      <td className="px-4 py-3 text-right text-base font-bold tabular-nums">{record.total_pay_amount}</td>
                      <td className="px-4 py-3"></td>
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
        <div className="space-y-4 px-4 py-4 md:px-6">
          <div className={desktopWindowClass}>
            <div className={`px-5 py-4 ${desktopHeaderClass}`}>
              <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#31597b]">Reports Center</p>
                  <h1 className="text-xl font-semibold text-[#1f3f5b]">Vendor Payment Summary</h1>
                  <p className="mt-1 text-sm text-[#4f708c]">
                    Review vendor payments in a QuickBooks-style report workspace.
                  </p>
                </div>
                {invData && (
                  <div className="inline-flex items-center rounded-sm border border-[#7c9dbc] bg-[#eef5fb] px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-[#44627d]">
                    {invData.records.length} rows
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className={desktopWindowClass}>
            {Toolbar}
            {!invData ? <div className="px-4 py-6">{EmptyState}</div> : <div className="overflow-auto print:overflow-visible">{ReportBody}</div>}
          </div>
        </div>
      </DefaultLayout>

      <Dialog open={invOpen} onOpenChange={setInvOpen}>
        <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto border-[#6e94b6] bg-[linear-gradient(180deg,#f8fbfe_0%,#dceaf6_100%)] p-0 text-[#24435c] shadow-[0_20px_60px_rgba(15,54,88,0.24)]">
          <DialogHeader className={`px-4 py-3 ${desktopHeaderClass}`}>
            <DialogTitle className="text-base text-[#1f3f5b]">Vendor Payment Summary</DialogTitle>
          </DialogHeader>

          <div className="space-y-4 px-4 py-4">
            {/* Date Filters */}
            <div className="overflow-hidden rounded-sm border border-[#9cb7cc] bg-white shadow-[inset_0_1px_0_rgba(255,255,255,0.7)]">
              <div className="border-b border-[#aac0d1] bg-[linear-gradient(180deg,#edf5fb_0%,#d8e7f3_100%)] px-3 py-2 text-[13px] font-semibold text-[#42627d]">
                Date Filters
              </div>
              <div className="space-y-3 p-3">
                <div>
                  <label className="mb-1 block text-sm font-medium text-[#34516b]">Start Date:</label>
                  <Input
                    type="date"
                    value={startDateIso}
                    onChange={(e) => setStartDateIso(e.target.value)}
                    className={desktopInputClass}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-[#34516b]">To Date:</label>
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
            <div className="overflow-hidden rounded-sm border border-[#9cb7cc] bg-white shadow-[inset_0_1px_0_rgba(255,255,255,0.7)]">
              <div className="border-b border-[#aac0d1] bg-[linear-gradient(180deg,#edf5fb_0%,#d8e7f3_100%)] px-3 py-2 text-[13px] font-semibold text-[#42627d]">
                Vendor Filter
              </div>
              <div className="p-3">
                <label className="mb-1 block text-sm font-medium text-[#34516b]">Select Vendor:</label>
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
          </div>

          {invError && (
            <div className="mx-4 rounded-sm border border-[#d7b3b3] bg-[#fff3f3] p-3 text-sm text-[#9b3d3d]">
              {invError}
            </div>
          )}
          
          <DialogFooter className="mt-4 gap-2 border-t border-[#9db8cf] bg-[#e7f0f7] px-4 py-3">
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
