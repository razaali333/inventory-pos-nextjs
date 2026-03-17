"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import axios from "axios";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Tooltip,
  TooltipProvider,
  TooltipTrigger,
  TooltipContent,
} from "@/components/ui/tooltip";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import {
  User,
  Menu,
  Plus,
  ChevronDown,
  Search,
  Info,
  ShoppingCart,
  Trash2,
  Star,
  Printer,
  X,
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  AlertTriangle,
  Loader2,
} from "lucide-react";

// API Base URL
const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE || "";

// Constants
const MAX_SALES_TABS = 10;
const AUTO_SAVE_INTERVAL = 30000; // 30 seconds
const LOW_STOCK_THRESHOLD = 5;

// Types
type UomPrice = { uom: string; price: number; conv_from: number };

type Product = {
  id: string;
  name: string;
  price: number;
  barcode: string;
  purchaseCost: number;
  qtyOnHand: number;
  uoms?: UomPrice[];
  uom_unit: string;
  unit_name: string;
  conv_from?: number;
};

type CartItem = Product & {
  originalPrice: number;
  price: number;
  uom: string;
  quantity: number;
  discount: number;
  total: number;
  conv_from: number;
  unit_name: string;
};

type SaleSession = {
  id: string;
  invoice_id?: number;
  name: string;
  items: CartItem[];
  customerId: string;
  mode: "sale" | "return";
  invoice_date: string;
  invoice_status: number;
  paymethod: number;
  sale_rep?: string;
  discount_invoice?: number;
};

type Invoice = {
  invoice_id: number;
  invoice_name: string;
  customerName: string;
  invoice_status: number;
  invoice_total: number;
  invoice_date: string;
};

type Customer = {
  value: string;
  label: string;
  cust_acc_id?: number;
};

type SalesRep = {
  value: string;
  label: string;
};

type PaginationInfo = {
  currentPage: number;
  totalPages: number;
  totalRecords: number;
  pageSize: number;
};

// Default customer
const defaultCustomer: Customer = { value: "0", label: "Walk In Customer", cust_acc_id: 0 };

const salesReps: SalesRep[] = [
  { value: "1", label: "Default Rep" },
  { value: "rep-1", label: "Sales Rep 1" },
];

// Helper Components
function HighlightMatch({
  text,
  highlight,
}: {
  text: string;
  highlight: string;
}) {
  if (!highlight.trim()) return <span>{text}</span>;
  const regex = new RegExp(`(${highlight})`, "gi");
  const parts = text.split(regex);
  return (
    <span>
      {parts.map((part, i) =>
        part.toLowerCase() === highlight.toLowerCase() ? (
          <strong key={i}>{part}</strong>
        ) : (
          part
        )
      )}
    </span>
  );
}

