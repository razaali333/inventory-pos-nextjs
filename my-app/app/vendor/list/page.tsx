// app/orders/page.tsx
"use client";

import * as React from "react";
import Link from "next/link";
import { useMemo, useState } from "react";
import DefaultLayout from "@/components/Layouts/DefaultLaout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { X as XIcon } from "lucide-react";

type VendorRow = {
  status: "Active" | "Inactive";
  name: string;
  contact?: string;
  mobile?: string;
  phone?: string;
  email?: string;
  fax?: string;
  address?: string;
};

const VENDORS: VendorRow[] = [
  { status: "Active", name: "Getz", contact: "", mobile: "", phone: "", email: "", fax: "", address: "" },
  { status: "Active", name: "AL TAJ MEDICINE COMPANY", contact: "Jamshid", mobile: "0300-9000378" },
  { status: "Active", name: "AL BADAR MEDICOSE", contact: "Kaleem", mobile: "0306-8555515" },
  { status: "Active", name: "IHSAN SURGICAL DIR", mobile: "0300-1112223", phone: "0944-123456" },
];

const desktopWindowClass =
  "overflow-hidden rounded-sm border border-[#6e94b6] bg-[linear-gradient(180deg,#f8fbfe_0%,#dceaf6_100%)] shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_2px_6px_rgba(15,54,88,0.14)]";

const desktopHeaderClass =
  "border-b border-[#6f94b3] bg-[linear-gradient(180deg,#d8ebfb_0%,#91b6d7_100%)] shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]";

const desktopButtonClass =
  "rounded-sm border border-[#7ca1bf] bg-[linear-gradient(180deg,#fefefe,#d8e6f2)] text-[#234a68] shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] hover:border-[#6489aa] hover:bg-[linear-gradient(180deg,#ffffff,#cddfed)]";

const desktopInputClass =
  "h-9 rounded-sm border border-[#7ca1bf] bg-white px-3 text-sm text-[#1f3f5b] shadow-[inset_0_1px_2px_rgba(15,54,88,0.08)] focus-visible:ring-1 focus-visible:ring-[#7da5c4]";

