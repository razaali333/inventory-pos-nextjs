"use client";

import * as React from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import DOMPurify from "isomorphic-dompurify";

// shadcn/ui
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuLabel,
} from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import { Toaster } from "@/components/ui/sonner";
import { toast } from "sonner";

// Icons
import {
  Bell, Menu, Search, LogOut, Users, BookOpen,
  Bold as IconBold, Italic as IconItalic, Underline as IconUnderline,
  List as IconList, ListOrdered, AlignLeft, AlignCenter, AlignRight, AlignJustify,
  Languages, Loader2
} from "lucide-react";

/* -----------------------------------------
   Types
------------------------------------------ */

interface ApiResponse<T> {
  success?: boolean;
  data?: T;
  message?: string;
  errors?: Record<string, string[]>;
}

interface UnitResponse {
  id: number;
  name: string;
  created_at?: string;
  updated_at?: string;
}

type NavItem = {
  label: string;
  href: string;
  iconSrc: string;
  danger?: boolean;
};

type DialogType = 'settings' | 'addUser' | 'units' | 'terms' | null;

/* -----------------------------------------
   Constants
------------------------------------------ */

const NAV_ITEMS: NavItem[] = [
  { label: "Home",         href: "/",             iconSrc: "/images/legacy-icons/home.png" },
  { label: "Point of Sale",href: "/pos",          iconSrc: "/images/legacy-icons/pos.png" },
  { label: "Dashboard",    href: "/dashboard",    iconSrc: "/images/legacy-icons/dashboard.png" },
  { label: "Reports",      href: "/reports",      iconSrc: "/images/legacy-icons/report.png" },
  { label: "Price Level",  href: "/price-level",  iconSrc: "/images/legacy-icons/price-level.png" },
  { label: "Settings",     href: "/settings",     iconSrc: "/images/legacy-icons/settings.png" },
  { label: "Sales Reps",   href: "/sales-reps",   iconSrc: "/images/legacy-icons/sales-representative.png" },
  { label: "Account",      href: "/account",      iconSrc: "/images/legacy-icons/accountant.png" },
  { label: "Journal",      href: "/journal",      iconSrc: "/images/legacy-icons/journal.png" },
  { label: "Register",     href: "/register",     iconSrc: "/images/legacy-icons/register.png" },
  { label: "Send SMS",     href: "/sms",          iconSrc: "/images/legacy-icons/sms.png" },
  { label: "Exit",         href: "/logout",       iconSrc: "/images/legacy-icons/exit.png", danger: true },
];

const SIDEBAR_PANEL_CLASS =
  "rounded-sm border border-white/18 bg-[linear-gradient(180deg,rgba(255,255,255,0.16),rgba(255,255,255,0.05))] shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_1px_2px_rgba(0,0,0,0.22)] backdrop-blur-[1px]";

const DESKTOP_WINDOW_CLASS =
  "overflow-hidden rounded-sm border border-[#6e94b6] bg-[linear-gradient(180deg,#f7fbfe_0%,#d9e8f4_100%)] shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_10px_30px_rgba(15,54,88,0.22)]";

const DESKTOP_HEADER_CLASS =
  "border-b border-[#6f94b3] bg-[linear-gradient(180deg,#d8ebfb_0%,#91b6d7_100%)] shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]";

const DESKTOP_PANEL_CLASS =
  "rounded-sm border border-[#aac2d8] bg-[linear-gradient(180deg,#ffffff_0%,#eef5fb_100%)] shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]";

const DESKTOP_BUTTON_CLASS =
  "rounded-sm border border-[#7ca1bf] bg-[linear-gradient(180deg,#fefefe,#d8e6f2)] text-[#234a68] shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] hover:border-[#6489aa] hover:bg-[linear-gradient(180deg,#ffffff,#cddfed)]";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE || "http://localhost:8000/api";
const REQUEST_TIMEOUT = 10000; // 10 seconds

/* -----------------------------------------
   Helpers
------------------------------------------ */

type UnknownRecord = Record<string, unknown>;

function asRecord(value: unknown): UnknownRecord | null {
  return value && typeof value === "object" ? (value as UnknownRecord) : null;
}

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

function normalizeUnit(u: unknown): UnitResponse | null {
  const unit = asRecord(u);
  if (!unit || unit.id == null || unit.name == null) return null;
  return { 
    id: Number(unit.id), 
    name: String(unit.name),
    created_at: typeof unit.created_at === "string" ? unit.created_at : undefined,
    updated_at: typeof unit.updated_at === "string" ? unit.updated_at : undefined,
  };
}

function extractUnits(payload: unknown): UnitResponse[] {
  let raw: unknown[] = [];
  const root = asRecord(payload);
  const data = asRecord(root?.data);
  if (Array.isArray(payload)) raw = payload;
  else if (Array.isArray(root?.data)) raw = root.data as unknown[];
  else if (Array.isArray(root?.units)) raw = root.units as unknown[];
  else if (Array.isArray(data?.data)) raw = data.data as unknown[];
  else if (Array.isArray(data?.items)) raw = data.items as unknown[];

  return raw
    .map(normalizeUnit)
    .filter((x): x is UnitResponse => Boolean(x));
}

function extractUnit(payload: unknown): UnitResponse | null {
  const root = asRecord(payload);
  const candidates: unknown[] = [root?.data, root?.unit, payload];
  for (const c of candidates) {
    const n = normalizeUnit(c);
    if (n) return n;
  }
  return null;
}

async function fetchWithTimeout(url: string, options: RequestInit = {}): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT);
  
  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
    });
    clearTimeout(timeoutId);
    return response;
  } catch (error) {
    clearTimeout(timeoutId);
    throw error;
  }
}

/* -----------------------------------------
   Add/Update User dialog
------------------------------------------ */

