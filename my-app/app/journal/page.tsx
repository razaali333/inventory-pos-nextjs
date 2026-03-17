// app/journal/page.tsx
"use client";

import * as React from "react";
import Link from "next/link";
import { useMemo, useState, useEffect } from "react";
import DefaultLayout from "@/components/Layouts/DefaultLaout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import {
  X as XIcon,
  CalendarIcon,
  Plus,
  Pencil,
  Trash2,
  FileText,
  Loader2,
  RefreshCw,
  AlertCircle,
} from "lucide-react";
import axios from "axios";
import { toast } from "sonner";

/* ======================= Types ======================= */

type JournalEntry = {
  journal_id: number;
  ref_id: number;
  user_id: number;
  inv_id: number;
  acc_id: number;
  item_id: number;
  journal_details: string;
  currency_rate: number;
  journal_amount: number;
  currency_id: number;
  entry_date: string;
  type: string;
  show_entry: number;
  time: string;
  item_type: string;
  created_at: string;
  updated_at: string;
  acc_name: string;
  acc_type: string;
};

type Account = {
  acc_id: number;
  acc_name: string;
  acc_description?: string;
  acc_type_id: number;
  acc_type: string;
  opening_balance: number;
  balance: number;
  last_changed?: string;
  acc_status: number;
};

/* ======================= API Base URL ======================= */

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE || "";

const desktopWindowClass =
  "overflow-hidden rounded-sm border border-[#6e94b6] bg-[linear-gradient(180deg,#f8fbfe_0%,#dceaf6_100%)] shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_2px_6px_rgba(15,54,88,0.14)]";

const desktopHeaderClass =
  "border-b border-[#6f94b3] bg-[linear-gradient(180deg,#d8ebfb_0%,#91b6d7_100%)] shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]";

const desktopButtonClass =
  "rounded-sm border border-[#7ca1bf] bg-[linear-gradient(180deg,#fefefe,#d8e6f2)] text-[#234a68] shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] hover:border-[#6489aa] hover:bg-[linear-gradient(180deg,#ffffff,#cddfed)]";

/* ======================= Page ======================= */

