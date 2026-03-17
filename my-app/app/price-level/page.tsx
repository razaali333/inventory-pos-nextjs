// app/expenses/page.tsx
"use client";

import * as React from "react";
import Link from "next/link";
import { useMemo, useState } from "react";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Plus, Pencil, Trash2, X as XIcon, Calendar } from "lucide-react";

/* ---------------- Types & Mock Data ---------------- */

type PriceLevel = {
  id: number;
  name: string;
  priceLevelType: string;
  fromDate: string;
  toDate: string;
  direction: string;
  amount: number;
  rounding: string;
};

const INITIAL_PRICE_LEVELS: PriceLevel[] = [];

const desktopWindowClass =
  "overflow-hidden rounded-sm border border-[#6e94b6] bg-[linear-gradient(180deg,#f8fbfe_0%,#dceaf6_100%)] shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_2px_6px_rgba(15,54,88,0.14)]";

const desktopHeaderClass =
  "border-b border-[#6f94b3] bg-[linear-gradient(180deg,#d8ebfb_0%,#91b6d7_100%)] shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]";

const desktopButtonClass =
  "rounded-sm border border-[#7ca1bf] bg-[linear-gradient(180deg,#fefefe,#d8e6f2)] text-[#234a68] shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] hover:border-[#6489aa] hover:bg-[linear-gradient(180deg,#ffffff,#cddfed)]";

/* ---------------- Page ---------------- */

