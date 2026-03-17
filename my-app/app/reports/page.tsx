"use client";

import * as React from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import DefaultLayout from "@/components/Layouts/DefaultLaout";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

/* ===================== Lazy Imports ===================== */
const Dialog = dynamic(() => import("@/components/ui/dialog").then(m => m.Dialog));
const DialogContent = dynamic(() => import("@/components/ui/dialog").then(m => m.DialogContent));
const DialogHeader = dynamic(() => import("@/components/ui/dialog").then(m => m.DialogHeader));
const DialogTitle = dynamic(() => import("@/components/ui/dialog").then(m => m.DialogTitle));
const DialogFooter = dynamic(() => import("@/components/ui/dialog").then(m => m.DialogFooter));

const XIcon = dynamic(() => import("lucide-react").then(m => m.X));
const Minus = dynamic(() => import("lucide-react").then(m => m.Minus));
const Plus = dynamic(() => import("lucide-react").then(m => m.Plus));

const desktopWindowClass =
  "overflow-hidden rounded-sm border border-[#6e94b6] bg-[linear-gradient(180deg,#f8fbfe_0%,#dceaf6_100%)] shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_2px_6px_rgba(15,54,88,0.14)]";
const desktopHeaderClass =
  "border-b border-[#6f94b3] bg-[linear-gradient(180deg,#d8ebfb_0%,#91b6d7_100%)] shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]";
const desktopButtonClass =
  "rounded-sm border border-[#7ca1bf] bg-[linear-gradient(180deg,#fefefe,#d8e6f2)] text-[#234a68] shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] hover:border-[#6489aa] hover:bg-[linear-gradient(180deg,#ffffff,#cddfed)]";
const desktopInputClass =
  "h-9 rounded-sm border border-[#7ca1bf] bg-white px-3 text-sm text-[#1f3f5b] shadow-[inset_0_1px_2px_rgba(15,54,88,0.08)] focus-visible:ring-1 focus-visible:ring-[#7da5c4]";

/* ======================= Types ======================= */
interface ReportGroup {
  id: string;
  title: string;
  items: string[];
}

interface ReportFilterProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  reportName: string;
  onGenerate: (filters: { dateFrom?: string; dateTo?: string }) => void;
}

interface GroupHeaderProps {
  title: string;
  open: boolean;
  onToggle: () => void;
}

interface NavItemProps {
  label: string;
  active?: boolean;
  onClick: () => void;
}

/* ======================= Data ======================= */
const GROUPS: ReportGroup[] = [
  {
    id: "sales",
    title: "Sales Reports",
    items: [
      "Sales Report",
      "Sales Return Report",
      "Category Wise Sale Report Summary",
      "Daily Sale Report Summary",
      "Customer list",
      "Customer Statement Report",
      "Cash Balance Report",
      "Expenses",
    ],
  },
  {
    id: "purchase",
    title: "Purchase Reports",
    items: [
      "Purchase Summary",
      "Purchase Detail",
      "Vendor List",
      "Vendor Payment Summary",
      "Purchase Order Summary",
    ],
  },
  {
    id: "inventory",
    title: "Inventory Reports",
    items: [
      "Inventory Summary",
      "Negative Inventory Summary",
      "Low Stock",
      "Item List",
    ],
  },
  {
    id: "accounts",
    title: "Accounts Reports",
    items: [
      "Trial Balance",
      "Profit Loss",
      "Balance Sheet",
      "Account Receivable",
      "Account Payable",
    ],
  },
];

const reportsWithFilters = ["Balance Sheet", "Profit Loss", "Trial Balance", "Sales Report"];
const reportNeedsFilters = (name: string): boolean => reportsWithFilters.includes(name);

