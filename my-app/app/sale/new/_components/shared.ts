"use client";

export interface InvoiceItem {
  id: string;
  item: string;
  itemName?: string;
  quantity: number;
  uom: string;
  uomId?: number | null;
  unitPrice: number;
  discount: number;
  netPrice: number;
  subTotal: number;
}

export interface SelectOption {
  value: string;
  label: string;
}

export interface Customer {
  id: number;
  name: string;
  mobile?: string | null;
  address?: string | null;
}

export interface SalesRep {
  id: number;
  name: string;
}

export type UnitOption = {
  id: number;
  name: string;
  conv_from: number;
  sprice: number;
  nprice: number;
};

export type CachedItemDetail = {
  id: number;
  label: string;
  price: number;
  sprice: number;
  nprice: number;
  qtyOnHand: number;
  units: UnitOption[];
  unitsLoaded?: boolean;
};

export type InvoiceSummary = {
  id: number;
  order_no: string;
  customer: string;
  date: string;
};

export type LoadedInvoice = {
  invoiceId: string;
  orderNumber: string;
  dateISO: string;
  dueDateISO: string;
  customerId: string;
  salesRepId: string;
  invoiceDiscount: number;
  paidAmount: number;
  items: InvoiceItem[];
};

export const qbWindowClass =
  "overflow-hidden rounded-sm border border-[#6e94b6] bg-[linear-gradient(180deg,#f8fbfe_0%,#dceaf6_100%)] shadow-[inset_0_1px_0_rgba(255,255,255,0.88),0_2px_6px_rgba(15,54,88,0.14)]";
export const qbHeaderClass =
  "border-b border-[#6f94b3] bg-[linear-gradient(180deg,#d8ebfb_0%,#91b6d7_100%)] shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]";
export const qbButtonClass =
  "rounded-sm border border-[#7ca1bf] bg-[linear-gradient(180deg,#fefefe,#d8e6f2)] text-[#234a68] shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] hover:border-[#6489aa] hover:bg-[linear-gradient(180deg,#ffffff,#cddfed)]";
export const qbInputClass =
  "h-7 rounded-sm border border-[#7ca1bf] bg-white px-2 text-xs text-[#1f3f5b] shadow-[inset_0_1px_2px_rgba(15,54,88,0.08)] focus-visible:ring-1 focus-visible:ring-[#7da5c4]";

export const formatCurrency = (amount: number): string =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(amount);
