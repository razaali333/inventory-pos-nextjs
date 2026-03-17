// app/orders/page.tsx
"use client";

import * as React from "react";
import Link from "next/link";
import { useMemo, useState, useEffect } from "react";
import DefaultLayout from "@/components/Layouts/DefaultLaout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { X as XIcon } from "lucide-react";

type CustomerRow = {
  cust_id: number;
  cust_name: string;
  cust_ct_name?: string;
  cust_mobile?: string;
  cust_phone?: string;
  cust_email?: string;
  cust_fax?: string;
  cust_address?: string;
  cust_status: number | boolean;
  customerGroup?: {
    id: number;
    name: string;
  } | null;
};

type ApiResponse = {
  data: CustomerRow[];
  message?: string;
  success: boolean;
};

const desktopWindowClass =
  "overflow-hidden rounded-sm border border-[#6e94b6] bg-[linear-gradient(180deg,#f8fbfe_0%,#dceaf6_100%)] shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_2px_6px_rgba(15,54,88,0.14)]";

const desktopHeaderClass =
  "border-b border-[#6f94b3] bg-[linear-gradient(180deg,#d8ebfb_0%,#91b6d7_100%)] shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]";

const desktopButtonClass =
  "rounded-sm border border-[#7ca1bf] bg-[linear-gradient(180deg,#fefefe,#d8e6f2)] text-[#234a68] shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] hover:border-[#6489aa] hover:bg-[linear-gradient(180deg,#ffffff,#cddfed)]";

const desktopInputClass =
  "h-9 rounded-sm border border-[#7ca1bf] bg-white px-3 text-sm text-[#1f3f5b] shadow-[inset_0_1px_2px_rgba(15,54,88,0.08)] focus-visible:ring-1 focus-visible:ring-[#7da5c4]";

