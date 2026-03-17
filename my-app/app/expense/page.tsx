"use client";

import * as React from "react";
import Link from "next/link";
import { useMemo, useState, useEffect } from "react";
import DefaultLayout from "@/components/Layouts/DefaultLaout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Plus, Pencil, Ban, X as XIcon } from "lucide-react";

/* ---------------- Types ---------------- */

type Expense = {
  id: number;
  name: string;
  enabled: boolean;
  description?: string;
  type_id: number;
  opening_balance?: number;
  percentage?: number;
  per_to_from?: string;
  entry_date?: string;
};

const desktopWindowClass =
  "overflow-hidden rounded-sm border border-[#6e94b6] bg-[linear-gradient(180deg,#f8fbfe_0%,#dceaf6_100%)] shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_2px_6px_rgba(15,54,88,0.14)]";

const desktopHeaderClass =
  "border-b border-[#6f94b3] bg-[linear-gradient(180deg,#d8ebfb_0%,#91b6d7_100%)] shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]";

const desktopButtonClass =
  "rounded-sm border border-[#7ca1bf] bg-[linear-gradient(180deg,#fefefe,#d8e6f2)] text-[#234a68] shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] hover:border-[#6489aa] hover:bg-[linear-gradient(180deg,#ffffff,#cddfed)]";

const desktopInputClass =
  "h-9 rounded-sm border border-[#7ca1bf] bg-white px-3 text-sm text-[#1f3f5b] shadow-[inset_0_1px_2px_rgba(15,54,88,0.08)] focus-visible:ring-1 focus-visible:ring-[#7da5c4]";

/* ---------------- Page ---------------- */

