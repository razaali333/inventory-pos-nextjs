// app/reports/expenses/page.tsx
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
type ExpenseRecord = {
  sno?: number;
  account_title?: string;
  account_date?: string;
  account_des?: string;
  account_type?: string;
  account_amount?: string;
  acc_name?: string;
  title?: string;
  amount?: string;
  is_type: string;
};

type ExpenseResponse = {
  report_id: string;
  report_name: string;
  start_date: string;
  end_date: string;
  print_category_report: string;
  company_name: string;
  records: ExpenseRecord[];
};

type ExpenseOption = {
  id: string;
  name: string;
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
export default function ExpensePage(): JSX.Element {
  const searchParams = useSearchParams();
  
  const [expOpen, setExpOpen] = useState<boolean>(true);
  const [startDateIso, setStartDateIso] = useState<string>(todayIso());
  const [endDateIso, setEndDateIso] = useState<string>(todayIso());
  const [expLoading, setExpLoading] = useState<boolean>(false);
  const [expError, setExpError] = useState<string | null>(null);
  const [expData, setExpData] = useState<ExpenseResponse | null>(null);

  // Filter states
  const [selectExpense, setSelectExpense] = useState<string>("-1");
  const [showDetails, setShowDetails] = useState<boolean>(true);

  // Dropdown options
  const [expenses, setExpenses] = useState<ExpenseOption[]>([]);

  const EXPENSE_URL: string = `${process.env.NEXT_PUBLIC_API_BASE}/reports/expenses`;
  const EXPENSE_ACCOUNTS_URL: string = `${process.env.NEXT_PUBLIC_API_BASE}/all-expenses`;

  // Fetch dropdown options on mount
  useEffect(() => {
    void fetchDropdownOptions();
  }, []);

  async function fetchDropdownOptions(): Promise<void> {
    try {
      const expRes = await fetch(EXPENSE_ACCOUNTS_URL);
      if (expRes.ok) {
        const expData = await expRes.json();
        console.log("Expense Accounts API Response:", expData);
        
        if (Array.isArray(expData)) {
          setExpenses(expData);
        } else if (expData && Array.isArray(expData.data)) {
          setExpenses(expData.data);
        } else if (expData && typeof expData === 'object') {
          const expArray = Object.values(expData).filter(
            (item): item is ExpenseOption => 
              typeof item === 'object' && 
              item !== null && 
              'acc_name' in item
          );
          setExpenses(expArray);
        } else {
          console.error("Expense data is not in expected format:", expData);
          setExpenses([]);
        }
      } else {
        console.error("Failed to fetch expense accounts:", expRes.status);
        setExpenses([]);
      }
    } catch (error) {
      console.error("Failed to fetch dropdown options:", error);
      setExpenses([]);
    }
  }

  async function generateExpenseReport(): Promise<void> {
    setExpError(null);
    setExpLoading(true);
    try {
      const start_date = isoToDMY(startDateIso);
      const end_date = isoToDMY(endDateIso);
      
      const res = await fetch(EXPENSE_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          "X-Requested-With": "XMLHttpRequest",
        },
        body: JSON.stringify({
          start_date,
          end_date,
          report_expense_combo: selectExpense,
          print_category_report: showDetails ? "0" : "1",
        }),
      });
      
      if (!res.ok) {
        const msg = (await res.text()) || "Failed to generate Expense Report";
        throw new Error(msg);
      }
      
      const data: ExpenseResponse = await res.json();
      setExpData(data);
      setExpOpen(false);
    } catch (e: unknown) {
      setExpError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setExpLoading(false);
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

      {expData && (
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
            onClick={() => setExpOpen(true)}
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
        <div className="mb-4 text-lg font-semibold text-[#1f3f5b]">Expense Report</div>
        <Button onClick={() => setExpOpen(true)} className={`${desktopButtonClass} mb-4 h-9 px-4`}>
          Generate Report
        </Button>
        <div className="text-[#607f99]">
          Select filters to generate an Expense report.
        </div>
      </div>
    </div>
  );

  const ReportBody = expData && (
    <div id="print-content" className="bg-[#eef5fb] p-4 print:bg-white print:p-8">
      <div className="report-header mb-8 text-center">
        <h2 className="text-base font-semibold text-[#1f3f5b]">{expData.report_name}</h2>
        <p className="mt-1 text-[13px] text-[#496b88]">
          <span className="font-semibold text-[#31597b]">Report Printed:</span> {formatDisplayDate(expData.end_date)}
        </p>
        <p className="text-[13px] text-[#496b88]">
          <span className="font-semibold text-[#31597b]">Start Date:</span> {formatDisplayDate(expData.start_date)}
        </p>
        <p className="text-[13px] text-[#496b88]">
          <span className="font-semibold text-[#31597b]">To Date:</span> {formatDisplayDate(expData.end_date)}
        </p>
        <h1 className="mt-2 text-lg font-bold text-[#1f3f5b]">{expData.company_name}</h1>
      </div>

      <div className="w-full overflow-x-auto rounded-sm border border-[#9db8cf] bg-white shadow-[inset_0_1px_0_rgba(255,255,255,0.88)] print:border-0 print:shadow-none">
        <table className="min-w-full text-sm border-collapse">
          <thead className="bg-[linear-gradient(180deg,#eef5fb_0%,#d7e6f2_100%)] text-xs uppercase tracking-wide text-[#496b88]">
            <tr>
              {expData.print_category_report === "0" && (
                <>
                  <th className="text-left py-3 px-4 font-semibold">S.NO</th>
                  <th className="text-left py-3 px-4 font-semibold">Account Title</th>
                  <th className="text-left py-3 px-4 font-semibold">Date</th>
                  <th className="text-left py-3 px-4 font-semibold">Description</th>
                  <th className="text-left py-3 px-4 font-semibold">Account Type</th>
                  <th className="text-right py-3 px-4 font-semibold">Amount</th>
                </>
              )}
            </tr>
          </thead>
          <tbody>
            {expData.records.map((record, idx) => {
              if (record.is_type === "account_name") {
                return (
                  <tr key={`account-${idx}`} className="bg-[#eef5fb] font-medium text-[#2a4c68]">
                    <td colSpan={6} className="py-2.5 px-4 text-sm">
                      {record.acc_name}
                    </td>
                  </tr>
                );
              } else if (record.is_type === "expense") {
                return (
                  <tr key={`expense-${idx}`} className="border-b border-[#d6e2ec] text-[#355676] hover:bg-[#eef5fb]">
                    <td className="px-4 py-2 text-[13px]">{record.sno}</td>
                    <td className="px-4 py-2 text-[13px]">{record.account_title}</td>
                    <td className="px-4 py-2 text-[13px]">{record.account_date}</td>
                    <td className="px-4 py-2 text-[13px]">{record.account_des}</td>
                    <td className="px-4 py-2 text-[13px]">{record.account_type}</td>
                    <td className="px-4 py-2 text-right text-[13px] tabular-nums font-medium text-[#21425f]">
                      {record.account_amount || "0.00"}
                    </td>
                  </tr>
                );
              } else if (record.is_type === "total_expenses") {
                return (
                  <tr key={`total-${idx}`} className="border-t-2 border-[#9db8cf] bg-[#eef5fb] font-semibold text-[#21425f]">
                    <td colSpan={5} className="px-4 py-2 text-sm">
                      {record.title}
                    </td>
                    <td className="px-4 py-2 text-right text-sm tabular-nums font-semibold">
                      {record.amount || "0.00"}
                    </td>
                  </tr>
                );
              } else if (record.is_type === "net_total_expenses") {
                return (
                  <tr key={`net-total-${idx}`} className="grand-total-row border-t-[3px] border-double border-[#6f94b3] bg-[#fbe3c7] text-base font-bold text-[#7b4e1d]">
                    <td colSpan={5} className="px-4 py-3 text-base font-bold">
                      {record.title}
                    </td>
                    <td className="px-4 py-3 text-right text-base font-bold tabular-nums">
                      {record.amount || "0.00"}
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
            size: landscape;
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
            background-color: #f97316 !important;
            color: white !important;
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
            color: #f97316;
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
                <h1 className="text-xl font-semibold text-[#1f3f5b]">Expense Report</h1>
                <p className="text-xs text-[#2f5878]">Review expense accounts, transaction details, and totals in a QuickBooks-style report workspace.</p>
              </div>
              {expData && (
                <div className="rounded-sm border border-[#8fb0ca] bg-white/70 px-2 py-1 text-xs font-semibold uppercase tracking-[0.14em] text-[#496b88]">
                  {expData.records.length} rows loaded
                </div>
              )}
            </div>
          </div>

          <div className={desktopWindowClass}>
            {Toolbar}
            {!expData ? EmptyState : <div className="overflow-auto print:overflow-visible">{ReportBody}</div>}
          </div>
        </div>
      </DefaultLayout>

      {/* Generate Report Modal */}
      <Dialog open={expOpen} onOpenChange={setExpOpen}>
        <DialogContent className="max-w-lg overflow-hidden border-[#6e94b6] bg-[linear-gradient(180deg,#f8fbfe_0%,#dceaf6_100%)] p-0 text-[#24435c] shadow-[0_20px_60px_rgba(15,54,88,0.24)]">
          <DialogHeader className={`${desktopHeaderClass} px-4 py-3`}>
            <DialogTitle className="text-base text-[#1f3f5b]">Expense Report</DialogTitle>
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
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      setStartDateIso(e.target.value)
                    }
                    className={desktopInputClass}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium">To Date:</label>
                  <Input
                    type="date"
                    value={endDateIso}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      setEndDateIso(e.target.value)
                    }
                    className={desktopInputClass}
                  />
                </div>
              </div>
            </div>

            {/* Expense Filter */}
            <div className="rounded-sm border border-[#9db8cf] bg-white shadow-[inset_0_1px_0_rgba(255,255,255,0.88)]">
              <div className="border-b border-[#9db8cf] bg-[linear-gradient(180deg,#eef5fb_0%,#d7e6f2_100%)] px-3 py-2 text-[13px] font-medium text-[#496b88]">
                Customer Filters
              </div>
              <div className="p-3">
                <div>
                  <label className="mb-1 block text-sm font-medium">Expenses:</label>
                  <select
                    value={selectExpense}
                    onChange={(e) => setSelectExpense(e.target.value)}
                    className={desktopSelectClass}
                  >
                    <option value="-1">All</option>
                    {Array.isArray(expenses) && expenses.map((expense, idx) => (
                      <option key={`expense-${expense.id || idx}`} value={expense.id}>
                        {expense.name}
                      </option>
                    ))}
                  </select>
                </div>
                
                <div className="mt-3">
                  <label className="flex cursor-pointer items-center gap-2.5 rounded p-2 text-sm transition-colors hover:bg-[#eef5fb]">
                    <input
                      type="checkbox"
                      checked={showDetails}
                      onChange={(e) => setShowDetails(e.target.checked)}
                      className="w-4 h-4 rounded border-gray-300 text-primary focus:ring-2 focus:ring-primary"
                    />
                    <span>Show Detailed Report</span>
                  </label>
                </div>
              </div>
            </div>
          </div>

          {expError && (
            <div className="rounded-sm border border-red-200 bg-red-50 p-3 text-sm text-red-600">
              {expError}
            </div>
          )}
          
          <DialogFooter className="mt-4 gap-2 border-t border-[#9db8cf] bg-[#eef5fb] px-4 py-3">
            <Button variant="outline" onClick={() => setExpOpen(false)} className={desktopButtonClass}>
              Cancel
            </Button>
            <Button onClick={generateExpenseReport} disabled={expLoading} className={desktopButtonClass}>
              {expLoading ? "Generating..." : "Generate Report"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
