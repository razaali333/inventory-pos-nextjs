// app/reports/account-payable/page.tsx
"use client";

import * as React from "react";
import { useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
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
type AccountPayableRecord = {
  sno?: number;
  vendor_id?: string;
  vendor_name?: string;
  amount?: string;
  total?: string;
  total_amount?: string;
  is_type: string;
};

type AccountPayableResponse = {
  report_id: string;
  report_name: string;
  start_date: string;
  end_date: string;
  company_name: string;
  records: AccountPayableRecord[];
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
export default function AccountPayablePage(): JSX.Element {
  const searchParams = useSearchParams();
  const toDateParam = searchParams.get("to");

  const [apOpen, setApOpen] = useState<boolean>(!toDateParam);
  const [apToIso, setApToIso] = useState<string>(toDateParam || todayIso());
  const [apLoading, setApLoading] = useState<boolean>(false);
  const [apError, setApError] = useState<string | null>(null);
  const [apData, setApData] = useState<AccountPayableResponse | null>(null);

  // Filter states
  const [selectVendor, setSelectVendor] = useState<string>("-1");

  // Dropdown options
  const [vendors, setVendors] = useState<VendorOption[]>([]);

  const ACCOUNT_PAYABLE_URL: string = `${process.env.NEXT_PUBLIC_API_BASE}/reports/account-payable`;
  const VENDORS_URL: string = `${process.env.NEXT_PUBLIC_API_BASE}/vendors/allVendors`;

  // Fetch dropdown options on mount
  useEffect(() => {
    void fetchDropdownOptions();
  }, []);

  useEffect(() => {
    if (toDateParam && !apData) {
      void generateAccountPayable();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [toDateParam]);

  async function fetchDropdownOptions(): Promise<void> {
    try {
      const vendorRes = await fetch(VENDORS_URL);
      if (vendorRes.ok) {
        const vendorData = await vendorRes.json();
        console.log("Vendor API Response:", vendorData);
        
        // Handle different response formats
        if (Array.isArray(vendorData)) {
          // Direct array response
          setVendors(vendorData);
        } else if (vendorData && Array.isArray(vendorData.vendors)) {
          // Response format: { vendors: [...] }
          setVendors(vendorData.vendors);
        } else if (vendorData && typeof vendorData === 'object') {
          // Single vendor object wrapped - extract to array
          const vendorArray = Object.values(vendorData).filter(
            (item): item is VendorOption => 
              typeof item === 'object' && 
              item !== null && 
              'vendor_name' in item
          );
          setVendors(vendorArray);
        } else {
          console.error("Vendor data is not in expected format:", vendorData);
          setVendors([]);
        }
      } else {
        console.error("Failed to fetch vendors:", vendorRes.status);
        setVendors([]);
      }
    } catch (error) {
      console.error("Failed to fetch dropdown options:", error);
      setVendors([]);
    }
  }

  async function generateAccountPayable(): Promise<void> {
    setApError(null);
    setApLoading(true);
    try {
      const start_date = isoToDMY(apToIso);
      const end_date = isoToDMY(apToIso);
      
      const res = await fetch(ACCOUNT_PAYABLE_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          "X-Requested-With": "XMLHttpRequest",
        },
        body: JSON.stringify({
          start_date,
          end_date,
          vendor_id: selectVendor,
        }),
      });
      
      if (!res.ok) {
        const msg = (await res.text()) || "Failed to generate Account Payable";
        throw new Error(msg);
      }
      
      const data: AccountPayableResponse = await res.json();
      setApData(data);
      setApOpen(false);
    } catch (e: unknown) {
      setApError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setApLoading(false);
    }
  }

  /* ======================= Print Functionality ======================= */
  const handlePrint = () => {
    window.print();
  };

  /* ======================= UI Blocks ======================= */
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

      {apData && (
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
            onClick={() => setApOpen(true)}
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
        <div className="mb-4 text-lg font-semibold text-[#1f3f5b]">Account Payable</div>
        <Button onClick={() => setApOpen(true)} className={`${desktopButtonClass} mb-4 h-9 px-4`}>
          Generate Report
        </Button>
        <div className="text-[#607f99]">
          Select filters to generate an Account Payable report.
        </div>
      </div>
    </div>
  );

  const ReportBody = apData && (
    <div id="print-content" className="bg-[#eef5fb] p-4 print:bg-white print:p-8">
      <div className="report-header mb-8 text-center">
        <h2 className="text-base font-semibold text-[#1f3f5b]">{apData.company_name}</h2>
        <h1 className="mt-1 text-lg font-bold text-[#1f3f5b]">{apData.report_name}</h1>
        <p className="mt-1 text-[13px] text-[#496b88]">
          To Date: {formatDisplayDate(apData.end_date)}
        </p>
      </div>

      <div className="w-full overflow-x-auto rounded-sm border border-[#9db8cf] bg-white shadow-[inset_0_1px_0_rgba(255,255,255,0.88)] print:border-0 print:shadow-none">
        <table className="min-w-full text-sm border-collapse">
          <thead className="bg-[linear-gradient(180deg,#eef5fb_0%,#d7e6f2_100%)] text-xs uppercase tracking-wide text-[#496b88]">
            <tr>
              <th className="text-left py-3 px-4 font-semibold">Serial#</th>
              <th className="text-left py-3 px-4 font-semibold">Vendor ID</th>
              <th className="text-left py-3 px-4 font-semibold">Vendor Name</th>
              <th className="text-right py-3 px-4 font-semibold">Balance</th>
            </tr>
          </thead>
          <tbody>
            {apData.records.map((record, idx) => {
              if (record.is_type === "entry") {
                return (
                  <tr key={`entry-${idx}`} className="border-b border-[#d6e2ec] text-[#355676] hover:bg-[#eef5fb]">
                    <td className="px-4 py-2 text-[13px]">{record.sno}</td>
                    <td className="px-4 py-2 text-[13px]">{record.vendor_id}</td>
                    <td className="px-4 py-2 text-[13px]">{record.vendor_name}</td>
                    <td className="px-4 py-2 text-right text-[13px] tabular-nums font-medium text-[#21425f]">
                      {record.amount || "0.00"}
                    </td>
                  </tr>
                );
              } else if (record.is_type === "total") {
                return (
                  <tr key={`total-${idx}`} className="grand-total-row border-t-[3px] border-double border-[#6f94b3] bg-[#fff4cf] text-base font-bold text-[#1f3f5b]">
                    <td colSpan={3} className="px-4 py-3 text-base font-bold">
                      {record.total}
                    </td>
                    <td className="px-4 py-3 text-right text-base font-bold tabular-nums">
                      {record.total_amount || "0.00"}
                    </td>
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
            size: portrait;
          }

          body * {
            visibility: hidden;
          }

          #print-content,
          #print-content * {
            visibility: visible;
          }

          #print-content {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
          }

          * {
            print-color-adjust: exact;
            -webkit-print-color-adjust: exact;
            color-adjust: exact;
          }

          table {
            width: 100%;
            border-collapse: collapse;
            page-break-inside: auto;
            font-size: 10pt;
          }

          thead {
            display: table-header-group;
            background-color: #f3f4f6 !important;
          }

          tr {
            page-break-inside: avoid;
            page-break-after: auto;
          }

          th {
            background-color: #f3f4f6 !important;
            padding: 8px 6px !important;
            text-align: left;
            font-weight: 600;
            border-bottom: 2px solid #d1d5db;
            font-size: 9pt;
          }

          td {
            padding: 6px !important;
            border-bottom: 1px solid #e5e7eb;
            font-size: 10pt;
          }

          .grand-total-row {
            background-color: #fef3c7 !important;
            font-weight: 700;
            font-size: 11pt;
            border-top: 3px double #000 !important;
          }

          .report-header {
            text-align: center;
            margin-bottom: 20px;
          }

          .report-header h1 {
            font-size: 18pt;
            font-weight: 700;
            margin-bottom: 4px;
          }

          .report-header h2 {
            font-size: 14pt;
            font-weight: 600;
            margin-bottom: 4px;
          }

          .report-header p {
            font-size: 10pt;
            color: #6b7280;
          }

          .border,
          .shadow-sm,
          .rounded-md {
            border: none !important;
            box-shadow: none !important;
            border-radius: 0 !important;
          }
        }
      `}</style>
      
      <DefaultLayout>
        <div className="space-y-4 text-sm text-[#24435c]">
          <div className={desktopWindowClass}>
            <div className={`${desktopHeaderClass} flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between`}>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#31597b]">Reports Center</p>
                <h1 className="text-xl font-semibold text-[#1f3f5b]">Account Payable</h1>
                <p className="text-xs text-[#2f5878]">Review vendor balances and total outstanding payables in a QuickBooks-style report workspace.</p>
              </div>
              {apData && (
                <div className="rounded-sm border border-[#8fb0ca] bg-white/70 px-2 py-1 text-xs font-semibold uppercase tracking-[0.14em] text-[#496b88]">
                  {apData.records.length} rows loaded
                </div>
              )}
            </div>
          </div>

          <div className={desktopWindowClass}>
            {Toolbar}
            {!apData ? EmptyState : <div className="overflow-auto print:overflow-visible">{ReportBody}</div>}
          </div>
        </div>
      </DefaultLayout>

      {/* Generate Report Modal */}
      <Dialog open={apOpen} onOpenChange={setApOpen}>
        <DialogContent className="max-w-lg overflow-hidden border-[#6e94b6] bg-[linear-gradient(180deg,#f8fbfe_0%,#dceaf6_100%)] p-0 text-[#24435c] shadow-[0_20px_60px_rgba(15,54,88,0.24)]">
          <DialogHeader className={`${desktopHeaderClass} px-4 py-3`}>
            <DialogTitle className="text-base text-[#1f3f5b]">Account Payable</DialogTitle>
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
                    value={apToIso}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      setApToIso(e.target.value)
                    }
                    className={desktopInputClass}
                  />
                </div>
                <div className="rounded-sm border border-[#d6e2ec] bg-[#eef5fb] p-2 text-xs text-[#607f99]">
                  Will send as <span className="font-mono font-medium">{isoToDMY(apToIso)}</span>
                </div>
              </div>
            </div>

            {/* Vendor Filter */}
            <div className="rounded-sm border border-[#9db8cf] bg-white shadow-[inset_0_1px_0_rgba(255,255,255,0.88)]">
              <div className="border-b border-[#9db8cf] bg-[linear-gradient(180deg,#eef5fb_0%,#d7e6f2_100%)] px-3 py-2 text-[13px] font-medium text-[#496b88]">
                Customer Filters
              </div>
              <div className="p-3">
                <div>
                  <label className="mb-1 block text-sm font-medium">Select Vendor:</label>
                  <select
                    value={selectVendor}
                    onChange={(e) => setSelectVendor(e.target.value)}
                    className={desktopSelectClass}
                  >
                    <option value="-1">All</option>
                    {Array.isArray(vendors) && vendors.map((vendor, idx) => (
                      <option key={`vendor-${vendor.vendor_id || idx}`} value={vendor.vendor_id}>
                        {vendor.vendor_name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          </div>

          {apError && (
            <div className="rounded-sm border border-red-200 bg-red-50 p-3 text-sm text-red-600">
              {apError}
            </div>
          )}
          
          <DialogFooter className="mt-4 gap-2 border-t border-[#9db8cf] bg-[#eef5fb] px-4 py-3">
            <Button variant="outline" onClick={() => setApOpen(false)} className={desktopButtonClass}>
              Cancel
            </Button>
            <Button onClick={generateAccountPayable} disabled={apLoading} className={desktopButtonClass}>
              {apLoading ? "Generating..." : "Generate Report"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
