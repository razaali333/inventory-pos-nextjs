"use client";

import * as React from "react";
import Link from "next/link";
import DefaultLayout from "@/components/Layouts/DefaultLaout";
import { Plus, Save, Copy, Ban, X as XIcon, ChevronRight, ChevronsUpDown, Check, Search, ChevronsLeft, ChevronsRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem } from "@/components/ui/command";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

type Option = { value: string; label: string };
type Customer = { cust_name: string; opening_balance: number; cust_type_id: string; cust_group_id: string };
type ContactForm = { name: string; phone: string; mobile: string; fax: string; email: string; cnic: string };
type ContactField = keyof ContactForm;

const getErrorMessage = (error: unknown) =>
  error instanceof Error ? error.message : "Network error";

const desktopWindowClass = "overflow-hidden rounded-sm border border-[#6e94b6] bg-[linear-gradient(180deg,#f8fbfe_0%,#dceaf6_100%)] shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_2px_6px_rgba(15,54,88,0.14)]";
const desktopHeaderClass = "border-b border-[#6f94b3] bg-[linear-gradient(180deg,#d8ebfb_0%,#91b6d7_100%)] shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]";
const desktopButtonClass = "rounded-sm border border-[#7ca1bf] bg-[linear-gradient(180deg,#fefefe,#d8e6f2)] text-[#234a68] shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] hover:border-[#6489aa] hover:bg-[linear-gradient(180deg,#ffffff,#cddfed)]";
const desktopInputClass = "h-9 rounded-sm border border-[#7ca1bf] bg-white px-3 text-sm text-[#1f3f5b] shadow-[inset_0_1px_2px_rgba(15,54,88,0.08)] focus-visible:ring-1 focus-visible:ring-[#7da5c4]";