function ProductSearch({
  onProductSelect,
}: {
  onProductSelect: (product: Product) => void;
}) {
  const [open, setOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [products, setProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const fetchProducts = async () => {
      if (!searchQuery.trim()) {
        setProducts([]);
        return;
      }

      setIsLoading(true);
      try {
        const response = await axios.get(`${API_BASE_URL}/items/search`, {
          params: {
            q: searchQuery,
            limit: 20,
            page: 1,
          },
        });
        const { items } = response.data;
        const mappedProducts: Product[] = items.map((item: any) => ({
          id: String(item.id || ''),
          name: item.item_name || '',
          price: parseFloat(item.price) || 0,
          barcode: item.barcode || '',
          purchaseCost: parseFloat(item.purchase_cost) || 0,
          qtyOnHand: parseFloat(item.qtyOnHand) || 0,
          uoms: item.uoms || [],
          uom_unit: item.uom_unit || '',
          unit_name: item.unit_name || '',
          conv_from: parseFloat(item.conv_from) || 1,
        }));
        setProducts(mappedProducts);
      } catch (error) {
        console.error("Failed to fetch products:", error);
        toast.error("Failed to search products");
      } finally {
        setIsLoading(false);
      }
    };

    const debounce = setTimeout(fetchProducts, 300);
    return () => clearTimeout(debounce);
  }, [searchQuery]);

  const handleSelect = (product: Product) => {
    onProductSelect(product);
    setSearchQuery("");
    setOpen(false);
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  return (
    <Popover
      open={open}
      onOpenChange={(next) => setOpen(next && searchQuery.length > 0)}
    >
      <PopoverTrigger asChild>
        <div className="relative w-72">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
          <Input
            ref={inputRef}
            placeholder="Select product by search... (F5)"
            className="pl-9 h-9"
            value={searchQuery}
            onChange={(e) => {
              const v = e.target.value;
              setSearchQuery(v);
              setOpen(v.length > 0);
            }}
          />
        </div>
      </PopoverTrigger>
      <PopoverContent
        className="w-[var(--radix-popover-trigger-width)] p-0"
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          requestAnimationFrame(() => inputRef.current?.focus());
        }}
        onCloseAutoFocus={(e) => {
          e.preventDefault();
          requestAnimationFrame(() => inputRef.current?.focus());
        }}
      >
        <Command>
          <CommandList>
            {isLoading ? (
              <CommandEmpty>
                <Loader2 className="h-4 w-4 animate-spin mx-auto" />
              </CommandEmpty>
            ) : products.length === 0 && searchQuery.length > 0 ? (
              <CommandEmpty>No product found.</CommandEmpty>
            ) : (
              <CommandGroup>
                {products.map((product) => (
                  <CommandItem
                    key={product.id}
                    onSelect={() => handleSelect(product)}
                    className="cursor-pointer"
                  >
                    <div className="flex items-center justify-between w-full">
                      <HighlightMatch text={product.name} highlight={searchQuery} />
                      {product.qtyOnHand < LOW_STOCK_THRESHOLD && (
                        <Badge variant="destructive" className="ml-2">
                          Low Stock
                        </Badge>
                      )}
                    </div>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

function LoadInvoicesDialog({
  open,
  onOpenChange,
  onSelectInvoice,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelectInvoice: (invoice: Invoice) => void;
}) {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [filterBy, setFilterBy] = useState("-1");
  const [searchQuery, setSearchQuery] = useState("");
  const [pagination, setPagination] = useState<PaginationInfo>({
    currentPage: 1,
    totalPages: 1,
    totalRecords: 0,
    pageSize: 10,
  });

  const fetchInvoices = useCallback(async (page: number, pageSize: number, filter: string, search: string) => {
    setIsLoading(true);
    try {
      const response = await axios.get(`${API_BASE_URL}/pos/invoices`, {
        params: {
          draw: 1,
          start: (page - 1) * pageSize,
          length: pageSize,
          filterBy: filter,
          search: { value: search },
        },
      });
      const { data, recordsTotal, recordsFiltered } = response.data;
      
      setInvoices(
        data.map((item: any) => ({
          invoice_id: item.id,
          invoice_name: item.title,
          customerName: item.invoice_customer,
          invoice_status: item.status === 'Completed' ? 2 : item.status === 'Held' ? 0 : 1,
          invoice_total: parseFloat(item.invoice_total) || 0,
          invoice_date: item.invoice_date,
        }))
      );
      
      setPagination({
        currentPage: page,
        totalPages: Math.ceil((recordsFiltered || recordsTotal) / pageSize),
        totalRecords: recordsFiltered || recordsTotal,
        pageSize: pageSize,
      });
    } catch (error) {
      console.error("Failed to fetch invoices:", error);
      toast.error("Failed to fetch invoices");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) {
      fetchInvoices(1, pagination.pageSize, filterBy, searchQuery);
    }
  }, [open, filterBy]);

  const handleSearch = useCallback(() => {
    fetchInvoices(1, pagination.pageSize, filterBy, searchQuery);
  }, [searchQuery, filterBy, pagination.pageSize, fetchInvoices]);

  useEffect(() => {
    const debounce = setTimeout(() => {
      if (open && searchQuery) {
        handleSearch();
      }
    }, 500);
    return () => clearTimeout(debounce);
  }, [searchQuery, open]);

  const handlePageChange = (page: number) => {
    fetchInvoices(page, pagination.pageSize, filterBy, searchQuery);
  };

  const handlePageSizeChange = (size: string) => {
    const newSize = parseInt(size);
    fetchInvoices(1, newSize, filterBy, searchQuery);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-5xl bg-slate-100 p-0 max-h-[90vh]">
        <DialogHeader className="p-4 bg-white shadow-sm">
          <DialogTitle>Load Invoices (F3)</DialogTitle>
        </DialogHeader>
        <div className="p-4 overflow-auto">
          <div className="bg-white p-3 rounded-md shadow-sm">
            <div className="flex items-center justify-between mb-4 gap-4">
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1 text-sm">
                  <Label>Filter By:</Label>
                  <Select value={filterBy} onValueChange={setFilterBy}>
                    <SelectTrigger className="h-9 w-[150px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="-1">All</SelectItem>
                      <SelectItem value="0">Held</SelectItem>
                      <SelectItem value="1">Draft</SelectItem>
                      <SelectItem value="2">Completed</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex items-center gap-1 text-sm">
                  <Label>Show</Label>
                  <Select 
                    value={String(pagination.pageSize)} 
                    onValueChange={handlePageSizeChange}
                  >
                    <SelectTrigger className="h-9 w-[80px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="10">10</SelectItem>
                      <SelectItem value="25">25</SelectItem>
                      <SelectItem value="50">50</SelectItem>
                      <SelectItem value="100">100</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="flex items-center gap-1 text-sm">
                <Label>Search:</Label>
                <Input
                  placeholder="Search Invoices..."
                  className="h-9 w-[200px]"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
            </div>
            
            {isLoading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-8 w-8 animate-spin text-blue-500" />
              </div>
            ) : (
              <>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>No.</TableHead>
                      <TableHead>Name</TableHead>
                      <TableHead>Customer</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Amount</TableHead>
                      <TableHead>Date</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {invoices.length > 0 ? (
                      invoices.map((invoice, index) => (
                        <TableRow
                          key={invoice.invoice_id}
                          onClick={() => onSelectInvoice(invoice)}
                          className="cursor-pointer hover:bg-blue-50"
                        >
                          <TableCell>
                            {(pagination.currentPage - 1) * pagination.pageSize + index + 1}
                          </TableCell>
                          <TableCell>{invoice.invoice_name}</TableCell>
                          <TableCell>{invoice.customerName}</TableCell>
                          <TableCell>
                            <Badge 
                              variant={
                                invoice.invoice_status === 0 
                                  ? "secondary" 
                                  : invoice.invoice_status === 1 
                                  ? "outline" 
                                  : "default"
                              }
                            >
                              {invoice.invoice_status === 0 
                                ? "Held" 
                                : invoice.invoice_status === 1 
                                ? "Draft" 
                                : "Completed"}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            {typeof invoice.invoice_total === 'number' && !isNaN(invoice.invoice_total)
                              ? invoice.invoice_total.toFixed(2)
                              : '0.00'}
                          </TableCell>
                          <TableCell>{invoice.invoice_date}</TableCell>
                        </TableRow>
                      ))
                    ) : (
                      <TableRow>
                        <TableCell colSpan={6} className="text-center py-8 text-gray-500">
                          No matching records found
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
                
                <div className="flex items-center justify-between mt-4 text-sm">
                  <div className="text-gray-600">
                    Showing {(pagination.currentPage - 1) * pagination.pageSize + 1} to{" "}
                    {Math.min(pagination.currentPage * pagination.pageSize, pagination.totalRecords)} of{" "}
                    {pagination.totalRecords} entries
                  </div>
                  <div className="flex items-center gap-1">
                    <Button 
                      variant="outline" 
                      size="sm"
                      onClick={() => handlePageChange(1)}
                      disabled={pagination.currentPage === 1}
                    >
                      <ChevronsLeft className="h-4 w-4" />
                    </Button>
                    <Button 
                      variant="outline" 
                      size="sm"
                      onClick={() => handlePageChange(pagination.currentPage - 1)}
                      disabled={pagination.currentPage === 1}
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </Button>
                    <span className="px-3 py-1 text-sm">
                      Page {pagination.currentPage} of {pagination.totalPages}
                    </span>
                    <Button 
                      variant="outline" 
                      size="sm"
                      onClick={() => handlePageChange(pagination.currentPage + 1)}
                      disabled={pagination.currentPage === pagination.totalPages}
                    >
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                    <Button 
                      variant="outline" 
                      size="sm"
                      onClick={() => handlePageChange(pagination.totalPages)}
                      disabled={pagination.currentPage === pagination.totalPages}
                    >
                      <ChevronsRight className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
        <DialogFooter className="p-4 bg-white border-t">
          <DialogClose asChild>
            <Button variant="outline">Close (ESC)</Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function PaymentDialog({
  open,
  onOpenChange,
  invoiceTotal,
  onPaid,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  invoiceTotal: number;
  onPaid: (paidAmount: number, discount: number, payMethod: string) => void;
}) {
  const [payMethod, setPayMethod] = useState("1");
  const [discountRs, setDiscountRs] = useState(0);
  const [discountPercent, setDiscountPercent] = useState(0);
  const [tenderedAmount, setTenderedAmount] = useState(0);
  const tenderedInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setDiscountRs(0);
      setDiscountPercent(0);
      setTenderedAmount(invoiceTotal > 0 ? invoiceTotal : 0);
      setTimeout(() => tenderedInputRef.current?.focus(), 100);
    }
  }, [open, invoiceTotal]);

  const dueAmount = Math.max(0, invoiceTotal - discountRs);
  const changeAmount = Math.max(0, tenderedAmount - dueAmount);

  const handleDiscountRsChange = (value: number) => {
    const v = value || 0;
    setDiscountRs(v);
    if (invoiceTotal > 0) setDiscountPercent((v / invoiceTotal) * 100);
  };

  const handleDiscountPercentChange = (value: number) => {
    const v = value || 0;
    setDiscountPercent(v);
    if (invoiceTotal > 0) setDiscountRs(invoiceTotal * (v / 100));
  };

  const handlePay = () => {
    if (tenderedAmount < dueAmount) {
      toast.error("Tendered amount must be greater than or equal to due amount");
      return;
    }
    onPaid(dueAmount, discountRs, payMethod);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md bg-white">
        <DialogHeader>
          <DialogTitle className="text-2xl font-semibold">Payment (F4)</DialogTitle>
        </DialogHeader>
        <div className="py-4 space-y-4">
          <div className="grid grid-cols-3 items-center gap-4">
            <Label className="text-right">Invoice Total :</Label>
            <Input
              value={invoiceTotal.toFixed(2)}
              readOnly
              className="col-span-2 bg-slate-100"
            />
          </div>
          <div className="grid grid-cols-3 items-center gap-4">
            <Label className="text-right">Pay Method :</Label>
            <Select value={payMethod} onValueChange={setPayMethod}>
              <SelectTrigger className="col-span-2">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="1">Cash</SelectItem>
                <SelectItem value="2">Card</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-3 items-center gap-4">
            <Label className="text-right">Discount :</Label>
            <div className="col-span-2 grid grid-cols-2 gap-2">
              <Input
                type="number"
                placeholder="Discount in Rs."
                value={discountRs || ""}
                onChange={(e) => handleDiscountRsChange(parseFloat(e.target.value))}
              />
              <Input
                type="number"
                placeholder="Discount in %"
                value={discountPercent || ""}
                onChange={(e) =>
                  handleDiscountPercentChange(parseFloat(e.target.value))
                }
              />
            </div>
          </div>
          <div className="grid grid-cols-3 items-center gap-4">
            <Label className="text-right">Due :</Label>
            <Input
              value={dueAmount.toFixed(2)}
              readOnly
              className="col-span-2 bg-slate-100 ring-2 ring-blue-500 font-bold"
            />
          </div>
          <div className="grid grid-cols-3 items-center gap-4">
            <Label className="text-right font-bold text-lg">Tendered :</Label>
            <Input
              ref={tenderedInputRef}
              type="number"
              value={tenderedAmount || ""}
              onChange={(e) => setTenderedAmount(parseFloat(e.target.value) || 0)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handlePay();
              }}
              className="col-span-2 font-bold text-lg h-12"
            />
          </div>
          <div className="grid grid-cols-3 items-center gap-4">
            <Label className="text-right">Change :</Label>
            <Input
              value={changeAmount.toFixed(2)}
              readOnly
              className="col-span-2 bg-slate-100 text-lg font-semibold"
            />
          </div>
        </div>
        <DialogFooter>
          <Button
            onClick={handlePay}
            className="bg-blue-500 hover:bg-blue-600 text-white"
          >
            Pay (Enter)
          </Button>
          <DialogClose asChild>
            <Button variant="outline">Close (ESC)</Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function PrintPreview({
  open,
  onClose,
  onNextOrder,
  onPrint,
  data,
}: {
  open: boolean;
  onClose: () => void;
  onNextOrder: () => void;
  onPrint: () => void;
  data: {
    invoiceNo: string;
    items: CartItem[];
    totals: { subTotal: number; discount: number; grand: number };
    customer: string;
  };
}) {
  const ref = useRef<HTMLDivElement>(null);
  
  useEffect(() => {
    if (open) ref.current?.focus();
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 flex"
      onKeyDown={(e) => e.key === "Escape" && onClose()}
    >
      <div className="relative bg-[#f5f6f7] flex-1 p-6 overflow-auto">
        <div className="mx-auto mt-6 w-[520px] bg-white shadow rounded" id="print-content">
          <div className="p-6 text-xs font-mono leading-5">
            <div className="flex justify-between mb-2">
              <div>
                <div className="font-bold">Green Pharmacy & Surgical</div>
                <div>Main Bazar Thana Road Near</div>
                <div>Category "D" Hospital Wari</div>
                <div>Distt: Dir Upper</div>
                <div>Contact: User 1</div>
                <div className="mt-1">Customer: {data.customer}</div>
              </div>
              <div className="text-right">
                <div>Invoice#: {data.invoiceNo}</div>
                <div>
                  Date:{" "}
                  {new Date().toLocaleString("en-GB", {
                    day: "2-digit",
                    month: "2-digit",
                    year: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </div>
              </div>
            </div>
            <div className="border-t border-b border-dotted py-1 my-2 font-bold">
              Description
              <span className="float-right w-[180px] text-right">
                Qty&nbsp;&nbsp;Rate&nbsp;&nbsp;Amount
              </span>
            </div>
            {data.items.length === 0 ? (
              <div className="py-2">No items.</div>
            ) : (
              data.items.map((it) => (
                <div key={it.id} className="py-0.5">
                  <div className="flex">
                    <div className="flex-1">{it.name}</div>
                    <div className="w-[180px] text-right">
                      {Math.abs(it.quantity)}&nbsp;&nbsp;
                      {it.price.toFixed(2)}&nbsp;&nbsp;
                      {it.total.toFixed(2)}
                    </div>
                  </div>
                  <div className="text-[11px] text-gray-600">
                    {it.uom} @ {it.price.toFixed(2)} / {it.uom}
                  </div>
                </div>
              ))
            )}
            <div className="mt-2 border-t border-dotted pt-2">
              <div className="flex justify-between">
                <span>Subtotal :</span>
                <span>{data.totals.subTotal.toFixed(2)} Rs.</span>
              </div>
              <div className="flex justify-between">
                <span>Discount on Invoice:</span>
                <span>{data.totals.discount.toFixed(2)} Rs.</span>
              </div>
              <div className="flex justify-between font-bold">
                <span>Total:</span>
                <span>{data.totals.grand.toFixed(2)} Rs.</span>
              </div>
            </div>
            <div className="text-center mt-6 text-[11px]">
              Developed by Aursoft — www.aursoft.com — Contact: 03458989246
            </div>
          </div>
        </div>
        <div className="fixed left-0 right-0 bottom-0 bg-white/90 backdrop-blur border-t p-3 print:hidden">
          <div className="max-w-[980px] mx-auto flex gap-3 justify-between">
            <div className="flex gap-2">
              <Button variant="outline" className="h-14 w-28" onClick={onClose}>
                <ArrowLeft className="mr-2 h-5 w-5" />
                Back
              </Button>
              <Button variant="outline" className="h-14 w-28" onClick={onPrint}>
                <Printer className="mr-2 h-5 w-5" />
                Print
              </Button>
              <Button variant="outline" className="h-14 w-36" onClick={() => {
                onPrint();
                setTimeout(onNextOrder, 500);
              }}>
                <Printer className="mr-2 h-5 w-5" />
                Print & Next
              </Button>
              <Button variant="outline" className="h-14 w-36" onClick={onNextOrder}>
                Next Order
                <ArrowRight className="ml-2 h-5 w-5" />
              </Button>
            </div>
            <Button variant="destructive" className="h-14 w-28" onClick={onClose}>
              <X className="mr-2 h-5 w-5" />
              Cancel
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

// Main POSPage Component
export default function POSPage() {
  const [sales, setSales] = useState<SaleSession[]>([]);
  const [activeSaleId, setActiveSaleId] = useState<string | null>(null);
  const [activeSalesRep, setActiveSalesRep] = useState("1");
  const [barcode, setBarcode] = useState("");
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [numpadMode, setNumpadMode] = useState<"qty" | "price" | "disc">("qty");
  const [numpadInput, setNumpadInput] = useState("");
  const [isNewEntry, setIsNewEntry] = useState(true);
  const [isRenameDialogOpen, setIsRenameDialogOpen] = useState(false);
  const [renameInput, setRenameInput] = useState("");
  const [isLoadInvoiceDialogOpen, setIsLoadInvoiceDialogOpen] = useState(false);
  const [isPaymentDialogOpen, setIsPaymentDialogOpen] = useState(false);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [lastCompletedAmount, setLastCompletedAmount] = useState(0);
  const [invoiceNo, setInvoiceNo] = useState<string | null>(null);
  const [customers, setCustomers] = useState<Customer[]>([defaultCustomer]);
  const [customersLoaded, setCustomersLoaded] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);

  const barcodeInputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  const activeSale = sales.find((s) => s.id === activeSaleId);
  const cartItems = activeSale ? activeSale.items : [];
  const total = cartItems.reduce((acc, item) => acc + (item.total || 0), 0);
  const totalPurchaseCost = cartItems.reduce(
    (acc, item) => acc + ((item.purchaseCost || 0) * Math.abs(item.quantity || 0)),
    0
  );
  const totalProfit = total - totalPurchaseCost;

  // Initialize new sale on mount
  useEffect(() => {
    if (sales.length === 0) handleNewSale();
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't trigger if user is typing in an input
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }

      switch(e.key) {
        case 'F1':
          e.preventDefault();
          handleNewSale();
          break;
        case 'F2':
          e.preventDefault();
          handleHoldInvoice();
          break;
        case 'F3':
          e.preventDefault();
          setIsLoadInvoiceDialogOpen(true);
          break;
        case 'F4':
          e.preventDefault();
          if (total > 0) setIsPaymentDialogOpen(true);
          break;
        case 'F5':
          e.preventDefault();
          document.querySelector<HTMLInputElement>('input[placeholder*="Select product"]')?.focus();
          break;
        case 'F9':
          e.preventDefault();
          if (selectedItemId) handleRemoveItem(selectedItemId);
          break;
        case 'Escape':
          e.preventDefault();
          setIsPaymentDialogOpen(false);
          setIsLoadInvoiceDialogOpen(false);
          setIsRenameDialogOpen(false);
          setIsPreviewOpen(false);
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [total, selectedItemId, activeSale]);

  // Auto-save draft every 30 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      if (activeSale && cartItems.length > 0 && activeSale.invoice_status === 1) {
        handleSaveSale();
      }
    }, AUTO_SAVE_INTERVAL);
    return () => clearInterval(interval);
  }, [activeSale, cartItems]);

  // Focus barcode input after dialogs close
  useEffect(() => {
    if (!isPaymentDialogOpen && !isLoadInvoiceDialogOpen && !isPreviewOpen) {
      setTimeout(() => barcodeInputRef.current?.focus(), 100);
    }
  }, [isPaymentDialogOpen, isLoadInvoiceDialogOpen, isPreviewOpen]);

  const loadCustomers = async () => {
    if (customersLoaded) return;
    
    try {
      const response = await axios.get(`${API_BASE_URL}/customers/allCustomers`);
      const fetchedCustomers = response.data.data || response.data || [];
      
      const mappedCustomers: Customer[] = fetchedCustomers.map((customer: any) => ({
        value: String(customer.cust_id || customer.id),
        label: customer.cust_name || customer.name,
        cust_acc_id: customer.cust_acc_id || customer.account_id,
      }));
      
      setCustomers([defaultCustomer, ...mappedCustomers]);
      setCustomersLoaded(true);
      toast.success("Customers loaded successfully");
    } catch (error) {
      console.error("Failed to fetch customers:", error);
      toast.error("Failed to load customers");
    }
  };

  const updateActiveSale = (data: Partial<SaleSession>) => {
    if (!activeSaleId) return;
    setSales((prev) => {
      const idx = prev.findIndex((s) => s.id === activeSaleId);
      if (idx === -1) return prev;
      const copy = [...prev];
      copy[idx] = { ...copy[idx], ...data };
      return copy;
    });
  };

  const saveInvoice = async (data: any) => {
    setIsSaving(true);
    try {
      const response = await axios.post(`${API_BASE_URL}/pos/pos-invoice`, data, {
        headers: { "Content-Type": "application/json" },
      });
      if (!response.data.success) {
        throw new Error(response.data.message || "Failed to save invoice");
      }
      return response.data.data;
    } catch (error: any) {
      console.error("Error saving invoice:", error);
      toast.error(error.message || "Failed to save invoice");
      throw error;
    } finally {
      setIsSaving(false);
    }
  };

  const handleNewSale = async () => {
    if (sales.length >= MAX_SALES_TABS) {
      toast.error(`Maximum ${MAX_SALES_TABS} invoices allowed. Please hold or complete some invoices.`);
      return;
    }

    const newSaleId = `sale-${Date.now()}`;
    const invoiceDate = new Date().toISOString().split("T")[0];
    const newSale: SaleSession = {
      id: newSaleId,
      name: `Untitled ${sales.length + 1}`,
      items: [],
      customerId: "0",
      mode: "sale",
      invoice_date: invoiceDate,
      invoice_status: 1,
      paymethod: 1,
    };

    try {
      const result = await saveInvoice({
        action: "new",
        invoice_name: newSale.name,
        cust_id: newSale.customerId,
        invoice_date: newSale.invoice_date,
        invoice_status: newSale.invoice_status,
        paymethod: newSale.paymethod,
      });
      setSales((prev) => [
        ...prev,
        { ...newSale, invoice_id: result.curInvoice_no },
      ]);
      setActiveSaleId(newSaleId);
      setInvoiceNo(String(result.invoice_no || ''));
      toast.success("New invoice created");
    } catch (error) {
      // Error handled in saveInvoice
    }
  };

  const handleRenameSale = async () => {
    if (!renameInput.trim() || !activeSaleId || !activeSale) return;
    try {
      await saveInvoice({
        action: "rename",
        invoice_id: activeSale.invoice_id,
        invoice_name: renameInput.trim(),
        invoice_date: activeSale.invoice_date,
      });
      setSales((prev) =>
        prev.map((s) =>
          s.id === activeSaleId ? { ...s, name: renameInput.trim() } : s
        )
      );
      setIsRenameDialogOpen(false);
      toast.success("Invoice renamed");
    } catch (error) {
      // Error handled in saveInvoice
    }
  };

  const handleDeleteSale = async () => {
    if (!activeSaleId || !activeSale?.invoice_id) return;
    
    setDeleteDialogOpen(false);
    
    try {
      const isDraft = activeSale.invoice_status === 1 || activeSale.invoice_status === 0;
      
      await saveInvoice({
        action: isDraft ? "del_draft" : "del_invoice",
        invoice_id: activeSale.invoice_id,
      });
      
      const remaining = sales.filter((s) => s.id !== activeSaleId);
      setSales(remaining);
      if (remaining.length > 0) setActiveSaleId(remaining[0].id);
      else handleNewSale();
      
      toast.success("Invoice deleted");
    } catch (error) {
      // Error handled in saveInvoice
    }
  };

  const handleHoldInvoice = async () => {
    if (!activeSale || !activeSale.invoice_id) {
      toast.error("No active invoice to hold");
      return;
    }
    
    if (cartItems.length === 0) {
      toast.error("Cannot hold empty invoice");
      return;
    }
    
    try {
      const salesDetail = activeSale.items.map((item) => ({
        id: item.id,
        name: item.name,
        quantity: Math.abs(item.quantity),
        conv_from: item.conv_from || 1,
        price: item.originalPrice,
        a_price: item.price,
        discount: item.discount,
        uom_unit: item.uom_unit,
        unit_name: item.unit_name,
      }));
      
      await saveInvoice({
        action: "hold",
        invoice_id: activeSale.invoice_id,
        invoice_total: total,
        invoice_status: 0,
        invoice_date: activeSale.invoice_date,
        cust_id: activeSale.customerId,
        invoice_name: activeSale.name,
        sales_detail: JSON.stringify(salesDetail),
      });
      
      updateActiveSale({ invoice_status: 0 });
      
      toast.success("Invoice held successfully! Load it later from held invoices.");
      
      await handleNewSale();
    } catch (error) {
      // Error handled in saveInvoice
    }
  };

  const handleSaveSale = async () => {
    if (!activeSale || !activeSale.invoice_id || cartItems.length === 0) return;
    
    try {
      const salesDetail = activeSale.items.map((item) => ({
        id: item.id,
        name: item.name,
        quantity: Math.abs(item.quantity),
        conv_from: item.conv_from || 1,
        price: item.originalPrice,
        a_price: item.price,
        discount: item.discount,
        uom_unit: item.uom_unit,
        unit_name: item.unit_name,
      }));
      
      await saveInvoice({
        action: "sale",
        invoice_id: activeSale.invoice_id,
        invoice_total: total,
        invoice_paid: 0,
        invoice_status: 1,
        invoice_date: activeSale.invoice_date,
        cust_id: activeSale.customerId,
        sales_detail: JSON.stringify(salesDetail),
      });
    } catch (error) {
      // Error handled in saveInvoice
    }
  };

  const handleCompleteSale = async (
    paidAmount: number,
    discount: number,
    payMethod: string
  ) => {
    if (!activeSale || !activeSale.invoice_id) return;
    
    try {
      const salesDetail = activeSale.items.map((item) => ({
        id: item.id,
        name: item.name,
        quantity: Math.abs(item.quantity),
        conv_from: item.conv_from || 1,
        price: item.originalPrice,
        a_price: item.price,
        discount: item.discount,
        uom_unit: item.uom_unit,
        unit_name: item.unit_name,
      }));
      
      const result = await saveInvoice({
        action: "complete",
        invoice_id: activeSale.invoice_id,
        invoice_total: total,
        invoice_paid: paidAmount,
        invoice_status: 2,
        invoice_date: activeSale.invoice_date,
        cust_id: activeSale.customerId,
        sale_rep: activeSalesRep,
        discount_invoice: discount,
        paymethod: payMethod,
        salereturn: activeSale.mode === "return" ? "true" : "false",
        sales_detail: JSON.stringify(salesDetail),
        returnMode: activeSale.mode === "return" ? "true" : "",
      });
      
      updateActiveSale({ discount_invoice: discount });
      
      setInvoiceNo(String(result.invoice_no));
      setLastCompletedAmount(result.last_completed || 0);
      setIsPreviewOpen(true);
      
      toast.success("Invoice completed successfully!");
    } catch (error) {
      // Error handled in saveInvoice
    }
  };

const handleLoadInvoice = async (invoice: Invoice) => {
  try {
    const response = await axios.get(
      `${API_BASE_URL}/pos/invoices/${invoice.invoice_id}`
    );
    const invoiceData = response.data.data;
     // Generate a unique ID using timestamp to avoid collisions
    const uniqueId = `sale-${invoice.invoice_id}-${Date.now()}`;
    const newSale: SaleSession = {
      id: uniqueId,
      invoice_id: invoice.invoice_id,
      name: invoice.invoice_name,
      items: invoiceData.items.map((item: any) => ({
        id: String(item.inv_item_id || ''),
        name: item.inv_item_name || '',
        price: parseFloat(item.inv_item_price) || 0,
        originalPrice: parseFloat(item.inv_item_price) || 0,
        barcode: item.barcode || '', // Now properly mapped
        purchaseCost: (parseFloat(item.item_purchase_price) || 0) / (parseFloat(item.conv_from) || 1),
        qtyOnHand: parseFloat(item.qty_on_hand) || 0, // Now properly mapped
        uom: item.unit_name || '',
        uom_unit: item.unit_id || '',
        unit_name: item.unit_name || '',
        conv_from: parseFloat(item.conv_from) || 1,
        quantity: invoiceData.salereturn ? -(parseFloat(item.item_quantity) || 0) : (parseFloat(item.item_quantity) || 0),
        discount: parseFloat(item.inv_item_discount) || 0,
        total: parseFloat(item.inv_item_subTotal) || 0,
        uoms: [], // Will be populated if needed
      })),
      customerId: invoiceData.cust_id || "0",
      mode: invoiceData.salereturn ? "return" : "sale",
      invoice_date: invoice.invoice_date,
      invoice_status: invoice.invoice_status,
      paymethod: invoiceData.payment_method,
      sale_rep: invoiceData.salesrep_id,
      discount_invoice: parseFloat(invoiceData.discount_invoice) || 0,
    };
    
    setSales((prev) => [...prev, newSale]);
    setActiveSaleId(newSale.id);
    setIsLoadInvoiceDialogOpen(false);
    setInvoiceNo(String(invoiceData.invoice_no || ''));
    
    toast.success("Invoice loaded successfully");
  } catch (error) {
    console.error("Failed to load invoice:", error);
    toast.error("Failed to load invoice");
  }
};

  const addProductToCart = (product: Product) => {
    if (!activeSale) return;
    
    // Check low stock warning
    if (product.qtyOnHand < LOW_STOCK_THRESHOLD && activeSale.mode === 'sale') {
      toast.warning(`Low stock: Only ${product.qtyOnHand} ${product.unit_name} remaining for ${product.name}`, {
        duration: 3000,
      });
    }
    
    const quantityChange = activeSale.mode === "return" ? -1 : 1;
    const uoms = product.uoms || [{ uom: product.unit_name || '', price: product.price || 0, conv_from: 1 }];
    const defaultUom = uoms[0] || { uom: '', price: 0, conv_from: 1 };

    const existingItem = activeSale.items.find((i) => i.id === product.id);
    if (existingItem) {
      updateActiveSale({
        items: activeSale.items.map((i) =>
          i.id === product.id
            ? {
                ...i,
                quantity: (i.quantity || 0) + quantityChange,
                total: ((i.quantity || 0) + quantityChange) * (i.price || 0),
              }
            : i
        ),
      });
    } else {
      updateActiveSale({
        items: [
          ...activeSale.items,
          {
            ...product,
            uom: defaultUom.uom || '',
            price: defaultUom.price || 0,
            originalPrice: defaultUom.price || 0,
            quantity: quantityChange,
            discount: 0,
            total: (defaultUom.price || 0) * quantityChange,
            conv_from: defaultUom.conv_from || 1,
            unit_name: product.unit_name || '',
            uom_unit: product.uom_unit || '',
          },
        ],
      });
    }

    setSelectedItemId(product.id);
    setNumpadMode("qty");
    setIsNewEntry(true);
    handleSaveSale();
  };

  const handleChangeItemUom = (itemId: string, newUom: string) => {
    if (!activeSale) return;
    const prod = cartItems.find((p) => p.id === itemId);
    if (!prod) return;
    const u = (prod.uoms || []).find((x) => x.uom === newUom);
    if (!u) return;

    updateActiveSale({
      items: activeSale.items.map((it) =>
        it.id !== itemId
          ? it
          : {
              ...it,
              uom: newUom,
              originalPrice: u.price,
              price: u.price,
              discount: 0,
              total: u.price * it.quantity,
              conv_from: u.conv_from,
              unit_name: u.uom,
            }
      ),
    });
    handleSaveSale();
  };

  const handleRemoveItem = (itemId: string) => {
    if (!activeSale) return;
    const remaining = activeSale.items.filter((i) => i.id !== itemId);
    updateActiveSale({ items: remaining });
    if (selectedItemId === itemId) {
      setSelectedItemId(remaining[0]?.id ?? null);
      setNumpadInput("");
      setIsNewEntry(true);
    }
    handleSaveSale();
    toast.success("Item removed from cart");
  };

  const handleNumpadClick = (key: string) => {
    if (!selectedItemId || !activeSale) return;

    if (key === "Delete") {
      if (numpadMode === "qty") {
        const itm = activeSale.items.find((i) => i.id === selectedItemId);
        if (itm && Math.abs(itm.quantity) === 1) {
          handleRemoveItem(selectedItemId);
          return;
        }
      }
      setNumpadInput((prev) => prev.slice(0, -1));
      return;
    }

    if (["Qty", "Disc", "Price"].includes(key)) {
      setNumpadMode(key.toLowerCase() as "qty" | "price" | "disc");
      setIsNewEntry(true);
    } else {
      if (isNewEntry) {
        setNumpadInput(key === "." ? "0." : key);
        setIsNewEntry(false);
      } else {
        setNumpadInput((prev) => {
          if (key === "." && prev.includes(".")) return prev;
          return prev + key;
        });
      }
    }
  };

  const handleToggleReturnMode = () => {
    if (!activeSale) return;
    const newMode = activeSale.mode === "sale" ? "return" : "sale";
    const mult = newMode === "return" ? -1 : 1;
    updateActiveSale({
      mode: newMode,
      items: activeSale.items.map((it) => ({
        ...it,
        quantity: Math.abs(it.quantity) * mult,
        total: Math.abs(it.total) * mult,
      })),
    });
    handleSaveSale();
    toast.info(`Switched to ${newMode === "return" ? "return" : "sale"} mode`);
  };

  const handleNextOrder = async () => {
    if (!activeSale?.invoice_id) return;
    
    try {
      const remaining = sales.filter((s) => s.id !== activeSaleId);
      setSales(remaining);
      
      await handleNewSale();
      setIsPreviewOpen(false);
    } catch (error) {
      console.error("Failed to process next order:", error);
      toast.error("Failed to start next order");
    }
  };

  const handlePrint = () => {
    const printContent = document.getElementById('print-content');
    if (!printContent) return;
    
    const printWindow = window.open('', '', 'height=600,width=800');
    if (!printWindow) return;
    
    printWindow.document.write('<html><head><title>Print Invoice</title>');
    printWindow.document.write('<style>body{font-family:monospace;font-size:12px;}</style>');
    printWindow.document.write('</head><body>');
    printWindow.document.write(printContent.innerHTML);
    printWindow.document.write('</body></html>');
    printWindow.document.close();
    printWindow.print();
  };

  const handleClose = () => {
    const hasItems = (activeSale?.items?.length ?? 0) > 0;
    if (hasItems && !window.confirm("Invoice has items. Close and go home?"))
      return;
    router.push("/");
  };

  const handleBarcodeScan = async () => {
    if (!barcode.trim()) return;
    
    try {
      const response = await axios.get(`${API_BASE_URL}/items/search`, {
        params: {
          search_barcode: barcode.trim(),
          limit: 1,
          page: 1,
        },
      });
      const { items } = response.data;
      
      if (items && items.length > 0) {
        const item = items[0];
        const product: Product = {
          id: String(item.id || ''),
          name: item.item_name || '',
          price: parseFloat(item.price) || 0,
          barcode: item.barcode || '',
          purchaseCost: parseFloat(item.purchase_cost) || 0,
          qtyOnHand: parseFloat(item.qtyOnHand) || 0,
          uoms: item.uoms || [],
          uom_unit: item.uom_unit || '',
          unit_name: item.unit_name || '',
          conv_from: parseFloat(item.conv_from) || 1,
        };
        addProductToCart(product);
        toast.success(`${product.name} added to cart`);
      } else {
        toast.error("Product not found");
      }
    } catch (error) {
      console.error("Failed to scan barcode:", error);
      toast.error("Failed to find product by barcode");
    }
    setBarcode("");
  };

  useEffect(() => {
    if (!selectedItemId || !activeSaleId) return;

    const value = parseFloat(numpadInput) || 0;

    setSales((prev) => {
      const idx = prev.findIndex((s) => s.id === activeSaleId);
      if (idx === -1) return prev;

      const sale = prev[idx];
      let changed = false;

      const items = sale.items.map((item) => {
        if (item.id !== selectedItemId) return item;

        const next = { ...item };

        if (numpadInput === "") {
          if (numpadMode === "qty") next.quantity = 0;
          else if (numpadMode === "price") next.price = 0;
          else if (numpadMode === "disc") next.discount = 0;
        } else {
          if (numpadMode === "qty") {
            const abs = Math.abs(value);
            next.quantity = sale.mode === "return" ? -abs : abs;
          } else if (numpadMode === "price") {
            next.price = value;
            next.discount =
              item.originalPrice > 0 && value < item.originalPrice
                ? ((item.originalPrice - value) / item.originalPrice) * 100
                : 0;
          } else if (numpadMode === "disc") {
            const d = value >= 0 && value <= 100 ? value : 0;
            next.discount = d;
            next.price = item.originalPrice * (1 - d / 100);
          }
        }

        next.total = next.quantity * next.price;

        if (
          next.quantity === item.quantity &&
          next.price === item.price &&
          next.discount === item.discount &&
          next.total === item.total
        ) {
          return item;
        }

        changed = true;
        return next;
      });

      if (!changed) return prev;

      const copy = [...prev];
      copy[idx] = { ...sale, items };
      return copy;
    });
  }, [numpadInput, selectedItemId, numpadMode, activeSaleId]);

  useEffect(() => {
    if (!selectedItemId) {
      if (numpadInput !== "") setNumpadInput("");
      return;
    }
    const selected = cartItems.find((i) => i.id === selectedItemId);
    if (!selected) return;

    const next =
      numpadMode === "qty"
        ? String(Math.abs(selected.quantity))
        : numpadMode === "price"
        ? String(selected.price)
        : String(selected.discount);

    if (next !== numpadInput) {
      setNumpadInput(next);
      setIsNewEntry(true);
    }
  }, [selectedItemId, numpadMode]);

  const previewData = {
    invoiceNo: invoiceNo || "N/A",
    items: cartItems,
    totals: {
      subTotal: total,
      discount: activeSale?.discount_invoice || 0,
      grand: total - (activeSale?.discount_invoice || 0),
    },
    customer:
      customers.find((c) => c.value === (activeSale?.customerId ?? "0"))
        ?.label ?? "Walk In Customer",
  };

  return (
    <TooltipProvider>
      <div className="h-screen w-screen bg-slate-100 flex flex-col font-sans">
        <header className="flex items-center justify-between bg-white/80 backdrop-blur-sm border-b px-4 py-1.5 shadow-sm">
          <div className="flex items-center gap-4">
            <h1 className="text-xl font-bold text-blue-600">Inventory POS</h1>
            <div className="flex items-center gap-2 text-sm text-gray-600">
              <User className="h-4 w-4" />
              <span>User 1</span>
            </div>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={() => setIsLoadInvoiceDialogOpen(true)}
              title="Load Invoices (F3)"
            >
              <Menu className="h-5 w-5" />
            </Button>
            {isSaving && (
              <Badge variant="secondary" className="animate-pulse">
                <Loader2 className="h-3 w-3 mr-1 animate-spin" />
                Saving...
              </Badge>
            )}
          </div>
          <div className="flex items-center gap-1">
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 text-gray-600 cursor-pointer"
                  onClick={handleNewSale}
                  disabled={sales.length >= MAX_SALES_TABS}
                >
                  <Plus className="h-5 w-5" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>New Invoice (F1)</TooltipContent>
            </Tooltip>
            {sales.map((sale) => (
              <DropdownMenu key={sale.id}>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant={activeSaleId === sale.id ? "secondary" : "ghost"}
                    className="h-8 cursor-pointer relative"
                    onClick={() => setActiveSaleId(sale.id)}
                  >
                    {sale.name}
                    {sale.invoice_status === 0 && (
                      <Badge variant="secondary" className="ml-1 px-1 py-0 text-[10px]">H</Badge>
                    )}
                    <ChevronDown className="h-4 w-4 ml-2" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent>
                  <DropdownMenuItem
                    onClick={() => {
                      setRenameInput(sale.name);
                      setIsRenameDialogOpen(true);
                    }}
                  >
                    Rename
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={handleHoldInvoice}>
                    Hold Invoice (F2)
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    className="text-red-600"
                    onClick={() => setDeleteDialogOpen(true)}
                  >
                    Delete
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ))}
          </div>
          <div className="flex items-center gap-4">
            <ProductSearch onProductSelect={addProductToCart} />
            <Button variant="ghost" className="text-sm">
              Today Sale
            </Button>
            <Button
              variant="ghost"
              className="text-sm bg-red-600 text-white hover:bg-red-700 cursor-pointer"
              onClick={handleClose}
            >
              Close
            </Button>
          </div>
        </header>
        
        <main className="flex-1 flex overflow-hidden">
          <aside className="w-[380px] bg-white flex flex-col border-r shadow-md">
            <div className="flex-1 flex flex-col p-4">
              <Select
                value={activeSale?.customerId || "0"}
                onValueChange={(val) => {
                  updateActiveSale({ customerId: val });
                  handleSaveSale();
                }}
              >
                <SelectTrigger className="h-10 cursor-pointer">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {customers.map((c) => (
                    <SelectItem key={c.value} value={c.value}>
                      {c.label}
                    </SelectItem>
                  ))}
                  {!customersLoaded && (
                    <Button
                      variant="ghost"
                      className="w-full justify-start h-8 text-sm text-blue-600 hover:text-blue-700 hover:bg-blue-50"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        loadCustomers();
                      }}
                    >
                      <Plus className="mr-2 h-4 w-4" />
                      Load More Customers
                    </Button>
                  )}
                </SelectContent>
              </Select>
              
              <div className="flex-1 mt-4 border rounded-md flex flex-col overflow-hidden">
                <div className="flex-1 overflow-y-auto p-1">
                  {cartItems.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-gray-500">
                      <ShoppingCart className="h-12 w-12 mb-4" />
                      <p>Your shopping cart is empty</p>
                      <p className="text-xs mt-2 text-gray-400">Scan or search for products</p>
                    </div>
                  ) : (
                    <div className="space-y-1">
                      {cartItems.map((item) => {
                        const uomList =
                          item.uoms || [
                            { uom: item.unit_name, price: item.price, conv_from: 1 },
                          ];
                        const multiUom = uomList.length > 1;

                        return (
                          <div
                            key={item.id}
                            className={`p-2 rounded-md cursor-pointer border transition-colors ${
                              selectedItemId === item.id
                                ? "bg-blue-50 border-blue-200 ring-2 ring-blue-300"
                                : "border-transparent hover:bg-slate-50"
                            }`}
                            onClick={() => {
                              setSelectedItemId(item.id);
                              setIsNewEntry(true);
                            }}
                          >
                            <div className="flex justify-between items-center text-sm">
                              <div className="flex items-center gap-2 font-bold flex-1 truncate">
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Star
                                      className={`h-4 w-4 shrink-0 ${
                                        selectedItemId === item.id
                                          ? "text-yellow-500 fill-yellow-400"
                                          : "text-gray-300"
                                      }`}
                                    />
                                  </TooltipTrigger>
                                  <TooltipContent>
                                    <div className="text-sm text-white space-y-1 p-1">
                                      <p>
                                        <strong>Purchase Cost:</strong>{" "}
                                        {item.purchaseCost.toFixed(2)} Rs.
                                      </p>
                                      <p>
                                        <strong>Qty on Hand:</strong>{" "}
                                        {item.qtyOnHand.toFixed(2)}
                                      </p>
                                      <p>
                                        <strong>Bar Code:</strong> {item.barcode || 'N/A'}
                                      </p>
                                    </div>
                                  </TooltipContent>
                                </Tooltip>
                                <span className="truncate">{item.name}</span>
                                {item.qtyOnHand < LOW_STOCK_THRESHOLD && (
                                  <Tooltip>
                                    <TooltipTrigger>
                                      <AlertTriangle className="h-4 w-4 text-orange-500" />
                                    </TooltipTrigger>
                                    <TooltipContent>
                                      Low Stock: {item.qtyOnHand} remaining
                                    </TooltipContent>
                                  </Tooltip>
                                )}
                              </div>
                              <div className="flex items-center gap-2">
                                <div
                                  className={`text-right ${
                                    activeSale?.mode === "return"
                                      ? "text-red-600"
                                      : ""
                                  }`}
                                >
                                  <div className="font-semibold">
                                    {item.total.toFixed(2)}
                                  </div>
                                  <div className="text-xs">Rs.</div>
                                </div>
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      className="h-7 w-7 text-gray-400 hover:text-red-600"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleRemoveItem(item.id);
                                      }}
                                      aria-label="Remove item"
                                      title="Remove item (F9)"
                                    >
                                      <Trash2 className="h-4 w-4" />
                                    </Button>
                                  </TooltipTrigger>
                                  <TooltipContent>Remove (F9)</TooltipContent>
                                </Tooltip>
                              </div>
                            </div>
                            <div className="text-xs text-gray-700 mt-1 pl-6 flex items-center gap-2">
                              <span>{Math.abs(item.quantity)}</span>
                              {multiUom ? (
                                <Select
                                  value={item.uom}
                                  onValueChange={(v) =>
                                    handleChangeItemUom(item.id, v)
                                  }
                                >
                                  <SelectTrigger className="h-6 w-24 text-xs">
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    {uomList.map((u) => (
                                      <SelectItem key={u.uom} value={u.uom}>
                                        {u.uom}
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                              ) : (
                                <span className="px-2 py-0.5 rounded border text-[11px] bg-slate-50">
                                  {item.uom}
                                </span>
                              )}
                              <span>
                                with <strong>{item.price.toFixed(2)} Rs.</strong> /{" "}
                                {item.uom}
                              </span>
                            </div>
                            {item.discount > 0 && (
                              <div className="text-xs text-gray-600 pl-6">
                                with a <strong>{item.discount.toFixed(2)} %</strong>{" "}
                                discount
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
                <div
                  className={`flex items-center justify-between p-3 border-t font-semibold bg-slate-50/50 ${
                    activeSale?.mode === "return" ? "text-red-600" : ""
                  }`}
                >
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Info className="h-5 w-5 text-gray-400 cursor-help" />
                    </TooltipTrigger>
                    <TooltipContent>
                      <div className="p-2 text-sm w-48">
                        <h4 className="font-bold mb-2 border-b pb-1">
                          Invoice Margin
                        </h4>
                        <div className="space-y-1 text-gray-600">
                          <p>Purchase Cost: {totalPurchaseCost.toFixed(2)} Rs.</p>
                          <p>Total Sales: {total.toFixed(2)} Rs.</p>
                          <p className={totalProfit >= 0 ? "text-green-600" : "text-red-600"}>
                            Total Profit: {totalProfit.toFixed(2)} Rs.
                          </p>
                        </div>
                      </div>
                    </TooltipContent>
                  </Tooltip>
                  <span>Total: {total.toFixed(2)} Rs.</span>
                </div>
              </div>
            </div>
            
            <div className="p-4 border-t bg-gray-100">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <Select
                    value={activeSalesRep}
                    onValueChange={(val) => {
                      setActiveSalesRep(val);
                      updateActiveSale({ sale_rep: val });
                      handleSaveSale();
                    }}
                  >
                    <SelectTrigger className="h-9 cursor-pointer">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {salesReps.map((rep) => (
                        <SelectItem key={rep.value} value={rep.value}>
                          {rep.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        className="h-9 px-4 bg-blue-500 text-white hover:bg-blue-600"
                        onClick={() => setIsPaymentDialogOpen(true)}
                        disabled={total === 0}
                      >
                        Pay Invoice
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>Pay Invoice (F4)</TooltipContent>
                  </Tooltip>
                </div>
                <div className="text-right">
                  <p className="text-xs text-gray-500">Last Completed</p>
                  <p className="font-bold text-lg">
                    {lastCompletedAmount.toFixed(2)} Rs.
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {[
                  "1",
                  "2",
                  "3",
                  "Qty",
                  "4",
                  "5",
                  "6",
                  "Disc",
                  "7",
                  "8",
                  "9",
                  "Price",
                  "Ret",
                  "0",
                  ".",
                  "Delete",
                ].map((key) => {
                  const isOperator = ["Qty", "Disc", "Price"].includes(key);
                  const isSelected = isOperator && numpadMode === key.toLowerCase();
                  return (
                    <Button
                      key={key}
                      variant="outline"
                      className={`h-12 text-lg font-semibold ${
                        isSelected
                          ? "bg-blue-100 text-blue-700 border-blue-300 hover:bg-blue-200"
                          : ""
                      } ${isOperator && !isSelected ? "bg-gray-200" : ""} ${
                        key === "Ret" ? "col-span-2" : ""
                      }`}
                      onClick={() =>
                        key === "Ret" ? handleToggleReturnMode() : handleNumpadClick(key)
                      }
                      disabled={!selectedItemId && key !== "Ret"}
                    >
                      {key === "Delete" ? <Trash2 className="h-5 w-5" /> : key}
                    </Button>
                  );
                })}
              </div>
            </div>
          </aside>
          
          <div className="flex-1 p-8 flex items-center justify-center bg-gray-50/50">
            <div className="w-full max-w-md">
              <Button
                variant={activeSale?.mode === "return" ? "destructive" : "secondary"}
                className="w-full mb-4 h-10 text-base cursor-pointer"
                onClick={handleToggleReturnMode}
              >
                {activeSale?.mode === "return" ? "Switch to Sale" : "Sale Return"}
              </Button>
              <Card className="shadow-lg">
                <CardContent className="p-8 flex flex-col items-center gap-6">
                  <h2 className="text-2xl font-semibold text-gray-700">Welcome</h2>
                  <div className="relative">
                    <img
                      src="/images/scan.png"
                      alt="Barcode Scanner"
                      className="w-90 h-auto"
                    />
                  </div>
                  <Input
                    ref={barcodeInputRef}
                    className="text-center h-10"
                    placeholder="Scan barcode and press Enter"
                    value={barcode}
                    onChange={(e) => setBarcode(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") handleBarcodeScan();
                    }}
                  />
                  <p className="text-gray-600 text-sm">
                    Please scan an item or search using F5
                  </p>
                  <div className="text-xs text-gray-400 space-y-1">
                    <p>F1: New Invoice | F2: Hold | F3: Load</p>
                    <p>F4: Pay | F5: Search | F9: Delete Item</p>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </main>
        
        <Dialog open={isRenameDialogOpen} onOpenChange={setIsRenameDialogOpen}>
          <DialogContent className="sm:max-w-[425px]">
            <DialogHeader>
              <DialogTitle>Rename Sale</DialogTitle>
            </DialogHeader>
            <div className="grid gap-4 py-4">
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="name" className="text-right">
                  Name
                </Label>
                <Input
                  id="name"
                  value={renameInput}
                  onChange={(e) => setRenameInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleRenameSale();
                  }}
                  className="col-span-3"
                  autoFocus
                />
              </div>
            </div>
            <DialogFooter>
              <Button onClick={handleRenameSale}>Save changes</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
        
        <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Are you sure?</AlertDialogTitle>
              <AlertDialogDescription>
                This action cannot be undone. This will permanently delete the invoice
                {activeSale?.invoice_status === 2 && " and all related transactions"}.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={handleDeleteSale} className="bg-red-600 hover:bg-red-700">
                Delete
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
        
        <LoadInvoicesDialog
          open={isLoadInvoiceDialogOpen}
          onOpenChange={setIsLoadInvoiceDialogOpen}
          onSelectInvoice={handleLoadInvoice}
        />
        
        <PaymentDialog
          open={isPaymentDialogOpen}
          onOpenChange={setIsPaymentDialogOpen}
          invoiceTotal={total}
          onPaid={handleCompleteSale}
        />
        
        <PrintPreview
          open={isPreviewOpen}
          onClose={() => setIsPreviewOpen(false)}
          onNextOrder={handleNextOrder}
          onPrint={handlePrint}
          data={previewData}
        />
      </div>
    </TooltipProvider>
  );
}
