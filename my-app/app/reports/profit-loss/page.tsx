// app/reports/profit-loss/page.tsx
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
  Home,
  Rows,
} from "lucide-react";

const desktopWindowClass =
  "overflow-hidden rounded-sm border border-[#6e94b6] bg-[linear-gradient(180deg,#f8fbfe_0%,#dceaf6_100%)] shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_2px_6px_rgba(15,54,88,0.14)]";
const desktopHeaderClass =
  "border-b border-[#6f94b3] bg-[linear-gradient(180deg,#d8ebfb_0%,#91b6d7_100%)] shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]";
const desktopButtonClass =
  "rounded-sm border border-[#7ca1bf] bg-[linear-gradient(180deg,#fefefe,#d8e6f2)] text-[#234a68] shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] hover:border-[#6489aa] hover:bg-[linear-gradient(180deg,#ffffff,#cddfed)]";
const desktopInputClass =
  "h-9 rounded-sm border border-[#7ca1bf] bg-white px-3 text-sm text-[#1f3f5b] shadow-[inset_0_1px_2px_rgba(15,54,88,0.08)] focus-visible:ring-1 focus-visible:ring-[#7da5c4]";

/* ======================= Types ======================= */
type ProfitLossRecord = {
  title: string;
  amount?: string;
  is_type: string;
};

type ProfitLossResponse = {
  report_id: string;
  report_name: string;
  start_date: string; // d-m-Y (per API)
  end_date: string;   // d-m-Y (per API)
  company_name: string;
  records: ProfitLossRecord[];
};

/* ======================= Helpers ======================= */
const todayIso = (): string => {
  const d = new Date();
  const mm = `${d.getMonth() + 1}`.padStart(2, "0");
  const dd = `${d.getDate()}`.padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
};

const firstDayOfMonth = (): string => {
  const d = new Date();
  const mm = `${d.getMonth() + 1}`.padStart(2, "0");
  return `${d.getFullYear()}-${mm}-01`;
};

const isoToDMY = (iso: string): string => {
  const [y, m, d] = iso.split("-");
  return `${d}-${m}-${y}`;
};

