// app/customer-groups/page.tsx
"use client";

import * as React from "react";
import Link from "next/link";
import DefaultLayout from "@/components/Layouts/DefaultLaout";
import { Plus, Pencil, Trash2, X as XIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";

type Group = {
  cust_group_code: string;
  cust_group_name: string;
  cust_group_isdefault?: boolean;
};

type GroupApiRow = {
  cust_group_code: string | number;
  cust_group_name: string;
  cust_group_isdefault?: boolean;
};

const desktopWindowClass =
  "overflow-hidden rounded-sm border border-[#6e94b6] bg-[linear-gradient(180deg,#f8fbfe_0%,#dceaf6_100%)] shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_2px_6px_rgba(15,54,88,0.14)]";

const desktopHeaderClass =
  "border-b border-[#6f94b3] bg-[linear-gradient(180deg,#d8ebfb_0%,#91b6d7_100%)] shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]";

const desktopButtonClass =
  "rounded-sm border border-[#7ca1bf] bg-[linear-gradient(180deg,#fefefe,#d8e6f2)] text-[#234a68] shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] hover:border-[#6489aa] hover:bg-[linear-gradient(180deg,#ffffff,#cddfed)]";

const desktopInputClass =
  "h-9 rounded-sm border border-[#7ca1bf] bg-white px-3 text-sm text-[#1f3f5b] shadow-[inset_0_1px_2px_rgba(15,54,88,0.08)] focus-visible:ring-1 focus-visible:ring-[#7da5c4]";

export default function CustomerGroupsPage(): React.JSX.Element {
  const [rows, setRows] = React.useState<Group[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [groupNameInput, setGroupNameInput] = React.useState("");
  const [query, setQuery] = React.useState("");
  const [selectedCodes, setSelectedCodes] = React.useState<Set<string>>(new Set());
  const [editOpen, setEditOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<Group | null>(null);
  const isEditing = !!editing;

  React.useEffect(() => {
    const fetchGroups = async () => {
      try {
        const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE}/customer-groups`, {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
          },
        });

        if (!response.ok) {
          throw new Error("Failed to fetch groups");
        }

        const groups = (await response.json()) as GroupApiRow[];
        const mappedGroups = groups.map((group) => ({
          cust_group_code: String(group.cust_group_code),
          cust_group_name: group.cust_group_name,
          cust_group_isdefault: group.cust_group_isdefault,
        }));
        setRows(mappedGroups.sort((a: Group, b: Group) => Number(a.cust_group_code) - Number(b.cust_group_code)));
      } catch {
        setError("Failed to load customer groups. Please try again.");
      } finally {
        setIsLoading(false);
      }
    };

    fetchGroups();
  }, []);

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((row) => row.cust_group_name.toLowerCase().includes(q));
  }, [rows, query]);

  const allVisibleChecked = filtered.length > 0 && filtered.every((row) => selectedCodes.has(row.cust_group_code));
  const someVisibleChecked = filtered.some((row) => selectedCodes.has(row.cust_group_code)) && !allVisibleChecked;

  const toggleAllVisible = (checked: boolean) => {
    const next = new Set(selectedCodes);
    if (checked) filtered.forEach((row) => next.add(row.cust_group_code));
    else filtered.forEach((row) => next.delete(row.cust_group_code));
    setSelectedCodes(next);
  };

  const toggleOne = (code: string, checked: boolean) => {
    const next = new Set(selectedCodes);
    if (checked) next.add(code);
    else next.delete(code);
    setSelectedCodes(next);
  };

  const onNew = () => {
    const max = rows.reduce((m, row) => Math.max(m, Number(row.cust_group_code)), 0);
    const nextCode = (max + 1).toString().padStart(5, "0");
    setEditing({ cust_group_code: nextCode, cust_group_name: "", cust_group_isdefault: false });
    setEditOpen(true);
  };

  const onEdit = () => {
    if (selectedCodes.size !== 1) return;
    const code = Array.from(selectedCodes)[0];
    const row = rows.find((item) => item.cust_group_code === code);
    if (row) {
      setEditing({ ...row });
      setEditOpen(true);
    }
  };

  const onDelete = () => {
    if (selectedCodes.size === 0) return;
    const codes = new Set(selectedCodes);
    setRows((prev) => prev.filter((row) => !codes.has(row.cust_group_code)));
    setSelectedCodes(new Set());
  };

  const saveEdit = async () => {
    if (!editing) return;

    try {
      const isExisting = rows.some((row) => row.cust_group_code === editing.cust_group_code);
      const endpoint = isExisting ? `/customer-groups/${editing.cust_group_code}` : "/customer-groups";
      const url = `${process.env.NEXT_PUBLIC_API_BASE}${endpoint}`;
      const method = isExisting ? "PUT" : "POST";

      const response = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          cust_group_code: editing.cust_group_code,
          cust_group_name: editing.cust_group_name,
          cust_group_isdefault: editing.cust_group_isdefault,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        alert(`Failed to save group: ${JSON.stringify(errorData.errors || errorData.message)}`);
        return;
      }

      const savedGroup = await response.json();
      const mappedGroup = {
        cust_group_code: savedGroup.cust_group_code,
        cust_group_name: savedGroup.cust_group_name,
        cust_group_isdefault: savedGroup.cust_group_isdefault,
      };

      setRows((prev) => {
        let nextRows = prev.slice();
        if (isExisting) {
          nextRows = nextRows.map((row) => (row.cust_group_code === mappedGroup.cust_group_code ? mappedGroup : row));
        } else {
          nextRows = [...nextRows, mappedGroup];
        }

        if (mappedGroup.cust_group_isdefault) {
          nextRows = nextRows.map((row) =>
            row.cust_group_code === mappedGroup.cust_group_code ? row : { ...row, cust_group_isdefault: false }
          );
        }

        return nextRows.sort((a, b) => Number(a.cust_group_code) - Number(b.cust_group_code));
      });
      setSelectedCodes(new Set());
      closeEdit();
    } catch {
      alert("An unexpected error occurred while saving the group.");
    }
  };

  const closeEdit = () => {
    setEditOpen(false);
    setEditing(null);
  };

  const doSearch = () => setQuery(groupNameInput);
  const showAll = () => {
    setGroupNameInput("");
    setQuery("");
  };

  if (isLoading) return <div className="p-4 text-center">Loading...</div>;
  if (error) return <div className="p-4 text-center text-red-600">{error}</div>;

  return (
    <DefaultLayout>
      <div className="space-y-4 text-sm text-[#24435c]">
        <div className={desktopWindowClass}>
          <div className={`${desktopHeaderClass} flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between`}>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#31597b]">
                Customer Center
              </p>
              <h1 className="text-xl font-semibold text-[#1f3f5b]">Customer Groups</h1>
              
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
                <Button size="sm" onClick={onNew} className={`${desktopButtonClass} h-8 px-3`}>
                  <Plus className="mr-2 h-4 w-4" />
                  New
                </Button>
                <Button size="sm" onClick={onEdit} disabled={selectedCodes.size !== 1} className={`${desktopButtonClass} h-8 px-3`}>
                  <Pencil className="mr-2 h-4 w-4" />
                  Edit
                </Button>
                <Button
                  size="sm"
                  onClick={onDelete}
                  disabled={selectedCodes.size === 0}
                  className={`${desktopButtonClass} h-8 px-3`}
                >
                  <Trash2 className="mr-2 h-4 w-4" />
                  Delete
                </Button>
                <div className="ml-auto rounded-sm border border-[#9db8cf] bg-[#f8fbfe] px-3 py-1.5 text-xs shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]">
                  <span className="font-semibold uppercase tracking-[0.18em] text-[#557793]">
                    Selected: {selectedCodes.size}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className={desktopWindowClass}>
          <div className={`${desktopHeaderClass} px-4 py-2`}>
            <h2 className="text-sm font-semibold text-[#1f3f5b]">Search Group</h2>
          </div>
          <div className="grid gap-4 p-4 lg:grid-cols-[minmax(0,1.4fr)_220px]">
            <div className="rounded-sm border border-[#9db8cf] bg-[#eef5fb] p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]">
              <Label htmlFor="groupName" className="mb-1 block text-xs font-semibold uppercase tracking-[0.14em] text-[#496b88]">
                Group Name
              </Label>
              <Input
                id="groupName"
                value={groupNameInput}
                onChange={(e) => setGroupNameInput(e.target.value)}
                className={desktopInputClass}
              />
            </div>
            <div className="rounded-sm border border-[#9db8cf] bg-[linear-gradient(180deg,#edf4fb_0%,#dde9f4_100%)] p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]">
              <div className="text-xs font-semibold uppercase tracking-[0.14em] text-[#496b88]">
                Search Actions
              </div>
              <div className="mt-3 flex gap-2">
                <Button className={`${desktopButtonClass} h-8 px-4`} onClick={doSearch}>
                  Search
                </Button>
                <Button className={`${desktopButtonClass} h-8 px-4`} onClick={showAll}>
                  Show All
                </Button>
              </div>
              <div className="mt-3 rounded-sm border border-[#d0deea] bg-[#eef5fb] px-3 py-2 text-xs text-[#557793]">
                {filtered.length} group{filtered.length === 1 ? "" : "s"} listed
              </div>
            </div>
          </div>
        </div>

        <div className={desktopWindowClass}>
          <div className={`${desktopHeaderClass} flex items-center justify-between px-4 py-2`}>
            <h2 className="text-sm font-semibold text-[#1f3f5b]">Customer Group Directory</h2>
          </div>
          <div className="p-3">
            <div className="rounded-sm border border-[#9db8cf] bg-white">
              <ScrollArea className="h-[calc(100vh-20rem)] min-h-[360px]">
                <div className="min-w-[720px]">
                  <table className="w-full border-collapse text-sm">
                    <thead className="bg-[linear-gradient(180deg,#eef5fb_0%,#d7e6f2_100%)] text-[#21425f]">
                      <tr className="border-b border-[#9db8cf] [&>th]:px-3 [&>th]:py-2 [&>th]:text-left">
                        <th className="w-10">
                          <div className="flex items-center">
                            <Checkbox
                              checked={allVisibleChecked}
                              onCheckedChange={(v) => toggleAllVisible(Boolean(v))}
                              aria-checked={allVisibleChecked ? "true" : someVisibleChecked ? "mixed" : "false"}
                            />
                          </div>
                        </th>
                        <th className="w-40">Group Code</th>
                        <th>Group Name</th>
                        <th className="w-28 text-center">Default</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filtered.map((row) => {
                        const checked = selectedCodes.has(row.cust_group_code);
                        return (
                          <tr key={row.cust_group_code} className="border-b border-[#d6e2ec] hover:bg-[#eef5fb]">
                            <td className="px-3 py-2">
                              <Checkbox
                                checked={checked}
                                onCheckedChange={(v) => toggleOne(row.cust_group_code, Boolean(v))}
                                aria-label={`Select ${row.cust_group_name}`}
                              />
                            </td>
                            <td className="px-3 py-2 font-medium text-[#234a68]">{row.cust_group_code}</td>
                            <td className="px-3 py-2 text-[#355676]">{row.cust_group_name}</td>
                            <td className="px-3 py-2 text-center">
                              {row.cust_group_isdefault ? (
                                <span className="inline-flex rounded-sm border border-[#8ab084] bg-[#edf7eb] px-2 py-0.5 text-xs font-semibold text-[#2f6b2b]">
                                  Yes
                                </span>
                              ) : (
                                ""
                              )}
                            </td>
                          </tr>
                        );
                      })}
                      {filtered.length === 0 && (
                        <tr>
                          <td colSpan={4} className="px-3 py-10 text-center text-[#607f99]">
                            No groups found.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </ScrollArea>
            </div>
          </div>
        </div>

        <Dialog open={editOpen} onOpenChange={(open) => (open ? setEditOpen(true) : closeEdit())}>
          <DialogContent className="border-[#6e94b6] bg-[linear-gradient(180deg,#f7fbff_0%,#d8e7f3_100%)] p-0 shadow-[0_18px_45px_rgba(21,53,84,0.35)] sm:max-w-md">
            <DialogHeader className={`${desktopHeaderClass} px-4 py-3`}>
              <DialogTitle className="text-base font-semibold text-[#1f3f5b]">
                {isEditing ? "Edit Group" : "New Group"}
              </DialogTitle>
            </DialogHeader>

            {editing && (
              <div className="space-y-3 p-4 text-[#24435c]">
                <div className="grid grid-cols-4 items-center gap-2">
                  <Label htmlFor="code" className="col-span-1 text-xs font-semibold uppercase tracking-[0.14em] text-[#496b88]">
                    Code
                  </Label>
                  <Input
                    id="code"
                    value={editing.cust_group_code}
                    onChange={(e) => setEditing({ ...editing, cust_group_code: e.target.value })}
                    className={`col-span-3 ${desktopInputClass}`}
                    disabled={isEditing}
                  />
                </div>
                <div className="grid grid-cols-4 items-center gap-2">
                  <Label htmlFor="name" className="col-span-1 text-xs font-semibold uppercase tracking-[0.14em] text-[#496b88]">
                    Name
                  </Label>
                  <Input
                    id="name"
                    value={editing.cust_group_name}
                    onChange={(e) => setEditing({ ...editing, cust_group_name: e.target.value })}
                    className={`col-span-3 ${desktopInputClass}`}
                  />
                </div>
                <div className="rounded-sm border border-[#b3c8db] bg-white px-3 py-2">
                  <div className="flex items-center gap-2 text-sm text-[#355676]">
                    <Checkbox
                      id="isDefault"
                      checked={Boolean(editing.cust_group_isdefault)}
                      onCheckedChange={(v) => setEditing({ ...editing, cust_group_isdefault: Boolean(v) })}
                    />
                    <Label htmlFor="isDefault" className="text-sm">
                      Set as default
                    </Label>
                  </div>
                </div>
              </div>
            )}

            <DialogFooter className="border-t border-[#9db8cf] bg-[#d7e6f3] px-4 py-3">
              <Button className={`${desktopButtonClass} h-8 px-4`} onClick={saveEdit} disabled={!editing || !editing.cust_group_name.trim()}>
                Save
              </Button>
              <Button className={`${desktopButtonClass} h-8 px-4`} onClick={closeEdit}>
                Cancel
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </DefaultLayout>
  );
}
