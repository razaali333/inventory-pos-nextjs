// app/expenses/page.tsx
"use client";

import * as React from "react";
import Link from "next/link";
import { useMemo, useState, useEffect, useCallback } from "react";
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
import { toast } from "sonner";

// Define API_BASE constant
const API_BASE = process.env.NEXT_PUBLIC_API_BASE || "";

const desktopWindowClass =
  "overflow-hidden rounded-sm border border-[#6e94b6] bg-[linear-gradient(180deg,#f8fbfe_0%,#dceaf6_100%)] shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_2px_6px_rgba(15,54,88,0.14)]";

const desktopHeaderClass =
  "border-b border-[#6f94b3] bg-[linear-gradient(180deg,#d8ebfb_0%,#91b6d7_100%)] shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]";

const desktopButtonClass =
  "rounded-sm border border-[#7ca1bf] bg-[linear-gradient(180deg,#fefefe,#d8e6f2)] text-[#234a68] shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] hover:border-[#6489aa] hover:bg-[linear-gradient(180deg,#ffffff,#cddfed)]";

/* ---------------- Types ---------------- */

type SalesRep = {
  id: number;
  salesrep_name: string;
  salesrep_title?: string;
  salesrep_phone?: string;
  salesrep_mobile?: string;
  salesrep_mobile2?: string;
  salesrep_email?: string;
  salesrep_address?: string;
  salesrep_status: boolean | number; // API might return 0/1 or boolean
  salesrep_image?: string;
};

const getErrorMessage = (error: unknown) =>
  error instanceof Error ? error.message : "Unexpected error";

/* ---------------- Page ---------------- */

