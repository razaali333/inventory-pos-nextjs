// app/expenses/page.tsx
"use client";

import * as React from "react";
import Link from "next/link";
import DefaultLayout from "@/components/Layouts/DefaultLaout";

/* shadcn/ui */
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
import { Textarea } from "@/components/ui/textarea";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";

/* icons */
import { Plus, Pencil, X as XIcon, ChevronsUpDown, Check } from "lucide-react";

/* ---------------- Types ---------------- */

type Account = {
  id: number;
  name: string;
  typeId: number;         // <<< keep the numeric type id
  type: string;
  active: boolean;        // Enabled/Disabled
  openingBalance: number;
  description?: string;
};

type StatusOption = "Enabled" | "Disabled";

type AccountTypeDTO = {
  acc_type_id: number;
  acc_type_name: string;
  acc_type_status: boolean;
};

type AccountTypeResponse = {
  data: AccountTypeDTO[];
  meta?: { count: number };
};

type AccountChartDTO = {
  acc_id: number;
  acc_name: string;
  acc_description?: string | null;
  acc_type_id: number;
  acc_type: string;
  opening_balance: number;
  balance: number;
  last_changed: string | null;
  acc_status: boolean | number | string;
};

type AccountsListResponse = {
  data: AccountChartDTO[];
  meta?: { count: number };
};

type SaveUpdateResponse = {
  data: AccountChartDTO;
  message: string;
};

/* ---------------- Constants ---------------- */

const ACCOUNT_TYPES_FALLBACK = [
  "Account Receivable",
  "Account Payable",
  "Asset",
  "Other Current Assets",
  "Fixed Assets",
  "Equity",
  "Income",
  "Cost of Goods Sold",
  "Expenses",
  "Other Income",
  "Other Expense",
] as const;

const STATUS_OPTIONS = ["Enabled", "Disabled"] as const;

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

const desktopWindowClass =
  "overflow-hidden rounded-sm border border-[#6e94b6] bg-[linear-gradient(180deg,#f8fbfe_0%,#dceaf6_100%)] shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_2px_6px_rgba(15,54,88,0.14)]";

const desktopHeaderClass =
  "border-b border-[#6f94b3] bg-[linear-gradient(180deg,#d8ebfb_0%,#91b6d7_100%)] shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]";

const desktopButtonClass =
  "rounded-sm border border-[#7ca1bf] bg-[linear-gradient(180deg,#fefefe,#d8e6f2)] text-[#234a68] shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] hover:border-[#6489aa] hover:bg-[linear-gradient(180deg,#ffffff,#cddfed)]";

/* ---------------- Small helper: SearchableSelect (Combobox) ---------------- */

