"use client";

import * as React from "react";
import Link from "next/link";
import DefaultLayout from "@/components/Layouts/DefaultLaout";
import {
  Plus,
  Save,
  Copy,
  Ban,
  X as XIcon,
  ChevronRight,
  Search,
  ChevronsLeft,
  ChevronsRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { toast } from "sonner";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE || "";

type Vendor = {
  vendor_id: string;
  vendor_name: string;
  vendor_acc_id?: string;
  openingBalance?: number | null;
  currentBalance?: number | null;
  opening_balance?: number | null;
  current_balance?: number | null;
  address?: string;
  vendor_address?: string;
  paymentTerms?: string;
  payment_terms?: string;
  vendor_contact: {
    name?: string;
    phone?: string;
    mobile?: string;
    fax?: string;
    email?: string;
  };
  createdAt?: string;
};

const getErrorMessage = (error: unknown) =>
  error instanceof Error ? error.message : "Unexpected error";

const desktopWindowClass =
  "overflow-hidden rounded-sm border border-[#6e94b6] bg-[linear-gradient(180deg,#f8fbfe_0%,#dceaf6_100%)] shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_2px_6px_rgba(15,54,88,0.14)]";

const desktopHeaderClass =
  "border-b border-[#6f94b3] bg-[linear-gradient(180deg,#d8ebfb_0%,#91b6d7_100%)] shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]";

const desktopButtonClass =
  "rounded-sm border border-[#7ca1bf] bg-[linear-gradient(180deg,#fefefe,#d8e6f2)] text-[#234a68] shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] hover:border-[#6489aa] hover:bg-[linear-gradient(180deg,#ffffff,#cddfed)]";

const desktopInputClass =
  "h-9 rounded-sm border border-[#7ca1bf] bg-white px-3 text-sm text-[#1f3f5b] shadow-[inset_0_1px_2px_rgba(15,54,88,0.08)] focus-visible:ring-1 focus-visible:ring-[#7da5c4]";

function SidebarContent({
  vendors,
  onSelectName,
  onCollapse,
  showCollapseButton = true,
}: {
  vendors: Vendor[];
  onSelectName: (v: Vendor) => void;
  onCollapse?: () => void;
  showCollapseButton?: boolean;
}) {
  const [qName, setQName] = React.useState("");
  const [qPhone, setQPhone] = React.useState("");
  const [qMobile, setQMobile] = React.useState("");

  const filtered = React.useMemo(() => {
    const q = (qName + " " + qPhone + " " + qMobile).toLowerCase().trim();
    if (!q) return vendors;
    return vendors.filter((vendor) =>
      [
        vendor.vendor_name,
        vendor.vendor_contact?.phone || "",
        vendor.vendor_contact?.mobile || "",
        vendor.vendor_contact?.name || "",
      ]
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }, [vendors, qMobile, qName, qPhone]);

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden bg-[linear-gradient(180deg,#eef5fb_0%,#dce9f4_100%)]">
      <div className={`${desktopHeaderClass} flex items-center justify-between px-3 py-2`}>
        <span className="text-sm font-semibold text-[#1f3f5b]">Vendor Search</span>
        {showCollapseButton && (
          <Button className={`${desktopButtonClass} h-8 w-8 p-0`} onClick={onCollapse} aria-label="Collapse">
            <ChevronsLeft className="h-4 w-4" />
          </Button>
        )}
      </div>
      <div className="space-y-2 p-3">
        <div className="grid grid-cols-3 items-center gap-2">
          <label className="col-span-1 text-xs font-semibold uppercase tracking-[0.08em] text-[#4d6f8d]">
            Vendor
          </label>
          <Input value={qName} onChange={(e) => setQName(e.target.value)} className={`col-span-2 ${desktopInputClass} h-8`} />
        </div>
        <div className="grid grid-cols-3 items-center gap-2">
          <label className="col-span-1 text-xs font-semibold uppercase tracking-[0.08em] text-[#4d6f8d]">
            Phone
          </label>
          <Input value={qPhone} onChange={(e) => setQPhone(e.target.value)} className={`col-span-2 ${desktopInputClass} h-8`} />
        </div>
        <div className="grid grid-cols-3 items-center gap-2">
          <label className="col-span-1 text-xs font-semibold uppercase tracking-[0.08em] text-[#4d6f8d]">
            Mobile
          </label>
          <Input value={qMobile} onChange={(e) => setQMobile(e.target.value)} className={`col-span-2 ${desktopInputClass} h-8`} />
        </div>
        <div className="flex gap-2 pt-1">
          <Button className={`${desktopButtonClass} h-8 flex-1`} onClick={() => {}}>
            Search
          </Button>
          <Button
            className={`${desktopButtonClass} h-8 flex-1`}
            onClick={() => {
              setQName("");
              setQPhone("");
              setQMobile("");
            }}
          >
            Show All
          </Button>
        </div>
      </div>
      <div className="border-t border-[#b6cada] px-3 pb-2 pt-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#587a96]">
        Vendors
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <ul className="px-2 pb-3">
          {filtered.map((vendor) => (
            <li key={vendor.vendor_id}>
              <button
                type="button"
                onClick={() => onSelectName(vendor)}
                className="w-full rounded-sm border border-transparent px-2 py-2 text-left text-xs text-[#24435c] hover:border-[#b6cada] hover:bg-white"
              >
                {vendor.vendor_name}
              </button>
            </li>
          ))}
          {filtered.length === 0 && <li className="px-2 py-2 text-xs text-[#6b879e]">No results.</li>}
        </ul>
      </div>
    </div>
  );
}

export default function VendorsPage(): React.JSX.Element {
  const [isSidebarOpen, setIsSidebarOpen] = React.useState(false);
  const [mobileSheetOpen, setMobileSheetOpen] = React.useState(false);
  const [vendors, setVendors] = React.useState<Vendor[]>([]);
  const [loadingList, setLoadingList] = React.useState(false);
  const [vendorId, setVendorId] = React.useState<string | null>(null);
  const [vendorName, setVendorName] = React.useState("");
  const [openingBalance, setOpeningBalance] = React.useState<string>("0");
  const [currentBalance, setCurrentBalance] = React.useState<string>("0");
  const [address, setAddress] = React.useState("");
  const [paymentTerms, setPaymentTerms] = React.useState("");
  const [contact, setContact] = React.useState({
    name: "",
    phone: "",
    mobile: "",
    fax: "",
    email: "",
  });
  const [saving, setSaving] = React.useState(false);

  const resetForm = () => {
    setVendorId(null);
    setVendorName("");
    setOpeningBalance("0");
    setCurrentBalance("0");
    setAddress("");
    setPaymentTerms("");
    setContact({ name: "", phone: "", mobile: "", fax: "", email: "" });
  };

  const fetchVendors = React.useCallback(async () => {
    try {
      setLoadingList(true);
      const res = await fetch(`${API_BASE}/vendors/allVendors`, { cache: "no-store" });
      if (!res.ok) {
        throw new Error(`Failed to load vendors (${res.status})`);
      }
      const response = await res.json();

      let vendorData: Vendor[] = [];
      if (response.data && Array.isArray(response.data)) {
        vendorData = response.data;
      } else if (Array.isArray(response)) {
        vendorData = response;
      } else if (response.vendors && Array.isArray(response.vendors)) {
        vendorData = response.vendors;
      }

      vendorData = vendorData.map((vendor) => ({
        ...vendor,
        openingBalance: typeof vendor.openingBalance === "number" ? vendor.openingBalance : 0,
        currentBalance: typeof vendor.currentBalance === "number" ? vendor.currentBalance : 0,
      }));

      setVendors(vendorData);
    } catch (e: unknown) {
      toast.error(getErrorMessage(e) || "Failed to load vendors");
    } finally {
      setLoadingList(false);
    }
  }, []);

  React.useEffect(() => {
    fetchVendors();
  }, [fetchVendors]);

  const handleNew = () => resetForm();

  const handleSave = async () => {
    setSaving(true);
    try {
      if (!vendorName.trim()) {
        throw new Error("Vendor Name is required.");
      }
      const parsedOpeningBalance = parseFloat(openingBalance);
      const parsedCurrentBalance = parseFloat(currentBalance);
      if (Number.isNaN(parsedOpeningBalance)) {
        throw new Error("Opening Balance is invalid.");
      }
      if (Number.isNaN(parsedCurrentBalance)) {
        throw new Error("Current Balance is invalid.");
      }
      const payload = {
        vendor_name: vendorName.trim(),
        openingBalance: parsedOpeningBalance || 0,
        currentBalance: parsedCurrentBalance || 0,
        address,
        paymentTerms,
        vendor_contact: contact,
        vendor_id: vendorId ?? undefined,
      };
      const res = await fetch(`${API_BASE}/vendors`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.message || `Save failed (${res.status})`);
      }
      const response = await res.json();
      const saved: Vendor = response.data ? response.data : response;

      toast.success(`Vendor Saved Successfully: ${saved.vendor_name}`);
      setVendorId(saved.vendor_id);
      setCurrentBalance(typeof saved.currentBalance === "number" ? saved.currentBalance.toString() : "0");
      fetchVendors();
    } catch (e: unknown) {
      toast.error(getErrorMessage(e) || "Save failed");
    } finally {
      setSaving(false);
    }
  };

  const handleSaveNew = async () => {
    await handleSave();
    resetForm();
  };

  const handleCopy = () => {
    setVendorId(null);
    toast.success("Copied to new draft");
  };

  const handleDeactivate = () => {
    toast.success("Vendor deactivated (demo)");
  };

  const loadIntoForm = (vendor: Vendor) => {
    setVendorId(vendor.vendor_id);
    setVendorName(vendor.vendor_name);

    const openingBal = vendor.opening_balance ?? vendor.openingBalance ?? null;
    setOpeningBalance(openingBal !== null && openingBal !== undefined ? openingBal.toString() : "0");

    const currentBal = vendor.current_balance ?? vendor.currentBalance ?? null;
    setCurrentBalance(currentBal !== null && currentBal !== undefined ? currentBal.toString() : "0");

    setAddress(vendor.address || vendor.vendor_address || "");
    setPaymentTerms(vendor.paymentTerms || vendor.payment_terms || "");
    setContact({
      name: vendor.vendor_contact?.name || "",
      phone: vendor.vendor_contact?.phone || "",
      mobile: vendor.vendor_contact?.mobile || "",
      fax: vendor.vendor_contact?.fax || "",
      email: vendor.vendor_contact?.email || "",
    });
  };

  return (
    <DefaultLayout>
      <div className="flex min-h-[calc(100vh-7rem)] w-full overflow-hidden rounded-sm border border-[#7f9fbb] bg-[linear-gradient(180deg,#edf5fb_0%,#d9e7f2_100%)] shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]">
        <aside
          className={[
            "relative hidden min-h-[calc(100vh-7rem)] border-r border-[#9bb8cf] transition-all duration-300 ease-in-out md:block",
            isSidebarOpen ? "w-72" : "w-10",
          ].join(" ")}
        >
          {!isSidebarOpen && (
            <div className="absolute inset-0 flex items-center justify-center bg-[linear-gradient(180deg,#edf5fb_0%,#dce9f4_100%)]">
              <Button
                onClick={() => setIsSidebarOpen(true)}
                className={`${desktopButtonClass} h-full w-full rounded-none border-0`}
                aria-label="Open search sidebar"
              >
                <Search className="h-5 w-5" />
              </Button>
            </div>
          )}
          {isSidebarOpen && (
            <SidebarContent
              vendors={vendors}
              onSelectName={(vendor) => loadIntoForm(vendor)}
              onCollapse={() => setIsSidebarOpen(false)}
              showCollapseButton
            />
          )}
          {!isSidebarOpen && (
            <div className="absolute bottom-2 left-1/2 -translate-x-1/2">
              <Button
                onClick={() => setIsSidebarOpen(true)}
                className={`${desktopButtonClass} h-8 w-8 p-0`}
                aria-label="Expand"
              >
                <ChevronsRight className="h-4 w-4" />
              </Button>
            </div>
          )}
        </aside>

        <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
          <div className={`${desktopWindowClass} sticky top-0 z-30 rounded-none border-x-0 border-t-0`}>
            <div className={`${desktopHeaderClass} px-3 py-2`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1 text-sm font-semibold text-[#1f3f5b]">
                  <Sheet open={mobileSheetOpen} onOpenChange={setMobileSheetOpen}>
                    <SheetTrigger asChild>
                      <Button
                        className={`${desktopButtonClass} mr-1 h-8 w-8 p-0 md:hidden`}
                        aria-label="Open vendor search"
                      >
                        <Search className="h-5 w-5" />
                      </Button>
                    </SheetTrigger>
                    <SheetContent
                      side="left"
                      className="w-[90vw] border-[#6e94b6] bg-[linear-gradient(180deg,#f7fbff_0%,#d8e7f3_100%)] p-0 sm:w-[420px]"
                    >
                      <SheetHeader className={`${desktopHeaderClass} px-4 py-3`}>
                        <SheetTitle className="text-base text-[#1f3f5b]">Vendor Search</SheetTitle>
                      </SheetHeader>
                      <SidebarContent
                        vendors={vendors}
                        onSelectName={(vendor) => {
                          loadIntoForm(vendor);
                          setMobileSheetOpen(false);
                        }}
                        showCollapseButton={false}
                      />
                    </SheetContent>
                  </Sheet>
                  <span>Vendors</span>
                  <ChevronRight className="h-3.5 w-3.5 opacity-60" />
                  <span className="text-[#557793]">Vendor Info</span>
                  {loadingList && <span className="ml-2 text-xs text-[#557793]">Loading...</span>}
                </div>
                <div className="hidden sm:flex flex-wrap items-center gap-2">
                  <Button size="sm" onClick={handleNew} className={`${desktopButtonClass} h-8 px-3`}>
                    <Plus className="mr-2 h-4 w-4" />
                    New
                  </Button>
                  <Button size="sm" onClick={handleSave} disabled={saving} className={`${desktopButtonClass} h-8 px-3`}>
                    <Save className="mr-2 h-4 w-4" />
                    {saving ? "Saving..." : "Save"}
                  </Button>
                  <Button size="sm" onClick={handleSaveNew} disabled={saving} className={`${desktopButtonClass} h-8 px-3`}>
                    <Save className="mr-2 h-4 w-4" />
                    Save &amp; New
                  </Button>
                  <Button size="sm" onClick={handleCopy} className={`${desktopButtonClass} h-8 px-3`}>
                    <Copy className="mr-2 h-4 w-4" />
                    Copy
                  </Button>
                  <Button size="sm" onClick={handleDeactivate} className={`${desktopButtonClass} h-8 px-3`}>
                    <Ban className="mr-2 h-4 w-4" />
                    Deactivate
                  </Button>
                  <Button asChild size="sm" className={`${desktopButtonClass} h-8 px-3`}>
                    <Link href="/">
                      <XIcon className="mr-2 h-4 w-4" />
                      Close
                    </Link>
                  </Button>
                </div>
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2 sm:hidden">
                <Button className={`${desktopButtonClass} w-full`} size="sm" onClick={handleNew}>
                  <Plus className="mr-2 h-4 w-4" />
                  New
                </Button>
                <Button className={`${desktopButtonClass} w-full`} size="sm" onClick={handleSave} disabled={saving}>
                  <Save className="mr-2 h-4 w-4" />
                  {saving ? "Saving..." : "Save"}
                </Button>
                <Button className={`${desktopButtonClass} w-full`} size="sm" onClick={handleSaveNew} disabled={saving}>
                  <Save className="mr-2 h-4 w-4" />
                  Save &amp; New
                </Button>
                <Button asChild className={`${desktopButtonClass} w-full`} size="sm">
                  <Link href="/">
                    <XIcon className="mr-2 h-4 w-4" />
                    Close
                  </Link>
                </Button>
              </div>
            </div>
          </div>

          <div className="flex-1 overflow-auto">
            <div className="p-3 md:p-4 2xl:p-6">
              <Tabs defaultValue="info" className="w-full">
                <TabsList className="h-auto w-full rounded-sm border border-[#97b5cc] bg-[#dce9f4] p-1 sm:w-auto">
                  <TabsTrigger value="info" className="flex-1 rounded-sm data-[state=active]:bg-white data-[state=active]:text-[#1f3f5b] sm:flex-none">
                    Vendor Info
                  </TabsTrigger>
                  <TabsTrigger value="history" className="flex-1 rounded-sm data-[state=active]:bg-white data-[state=active]:text-[#1f3f5b] sm:flex-none">
                    Order History
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="info">
                  <div className={desktopWindowClass}>
                    <div className={`${desktopHeaderClass} flex items-center justify-between px-4 py-2`}>
                      <div>
                        <h2 className="text-base font-semibold text-[#1f3f5b]">Vendor Profile</h2>
                        <p className="text-xs text-[#557793]">
                          Maintain vendor balances, contacts, and purchasing details.
                        </p>
                      </div>
                      <div className="rounded-sm border border-[#9db8cf] bg-white px-3 py-1.5 text-xs text-[#557793] shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]">
                        {vendorId ? `Vendor ID: ${vendorId}` : "New Vendor Draft"}
                      </div>
                    </div>
                    <div className="space-y-4 p-4">
                      <div className="grid grid-cols-12 gap-3">
                        <div className="col-span-12 space-y-3 lg:col-span-8">
                          <div className="rounded-sm border border-[#9db8cf] bg-[#eef5fb] p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]">
                            <div className="grid grid-cols-12 gap-2 items-center">
                              <label className="col-span-12 text-xs font-semibold uppercase tracking-[0.14em] text-[#496b88] sm:col-span-3">
                                Vendor Name
                              </label>
                              <div className="col-span-12 sm:col-span-9">
                                <Input
                                  value={vendorName}
                                  onChange={(e) => setVendorName(e.target.value)}
                                  className={desktopInputClass}
                                  placeholder="Type Vendor Name here..."
                                />
                              </div>
                            </div>
                            <div className="mt-3 grid grid-cols-12 gap-2 items-center">
                              <label className="col-span-6 text-xs font-semibold uppercase tracking-[0.14em] text-[#496b88] sm:col-span-3">
                                Opening Balance
                              </label>
                              <div className="col-span-6 sm:col-span-3">
                                <Input
                                  type="number"
                                  step="0.01"
                                  value={openingBalance}
                                  onChange={(e) => setOpeningBalance(e.target.value)}
                                  className={desktopInputClass}
                                  placeholder="0"
                                />
                              </div>
                              <label className="col-span-6 text-right text-xs font-semibold uppercase tracking-[0.14em] text-[#496b88] sm:col-span-3 sm:text-left">
                                Current Balance
                              </label>
                              <div className="col-span-6 sm:col-span-3">
                                <Input
                                  type="number"
                                  step="0.01"
                                  value={currentBalance}
                                  onChange={(e) => setCurrentBalance(e.target.value)}
                                  className={desktopInputClass}
                                  placeholder="0"
                                />
                              </div>
                            </div>
                          </div>

                          <div className="rounded-sm border border-[#9db8cf] bg-white p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]">
                            <p className="mb-3 text-sm font-semibold text-[#1f3f5b]">Contact</p>
                            {[
                              ["Contact Person", "name"],
                              ["Phone", "phone"],
                              ["Mobile", "mobile"],
                              ["Fax", "fax"],
                              ["Email", "email"],
                            ].map(([label, key]) => (
                              <div key={`contact-${key}`} className="grid grid-cols-12 gap-2 items-center">
                                <label className="col-span-12 text-xs font-semibold uppercase tracking-[0.14em] text-[#496b88] sm:col-span-3">
                                  {label}
                                </label>
                                <div className="col-span-12 sm:col-span-9">
                                  <Input
                                    value={contact[key as keyof typeof contact]}
                                    onChange={(e) => setContact({ ...contact, [key]: e.target.value })}
                                    className={desktopInputClass}
                                  />
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>

                        <div className="col-span-12 space-y-4 lg:col-span-4">
                          <div className="rounded-sm border border-[#9db8cf] bg-white p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]">
                            <p className="mb-2 text-sm font-semibold text-[#1f3f5b]">Addresses</p>
                            <Textarea
                              rows={8}
                              value={address}
                              onChange={(e) => setAddress(e.target.value)}
                              className="rounded-sm border-[#7ca1bf] bg-white text-[#1f3f5b]"
                            />
                          </div>
                          <div className="rounded-sm border border-[#9db8cf] bg-[#eef5fb] p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]">
                            <p className="mb-2 text-sm font-semibold text-[#1f3f5b]">Purchasing Info</p>
                            <div className="grid grid-cols-12 gap-2 items-center">
                              <label className="col-span-5 text-xs font-semibold uppercase tracking-[0.14em] text-[#496b88] md:col-span-4">
                                Payment Terms
                              </label>
                              <div className="col-span-7 md:col-span-8">
                                <Input
                                  value={paymentTerms}
                                  onChange={(e) => setPaymentTerms(e.target.value)}
                                  className={desktopInputClass}
                                />
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </TabsContent>

                <TabsContent value="history">
                  <div className={desktopWindowClass}>
                    <div className={`${desktopHeaderClass} px-4 py-2`}>
                      <h2 className="text-base font-semibold text-[#1f3f5b]">Order History</h2>
                    </div>
                    <div className="p-4">
                      <div className="rounded-sm border border-[#9db8cf] bg-white px-4 py-8 text-sm text-[#6b879e]">
                        Order history will appear here.
                      </div>
                    </div>
                  </div>
                </TabsContent>
              </Tabs>
            </div>
          </div>
        </div>
      </div>
    </DefaultLayout>
  );
}
