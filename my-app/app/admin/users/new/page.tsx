// app/admin/users/new/page.tsx
"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
import { Command, CommandGroup, CommandItem, CommandInput, CommandEmpty } from "@/components/ui/command";
import { ChevronsUpDown, Check } from "lucide-react";

/* --------------------------------------------
   SearchableSelect (reusable)
--------------------------------------------- */
type SelectOption = { value: string; label: string };

function SearchableSelect({
  value,
  onValueChange,
  options,
  placeholder = "Select…",
}: {
  value: string;
  onValueChange: (v: string) => void;
  options: SelectOption[];
  placeholder?: string;
}) {
  const [open, setOpen] = React.useState(false);
  const label = options.find((o) => o.value === value)?.label ?? placeholder;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" role="combobox" className="h-9 w-full justify-between text-left">
          <span className="truncate text-sm">{label}</span>
          <ChevronsUpDown className="ml-2 h-4 w-4 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0">
        <Command>
          <CommandInput placeholder="Search…" />
          <CommandEmpty>No option found.</CommandEmpty>
          <CommandGroup>
            {options.map((o) => (
              <CommandItem
                key={o.value}
                value={o.label}
                onSelect={() => {
                  onValueChange(o.value);
                  setOpen(false);
                }}
                className="text-sm"
              >
                <Check className={`mr-2 h-4 w-4 ${value === o.value ? "opacity-100" : "opacity-0"}`} />
                {o.label}
              </CommandItem>
            ))}
          </CommandGroup>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

/* --------------------------------------------
   Options
--------------------------------------------- */
const userTypeOptions: SelectOption[] = [
  { value: "Service provider", label: "Service provider" },
  { value: "Customer", label: "Customer" },
  { value: "Staff", label: "Staff" },
];
const statusOptions: SelectOption[] = [
  { value: "enabled", label: "Enabled" },
  { value: "disabled", label: "Disabled" },
];
const approvedOptions: SelectOption[] = [
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
];

const getErrorMessage = (error: unknown) =>
  error instanceof Error ? error.message : "Network or server error";

/* --------------------------------------------
   Helpers (date + mapping)
--------------------------------------------- */

// Accepts "", "yyyy-mm-dd", or "dd/mm/yyyy" and returns "dd/mm/yyyy"
const toDdMmYyyy = (s: string) => {
  if (!s) return "";
  if (s.includes("/")) return s;
  if (s.includes("-")) {
    const [y, m, d] = s.split("-");
    return `${d}/${m}/${y}`;
  }
  return s;
};

// If you ever switch to a numeric code in the future, you can map here.
// For now your Laravel controller already maps these labels, so we just return the label.
const mapUserType = (label: string) => label;

// Laravel API base
const API_BASE = process.env.NEXT_PUBLIC_API_BASE || "http://localhost:8000/api";

/* --------------------------------------------
   Page
--------------------------------------------- */
export default function NewSiteUserPage(): React.JSX.Element {
  const [siteUserName, setSiteUserName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [userType, setUserType] = React.useState("Service provider");
  const [status, setStatus] = React.useState<"enabled" | "disabled">("enabled");
  const [approved, setApproved] = React.useState<"yes" | "no">("yes");
  const [referal, setReferal] = React.useState("");
  const [dateAdded, setDateAdded] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  const save = async () => {
    if (!siteUserName.trim() || !email.trim()) {
      alert("Site User Name and Email are required.");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        // These keys match your Laravel StoreSiteUserRequest / controller
        username: siteUserName,
        email,
        user_type: mapUserType(userType), // label is fine; controller maps it to int
        status, // "enabled" | "disabled"; controller maps to 1/0
        approved, // "yes" | "no"; controller maps to 1/0
        howDidYouHear: referal,
        date_added: toDdMmYyyy(dateAdded), // controller accepts dd/mm/yyyy
        // Optional extras (add when you add inputs):
        // firstname, lastname, telephone, mobileNumber, city, password
      };

      const res = await fetch(`${API_BASE}/site-users`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(payload),
      });

      const json = await res.json().catch(() => ({}));
      if (!res.ok || json?.ok === false) {
        throw new Error(json?.message || json?.error || res.statusText);
      }

      alert(`User created (id: ${json.id ?? "unknown"})`);
      history.back(); // navigate however you prefer
    } catch (e: unknown) {
      alert(`Failed to save: ${getErrorMessage(e)}`);
      console.error(e);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      {/* Toolbar like legacy UI */}
      <div className="flex items-center justify-between border-b px-4 py-3">
        <h2 className="text-lg font-semibold text-gray-800">New Site user</h2>
        <div className="flex gap-2">
          <Button onClick={save} className="h-8 px-3 text-xs" disabled={saving}>
            {saving ? "Saving..." : "Save"}
          </Button>
          <Button variant="outline" className="h-8 px-3 text-xs" onClick={() => history.back()}>
            Cancel
          </Button>
        </div>
      </div>

      {/* Form */}
      <div className="p-4">
        <div className="mx-auto max-w-3xl space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium">Site User Name</label>
              <Input value={siteUserName} onChange={(e) => setSiteUserName(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">User Name / E-Mail</label>
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium">User type</label>
              <SearchableSelect value={userType} onValueChange={setUserType} options={userTypeOptions} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Status</label>
              <SearchableSelect value={status} onValueChange={(v) => setStatus(v as "enabled" | "disabled")} options={statusOptions} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Approved</label>
              <SearchableSelect value={approved} onValueChange={(v) => setApproved(v as "yes" | "no")} options={approvedOptions} />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium">Referal</label>
              <Input value={referal} onChange={(e) => setReferal(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Date Added</label>
              {/* You can switch to type="date" if you prefer, then we’ll normalize */}
              <Input placeholder="dd/mm/yyyy or yyyy-mm-dd" value={dateAdded} onChange={(e) => setDateAdded(e.target.value)} />
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