function SearchableSelect({
  value,
  onChange,
  options,
  placeholder = "Select...",
  "aria-label": ariaLabel,
}: {
  value: string;
  onChange: (v: string) => void;
  options: readonly string[] | string[];
  placeholder?: string;
  "aria-label"?: string;
}) {
  const [open, setOpen] = React.useState(false);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          aria-label={ariaLabel}
          className="h-9 w-full justify-between rounded-sm border-[#7ca1bf] bg-white text-[#234a68]"
        >
          {value ? value : <span className="text-muted-foreground">{placeholder}</span>}
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-60" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[--radix-popover-trigger-width] border-[#aac2d8] p-0">
        <Command>
          <CommandInput placeholder="Search..." />
          <CommandList>
            <CommandEmpty>No results found.</CommandEmpty>
            <CommandGroup>
              {options.map((opt) => (
                <CommandItem
                  key={opt}
                  value={opt}
                  onSelect={(v) => {
                    onChange(v);
                    setOpen(false);
                  }}
                >
                  <Check
                    className={`mr-2 h-4 w-4 ${value === opt ? "opacity-100" : "opacity-0"}`}
                  />
                  {opt}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

/* ---------------- Page ---------------- */

export default function ManageAccountPage(): React.JSX.Element {
  const [rows, setRows] = React.useState<Account[]>([]);
  const [nameInput, setNameInput] = React.useState("");

  // selection state per id
  const [selected, setSelected] = React.useState<Record<number, boolean>>({});

  // dialog state
  const [dlgOpen, setDlgOpen] = React.useState(false);
  const [dlgMode, setDlgMode] = React.useState<"new" | "edit">("new");
  const [dlgId, setDlgId] = React.useState<number | null>(null);

  // account types: keep DTOs + name list + map name→id
  const [accountTypeDtos, setAccountTypeDtos] = React.useState<AccountTypeDTO[]>([]);
  const accountTypes = React.useMemo(
    () => (accountTypeDtos.length ? accountTypeDtos.map((t) => t.acc_type_name) : [...ACCOUNT_TYPES_FALLBACK]),
    [accountTypeDtos]
  );
  const nameToId = React.useMemo(() => {
    const map = new Map<string, number>();
    accountTypeDtos.forEach((t) => map.set(t.acc_type_name, t.acc_type_id));
    return map;
  }, [accountTypeDtos]);

  // dialog fields
  const [dlgType, setDlgType] = React.useState<string>("Account Receivable");
  const [dlgName, setDlgName] = React.useState("");
  const [dlgDesc, setDlgDesc] = React.useState("");
  const [dlgOpeningBalance, setDlgOpeningBalance] = React.useState<number>(0);
  const [dlgStatus, setDlgStatus] = React.useState<StatusOption>("Enabled");

  // helpers
  const toBool = (v: unknown): boolean => {
    if (typeof v === "boolean") return v;
    if (typeof v === "number") return v === 1;
    if (typeof v === "string") return ["1", "true", "enabled", "Enabled"].includes(v);
    return false;
  };

  const mapDtoToAccount = (row: AccountChartDTO): Account => ({
    id: row.acc_id,
    name: row.acc_name,
    typeId: row.acc_type_id,
    type: row.acc_type ?? "",
    active: toBool(row.acc_status),
    openingBalance: Number(row.opening_balance ?? 0),
    description: row.acc_description ?? undefined,
  });

  // fetch account types once
  React.useEffect(() => {
    let ignore = false;

    (async () => {
      try {
        const res = await fetch(`${API_BASE}/api/account-types?active=1`, {
          headers: { Accept: "application/json" },
          cache: "no-store",
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = (await res.json()) as AccountTypeResponse;
        if (!ignore && Array.isArray(json?.data) && json.data.length) {
          setAccountTypeDtos(json.data);
          // ensure default selection is valid
          const names = json.data.map((t) => t.acc_type_name);
          setDlgType((prev) => (names.includes(prev) ? prev : names[0]));
        }
      } catch {
        // keep fallback silently
      }
    })();

    return () => {
      ignore = true;
    };
  }, []);

  // fetch accounts list
  React.useEffect(() => {
    let ignore = false;

    (async () => {
      try {
        const res = await fetch(`${API_BASE}/api/accounts`, {
          headers: { Accept: "application/json" },
          cache: "no-store",
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = (await res.json()) as AccountsListResponse;

        const mapped = (json.data ?? []).map(mapDtoToAccount);
        if (!ignore) setRows(mapped);
      } catch {
        // optionally toast.error here
      }
    })();

    return () => {
      ignore = true;
    };
  }, []);

  /* ------- filtering (Search / Show All) ------- */

  const [q, setQ] = React.useState({ name: "" });
  const filtered = React.useMemo(() => {
    const n = q.name.trim().toLowerCase();
    return rows.filter((e) => !n || e.name.toLowerCase().includes(n));
  }, [rows, q]);

  const doSearch = () => setQ({ name: nameInput });
  const showAll = () => {
    setNameInput("");
    setQ({ name: "" });
  };

  /* ------- selection helpers ------- */

  const allVisibleChecked =
    filtered.length > 0 && filtered.every((row) => !!selected[row.id]);

  const someVisibleChecked =
    filtered.some((row) => !!selected[row.id]) && !allVisibleChecked;

  const toggleAllVisible = (checked: boolean) => {
    setSelected((prev) => {
      const next = { ...prev };
      filtered.forEach((row) => (next[row.id] = checked));
      return next;
    });
  };

  const selectedIds = React.useMemo(
    () => Object.entries(selected).filter(([, v]) => v).map(([k]) => Number(k)),
    [selected]
  );

  /* ------- toolbar actions ------- */

  const openNew = () => {
    setDlgMode("new");
    setDlgId(null);
    setDlgType(accountTypes[0] ?? "Account Receivable");
    setDlgName("");
    setDlgDesc("");
    setDlgOpeningBalance(0);
    setDlgStatus("Enabled");
    setDlgOpen(true);
  };

  const openEdit = () => {
    if (selectedIds.length !== 1) return;
    const id = selectedIds[0];
    const row = rows.find((e) => e.id === id);
    if (!row) return;
    setDlgMode("edit");
    setDlgId(id);
    setDlgType(row.type);
    setDlgName(row.name);
    setDlgDesc(row.description || "");
    setDlgOpeningBalance(row.openingBalance);
    setDlgStatus(row.active ? "Enabled" : "Disabled");
    setDlgOpen(true);
  };

  // CREATE/UPDATE via API
  const saveDialog = async () => {
    const acc_type_id = nameToId.get(dlgType) ?? 0;

    const body = {
      account_id: dlgMode === "new" ? 0 : dlgId,
      acc_name: dlgName.trim(),
      acc_description: dlgDesc.trim() || null,
      acc_type_id,
      acc_status: dlgStatus === "Enabled" ? 1 : 0,
      acc_obalance: Number.isFinite(dlgOpeningBalance) ? dlgOpeningBalance : 0,
      // If you add inputs for these (only needed when type_id==16)
      // percentage: ...,
      // per_to_from: ...,
    };

    if (!body.acc_name || !acc_type_id) return;

    try {
      const res = await fetch(`${API_BASE}/api/accounts/saveupdate`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as SaveUpdateResponse;

      const updated = mapDtoToAccount(json.data);

      setRows((arr) => {
        const idx = arr.findIndex((r) => r.id === updated.id);
        if (idx === -1) return [...arr, updated].sort((a, b) => a.name.localeCompare(b.name));
        const next = [...arr];
        next[idx] = updated;
        return next;
      });

      setDlgOpen(false);
    } catch (e) {
      // optionally toast/error
      console.error(e);
    }
  };

  /* ---------------- Render ---------------- */

  return (
    <DefaultLayout>
      <div className="space-y-4 text-sm">
        <section className={desktopWindowClass}>
          <div className={`flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between ${desktopHeaderClass}`}>
            <div>
              <h1 className="mt-1 text-2xl font-bold text-[#153a58]">Chart of Accounts</h1>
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
              </div>

              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <label className="text-xs font-bold uppercase tracking-[0.12em] text-[#315979]">Search Account</label>
                <Input
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  className="h-8 w-full rounded-sm border-[#7ca1bf] bg-white text-[#234a68] sm:w-[280px]"
                  placeholder="Account Name"
                />
                <Button className={`h-8 ${desktopButtonClass}`} onClick={doSearch}>Search</Button>
                <Button className={`h-8 ${desktopButtonClass}`} onClick={showAll}>Show All</Button>
              </div>
            </div>

            <div className="border-b border-[#c1d4e5] bg-[linear-gradient(180deg,#f7fbfe_0%,#e6f0f8_100%)] px-4 py-2 text-xs font-bold uppercase tracking-[0.14em] text-[#4a6884]">
              Account Directory
            </div>

            <div className="min-h-[460px]">
              <ScrollArea className="h-[460px]">
                <div className="min-w-[1200px]">
                  <table className="w-full border-collapse text-sm">
                    <thead className="sticky top-0 bg-[linear-gradient(180deg,#eef5fb_0%,#d7e6f2_100%)] text-[#21425f]">
                      <tr className="border-b border-[#9eb8cf] [&>th]:px-3 [&>th]:py-2.5 [&>th]:text-left [&>th]:font-bold">
                        <th className="w-10">
                          <input
                            type="checkbox"
                            checked={allVisibleChecked}
                            ref={(el) => {
                              if (el) (el as HTMLInputElement).indeterminate = someVisibleChecked;
                            }}
                            onChange={(e) => {
                              const checked = (e.target as HTMLInputElement).checked;
                              toggleAllVisible(checked);
                            }}
                          />
                        </th>
                        <th className="w-[420px]">Name</th>
                        <th className="w-[240px]">Type</th>
                        <th className="w-[120px]">Status</th>
                        <th className="w-[160px]">Opening Balance</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white">
                      {filtered.map((row) => (
                        <tr key={row.id} className="border-b border-[#d7e4ef] hover:bg-[#eef5fb]">
                          <td className="px-3 py-2.5">
                            <input
                              type="checkbox"
                              checked={!!selected[row.id]}
                              onChange={(e) => {
                                const checked = (e.target as HTMLInputElement).checked;
                                setSelected((s) => ({ ...s, [row.id]: checked }));
                              }}
                            />
                          </td>
                          <td className="px-3 py-2.5 font-semibold text-[#1c4c77]">{row.name}</td>
                          <td className="px-3 py-2.5 text-[#35516b]">{row.type}</td>
                          <td className="px-3 py-2.5 text-[#35516b]">{row.active ? "Enabled" : "Disabled"}</td>
                          <td className="px-3 py-2.5 text-[#4e667d]">{row.openingBalance}</td>
                        </tr>
                      ))}

                      {filtered.length === 0 && (
                        <tr>
                          <td colSpan={5} className="px-3 py-8 text-center">
                            <div className="mx-auto max-w-md rounded-sm border border-[#c7d8e7] bg-[linear-gradient(180deg,#ffffff_0%,#eef5fb_100%)] px-6 py-8 text-[#5c7489] shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]">
                              No accounts found.
                            </div>
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </ScrollArea>
            </div>
          </div>
        </section>

        <Dialog open={dlgOpen} onOpenChange={setDlgOpen}>
          <DialogContent className="max-w-2xl overflow-hidden rounded-sm border border-[#6e94b6] bg-[linear-gradient(180deg,#f7fbfe_0%,#d9e8f4_100%)] p-0 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_10px_30px_rgba(15,54,88,0.22)]">
            <DialogHeader>
              <div className={`px-4 py-3 ${desktopHeaderClass}`}>
                <DialogTitle className="text-lg font-bold text-[#153a58]">
                  {dlgMode === "new" ? "Create New Account" : "Edit Account"}
                </DialogTitle>
              </div>
            </DialogHeader>

            <div className="space-y-4 px-4 py-4">
              <div className="rounded-sm border border-[#aac2d8] bg-[linear-gradient(180deg,#ffffff_0%,#eef5fb_100%)] p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]">
                <div className="space-y-3">
                  <div>
                    <label className="mb-1 block text-sm font-semibold text-[#35516b]">Account Type</label>
                    <SearchableSelect
                      aria-label="Account Type"
                      value={dlgType}
                      onChange={setDlgType}
                      options={accountTypes}
                      placeholder="Select account type"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-sm font-semibold text-[#35516b]">Account Name</label>
                    <Input
                      value={dlgName}
                      onChange={(e) => setDlgName(e.target.value)}
                      className="h-9 rounded-sm border-[#7ca1bf] bg-white"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-sm font-semibold text-[#35516b]">Description</label>
                    <Textarea
                      value={dlgDesc}
                      onChange={(e) => setDlgDesc(e.target.value)}
                      className="min-h-[96px] rounded-sm border-[#7ca1bf] bg-white"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-sm font-semibold text-[#35516b]">Opening Balance</label>
                    <Input
                      type="number"
                      value={String(dlgOpeningBalance)}
                      onChange={(e) => setDlgOpeningBalance(parseFloat(e.target.value) || 0)}
                      className="h-9 rounded-sm border-[#7ca1bf] bg-white"
                      placeholder="0"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-sm font-semibold text-[#35516b]">Account Status</label>
                    <SearchableSelect
                      aria-label="Account Status"
                      value={dlgStatus}
                      onChange={(v) => setDlgStatus(v as StatusOption)}
                      options={[...STATUS_OPTIONS]}
                      placeholder="Select status"
                    />
                  </div>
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