export default function ManageSalesRepPage(): React.JSX.Element {
  const [reps, setReps] = useState<SalesRep[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [nameInput, setNameInput] = useState("");

  // selection state per id
  const [selected, setSelected] = useState<Record<number, boolean>>({});

  // dialog state
  const [dlgOpen, setDlgOpen] = useState(false);
  const [dlgMode, setDlgMode] = useState<"new" | "edit">("new");
  const [dlgId, setDlgId] = useState<number | null>(null);
  const [dlgName, setDlgName] = useState("");
  const [dlgTitle, setDlgTitle] = useState("");
  const [dlgPhone, setDlgPhone] = useState("");
  const [dlgMobile, setDlgMobile] = useState("");
  const [dlgMobile2, setDlgMobile2] = useState("");
  const [dlgEmail, setDlgEmail] = useState("");
  const [dlgAddress, setDlgAddress] = useState("");
  const [dlgActive, setDlgActive] = useState(true);

  /* ------- Fetch sales reps from API ------- */
  const fetchSalesReps = useCallback(async (searchName?: string) => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (searchName) {
        params.append('name', searchName);
      }
      
      const res = await fetch(`${API_BASE}/sales-reps${params.toString() ? '?' + params.toString() : ''}`, {
        cache: "no-store"
      });
      
      if (!res.ok) {
        throw new Error(`Failed to load sales reps (${res.status})`);
      }
      
      const response = await res.json();
      const data = response.data || response;
      
      // Map the data to ensure status is boolean
      const mappedReps = (Array.isArray(data) ? data : []).map((rep: SalesRep) => ({
        ...rep,
        salesrep_status: Boolean(rep.salesrep_status)
      }));
      
      setReps(mappedReps);
    } catch (e: unknown) {
      toast.error(getErrorMessage(e) || "Failed to load sales reps");
      console.error("Error fetching sales reps:", e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSalesReps();
  }, [fetchSalesReps]);

  /* ------- filtering (Search / Show All) ------- */
  const [q, setQ] = useState({ name: "" });
  const filtered = useMemo(() => {
    const n = q.name.trim().toLowerCase();
    return reps.filter((e) => !n || e.salesrep_name.toLowerCase().includes(n));
  }, [reps, q]);

  const doSearch = () => {
    setQ({ name: nameInput });
    fetchSalesReps(nameInput); // Search from API
  };
  
  const showAll = () => {
    setNameInput("");
    setQ({ name: "" });
    fetchSalesReps(); // Fetch all from API
  };

  /* ------- selection helpers (with safe checkbox reads) ------- */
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

  const selectedIds = useMemo(
    () => Object.entries(selected).filter(([, v]) => v).map(([k]) => Number(k)),
    [selected]
  );

  /* ------- toolbar actions ------- */
  const openNew = () => {
    setDlgMode("new");
    setDlgId(null);
    setDlgName("");
    setDlgTitle("");
    setDlgPhone("");
    setDlgMobile("");
    setDlgMobile2("");
    setDlgEmail("");
    setDlgAddress("");
    setDlgActive(true);
    setDlgOpen(true);
  };

  const openEdit = async () => {
    if (selectedIds.length !== 1) return;
    const id = selectedIds[0];
    
    try {
      // Fetch fresh data from API
      const res = await fetch(`${API_BASE}/sales-reps/${id}`);
      if (!res.ok) throw new Error("Failed to fetch sales rep");
      
      const response = await res.json();
      const row = response.data || response;
      
      setDlgMode("edit");
      setDlgId(id);
      setDlgName(row.salesrep_name || "");
      setDlgTitle(row.salesrep_title || "");
      setDlgPhone(row.salesrep_phone || "");
      setDlgMobile(row.salesrep_mobile || "");
      setDlgMobile2(row.salesrep_mobile2 || "");
      setDlgEmail(row.salesrep_email || "");
      setDlgAddress(row.salesrep_address || "");
      setDlgActive(Boolean(row.salesrep_status));
      setDlgOpen(true);
    } catch (e: unknown) {
      toast.error(getErrorMessage(e) || "Failed to fetch sales rep details");
    }
  };

  const saveDialog = async () => {
    setSaving(true);
    try {
      const payload = {
        salesrep_name: dlgName.trim(),
        salesrep_title: dlgTitle.trim() || null,
        salesrep_phone: dlgPhone.trim() || null,
        salesrep_mobile: dlgMobile.trim() || null,
        salesrep_mobile2: dlgMobile2.trim() || null,
        salesrep_email: dlgEmail.trim() || null,
        salesrep_address: dlgAddress.trim() || null,
        salesrep_status: dlgActive ? 1 : 0,
      };

      if (dlgMode === "new") {
        // Create new sales rep
        const res = await fetch(`${API_BASE}/sales-reps`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err?.message || `Save failed (${res.status})`);
        }
        
        const response = await res.json();
        toast.success(response.message || "Sales rep created successfully");
        
      } else if (dlgMode === "edit" && dlgId != null) {
        // Update existing sales rep
        const res = await fetch(`${API_BASE}/sales-reps/${dlgId}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err?.message || `Update failed (${res.status})`);
        }
        
        const response = await res.json();
        toast.success(response.message || "Sales rep updated successfully");
      }
      
      setDlgOpen(false);
      fetchSalesReps(); // Refresh the list
      setSelected({}); // Clear selection
      
    } catch (e: unknown) {
      toast.error(getErrorMessage(e) || "Save failed");
    } finally {
      setSaving(false);
    }
  };

  const deactivateSelected = async () => {
    if (!selectedIds.length) return;
    
    try {
      const res = await fetch(`${API_BASE}/sales-reps/bulk-deactivate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: selectedIds }),
      });
      
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.message || `Deactivate failed (${res.status})`);
      }
      
      const response = await res.json();
      toast.success(response.message || "Sales reps deactivated successfully");
      
      fetchSalesReps(); // Refresh the list
      setSelected({}); // Clear selection
      
    } catch (e: unknown) {
      toast.error(getErrorMessage(e) || "Deactivate failed");
    }
  };

  /* ---------------- Render ---------------- */
  return (
    <DefaultLayout>
      <div className="space-y-4 text-sm">
        <section className={desktopWindowClass}>
          <div className={`flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between ${desktopHeaderClass}`}>
            <div>
              <h1 className="mt-1 text-2xl font-bold text-[#153a58]">Sales Representatives</h1>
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
                  onClick={deactivateSelected}
                  disabled={selectedIds.length === 0}
                  className={desktopButtonClass}
                >
                  <Ban className="mr-2 h-4 w-4" />
                  Deactivate
                </Button>
              </div>

              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <label className="text-xs font-bold uppercase tracking-[0.12em] text-[#315979]">
                  Search Sales Rep
                </label>
                <Input
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  className="h-8 w-full rounded-sm border-[#7ca1bf] bg-white text-[#234a68] sm:w-[280px]"
                  placeholder="Sales Rep Name"
                  onKeyDown={(e) => e.key === "Enter" && doSearch()}
                />
                <Button className={`h-8 ${desktopButtonClass}`} onClick={doSearch} disabled={loading}>
                  Search
                </Button>
                <Button className={`h-8 ${desktopButtonClass}`} onClick={showAll} disabled={loading}>
                  Show All
                </Button>
              </div>
            </div>

            <div className="border-b border-[#c1d4e5] bg-[linear-gradient(180deg,#f7fbfe_0%,#e6f0f8_100%)] px-4 py-2 text-xs font-bold uppercase tracking-[0.14em] text-[#4a6884]">
              Sales Rep Directory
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
                              if (el) el.indeterminate = someVisibleChecked;
                            }}
                            onChange={(e) => {
                              const checked = (e.target as HTMLInputElement).checked;
                              toggleAllVisible(checked);
                            }}
                          />
                        </th>
                        <th className="w-[200px]">Name</th>
                        <th className="w-[120px]">Title</th>
                        <th className="w-[120px]">Phone</th>
                        <th className="w-[120px]">Mobile</th>
                        <th className="w-[160px]">Email</th>
                        <th>Address</th>
                        <th className="w-[80px]">Active</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white">
                      {loading ? (
                        <tr>
                          <td colSpan={8} className="px-3 py-8 text-center text-[#5c7489]">
                            Loading sales reps...
                          </td>
                        </tr>
                      ) : filtered.length === 0 ? (
                        <tr>
                          <td colSpan={8} className="px-3 py-8 text-center">
                            <div className="mx-auto max-w-md rounded-sm border border-[#c7d8e7] bg-[linear-gradient(180deg,#ffffff_0%,#eef5fb_100%)] px-6 py-8 text-[#5c7489] shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]">
                              No sales reps found.
                            </div>
                          </td>
                        </tr>
                      ) : (
                        filtered.map((row) => (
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
                            <td className="px-3 py-2.5 font-semibold text-[#1c4c77]">{row.salesrep_name}</td>
                            <td className="px-3 py-2.5 text-[#35516b]">{row.salesrep_title || "-"}</td>
                            <td className="px-3 py-2.5 text-[#35516b]">{row.salesrep_phone || "-"}</td>
                            <td className="px-3 py-2.5 text-[#35516b]">{row.salesrep_mobile || "-"}</td>
                            <td className="truncate px-3 py-2.5 text-[#4e667d]">{row.salesrep_email || "-"}</td>
                            <td className="truncate px-3 py-2.5 text-[#4e667d]">{row.salesrep_address || "-"}</td>
                            <td className="px-3 py-2.5 text-[#35516b]">{row.salesrep_status ? "Yes" : "No"}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </ScrollArea>
            </div>
          </div>
        </section>

        <Dialog open={dlgOpen} onOpenChange={setDlgOpen}>
          <DialogContent className="max-w-3xl overflow-hidden rounded-sm border border-[#6e94b6] bg-[linear-gradient(180deg,#f7fbfe_0%,#d9e8f4_100%)] p-0 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_10px_30px_rgba(15,54,88,0.22)]">
            <DialogHeader>
              <div className={`px-4 py-3 ${desktopHeaderClass}`}>
                <DialogTitle className="text-lg font-bold text-[#153a58]">
                  {dlgMode === "new" ? "New Sales Rep" : "Edit Sales Rep"}
                </DialogTitle>
              </div>
            </DialogHeader>

            <div className="space-y-4 px-4 py-4">
              <div className="rounded-sm border border-[#aac2d8] bg-[linear-gradient(180deg,#ffffff_0%,#eef5fb_100%)] p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-sm font-semibold text-[#35516b]">Name *</label>
                    <Input
                      value={dlgName}
                      onChange={(e) => setDlgName(e.target.value)}
                      className="h-9 rounded-sm border-[#7ca1bf] bg-white"
                      placeholder="e.g. John Doe"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-semibold text-[#35516b]">Title</label>
                    <Input
                      value={dlgTitle}
                      onChange={(e) => setDlgTitle(e.target.value)}
                      className="h-9 rounded-sm border-[#7ca1bf] bg-white"
                      placeholder="e.g. Sales Manager"
                    />
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-sm font-semibold text-[#35516b]">Phone</label>
                    <Input
                      value={dlgPhone}
                      onChange={(e) => setDlgPhone(e.target.value)}
                      className="h-9 rounded-sm border-[#7ca1bf] bg-white"
                      placeholder="e.g. 09-1234567"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-semibold text-[#35516b]">Mobile</label>
                    <Input
                      value={dlgMobile}
                      onChange={(e) => setDlgMobile(e.target.value)}
                      className="h-9 rounded-sm border-[#7ca1bf] bg-white"
                      placeholder="e.g. 050-123-4567"
                    />
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-sm font-semibold text-[#35516b]">Mobile 2</label>
                    <Input
                      value={dlgMobile2}
                      onChange={(e) => setDlgMobile2(e.target.value)}
                      className="h-9 rounded-sm border-[#7ca1bf] bg-white"
                      placeholder="e.g. 055-987-6543"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-semibold text-[#35516b]">Email</label>
                    <Input
                      type="email"
                      value={dlgEmail}
                      onChange={(e) => setDlgEmail(e.target.value)}
                      className="h-9 rounded-sm border-[#7ca1bf] bg-white"
                      placeholder="e.g. john@example.com"
                    />
                  </div>
                </div>

                <div className="mt-3">
                  <label className="mb-1 block text-sm font-semibold text-[#35516b]">Address</label>
                  <Input
                    value={dlgAddress}
                    onChange={(e) => setDlgAddress(e.target.value)}
                    className="h-9 rounded-sm border-[#7ca1bf] bg-white"
                    placeholder="e.g. Al Muntazah, Fujairah"
                  />
                </div>

                <label className="mt-4 flex items-center gap-2 text-sm font-semibold text-[#35516b]">
                  <input
                    type="checkbox"
                    checked={dlgActive}
                    onChange={(e) => setDlgActive((e.target as HTMLInputElement).checked)}
                  />
                  Active
                </label>
              </div>
            </div>

            <DialogFooter className="border-t border-[#b8ccdd] bg-[linear-gradient(180deg,#eaf2f8_0%,#d7e6f2_100%)] px-4 py-3">
              <Button
                onClick={saveDialog}
                disabled={!dlgName.trim() || saving}
                className={desktopButtonClass}
              >
                {saving ? "Saving..." : "Save"}
              </Button>
              <Button onClick={() => setDlgOpen(false)} disabled={saving} className={desktopButtonClass}>
                Cancel
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </DefaultLayout>
  );
}
