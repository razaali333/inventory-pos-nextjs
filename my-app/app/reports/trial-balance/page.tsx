// app/reports/trial-balance/page.tsx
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
import { ArrowLeft, ChevronDown, ChevronRight, Home } from "lucide-react";

const desktopWindowClass =
  "overflow-hidden rounded-sm border border-[#6e94b6] bg-[linear-gradient(180deg,#f8fbfe_0%,#dceaf6_100%)] shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_2px_6px_rgba(15,54,88,0.14)]";
const desktopHeaderClass =
  "border-b border-[#6f94b3] bg-[linear-gradient(180deg,#d8ebfb_0%,#91b6d7_100%)] shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]";
const desktopButtonClass =
  "rounded-sm border border-[#7ca1bf] bg-[linear-gradient(180deg,#fefefe,#d8e6f2)] text-[#234a68] shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] hover:border-[#6489aa] hover:bg-[linear-gradient(180deg,#ffffff,#cddfed)]";
const desktopInputClass =
  "h-9 rounded-sm border border-[#7ca1bf] bg-white px-3 text-sm text-[#1f3f5b] shadow-[inset_0_1px_2px_rgba(15,54,88,0.08)] focus-visible:ring-1 focus-visible:ring-[#7da5c4]";

/* ======================= Types ======================= */
type TrailRecord = {
  id: string | number;
  account_name: string;
  is_type: string;
  debit?: string;
  credit?: string;
};

type TrialBalanceResponse = {
  report_id: string;
  report_name: string;
  end_date: string;
  company_name: string;
  trail: TrailRecord[];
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
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
};

