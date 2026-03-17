"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ChevronsLeft, Loader2, Search } from "lucide-react";
import {
  InvoiceSummary,
  qbButtonClass,
  qbHeaderClass,
  qbInputClass,
  SelectOption,
} from "./shared";

type SearchSidebarProps = {
  isOpen: boolean;
  onToggle: () => void;
  customersOptions: SelectOption[];
  invoices: InvoiceSummary[];
  onInvoiceSelect: (id: number) => void;
  hasMoreInvoices: boolean;
  onLoadMoreInvoices: () => void;
  isLoadingMoreInvoices: boolean;
};

export function SearchSidebar({
  isOpen,
  onToggle,
  customersOptions,
  invoices,
  onInvoiceSelect,
  hasMoreInvoices,
  onLoadMoreInvoices,
  isLoadingMoreInvoices,
}: SearchSidebarProps) {
  const [searchCustomer, setSearchCustomer] = useState("0");
  const scrollRef = useRef<HTMLDivElement>(null);

  const handleScroll = useCallback(() => {
    if (!scrollRef.current || !hasMoreInvoices || isLoadingMoreInvoices) return;
    const { scrollTop, scrollHeight, clientHeight } = scrollRef.current;
    if (scrollTop + clientHeight >= scrollHeight - 50) {
      onLoadMoreInvoices();
    }
  }, [hasMoreInvoices, isLoadingMoreInvoices, onLoadMoreInvoices]);

  useEffect(() => {
    const container = scrollRef.current;
    if (container) {
      container.addEventListener("scroll", handleScroll);
      return () => container.removeEventListener("scroll", handleScroll);
    }
  }, [handleScroll]);

  useEffect(() => {
    if (customersOptions.length > 0 && !customersOptions.find((c) => c.value === searchCustomer)) {
      setSearchCustomer(customersOptions[0].value);
    }
  }, [customersOptions, searchCustomer]);

  return (
    <div className={`flex flex-col border-r border-[#7e9fbb] bg-[linear-gradient(180deg,#f5f9fc_0%,#dbe7f2_100%)] transition-all duration-300 ease-in-out ${isOpen ? "w-64" : "w-10"}`}>
      {!isOpen && (
        <div className="flex flex-col items-center justify-center h-full">
          <Button variant="ghost" size="icon" onClick={onToggle} className="h-full w-full rounded-none">
            <Search className="h-5 w-5" />
          </Button>
        </div>
      )}
      {isOpen && (
        <div className="flex flex-col h-full">
          <div className={`flex items-center justify-between border-b px-2 py-2 ${qbHeaderClass}`}>
            <h2 className="text-sm font-semibold text-[#1f3f5b]">Search</h2>
            <Button variant="ghost" size="icon" onClick={onToggle} className="h-7 w-7">
              <ChevronsLeft className="h-5 w-5" />
            </Button>
          </div>
          <div className="space-y-1 p-1.5">
            <div>
              <label className="text-xs font-medium">Order #</label>
              <Input className={qbInputClass} />
            </div>
            <div>
              <label className="text-xs font-medium">Status</label>
              <Select defaultValue="all">
                <SelectTrigger className={`w-full ${qbInputClass}`}><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All</SelectItem>
                  <SelectItem value="open">Open</SelectItem>
                  <SelectItem value="closed">Closed</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs font-medium">Customer</label>
              <Select value={searchCustomer} onValueChange={setSearchCustomer}>
                <SelectTrigger className={`w-full ${qbInputClass}`}><SelectValue /></SelectTrigger>
                <SelectContent>
                  {customersOptions.map((c) => (
                    <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex gap-2">
              <Button className="h-7 flex-1 text-[11px]">Search</Button>
              <Button variant="outline" className={`h-7 flex-1 text-[11px] ${qbButtonClass}`}>Show All</Button>
            </div>
          </div>
          <Separator />
          <div className="grid grid-cols-3 gap-2 border-b border-[#aac0d1] bg-[#eef5fb] p-2 text-[11px] font-semibold text-[#45617a]">
            <div className="col-span-1">Order #</div>
            <div className="col-span-1">Customer</div>
            <div className="col-span-1">Date</div>
          </div>
          <div ref={scrollRef} className="flex-1 overflow-y-auto">
            {invoices.map((inv) => (
              <div
                key={inv.id}
                className="grid cursor-pointer grid-cols-3 gap-2 border-b border-[#d6e2ec] p-2 text-[11px] hover:bg-[#eef5fb]"
                onClick={() => onInvoiceSelect(inv.id)}
                role="button"
                tabIndex={0}
              >
                <div className="col-span-1 truncate">{inv.order_no}</div>
                <div className="col-span-1 truncate">{inv.customer}</div>
                <div className="col-span-1 truncate">{inv.date}</div>
              </div>
            ))}
            {hasMoreInvoices && (
              <div className="p-2 text-center">
                {isLoadingMoreInvoices ? (
                  <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Loading...
                  </div>
                ) : (
                  <Button variant="ghost" size="sm" className={`h-7 w-full text-[11px] ${qbButtonClass}`} onClick={onLoadMoreInvoices}>
                    Load More
                  </Button>
                )}
              </div>
            )}
            {!hasMoreInvoices && invoices.length > 0 && (
              <div className="p-2 text-center text-xs text-muted-foreground">
                All invoices loaded
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
