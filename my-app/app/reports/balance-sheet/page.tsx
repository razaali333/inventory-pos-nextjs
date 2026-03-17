// app/reports/balance-sheet/page.tsx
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
import { ArrowLeft } from "lucide-react";

const desktopWindowClass =
  "overflow-hidden rounded-sm border border-[#6e94b6] bg-[linear-gradient(180deg,#f8fbfe_0%,#dceaf6_100%)] shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_2px_6px_rgba(15,54,88,0.14)]";
const desktopHeaderClass =
  "border-b border-[#6f94b3] bg-[linear-gradient(180deg,#d8ebfb_0%,#91b6d7_100%)] shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]";
const desktopButtonClass =
  "rounded-sm border border-[#7ca1bf] bg-[linear-gradient(180deg,#fefefe,#d8e6f2)] text-[#234a68] shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] hover:border-[#6489aa] hover:bg-[linear-gradient(180deg,#ffffff,#cddfed)]";
const desktopInputClass =
  "h-9 rounded-sm border border-[#7ca1bf] bg-white px-3 text-sm text-[#1f3f5b] shadow-[inset_0_1px_2px_rgba(15,54,88,0.08)] focus-visible:ring-1 focus-visible:ring-[#7da5c4]";

/* ======================= Types ======================= */
type ReportRecord = {
  title: string;
  amount?: string;
  is_type: string;
};
type BalanceSheetResponse = {
  report_id: string;
  report_name: string;
  end_date: string;
  company_name: string;
  records: ReportRecord[];
};

const getErrorMessage = (error: unknown) =>
  error instanceof Error ? error.message : "Something went wrong";

/* ======================= Helpers ======================= */
const todayIso = () => {
  const d = new Date();
  const mm = `${d.getMonth() + 1}`.padStart(2, "0");
  const dd = `${d.getDate()}`.padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
};

const isoToDMY = (iso: string) => {
  const [y, m, d] = iso.split("-");
  return `${d}-${m}-${y}`;
};

const rowClass = (t: string) => {
  switch (t) {
    case "head_asset":
    case "head_leq":
      return "text-sm font-bold text-[#1f3f5b]";
    case "current_asset":
    case "other_asset":
    case "head_l":
    case "current_l":
    case "head_equity":
      return "text-[13px] font-semibold text-[#2a4c68]";
    case "asset":
    case "liability":
    case "equities":
      return "pl-4 text-[13px] text-[#355676]";
    case "total_cur_asset":
    case "total_cur_l":
      return "border-t border-[#c4d5e3] text-[13px] font-semibold text-[#21425f]";
    case "total_asset":
    case "total_l":
    case "total_equity":
      return "border-t-2 border-[#9db8cf] text-[13px] font-semibold text-[#21425f]";
    case "total_le":
      return "border-t-4 border-[#6f94b3] text-sm font-bold text-[#1f3f5b]";
    default:
      return "text-[13px] text-[#355676]";
  }
};

