// app/reports/account-receivable/page.tsx
"use client";

import * as React from "react";
import { useState, useEffect, useMemo } from "react";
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
  ChevronDown,
  ChevronRight,
  Columns,
  Rows,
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
type AccountReceivableRecord = {
  sno?: number;
  cust_id?: string;
  cust_name?: string;
  cust_mobile?: string;
  cust_limit?: number;
  cust_type?: string;
  amount?: string;
  last_payment?: string;
  last_date?: string;
  color?: string;
  class?: string;
  category_id?: string;
  category_name?: string;
  cat_num?: number;
  cat_total?: string;
  cat_amount?: string;
  catLast_amount?: string;
  total?: string;
  total_amount?: string;
  totalLast_amount?: string;
  is_type: string;
};

type AccountReceivableResponse = {
  report_id: string;
  report_name: string;
  start_date: string;
  end_date: string;
  over_limit: string;
  last_payment: string;
  company_name: string;
  records: AccountReceivableRecord[];
};

type SelectOption = {
  id: string;
  cust_type_name: string;
};
type SelectOption1 = {
  id: string;
  cust_group_name: string;
};
type SelectOption0 = {
  id: string;
  cust_name: string;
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

/* ======================= Row Styling ======================= */
const rowClass = (t: string, color?: string): string => {
  const baseClass = "border-b border-border/50";
  
  switch (t) {
    case "entry":
      return `${baseClass} text-[13px] text-[#355676] hover:bg-[#eef5fb] ${color || ""}`;
    case "cat_total":
      return `${baseClass} border-t-2 border-[#9db8cf] bg-[#fff4cf] font-semibold text-[#21425f]`;
    case "total":
      return "border-t-[3px] border-double border-[#6f94b3] bg-[#dcefdc] text-base font-bold text-[#1f3f5b]";
    case "category":
      return "bg-[#eef5fb] text-[13px] font-medium text-[#2a4c68]";
    default:
      return baseClass;
  }
};

/* ======================= Page ======================= */
export default function AccountReceivablePage(): JSX.Element {
  const searchParams = useSearchParams();
  const toDateParam = searchParams.get("to");

  const [arOpen, setArOpen] = useState<boolean>(!toDateParam);
  const [arToIso, setArToIso] = useState<string>(toDateParam || todayIso());
  const [arLoading, setArLoading] = useState<boolean>(false);
  const [arError, setArError] = useState<string | null>(null);
  const [arData, setArData] = useState<AccountReceivableResponse | null>(null);

  // Filter states
  const [selectCustomer, setSelectCustomer] = useState<string>("-1");
  const [groupRegion, setGroupRegion] = useState<string>("-1");
  const [customerType, setCustomerType] = useState<string>("-1");
  const [belowCustomers, setBelowCustomers] = useState<string>("Yes");
  const [overDueCustomer, setOverDueCustomer] = useState<boolean>(false);
  const [showLastPayment, setShowLastPayment] = useState<boolean>(true);
  const [nonCollectedCustomer, setNonCollectedCustomer] = useState<boolean>(false);

  // Dropdown options (fetch from API)
  const [customers, setCustomers] = useState<SelectOption0[]>([]);
  const [regions, setRegions] = useState<SelectOption1[]>([]);
  const [types, setTypes] = useState<SelectOption[]>([]);

  // Collapsed state for customer groups
  const [collapsedSections, setCollapsedSections] = useState<Set<string>>(
    new Set()
  );

  const ACCOUNT_RECEIVABLE_URL: string = `${process.env.NEXT_PUBLIC_API_BASE}/reports/account-receivable`;
  const CUSTOMERS_URL: string = `${process.env.NEXT_PUBLIC_API_BASE}/customers`;
  const REGIONS_URL: string = `${process.env.NEXT_PUBLIC_API_BASE}/customer-groups`;
  const TYPES_URL: string = `${process.env.NEXT_PUBLIC_API_BASE}/customer-types`;

  const toggleSection = (sectionKey: string): void => {
    setCollapsedSections((prev) => {
      const s = new Set(prev);
      if (s.has(sectionKey)) s.delete(sectionKey);
      else s.add(sectionKey);
      return s;
    });
  };

  const expandAll = () => setCollapsedSections(new Set());
  
  const collapseAll = () => {
    if (!arData) return;
    const all = new Set(
      arData.records
        .filter((r) => r.is_type === "category" && r.category_name)
        .map((r) => r.category_name!)
    );
    setCollapsedSections(all);
  };

  // Fetch dropdown options on mount
  useEffect(() => {
    void fetchDropdownOptions();
  }, []);

  useEffect(() => {
    if (toDateParam && !arData) {
      void generateAccountReceivable();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [toDateParam]);

  async function fetchDropdownOptions(): Promise<void> {
    try {
      // Fetch customers
      const custRes = await fetch(CUSTOMERS_URL);
      if (custRes.ok) {
        const custData = await custRes.json();
        setCustomers(custData);
      }

      // Fetch regions
      const regRes = await fetch(REGIONS_URL);
      if (regRes.ok) {
        const regData = await regRes.json();
        setRegions(regData);
      }

      // Fetch types
      const typeRes = await fetch(TYPES_URL);
      if (typeRes.ok) {
        const typeData = await typeRes.json();
        setTypes(typeData);
      }
    } catch (error) {
      console.error("Failed to fetch dropdown options:", error);
    }
  }

  async function generateAccountReceivable(): Promise<void> {
    setArError(null);
    setArLoading(true);
    try {
      const end_date = isoToDMY(arToIso);
      
      const res = await fetch(ACCOUNT_RECEIVABLE_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          "X-Requested-With": "XMLHttpRequest",
        },
        body: JSON.stringify({
          start_date: "",
          end_date,
          over_limit_detail: overDueCustomer ? "1" : "0",
          last_payment: showLastPayment ? "1" : "0",
          customer_id: selectCustomer,
          customer_type: customerType,
          customer_region: groupRegion,
          below_zero_price: belowCustomers === "Yes" ? "1" : "0",
          non_collected_customer: nonCollectedCustomer ? "1" : "0",
        }),
      });
      
      if (!res.ok) {
        const msg = (await res.text()) || "Failed to generate Account Receivable";
        throw new Error(msg);
      }
      
      const data: AccountReceivableResponse = await res.json();
      setArData(data);
      setArOpen(false);
    } catch (e: unknown) {
      setArError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setArLoading(false);
    }
  }

  /* ======================= Render Records ======================= */
  const renderedRows = useMemo(() => {
    if (!arData) return [] as JSX.Element[];

    const out: JSX.Element[] = [];
    let currentGroupName: string | null = null;
    let groupRows: AccountReceivableRecord[] = [];

    const flushGroup = () => {
      if (!currentGroupName || groupRows.length === 0) return;
      const isCollapsed = collapsedSections.has(currentGroupName);
      
      if (!isCollapsed) {
        groupRows.forEach((rec, i) => {
          const cls = rowClass(rec.is_type, rec.color);
          const printClass = rec.is_type === "cat_total" ? "category-total-row" : 
                           rec.color ? "over-limit" : "";
          
          out.push(
            <tr key={`${currentGroupName}-row-${i}`} className={`${cls} ${printClass}`}>
              {rec.is_type === "entry" ? (
                <>
                  <td className="py-2 px-3 text-[13px]">{rec.sno}</td>
                  <td className="py-2 px-3 text-[13px]">{rec.cust_id}</td>
                  <td className="py-2 px-3 text-[13px]">{rec.cust_name}</td>
                  <td className="py-2 px-3 text-[13px]">{rec.cust_mobile}</td>
                  <td className="py-2 px-3 text-right text-[13px] tabular-nums">
                    {rec.cust_limit ? rec.cust_limit.toFixed(2) : "0.00"}
                  </td>
                  <td className="py-2 px-3 text-[13px]">{rec.cust_type}</td>
                  <td className="py-2 px-3 text-right text-[13px] tabular-nums font-medium">
                    {rec.amount || "0.00"}
                  </td>
                  {showLastPayment && (
                    <>
                      <td className="py-2 px-3 text-right text-[13px] tabular-nums">
                        {rec.last_payment || "0.00"}
                      </td>
                      <td className="py-2 px-3 text-[13px] text-center">
                        {rec.last_date || "-"}
                      </td>
                    </>
                  )}
                </>
              ) : rec.is_type === "cat_total" ? (
                <>
                  <td colSpan={6} className="py-2 px-3 text-[13px] font-semibold">
                    {rec.cat_total}
                  </td>
                  <td className="py-2 px-3 text-right text-[13px] font-semibold tabular-nums">
                    {rec.cat_amount || "0.00"}
                  </td>
                  {showLastPayment && (
                    <>
                      <td className="py-2 px-3 text-right text-[13px] font-semibold tabular-nums">
                        {rec.catLast_amount || "0.00"}
                      </td>
                      <td className="py-2 px-3"></td>
                    </>
                  )}
                </>
              ) : null}
            </tr>
          );
        });
      }
      groupRows = [];
    };

    arData.records.forEach((record, idx) => {
      if (record.is_type === "category" && record.category_name) {
        flushGroup();
        currentGroupName = record.category_name;
        const collapsed = collapsedSections.has(currentGroupName);

        out.push(
          <tr key={`category-${idx}`} className="category-row bg-[#d7e6f2]">
            <td colSpan={showLastPayment ? 9 : 7} className="py-2.5 px-3">
              <button
                onClick={() => toggleSection(currentGroupName!)}
                aria-expanded={!collapsed}
                className="flex w-full items-center justify-between text-sm font-semibold text-[#21425f] hover:text-[#1f3f5b] print:pointer-events-none"
              >
                <div className="flex items-center gap-2">
                  {collapsed ? (
                    <ChevronRight className="h-4 w-4 print:hidden" />
                  ) : (
                    <ChevronDown className="h-4 w-4 print:hidden" />
                  )}
                  <span>{record.category_name}</span>
                </div>
                <span className="text-xs text-[#607f99] print:hidden">
                  {collapsed ? "Expand" : "Collapse"}
                </span>
              </button>
            </td>
          </tr>
        );
      } else if (record.is_type === "total") {
        flushGroup();
        const cls = rowClass(record.is_type);
        out.push(
          <tr key={`total-${idx}`} className={`${cls} grand-total-row`}>
            <td colSpan={6} className="py-3 px-3 text-base font-bold">
              {record.total}
            </td>
            <td className="py-3 px-3 text-right text-base font-bold tabular-nums">
              {record.total_amount || "0.00"}
            </td>
            {showLastPayment && (
              <>
                <td className="py-3 px-3 text-right text-base font-bold tabular-nums">
                  {record.totalLast_amount || "0.00"}
                </td>
                <td className="py-3 px-3"></td>
              </>
            )}
          </tr>
        );
      } else {
        groupRows.push(record);
      }
    });

    if (groupRows.length > 0) flushGroup();

    return out;
  }, [arData, collapsedSections, showLastPayment]);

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

      {arData && (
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
            variant="outline"
            size="sm"
            className={`${desktopButtonClass} gap-1`}
            onClick={expandAll}
            title="Expand all"
          >
            <Rows className="h-4 w-4" />
            Expand all
          </Button>
          <Button
            variant="outline"
            size="sm"
            className={`${desktopButtonClass} gap-1`}
            onClick={collapseAll}
            title="Collapse all"
          >
            <Columns className="h-4 w-4" />
            Collapse all
          </Button>
          <Button
            onClick={() => setArOpen(true)}
            variant="default"
            size="sm"
            className={`${desktopButtonClass} ml-1`}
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
        <div className="mb-4 text-lg font-semibold text-[#1f3f5b]">Account Receivable</div>
        <Button onClick={() => setArOpen(true)} className={`${desktopButtonClass} mb-4 h-9 px-4`}>
          Generate Report
        </Button>
        <div className="text-[#607f99]">
          Select filters to generate an Account Receivable report.
        </div>
      </div>
    </div>
  );

  const ReportBody = arData && (
    <div id="print-content" className="bg-[#eef5fb] p-4 print:bg-white print:p-8">
      <div className="report-header mb-8 text-center">
        <h2 className="text-base font-semibold text-[#1f3f5b]">{arData.company_name}</h2>
        <h1 className="mt-1 text-lg font-bold text-[#1f3f5b]">{arData.report_name}</h1>
        <p className="mt-1 text-[13px] text-[#496b88]">
          To Date: {formatDisplayDate(arData.end_date)}
        </p>
      </div>

      <div className="w-full overflow-x-auto rounded-sm border border-[#9db8cf] bg-white shadow-[inset_0_1px_0_rgba(255,255,255,0.88)] print:border-0 print:shadow-none">
        <table className="min-w-full text-sm border-collapse">
          <thead className="sticky top-0 z-10 bg-[linear-gradient(180deg,#eef5fb_0%,#d7e6f2_100%)] text-xs uppercase tracking-wide text-[#496b88]">
            <tr>
              <th className="text-left py-3 px-4 font-semibold w-[80px]">S.NO</th>
              <th className="text-left py-3 px-4 font-semibold w-[120px]">Customer ID</th>
              <th className="text-left py-3 px-4 font-semibold min-w-[200px]">Customer Name</th>
              <th className="text-left py-3 px-4 font-semibold w-[140px]">Mobile</th>
              <th className="text-right py-3 px-4 font-semibold w-[120px]">Credit Limit</th>
              <th className="text-left py-3 px-4 font-semibold w-[120px]">Type</th>
              <th className="text-right py-3 px-4 font-semibold w-[120px]">Balance</th>
              {showLastPayment && (
                <>
                  <th className="text-right py-3 px-4 font-semibold w-[120px]">Last Payment</th>
                  <th className="text-center py-3 px-4 font-semibold w-[120px]">Last Date</th>
                </>
              )}
            </tr>
          </thead>
          <tbody>{renderedRows}</tbody>
        </table>
      </div>
    </div>
  );

  return (
    <>
      <style jsx global>{`
        @media print {
          /* Reset page margins */
          @page {
            margin: 0.1in;
            size: portrait;
          }

          /* Hide UI elements */
          body * {
            visibility: hidden;
          }

          /* Only show the report content */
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

          /* Preserve colors */
          * {
            print-color-adjust: exact;
            -webkit-print-color-adjust: exact;
            color-adjust: exact;
          }

          /* Table styling */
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

          /* Category headers */
          .category-row {
            background-color: #f9fafb !important;
            font-weight: 600;
          }

          /* Category totals */
          .category-total-row {
            background-color: #fef3c7 !important;
            font-weight: 600;
          }

          /* Grand total */
          .grand-total-row {
            background-color: #d1fae5 !important;
            font-weight: 700;
            font-size: 11pt;
            border-top: 3px double #000 !important;
          }

          /* Over limit highlighting */
          .over-limit {
            background-color: #fef3c7 !important;
          }

          /* Report header */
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

          /* Remove borders and shadows */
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
                <h1 className="text-xl font-semibold text-[#1f3f5b]">Account Receivable</h1>
                <p className="text-xs text-[#2f5878]">Review customer balances, limits, and last payments in a QuickBooks-style report workspace.</p>
              </div>
              {arData && (
                <div className="rounded-sm border border-[#8fb0ca] bg-white/70 px-2 py-1 text-xs font-semibold uppercase tracking-[0.14em] text-[#496b88]">
                  {arData.records.length} rows loaded
                </div>
              )}
            </div>
          </div>

          <div className={desktopWindowClass}>
            {Toolbar}
            {!arData ? EmptyState : <div className="overflow-auto print:overflow-visible">{ReportBody}</div>}
          </div>
        </div>
      </DefaultLayout>

      {/* Generate Report Modal with Comprehensive Filters */}
      <Dialog open={arOpen} onOpenChange={setArOpen}>
        <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto border-[#6e94b6] bg-[linear-gradient(180deg,#f8fbfe_0%,#dceaf6_100%)] p-0 text-[#24435c] shadow-[0_20px_60px_rgba(15,54,88,0.24)]">
          <DialogHeader className={`${desktopHeaderClass} px-4 py-3`}>
            <DialogTitle className="text-base text-[#1f3f5b]">Account Receivable</DialogTitle>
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
                    value={arToIso}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      setArToIso(e.target.value)
                    }
                    className={desktopInputClass}
                  />
                </div>
                <div className="rounded-sm border border-[#d6e2ec] bg-[#eef5fb] p-2 text-xs text-[#607f99]">
                  Will send as <span className="font-mono font-medium">{isoToDMY(arToIso)}</span>
                </div>
              </div>
            </div>

            {/* Customer Filters */}
            <div className="rounded-sm border border-[#9db8cf] bg-white shadow-[inset_0_1px_0_rgba(255,255,255,0.88)]">
              <div className="border-b border-[#9db8cf] bg-[linear-gradient(180deg,#eef5fb_0%,#d7e6f2_100%)] px-3 py-2 text-[13px] font-medium text-[#496b88]">
                Customer Filters
              </div>
              <div className="space-y-3 p-3">
                <div>
                  <label className="mb-1 block text-sm font-medium">Select Customer:</label>
                  <select
                    value={selectCustomer}
                    onChange={(e) => setSelectCustomer(e.target.value)}
                    className={desktopSelectClass}
                  >
                    <option value="-1">All</option>
                    {customers.map((cust, idx) => (
                      <option key={`customer-${cust.id || idx}`} value={cust.id}>
                        {cust.cust_name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-sm font-medium">Group/Region:</label>
                  <select
                    value={groupRegion}
                    onChange={(e) => setGroupRegion(e.target.value)}
                    className={desktopSelectClass}
                  >
                    <option value="-1">All</option>
                    {regions.map((region, idx) => (
                      <option key={`region-${region.id || idx}`} value={region.id}>
                        {region.cust_group_name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-sm font-medium">Customer Type:</label>
                  <select
                    value={customerType}
                    onChange={(e) => setCustomerType(e.target.value)}
                    className={desktopSelectClass}
                  >
                    <option value="-1">All</option>
                    {types.map((type, idx) => (
                      <option key={`type-${type.id || idx}`} value={type.id}>
                        {type.cust_type_name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-sm font-medium">Below Customers:</label>
                  <select
                    value={belowCustomers}
                    onChange={(e) => setBelowCustomers(e.target.value)}
                    className={desktopSelectClass}
                  >
                    <option value="Yes">Yes</option>
                    <option value="No">No</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Customize Filters */}
            <div className="rounded-sm border border-[#9db8cf] bg-white shadow-[inset_0_1px_0_rgba(255,255,255,0.88)]">
              <div className="border-b border-[#9db8cf] bg-[linear-gradient(180deg,#eef5fb_0%,#d7e6f2_100%)] px-3 py-2 text-[13px] font-medium text-[#496b88]">
                Customize Report
              </div>
              <div className="p-3 space-y-2.5">
                <label className="flex cursor-pointer items-center gap-2.5 rounded p-2 text-sm transition-colors hover:bg-[#eef5fb]">
                  <input
                    type="checkbox"
                    checked={overDueCustomer}
                    onChange={(e) => setOverDueCustomer(e.target.checked)}
                    className="w-4 h-4 rounded border-gray-300 text-primary focus:ring-2 focus:ring-primary"
                  />
                  <span>Over Due Customer</span>
                </label>

                <label className="flex cursor-pointer items-center gap-2.5 rounded p-2 text-sm transition-colors hover:bg-[#eef5fb]">
                  <input
                    type="checkbox"
                    checked={showLastPayment}
                    onChange={(e) => setShowLastPayment(e.target.checked)}
                    className="w-4 h-4 rounded border-gray-300 text-primary focus:ring-2 focus:ring-primary"
                  />
                  <span>Show Last Payment</span>
                </label>

                <label className="flex cursor-pointer items-center gap-2.5 rounded p-2 text-sm transition-colors hover:bg-[#eef5fb]">
                  <input
                    type="checkbox"
                    checked={nonCollectedCustomer}
                    onChange={(e) => setNonCollectedCustomer(e.target.checked)}
                    className="w-4 h-4 rounded border-gray-300 text-primary focus:ring-2 focus:ring-primary"
                  />
                  <span>Non Collected Customer</span>
                </label>
              </div>
            </div>
          </div>

          {arError && (
            <div className="rounded-sm border border-red-200 bg-red-50 p-3 text-sm text-red-600">
              {arError}
            </div>
          )}
          
          <DialogFooter className="mt-4 gap-2 border-t border-[#9db8cf] bg-[#eef5fb] px-4 py-3">
            <Button variant="outline" onClick={() => setArOpen(false)} className={desktopButtonClass}>
              Cancel
            </Button>
            <Button onClick={generateAccountReceivable} disabled={arLoading} className={desktopButtonClass}>
              {arLoading ? "Generating..." : "Generate Report"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