export default function JournalPage(): React.JSX.Element {
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [isLoadingAccounts, setIsLoadingAccounts] = useState(false);
  const [isLoadingEntries, setIsLoadingEntries] = useState(false);

  // Form state
  const [date, setDate] = useState<Date>(new Date());
  const [description, setDescription] = useState("");
  const [debitAccount, setDebitAccount] = useState("");
  const [creditAccount, setCreditAccount] = useState("");
  const [debitAmount, setDebitAmount] = useState("");
  const [creditAmount, setCreditAmount] = useState("");

  // Filter state - Default to today's date
  const [fromDate, setFromDate] = useState<Date | undefined>(new Date());
  const [toDate, setToDate] = useState<Date | undefined>(new Date());
  const [accountFilter, setAccountFilter] = useState("");
  const [descriptionFilter, setDescriptionFilter] = useState("");

  // Fetch accounts from API
  useEffect(() => {
    const fetchAccounts = async () => {
      setIsLoadingAccounts(true);
      try {
        const response = await axios.get(`${API_BASE_URL}/account-charts`, {
          params: {
            active: true,
            sort: "acc_name",
            order: "asc",
          },
        });

        if (response.data.data) {
          setAccounts(response.data.data);
        }
      } catch (error) {
        console.error("Failed to fetch accounts:", error);
        toast.error("Failed to load accounts");
      } finally {
        setIsLoadingAccounts(false);
      }
    };

    fetchAccounts();
  }, []);

  // Fetch journal entries from API
  const fetchEntries = React.useCallback(async () => {
    setIsLoadingEntries(true);
    try {
      const params: Record<string, string | number> = {
        per_page: 100,
      };

      if (fromDate) {
        params.from_date = format(fromDate, "yyyy-MM-dd");
      }

      if (toDate) {
        params.to_date = format(toDate, "yyyy-MM-dd");
      }

      if (accountFilter) {
        params.account_name = accountFilter;
      }

      if (descriptionFilter) {
        params.description = descriptionFilter;
      }

      const response = await axios.get(`${API_BASE_URL}/journal`, {
        params,
      });

      if (response.data.success && response.data.data) {
        setEntries(response.data.data);
        toast.success(`${response.data.data.length} entries loaded`);
      }
    } catch (error) {
      console.error("Failed to fetch journal entries:", error);
      toast.error("Failed to load journal entries");
    } finally {
      setIsLoadingEntries(false);
    }
  }, [fromDate, toDate, accountFilter, descriptionFilter]);

  // Load entries on mount
  useEffect(() => {
    fetchEntries();
  }, [fetchEntries]);

  // Check if ref_id has balanced debit/credit
  const getRefIdBalance = useMemo(() => {
    const balanceMap = new Map<number, { debit: number; credit: number }>();
    
    entries.forEach((entry) => {
      const existing = balanceMap.get(entry.ref_id) || { debit: 0, credit: 0 };
      if (entry.journal_amount > 0) {
        existing.debit += entry.journal_amount;
      } else {
        existing.credit += Math.abs(entry.journal_amount);
      }
      balanceMap.set(entry.ref_id, existing);
    });

    const unbalancedMap = new Map<number, boolean>();
    balanceMap.forEach((balance, refId) => {
      // Check if debit and credit are equal (with small tolerance for floating point)
      const isUnbalanced = Math.abs(balance.debit - balance.credit) > 0.01;
      unbalancedMap.set(refId, isUnbalanced);
    });

    return unbalancedMap;
  }, [entries]);

  // Filtered entries
  const filtered = useMemo(() => {
    return entries.filter((entry) => {
      const entryDate = new Date(entry.entry_date);
      const dateOk =
        (!fromDate || entryDate >= fromDate) && (!toDate || entryDate <= toDate);
      const accountOk =
        !accountFilter ||
        entry.acc_name?.toLowerCase().includes(accountFilter.toLowerCase());
      const descOk =
        !descriptionFilter ||
        entry.journal_details?.toLowerCase().includes(descriptionFilter.toLowerCase());
      return dateOk && accountOk && descOk;
    });
  }, [entries, fromDate, toDate, accountFilter, descriptionFilter]);

  const handleSave = () => {
    if (!debitAccount || !creditAccount || !debitAmount || !creditAmount) {
      toast.error("Please fill all required fields");
      return;
    }

    if (parseFloat(debitAmount) !== parseFloat(creditAmount)) {
      toast.error("Debit and Credit amounts must be equal");
      return;
    }

    // TODO: Implement API call to save journal entry
    toast.info("Save functionality to be implemented");
    handleClear();
  };

  const handleClear = () => {
    setDescription("");
    setDebitAccount("");
    setCreditAccount("");
    setDebitAmount("");
    setCreditAmount("");
  };

  const handleDelete = (_journalId: number) => {
    // TODO: Implement API call to delete journal entry
    toast.info("Delete functionality to be implemented");
  };

  const handleSearch = () => {
    fetchEntries();
  };

  const showAll = () => {
    setFromDate(undefined);
    setToDate(undefined);
    setAccountFilter("");
    setDescriptionFilter("");
    setTimeout(() => fetchEntries(), 100);
  };

  const showToday = () => {
    const today = new Date();
    setFromDate(today);
    setToDate(today);
    setAccountFilter("");
    setDescriptionFilter("");
    setTimeout(() => fetchEntries(), 100);
  };

  const totalDebit = filtered.reduce(
    (sum, e) => sum + (e.journal_amount > 0 ? e.journal_amount : 0),
    0
  );
  const totalCredit = filtered.reduce(
    (sum, e) => sum + (e.journal_amount < 0 ? Math.abs(e.journal_amount) : 0),
    0
  );

  // Count unbalanced entries
  const unbalancedCount = Array.from(getRefIdBalance.values()).filter(Boolean).length;

  return (
    <DefaultLayout>
      <div className="space-y-4 text-sm">
        <section className={desktopWindowClass}>
          <div className={`flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between ${desktopHeaderClass}`}>
            <div>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-bold text-[#153a58]">Account Journal</h1>
                <span className="text-xs text-[#5c7489]">
                  ({fromDate && toDate && fromDate.toDateString() === toDate.toDateString()
                    ? format(fromDate, "dd MMM yyyy")
                    : "All entries"})
                </span>
                {unbalancedCount > 0 && (
                  <span className="flex items-center gap-1 rounded-sm border border-red-200 bg-red-50 px-2 py-1 text-xs text-red-600">
                    <AlertCircle className="h-3 w-3" />
                    {unbalancedCount} unbalanced
                  </span>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                className={desktopButtonClass}
                onClick={fetchEntries}
                disabled={isLoadingEntries}
                title="Refresh"
              >
                <RefreshCw className={cn("mr-2 h-4 w-4", isLoadingEntries && "animate-spin")} />
                Refresh
              </Button>
              <Button asChild size="sm" className={desktopButtonClass} aria-label="Close and go home">
                <Link href="/">
                  <XIcon className="mr-2 h-4 w-4" />
                  Close List
                </Link>
              </Button>
            </div>
          </div>

          <div className="grid gap-3 px-4 py-4 text-sm text-[#35516b] sm:grid-cols-[minmax(0,1fr)_220px]">
           
            <div className="rounded-sm border border-[#abc3d8] bg-[linear-gradient(180deg,#ffffff_0%,#ebf3fa_100%)] px-3 py-3 text-xs shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]">
              <div className="font-bold uppercase tracking-[0.14em] text-[#315979]">Totals</div>
              <div className="mt-1 text-sm font-semibold text-[#153a58]">
                Debit {totalDebit.toFixed(2)} / Credit {totalCredit.toFixed(2)}
              </div>
            </div>
          </div>
        </section>

        <section className={`${desktopWindowClass} p-3`}>
          <div className="overflow-hidden rounded-sm border border-[#6e94b6] bg-[linear-gradient(180deg,#fefefe_0%,#edf4fa_100%)] shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]">
            <div className={`flex flex-wrap gap-2 px-4 py-3 ${desktopHeaderClass}`}>
              <Button size="sm" onClick={handleSave} className={desktopButtonClass}>
                <Plus className="mr-1.5 h-3.5 w-3.5" />
                New
              </Button>
              <Button size="sm" className={desktopButtonClass}>
                <FileText className="mr-1.5 h-3.5 w-3.5" />
                Journal Report
              </Button>
              <Button size="sm" className={desktopButtonClass}>
                <Pencil className="mr-1.5 h-3.5 w-3.5" />
                Edit
              </Button>
              <Button size="sm" className={desktopButtonClass} onClick={handleClear}>
                <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                Clear
              </Button>
            </div>

            <div className="space-y-4 p-4">
              <div className="rounded-sm border border-[#aac2d8] bg-[linear-gradient(180deg,#ffffff_0%,#eef5fb_100%)] p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]">
                <div className="grid grid-cols-12 items-end gap-2">
          <label className="col-span-12 md:col-span-1 text-xs md:text-sm">Date:</label>
          <Popover>
            <PopoverTrigger asChild>
              <Button
                className={cn(
                  `col-span-12 md:col-span-11 h-8 justify-start rounded-sm border-[#7ca1bf] bg-white text-left font-normal text-[#234a68] ${desktopButtonClass}`,
                  !date && "text-muted-foreground"
                )}
              >
                <CalendarIcon className="mr-2 h-3.5 w-3.5" />
                {date ? format(date, "dd-MM-yyyy") : "Select date"}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0">
              <Calendar mode="single" selected={date} onSelect={(d) => d && setDate(d)} initialFocus />
            </PopoverContent>
          </Popover>

          <label className="col-span-12 md:col-span-1 text-xs md:text-sm mt-1 md:mt-0">
            Description:
          </label>
          <Input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="col-span-12 md:col-span-11 h-8 rounded-sm border-[#7ca1bf] bg-white"
            placeholder="Enter description"
          />

          <label className="col-span-12 md:col-span-1 text-xs md:text-sm mt-1 md:mt-0">
            Debit Account:
          </label>
          <Select value={debitAccount} onValueChange={setDebitAccount}>
            <SelectTrigger className="col-span-12 md:col-span-5 h-8 rounded-sm border-[#7ca1bf] bg-white text-[#234a68]">
              <SelectValue placeholder={isLoadingAccounts ? "Loading..." : "Select account"} />
            </SelectTrigger>
            <SelectContent>
              {isLoadingAccounts ? (
                <div className="flex items-center justify-center py-4">
                  <Loader2 className="h-4 w-4 animate-spin" />
                </div>
              ) : accounts.length === 0 ? (
                <div className="py-4 text-center text-sm text-muted-foreground">
                  No accounts available
                </div>
              ) : (
                accounts.map((account) => (
                  <SelectItem key={account.acc_id} value={String(account.acc_id)}>
                    {account.acc_name} {account.acc_type && `(${account.acc_type})`}
                  </SelectItem>
                ))
              )}
            </SelectContent>
          </Select>

          <label className="col-span-12 md:col-span-1 text-xs md:text-sm mt-1 md:mt-0">Amount:</label>
          <Input
            type="number"
            value={debitAmount}
            onChange={(e) => {
              setDebitAmount(e.target.value);
              setCreditAmount(e.target.value);
            }}
            className="col-span-12 md:col-span-5 h-8 rounded-sm border-[#7ca1bf] bg-white"
            placeholder="0.00"
            step="0.01"
          />

          <label className="col-span-12 md:col-span-1 text-xs md:text-sm mt-1 md:mt-0">
            Credit Account:
          </label>
          <Select value={creditAccount} onValueChange={setCreditAccount}>
            <SelectTrigger className="col-span-12 md:col-span-5 h-8 rounded-sm border-[#7ca1bf] bg-white text-[#234a68]">
              <SelectValue placeholder={isLoadingAccounts ? "Loading..." : "Select account"} />
            </SelectTrigger>
            <SelectContent>
              {isLoadingAccounts ? (
                <div className="flex items-center justify-center py-4">
                  <Loader2 className="h-4 w-4 animate-spin" />
                </div>
              ) : accounts.length === 0 ? (
                <div className="py-4 text-center text-sm text-muted-foreground">
                  No accounts available
                </div>
              ) : (
                accounts.map((account) => (
                  <SelectItem key={account.acc_id} value={String(account.acc_id)}>
                    {account.acc_name} {account.acc_type && `(${account.acc_type})`}
                  </SelectItem>
                ))
              )}
            </SelectContent>
          </Select>

          <label className="col-span-12 md:col-span-1 text-xs md:text-sm mt-1 md:mt-0">Amount:</label>
          <Input
            type="number"
            value={creditAmount}
            onChange={(e) => {
              setCreditAmount(e.target.value);
              setDebitAmount(e.target.value);
            }}
            className="col-span-12 md:col-span-5 h-8 rounded-sm border-[#7ca1bf] bg-white"
            placeholder="0.00"
            step="0.01"
          />
        </div>
              </div>

              <div className="rounded-sm border border-[#aac2d8] bg-[linear-gradient(180deg,#ffffff_0%,#eef5fb_100%)] p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]">
                <div className="grid grid-cols-12 items-end gap-2">
          <label className="col-span-12 md:col-span-1 text-xs md:text-sm">From Date:</label>
          <Popover>
            <PopoverTrigger asChild>
              <Button
                className={cn(
                  `col-span-9 md:col-span-3 h-8 justify-start rounded-sm border-[#7ca1bf] bg-white text-left font-normal text-[#234a68] ${desktopButtonClass}`,
                  !fromDate && "text-muted-foreground"
                )}
              >
                <CalendarIcon className="mr-2 h-3.5 w-3.5" />
                {fromDate ? format(fromDate, "dd-MM-yyyy") : "Select"}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0">
              <Calendar mode="single" selected={fromDate} onSelect={(date) => setFromDate(date ?? undefined)} initialFocus />
            </PopoverContent>
          </Popover>

          <label className="col-span-12 md:col-span-1 text-xs md:text-sm mt-1 md:mt-0">To Date:</label>
          <Popover>
            <PopoverTrigger asChild>
              <Button
                className={cn(
                  `col-span-9 md:col-span-3 h-8 justify-start rounded-sm border-[#7ca1bf] bg-white text-left font-normal text-[#234a68] ${desktopButtonClass}`,
                  !toDate && "text-muted-foreground"
                )}
              >
                <CalendarIcon className="mr-2 h-3.5 w-3.5" />
                {toDate ? format(toDate, "dd-MM-yyyy") : "Select"}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0">
              <Calendar mode="single" selected={toDate} onSelect={(date) => setToDate(date ?? undefined)} initialFocus />
            </PopoverContent>
          </Popover>

          <label className="col-span-12 md:col-span-1 text-xs md:text-sm mt-1 md:mt-0">Account:</label>
          <Input
            value={accountFilter}
            onChange={(e) => setAccountFilter(e.target.value)}
            className="col-span-9 md:col-span-2 h-8 rounded-sm border-[#7ca1bf] bg-white"
            placeholder="Filter by account"
          />

          <div className="col-span-3 md:col-span-1 flex gap-2 justify-end">
            <Button className={`h-8 px-3 ${desktopButtonClass}`} size="sm" onClick={handleSearch} disabled={isLoadingEntries}>
              {isLoadingEntries ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Search"}
            </Button>
            <Button className={`h-8 px-3 ${desktopButtonClass}`} size="sm" onClick={showAll}>
              Show All
            </Button>
            <Button className={`h-8 px-3 ${desktopButtonClass}`} size="sm" onClick={showToday}>
              Today
            </Button>
          </div>
        </div>
              </div>
            </div>
          </div>
        </section>

        <section className={`${desktopWindowClass} p-3`}>
          <div className="overflow-hidden rounded-sm border border-[#6e94b6] bg-[linear-gradient(180deg,#fefefe_0%,#edf4fa_100%)] shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]">
            <div className="border-b border-[#c1d4e5] bg-[linear-gradient(180deg,#f7fbfe_0%,#e6f0f8_100%)] px-4 py-2 text-xs font-bold uppercase tracking-[0.14em] text-[#4a6884]">
              Journal Entries
            </div>
            <div className="min-h-[480px]">
              <ScrollArea className="h-[480px]">
                <div className="min-w-[1100px]">
                  <table className="w-full border-collapse text-sm">
                    <thead className="sticky top-0 bg-[linear-gradient(180deg,#eef5fb_0%,#d7e6f2_100%)] text-[#21425f]">
                <tr className="[&>th]:px-3 [&>th]:py-2 [&>th]:text-left border-b">
                  <th className="w-24">Ref ID</th>
                  <th className="w-56">Account Name</th>
                  <th className="w-24">Type</th>
                  <th className="w-32 text-right">Debit</th>
                  <th className="w-32 text-right">Credit</th>
                  <th className="w-80">Description</th>
                  <th className="w-32">Date</th>
                  <th className="w-24 text-center">Actions</th>
                </tr>
                    </thead>
                    <tbody className="bg-white">
                {isLoadingEntries ? (
                  <tr>
                    <td colSpan={8} className="px-3 py-12 text-center">
                      <Loader2 className="h-8 w-8 animate-spin mx-auto text-blue-500" />
                    </td>
                  </tr>
                ) : filtered.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-3 py-6 text-center text-muted-foreground">
                      No journal entries found for the selected date.
                    </td>
                  </tr>
                ) : (
                  filtered.map((row) => {
                    const isUnbalanced = getRefIdBalance.get(row.ref_id) || false;
                    return (
                      <tr
                        key={row.journal_id}
                        className={cn(
                          "border-b transition-colors",
                          isUnbalanced
                            ? "bg-red-50 hover:bg-red-100 border-red-200"
                            : "hover:bg-[#eef5fb]"
                        )}
                      >
                        <td className="px-3 py-2 font-medium">
                          <div className="flex items-center gap-1">
                            {isUnbalanced && <AlertCircle className="h-3.5 w-3.5 text-red-600" />}
                            {row.ref_id}
                          </div>
                        </td>
                        <td className="px-3 py-2">{row.acc_name || "-"}</td>
                        <td className="px-3 py-2">
                          <span className="rounded-sm border border-[#c7d8e7] bg-[linear-gradient(180deg,#ffffff_0%,#eef5fb_100%)] px-2 py-1 text-xs text-[#35516b]">{row.type}</span>
                        </td>
                        <td className="px-3 py-2 text-right font-medium text-green-600">
                          {row.journal_amount > 0 ? row.journal_amount.toFixed(2) : "-"}
                        </td>
                        <td className="px-3 py-2 text-right font-medium text-red-600">
                          {row.journal_amount < 0 ? Math.abs(row.journal_amount).toFixed(2) : "-"}
                        </td>
                        <td className="px-3 py-2">{row.journal_details || "-"}</td>
                        <td className="px-3 py-2">{format(new Date(row.entry_date), "dd-MM-yyyy")}</td>
                        <td className="px-3 py-2">
                          <div className="flex justify-center gap-1">
                            <Button
                              size="sm"
                              className={`h-7 w-7 p-0 ${desktopButtonClass}`}
                              onClick={() => handleDelete(row.journal_id)}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
                    </tbody>
                    <tfoot className="sticky bottom-0 bg-[linear-gradient(180deg,#eef5fb_0%,#d7e6f2_100%)] font-semibold text-[#21425f]">
                <tr className="[&>td]:px-3 [&>td]:py-2 border-t-2">
                  <td colSpan={3} className="text-right">Totals:</td>
                  <td className="text-right text-green-600">{totalDebit.toFixed(2)}</td>
                  <td className="text-right text-red-600">{totalCredit.toFixed(2)}</td>
                  <td colSpan={3}></td>
                </tr>
                    </tfoot>
                  </table>
                </div>
              </ScrollArea>
            </div>
          </div>
        </section>
      </div>
    </DefaultLayout>
  );
}