/* ======================= Page ======================= */
export default function BalanceSheetPage() {
  const searchParams = useSearchParams();
  const toDateParam = searchParams.get('to');
  
  const [bsOpen, setBsOpen] = useState(!toDateParam); // Open modal if no date param
  const [bsDateIso, setBsDateIso] = useState(toDateParam || todayIso());
  const [bsLoading, setBsLoading] = useState(false);
  const [bsError, setBsError] = useState<string | null>(null);
  const [bsData, setBsData] = useState<BalanceSheetResponse | null>(null);

  const BALANCE_SHEET_URL = `${process.env.NEXT_PUBLIC_API_BASE}/reports/balance-sheet`;

  // Auto-generate report if date param is present
  useEffect(() => {
    if (toDateParam && !bsData) {
      generateBalanceSheet();
    }
  }, [toDateParam]);

  async function generateBalanceSheet() {
    setBsError(null);
    setBsLoading(true);
    try {
      const end_date = isoToDMY(bsDateIso);
      const res = await fetch(BALANCE_SHEET_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Accept": "application/json",
          "X-Requested-With": "XMLHttpRequest",
        },
        body: JSON.stringify({
          report_name: "Balance Sheet",
          end_date,
        }),
      });
      if (!res.ok) {
        const msg = (await res.text()) || "Failed to generate Balance Sheet";
        throw new Error(msg);
      }
      const data: BalanceSheetResponse = await res.json();
      setBsData(data);
      setBsOpen(false);
    } catch (e: unknown) {
      setBsError(getErrorMessage(e));
    } finally {
      setBsLoading(false);
    }
  }

  const renderBalanceSheet = () => {
    if (!bsData) {
      return (
        <div className="space-y-4">
          <div className={desktopWindowClass}>
            <div className={`${desktopHeaderClass} flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between`}>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#31597b]">Reports Center</p>
                <h1 className="text-xl font-semibold text-[#1f3f5b]">Balance Sheet</h1>
                </div>
              <Button asChild size="sm" className={`${desktopButtonClass} h-8 px-3`}>
                <Link href="/reports">
                  <ArrowLeft className="mr-2 h-4 w-4" />
                  Back to Reports
                </Link>
              </Button>
            </div>
          </div>

          <div className={desktopWindowClass}>
            <div className={`${desktopHeaderClass} px-4 py-2`}>
              <h2 className="text-sm font-semibold text-[#1f3f5b]">Report Workspace</h2>
            </div>
            <div className="grid min-h-[420px] place-items-center bg-[#eef5fb] p-6 text-sm">
              <div className="w-full max-w-lg rounded-sm border border-[#9db8cf] bg-white p-8 text-center shadow-[inset_0_1px_0_rgba(255,255,255,0.88)]">
                <div className="text-lg font-semibold text-[#1f3f5b]">Balance Sheet</div>
                <p className="mt-2 text-sm text-[#4a6a85]">Select a date to generate the report.</p>
                <Button onClick={() => setBsOpen(true)} className={`${desktopButtonClass} mt-5 h-9 px-4`}>
                  Generate Report
                </Button>
              </div>
            </div>
          </div>
        </div>
      );
    }
    
    return (
      <div className="space-y-4">
        <div className={desktopWindowClass}>
          <div className={`${desktopHeaderClass} flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between`}>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#31597b]">Reports Center</p>
              <h1 className="text-xl font-semibold text-[#1f3f5b]">{bsData.report_name}</h1>
                </div>
            <div className="flex gap-2">
              <Button onClick={() => setBsOpen(true)} variant="outline" size="sm" className={`${desktopButtonClass} h-8 px-3`}>
                Change Date / Regenerate
              </Button>
              <Button asChild size="sm" className={`${desktopButtonClass} h-8 px-3`}>
                <Link href="/reports">
                  <ArrowLeft className="mr-2 h-4 w-4" />
                  Back to Reports
                </Link>
              </Button>
            </div>
          </div>
        </div>

        <div className={desktopWindowClass}>
          <div className={`${desktopHeaderClass} px-1 py-1`}>
            <div className="text-center">
              <div className="text-base font-semibold text-[#1f3f5b]">{bsData.company_name}</div>
              <div className="mt-1 text-lg font-bold text-[#1f3f5b]">{bsData.report_name}</div>
              <div className="mt-1 text-[13px] text-[#496b88]">
                As of <span className="font-medium">{bsData.end_date}</span>
              </div>
            </div>
          </div>

          <div className="overflow-auto bg-[#eef5fb] p-1">
            <div className="mx-auto max-w-3xl rounded-sm border border-[#9db8cf] bg-white p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.88)]">
              <table className="w-full text-sm">
                <tbody>
                  {bsData.records.map((r, idx) => {
                    const cls = rowClass(r.is_type);
                    const hasAmount = typeof r.amount !== "undefined" && r.amount !== null && r.amount !== "";
                    return (
                      <tr key={idx} className={cls}>
                        {hasAmount ? (
                          <>
                            <td className="py-1.5 pr-3">{r.title}</td>
                            <td className="py-1.5 text-right tabular-nums">{r.amount}</td>
                          </>
                        ) : (
                          <td className="py-2.5 pr-3" colSpan={2}>{r.title}</td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <DefaultLayout>
      <div className="space-y-4 text-sm text-[#24435c]">
        {renderBalanceSheet()}
      
        <Dialog open={bsOpen} onOpenChange={setBsOpen}>
          <DialogContent className="max-w-md overflow-hidden border-[#6e94b6] bg-[linear-gradient(180deg,#f8fbfe_0%,#dceaf6_100%)] p-0 text-[#24435c] shadow-[0_20px_60px_rgba(15,54,88,0.24)]">
            <DialogHeader className={`${desktopHeaderClass} px-4 py-3`}>
              <DialogTitle className="text-base text-[#1f3f5b]">Balance Sheet</DialogTitle>
          </DialogHeader>

            <div className="m-4 rounded-sm border border-[#9db8cf] bg-white shadow-[inset_0_1px_0_rgba(255,255,255,0.88)]">
              <div className="border-b border-[#9db8cf] bg-[linear-gradient(180deg,#eef5fb_0%,#d7e6f2_100%)] px-3 py-2 text-[13px] font-medium text-[#496b88]">
                Date Filters
              </div>
              <div className="p-3">
                <label className="mb-1 block text-sm">To Date:</label>
                <Input
                  type="date"
                  value={bsDateIso}
                  onChange={(e) => setBsDateIso(e.target.value)}
                  className={`${desktopInputClass} max-w-xs`}
                />
                <div className="mt-1 text-xs text-[#607f99]">
                  Will send as <span className="font-mono">{isoToDMY(bsDateIso)}</span>
                </div>
              </div>
            </div>

            {bsError && (
              <div className="px-4 text-xs text-red-600">{bsError}</div>
            )}

            <DialogFooter className="gap-2 border-t border-[#9db8cf] bg-[#eef5fb] px-4 py-3">
              <Button variant="outline" onClick={() => setBsOpen(false)} className={desktopButtonClass}>
                Cancel
              </Button>
              <Button onClick={generateBalanceSheet} disabled={bsLoading} className={desktopButtonClass}>
                {bsLoading ? "Generating..." : "Generate Report"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </DefaultLayout>
  );
}