export default function PriceLevelListPage(): React.JSX.Element {
  const [priceLevels, setPriceLevels] =
    useState<PriceLevel[]>(INITIAL_PRICE_LEVELS);
  const [nameInput, setNameInput] = useState("");

  // selection state per id
  const [selected, setSelected] = useState<Record<number, boolean>>({});

  // dialog state
  const [dlgOpen, setDlgOpen] = useState(false);
  const [dlgMode, setDlgMode] = useState<"new" | "edit">("new");
  const [dlgId, setDlgId] = useState<number | null>(null);
  
  // Dialog form fields state
  const [dlgName, setDlgName] = useState("");
  const [dlgPriceLevelType, setDlgPriceLevelType] = useState("Fixed %");
  const [dlgFromDate, setDlgFromDate] = useState("2025-08-27");
  const [dlgToDate, setDlgToDate] = useState("2025-08-27");
  const [dlgDirection, setDlgDirection] = useState("Decrease");
  const [dlgAmount, setDlgAmount] = useState(0.0);
  const [dlgRounding, setDlgRounding] = useState("no rounding");

  /* ------- filtering (Search) ------- */

  const filtered = useMemo(() => {
    const n = nameInput.trim().toLowerCase();
    return priceLevels.filter((pl) => !n || pl.name.toLowerCase().includes(n));
  }, [priceLevels, nameInput]);

  /* ------- selection helpers ------- */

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

  /* ------- toolbar actions ------- */

  const openNew = () => {
    setDlgMode("new");
    setDlgId(null);
    setDlgName("");
    setDlgPriceLevelType("Fixed %");
    setDlgFromDate("2025-08-27");
    setDlgToDate("2025-08-27");
    setDlgDirection("Decrease");
    setDlgAmount(0.0);
    setDlgRounding("no rounding");
    setDlgOpen(true);
  };

  const openEdit = () => {
    if (selectedIds.length !== 1) return;
    const id = selectedIds[0];
    const row = priceLevels.find((pl) => pl.id === id);
    if (!row) return;
    setDlgMode("edit");
    setDlgId(id);
    setDlgName(row.name);
    setDlgPriceLevelType(row.priceLevelType);
    setDlgFromDate(row.fromDate);
    setDlgToDate(row.toDate);
    setDlgDirection(row.direction);
    setDlgAmount(row.amount);
    setDlgRounding(row.rounding);
    setDlgOpen(true);
  };

  const saveDialog = () => {
    const priceLevelData = {
      name: dlgName.trim(),
      priceLevelType: dlgPriceLevelType,
      fromDate: dlgFromDate,
      toDate: dlgToDate,
      direction: dlgDirection,
      amount: dlgAmount,
      rounding: dlgRounding,
    };

    if (dlgMode === "new") {
      const nextId = (priceLevels.at(-1)?.id ?? 0) + 1;
      setPriceLevels((arr) => [...arr, { id: nextId, ...priceLevelData }]);
    } else if (dlgMode === "edit" && dlgId != null) {
      setPriceLevels((arr) =>
        arr.map((pl) => (pl.id === dlgId ? { ...pl, ...priceLevelData } : pl))
      );
    }
    setDlgOpen(false);
  };

  const deleteSelected = () => {
    if (!selectedIds.length) return;
    setPriceLevels((arr) => arr.filter((pl) => !selectedIds.includes(pl.id)));
    setSelected({});
  };

  const getDetailsString = (row: PriceLevel) => {
    return `${row.direction} by ${row.amount}%, valid ${row.fromDate} to ${row.toDate}, Rounding: ${row.rounding}`;
  };

  /* ---------------- Render ---------------- */

  return (
    <DefaultLayout>
      <div className="space-y-4 text-sm">
        <section className={desktopWindowClass}>
          <div className={`flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between ${desktopHeaderClass}`}>
            <div>
              <h1 className="mt-1 text-2xl font-bold text-[#153a58]">Price Level List</h1>
            </div>
            <Button asChild size="sm" className={desktopButtonClass}>
              <Link href="/">
                <XIcon className="mr-2 h-4 w-4" />
                Close List
              </Link>
            </Button>
          </div>

         
        </section>

        <section className={`${desktopWindowClass} p-3`}>
          <div className="overflow-hidden rounded-sm border border-[#6e94b6] bg-[linear-gradient(180deg,#fefefe_0%,#edf4fa_100%)] shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]">
            <div className={`flex flex-col gap-3 px-4 py-3 lg:flex-row lg:items-center lg:justify-between ${desktopHeaderClass}`}>
              <div className="flex flex-wrap items-center gap-2">
                <Button size="sm" onClick={openNew} className={desktopButtonClass}>
                  <Plus className="mr-2 h-4 w-4" />
                  New
                </Button>
                <Button
                  size="sm"
                  onClick={openEdit}
                  disabled={selectedIds.length !== 1}
                  className={desktopButtonClass}
                >
                  <Pencil className="mr-2 h-4 w-4" />
                  Edit
                </Button>
                <Button
                  size="sm"
                  onClick={deleteSelected}
                  disabled={selectedIds.length === 0}
                  className={desktopButtonClass}
                >
                  <Trash2 className="mr-2 h-4 w-4" />
                  Delete
                </Button>
              </div>

              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <label htmlFor="search-name" className="text-xs font-bold uppercase tracking-[0.12em] text-[#315979]">
                  Search Price Level
                </label>
                <Input
                  id="search-name"
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  className="h-8 w-full rounded-sm border-[#7ca1bf] bg-white text-[#234a68] sm:w-[280px]"
                  placeholder="Price Level Name"
                />
              </div>
            </div>

            <div className="border-b border-[#c1d4e5] bg-[linear-gradient(180deg,#f7fbfe_0%,#e6f0f8_100%)] px-4 py-2 text-xs font-bold uppercase tracking-[0.14em] text-[#4a6884]">
              Active Price Levels
            </div>

            <div className="min-h-[420px]">
              <ScrollArea className="h-[420px]">
                <table className="w-full border-collapse text-sm">
                  <thead className="sticky top-0 bg-[linear-gradient(180deg,#eef5fb_0%,#d7e6f2_100%)] text-[#21425f]">
                    <tr className="border-b border-[#9eb8cf] [&>th]:px-3 [&>th]:py-2.5 [&>th]:text-left [&>th]:font-bold">
                      <th className="w-[28%]">
                        <div className="flex items-center gap-3">
                          <input
                            type="checkbox"
                            checked={allVisibleChecked}
                            ref={(el) => {
                              if (el) el.indeterminate = someVisibleChecked;
                            }}
                            onChange={(e) => toggleAllVisible(e.target.checked)}
                          />
                          Name
                        </div>
                      </th>
                      <th className="w-[18%]">Type</th>
                      <th className="w-[54%]">Details</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white">
                    {filtered.map((row) => (
                      <tr key={row.id} className="border-b border-[#d7e4ef] hover:bg-[#eef5fb]">
                        <td className="px-3 py-2.5">
                          <div className="flex items-center gap-3">
                            <input
                              type="checkbox"
                              checked={!!selected[row.id]}
                              onChange={(e) => {
                                const checked = e.target.checked;
                                setSelected((s) => ({ ...s, [row.id]: checked }));
                              }}
                            />
                            <span className="font-semibold text-[#1c4c77]">{row.name}</span>
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-[#35516b]">{row.priceLevelType}</td>
                        <td className="px-3 py-2.5 text-[#4e667d]">{getDetailsString(row)}</td>
                      </tr>
                    ))}
                    {filtered.length === 0 && (
                      <tr>
                        <td colSpan={3} className="h-48 px-4 text-center">
                          <div className="mx-auto max-w-md rounded-sm border border-[#c7d8e7] bg-[linear-gradient(180deg,#ffffff_0%,#eef5fb_100%)] px-6 py-8 text-[#5c7489] shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]">
                            No price levels found. Click <span className="font-semibold text-[#1c4c77]">New</span> to create your first pricing rule.
                          </div>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </ScrollArea>
            </div>
          </div>
        </section>

        <Dialog open={dlgOpen} onOpenChange={setDlgOpen}>
          <DialogContent className="max-w-2xl overflow-hidden rounded-sm border border-[#6e94b6] bg-[linear-gradient(180deg,#f7fbfe_0%,#d9e8f4_100%)] p-0 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_10px_30px_rgba(15,54,88,0.22)]">
            <DialogHeader>
              <div className={`px-4 py-3 ${desktopHeaderClass}`}>
                <DialogTitle className="text-lg font-bold text-[#153a58]">
                  {dlgMode === "new" ? "Create New Price Level" : "Edit Price Level"}
                </DialogTitle>
              </div>
            </DialogHeader>

            <div className="space-y-4 px-4 py-4">
              <div className="rounded-sm border border-[#aac2d8] bg-[linear-gradient(180deg,#ffffff_0%,#eef5fb_100%)] p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]">
                <div className="grid grid-cols-1 items-center gap-x-4 gap-y-3 md:grid-cols-[160px_1fr]">
                  <label htmlFor="pl-name" className="text-right font-semibold text-[#35516b]">Price Level Name:</label>
                  <Input id="pl-name" value={dlgName} onChange={(e) => setDlgName(e.target.value)} className="h-8 rounded-sm border-[#7ca1bf] bg-white" />

                  <label htmlFor="pl-type" className="text-right font-semibold text-[#35516b]">Price Level Type:</label>
                  <Select value={dlgPriceLevelType} onValueChange={setDlgPriceLevelType}>
                    <SelectTrigger id="pl-type" className="h-8 rounded-sm border-[#7ca1bf] bg-white">
                      <SelectValue placeholder="Select a type" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Fixed %">Fixed %</SelectItem>
                    </SelectContent>
                  </Select>

                  <label htmlFor="pl-from" className="text-right font-semibold text-[#35516b]">From:</label>
                  <div className="relative flex items-center">
                    <Input id="pl-from" value={dlgFromDate} onChange={(e) => setDlgFromDate(e.target.value)} className="h-8 rounded-sm border-[#7ca1bf] bg-white pr-8" />
                    <Calendar className="absolute right-2 h-4 w-4 text-muted-foreground" />
                  </div>

                  <label htmlFor="pl-to" className="text-right font-semibold text-[#35516b]">To:</label>
                  <div className="relative flex items-center">
                    <Input id="pl-to" value={dlgToDate} onChange={(e) => setDlgToDate(e.target.value)} className="h-8 rounded-sm border-[#7ca1bf] bg-white pr-8" />
                    <Calendar className="absolute right-2 h-4 w-4 text-muted-foreground" />
                  </div>
                </div>
              </div>

              <div className="rounded-sm border border-[#aac2d8] bg-[linear-gradient(180deg,#ffffff_0%,#eef5fb_100%)] p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]">
                <div className="grid grid-cols-1 items-center gap-x-4 gap-y-3 md:grid-cols-[160px_1fr]">
                  <label className="text-right font-semibold text-[#35516b]">This price level will:</label>
                  <div className="flex flex-wrap items-center gap-2">
                    <Select value={dlgDirection} onValueChange={setDlgDirection}>
                      <SelectTrigger className="h-8 w-[150px] rounded-sm border-[#7ca1bf] bg-white">
                        <SelectValue placeholder="Select action" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Decrease">Decrease</SelectItem>
                        <SelectItem value="Increase">Increase</SelectItem>
                      </SelectContent>
                    </Select>
                    <span className="text-[#35516b]">item price by:</span>
                    <Input
                      type="number"
                      value={dlgAmount}
                      onChange={(e) => setDlgAmount(parseFloat(e.target.value) || 0)}
                      className="h-8 w-20 rounded-sm border-[#7ca1bf] bg-white text-right"
                    />
                    <span className="text-[#35516b]">%</span>
                  </div>

                  <label htmlFor="pl-rounding" className="text-right font-semibold text-[#35516b]">Round up to nearest:</label>
                  <Select value={dlgRounding} onValueChange={setDlgRounding}>
                    <SelectTrigger id="pl-rounding" className="h-8 rounded-sm border-[#7ca1bf] bg-white">
                      <SelectValue placeholder="Select rounding" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="no rounding">no rounding</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>

            <DialogFooter className="border-t border-[#b8ccdd] bg-[linear-gradient(180deg,#eaf2f8_0%,#d7e6f2_100%)] px-4 py-3">
              <Button onClick={saveDialog} disabled={!dlgName.trim()} className={desktopButtonClass}>
                Save
              </Button>
              <Button onClick={() => setDlgOpen(false)} className={desktopButtonClass}>
                Cancel
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </DefaultLayout>
  );
}