function SearchableSelect({ value, onValueChange, options, placeholder = "Select...", className = "h-9 w-full justify-between rounded-sm border-[#7ca1bf] bg-white text-[#234a68]" }: { value: string; onValueChange: (v: string) => void; options: Option[]; placeholder?: string; className?: string }) {
  const [open, setOpen] = React.useState(false);
  const selected = options.find((o) => o.value === value)?.label;
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" role="combobox" aria-expanded={open} className={className}>
          <span className="truncate">{selected ?? <span className="text-muted-foreground">{placeholder}</span>}</span>
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-60" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[var(--radix-popover-trigger-width)] border-[#aac2d8] p-0">
        <Command>
          <CommandInput placeholder={`Search ${placeholder.toLowerCase()}...`} />
          <CommandEmpty>No results found.</CommandEmpty>
          <CommandGroup>
            {options.map((option) => (
              <CommandItem key={option.value} value={option.label} onSelect={() => { onValueChange(option.value); setOpen(false); }} className="cursor-pointer">
                <Check className={`mr-2 h-4 w-4 ${value === option.value ? "opacity-100" : "opacity-0"}`} />
                {option.label}
              </CommandItem>
            ))}
          </CommandGroup>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

const PRICE_LEVELS: Option[] = [{ value: "0", label: "Default" }, { value: "1", label: "Level 1" }, { value: "2", label: "Level 2" }, { value: "3", label: "Level 3" }];

function SidebarContent({ customers, onSelectName, onCollapse, showCollapseButton = true }: { customers: string[]; onSelectName: (name: string) => void; onCollapse?: () => void; showCollapseButton?: boolean }) {
  const [qName, setQName] = React.useState("");
  const filtered = React.useMemo(() => {
    const q = qName.toLowerCase().trim();
    return q ? customers.filter((name) => name.toLowerCase().includes(q)) : customers;
  }, [customers, qName]);
  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden bg-[linear-gradient(180deg,#eef5fb_0%,#dce9f4_100%)]">
      <div className={`${desktopHeaderClass} flex items-center justify-between px-3 py-2`}>
        <span className="text-sm font-semibold text-[#1f3f5b]">Customer Search</span>
        {showCollapseButton && <Button className={`${desktopButtonClass} h-8 w-8 p-0`} onClick={onCollapse} aria-label="Collapse"><ChevronsLeft className="h-4 w-4" /></Button>}
      </div>
      <div className="space-y-2 p-3">
        <div className="grid grid-cols-3 items-center gap-2">
          <label className="col-span-1 text-xs font-semibold uppercase tracking-[0.08em] text-[#4d6f8d]">Customer</label>
          <Input value={qName} onChange={(e) => setQName(e.target.value)} className={`col-span-2 ${desktopInputClass} h-8`} placeholder="Type a name..." />
        </div>
        <Button className={`${desktopButtonClass} h-8 w-full`} onClick={() => setQName("")}>Clear</Button>
      </div>
      <div className="border-t border-[#b6cada] px-3 pb-2 pt-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#587a96]">Name</div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <ul className="px-2 pb-3">
          {filtered.map((name, index) => <li key={`${name}-${index}`}><button type="button" onClick={() => onSelectName(name)} className="w-full rounded-sm border border-transparent px-2 py-2 text-left text-xs text-[#24435c] hover:border-[#b6cada] hover:bg-white">{name}</button></li>)}
          {filtered.length === 0 && <li className="px-2 py-2 text-xs text-[#6b879e]">No results.</li>}
        </ul>
      </div>
    </div>
  );
}

export default function CustomersPage(): React.JSX.Element {
  const [isSidebarOpen, setIsSidebarOpen] = React.useState(false);
  const [mobileSheetOpen, setMobileSheetOpen] = React.useState(false);
  const [custType, setCustType] = React.useState("1");
  const [group, setGroup] = React.useState("1");
  const [priceLevel, setPriceLevel] = React.useState("0");
  const [customerName, setCustomerName] = React.useState("");
  const [openingBalance, setOpeningBalance] = React.useState<number>(0);
  const [address, setAddress] = React.useState("");
  const [contact, setContact] = React.useState<ContactForm>({ name: "", phone: "", mobile: "", fax: "", email: "", cnic: "" });
  const [purchasing, setPurchasing] = React.useState({ terms: "", discount: "", creditLimit: "" });
  const [additional, setAdditional] = React.useState({ displayOrderNo: "" });
  const [saveStatus, setSaveStatus] = React.useState<string | null>(null);
  const [customerTypes, setCustomerTypes] = React.useState<Option[]>([]);
  const [groups, setGroups] = React.useState<Option[]>([]);
  const [customers, setCustomers] = React.useState<Customer[]>([]);

  React.useEffect(() => {
    const fetchOptions = async () => {
      try {
        const [typesResponse, groupsResponse, customerResponse] = await Promise.all([
          fetch(`${process.env.NEXT_PUBLIC_API_BASE}/customer-types`),
          fetch(`${process.env.NEXT_PUBLIC_API_BASE}/customer-groups`),
          fetch(`${process.env.NEXT_PUBLIC_API_BASE}/customers`),
        ]);
        if (typesResponse.ok) setCustomerTypes((await typesResponse.json()).map((item: { id: string | number; cust_type_name: string }) => ({ value: String(item.id), label: item.cust_type_name })));
        if (groupsResponse.ok) setGroups((await groupsResponse.json()).map((item: { id: string | number; cust_group_name: string }) => ({ value: String(item.id), label: item.cust_group_name })));
        if (customerResponse.ok) {
          const customerData: Customer[] = await customerResponse.json();
          setCustomers(customerData.map(({ cust_name, opening_balance, cust_type_id, cust_group_id }) => ({ cust_name: String(cust_name ?? ""), opening_balance: Number(opening_balance ?? 0), cust_type_id: String(cust_type_id ?? ""), cust_group_id: String(cust_group_id ?? "") })));
        }
      } catch (error) {
        console.error("Error fetching options:", error);
      }
    };
    fetchOptions();
  }, []);

  const customerNames = React.useMemo(() => customers.map((customer) => customer.cust_name), [customers]);

  const handleSelectCustomerName = (name: string) => {
    setCustomerName(name);
    const match = customers.find((customer) => customer.cust_name === name);
    if (!match) return;
    setOpeningBalance(Number(match.opening_balance || 0));
    const nextType = String(match.cust_type_id);
    const nextGroup = String(match.cust_group_id);
    setCustType(customerTypes.find((option) => option.value === nextType) ? nextType : customerTypes[0]?.value || "1");
    setGroup(groups.find((option) => option.value === nextGroup) ? nextGroup : groups[0]?.value || "1");
  };

  const handleNew = () => {
    setCustType("1"); setGroup("1"); setPriceLevel("0"); setCustomerName(""); setOpeningBalance(0); setAddress("");
    setContact({ name: "", phone: "", mobile: "", fax: "", email: "", cnic: "" });
    setPurchasing({ terms: "", discount: "", creditLimit: "" });
    setAdditional({ displayOrderNo: "" });
    setSaveStatus(null);
  };

  const handleSave = async () => {
    const data = { cust_type_id: parseInt(custType, 10), cust_group_id: parseInt(group, 10), cust_name: customerName, cust_ct_name: contact.name, cust_phone: contact.phone, cust_mobile: contact.mobile, cust_fax: contact.fax, cust_email: contact.email, cust_cnic: contact.cnic, cust_address: address, cust_price_level: parseInt(priceLevel, 10), cust_credit_limit: purchasing.creditLimit ? parseFloat(purchasing.creditLimit) : 0, order_no: additional.displayOrderNo ? parseInt(additional.displayOrderNo, 10) : 0, cust_obalance: openingBalance, _token: "your-csrf-token" };
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE}/customers`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
      if (response.ok) {
        await response.json();
        setSaveStatus("Customer saved successfully!");
        handleNew();
      } else {
        const error = await response.json();
        setSaveStatus(`Error: ${error.message || "Failed to save customer"}`);
      }
    } catch (error: unknown) {
      setSaveStatus(`Error: ${getErrorMessage(error)}`);
    }
  };

  const handleSaveNew = () => { handleSave(); handleNew(); };
  const handleCopy = () => console.log("Copy current as new...");
  const handleDeactivate = () => console.log("Deactivate customer...");

  return (
    <DefaultLayout>
      <div className="flex min-h-[calc(100vh-7rem)] w-full overflow-hidden rounded-sm border border-[#7f9fbb] bg-[linear-gradient(180deg,#edf5fb_0%,#d9e7f2_100%)] shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]">
        <aside className={["relative hidden min-h-[calc(100vh-7rem)] border-r border-[#9bb8cf] transition-all duration-300 ease-in-out md:block", isSidebarOpen ? "w-72" : "w-10"].join(" ")}>
          {!isSidebarOpen && <div className="absolute inset-0 flex items-center justify-center bg-[linear-gradient(180deg,#edf5fb_0%,#dce9f4_100%)]"><Button onClick={() => setIsSidebarOpen(true)} className={`${desktopButtonClass} h-full w-full rounded-none border-0`} aria-label="Open search sidebar"><Search className="h-5 w-5" /></Button></div>}
          {isSidebarOpen && <SidebarContent customers={customerNames} onSelectName={handleSelectCustomerName} onCollapse={() => setIsSidebarOpen(false)} showCollapseButton />}
          {!isSidebarOpen && <div className="absolute bottom-2 left-1/2 -translate-x-1/2"><Button onClick={() => setIsSidebarOpen(true)} className={`${desktopButtonClass} h-8 w-8 p-0`} aria-label="Expand"><ChevronsRight className="h-4 w-4" /></Button></div>}
        </aside>

        <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
          <div className={`${desktopWindowClass} sticky top-0 z-30 rounded-none border-x-0 border-t-0`}>
            <div className={`${desktopHeaderClass} px-3 py-2`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1 text-sm font-semibold text-[#1f3f5b]">
                  <Sheet open={mobileSheetOpen} onOpenChange={setMobileSheetOpen}>
                    <SheetTrigger asChild><Button className={`${desktopButtonClass} mr-1 h-8 w-8 p-0 md:hidden`} aria-label="Open customer search"><Search className="h-5 w-5" /></Button></SheetTrigger>
                    <SheetContent side="left" className="w-[90vw] border-[#6e94b6] bg-[linear-gradient(180deg,#f7fbff_0%,#d8e7f3_100%)] p-0 sm:w-[420px]">
                      <SheetHeader className={`${desktopHeaderClass} px-4 py-3`}><SheetTitle className="text-base text-[#1f3f5b]">Customer Search</SheetTitle></SheetHeader>
                      <SidebarContent customers={customerNames} onSelectName={(name) => { handleSelectCustomerName(name); setMobileSheetOpen(false); }} showCollapseButton={false} />
                    </SheetContent>
                  </Sheet>
                  <span>Customers</span><ChevronRight className="h-3.5 w-3.5 opacity-60" /><span className="text-[#557793]">Customer Info</span>
                </div>
                <div className="hidden sm:flex flex-wrap items-center gap-2">
                  <Button size="sm" onClick={handleNew} className={`${desktopButtonClass} h-8 px-3`}><Plus className="mr-2 h-4 w-4" />New</Button>
                  <Button size="sm" onClick={handleSave} className={`${desktopButtonClass} h-8 px-3`}><Save className="mr-2 h-4 w-4" />Save</Button>
                  <Button size="sm" onClick={handleSaveNew} className={`${desktopButtonClass} h-8 px-3`}><Save className="mr-2 h-4 w-4" />Save &amp; New</Button>
                  <Button size="sm" onClick={handleCopy} className={`${desktopButtonClass} h-8 px-3`}><Copy className="mr-2 h-4 w-4" />Copy</Button>
                  <Button size="sm" onClick={handleDeactivate} className={`${desktopButtonClass} h-8 px-3`}><Ban className="mr-2 h-4 w-4" />Deactivate</Button>
                  <Button asChild size="sm" className={`${desktopButtonClass} h-8 px-3`}><Link href="/"><XIcon className="mr-2 h-4 w-4" />Close</Link></Button>
                </div>
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2 sm:hidden">
                <Button className={`${desktopButtonClass} w-full`} size="sm" onClick={handleNew}><Plus className="mr-2 h-4 w-4" />New</Button>
                <Button className={`${desktopButtonClass} w-full`} size="sm" onClick={handleSave}><Save className="mr-2 h-4 w-4" />Save</Button>
                <Button className={`${desktopButtonClass} w-full`} size="sm" onClick={handleSaveNew}><Save className="mr-2 h-4 w-4" />Save &amp; New</Button>
                <Button asChild className={`${desktopButtonClass} w-full`} size="sm"><Link href="/"><XIcon className="mr-2 h-4 w-4" />Close</Link></Button>
              </div>
              {saveStatus && <div className={`mt-2 rounded-sm border px-3 py-2 text-center text-sm ${saveStatus.includes("Error") ? "border-[#d3a2a0] bg-[#fdf0ef] text-[#b33b2e]" : "border-[#8ab084] bg-[#edf7eb] text-[#2f6b2b]"}`}>{saveStatus}</div>}
            </div>
          </div>

          <div className="flex-1 overflow-auto">
            <div className="p-3 md:p-4 2xl:p-6">
              <Tabs defaultValue="info" className="w-full">
                <TabsList className="h-auto w-full rounded-sm border border-[#97b5cc] bg-[#dce9f4] p-1 sm:w-auto">
                  <TabsTrigger value="info" className="flex-1 rounded-sm data-[state=active]:bg-white data-[state=active]:text-[#1f3f5b] sm:flex-none">Customer Info</TabsTrigger>
                  <TabsTrigger value="history" className="flex-1 rounded-sm data-[state=active]:bg-white data-[state=active]:text-[#1f3f5b] sm:flex-none">Order History</TabsTrigger>
                </TabsList>
                <TabsContent value="info">
                  <div className={desktopWindowClass}>
                    <div className={`${desktopHeaderClass} flex items-center justify-between px-4 py-2`}>
                      <div><h2 className="text-base font-semibold text-[#1f3f5b]">Customer Profile</h2><p className="text-xs text-[#557793]">Maintain customer type, group, balances, contacts, and pricing details.</p></div>
                      <div className="rounded-sm border border-[#9db8cf] bg-white px-3 py-1.5 text-xs text-[#557793] shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]">{customerName || "New Customer Draft"}</div>
                    </div>
                    <div className="space-y-4 p-4">
                      <div className="grid grid-cols-12 gap-3">
                        <div className="col-span-12 space-y-3 lg:col-span-8">
                          <div className="rounded-sm border border-[#9db8cf] bg-[#eef5fb] p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]">
                            <div className="grid grid-cols-12 gap-2 items-center"><label className="col-span-12 text-xs font-semibold uppercase tracking-[0.14em] text-[#496b88] sm:col-span-4 md:col-span-3">Customer Type</label><div className="col-span-12 sm:col-span-8 md:col-span-9"><SearchableSelect value={custType} onValueChange={setCustType} options={customerTypes} placeholder="Select type" /></div></div>
                            <div className="mt-3 grid grid-cols-12 gap-2 items-center"><label className="col-span-12 text-xs font-semibold uppercase tracking-[0.14em] text-[#496b88] sm:col-span-4 md:col-span-3">Customer Name</label><div className="col-span-12 sm:col-span-8 md:col-span-9"><Input value={customerName} onChange={(e) => setCustomerName(e.target.value)} placeholder="Type Customer Name here..." className={desktopInputClass} /></div></div>
                            <div className="mt-3 grid grid-cols-12 gap-2 items-center"><label className="col-span-12 text-xs font-semibold uppercase tracking-[0.14em] text-[#496b88] sm:col-span-4 md:col-span-3">Opening Balance</label><div className="col-span-6 sm:col-span-4 md:col-span-3"><Input type="number" value={openingBalance} onChange={(e) => setOpeningBalance(parseFloat(e.target.value || "0"))} step="0.01" className={desktopInputClass} /></div><label className="col-span-6 text-right text-xs font-semibold uppercase tracking-[0.14em] text-[#496b88] sm:col-span-4 md:col-span-3 sm:text-left">Current Balance</label><div className="col-span-6 sm:col-span-4 md:col-span-3"><Input value={0} readOnly className={desktopInputClass} /></div></div>
                            <div className="mt-3 grid grid-cols-12 gap-2 items-center"><label className="col-span-12 text-xs font-semibold uppercase tracking-[0.14em] text-[#496b88] sm:col-span-4 md:col-span-3">Group/Region</label><div className="col-span-12 sm:col-span-8 md:col-span-9"><SearchableSelect value={group} onValueChange={setGroup} options={groups} placeholder="Select group" /></div></div>
                          </div>
                          <div className="rounded-sm border border-[#9db8cf] bg-white p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]">
                            <p className="mb-3 text-sm font-semibold text-[#1f3f5b]">Contact</p>
                            {([
                              ["Name", "name"],
                              ["Phone", "phone"],
                              ["Mobile", "mobile"],
                              ["Fax", "fax"],
                              ["Email", "email"],
                              ["CNIC", "cnic"],
                            ] as [string, ContactField][]).map(([label, key]) => (
                              <div key={key} className="grid grid-cols-12 gap-2 items-center">
                                <label className="col-span-12 text-xs font-semibold uppercase tracking-[0.14em] text-[#496b88] sm:col-span-4 md:col-span-3">{label}</label>
                                <div className="col-span-12 sm:col-span-8 md:col-span-9">
                                  <Input
                                    value={contact[key]}
                                    onChange={(e) => setContact((prev) => ({ ...prev, [key]: e.target.value }))}
                                    className={desktopInputClass}
                                  />
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                        <div className="col-span-12 space-y-4 lg:col-span-4">
                          <div className="rounded-sm border border-[#9db8cf] bg-white p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]"><p className="mb-2 text-sm font-semibold text-[#1f3f5b]">Address</p><Textarea rows={6} value={address} onChange={(e) => setAddress(e.target.value)} className="rounded-sm border-[#7ca1bf] bg-white text-[#1f3f5b]" /></div>
                          <div className="rounded-sm border border-[#9db8cf] bg-[#eef5fb] p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]">
                            <p className="mb-2 text-sm font-semibold text-[#1f3f5b]">Purchasing Info</p>
                            <div className="grid grid-cols-12 gap-2 items-center"><label className="col-span-5 text-xs font-semibold uppercase tracking-[0.14em] text-[#496b88] md:col-span-4">Payment Terms</label><div className="col-span-7 md:col-span-8"><Input value={purchasing.terms} onChange={(e) => setPurchasing({ ...purchasing, terms: e.target.value })} className={desktopInputClass} /></div></div>
                            <div className="mt-2 grid grid-cols-12 gap-2 items-center"><label className="col-span-5 text-xs font-semibold uppercase tracking-[0.14em] text-[#496b88] md:col-span-4">Discount</label><div className="col-span-7 md:col-span-8"><Input value={purchasing.discount} onChange={(e) => setPurchasing({ ...purchasing, discount: e.target.value })} className={desktopInputClass} /></div></div>
                            <div className="mt-2 grid grid-cols-12 gap-2 items-center"><label className="col-span-5 text-xs font-semibold uppercase tracking-[0.14em] text-[#496b88] md:col-span-4">Credit Limit</label><div className="col-span-7 md:col-span-8"><Input type="number" value={purchasing.creditLimit} onChange={(e) => setPurchasing({ ...purchasing, creditLimit: e.target.value })} step="0.01" className={desktopInputClass} /></div></div>
                          </div>
                          <div className="rounded-sm border border-[#9db8cf] bg-white p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]">
                            <p className="mb-2 text-sm font-semibold text-[#1f3f5b]">Additional Info</p>
                            <div className="grid grid-cols-12 gap-2 items-center"><label className="col-span-5 text-xs font-semibold uppercase tracking-[0.14em] text-[#496b88] md:col-span-4">Price Level</label><div className="col-span-7 md:col-span-8"><SearchableSelect value={priceLevel} onValueChange={setPriceLevel} options={PRICE_LEVELS} placeholder="Select Price Level" /></div></div>
                            <div className="mt-2 grid grid-cols-12 gap-2 items-center"><label className="col-span-5 text-xs font-semibold uppercase tracking-[0.14em] text-[#496b88] md:col-span-4">Display Order No</label><div className="col-span-7 md:col-span-8"><Input type="number" value={additional.displayOrderNo} onChange={(e) => setAdditional({ displayOrderNo: e.target.value })} placeholder="Display order number" className={desktopInputClass} /></div></div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </TabsContent>
                <TabsContent value="history">
                  <div className={desktopWindowClass}>
                    <div className={`${desktopHeaderClass} px-4 py-2`}><h2 className="text-base font-semibold text-[#1f3f5b]">Order History</h2></div>
                    <div className="p-4"><div className="rounded-sm border border-[#9db8cf] bg-white px-4 py-8 text-sm text-[#6b879e]">Order history will appear here.</div></div>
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