export default function VendorsListPage(): React.JSX.Element {
  const [nameInput, setNameInput] = useState("");
  const [contactInput, setContactInput] = useState("");
  const [mobileInput, setMobileInput] = useState("");
  const [q, setQ] = useState({ name: "", contact: "", mobile: "" });

  const filtered = useMemo(() => {
    const n = q.name.trim().toLowerCase();
    const c = q.contact.trim().toLowerCase();
    const m = q.mobile.trim().toLowerCase();

    return VENDORS.filter((row) => {
      const okN = !n || row.name.toLowerCase().includes(n);
      const okC = !c || (row.contact ?? "").toLowerCase().includes(c);
      const okM = !m || (row.mobile ?? "").toLowerCase().includes(m);
      return okN && okC && okM;
    });
  }, [q]);

  const doSearch = () => setQ({ name: nameInput, contact: contactInput, mobile: mobileInput });
  const showAll = () => {
    setNameInput("");
    setContactInput("");
    setMobileInput("");
    setQ({ name: "", contact: "", mobile: "" });
  };

  return (
    <DefaultLayout>
      <div className="space-y-4 text-sm text-[#24435c]">
        <div className={desktopWindowClass}>
          <div className={`${desktopHeaderClass} flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between`}>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#31597b]">
                Vendor Center
              </p>
              <h1 className="text-xl font-semibold text-[#1f3f5b]">Vendor List</h1>
            
            </div>
            <Button asChild size="sm" className={`${desktopButtonClass} h-8 px-4`} aria-label="Close and go home">
              <Link href="/">
                <XIcon className="mr-2 h-4 w-4" />
                Close
              </Link>
            </Button>
          </div>
        </div>

        <div className={desktopWindowClass}>
          <div className={`${desktopHeaderClass} px-4 py-2`}>
            <h2 className="text-sm font-semibold text-[#1f3f5b]">Vendor Filters</h2>
          </div>
          <div className="grid gap-4 p-4 lg:grid-cols-[minmax(0,1.5fr)_220px]">
            <div className="rounded-sm border border-[#9db8cf] bg-[#eef5fb] p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]">
              <div className="grid grid-cols-12 items-end gap-2">
                <label className="col-span-12 mt-1 text-xs font-semibold uppercase tracking-[0.14em] text-[#496b88] md:col-span-2">
                  Vendor Name
                </label>
                <Input
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  className={`col-span-12 md:col-span-10 ${desktopInputClass}`}
                />

                <label className="col-span-12 mt-1 text-xs font-semibold uppercase tracking-[0.14em] text-[#496b88] md:col-span-2">
                  Contact
                </label>
                <Input
                  value={contactInput}
                  onChange={(e) => setContactInput(e.target.value)}
                  className={`col-span-12 md:col-span-10 ${desktopInputClass}`}
                />

                <label className="col-span-12 mt-1 text-xs font-semibold uppercase tracking-[0.14em] text-[#496b88] md:col-span-2">
                  Mobile
                </label>
                <Input
                  value={mobileInput}
                  onChange={(e) => setMobileInput(e.target.value)}
                  className={`col-span-12 md:col-span-7 ${desktopInputClass}`}
                />
                <div className="col-span-12 flex justify-end gap-2 md:col-span-3">
                  <Button className={`${desktopButtonClass} h-8 px-4`} onClick={doSearch}>
                    Search
                  </Button>
                  <Button className={`${desktopButtonClass} h-8 px-4`} onClick={showAll}>
                    Show All
                  </Button>
                </div>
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
                  <div className="text-[11px] uppercase tracking-[0.14em] text-[#607f99]">Active</div>
                  <div className="text-lg font-semibold text-[#2f6b2b]">
                    {filtered.filter((row) => row.status === "Active").length}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className={desktopWindowClass}>
          <div className={`${desktopHeaderClass} flex items-center justify-between px-4 py-2`}>
            <h2 className="text-sm font-semibold text-[#1f3f5b]">Vendor Directory</h2>
          </div>
          <div className="p-3">
            <div className="rounded-sm border border-[#9db8cf] bg-white">
              <ScrollArea className="h-[calc(100vh-20rem)] min-h-[360px]">
                <div className="min-w-[1100px]">
                  <table className="w-full border-collapse text-sm">
                    <thead className="bg-[linear-gradient(180deg,#eef5fb_0%,#d7e6f2_100%)] text-[#21425f]">
                      <tr className="border-b border-[#9db8cf] [&>th]:px-3 [&>th]:py-2 [&>th]:text-left">
                        <th className="w-28">Status</th>
                        <th className="w-80">Vendor Name</th>
                        <th className="w-56">Contact</th>
                        <th className="w-40">Mobile</th>
                        <th className="w-40">Phone</th>
                        <th className="w-56">Email</th>
                        <th className="w-40">Fax</th>
                        <th className="w-[420px]">Address</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filtered.map((row) => (
                        <tr key={row.name} className="border-b border-[#d6e2ec] hover:bg-[#eef5fb]">
                          <td className="px-3 py-2">
                            <span
                              className={`inline-flex rounded-sm border px-2 py-0.5 text-xs font-semibold ${
                                row.status === "Active"
                                  ? "border-[#8ab084] bg-[#edf7eb] text-[#2f6b2b]"
                                  : "border-[#d3a2a0] bg-[#fdf0ef] text-[#b33b2e]"
                              }`}
                            >
                              {row.status}
                            </span>
                          </td>
                          <td className="px-3 py-2 font-medium text-[#234a68]">{row.name}</td>
                          <td className="px-3 py-2 text-[#355676]">{row.contact ?? ""}</td>
                          <td className="px-3 py-2 text-[#355676]">{row.mobile ?? ""}</td>
                          <td className="px-3 py-2 text-[#355676]">{row.phone ?? ""}</td>
                          <td className="px-3 py-2 text-[#355676]">{row.email ?? ""}</td>
                          <td className="px-3 py-2 text-[#355676]">{row.fax ?? ""}</td>
                          <td className="px-3 py-2 text-[#355676]">{row.address ?? ""}</td>
                        </tr>
                      ))}
                      {filtered.length === 0 && (
                        <tr>
                          <td colSpan={8} className="px-3 py-10 text-center text-[#607f99]">
                            No vendors found.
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
      </div>
    </DefaultLayout>
  );
}