export default function ManageExpensesPage(): React.JSX.Element {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [nameInput, setNameInput] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // selection state per id
  const [selected, setSelected] = useState<Record<number, boolean>>({});

  // dialog state
  const [dlgOpen, setDlgOpen] = useState(false);
  const [dlgMode, setDlgMode] = useState<"new" | "edit">("new");
  const [dlgId, setDlgId] = useState<number | null>(null);
  const [dlgName, setDlgName] = useState("");
  const [dlgEnabled, setDlgEnabled] = useState(true);
  const [dlgDescription, setDlgDescription] = useState("");
  const [dlgTypeId, setDlgTypeId] = useState(5); // Default to Expenses
  const [dlgOpeningBalance, setDlgOpeningBalance] = useState<number | undefined>(undefined);
  const [dlgPercentage, setDlgPercentage] = useState<number | undefined>(undefined);
  const [dlgPerToFrom, setDlgPerToFrom] = useState<string | undefined>(undefined);
  const [dlgEntryDate, setDlgEntryDate] = useState<string | undefined>(undefined);

  /* ------- Fetch Expenses ------- */

  useEffect(() => {
    const fetchExpenses = async () => {
      setIsLoading(true);
      try {
        const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE}/all-expenses`);
        if (!response.ok) {
          throw new Error("Failed to fetch expenses");
        }
        const result = await response.json();
        setExpenses(result.data);
        setError(null);
      } catch (error) {
        console.error("Error fetching expenses:", error);
        setError("Failed to load expenses. Please try again.");
      } finally {
        setIsLoading(false);
      }
    };

    fetchExpenses();
  }, []);

  /* ------- Filtering (Search / Show All) ------- */

  const [q, setQ] = useState({ name: "" });
  const filtered = useMemo(() => {
    const n = q.name.trim().toLowerCase();
    return expenses.filter((e) => !n || e.name.toLowerCase().includes(n));
  }, [expenses, q]);

  const doSearch = () => setQ({ name: nameInput });
  const showAll = () => {
    setNameInput("");
    setQ({ name: "" });
  };

  /* ------- Selection Helpers ------- */

  const allVisibleChecked =
    filtered.length > 0 &&
    filtered.every((row) => !!selected[row.id]);

  const someVisibleChecked =
    filtered.some((row) => !!selected[row.id]) && !allVisibleChecked;

  const toggleAllVisible = (checked: boolean) => {
    setSelected((prev) => {
      const next = { ...prev };
      filtered.forEach((row) => (next[row.id] = checked));
      return next;
    });
  };

  const selectedIds = useMemo(
    () => Object.entries(selected).filter(([, v]) => v).map(([k]) => Number(k)),
    [selected]
  );
  const enabledCount = useMemo(
    () => filtered.filter((expense) => expense.enabled).length,
    [filtered]
  );
  const disabledCount = filtered.length - enabledCount;

  /* ------- Toolbar Actions ------- */

  const openNew = () => {
    setDlgMode("new");
    setDlgId(null);
    setDlgName("");
    setDlgEnabled(true);
    setDlgDescription("");
    setDlgTypeId(5);
    setDlgOpeningBalance(undefined);
    setDlgPercentage(undefined);
    setDlgPerToFrom(undefined);
    setDlgEntryDate(undefined);
    setDlgOpen(true);
  };

  const openEdit = () => {
    if (selectedIds.length !== 1) return;
    const id = selectedIds[0];
    const row = expenses.find((e) => e.id === id);
    if (!row) return;
    setDlgMode("edit");
    setDlgId(id);
    setDlgName(row.name);
    setDlgEnabled(row.enabled);
    setDlgDescription(row.description || "");
    setDlgTypeId(row.type_id);
    setDlgOpeningBalance(row.opening_balance);
    setDlgPercentage(row.percentage);
    setDlgPerToFrom(row.per_to_from);
    setDlgEntryDate(row.entry_date);
    setDlgOpen(true);
  };

  const saveDialog = async () => {
    const payload = {
      account_id: dlgMode === "new" ? 0 : dlgId,
      acc_name: dlgName.trim(),
      acc_status: dlgEnabled,
      acc_description: dlgDescription,
      acc_type_id: dlgTypeId,
      acc_obalance: dlgOpeningBalance,
      percentage: dlgPercentage,
      per_to_from: dlgPerToFrom,
      entry_date: dlgEntryDate,
    };

    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE}/expenses`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        throw new Error("Failed to save account");
      }

      const result = await response.json();

      if (dlgMode === "new") {
        setExpenses((arr) => [
          ...arr,
          {
            id: result.id,
            name: dlgName.trim(),
            enabled: dlgEnabled,
            description: dlgDescription,
            type_id: dlgTypeId,
            opening_balance: dlgOpeningBalance,
            percentage: dlgPercentage,
            per_to_from: dlgPerToFrom,
            entry_date: dlgEntryDate,
          },
        ]);
      } else if (dlgMode === "edit" && dlgId != null) {
        setExpenses((arr) =>
          arr.map((e) =>
            e.id === dlgId
              ? {
                  ...e,
                  name: dlgName.trim(),
                  enabled: dlgEnabled,
                  description: dlgDescription,
                  type_id: dlgTypeId,
                  opening_balance: dlgOpeningBalance,
                  percentage: dlgPercentage,
                  per_to_from: dlgPerToFrom,
                  entry_date: dlgEntryDate,
                }
              : e
          )
        );
      }

      setDlgOpen(false);
    } catch (error) {
      console.error("Error saving account:", error);
      alert("Failed to save account. Please try again.");
    }
  };

  const deactivateSelected = async () => {
    if (!selectedIds.length) return;

    try {
      for (const id of selectedIds) {
        const row = expenses.find((e) => e.id === id);
        if (!row) continue;

        const payload = {
          account_id: id,
          acc_name: row.name,
          acc_status: false,
          acc_description: row.description,
          acc_type_id: row.type_id,
          acc_obalance: row.opening_balance,
          percentage: row.percentage,
          per_to_from: row.per_to_from,
          entry_date: row.entry_date,
        };

        const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE}/expenses`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(payload),
        });

        if (!response.ok) {
          throw new Error(`Failed to deactivate account ${id}`);
        }
      }

      setExpenses((arr) =>
        arr.map((e) => (selectedIds.includes(e.id) ? { ...e, enabled: false } : e))
      );
      setSelected({});
    } catch (error) {
      console.error("Error deactivating accounts:", error);
      alert("Failed to deactivate accounts. Please try again.");
    }
  };

  /* ---------------- Render ---------------- */

  return (
    <DefaultLayout>
      <div className="space-y-4 text-sm text-[#24435c]">
        <div className={desktopWindowClass}>
          <div className={`${desktopHeaderClass} flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between`}>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#31597b]">
                Expense Center
              </p>
              <h1 className="text-xl font-semibold text-[#1f3f5b]">Expense List</h1>
              <p className="text-xs text-[#2f5878]">
                Manage expense accounts with the same desktop-style register workflow.
              </p>
            </div>
            <Button asChild size="sm" className={`${desktopButtonClass} h-8 px-4`}>
              <Link href="/">
                <XIcon className="mr-2 h-4 w-4" />
                Close
              </Link>
            </Button>
          </div>

          <div className="border-t border-white/70 bg-[#dbe8f4] px-3 py-3">
            <div className="rounded-sm border border-[#9db8cf] bg-[linear-gradient(180deg,#fefefe_0%,#e7f0f8_100%)] p-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]">
              <div className="flex flex-wrap items-center gap-2">
                <Button size="sm" onClick={openNew} className={`${desktopButtonClass} h-8 px-3`}>
                  <Plus className="mr-2 h-4 w-4" />
                  New
                </Button>
                <Button
                  size="sm"
                  onClick={openEdit}
                  disabled={selectedIds.length !== 1}
                  className={`${desktopButtonClass} h-8 px-3`}
                >
                  <Pencil className="mr-2 h-4 w-4" />
                  Edit
                </Button>
                <Button
                  size="sm"
                  onClick={deactivateSelected}
                  disabled={selectedIds.length === 0}
                  className={`${desktopButtonClass} h-8 px-3`}
                >
                  <Ban className="mr-2 h-4 w-4" />
                  Deactivate
                </Button>
                <div className="ml-auto rounded-sm border border-[#9db8cf] bg-[#f8fbfe] px-3 py-1.5 text-xs shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]">
                  <span className="font-semibold uppercase tracking-[0.18em] text-[#557793]">
                    Selected: {selectedIds.length}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className={desktopWindowClass}>
          <div className={`${desktopHeaderClass} px-4 py-2`}>
            <h2 className="text-sm font-semibold text-[#1f3f5b]">Find Expense</h2>
          </div>
          <div className="grid gap-4 p-4 lg:grid-cols-[minmax(0,1.4fr)_250px_220px]">
            <div className="rounded-sm border border-[#9db8cf] bg-[#eef5fb] p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]">
              <label className="mb-1 block text-xs font-semibold uppercase tracking-[0.14em] text-[#496b88]">
                Expense Name
              </label>
              <Input
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                className={desktopInputClass}
              />
            </div>
            <div className="rounded-sm border border-[#9db8cf] bg-white p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]">
              <div className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#496b88]">
                Search Actions
              </div>
              <div className="flex gap-2">
                <Button className={`${desktopButtonClass} h-8 px-4`} onClick={doSearch}>
                  Search
                </Button>
                <Button className={`${desktopButtonClass} h-8 px-4`} onClick={showAll}>
                  Show All
                </Button>
              </div>
              <div className="mt-3 rounded-sm border border-[#d0deea] bg-[#eef5fb] px-3 py-2 text-xs text-[#557793]">
                {filtered.length} expense{filtered.length === 1 ? "" : "s"} listed
              </div>
            </div>
            <div className="rounded-sm border border-[#9db8cf] bg-[linear-gradient(180deg,#edf4fb_0%,#dde9f4_100%)] p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]">
              <div className="text-xs font-semibold uppercase tracking-[0.14em] text-[#496b88]">
                Snapshot
              </div>
              <div className="mt-3 grid gap-2">
                <div className="rounded-sm border border-[#b3c8db] bg-white px-3 py-2">
                  <div className="text-[11px] uppercase tracking-[0.14em] text-[#607f99]">Filtered</div>
                  <div className="text-lg font-semibold text-[#20415d]">{filtered.length}</div>
                </div>
                <div className="rounded-sm border border-[#b3c8db] bg-white px-3 py-2">
                  <div className="text-[11px] uppercase tracking-[0.14em] text-[#607f99]">Enabled</div>
                  <div className="text-lg font-semibold text-[#2f6b2b]">{enabledCount}</div>
                </div>
                <div className="rounded-sm border border-[#b3c8db] bg-white px-3 py-2">
                  <div className="text-[11px] uppercase tracking-[0.14em] text-[#607f99]">Disabled</div>
                  <div className="text-lg font-semibold text-[#b33b2e]">{disabledCount}</div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className={desktopWindowClass}>
          <div className={`${desktopHeaderClass} flex items-center justify-between px-4 py-2`}>
            <h2 className="text-sm font-semibold text-[#1f3f5b]">Expense Accounts</h2>
          </div>
          <div className="p-3">
            <div className="rounded-sm border border-[#9db8cf] bg-white">
              <ScrollArea className="h-[calc(100vh-20rem)] min-h-[360px]">
                <div className="min-w-[900px]">
                  {isLoading ? (
                    <div className="px-3 py-10 text-center text-[#607f99]">
                      Loading expenses...
                    </div>
                  ) : error ? (
                    <div className="px-3 py-10 text-center text-[#b33b2e]">
                      {error}
                    </div>
                  ) : (
                    <table className="w-full border-collapse text-sm">
                      <thead className="bg-[linear-gradient(180deg,#eef5fb_0%,#d7e6f2_100%)] text-[#21425f]">
                        <tr className="border-b border-[#9db8cf] [&>th]:px-3 [&>th]:py-2 [&>th]:text-left">
                          <th className="w-10">
                            <input
                              type="checkbox"
                              checked={allVisibleChecked}
                              ref={(el) => {
                                if (el) el.indeterminate = someVisibleChecked;
                              }}
                              onChange={(e) => {
                                const checked = (e.target as HTMLInputElement).checked;
                                toggleAllVisible(checked);
                              }}
                            />
                          </th>
                          <th>Expense Name</th>
                          <th>Description</th>
                          <th className="w-32">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filtered.map((row) => (
                          <tr key={row.id} className="border-b border-[#d6e2ec] hover:bg-[#eef5fb]">
                            <td className="px-3 py-2">
                              <input
                                type="checkbox"
                                checked={!!selected[row.id]}
                                onChange={(e) => {
                                  const checked = (e.target as HTMLInputElement).checked;
                                  setSelected((s) => ({ ...s, [row.id]: checked }));
                                }}
                              />
                            </td>
                            <td className="px-3 py-2 font-medium text-[#234a68]">{row.name}</td>
                            <td className="px-3 py-2 text-[#355676]">{row.description || "-"}</td>
                            <td className="px-3 py-2">
                              <span
                                className={`inline-flex rounded-sm border px-2 py-0.5 text-xs font-semibold ${
                                  row.enabled
                                    ? "border-[#8ab084] bg-[#edf7eb] text-[#2f6b2b]"
                                    : "border-[#d3a2a0] bg-[#fdf0ef] text-[#b33b2e]"
                                }`}
                              >
                                {row.enabled ? "Enabled" : "Disabled"}
                              </span>
                            </td>
                          </tr>
                        ))}
                        {filtered.length === 0 && (
                          <tr>
                            <td colSpan={5} className="px-3 py-10 text-center text-[#607f99]">
                              No expenses found.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  )}
                </div>
              </ScrollArea>
            </div>
          </div>
        </div>

      {/* Create/Edit dialog */}
      <Dialog open={dlgOpen} onOpenChange={setDlgOpen}>
        <DialogContent className="border-[#6e94b6] bg-[linear-gradient(180deg,#f7fbff_0%,#d8e7f3_100%)] p-0 shadow-[0_18px_45px_rgba(21,53,84,0.35)] sm:max-w-md">
          <DialogHeader className={`${desktopHeaderClass} px-4 py-3`}>
            <DialogTitle className="text-base font-semibold text-[#1f3f5b]">
              {dlgMode === "new" ? "New Expense" : "Edit Expense"}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-3 p-4 text-[#24435c]">
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-[0.14em] text-[#496b88]">Expense Name</label>
              <Input
                value={dlgName}
                onChange={(e) => setDlgName(e.target.value)}
                className={desktopInputClass}
                placeholder="e.g. Office Supplies"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-[0.14em] text-[#496b88]">Description</label>
              <Input
                value={dlgDescription}
                onChange={(e) => setDlgDescription(e.target.value)}
                className={desktopInputClass}
                placeholder="e.g. Monthly office expenses"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-[0.14em] text-[#496b88]">Type ID</label>
              <Input
                type="number"
                value={dlgTypeId}
                onChange={(e) => setDlgTypeId(Number(e.target.value))}
                className={desktopInputClass}
                placeholder="e.g. 5"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-[0.14em] text-[#496b88]">Opening Balance</label>
              <Input
                type="number"
                value={dlgOpeningBalance ?? ""}
                onChange={(e) => setDlgOpeningBalance(e.target.value ? Number(e.target.value) : undefined)}
                className={desktopInputClass}
                placeholder="e.g. 1000"
              />
            </div>
            {dlgTypeId === 16 && (
              <>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-[0.14em] text-[#496b88]">Percentage</label>
                  <Input
                    type="number"
                    value={dlgPercentage ?? ""}
                    onChange={(e) => setDlgPercentage(e.target.value ? Number(e.target.value) : undefined)}
                    className={desktopInputClass}
                    placeholder="e.g. 2.5"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-[0.14em] text-[#496b88]">From/To</label>
                  <Input
                    value={dlgPerToFrom ?? ""}
                    onChange={(e) => setDlgPerToFrom(e.target.value || undefined)}
                    className={desktopInputClass}
                    placeholder="e.g. Merchant"
                  />
                </div>
              </>
            )}
            {(dlgTypeId === 8 || dlgTypeId === 17) && (
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-[0.14em] text-[#496b88]">Entry Date</label>
                <Input
                  type="date"
                  value={dlgEntryDate ?? ""}
                  onChange={(e) => setDlgEntryDate(e.target.value || undefined)}
                  className={desktopInputClass}
                />
              </div>
            )}
            <div className="rounded-sm border border-[#b3c8db] bg-white px-3 py-2">
              <label className="flex items-center gap-2 text-sm text-[#355676]">
                <input
                  type="checkbox"
                  checked={dlgEnabled}
                  onChange={(e) => setDlgEnabled((e.target as HTMLInputElement).checked)}
                />
                Enabled
              </label>
            </div>
          </div>

          <DialogFooter className="border-t border-[#9db8cf] bg-[#d7e6f3] px-4 py-3">
            <Button className={`${desktopButtonClass} h-8 px-4`} onClick={saveDialog} disabled={!dlgName.trim()}>
              Save
            </Button>
            <Button className={`${desktopButtonClass} h-8 px-4`} onClick={() => setDlgOpen(false)}>
              Cancel
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      </div>
    </DefaultLayout>
  );
}