const fetchCustomers = async (filters?: {
  name?: string;
  contact?: string;
  mobile?: string;
}): Promise<CustomerRow[]> => {
  try {
    const baseUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api";
    const url = new URL(`${baseUrl}/customers/allCustomers`);

    if (filters?.name) url.searchParams.append("name", filters.name);
    if (filters?.contact) url.searchParams.append("contact", filters.contact);
    if (filters?.mobile) url.searchParams.append("mobile", filters.mobile);

    const response = await fetch(url.toString(), {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const result: ApiResponse = await response.json();

    if (result.success) {
      return result.data;
    }

    throw new Error(result.message || "Failed to fetch customers");
  } catch (error) {
    console.error("Error fetching customers:", error);
    throw error;
  }
};

export default function CustomersListPage(): React.JSX.Element {
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nameInput, setNameInput] = useState("");
  const [contactInput, setContactInput] = useState("");
  const [mobileInput, setMobileInput] = useState("");
  const [q, setQ] = useState({ name: "", contact: "", mobile: "" });

  useEffect(() => {
    loadCustomers();
  }, []);

  useEffect(() => {
    loadCustomers(q);
  }, [q]);

  const loadCustomers = async (filters?: { name: string; contact: string; mobile: string }) => {
    setLoading(true);
    setError(null);

    try {
      const data = await fetchCustomers(filters);
      setCustomers(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred while loading customers");
    } finally {
      setLoading(false);
    }
  };

  const filtered = useMemo(() => {
    const n = q.name.trim().toLowerCase();
    const c = q.contact.trim().toLowerCase();
    const m = q.mobile.trim().toLowerCase();

    return customers.filter((row) => {
      const okN = !n || row.cust_name.toLowerCase().includes(n);
      const okC = !c || (row.cust_phone ?? "").toLowerCase().includes(c);
      const okM = !m || (row.cust_mobile ?? "").toLowerCase().includes(m);
      return okN && okC && okM;
    });
  }, [customers, q]);

  const doSearch = () => {
    setQ({ name: nameInput, contact: contactInput, mobile: mobileInput });
  };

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
                Customer Center
              </p>
              <h1 className="text-xl font-semibold text-[#1f3f5b]">Customers List</h1>
             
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
            <h2 className="text-sm font-semibold text-[#1f3f5b]">Customer Filters</h2>
          </div>
          <div className="grid gap-4 p-4 lg:grid-cols-[minmax(0,1.5fr)_220px]">
            <div className="rounded-sm border border-[#9db8cf] bg-[#eef5fb] p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]">
              <div className="grid grid-cols-12 items-end gap-2">
                <div className="col-span-12 md:col-span-5">
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-[0.14em] text-[#496b88]">
                    Customer Name
                  </label>
                  <Input
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    className={desktopInputClass}
                    disabled={loading}
                  />
                </div>
                <div className="col-span-12 md:col-span-4">
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-[0.14em] text-[#496b88]">
                    Contact
                  </label>
                  <Input
                    value={contactInput}
                    onChange={(e) => setContactInput(e.target.value)}
                    className={desktopInputClass}
                    disabled={loading}
                  />
                </div>
                <div className="col-span-12 md:col-span-3">
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-[0.14em] text-[#496b88]">
                    Mobile
                  </label>
                  <Input
                    value={mobileInput}
                    onChange={(e) => setMobileInput(e.target.value)}
                    className={desktopInputClass}
                    disabled={loading}
                  />
                </div>

                <div className="col-span-12 flex gap-2 md:justify-end">
                  <Button className={`${desktopButtonClass} h-8 px-4`} onClick={doSearch} disabled={loading}>
                    {loading ? "Searching..." : "Search"}
                  </Button>
                  <Button className={`${desktopButtonClass} h-8 px-4`} onClick={showAll} disabled={loading}>
                    Show All
                  </Button>
                </div>
              </div>

              {error && (
                <div className="mt-3 rounded-sm border border-[#d3a2a0] bg-[#fdf0ef] px-3 py-2 text-sm text-[#b33b2e]">
                  {error}
                </div>
              )}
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
                    {filtered.filter((row) => row.cust_status === 1 || row.cust_status === true).length}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className={desktopWindowClass}>
          <div className={`${desktopHeaderClass} flex items-center justify-between px-4 py-2`}>
            <h2 className="text-sm font-semibold text-[#1f3f5b]">Customer Directory</h2>
          </div>
          <div className="p-3">
            <div className="rounded-sm border border-[#9db8cf] bg-white">
              <ScrollArea className="h-[calc(100vh-20rem)] min-h-[360px]">
                <div className="min-w-[1100px]">
                  <table className="w-full border-collapse text-sm">
                    <thead className="bg-[linear-gradient(180deg,#eef5fb_0%,#d7e6f2_100%)] text-[#21425f]">
                      <tr className="border-b border-[#9db8cf] [&>th]:px-3 [&>th]:py-2 [&>th]:text-left">
                        <th className="w-32">Status</th>
                        <th className="w-80">Name</th>
                        <th className="w-56">Contact</th>
                        <th className="w-40">Group/Region</th>
                        <th className="w-40">Mobile</th>
                        <th className="w-40">Phone</th>
                        <th className="w-56">Email</th>
                        <th className="w-40">Fax</th>
                        <th className="w-[420px]">Address</th>
                      </tr>
                    </thead>
                    <tbody>
                      {loading && customers.length === 0 ? (
                        <tr>
                          <td colSpan={9} className="px-3 py-10 text-center text-[#607f99]">
                            Loading customers...
                          </td>
                        </tr>
                      ) : (
                        <>
                          {filtered.map((row) => (
                            <tr key={row.cust_id || row.cust_name} className="border-b border-[#d6e2ec] hover:bg-[#eef5fb]">
                              <td className="px-3 py-2">
                                <span
                                  className={`inline-flex rounded-sm border px-2 py-0.5 text-xs font-semibold ${
                                    row.cust_status === 1 || row.cust_status === true
                                      ? "border-[#8ab084] bg-[#edf7eb] text-[#2f6b2b]"
                                      : "border-[#d3a2a0] bg-[#fdf0ef] text-[#b33b2e]"
                                  }`}
                                >
                                  {row.cust_status === 1 || row.cust_status === true ? "Active" : "Inactive"}
                                </span>
                              </td>
                              <td className="px-3 py-2 font-medium text-[#234a68]">{row.cust_name}</td>
                              <td className="px-3 py-2 text-[#355676]">{row.cust_ct_name ?? ""}</td>
                              <td className="px-3 py-2 text-[#355676]">{row.customerGroup?.name ?? ""}</td>
                              <td className="px-3 py-2 text-[#355676]">{row.cust_mobile ?? ""}</td>
                              <td className="px-3 py-2 text-[#355676]">{row.cust_phone ?? ""}</td>
                              <td className="px-3 py-2 text-[#355676]">{row.cust_email ?? ""}</td>
                              <td className="px-3 py-2 text-[#355676]">{row.cust_fax ?? ""}</td>
                              <td className="px-3 py-2 text-[#355676]">{row.cust_address ?? ""}</td>
                            </tr>
                          ))}
                          {filtered.length === 0 && !loading && (
                            <tr>
                              <td colSpan={9} className="px-3 py-10 text-center text-[#607f99]">
                                No customers found.
                              </td>
                            </tr>
                          )}
                        </>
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