const AddUserDialog = React.memo(function AddUserDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const [userName, setUserName] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [status, setStatus] = React.useState<"Enabled" | "Disabled">("Enabled");
  const [userType, setUserType] = React.useState<"system" | "pos">("system");
  const [rights, setRights] = React.useState<"none" | "full" | "selective" | "customer">("none");

  const inputRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [open]);

  const save = () => {
    if (!userName.trim()) {
      toast.error("Username is required");
      return;
    }
    if (!password.trim()) {
      toast.error("Password is required");
      return;
    }
    console.log({ userName, password, status, userType, rights });
    toast.success("User saved successfully");
    onOpenChange(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && e.ctrlKey) {
      save();
    }
  };

  const groupTitle = (title: string) => (
    <div className="border-b border-[#c1d4e5] px-3 py-2 text-[11px] font-bold uppercase tracking-[0.14em] text-[#315979]">{title}</div>
  );
  const groupBox = (children: React.ReactNode) => <div className={DESKTOP_PANEL_CLASS}>{children}</div>;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent 
        className={`w-[95vw] sm:w-[calc(100vw-1rem)] sm:max-w-5xl max-h-[85svh] sm:max-h-[90svh] overflow-y-auto p-0 ${DESKTOP_WINDOW_CLASS}`}
        onKeyDown={handleKeyDown}
      >
        <DialogHeader className={`px-4 py-3 ${DESKTOP_HEADER_CLASS}`}>
          <DialogTitle className="text-base font-bold text-[#153a58]">Add/Update User</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 p-4">
          {groupBox(
            <>
              {groupTitle("User Details")}
              <div className="grid grid-cols-1 items-center gap-x-3 gap-y-2 px-3 py-3 md:grid-cols-[120px_1fr]">
                <Label htmlFor="username" className="text-sm font-semibold text-[#35516b]">User name:</Label>
                <Input 
                  id="username"
                  ref={inputRef}
                  value={userName} 
                  onChange={(e) => setUserName(e.target.value)} 
                  placeholder="Enter user name"
                  className="rounded-sm border-[#7ca1bf] bg-white"
                  aria-required="true"
                />
                <Label htmlFor="password" className="text-sm font-semibold text-[#35516b]">Password:</Label>
                <Input 
                  id="password"
                  value={password} 
                  type="password" 
                  onChange={(e) => setPassword(e.target.value)}
                  className="rounded-sm border-[#7ca1bf] bg-white"
                  aria-required="true"
                />
                <Label htmlFor="status" className="text-sm font-semibold text-[#35516b]">Status:</Label>
                <Select value={status} onValueChange={(v: "Enabled" | "Disabled") => setStatus(v)}>
                  <SelectTrigger id="status" className="w-full rounded-sm border-[#7ca1bf] bg-white sm:w-40">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Enabled">Enabled</SelectItem>
                    <SelectItem value="Disabled">Disabled</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </>
          )}

          {groupBox(
            <>
              {groupTitle("User Type")}
              <div className="px-3 py-3">
                <div className="flex flex-wrap items-center gap-4 sm:gap-6">
                  <label className="inline-flex cursor-pointer items-center gap-2 text-[#35516b]">
                    <input 
                      type="radio" 
                      name="usertype" 
                      checked={userType === "system"} 
                      onChange={() => setUserType("system")}
                      className="cursor-pointer"
                    />
                    <span>System User</span>
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-2 text-[#35516b]">
                    <input 
                      type="radio" 
                      name="usertype" 
                      checked={userType === "pos"} 
                      onChange={() => setUserType("pos")}
                      className="cursor-pointer"
                    />
                    <span>POS User</span>
                  </label>
                </div>
              </div>
            </>
          )}

          {groupBox(
            <>
              {groupTitle("User Rights")}
              <div className="px-3 py-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2 lg:flex lg:items-center lg:gap-8">
                  <label className="inline-flex cursor-pointer items-center gap-2 text-[#35516b]">
                    <input 
                      type="radio" 
                      name="rights" 
                      checked={rights === "none"} 
                      onChange={() => setRights("none")}
                      className="cursor-pointer"
                    />
                    <span>No Access</span>
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-2 text-[#35516b]">
                    <input 
                      type="radio" 
                      name="rights" 
                      checked={rights === "full"} 
                      onChange={() => setRights("full")}
                      className="cursor-pointer"
                    />
                    <span>Full Access</span>
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-2 text-[#35516b]">
                    <input 
                      type="radio" 
                      name="rights" 
                      checked={rights === "selective"} 
                      onChange={() => setRights("selective")}
                      className="cursor-pointer"
                    />
                    <span>Selective Access</span>
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-2 text-[#35516b]">
                    <input 
                      type="radio" 
                      name="rights" 
                      checked={rights === "customer"} 
                      onChange={() => setRights("customer")}
                      className="cursor-pointer"
                    />
                    <span>Customer Access</span>
                  </label>
                </div>
              </div>
            </>
          )}
        </div>

        <DialogFooter className={`flex-col-reverse gap-2 border-t px-4 py-3 sm:flex-row ${DESKTOP_HEADER_CLASS}`}>
          <DialogClose asChild>
            <Button className={DESKTOP_BUTTON_CLASS}>Cancel (ESC)</Button>
          </DialogClose>
          <Button onClick={save} className={DESKTOP_BUTTON_CLASS}>Save (Ctrl+Enter)</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
});

/* -----------------------------------------
   Units manager dialog
------------------------------------------ */

const UnitsManagerDialog = React.memo(function UnitsManagerDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const [units, setUnits] = React.useState<UnitResponse[]>([]);
  const [selected, setSelected] = React.useState<Set<number>>(new Set());
  const [editOpen, setEditOpen] = React.useState(false);
  const [editValue, setEditValue] = React.useState("");
  const [editId, setEditId] = React.useState<number | null>(null);
  const [mode, setMode] = React.useState<"add" | "edit">("add");
  const [isLoading, setIsLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const loadUnits = React.useCallback(async (signal?: AbortSignal) => {
    setIsLoading(true);
    setError(null);

    try {
      const res = await fetch(`${API_BASE}/get-units`, { signal });

      if (!res.ok) {
        const errorBody = await res.json().catch(() => ({}));
        throw new Error(errorBody?.message || `HTTP ${res.status}: ${res.statusText}`);
      }

      const json: ApiResponse<UnitResponse[]> = await res.json();
      const parsed = extractUnits(json);

      setUnits(parsed);
      setSelected((prev) => {
        const validIds = new Set(parsed.map((u) => u.id));
        return new Set(Array.from(prev).filter((id) => validIds.has(id)));
      });
    } catch (err: unknown) {
      if (err instanceof Error && err.name === "AbortError") return;

      const msg = getErrorMessage(err, "Failed to load units. Please try again.");
      setError(msg);
      toast.error(msg);
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    if (!open) return;

    const controller = new AbortController();

    loadUnits(controller.signal);

    return () => controller.abort();
  }, [open, loadUnits]);

  const allChecked = units.length > 0 && selected.size === units.length;

  const toggleAll = (check: boolean) => {
    setSelected(check ? new Set(units.map((u) => u.id)) : new Set());
  };

  const toggleOne = (id: number, check: boolean) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (check) next.add(id);
      else next.delete(id);
      return next;
    });
  };

  const openAdd = () => {
    setMode("add");
    setEditValue("");
    setEditId(null);
    setError(null);
    setEditOpen(true);
  };

  const openEdit = () => {
    if (selected.size !== 1) {
      toast.error("Please select exactly one unit to edit");
      return;
    }
    const id = Array.from(selected)[0];
    const unit = units.find((u) => u.id === id);
    if (unit) {
      setMode("edit");
      setEditValue(unit.name);
      setEditId(unit.id);
      setError(null);
      setEditOpen(true);
    }
  };

  const saveUnit = async () => {
    const v = editValue.trim();
    if (!v) {
      toast.error("Unit name cannot be empty.");
      return;
    }

    setIsLoading(true);
    try {
      if (mode === "add") {
        const res = await fetchWithTimeout(`${API_BASE}/units`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: v }),
        });
        
        if (!res.ok) {
          let errText = "Failed to add unit";
          try {
            const ejson = await res.json();
            errText = ejson?.errors?.name?.[0] || ejson?.message || errText;
          } catch {}
          throw new Error(errText);
        }
        
        const payload: ApiResponse<UnitResponse> = await res.json();
        const created = extractUnit(payload) ?? {
          id: Date.now(),
          name: v,
        };

        setUnits((prev) => {
          const withoutDuplicateName = prev.filter(
            (unit) => unit.name.toLowerCase() !== created.name.toLowerCase()
          );
          return [...withoutDuplicateName, created];
        });
        setSelected(new Set(created.id ? [created.id] : []));
        setError(null);
        await loadUnits();
        toast.success("Unit added successfully.");
      } else if (editId !== null) {
        const res = await fetchWithTimeout(`${API_BASE}/units/${editId}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: v }),
        });
        
        if (!res.ok) {
          let errText = "Failed to update unit";
          try {
            const ejson = await res.json();
            errText = ejson?.errors?.name?.[0] || ejson?.message || errText;
          } catch {}
          throw new Error(errText);
        }
        
        const payload: ApiResponse<UnitResponse> = await res.json();
        const updated = extractUnit(payload) ?? { id: editId, name: v };
        
        setUnits((prev) => prev.map((u) => (u.id === editId ? updated : u)));
        setSelected(new Set([updated.id]));
        setError(null);
        await loadUnits();
        toast.success("Unit updated successfully.");
      }
      setEditValue("");
      setEditId(null);
      setEditOpen(false);
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "An error occurred. Please try again."));
    } finally {
      setIsLoading(false);
    }
  };

  const deleteSelected = async () => {
    if (selected.size === 0) {
      toast.error("Please select at least one unit to delete");
      return;
    }

    const confirmed = window.confirm(`Are you sure you want to delete ${selected.size} unit(s)?`);
    if (!confirmed) return;

    setIsLoading(true);
    try {
      const ids = Array.from(selected);
      const deletedIds: number[] = [];
      
      for (const id of ids) {
        const res = await fetchWithTimeout(`${API_BASE}/units/${id}`, { 
          method: "DELETE" 
        });
        
        if (!res.ok && res.status !== 204) {
          throw new Error(`Failed to delete unit with ID ${id}`);
        }
        deletedIds.push(id);
      }
      
      setUnits((prev) => prev.filter((u) => !deletedIds.includes(u.id)));
      setSelected(new Set());
      toast.success(`${deletedIds.length} unit(s) deleted successfully.`);
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "Failed to delete some units. Please try again."));
    } finally {
      setIsLoading(false);
    }
  };

  const SkeletonLoader = () => (
    <div className="space-y-2 p-2">
      {[...Array(5)].map((_, i) => (
        <div key={i} className="h-10 bg-gray-100 animate-pulse rounded" />
      ))}
    </div>
  );

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className={`w-[95vw] sm:w-[calc(100vw-1rem)] sm:max-w-3xl max-h-[85svh] sm:max-h-[90svh] overflow-y-auto p-0 ${DESKTOP_WINDOW_CLASS}`}>
          <DialogHeader className={`px-4 py-3 ${DESKTOP_HEADER_CLASS}`}>
            <DialogTitle className="text-base font-bold text-[#153a58]">Add/Update Units of measurements</DialogTitle>
          </DialogHeader>

          <div className="p-4">
            <h3 className="mb-3 text-lg font-bold text-[#153a58]">Units of Measurement</h3>

            {error && (
              <div className="mb-3 p-3 text-sm text-red-600 bg-red-50 rounded border border-red-200">
                {error}
              </div>
            )}

            <div className="mb-3 flex flex-wrap items-center gap-2">
              <Button size="sm" onClick={openAdd} disabled={isLoading} className={DESKTOP_BUTTON_CLASS}>
                Add Unit
              </Button>
              <Button 
                size="sm" 
                onClick={openEdit} 
                disabled={selected.size !== 1 || isLoading}
                className={DESKTOP_BUTTON_CLASS}
              >
                Edit Unit
              </Button>
              <Button 
                size="sm" 
                onClick={deleteSelected} 
                disabled={selected.size === 0 || isLoading}
                className={DESKTOP_BUTTON_CLASS}
              >
                Delete ({selected.size})
              </Button>
            </div>

            <div className={`${DESKTOP_PANEL_CLASS} overflow-hidden`}>
              <div className="grid grid-cols-[48px_1fr] items-center border-b border-[#c1d4e5] bg-[linear-gradient(180deg,#eef5fb_0%,#d7e6f2_100%)] px-2 py-2 text-sm font-bold text-[#21425f]">
                <div className="pl-2">
                  <Checkbox
                    checked={allChecked}
                    onCheckedChange={(v) => toggleAll(!!v)}
                    aria-label="Select all units"
                    disabled={isLoading || units.length === 0}
                  />
                </div>
                <div>Name</div>
              </div>

              <div className="max-h-[340px] overflow-auto">
                {isLoading ? (
                  <SkeletonLoader />
                ) : units.length === 0 ? (
                  <div className="px-3 py-10 text-center text-sm text-muted-foreground">
                    No units found. Click Add Unit to create one.
                  </div>
                ) : (
                  units.map((u) => (
                    <div 
                      key={u.id} 
                      className="grid grid-cols-[48px_1fr] items-center border-b border-[#d7e4ef] px-2 py-2 last:border-b-0 hover:bg-[#eef5fb]"
                    >
                      <div className="pl-2">
                        <Checkbox
                          checked={selected.has(u.id)}
                          onCheckedChange={(v) => toggleOne(u.id, !!v)}
                          aria-label={`Select ${u.name}`}
                          disabled={isLoading}
                        />
                      </div>
                      <div className="text-sm text-[#1c4c77]">{u.name}</div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          <DialogFooter className={`border-t px-4 py-3 ${DESKTOP_HEADER_CLASS}`}>
            <DialogClose asChild>
              <Button className={DESKTOP_BUTTON_CLASS} disabled={isLoading}>Close</Button>
            </DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add/Edit unit sub-dialog */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className={`w-[95vw] sm:w-[calc(100vw-1rem)] sm:max-w-md p-0 ${DESKTOP_WINDOW_CLASS}`}>
          <DialogHeader className={`px-4 py-3 ${DESKTOP_HEADER_CLASS}`}>
            <DialogTitle className="text-base font-bold text-[#153a58]">{mode === "add" ? "Add Unit" : "Edit Unit"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-2 p-4">
            <Label htmlFor="uom" className="font-semibold text-[#35516b]">Name</Label>
            <Input
              id="uom"
              placeholder="e.g. ea, pack, box"
              value={editValue}
              onChange={(e) => setEditValue(e.target.value)}
              disabled={isLoading}
              className="rounded-sm border-[#7ca1bf] bg-white"
              onKeyDown={(e) => {
                if (e.key === 'Enter') saveUnit();
              }}
              autoFocus
            />
          </div>
          <DialogFooter className={`flex flex-col-reverse gap-2 border-t px-4 py-3 sm:flex-row ${DESKTOP_HEADER_CLASS}`}>
            <DialogClose asChild>
              <Button className={DESKTOP_BUTTON_CLASS} disabled={isLoading}>Cancel</Button>
            </DialogClose>
            <Button onClick={saveUnit} disabled={isLoading} className={DESKTOP_BUTTON_CLASS}>
              {isLoading ? "Saving..." : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
});

/* -----------------------------------------
   Terms & Conditions dialog
------------------------------------------ */

const TermsConditionsDialog = React.memo(function TermsConditionsDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const editorRef = React.useRef<HTMLDivElement>(null);
  const [isRTL, setIsRTL] = React.useState(true);

  React.useEffect(() => {
    if (!open) return;
    
    const saved = typeof window !== "undefined" ? localStorage.getItem("aursoft_terms") : null;
    if (editorRef.current) {
      editorRef.current.innerHTML =
        saved ?? "گاہک کو مطلع کیا جاتا ہے کہ نیا بل بنانے سے پہلے سابقہ بقایاجات ادا کرنا ضروری ہے";
      editorRef.current.dir = isRTL ? "rtl" : "ltr";
      setTimeout(() => editorRef.current?.focus(), 100);
    }
  }, [open, isRTL]);

  const exec = (cmd: string) => {
    try {
      if (typeof document !== 'undefined' && document.queryCommandSupported?.(cmd)) {
        document.execCommand(cmd, false);
      } else {
        toast.warning("This formatting option is not supported in your browser");
      }
      editorRef.current?.focus();
    } catch (err) {
      console.error('Editor command failed:', err);
      toast.error("Failed to apply formatting");
    }
  };

  const save = () => {
    const html = editorRef.current?.innerHTML ?? "";
    
    // Sanitize HTML before saving
    const sanitized = DOMPurify.sanitize(html, {
      ALLOWED_TAGS: ['b', 'i', 'u', 'ul', 'ol', 'li', 'p', 'br', 'strong', 'em', 'div'],
      ALLOWED_ATTR: ['style', 'dir', 'class']
    });
    
    localStorage.setItem("aursoft_terms", sanitized);
    toast.success("Terms & conditions saved successfully");
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={`w-[95vw] sm:w-[calc(100vw-1rem)] sm:max-w-3xl max-h-[85svh] sm:max-h-[92svh] overflow-y-auto p-0 ${DESKTOP_WINDOW_CLASS}`}>
        <DialogHeader className={`px-4 py-3 ${DESKTOP_HEADER_CLASS}`}>
          <DialogTitle className="text-base font-bold text-[#153a58]">Update Terms &amp; Conditions</DialogTitle>
        </DialogHeader>

        {/* Toolbar */}
        <div className="px-4 pt-4">
          <div className={`${DESKTOP_PANEL_CLASS} flex flex-wrap items-center gap-1 p-1.5`}>
            <Button 
              variant="ghost" 
              size="icon" 
              className={`h-8 w-8 ${DESKTOP_BUTTON_CLASS}`} 
              onClick={() => exec("bold")} 
              title="Bold"
              aria-label="Bold"
            >
              <IconBold className="h-4 w-4" />
            </Button>
            <Button 
              variant="ghost" 
              size="icon" 
              className={`h-8 w-8 ${DESKTOP_BUTTON_CLASS}`} 
              onClick={() => exec("italic")} 
              title="Italic"
              aria-label="Italic"
            >
              <IconItalic className="h-4 w-4" />
            </Button>
            <Button 
              variant="ghost" 
              size="icon" 
              className={`h-8 w-8 ${DESKTOP_BUTTON_CLASS}`} 
              onClick={() => exec("underline")} 
              title="Underline"
              aria-label="Underline"
            >
              <IconUnderline className="h-4 w-4" />
            </Button>

            <Separator orientation="vertical" className="mx-1 h-6" />

            <Button 
              variant="ghost" 
              size="icon" 
              className={`h-8 w-8 ${DESKTOP_BUTTON_CLASS}`} 
              onClick={() => exec("insertUnorderedList")} 
              title="Bulleted list"
              aria-label="Bulleted list"
            >
              <IconList className="h-4 w-4" />
            </Button>
            <Button 
              variant="ghost" 
              size="icon" 
              className={`h-8 w-8 ${DESKTOP_BUTTON_CLASS}`} 
              onClick={() => exec("insertOrderedList")} 
              title="Numbered list"
              aria-label="Numbered list"
            >
              <ListOrdered className="h-4 w-4" />
            </Button>

            <Separator orientation="vertical" className="mx-1 h-6" />

            <Button 
              variant="ghost" 
              size="icon" 
              className={`h-8 w-8 ${DESKTOP_BUTTON_CLASS}`} 
              onClick={() => exec("justifyLeft")} 
              title="Align left"
              aria-label="Align left"
            >
              <AlignLeft className="h-4 w-4" />
            </Button>
            <Button 
              variant="ghost" 
              size="icon" 
              className={`h-8 w-8 ${DESKTOP_BUTTON_CLASS}`} 
              onClick={() => exec("justifyCenter")} 
              title="Align center"
              aria-label="Align center"
            >
              <AlignCenter className="h-4 w-4" />
            </Button>
            <Button 
              variant="ghost" 
              size="icon" 
              className={`h-8 w-8 ${DESKTOP_BUTTON_CLASS}`} 
              onClick={() => exec("justifyRight")} 
              title="Align right"
              aria-label="Align right"
            >
              <AlignRight className="h-4 w-4" />
            </Button>
            <Button 
              variant="ghost" 
              size="icon" 
              className="h-8 w-8" 
              onClick={() => exec("justifyFull")} 
              title="Justify"
              aria-label="Justify"
            >
              <AlignJustify className="h-4 w-4" />
            </Button>

            <Separator orientation="vertical" className="mx-1 h-6" />

            <Button
              variant={isRTL ? "default" : "ghost"}
              size="sm"
              className={`h-8 ${DESKTOP_BUTTON_CLASS}`}
              onClick={() => {
                setIsRTL((v) => !v);
                if (editorRef.current) editorRef.current.dir = !isRTL ? "rtl" : "ltr";
              }}
              title="Toggle RTL/LTR"
              aria-label="Toggle text direction"
            >
              <Languages className="mr-1 h-4 w-4" />
              {isRTL ? "RTL" : "LTR"}
            </Button>
          </div>
        </div>

        {/* Editor */}
        <div className="px-4 pb-4">
          <div
            ref={editorRef}
            contentEditable
            className="mt-3 h-[50svh] w-full resize-none overflow-auto rounded-sm border border-[#aac2d8] bg-white p-3 text-[15px] focus:outline-none focus:ring-2 focus:ring-[#2f6ea2] sm:h-[260px]"
            style={{ lineHeight: 1.6 }}
            suppressContentEditableWarning
            role="textbox"
            aria-label="Terms and conditions editor"
          />
        </div>

        <DialogFooter className={`flex-col-reverse gap-2 border-t px-4 py-3 sm:flex-row ${DESKTOP_HEADER_CLASS}`}>
          <DialogClose asChild>
            <Button className={DESKTOP_BUTTON_CLASS}>Cancel</Button>
          </DialogClose>
          <Button onClick={save} className={DESKTOP_BUTTON_CLASS}>Save</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
});

/* -----------------------------------------
   Settings dialog
------------------------------------------ */

const SettingsDialog = React.memo(function SettingsDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const [tab, setTab] = React.useState<"users" | "references">("users");
  const [activeDialog, setActiveDialog] = React.useState<DialogType>(null);

  const legacyBtn = `${DESKTOP_BUTTON_CLASS} h-8`;

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className={`w-[95vw] sm:w-[calc(100vw-1rem)] sm:max-w-4xl max-h-[85svh] sm:max-h-[92svh] overflow-y-auto p-0 ${DESKTOP_WINDOW_CLASS}`}>
          <DialogHeader className={`px-4 py-3 ${DESKTOP_HEADER_CLASS}`}>
            <DialogTitle className="text-base font-bold text-[#153a58]">General Settings</DialogTitle>
          </DialogHeader>

          <div className="flex flex-col sm:flex-row h-[70svh] sm:h-[520px]">
            {/* Left rail */}
            <div className="w-full shrink-0 border-b border-[#b8ccdd] bg-[linear-gradient(180deg,#e7f1f8_0%,#d4e3ef_100%)] sm:w-48 sm:border-b-0 sm:border-r">
              <button
                onClick={() => setTab("users")}
                className={`flex w-full items-center gap-2 border-b border-[#c1d4e5] px-3 py-3 text-left text-sm font-semibold transition-colors ${
                  tab === "users" ? "bg-[linear-gradient(180deg,#ffffff,#edf4fa)] text-[#153a58]" : "text-[#35516b] hover:bg-white/70"
                }`}
                aria-pressed={tab === "users"}
              >
                <Users className="h-4 w-4 opacity-70" />
                <span>Users</span>
              </button>
              <button
                onClick={() => setTab("references")}
                className={`flex w-full items-center gap-2 px-3 py-3 text-left text-sm font-semibold transition-colors ${
                  tab === "references" ? "bg-[linear-gradient(180deg,#ffffff,#edf4fa)] text-[#153a58]" : "text-[#35516b] hover:bg-white/70"
                }`}
                aria-pressed={tab === "references"}
              >
                <BookOpen className="h-4 w-4 opacity-70" />
                <span>References</span>
              </button>
            </div>

            {/* Main panel */}
            <div className="min-w-0 flex-1 overflow-y-auto bg-[linear-gradient(180deg,#fdfefe_0%,#edf4fa_100%)]">
              {tab === "users" ? (
                <div className="flex h-full flex-col">
                  <div className="px-3 sm:px-4 py-4">
                    <h3 className="text-lg font-bold leading-6 text-[#153a58]">Users</h3>
                    <p className="mt-1 text-sm text-[#5c7489]">
                      Give multiple people accounts and limit their rights.
                    </p>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <Button size="sm" onClick={() => setActiveDialog('addUser')} className={DESKTOP_BUTTON_CLASS}>
                        Add User
                      </Button>
                      <Button size="sm" className={DESKTOP_BUTTON_CLASS} disabled>
                        Edit User
                      </Button>
                      <Button size="sm" className={DESKTOP_BUTTON_CLASS} disabled>
                        Deactive
                      </Button>
                    </div>
                  </div>
                  <div className={`mx-3 flex-1 overflow-hidden sm:mx-4 ${DESKTOP_PANEL_CLASS}`}>
                    <div className="h-full overflow-auto">
                      <Table>
                        <TableHeader>
                          <TableRow className="bg-[linear-gradient(180deg,#eef5fb_0%,#d7e6f2_100%)]">
                            <TableHead className="w-10">
                              <Checkbox aria-label="Select all users" disabled />
                            </TableHead>
                            <TableHead>Name</TableHead>
                            <TableHead className="w-24">Active</TableHead>
                            <TableHead className="w-40">Rights</TableHead>
                            <TableHead className="w-32">Type</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          <TableRow>
                            <TableCell colSpan={5} className="h-28 text-center text-sm text-[#5c7489]">
                              No users yet. Click Add User to create one.
                            </TableCell>
                          </TableRow>
                        </TableBody>
                      </Table>
                    </div>
                  </div>
                  <div className="px-3 py-3 sm:px-4">
                    <div className="h-10 rounded-sm border border-[#c1d4e5] bg-[linear-gradient(180deg,#eef5fb_0%,#dfeaf3_100%)]" />
                  </div>
                </div>
              ) : (
                <div className="p-4 sm:p-6">
                  <h3 className="text-lg font-bold text-[#153a58]">References</h3>
                  <p className="mt-1 text-sm text-[#5c7489]">
                    AURSoft Inventory Flow saves the options you&apos;ve entered for these fields, but you can manually
                    adjust the list here.
                  </p>

                  <div className="mt-5 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-6">
                      <Button 
                        className={legacyBtn + " w-full sm:w-48 justify-center"} 
                        onClick={() => setActiveDialog('units')}
                      >
                        Units
                      </Button>
                      <div className="text-sm text-[#5c7489]">
                        Units of measurement for products.
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-6">
                      <Button 
                        className={legacyBtn + " w-full sm:w-48 justify-center"} 
                        onClick={() => setActiveDialog('terms')}
                      >
                        Terms &amp; Conditions
                      </Button>
                      <div className="text-sm text-[#5c7489]">
                        Define terms &amp; condition for sale invoice.
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-6">
                      <Button className={legacyBtn + " w-full sm:w-48 justify-center"}>
                        Download Backup
                      </Button>
                      <div className="text-sm text-[#5c7489]" />
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          <DialogFooter className={`border-t px-4 py-3 ${DESKTOP_HEADER_CLASS}`}>
            <DialogClose asChild>
              <Button className={DESKTOP_BUTTON_CLASS}>Close</Button>
            </DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Nested dialogs */}
      <AddUserDialog 
        open={activeDialog === 'addUser'} 
        onOpenChange={(open) => setActiveDialog(open ? 'addUser' : null)} 
      />
      <UnitsManagerDialog 
        open={activeDialog === 'units'} 
        onOpenChange={(open) => setActiveDialog(open ? 'units' : null)} 
      />
      <TermsConditionsDialog 
        open={activeDialog === 'terms'} 
        onOpenChange={(open) => setActiveDialog(open ? 'terms' : null)} 
      />
    </>
  );
});

/* -----------------------------------------
   Legacy link row
------------------------------------------ */

const LegacyLinkRow = React.memo(function LegacyLinkRow({
  item,
  active,
  onClick,
}: {
  item: NavItem;
  active: boolean;
  onClick?: (e: React.MouseEvent<HTMLAnchorElement>) => void;
}) {
  const loadingContext = React.useContext(LoadingNavContext);
  if (!loadingContext) {
    throw new Error("LegacyLinkRow must be used within a LoadingNavContext Provider");
  }
  const { loadingNav } = loadingContext;

  return (
    <Link
      href={item.href}
      onClick={onClick}
      className={[
        "group flex items-center gap-3 rounded-sm border px-3 py-2 text-[13px] font-semibold tracking-[0.01em] transition-all duration-150",
        active
          ? "border-[#123763] bg-[linear-gradient(180deg,#f5d470,#c9961d)] text-[#1f2f4a] shadow-[inset_0_1px_0_rgba(255,255,255,0.55),0_1px_0_rgba(0,0,0,0.22)]"
          : "border-transparent bg-[linear-gradient(180deg,rgba(255,255,255,0.08),rgba(0,0,0,0.08))] text-[#f4f8ff] shadow-[inset_0_1px_0_rgba(255,255,255,0.18)] hover:border-white/15 hover:bg-[linear-gradient(180deg,rgba(255,255,255,0.16),rgba(0,0,0,0.06))]",
        item.danger
          ? active
            ? "text-[#4f1f15]"
            : "text-[#ffd7cf] hover:text-white"
          : "",
      ].join(" ")}
      aria-current={active ? "page" : undefined}
    >
      <span
        className={[
          "relative inline-flex h-8 w-8 items-center justify-center rounded-sm border shadow-[inset_0_1px_0_rgba(255,255,255,0.35)]",
          active
            ? "border-[#b18010] bg-[linear-gradient(180deg,#fff3bf,#d6a32b)]"
            : "border-white/15 bg-[linear-gradient(180deg,rgba(255,255,255,0.18),rgba(0,0,0,0.12))]",
        ].join(" ")}
      >
        <Image
          src={item.iconSrc}
          alt=""
          width={28}
          height={28}
          className="h-5 w-5 object-contain"
          priority={item.label === "Home"}
        />
      </span>
      {loadingNav === item.href ? (
        <span className="flex items-center gap-1.5">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          Loading...
        </span>
      ) : (
        <span className="truncate">{item.label}</span>
      )}
    </Link>
  );
});

/* -----------------------------------------
   Layout
------------------------------------------ */

interface LoadingNavContextType {
  loadingNav: string | null;
  setLoadingNav: (href: string | null) => void;
}

const LoadingNavContext = React.createContext<LoadingNavContextType | undefined>(undefined);

export default function DefaultLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = React.useState(false);
  const [activeDialog, setActiveDialog] = React.useState<DialogType>(null);
  const [loadingNav, setLoadingNav] = React.useState<string | null>(null);

  const showChrome = pathname === "/";

  const navItems = React.useMemo(() => 
    NAV_ITEMS.map((item) => ({
      ...item,
      active: item.href === "/" ? pathname === "/" : pathname.startsWith(item.href),
    })),
    [pathname]
  );

  const handleNavClick = React.useCallback((e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    if (href === "/settings") {
      e.preventDefault();
      setOpen(false);
      setActiveDialog('settings');
    } else {
      setOpen(false);
      setLoadingNav(href);
    }
  }, []);

  React.useEffect(() => {
    const stored = localStorage.getItem("aursoft_loadingNav");
    if (stored) {
      setLoadingNav(stored);
    }
  }, []);

  React.useEffect(() => {
    if (loadingNav) {
      localStorage.setItem("aursoft_loadingNav", loadingNav);
    } else {
      localStorage.removeItem("aursoft_loadingNav");
    }
  }, [loadingNav]);

  React.useEffect(() => {
    setLoadingNav(null);
  }, [pathname]);

  return (
    <LoadingNavContext.Provider value={{ loadingNav, setLoadingNav }}>
      <div className="flex h-svh bg-background text-foreground">
        <Toaster position="top-right" richColors />
        
        {/* Desktop sidebar */}
        {showChrome && (
          <aside className="hidden md:flex w-[18.5rem] shrink-0 border-r border-[#072845] bg-[linear-gradient(180deg,#0f5f96_0%,#0a4f83_52%,#083f6a_100%)] text-white shadow-[inset_-1px_0_0_rgba(255,255,255,0.12)]">
            <div className="flex h-full flex-col p-3">
              <div className={SIDEBAR_PANEL_CLASS}>
                <div className="border-b border-black/15 bg-[linear-gradient(180deg,#d9ecfb,#9dc0df)] px-3 py-2 text-[#153a58] shadow-[inset_0_1px_0_rgba(255,255,255,0.75)]">
                  <div className="text-[11px] font-bold uppercase tracking-[0.18em]">Company</div>
                  <div className="mt-1 flex items-center justify-between gap-3">
                    <Link href="/" className="inline-flex items-center">
                      <Image 
                        src="/images/logo/fuj-logo.png" 
                        alt="Company Logo" 
                        width={150} 
                        height={100} 
                        className="h-9 w-auto" 
                        priority 
                      />
                    </Link>
                    <div className="rounded-sm border border-[#7ca1bf] bg-[linear-gradient(180deg,#fefefe,#d8e6f2)] px-2 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-[#234a68]">
                      Admin
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 px-3 py-2 text-[11px] text-[#d9ecfb]">
                  <div className="rounded-sm border border-white/12 bg-black/10 px-2 py-1">Open Windows</div>
                  <div className="rounded-sm border border-white/12 bg-black/10 px-2 py-1">Favorites</div>
                </div>
              </div>

              <div className={`${SIDEBAR_PANEL_CLASS} mt-3 flex min-h-0 flex-1 flex-col overflow-hidden`}>
                <div className="border-b border-white/12 bg-[linear-gradient(180deg,rgba(255,255,255,0.22),rgba(255,255,255,0.07))] px-3 py-2 text-[11px] font-bold uppercase tracking-[0.18em] text-[#d6ebfb]">
                  Navigator
                </div>
                <ScrollArea className="flex-1">
                  <nav className="px-2 py-2" aria-label="Main navigation">
                    <ul className="space-y-1.5">
                      {navItems.map((item) => (
                        <li key={item.href}>
                          <LegacyLinkRow
                            item={item}
                            active={item.active}
                            onClick={(e) => handleNavClick(e, item.href)}
                          />
                        </li>
                      ))}
                    </ul>
                  </nav>
                </ScrollArea>
              </div>

              <div className={`${SIDEBAR_PANEL_CLASS} mt-3 px-3 py-2 text-[11px] text-[#dceeff]`}>
                <div className="font-bold uppercase tracking-[0.18em] text-[#eef7ff]">Workflow</div>
                <div className="mt-1 leading-5 text-white/80">Pin the tasks you use most for a classic desktop navigation feel.</div>
              </div>
            </div>
          </aside>
        )}

        {/* Main column */}
        <div className="flex min-w-0 flex-1 flex-col">
          {showChrome && (
            <header className="sticky top-0 z-40 flex h-16 items-center gap-2 border-b bg-white shadow-sm px-3 md:px-4">
              {/* Mobile menu */}
              <div className="md:hidden">
                <Sheet open={open} onOpenChange={setOpen}>
                  <SheetTrigger asChild>
                    <Button 
                      variant="ghost" 
                      size="icon" 
                      aria-label="Open navigation menu"
                      aria-expanded={open}
                    >
                      <Menu className="h-5 w-5" />
                    </Button>
                  </SheetTrigger>
                  <SheetContent side="left" className="w-72 border-r border-[#072845] bg-[linear-gradient(180deg,#0f5f96_0%,#0a4f83_52%,#083f6a_100%)] p-3 text-white">
                    <SheetHeader className={`${SIDEBAR_PANEL_CLASS} overflow-hidden px-0 py-0`}>
                      <div className="border-b border-black/15 bg-[linear-gradient(180deg,#d9ecfb,#9dc0df)] px-3 py-2 text-left text-[#153a58] shadow-[inset_0_1px_0_rgba(255,255,255,0.75)]">
                        <div className="text-[11px] font-bold uppercase tracking-[0.18em]">Company</div>
                        <SheetTitle className="mt-1 flex items-center gap-2">
                          <Image 
                            src="/images/logo/fuj-logo.png" 
                            alt="Company Logo" 
                            width={150} 
                            height={100} 
                            className="h-8 w-auto" 
                            priority 
                          />
                        </SheetTitle>
                      </div>
                    </SheetHeader>
                    <div className={`${SIDEBAR_PANEL_CLASS} mt-3 h-[calc(100svh-7.5rem)] overflow-hidden`}>
                      <div className="border-b border-white/12 bg-[linear-gradient(180deg,rgba(255,255,255,0.22),rgba(255,255,255,0.07))] px-3 py-2 text-[11px] font-bold uppercase tracking-[0.18em] text-[#d6ebfb]">
                        Navigator
                      </div>
                      <ScrollArea className="h-[calc(100svh-10rem)]">
                        <nav className="px-2 py-3" aria-label="Mobile navigation">
                          <ul className="space-y-1.5">
                            {navItems.map((item) => (
                              <li key={item.href}>
                                <LegacyLinkRow
                                  item={item}
                                  active={item.active}
                                  onClick={(e) => handleNavClick(e, item.href)}
                                />
                              </li>
                            ))}
                          </ul>
                        </nav>
                      </ScrollArea>
                    </div>
                  </SheetContent>
                </Sheet>
              </div>

              {/* Search */}
              <div className="flex min-w-0 flex-1 items-center gap-2">
                <div className="relative w-full max-w-md">
                  <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 opacity-60" />
                  <Input 
                    className="pl-9" 
                    placeholder="Search…"
                    aria-label="Search"
                  />
                </div>
              </div>

              {/* Right actions */}
              <div className="flex items-center gap-2">
                <Badge variant="secondary" className="hidden sm:inline-flex">
                  Admin
                </Badge>
                <Button variant="ghost" size="icon" aria-label="View notifications">
                  <Bell className="h-5 w-5" />
                </Button>

                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" className="gap-2" aria-label="User menu">
                      <Avatar className="h-7 w-7">
                        <AvatarImage src="/avatar.png" alt="User avatar" />
                        <AvatarFallback>RA</AvatarFallback>
                      </Avatar>
                      <span className="hidden sm:inline">Raza</span>
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-56">
                    <DropdownMenuLabel>My Account</DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem asChild>
                      <Link href="/profile">Profile</Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <Link href="/settings">Settings</Link>
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem className="text-destructive">
                      <LogOut className="mr-2 h-4 w-4" />
                      <span>Logout</span>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </header>
          )}

          {/* Content */}
          <main className="min-h-0 flex-1 overflow-auto">
            <div className="">{children}</div>
          </main>
        </div>

        {/* Settings Modal */}
        <SettingsDialog 
          open={activeDialog === 'settings'} 
          onOpenChange={(open) => setActiveDialog(open ? 'settings' : null)} 
        />
      </div>
    </LoadingNavContext.Provider>
  );
}