/* ======================= Components ======================= */
const GroupHeader: React.FC<GroupHeaderProps> = React.memo(({ title, open, onToggle }) => (
  <div className="flex items-center justify-between rounded-sm border border-[#8fb0ca] bg-[linear-gradient(180deg,#eef5fb_0%,#d7e6f2_100%)] px-2 py-2 text-[13px] font-semibold text-[#21425f] shadow-[inset_0_1px_0_rgba(255,255,255,0.88)]">
    <span>{title}</span>
    <button
      type="button"
      className="grid h-5 w-5 place-items-center rounded-sm border border-[#7ca1bf] bg-white/80 text-[#234a68] hover:bg-white"
      onClick={onToggle}
      aria-label={open ? "Collapse" : "Expand"}
    >
      {open ? <Minus className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
    </button>
  </div>
));
GroupHeader.displayName = "GroupHeader";

const NavItem: React.FC<NavItemProps> = React.memo(({ label, active, onClick }) => (
  <button
    onClick={onClick}
    className={`block w-full rounded-sm border px-3 py-2 text-left text-[13px] ${
      active
        ? "border-[#7ca1bf] bg-[linear-gradient(180deg,#ffffff,#d8e6f2)] text-[#1f3f5b]"
        : "border-[#c4d5e3] bg-white text-[#24435c] hover:bg-[#eef5fb]"
    }`}
  >
    {label}
  </button>
));
NavItem.displayName = "NavItem";

/* ======================= Filter Modal ======================= */
const ReportFilterModal: React.FC<ReportFilterProps> = ({
  open,
  onOpenChange,
  reportName,
  onGenerate,
}) => {
  const [dateFrom, setDateFrom] = React.useState<string>("");
  const [dateTo, setDateTo] = React.useState<string>(() => {
    const d = new Date();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    return `${d.getFullYear()}-${mm}-${dd}`;
  });

  const handleGenerate = (): void => onGenerate({ dateFrom, dateTo });

  const showFrom = reportName !== "Balance Sheet" && reportName !== "Trial Balance";
  const getDateLabel = reportName === "Trial Balance" ? "As of Date:" : "To Date:";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md overflow-hidden border-[#6e94b6] bg-[linear-gradient(180deg,#f8fbfe_0%,#dceaf6_100%)] p-0 text-[#24435c] shadow-[0_20px_60px_rgba(15,54,88,0.24)]">
        <DialogHeader className={`${desktopHeaderClass} px-4 py-3`}>
          <DialogTitle className="text-base text-[#1f3f5b]">{reportName}</DialogTitle>
        </DialogHeader>

        <div className="m-4 rounded-sm border border-[#9db8cf] bg-white shadow-[inset_0_1px_0_rgba(255,255,255,0.88)]">
          <div className="border-b border-[#9db8cf] bg-[linear-gradient(180deg,#eef5fb_0%,#d7e6f2_100%)] px-3 py-2 text-[13px] font-medium text-[#496b88]">
            Date Filters
          </div>
          <div className="space-y-3 p-3">
            {showFrom && (
              <div>
                <label className="mb-1 block text-sm">From Date:</label>
                <Input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className={desktopInputClass} />
              </div>
            )}
            <div>
              <label className="mb-1 block text-sm">{getDateLabel}</label>
              <Input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className={desktopInputClass} />
            </div>
          </div>
        </div>

        <DialogFooter className="gap-2 border-t border-[#9db8cf] bg-[#eef5fb] px-4 py-3">
          <Button variant="outline" onClick={() => onOpenChange(false)} className={desktopButtonClass}>
            Cancel
          </Button>
          <Button onClick={handleGenerate} className={desktopButtonClass}>Generate Report</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
ReportFilterModal.displayName = "ReportFilterModal";

/* ======================= Main Page ======================= */
const ReportsPage: React.FC = () => {
  const router = useRouter();
  const [openGroups, setOpenGroups] = React.useState<Record<string, boolean>>({});
  const [selectedReport, setSelectedReport] = React.useState<string | null>(null);
  const [filterModalOpen, setFilterModalOpen] = React.useState<boolean>(false);

  React.useEffect(() => {
    setOpenGroups(
      GROUPS.reduce<Record<string, boolean>>((acc, group, index) => {
        acc[group.id] = index === 0;
        return acc;
      }, {})
    );
  }, []);

  const toggleGroup = (id: string): void =>
    setOpenGroups((prev) => ({ ...prev, [id]: !prev[id] }));

  const handleReportClick = (report: string): void => {
    setSelectedReport(report);
    if (reportNeedsFilters(report)) {
      setFilterModalOpen(true);
    } else {
      const slug = report.toLowerCase().replace(/\s+/g, "-");
      router.push(`/reports/${slug}`);
    }
  };

  const handleGenerateReport = (filters: { dateFrom?: string; dateTo?: string }): void => {
    setFilterModalOpen(false);
    if (!selectedReport) return;
    const slug = selectedReport.toLowerCase().replace(/\s+/g, "-");
    const params = new URLSearchParams(filters as Record<string, string>);
    router.push(`/reports/${slug}?${params.toString()}`);
  };

  return (
    <DefaultLayout>
      <div className="space-y-4 text-sm text-[#24435c]">
        <div className={desktopWindowClass}>
          <div className={`${desktopHeaderClass} flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between`}>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#31597b]">Reports Center</p>
              <h1 className="text-xl font-semibold text-[#1f3f5b]">Reports</h1>
              </div>
            <Button asChild size="sm" className={`${desktopButtonClass} h-8 px-3`}>
              <Link href="/dashboard">
                <XIcon className="mr-2 h-4 w-4" />
                Close
              </Link>
            </Button>
          </div>
        </div>

        <div className="grid gap-4 xl:grid-cols-[280px_minmax(0,1fr)]">
          <aside className={desktopWindowClass}>
            <div className={`${desktopHeaderClass} px-4 py-2`}>
              <h2 className="text-sm font-semibold text-[#1f3f5b]">Report Navigator</h2>
            </div>
            <ScrollArea className="h-[calc(100vh-17rem)] min-h-[420px] bg-[#eef5fb] p-2">
              {GROUPS.map((group) => (
                <div key={group.id} className="mb-2 space-y-2">
                  <GroupHeader
                    title={group.title}
                    open={!!openGroups[group.id]}
                    onToggle={() => toggleGroup(group.id)}
                  />
                  {openGroups[group.id] && (
                    <div className="space-y-1">
                      {group.items.map((item) => (
                        <NavItem
                          key={item}
                          label={item}
                          active={selectedReport === item}
                          onClick={() => handleReportClick(item)}
                        />
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </ScrollArea>
          </aside>

          <main className={desktopWindowClass}>
            <div className={`${desktopHeaderClass} px-4 py-2`}>
              <h2 className="text-sm font-semibold text-[#1f3f5b]">Report Workspace</h2>
            </div>
            <div className="grid gap-4 p-4 lg:grid-cols-[minmax(0,1.2fr)_260px]">
              <div className="rounded-sm border border-[#9db8cf] bg-white p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.88)]">
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#587892]">Current Selection</p>
                <h3 className="mt-2 text-lg font-semibold text-[#1f3f5b]">{selectedReport ?? "Reports Dashboard"}</h3>
                <p className="mt-2 text-sm text-[#4a6a85]">
                  {selectedReport
                    ? reportNeedsFilters(selectedReport)
                      ? "This report needs a date range before it can be generated."
                      : "This report can be opened immediately from the navigator."
                    : "Select a report from the left panel to open it or apply date filters first."}
                </p>
                <div className="mt-4 rounded-sm border border-[#c4d5e3] bg-[#eef5fb] p-4 text-sm text-[#456684]">
                  Use the navigator to browse by report group, then click a report name to continue.
                </div>
              </div>

              <div className="space-y-3">
                <div className="rounded-sm border border-[#9db8cf] bg-white p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.88)]">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#587892]">Available Groups</p>
                  <p className="mt-1 text-xl font-semibold text-[#1f3f5b]">{GROUPS.length}</p>
                </div>
                <div className="rounded-sm border border-[#9db8cf] bg-white p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.88)]">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#587892]">Reports Listed</p>
                  <p className="mt-1 text-xl font-semibold text-[#1f3f5b]">
                    {GROUPS.reduce((sum, group) => sum + group.items.length, 0)}
                  </p>
                </div>
                <div className="rounded-sm border border-[#9db8cf] bg-white p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.88)] text-xs text-[#456684]">
                  Filter-required reports: {reportsWithFilters.join(", ")}
                </div>
              </div>
            </div>
          </main>
        </div>

        {selectedReport && (
          <ReportFilterModal
            open={filterModalOpen}
            onOpenChange={setFilterModalOpen}
            reportName={selectedReport}
            onGenerate={handleGenerateReport}
          />
        )}
      </div>
    </DefaultLayout>
  );
};
ReportsPage.displayName = "ReportsPage";

export default ReportsPage;