const formatDisplayDate = (dmy: string): string => {
  // d-m-Y -> Date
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
const rowClass = (t: string): string => {
  switch (t) {
    case "income":
    case "expense":
    case "cogs":
      return "pl-6 text-[13px] text-[#355676]";
    case "total_cur_income":
    case "total_cogs":
    case "total_expense":
      return "border-t border-[#b7cce0] bg-[#eef5fb] font-semibold text-[#244a66]";
    case "total_income":
      return "border-t-[3px] border-[#9db8cf] bg-[#dce9f5] font-bold text-[#244a66]";
    case "net_income":
      return "border-t-[3px] border-double border-[#6f94b3] bg-[#d8ead3] text-base font-bold text-[#2f5a2f]";
    default:
      return "text-[13px] text-[#355676]";
  }
};

/* ======================= Page ======================= */
export default function ProfitAndLossPage(): JSX.Element {
  const searchParams = useSearchParams();
  const fromDateParam = searchParams.get("from");
  const toDateParam = searchParams.get("to");

  const [plOpen, setPlOpen] = useState<boolean>(!fromDateParam || !toDateParam);
  const [plFromIso, setPlFromIso] = useState<string>(
    fromDateParam || firstDayOfMonth()
  );
  const [plToIso, setPlToIso] = useState<string>(toDateParam || todayIso());
  const [plLoading, setPlLoading] = useState<boolean>(false);
  const [plError, setPlError] = useState<string | null>(null);
  const [plData, setPlData] = useState<ProfitLossResponse | null>(null);

  // Keep collapsed state in a Set for O(1) toggles
  const [collapsedSections, setCollapsedSections] = useState<Set<string>>(
    new Set()
  );

  const PROFIT_LOSS_URL: string = `${process.env.NEXT_PUBLIC_API_BASE}/reports/profit-loss`;

  const toggleSection = (sectionKey: string): void => {
    setCollapsedSections((prev) => {
      const s = new Set(prev);
      if (s.has(sectionKey)) s.delete(sectionKey);
      else s.add(sectionKey);
      return s;
    });
  };

  const expandAll = () =>
    setCollapsedSections(new Set()); // clear all
  const collapseAll = () => {
    // Collect all headers from current data
    if (!plData) return;
    const all = new Set(
      plData.records
        .filter((r) => r.is_type.startsWith("head_"))
        .map((r) => r.is_type)
    );
    setCollapsedSections(all);
  };

  useEffect(() => {
    if (fromDateParam && toDateParam && !plData) {
      void generateProfitLoss();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fromDateParam, toDateParam]);

  async function generateProfitLoss(): Promise<void> {
    setPlError(null);
    setPlLoading(true);
    try {
      const start_date = isoToDMY(plFromIso);
      const end_date = isoToDMY(plToIso);
      const res = await fetch(PROFIT_LOSS_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          "X-Requested-With": "XMLHttpRequest",
        },
        body: JSON.stringify({
          report_name: "Profit & Loss",
          start_date,
          end_date,
        }),
      });
      if (!res.ok) {
        const msg = (await res.text()) || "Failed to generate Profit & Loss";
        throw new Error(msg);
      }
      const data: ProfitLossResponse = await res.json();
      setPlData(data);
      setPlOpen(false);
      // keep current collapsed state; do not reset to avoid flicker
    } catch (e: unknown) {
      setPlError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setPlLoading(false);
    }
  }

  /* ======================= Render Records ======================= */
  const renderedRows = useMemo(() => {
    if (!plData) return [] as JSX.Element[];

    const out: JSX.Element[] = [];
    let currentSectionKey: string | null = null;
    let sectionRows: ProfitLossRecord[] = [];

    const flushSection = () => {
      if (!currentSectionKey || sectionRows.length === 0) return;
      const isCollapsed = collapsedSections.has(currentSectionKey);
      if (!isCollapsed) {
        sectionRows.forEach((rec, i) => {
          const cls = rowClass(rec.is_type);
          out.push(
            <tr
              key={`${currentSectionKey}-row-${i}`}
              className={`${cls} border-b border-[#d6e2ec] even:bg-white odd:bg-[#f8fbfe] hover:bg-[#eef5fb]`}
            >
              <td className="py-1.5 pr-3">{rec.title}</td>
              <td className="py-1.5 text-right tabular-nums">
                {rec.amount || ""}
              </td>
            </tr>
          );
        });
      }
      sectionRows = [];
    };

    plData.records.forEach((record, idx) => {
      const isHeader = record.is_type.startsWith("head_");
      const isTotal =
        record.is_type.startsWith("total_") || record.is_type === "net_income";

      if (isHeader) {
        // Flush the previous section BEFORE starting a new header
        flushSection();

        currentSectionKey = record.is_type;
        const collapsed = collapsedSections.has(currentSectionKey);

        out.push(
          <tr key={`header-${idx}`} className="bg-[linear-gradient(180deg,#eef5fb_0%,#d7e6f2_100%)] text-[#244a66]">
            <td colSpan={2} className="py-2">
              <button
                onClick={() => toggleSection(currentSectionKey!)}
                aria-expanded={!collapsed}
                className="flex w-full items-center justify-between px-1 text-sm font-semibold hover:text-[#2c6ea3]"
              >
                <div className="flex items-center gap-2">
                  {collapsed ? (
                    <ChevronRight className="h-4 w-4" />
                  ) : (
                    <ChevronDown className="h-4 w-4" />
                  )}
                  <span>{record.title}</span>
                </div>
                <span className="text-xs text-[#607f99]">
                  {collapsed ? "Expand" : "Collapse"}
                </span>
              </button>
            </td>
          </tr>
        );
      } else if (isTotal) {
        // Flush any pending detail rows of the current section
        flushSection();

        // Totals always visible
        const cls = rowClass(record.is_type);
        out.push(
          <tr key={`total-${idx}`} className={`${cls}`}>
            <td className="py-2 pr-3">{record.title}</td>
            <td className="py-2 text-right tabular-nums">
              {record.amount || ""}
            </td>
          </tr>
        );
      } else {
        // Regular line inside current section
        sectionRows.push(record);
      }
    });

    // VERY IMPORTANT: flush the final section after the loop
    if (sectionRows.length > 0) flushSection();

    return out;
  }, [plData, collapsedSections]);

  /* ======================= UI Blocks ======================= */
  const Toolbar = (
    <div className={`${desktopHeaderClass} sticky top-0 z-10 flex items-center justify-between px-4 py-3`}>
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

      {plData && (
        <div className="flex items-center gap-2">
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
            onClick={() => setPlOpen(true)}
            variant="default"
            size="sm"
            className={`${desktopButtonClass} ml-1`}
          >
            Change Dates
          </Button>
        </div>
      )}
    </div>
  );

  const EmptyState = (
    <div className="grid min-h-[420px] place-items-center bg-[#eef5fb] text-sm">
      <div className="w-full max-w-lg rounded-sm border border-[#9db8cf] bg-white p-8 text-center shadow-[inset_0_1px_0_rgba(255,255,255,0.88)]">
        <div className="mb-4 text-lg font-semibold text-[#1f3f5b]">Profit &amp; Loss</div>
        <Button onClick={() => setPlOpen(true)} className={`${desktopButtonClass} mb-4 h-9 px-4`}>
          Generate Report
        </Button>
        <div className="text-[#607f99]">
          Select a date range to generate a Profit &amp; Loss statement.
        </div>
      </div>
    </div>
  );

  const ReportBody =
    plData && (
      <div id="print-content" className="bg-[#eef5fb] p-6 print:bg-white">
        <div className="mb-8 text-center">
          <div className="text-base font-semibold text-[#1f3f5b]">{plData.company_name}</div>
          <div className="mt-1 text-lg font-bold text-[#1f3f5b]">{plData.report_name}</div>
          <div className="mt-1 text-[13px] text-[#496b88]">
            From {formatDisplayDate(plData.start_date)} to{" "}
            {formatDisplayDate(plData.end_date)}
          </div>
        </div>

        <div className="mx-auto max-w-3xl overflow-hidden rounded-sm border border-[#9db8cf] bg-white shadow-[inset_0_1px_0_rgba(255,255,255,0.88)]">
          <table className="w-full text-sm border-collapse">
            <thead className="bg-[linear-gradient(180deg,#eef5fb_0%,#d7e6f2_100%)] text-xs uppercase tracking-wide text-[#496b88]">
              <tr>
                <th className="text-left py-2 pl-3 pr-3">Account</th>
                <th className="text-right py-2 pr-3">Amount</th>
              </tr>
            </thead>
            <tbody>{renderedRows}</tbody>
          </table>
        </div>
      </div>
    );

  return (
    <>
      <DefaultLayout>
        <div className="space-y-4 text-sm text-[#24435c]">
          <div className={desktopWindowClass}>
            <div className={`${desktopHeaderClass} flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between`}>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#31597b]">Reports Center</p>
                <h1 className="text-xl font-semibold text-[#1f3f5b]">Profit &amp; Loss</h1>
                <p className="text-xs text-[#2f5878]">Review income, cost of goods sold, expenses, and net income in a QuickBooks-style statement window.</p>
              </div>
              {plData && (
                <div className="rounded-sm border border-[#8fb0ca] bg-white/70 px-2 py-1 text-xs font-semibold uppercase tracking-[0.14em] text-[#496b88]">
                  {plData.records.length} rows loaded
                </div>
              )}
            </div>
          </div>

          <div className={desktopWindowClass}>
            {Toolbar}
            {!plData ? EmptyState : <div className="overflow-auto">{ReportBody}</div>}
          </div>
        </div>
      </DefaultLayout>

      {/* Generate Report Modal */}
      <Dialog open={plOpen} onOpenChange={setPlOpen}>
        <DialogContent className="max-w-md overflow-hidden border-[#6e94b6] bg-[linear-gradient(180deg,#f8fbfe_0%,#dceaf6_100%)] p-0 text-[#24435c] shadow-[0_20px_60px_rgba(15,54,88,0.24)]">
          <DialogHeader className={`${desktopHeaderClass} px-4 py-3`}>
            <DialogTitle className="text-base text-[#1f3f5b]">Profit &amp; Loss</DialogTitle>
          </DialogHeader>
          <div className="m-4 rounded-sm border border-[#9db8cf] bg-white shadow-[inset_0_1px_0_rgba(255,255,255,0.88)]">
            <div className="border-b border-[#9db8cf] bg-[linear-gradient(180deg,#eef5fb_0%,#d7e6f2_100%)] px-3 py-2 text-[13px] font-medium text-[#496b88]">
              Date Filters
            </div>
            <div className="space-y-3 p-3">
              <div>
                <label className="block text-sm mb-1">From Date:</label>
                <Input
                  type="date"
                  value={plFromIso}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    setPlFromIso(e.target.value)
                  }
                  className={desktopInputClass}
                />
              </div>
              <div>
                <label className="block text-sm mb-1">To Date:</label>
                <Input
                  type="date"
                  value={plToIso}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    setPlToIso(e.target.value)
                  }
                  className={desktopInputClass}
                />
              </div>
              <div className="text-xs text-[#607f99]">
                Will send as{" "}
                <span className="font-mono">{isoToDMY(plFromIso)}</span> to{" "}
                <span className="font-mono">{isoToDMY(plToIso)}</span>
              </div>
            </div>
          </div>
          {plError && <div className="mx-4 rounded-sm border border-[#d7b3b3] bg-[#fff3f3] p-3 text-sm text-[#9b3d3d]">{plError}</div>}
          <DialogFooter className="border-t border-[#9db8cf] bg-[#e7f0f7] px-4 py-3">
            <Button variant="outline" onClick={() => setPlOpen(false)} className={desktopButtonClass}>
              Cancel
            </Button>
            <Button onClick={generateProfitLoss} disabled={plLoading} className={desktopButtonClass}>
              {plLoading ? "Generating..." : "Generate Report"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