/* ======================= Page ======================= */
export default function TrialBalancePage(): JSX.Element {
  const searchParams = useSearchParams();
  const toDateParam = searchParams.get("to");

  const [tbOpen, setTbOpen] = useState<boolean>(!toDateParam);
  const [tbDateIso, setTbDateIso] = useState<string>(toDateParam || todayIso());
  const [tbLoading, setTbLoading] = useState<boolean>(false);
  const [tbError, setTbError] = useState<string | null>(null);
  const [tbData, setTbData] = useState<TrialBalanceResponse | null>(null);
  const [collapsedSections, setCollapsedSections] = useState<Set<string>>(new Set());

  const TRIAL_BALANCE_URL: string =
    `${process.env.NEXT_PUBLIC_API_BASE}/reports/trial-balance`;

  const toggleSection = (sectionType: string): void => {
    setCollapsedSections((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(sectionType)) newSet.delete(sectionType);
      else newSet.add(sectionType);
      return newSet;
    });
  };

  useEffect(() => {
    if (toDateParam && !tbData) {
      void generateTrialBalance();
    }
  }, [toDateParam]); // eslint-disable-line react-hooks/exhaustive-deps

  async function generateTrialBalance(): Promise<void> {
    setTbError(null);
    setTbLoading(true);
    try {
      const end_date = isoToDMY(tbDateIso);
      const res = await fetch(TRIAL_BALANCE_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          "X-Requested-With": "XMLHttpRequest",
        },
        body: JSON.stringify({
          report_name: "Trial Balance",
          end_date,
        }),
      });
      if (!res.ok) {
        const msg = (await res.text()) || "Failed to generate Trial Balance";
        throw new Error(msg);
      }
      const data: TrialBalanceResponse = await res.json();
      setTbData(data);
      setTbOpen(false);
    } catch (e: unknown) {
      if (e instanceof Error) {
        setTbError(e.message);
      } else {
        setTbError("Something went wrong");
      }
    } finally {
      setTbLoading(false);
    }
  }

  /* ======================= Render Grouped Accounts ======================= */
  const renderGroupedAccounts = (accounts: TrailRecord[]): JSX.Element[] => {
    const grouped: Record<string, TrailRecord[]> = {};
    accounts.forEach((acc) => {
      if (!grouped[acc.is_type]) grouped[acc.is_type] = [];
      grouped[acc.is_type].push(acc);
    });

    return Object.entries(grouped).map(([type, items]) => {
      const isCollapsed = collapsedSections.has(type);

      const subtotalDebit = items.reduce(
        (sum, acc) => sum + (parseFloat(acc.debit || "0") || 0),
        0
      );
      const subtotalCredit = items.reduce(
        (sum, acc) => sum + (parseFloat(acc.credit || "0") || 0),
        0
      );

      return (
        <React.Fragment key={type}>
          <tr className="bg-[linear-gradient(180deg,#eef5fb_0%,#d7e6f2_100%)] text-[#244a66]">
            <td colSpan={3} className="py-2">
              <button
                onClick={() => toggleSection(type)}
                className="flex w-full items-center justify-between px-2 text-sm font-semibold hover:text-[#2c6ea3]"
              >
                <div className="flex items-center gap-2">
                  {isCollapsed ? (
                    <ChevronRight className="h-4 w-4" />
                  ) : (
                    <ChevronDown className="h-4 w-4" />
                  )}
                  <span>{type}</span>
                </div>
                <div className="flex items-center gap-6 pr-2 text-xs font-medium text-[#607f99]">
                  <span>Debit: {subtotalDebit.toLocaleString()}</span>
                  <span>Credit: {subtotalCredit.toLocaleString()}</span>
                </div>
              </button>
            </td>
          </tr>

          {!isCollapsed &&
            items.map((acc) => (
              <tr
                key={acc.id}
                className="border-b border-[#d6e2ec] text-[#355676] odd:bg-white even:bg-[#f8fbfe] hover:bg-[#eef5fb]"
              >
                <td className="py-2 pl-6 pr-3 text-sm">{acc.account_name}</td>
                <td className="border-l border-[#d6e2ec] px-3 py-2 text-right tabular-nums">
                  {acc.debit || ""}
                </td>
                <td className="border-l border-[#d6e2ec] px-3 py-2 text-right tabular-nums">
                  {acc.credit || ""}
                </td>
              </tr>
            ))}
        </React.Fragment>
      );
    });
  };


  /* ======================= Render Trial Balance ======================= */
  const renderTrialBalance = (): JSX.Element => {
    if (!tbData) {
      return (
        <div className={desktopWindowClass}>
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
          </div>

          <div className="grid min-h-[420px] place-items-center bg-[#eef5fb] text-sm">
            <div className="w-full max-w-lg rounded-sm border border-[#9db8cf] bg-white p-8 text-center shadow-[inset_0_1px_0_rgba(255,255,255,0.88)]">
              <div className="mb-4 text-lg font-semibold text-[#1f3f5b]">Trial Balance</div>
              <Button onClick={() => setTbOpen(true)} className={`${desktopButtonClass} mb-4 h-9 px-4`}>
                Generate Report
              </Button>
              <div className="text-[#607f99]">
                Select a date to generate Trial Balance.
              </div>
            </div>
          </div>
        </div>
      );
    }

    const dataRows = tbData.trail.filter((r) => r.is_type !== "total");
    const totalRow = tbData.trail.find((r) => r.is_type === "total");

    return (
      <div className={desktopWindowClass}>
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
        </div>

        <div className="bg-[#eef5fb] p-6">
          <div className="mb-8 text-center">
            <div className="text-base font-medium text-[#1f3f5b]">{tbData.company_name}</div>
            <div className="mt-1 text-lg font-semibold text-[#1f3f5b]">{tbData.report_name}</div>
            <div className="mt-1 text-[13px] text-[#496b88]">
              As of {formatDisplayDate(tbData.end_date)}
            </div>
            <Button
              onClick={() => setTbOpen(true)}
              variant="outline"
              size="sm"
              className={`${desktopButtonClass} mt-4`}
            >
              Change Date / Regenerate
            </Button>
          </div>

          <div className="mx-auto max-w-3xl overflow-hidden rounded-sm border border-[#9db8cf] bg-white shadow-[inset_0_1px_0_rgba(255,255,255,0.88)]">
            <table className="w-full border-collapse text-sm">
              <thead className="sticky top-0 z-10 bg-[linear-gradient(180deg,#eef5fb_0%,#d7e6f2_100%)] text-[#496b88] shadow-sm">
                <tr>
                  <th className="py-2 pl-3 pr-3 text-left font-semibold">Account</th>
                  <th className="border-l border-[#9db8cf] px-3 py-2 text-center font-semibold">
                    Debit
                  </th>
                  <th className="border-l border-[#9db8cf] px-3 py-2 text-center font-semibold">
                    Credit
                  </th>
                </tr>
              </thead>
              <tbody>
                {renderGroupedAccounts(dataRows)}
                {totalRow && (
                  <tr className="border-t-[3px] border-double border-[#6f94b3] bg-[#d8ead3] font-bold text-[#2f5a2f]">
                    <td className="py-3 pr-3">{totalRow.account_name}</td>
                    <td className="border-l border-[#9db8cf] px-3 py-3 text-center tabular-nums">
                      {totalRow.debit || ""}
                    </td>
                    <td className="border-l border-[#9db8cf] px-3 py-3 text-center tabular-nums">
                      {totalRow.credit || ""}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  };

  /* ======================= JSX ======================= */
  return (
    <>
      <DefaultLayout>
        <div className="space-y-4 text-sm text-[#24435c]">
          <div className={desktopWindowClass}>
            <div className={`${desktopHeaderClass} flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between`}>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#31597b]">Reports Center</p>
                <h1 className="text-xl font-semibold text-[#1f3f5b]">Trial Balance</h1>
                <p className="text-xs text-[#2f5878]">Review grouped account balances in a QuickBooks-style accounting workspace.</p>
              </div>
              {tbData && (
                <div className="rounded-sm border border-[#8fb0ca] bg-white/70 px-2 py-1 text-xs font-semibold uppercase tracking-[0.14em] text-[#496b88]">
                  {tbData.trail.length} rows loaded
                </div>
              )}
            </div>
          </div>

          {renderTrialBalance()}
        </div>
      </DefaultLayout>

      {/* Generate Report Modal */}
      <Dialog open={tbOpen} onOpenChange={setTbOpen}>
        <DialogContent className="max-w-md overflow-hidden border-[#6e94b6] bg-[linear-gradient(180deg,#f8fbfe_0%,#dceaf6_100%)] p-0 text-[#24435c] shadow-[0_20px_60px_rgba(15,54,88,0.24)]">
          <DialogHeader className={`${desktopHeaderClass} px-4 py-3`}>
            <DialogTitle className="text-base text-[#1f3f5b]">Trial Balance</DialogTitle>
          </DialogHeader>
          <div className="m-4 rounded-sm border border-[#9db8cf] bg-white shadow-[inset_0_1px_0_rgba(255,255,255,0.88)]">
            <div className="border-b border-[#9db8cf] bg-[linear-gradient(180deg,#eef5fb_0%,#d7e6f2_100%)] px-3 py-2 text-[13px] font-medium text-[#496b88]">
              Date Filters
            </div>
            <div className="p-3">
              <label className="block text-sm mb-1">As of Date:</label>
              <Input
                type="date"
                value={tbDateIso}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                  setTbDateIso(e.target.value)
                }
                className={`${desktopInputClass} max-w-xs`}
              />
              <div className="mt-1 text-xs text-[#607f99]">
                Will send as{" "}
                <span className="font-mono">{isoToDMY(tbDateIso)}</span>
              </div>
            </div>
          </div>
          {tbError && <div className="mx-4 rounded-sm border border-[#d7b3b3] bg-[#fff3f3] p-3 text-sm text-[#9b3d3d]">{tbError}</div>}
          <DialogFooter className="border-t border-[#9db8cf] bg-[#e7f0f7] px-4 py-3">
            <Button variant="outline" onClick={() => setTbOpen(false)} className={desktopButtonClass}>
              Cancel
            </Button>
            <Button onClick={generateTrialBalance} disabled={tbLoading} className={desktopButtonClass}>
              {tbLoading ? "Generating..." : "Generate Report"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
