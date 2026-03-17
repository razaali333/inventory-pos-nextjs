"use client";

import * as React from "react";
import Link from "next/link";
import {
  Plus, Printer, Pencil, Trash2, FileText, Send, X as XIcon,
  ChevronsDown, AlertCircle, Calendar
} from "lucide-react";
import DatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";
import { format, parse } from "date-fns";

import DefaultLayout from "@/components/Layouts/DefaultLaout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList,
} from "@/components/ui/command";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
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
import { Toaster } from "@/components/ui/sonner";
import { toast } from "sonner";

/* ---------------- Types ---------------- */

type EntityType = "customer" | "vendor" | "cashbank" | "expense" | "loan";
const ENTITY_LABEL: Record<EntityType, string> = {
  customer: "Customer",
  vendor: "Vendor",
  cashbank: "Cash & Bank",
  expense: "Expense",
  loan: "Loans",
};

const ENTITY_TYPE_ID: Record<EntityType, string> = {
  customer: "1",
  vendor: "2",
  cashbank: "3",
  expense: "4",
  loan: "2",
};

const STATIC_ENTITY_OPTIONS: Record<EntityType, string[]> = {
  customer: [],
  vendor: [],
  cashbank: [],
  expense: [],
  loan: [],
};

type Row = {
  id: string;
  date: string;
  number: string;
  payee: string;
  account: string;
  description: string;
  increase: string | number;
  decrease: string | number;
  balance: number;
};

type Vendor = {
  vendor_id: number;
  vendor_name: string;
  vendor_acc_id: number;
  vendor_contact: string;
  vendor_phone: string;
  vendor_mobile: string;
  vendor_fax: string;
  vendor_email: string;
  vendor_address: string;
  opening_balance: number;
  current_balance: number;
  vendor_status_id: number;
  vendor_status: string;
};

type Customer = {
  cust_id: number;
  cust_name: string;
  cust_acc_id: number;
  cust_contact: string;
  cust_phone: string;
  cust_mobile: string;
  cust_fax: string;
  cust_email: string;
  cust_address: string;
  opening_balance: number;
  current_balance: number;
  cust_status_id: number;
  cust_status: string;
};

type BankAccount = {
  acc_id: number;
  acc_name: string;
  acc_code: string;
  current_balance?: number;
};

type LoanAccount = {
  acc_id: number;
  acc_name: string;
  current_balance?: number;
};

type PaymentMethodOption = {
  id: string;
  name: string;
};
type SalesRepOption = {
  id: string;
  salesrep_name: string;
};

/* ---------------- Helpers ---------------- */

const normalizeDateStr = (s: string) => {
  if (!s) return s;
  const tryFormats = [
    "dd/MM/yyyy",
    "d/M/yyyy",
    "dd-MM-yyyy",
    "d-M-yyyy",
    "yyyy-MM-dd",
    "MM/dd/yyyy",
    "M/d/yyyy",
  ];
  for (const f of tryFormats) {
    const d = parse(s, f, new Date());
    if (!isNaN(d.getTime())) {
      return format(d, "dd-MM-yyyy");
    }
  }
  const d2 = new Date(s);
  if (!isNaN(d2.getTime())) return format(d2, "dd-MM-yyyy");
  return s;
};

const toNumber = (n: unknown) => {
  const num = typeof n === "string" ? parseFloat(n) : (typeof n === "number" ? n : 0);
  return Number.isFinite(num) ? num : 0;
};

const money = (n: number | string) =>
  Number(n).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const apiBase = () => (process.env.NEXT_PUBLIC_API_BASE || "").replace(/\/+$/, "");
const apiUrl = (path: string) => `${apiBase()}/${path.replace(/^\/+/, "")}`;

const desktopWindowClass =
  "overflow-hidden rounded-sm border border-[#6e94b6] bg-[linear-gradient(180deg,#f8fbfe_0%,#dceaf6_100%)] shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_2px_6px_rgba(15,54,88,0.14)]";

const desktopHeaderClass =
  "border-b border-[#6f94b3] bg-[linear-gradient(180deg,#d8ebfb_0%,#91b6d7_100%)] shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]";

const desktopButtonClass =
  "rounded-sm border border-[#7ca1bf] bg-[linear-gradient(180deg,#fefefe,#d8e6f2)] text-[#234a68] shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] hover:border-[#6489aa] hover:bg-[linear-gradient(180deg,#ffffff,#cddfed)]";

const desktopInputClass =
  "h-9 rounded-sm border border-[#7ca1bf] bg-white px-3 text-sm text-[#1f3f5b] shadow-[inset_0_1px_2px_rgba(15,54,88,0.08)] focus-visible:ring-1 focus-visible:ring-[#7da5c4]";

/* ---------------- Column Configuration ---------------- */

type ColumnConfig = {
  label: string;
  field: keyof Row;
  width?: string;
  align?: "left" | "right";
  format?: (value: Row[keyof Row]) => string;
};

type RegisterApiRow = {
  id?: string | number;
  journal_id?: string | number;
  date?: string;
  entry_date?: string;
  number?: string | number;
  payee?: string;
  account?: string;
  detail?: string;
  details?: string;
  increase?: string | number;
  decrease?: string | number;
  balance?: string | number;
};

const getErrorMessage = (error: unknown) =>
  error instanceof Error ? error.message : "Unexpected error";
const COLUMN_CONFIGS: Record<EntityType, ColumnConfig[]> = {
  vendor: [
    { label: "Date", field: "date", width: "w-[100px]" },
    { label: "Number", field: "number", width: "w-[100px]" },
    { label: "Vendor", field: "payee", width: "w-[180px]" },
    { label: "Account", field: "account", width: "w-[180px]" },
    { label: "Description", field: "description" },
    { label: "Billed", field: "increase", width: "w-[100px]", align: "right", format: (v) => toNumber(v) ? money(v) : '-' },
    { label: "Paid", field: "decrease", width: "w-[100px]", align: "right", format: (v) => toNumber(v) ? money(v) : '-' },
    { label: "Balance", field: "balance", width: "w-[100px]", align: "right", format: (v) => money(v) },
  ],
  customer: [
    { label: "Date", field: "date", width: "w-[100px]" },
    { label: "Number", field: "number", width: "w-[100px]" },
    { label: "Customer", field: "payee", width: "w-[180px]" },
    { label: "Account", field: "account", width: "w-[180px]" },
    { label: "Description", field: "description" },
    { label: "Charged", field: "increase", width: "w-[100px]", align: "right", format: (v) => toNumber(v) ? money(v) : '-' },
    { label: "Paid", field: "decrease", width: "w-[100px]", align: "right", format: (v) => toNumber(v) ? money(v) : '-' },
    { label: "Balance", field: "balance", width: "w-[100px]", align: "right", format: (v) => money(v) },
  ],
  cashbank: [
    { label: "Date", field: "date", width: "w-[100px]" },
    { label: "Account", field: "account", width: "w-[200px]" },
    { label: "Description", field: "description" },
    { label: "Deposit", field: "increase", width: "w-[120px]", align: "right", format: (v) => toNumber(v) ? money(v) : '-' },
    { label: "Paid", field: "decrease", width: "w-[120px]", align: "right", format: (v) => toNumber(v) ? money(v) : '-' },
    { label: "Balance", field: "balance", width: "w-[120px]", align: "right", format: (v) => money(v) },
  ],
  expense: [
    { label: "Date", field: "date", width: "w-[100px]" },
    { label: "Expense", field: "payee", width: "w-[180px]" },
    { label: "Account", field: "account", width: "w-[180px]" },
    { label: "Description", field: "description" },
    { label: "Deposited", field: "increase", width: "w-[120px]", align: "right", format: (v) => toNumber(v) ? money(v) : '-' },
    { label: "Paid", field: "decrease", width: "w-[120px]", align: "right", format: (v) => toNumber(v) ? money(v) : '-' },
    { label: "Balance", field: "balance", width: "w-[120px]", align: "right", format: (v) => money(v) },
  ],
  loan: [
    { label: "Date", field: "date", width: "w-[100px]" },
    { label: "Payment Type", field: "payee", width: "w-[180px]" },
    { label: "Description", field: "description" },
    { label: "Paid", field: "decrease", width: "w-[120px]", align: "right", format: (v) => toNumber(v) ? money(v) : '-' },
    { label: "Returned", field: "increase", width: "w-[120px]", align: "right", format: (v) => toNumber(v) ? money(v) : '-' },
    { label: "Balance", field: "balance", width: "w-[120px]", align: "right", format: (v) => money(v) },
  ],
};

/* ---------------- Searchable Combobox ---------------- */

function SearchableSelect({
  value,
  onChange,
  options,
  placeholder,
  invalid,
  isLoading,
}: {
  value: string;
  onChange: (v: string) => void;
  options: string[];
  placeholder: string;
  invalid?: boolean;
  isLoading?: boolean;
}) {
  const [open, setOpen] = React.useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className={[
            "flex h-9 w-full items-center justify-between rounded-sm border border-[#7ca1bf] bg-white px-3 text-left text-sm text-[#234a68] shadow-[inset_0_1px_2px_rgba(15,54,88,0.08)]",
            invalid ? "border-red-500 ring-1 ring-red-500/40" : "",
          ].join(" ")}
        >
          <span className={value ? "" : "text-muted-foreground"}>
            {isLoading ? "Loading..." : value || placeholder}
          </span>
          <ChevronsDown className="h-4 w-4 opacity-70" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-[--radix-popover-trigger-width] border-[#aac2d8] p-0">
        <Command>
          <CommandInput placeholder="Search..." />
          <CommandList>
            {isLoading ? (
              <CommandEmpty>Loading...</CommandEmpty>
            ) : (
              <>
                <CommandEmpty>No results found.</CommandEmpty>
                <CommandGroup>
                  {options.map((opt) => (
                    <CommandItem
                      key={opt}
                      value={opt}
                      onSelect={(v) => {
                        onChange(v);
                        setOpen(false);
                      }}
                    >
                      {opt}
                    </CommandItem>
                  ))}
                </CommandGroup>
              </>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

/* -------------------------------- Page -------------------------------- */

export default function RegisterPage(): React.JSX.Element {
  const [rows, setRows] = React.useState<Row[]>([]);
  const [selectedIds, setSelectedIds] = React.useState<string[]>([]);
  const [entityType, setEntityType] = React.useState<EntityType>("vendor");
  const [entityName, setEntityName] = React.useState("");
  const [note, setNote] = React.useState("");
  const [expenseOptions, setExpenseOptions] = React.useState<string[]>([]);
  const [expenseMap, setExpenseMap] = React.useState<Record<string, number>>({});
  const [isLoadingExpenses, setIsLoadingExpenses] = React.useState(false);
  const [errorExpenses, setErrorExpenses] = React.useState<string | null>(null);
  const [isLoadingRegister, setIsLoadingRegister] = React.useState(false);
  const [errorRegister, setErrorRegister] = React.useState<string | null>(null);

  const [vendorOptions, setVendorOptions] = React.useState<string[]>([]);
  const [vendorMap, setVendorMap] = React.useState<Record<string, Vendor>>({});
  const [isLoadingVendors, setIsLoadingVendors] = React.useState(false);
  const [errorVendors, setErrorVendors] = React.useState<string | null>(null);

  // Customer state
  const [customerOptions, setCustomerOptions] = React.useState<string[]>([]);
  const [customerMap, setCustomerMap] = React.useState<Record<string, Customer>>({});
  const [isLoadingCustomers, setIsLoadingCustomers] = React.useState(false);
  const [errorCustomers, setErrorCustomers] = React.useState<string | null>(null);

  // Cash & Bank state
  const [cashBankOptions, setCashBankOptions] = React.useState<string[]>([]);
  const [cashBankMap, setCashBankMap] = React.useState<Record<string, BankAccount>>({});
  const [isLoadingCashBank, setIsLoadingCashBank] = React.useState(false);
  const [errorCashBank, setErrorCashBank] = React.useState<string | null>(null);

  // Loan state
  const [loanOptions, setLoanOptions] = React.useState<string[]>([]);
  const [loanMap, setLoanMap] = React.useState<Record<string, LoanAccount>>({});
  const [isLoadingLoans, setIsLoadingLoans] = React.useState(false);
  const [errorLoans, setErrorLoans] = React.useState<string | null>(null);

  // Payment Methods state
  const [paymentMethods, setPaymentMethods] = React.useState<PaymentMethodOption[]>([]);
  const [isLoadingPaymentMethods, setIsLoadingPaymentMethods] = React.useState(false);

  // Cash balance state
  const [cashBalance, setCashBalance] = React.useState<number>(0);
  const [isLoadingCash, setIsLoadingCash] = React.useState(false);
  const [showInsufficientFundsDialog, setShowInsufficientFundsDialog] = React.useState(false);
  const [pendingPayment, setPendingPayment] = React.useState<(() => void) | null>(null);

  const today = new Date();
  const [fromDate, setFromDate] = React.useState<Date>(() => {
    const d = new Date();
    d.setDate(d.getDate() - 10);
    return d;
  });
  const [toDate, setToDate] = React.useState<Date>(today);
  const [showValidation, setShowValidation] = React.useState(false);

  const [refreshKey, setRefreshKey] = React.useState(0);

  const columns = COLUMN_CONFIGS[entityType];

  // Fetch Sale Rep
   // Filter states
    const [selectRep, setSelectRep] = React.useState<string>("-1");
    // Dropdown options
    const [salesReps, setSalesReps] = React.useState<SalesRepOption[]>([]);
   const SALES_REPS_URL: string = `${process.env.NEXT_PUBLIC_API_BASE}/salesreps/all`;

const fetchSalesReps = async () => {
  if (salesReps.length > 0) return;
  try {
    const res = await fetch(SALES_REPS_URL);
    if (res.ok) {
      const response = await res.json(); // Rename to 'response' for clarity
      const repData = response.data || []; // Safely access nested 'data', default to []
      console.log(Array.isArray(repData) ? repData : []);
      setSalesReps(Array.isArray(repData) ? repData : []);
    }
  } catch (error) {
    console.error("Failed to fetch sales reps:", error);
  }
};

  /* ---------------- Fetch cash balance on page load ---------------- */
  React.useEffect(() => {
    const fetchCashBalance = async () => {
      try {
        setIsLoadingCash(true);
        const res = await fetch(apiUrl("account/cash-balance"));
        if (!res.ok) throw new Error("Failed to fetch cash balance");
        
        const result = await res.json();
        setCashBalance(result.balance || 0);
      } catch (err: unknown) {
        console.error("Error fetching cash balance:", err);
        toast.error("Failed to load cash balance");
      } finally {
        setIsLoadingCash(false);
      }
    };

    fetchCashBalance();
  }, [refreshKey]);

  /* ---------------- Fetch payment methods (Cash & Banks) on page load ---------------- */
  React.useEffect(() => {
    const fetchPaymentMethods = async () => {
      try {
        setIsLoadingPaymentMethods(true);
        const res = await fetch(apiUrl("account/cash-bank-accounts"));
        if (!res.ok) throw new Error("Failed to fetch payment methods");
        
        const result = await res.json();
        const accountList: BankAccount[] = result?.accounts || [];

        const methods: PaymentMethodOption[] = [
          { id: "-1", name: "Cash" },
          ...accountList.map((acc) => ({ id: String(acc.acc_id), name: acc.acc_name }))
        ];

        setPaymentMethods(methods);
      } catch (err: unknown) {
        console.error("Error fetching payment methods:", err);
        setPaymentMethods([{ id: "-1", name: "Cash" }]);
      } finally {
        setIsLoadingPaymentMethods(false);
      }
    };

    fetchPaymentMethods();
  }, []);

  /* ---------------- Fetch customers ---------------- */
  React.useEffect(() => {
    if (entityType !== "customer") {
      setCustomerOptions([]);
      return;
    }

    const controller = new AbortController();

    (async () => {
      try {
        setIsLoadingCustomers(true);
        setErrorCustomers(null);

        const res = await fetch(apiUrl("account/allCustomers"), { signal: controller.signal });
        if (!res.ok) throw new Error(`Failed to fetch customers (${res.status})`);
        const result = await res.json();

        const customerList: Customer[] = result?.customers || [];

        const options = customerList.map((c) => c.cust_name);
        const map = customerList.reduce((acc, c) => {
          acc[c.cust_name] = c;
          return acc;
        }, {} as Record<string, Customer>);

        setCustomerOptions(options);
        setCustomerMap(map);
      } catch (err: unknown) {
        if (err instanceof Error && err.name === "AbortError") return;
        console.error("Error fetching customers:", err);
        setErrorCustomers("Failed to load customers. Please try again.");
      } finally {
        setIsLoadingCustomers(false);
      }
    })();

    return () => controller.abort();
  }, [entityType]);

  /* ---------------- Fetch vendors ---------------- */
  React.useEffect(() => {
    if (entityType !== "vendor") {
      setVendorOptions([]);
      return;
    }

    const controller = new AbortController();

    (async () => {
      try {
        setIsLoadingVendors(true);
        setErrorVendors(null);

        const res = await fetch(apiUrl("vendors/allVendors"), { signal: controller.signal });
        if (!res.ok) throw new Error(`Failed to fetch vendors (${res.status})`);
        const result = await res.json();

        const vendorList: Vendor[] = result?.vendors || [];

        const options = vendorList.map((v) => v.vendor_name);
        const map = vendorList.reduce((acc, v) => {
          acc[v.vendor_name] = v;
          return acc;
        }, {} as Record<string, Vendor>);

        setVendorOptions(options);
        setVendorMap(map);
      } catch (err: unknown) {
        if (err instanceof Error && err.name === "AbortError") return;
        console.error("Error fetching vendors:", err);
        setErrorVendors("Failed to load vendors. Please try again.");
      } finally {
        setIsLoadingVendors(false);
      }
    })();

    return () => controller.abort();
  }, [entityType]);

  /* ---------------- Fetch expenses ---------------- */
  React.useEffect(() => {
    if (entityType !== "expense") {
      setExpenseOptions([]);
      return;
    }

    const controller = new AbortController();

    (async () => {
      try {
        setIsLoadingExpenses(true);
        setErrorExpenses(null);

        const res = await fetch(apiUrl("all-expenses"), { signal: controller.signal });
        if (!res.ok) throw new Error(`Failed to fetch expenses (${res.status})`);
        const result = await res.json();

        const arr: Array<{ id: number; name: string }> =
          Array.isArray(result) ? result :
          Array.isArray(result?.data) ? result.data :
          Array.isArray(result?.expenses) ? result.expenses : [];

        const options = arr.map((e) => e.name);
        const map = arr.reduce((acc, e) => {
          acc[e.name] = e.id;
          return acc;
        }, {} as Record<string, number>);

        setExpenseOptions(options);
        setExpenseMap(map);
      } catch (err: unknown) {
        if (err instanceof Error && err.name === "AbortError") return;
        console.error("Error fetching expenses:", err);
        setErrorExpenses("Failed to load expenses. Please try again.");
      } finally {
        setIsLoadingExpenses(false);
      }
    })();

    return () => controller.abort();
  }, [entityType]);

  /* ---------------- Fetch Cash & Bank accounts ---------------- */
  React.useEffect(() => {
    if (entityType !== "cashbank") {
      setCashBankOptions([]);
      return;
    }

    const controller = new AbortController();

    (async () => {
      try {
        setIsLoadingCashBank(true);
        setErrorCashBank(null);

        const res = await fetch(apiUrl("account/cash-bank-accounts"), { signal: controller.signal });
        if (!res.ok) throw new Error(`Failed to fetch cash & bank accounts (${res.status})`);
        const result = await res.json();

        const accountList: BankAccount[] = result?.accounts || [];

        const options = ["Cash", ...accountList.map((a) => a.acc_name)];
        const map: Record<string, BankAccount> = {
          "Cash": { acc_id: -1, acc_name: "Cash", acc_code: "CASH" }
        };
        
        accountList.forEach((a) => {
          map[a.acc_name] = a;
        });

        setCashBankOptions(options);
        setCashBankMap(map);
      } catch (err: unknown) {
        if (err instanceof Error && err.name === "AbortError") return;
        console.error("Error fetching cash & bank accounts:", err);
        setErrorCashBank("Failed to load cash & bank accounts. Please try again.");
      } finally {
        setIsLoadingCashBank(false);
      }
    })();

    return () => controller.abort();
  }, [entityType]);

  /* ---------------- Fetch Loan accounts ---------------- */
  React.useEffect(() => {
    if (entityType !== "loan") {
      setLoanOptions([]);
      return;
    }

    const controller = new AbortController();

    (async () => {
      try {
        setIsLoadingLoans(true);
        setErrorLoans(null);

        const res = await fetch(apiUrl("account/loan-accounts"), { signal: controller.signal });
        if (!res.ok) throw new Error(`Failed to fetch loan accounts (${res.status})`);
        const result = await res.json();

        const accountList: LoanAccount[] = result?.accounts || [];

        const options = accountList.map((a) => a.acc_name);
        const map: Record<string, LoanAccount> = {};
        
        accountList.forEach((a) => {
          map[a.acc_name] = a;
        });

        setLoanOptions(options);
        setLoanMap(map);
      } catch (err: unknown) {
        if (err instanceof Error && err.name === "AbortError") return;
        console.error("Error fetching loan accounts:", err);
        setErrorLoans("Failed to load loan accounts. Please try again.");
      } finally {
        setIsLoadingLoans(false);
      }
    })();

    return () => controller.abort();
  }, [entityType]);

  /* ---------------- Fetch register ---------------- */
  React.useEffect(() => {
    if (!entityName) {
      setRows([]);
      return;
    }

    let accountId: number | null = null;

    if (entityType === "expense") {
      accountId = expenseMap?.[entityName];
    } else if (entityType === "vendor") {
      const vendor = vendorMap?.[entityName];
      accountId = vendor?.vendor_acc_id;
    } else if (entityType === "customer") {
      const customer = customerMap?.[entityName];
      accountId = customer?.cust_acc_id;
    } else if (entityType === "cashbank") {
      const account = cashBankMap?.[entityName];
      accountId = account?.acc_id;
    } else if (entityType === "loan") {
      const loan = loanMap?.[entityName];
      accountId = loan?.acc_id;
    }

    if (!accountId) {
      setRows([]);
      return;
    }

    const controller = new AbortController();

    (async () => {
      try {
        setIsLoadingRegister(true);
        setErrorRegister(null);

        const startDate = format(fromDate, "yyyy-MM-dd");
        const endDate = format(toDate, "yyyy-MM-dd");

        const typeId = ENTITY_TYPE_ID[entityType];

        const qs = new URLSearchParams({
          type_id: typeId,
          account_id: String(accountId),
          start_date: startDate,
          end_date: endDate,
        });

        const res = await fetch(apiUrl(`account/account-register?${qs.toString()}`), {
          signal: controller.signal,
        });
        if (!res.ok) throw new Error(`Failed to fetch register list (${res.status})`);

        const json = await res.json();
        const rawRows: RegisterApiRow[] = Array.isArray(json) ? json : (json.register ?? json.data ?? []);

        const mapped: Row[] = rawRows.map((r) => ({
          id: String(r.id ?? r.journal_id ?? ""),
          date: normalizeDateStr(String(r.date ?? r.entry_date ?? "")),
          number: String(r.number ?? ""),
          payee: String(r.payee ?? ""),
          account: String(r.account ?? ""),
          description: String(r.detail ?? r.details ?? ""),
          increase: toNumber(r.increase ?? 0),
          decrease: toNumber(r.decrease ?? 0),
          balance: toNumber(r.balance ?? 0),
        }));

        setRows(mapped);
      } catch (err: unknown) {
        if (err instanceof Error && err.name === "AbortError") return;
        console.error("Error fetching register list:", err);
        setErrorRegister("Failed to load register list. Please try again.");
      } finally {
        setIsLoadingRegister(false);
      }
    })();

    return () => controller.abort();
  }, [entityType, entityName, expenseMap, vendorMap, customerMap, cashBankMap, loanMap, fromDate, toDate, refreshKey]);

  const entityOptions = 
    entityType === "expense" ? expenseOptions :
    entityType === "vendor" ? vendorOptions :
    entityType === "customer" ? customerOptions :
    entityType === "cashbank" ? cashBankOptions :
    entityType === "loan" ? loanOptions :
    STATIC_ENTITY_OPTIONS[entityType];

  const isLoadingEntity = 
    (entityType === "expense" && isLoadingExpenses) ||
    (entityType === "vendor" && isLoadingVendors) ||
    (entityType === "customer" && isLoadingCustomers) ||
    (entityType === "cashbank" && isLoadingCashBank) ||
    (entityType === "loan" && isLoadingLoans);

  const entityError = 
    entityType === "expense" ? errorExpenses :
    entityType === "vendor" ? errorVendors :
    entityType === "customer" ? errorCustomers :
    entityType === "cashbank" ? errorCashBank :
    entityType === "loan" ? errorLoans :
    null;

  const search = () => {
    setShowValidation(true);
  };

  const selectedVendor = entityType === "vendor" && entityName ? vendorMap[entityName] : null;
  const selectedCustomer = entityType === "customer" && entityName ? customerMap[entityName] : null;
  const selectedCashBank = entityType === "cashbank" && entityName ? cashBankMap[entityName] : null;
  const selectedLoan = entityType === "loan" && entityName ? loanMap[entityName] : null;

  const entityBalance = React.useMemo(() => {
    if (entityType === "vendor" && selectedVendor) {
      return selectedVendor.current_balance;
    }
    if (entityType === "customer" && selectedCustomer) {
      return selectedCustomer.current_balance;
    }
    if (entityType === "cashbank" && selectedCashBank) {
      return selectedCashBank.current_balance || 0;
    }
    if (entityType === "loan" && selectedLoan) {
      return selectedLoan.current_balance || 0;
    }
    if (!entityName || rows.length === 0) return 0;
    return rows[rows.length - 1].balance;
  }, [rows, entityName, entityType, selectedVendor, selectedCustomer, selectedCashBank, selectedLoan]);

  const filtered = rows;

  const toggleId = (id: string) =>
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  /* ---------------------- PRINT FUNCTIONALITY ---------------------- */
  const handlePrint = () => {
    if (!entityName) {
      toast.error("Please select an entity to print");
      return;
    }

    const printWindow = window.open('', '', 'width=900,height=650');
    if (!printWindow) {
      toast.error('Please allow pop-ups to print');
      return;
    }

    const totalIncrease = filtered.reduce((sum, r) => sum + toNumber(r.increase), 0);
    const totalDecrease = filtered.reduce((sum, r) => sum + toNumber(r.decrease), 0);
    const openingBalance = filtered.length > 0 ? filtered[0].balance - toNumber(filtered[0].increase) + toNumber(filtered[0].decrease) : 0;

    const printContent = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>Register Report - ${ENTITY_LABEL[entityType]}</title>
          <style>
            * { margin: 0; padding: 0; box-sizing: border-box; }
            body { 
              font-family: Arial, sans-serif; 
              padding: 20px;
              font-size: 11px;
              line-height: 1.4;
            }
            .header {
              text-align: center;
              margin-bottom: 25px;
              border-bottom: 3px solid #333;
              padding-bottom: 15px;
            }
            .header h1 {
              font-size: 26px;
              margin-bottom: 8px;
              color: #1a1a1a;
              font-weight: 700;
            }
            .header .subtitle {
              font-size: 13px;
              color: #555;
              margin-bottom: 4px;
            }
            .info-section {
              margin-bottom: 20px;
              display: flex;
              justify-content: space-between;
              padding: 12px 15px;
              background: #f8f9fa;
              border: 1px solid #dee2e6;
              border-radius: 5px;
            }
            .info-column {
              flex: 1;
            }
            .info-item {
              margin-bottom: 6px;
              font-size: 11px;
            }
            .info-item strong {
              display: inline-block;
              min-width: 110px;
              color: #333;
              font-weight: 600;
            }
            .info-item span {
              color: #555;
            }
            table {
              width: 100%;
              border-collapse: collapse;
              margin-top: 15px;
              font-size: 10px;
            }
            th {
              background: #2c3e50;
              color: white;
              padding: 10px 6px;
              text-align: left;
              font-weight: 600;
              border: 1px solid #2c3e50;
              font-size: 10px;
            }
            th.text-right {
              text-align: right;
            }
            td {
              padding: 7px 6px;
              border: 1px solid #ddd;
              font-size: 10px;
            }
            td.text-right {
              text-align: right;
              font-family: 'Courier New', monospace;
            }
            tr:nth-child(even) {
              background: #f8f9fa;
            }
            tr:hover {
              background: #e9ecef;
            }
            .footer {
              margin-top: 30px;
              text-align: center;
              font-size: 9px;
              color: #6c757d;
              border-top: 1px solid #dee2e6;
              padding-top: 15px;
            }
            .footer p {
              margin-bottom: 3px;
            }
            .summary {
              margin-top: 25px;
              padding: 15px;
              background: #f8f9fa;
              border: 2px solid #dee2e6;
              border-radius: 5px;
              max-width: 400px;
              margin-left: auto;
            }
            .summary-item {
              display: flex;
              justify-content: space-between;
              margin-bottom: 8px;
              font-size: 12px;
              padding: 4px 0;
            }
            .summary-item span:first-child {
              color: #495057;
              font-weight: 500;
            }
            .summary-item span:last-child {
              font-family: 'Courier New', monospace;
              font-weight: 600;
              color: #212529;
            }
            .summary-item.total {
              font-weight: bold;
              font-size: 14px;
              border-top: 2px solid #495057;
              padding-top: 10px;
              margin-top: 10px;
              color: #212529;
            }
            .no-data {
              text-align: center;
              padding: 40px 20px;
              color: #6c757d;
              font-size: 13px;
            }
            @media print {
              body { padding: 15px; }
              .header { page-break-after: avoid; }
              tr { page-break-inside: avoid; }
            }
          </style>
        </head>
        <body>
          <div class="header">
            <h1>Your Business Name</h1>
            <div class="subtitle">123 Business Street, City, State, ZIP Code</div>
            <div class="subtitle">Phone: (123) 456-7890 | Email: info@yourbusiness.com</div>
            <div class="subtitle">Tax ID: XX-XXXXXXX | Registration No: XXXXX</div>
          </div>

          <div class="info-section">
            <div class="info-column">
              <div class="info-item"><strong>Report Type:</strong> <span>${ENTITY_LABEL[entityType]} Register</span></div>
              <div class="info-item"><strong>${ENTITY_LABEL[entityType]}:</strong> <span>${entityName || 'N/A'}</span></div>
              ${note ? `<div class="info-item"><strong>Notes:</strong> <span>${note}</span></div>` : ''}
              ${selectedVendor ? `
                <div class="info-item"><strong>Contact:</strong> <span>${selectedVendor.vendor_contact || 'N/A'}</span></div>
                <div class="info-item"><strong>Phone:</strong> <span>${selectedVendor.vendor_phone || 'N/A'}</span></div>
              ` : ''}
              ${selectedCustomer ? `
                <div class="info-item"><strong>Contact:</strong> <span>${selectedCustomer.cust_contact || 'N/A'}</span></div>
                <div class="info-item"><strong>Phone:</strong> <span>${selectedCustomer.cust_phone || 'N/A'}</span></div>
              ` : ''}
            </div>
            <div class="info-column" style="text-align: right;">
              <div class="info-item"><strong>Date Range:</strong> <span>${format(fromDate, 'dd-MM-yyyy')} to ${format(toDate, 'dd-MM-yyyy')}</span></div>
              <div class="info-item"><strong>Print Date:</strong> <span>${format(new Date(), 'dd-MM-yyyy HH:mm:ss')}</span></div>
              <div class="info-item"><strong>Total Entries:</strong> <span>${filtered.length}</span></div>
              <div class="info-item"><strong>Current Balance:</strong> <span>${money(entityBalance)}</span></div>
            </div>
          </div>

          <table>
            <thead>
              <tr>
                ${columns.map(col => 
                  `<th class="${col.align === 'right' ? 'text-right' : ''}">${col.label}</th>`
                ).join('')}
              </tr>
            </thead>
            <tbody>
              ${filtered.length === 0 ? 
                `<tr><td colspan="${columns.length}" class="no-data">No entries found for the selected date range</td></tr>` :
                filtered.map(row => `
                  <tr>
                    ${columns.map(col => {
                      const value = col.format ? col.format(row[col.field]) : row[col.field];
                      return `<td class="${col.align === 'right' ? 'text-right' : ''}">${value || '-'}</td>`;
                    }).join('')}
                  </tr>
                `).join('')
              }
            </tbody>
          </table>

          ${filtered.length > 0 ? `
            <div class="summary">
              <div class="summary-item">
                <span>Opening Balance:</span>
                <span>${money(openingBalance)}</span>
              </div>
              <div class="summary-item">
                <span>Total ${columns.find(c => c.field === 'increase')?.label || 'Increase'}:</span>
                <span>${money(totalIncrease)}</span>
              </div>
              <div class="summary-item">
                <span>Total ${columns.find(c => c.field === 'decrease')?.label || 'Decrease'}:</span>
                <span>${money(totalDecrease)}</span>
              </div>
              <div class="summary-item total">
                <span>Closing Balance:</span>
                <span>${money(entityBalance)}</span>
              </div>
            </div>
          ` : ''}

          <div class="footer">
            <p><strong>This is a computer-generated document. No signature is required.</strong></p>
            <p>Generated by Account Register Management System</p>
            <p>© ${new Date().getFullYear()} Your Business Name. All rights reserved.</p>
          </div>
        </body>
      </html>
    `;

    printWindow.document.write(printContent);
    printWindow.document.close();
    
    // Wait for content to load then print
    printWindow.onload = () => {
      printWindow.focus();
      setTimeout(() => {
        printWindow.print();
        printWindow.close();
      }, 250);
    };

    toast.success("Print dialog opened");
  };

  /* ---------------------- TXN MODAL ---------------------- */

  const [txnOpen, setTxnOpen] = React.useState(false);
  const [txnKind, setTxnKind] = React.useState<EntityType>("customer");
  const [txnDate, setTxnDate] = React.useState<Date>(new Date());
  const [txnType, setTxnType] = React.useState("1");
  const [txnMethod, setTxnMethod] = React.useState("-1");
  const [txnAmount, setTxnAmount] = React.useState<number>(0);
  const [txnRemarks, setTxnRemarks] = React.useState("");
  const [isSaving, setIsSaving] = React.useState(false);
  const amountRef = React.useRef<HTMLInputElement>(null);

  const openNewModal = () => {
    setShowValidation(true);
    if (!entityName) return;
    setTxnKind(entityType);
    setTxnDate(new Date());
    setTxnType("1");
    setTxnMethod("-1");
    setTxnAmount(0);
    setTxnRemarks("");
    setTxnOpen(true);
  };

  React.useEffect(() => {
    if (txnOpen) setTimeout(() => amountRef.current?.select(), 0);
  }, [txnOpen]);

  const modalTitle =
    txnKind === "customer" ? "Account Receivable" :
    txnKind === "vendor" ? "Account Payable" :
    txnKind === "cashbank" ? "Bank Deposit" : 
    txnKind === "loan" ? "Loan Payment" : "Expense";

  const primaryBtnText =
    txnKind === "customer" || txnKind === "vendor" ? "Pay" :
    txnKind === "cashbank" ? "Deposit" : "Paid";

  /* ---------------------- Submit Payment ---------------------- */
  const executePayment = async () => {
    try {
      if (!entityName) return;

      let accountId: number | null = null;
      const typeId = ENTITY_TYPE_ID[entityType];

      if (entityType === "expense") {
        accountId = expenseMap?.[entityName];
      } else if (entityType === "vendor") {
        const vendor = vendorMap?.[entityName];
        accountId = vendor?.vendor_acc_id;
      } else if (entityType === "customer") {
        const customer = customerMap?.[entityName];
        accountId = customer?.cust_acc_id;
      } else if (entityType === "cashbank") {
        const account = cashBankMap?.[entityName];
        accountId = account?.acc_id;
      } else if (entityType === "loan") {
        const loan = loanMap?.[entityName];
        accountId = loan?.acc_id;
      }

      if (!accountId) {
        setErrorRegister("Select a valid account.");
        return;
      }

      if (!txnAmount || txnAmount <= 0) {
        setErrorRegister("Enter a valid amount.");
        return;
      }

      setErrorRegister(null);
      setIsSaving(true);

      const payload = {
        type: typeId,
        R_caccount_id: accountId,
        payment_method: parseInt(txnMethod),
        payment_type: txnType,
        paid_total: txnAmount,
        payment_remarks: txnRemarks,
        payment_paid_date: format(txnDate, "dd-MM-yyyy"),
        payment_time: format(txnDate, "HH:mm:ss"),
      };

      const res = await fetch(apiUrl("account/payments"), {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.message || `Payment save failed (${res.status})`);
      }

      const result = await res.json();
      
      if (result.success) {
        toast.success("Payment added successfully");
        setTxnOpen(false);
        setRefreshKey((k) => k + 1);
      } else {
        throw new Error(result.message || "Payment failed");
      }
    } catch (err: unknown) {
      console.error("Payment save error:", err);
      const message = getErrorMessage(err);
      toast.error(message || "Failed to save payment");
      setErrorRegister(message || "Failed to save payment. Please try again.");
    } finally {
      setIsSaving(false);
    }
  };

  const submitPayment = () => {
    if (txnMethod === "-1" && (entityType === "vendor" || entityType === "expense")) {
      if (cashBalance < txnAmount) {
        setPendingPayment(() => executePayment);
        setShowInsufficientFundsDialog(true);
        return;
      }
    }
    
    executePayment();
  };

  const handleContinuePayment = () => {
    setShowInsufficientFundsDialog(false);
    if (pendingPayment) {
      pendingPayment();
      setPendingPayment(null);
    }
  };

  const handleCancelPayment = () => {
    setShowInsufficientFundsDialog(false);
    setPendingPayment(null);
  };

  /* -------------------------------- Render -------------------------------- */

  return (
    <DefaultLayout>
      <div className="space-y-4 text-sm text-[#24435c]">
        <div className={desktopWindowClass}>
          <div className={`${desktopHeaderClass} flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between`}>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#31597b]">
                Banking Center
              </p>
              <h1 className="text-xl font-semibold text-[#1f3f5b]">Register</h1>
              <p className="text-xs text-[#2f5878]">
                Review activity, post payments, and print account register details.
              </p>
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
                <Button size="sm" onClick={openNewModal} className={`${desktopButtonClass} h-8 px-3`}>
                  <Plus className="mr-2 h-4 w-4" />
                  New
                </Button>
                <Button size="sm" onClick={handlePrint} className={`${desktopButtonClass} h-8 px-3`}>
                  <Printer className="mr-2 h-4 w-4" />
                  Print
                </Button>
                <Button size="sm" className={`${desktopButtonClass} h-8 px-3`} disabled={selectedIds.length !== 1}>
                  <Pencil className="mr-2 h-4 w-4" />
                  Edit
                </Button>
                <Button size="sm" className={`${desktopButtonClass} h-8 px-3`} disabled={selectedIds.length === 0}>
                  <Trash2 className="mr-2 h-4 w-4" />
                  Delete
                </Button>
                <Button size="sm" className={`${desktopButtonClass} h-8 px-3`}>
                  <FileText className="mr-2 h-4 w-4" />
                  Print Entry
                </Button>
                <Button size="sm" className={`${desktopButtonClass} h-8 px-3`}>
                  <Send className="mr-2 h-4 w-4" />
                  Send SMS
                </Button>
                <div className="ml-auto flex min-w-[220px] items-center justify-between rounded-sm border border-[#9db8cf] bg-[#f8fbfe] px-3 py-1.5 text-xs shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]">
                  <span className="font-semibold uppercase tracking-[0.18em] text-[#557793]">Cash Balance</span>
                  <span className={`text-sm font-bold ${cashBalance < 0 ? "text-[#b33b2e]" : "text-[#2f6b2b]"}`}>
                    {isLoadingCash ? "Loading..." : money(cashBalance)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <Toaster position="top-right" richColors />

        <div className={desktopWindowClass}>
          <div className={`${desktopHeaderClass} px-4 py-2`}>
            <h2 className="text-sm font-semibold text-[#1f3f5b]">Register Filters</h2>
          </div>
          <div className="grid gap-4 p-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(280px,0.9fr)]">
            <div className="rounded-sm border border-[#9db8cf] bg-[#eef5fb] p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]">
              <div className="grid gap-3 md:grid-cols-[120px_minmax(160px,180px)_minmax(0,1fr)] md:items-start">
                <label className="pt-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#496b88]">
                  Register For
                </label>
                <select
                  className={`${desktopInputClass} px-2`}
                  value={entityType}
                  onChange={(e) => {
                    setEntityType(e.target.value as EntityType);
                    setEntityName("");
                    setRows([]);
                  }}
                >
                  <option value="customer">Customer</option>
                  <option value="vendor">Vendor</option>
                  <option value="cashbank">Cash &amp; Bank</option>
                  <option value="expense">Expense</option>
                  <option value="loan">Loans</option>
                </select>

                <div className="relative">
                  <SearchableSelect
                    value={entityName}
                    onChange={setEntityName}
                    options={entityOptions}
                    placeholder={`Select a ${ENTITY_LABEL[entityType]}...`}
                    invalid={showValidation && !entityName}
                    isLoading={isLoadingEntity}
                  />
                  {showValidation && !entityName && (
                    <AlertCircle className="absolute right-[-18px] top-2.5 h-4 w-4 text-red-500" />
                  )}
                  {entityError && <div className="mt-1 text-xs text-[#b33b2e]">{entityError}</div>}
                </div>
              </div>

              <div className="mt-3 grid gap-3 lg:grid-cols-[minmax(0,1fr)_270px]">
                <div className="rounded-sm border border-[#b3c8db] bg-white p-2">
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-[0.14em] text-[#496b88]">
                    Notes / Contact Summary
                  </label>
                  <Textarea
                    className="min-h-[88px] rounded-sm border-[#7ca1bf] bg-white text-[#1f3f5b]"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Notes..."
                  />
                  {selectedVendor && (
                    <div className="mt-2 space-y-0.5 text-xs text-[#56748d]">
                      <div><strong>Contact:</strong> {selectedVendor.vendor_contact || "N/A"}</div>
                      <div><strong>Phone:</strong> {selectedVendor.vendor_phone || "N/A"}</div>
                      <div><strong>Status:</strong> {selectedVendor.vendor_status}</div>
                    </div>
                  )}
                  {selectedCustomer && (
                    <div className="mt-2 space-y-0.5 text-xs text-[#56748d]">
                      <div><strong>Contact:</strong> {selectedCustomer.cust_contact || "N/A"}</div>
                      <div><strong>Phone:</strong> {selectedCustomer.cust_phone || "N/A"}</div>
                      <div><strong>Status:</strong> {selectedCustomer.cust_status}</div>
                    </div>
                  )}
                  {selectedCashBank && (
                    <div className="mt-2 space-y-0.5 text-xs text-[#56748d]">
                      <div><strong>Account:</strong> {selectedCashBank.acc_name}</div>
                      <div><strong>Code:</strong> {selectedCashBank.acc_code}</div>
                      {selectedCashBank.current_balance !== undefined && (
                        <div><strong>Balance:</strong> {money(selectedCashBank.current_balance)}</div>
                      )}
                    </div>
                  )}
                  {selectedLoan && (
                    <div className="mt-2 space-y-0.5 text-xs text-[#56748d]">
                      <div><strong>Account:</strong> {selectedLoan.acc_name}</div>
                      {selectedLoan.current_balance !== undefined && (
                        <div><strong>Balance:</strong> {money(selectedLoan.current_balance)}</div>
                      )}
                    </div>
                  )}
                </div>

                <div className="rounded-sm border border-[#b3c8db] bg-white p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]">
                  <div className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#496b88]">
                    Statement Period
                  </div>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-[#355676]">From Date</span>
                      <div className="relative w-[190px]">
                        <DatePicker
                          selected={fromDate}
                          onChange={(date) => {
                            if (date) setFromDate(date);
                          }}
                          dateFormat="dd-MM-yyyy"
                          showMonthDropdown
                          showYearDropdown
                          yearDropdownItemNumber={10}
                          className={`w-full ${desktopInputClass} pr-9`}
                          wrapperClassName="w-full"
                        />
                        <Calendar className="pointer-events-none absolute right-3 top-2.5 h-4 w-4 text-[#5e7e9a]" />
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-[#355676]">End Date</span>
                      <div className="relative w-[190px]">
                        <DatePicker
                          selected={toDate}
                          onChange={(date) => {
                            if (date) setToDate(date);
                          }}
                          dateFormat="dd-MM-yyyy"
                          showMonthDropdown
                          showYearDropdown
                          yearDropdownItemNumber={10}
                          className={`w-full ${desktopInputClass} pr-9`}
                          wrapperClassName="w-full"
                        />
                        <Calendar className="pointer-events-none absolute right-3 top-2.5 h-4 w-4 text-[#5e7e9a]" />
                      </div>
                    </div>
                  </div>
                  <div className="mt-3 flex items-center justify-between rounded-sm border border-[#d0deea] bg-[#eef5fb] px-3 py-2 text-xs">
                    <span className="font-semibold uppercase tracking-[0.14em] text-[#557793]">Current Balance</span>
                    <span className="text-sm font-bold text-[#234a68]">{money(entityBalance)}</span>
                  </div>
                  <div className="mt-3 flex justify-end">
                    <Button size="sm" className={`${desktopButtonClass} h-8 px-4`} onClick={search}>
                      Search
                    </Button>
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-sm border border-[#9db8cf] bg-[linear-gradient(180deg,#edf4fb_0%,#dde9f4_100%)] p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]">
              <div className="text-xs font-semibold uppercase tracking-[0.14em] text-[#496b88]">
                Register Snapshot
              </div>
              <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-1">
                <div className="rounded-sm border border-[#b3c8db] bg-white px-3 py-2">
                  <div className="text-[11px] uppercase tracking-[0.14em] text-[#607f99]">Entries</div>
                  <div className="text-lg font-semibold text-[#20415d]">{filtered.length}</div>
                </div>
                <div className="rounded-sm border border-[#b3c8db] bg-white px-3 py-2">
                  <div className="text-[11px] uppercase tracking-[0.14em] text-[#607f99]">
                    {columns.find((col) => col.field === "increase")?.label || "Increase"}
                  </div>
                  <div className="text-lg font-semibold text-[#20415d]">
                    {money(filtered.reduce((sum, row) => sum + toNumber(row.increase), 0))}
                  </div>
                </div>
                <div className="rounded-sm border border-[#b3c8db] bg-white px-3 py-2">
                  <div className="text-[11px] uppercase tracking-[0.14em] text-[#607f99]">
                    {columns.find((col) => col.field === "decrease")?.label || "Decrease"}
                  </div>
                  <div className="text-lg font-semibold text-[#20415d]">
                    {money(filtered.reduce((sum, row) => sum + toNumber(row.decrease), 0))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className={desktopWindowClass}>
          <div className={`${desktopHeaderClass} flex items-center justify-between px-4 py-2`}>
            <h2 className="text-sm font-semibold text-[#1f3f5b]">
              {ENTITY_LABEL[entityType]} Register Entries
            </h2>
            <div className="text-xs text-[#456684]">{entityName || "No account selected"}</div>
          </div>
          <div className="p-3">
            <div className="rounded-sm border border-[#9db8cf] bg-white">
              <ScrollArea className="h-[calc(100vh-22rem)] min-h-[360px]">
                {isLoadingRegister && (
                  <div className="px-4 py-10 text-center text-[#607f99]">Loading register...</div>
                )}
                {errorRegister && (
                  <div className="px-4 py-10 text-center text-[#b33b2e]">{errorRegister}</div>
                )}

                <div className="space-y-2 p-2 md:hidden">
                  {filtered.map((r) => (
                    <div key={r.id} className="rounded-sm border border-[#b3c8db] bg-[#f8fbfe] p-3">
                      <div className="flex items-center justify-between gap-2">
                        <label className="flex items-center gap-2 text-sm font-medium text-[#20415d]">
                          <input
                            type="checkbox"
                            checked={selectedIds.includes(r.id)}
                            onChange={() => toggleId(r.id)}
                          />
                          <span>{r.payee || r.account}</span>
                        </label>
                        <span className="text-xs text-[#607f99]">{r.date}</span>
                      </div>
                      {r.number && <div className="mt-1 text-xs text-[#607f99]">#{r.number}</div>}
                      {r.description && <div className="mt-1 text-sm text-[#355676]">{r.description}</div>}
                      <div className="mt-3 grid grid-cols-3 gap-2 text-sm">
                        {columns
                          .filter((c) => c.field === "increase" || c.field === "decrease" || c.field === "balance")
                          .map((col) => (
                            <div key={col.field} className="rounded-sm border border-[#d0deea] bg-white p-2">
                              <div className="text-[11px] uppercase tracking-[0.08em] text-[#607f99]">
                                {col.label}
                              </div>
                              <div className="text-right font-medium text-[#20415d]">
                                {col.format ? col.format(r[col.field]) : r[col.field]}
                              </div>
                            </div>
                          ))}
                      </div>
                    </div>
                  ))}

                  {filtered.length === 0 && !isLoadingRegister && !errorRegister && (
                    <div className="px-4 py-10 text-center text-[#607f99]">No entries found.</div>
                  )}
                </div>

                <div className="hidden min-w-[1100px] md:block">
                  <table className="w-full border-collapse text-sm">
                    <thead className="bg-[linear-gradient(180deg,#eef5fb_0%,#d7e6f2_100%)] text-[#21425f]">
                      <tr className="border-b border-[#9db8cf] [&>th]:px-3 [&>th]:py-2">
                        <th className="w-10"></th>
                        {columns.map((col) => (
                          <th
                            key={col.field}
                            className={`${col.width || ""} ${col.align === "right" ? "text-right" : "text-left"}`}
                          >
                            {col.label}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {filtered.map((r) => (
                        <tr key={r.id} className="border-b border-[#d6e2ec] hover:bg-[#eef5fb]">
                          <td className="px-3 py-2">
                            <input
                              type="checkbox"
                              checked={selectedIds.includes(r.id)}
                              onChange={() => toggleId(r.id)}
                            />
                          </td>
                          {columns.map((col) => (
                            <td
                              key={col.field}
                              className={`px-3 py-2 text-[#355676] ${col.align === "right" ? "text-right" : ""}`}
                            >
                              {col.format ? col.format(r[col.field]) : r[col.field]}
                            </td>
                          ))}
                        </tr>
                      ))}
                      {filtered.length === 0 && !isLoadingRegister && !errorRegister && (
                        <tr>
                          <td colSpan={columns.length + 1} className="px-3 py-10 text-center text-[#607f99]">
                            No entries found.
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

      {/* Transaction Modal */}
      <Dialog open={txnOpen} onOpenChange={setTxnOpen}>
        <DialogContent className="w-[calc(100vw-1rem)] max-h-[90svh] overflow-y-auto border-[#6e94b6] bg-[linear-gradient(180deg,#f7fbff_0%,#d8e7f3_100%)] p-0 shadow-[0_18px_45px_rgba(21,53,84,0.35)] sm:max-w-md">
          <DialogHeader className={`${desktopHeaderClass} px-4 py-3`}>
            <DialogTitle className="text-base font-semibold text-[#1f3f5b]">{modalTitle}</DialogTitle>
          </DialogHeader>

          <div className="space-y-3 p-4 text-[#24435c]">
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-[0.14em] text-[#496b88]">Date Paid</label>
              <div className="relative">
                <DatePicker
                  selected={txnDate}
                  onChange={(date) => {
                    if (date) setTxnDate(date);
                  }}
                  dateFormat="dd-MM-yyyy"
                  showMonthDropdown
                  showYearDropdown
                  yearDropdownItemNumber={10}
                  className={`w-full ${desktopInputClass} pr-9`}
                  wrapperClassName="w-full"
                />
                <Calendar className="pointer-events-none absolute right-3 top-2.5 h-4 w-4 text-[#5e7e9a]" />
              </div>
            </div>

            {txnKind !== "cashbank" && (
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-[0.14em] text-[#496b88]">Type</label>
                <select
                  className={`${desktopInputClass} w-full px-2`}
                  value={txnType}
                  onChange={(e) => setTxnType(e.target.value)}
                >
                  <option value="1">Payment</option>
                  <option value="2">Receipt</option>
                  <option value="3">Discount</option>
                </select>
              </div>
            )}

            {(txnKind === "customer" || txnKind === "vendor" || txnKind === "loan") && (
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-[0.14em] text-[#496b88]">Balance</label>
                <Input readOnly className={desktopInputClass} value={money(entityBalance)} />
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-[0.14em] text-[#496b88]">
                {txnKind === "cashbank" ? "Deposit:" : "Pay:"}
              </label>
              <Input
                ref={amountRef}
                inputMode="decimal"
                value={String(txnAmount ?? 0)}
                onChange={(e) => setTxnAmount(parseFloat(e.target.value || "0"))}
                className="h-11 rounded-sm border border-[#7ca1bf] bg-white text-lg text-[#1f3f5b] shadow-[inset_0_1px_2px_rgba(15,54,88,0.08)]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-[0.14em] text-[#496b88]">Payment Method</label>
                <select
                  className={`${desktopInputClass} w-full px-2`}
                  value={txnMethod}
                  onChange={(e) => setTxnMethod(e.target.value)}
                  disabled={isLoadingPaymentMethods}
                >
                  {isLoadingPaymentMethods ? (
                    <option>Loading...</option>
                  ) : (
                    paymentMethods.map((method) => (
                      <option key={method.id} value={method.id}>
                        {method.name}
                      </option>
                    ))
                  )}
                </select>
              </div>
              {txnKind !== "cashbank" && (
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-[0.14em] text-[#496b88]">Sales Rep</label>
                  <select
                    value={selectRep}
                    onChange={(e) => setSelectRep(e.target.value)}
                    onClick={() => fetchSalesReps()}
                    className={`${desktopInputClass} w-full`}
                  >
                    <option value="-1">All Sales Reps</option>
                    {salesReps.map((rep, idx) => (
                      <option key={`rep-${rep.id || idx}`} value={rep.id}>
                        {rep.salesrep_name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-[0.14em] text-[#496b88]">Remarks</label>
              <Textarea
                value={txnRemarks}
                onChange={(e) => setTxnRemarks(e.target.value)}
                className="min-h-[96px] rounded-sm border-[#7ca1bf] bg-white text-[#1f3f5b]"
              />
            </div>
          </div>

          <DialogFooter className="flex flex-col-reverse gap-2 border-t border-[#9db8cf] bg-[#d7e6f3] px-4 py-3 sm:flex-row sm:items-center sm:justify-end">
            <Button className={`${desktopButtonClass} h-8 px-4`} onClick={() => setTxnOpen(false)} disabled={isSaving}>
              Cancel
            </Button>
            <Button 
              className={`${desktopButtonClass} h-8 px-4`}
              onClick={() => {
                submitPayment();
              }}
              disabled={isSaving}
            >
              {isSaving ? "Saving..." : "Pay and Print"}
            </Button>
            <Button className={`${desktopButtonClass} h-8 px-4`} onClick={submitPayment} disabled={isSaving}>
              {isSaving ? "Saving..." : primaryBtnText}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Insufficient Funds Alert Dialog */}
      <AlertDialog open={showInsufficientFundsDialog} onOpenChange={setShowInsufficientFundsDialog}>
        <AlertDialogContent className="border-[#6e94b6] bg-[linear-gradient(180deg,#f7fbff_0%,#d8e7f3_100%)] p-0 shadow-[0_18px_45px_rgba(21,53,84,0.35)]">
          <AlertDialogHeader className={`${desktopHeaderClass} px-4 py-3`}>
            <AlertDialogTitle className="flex items-center gap-2 text-base font-semibold text-[#1f3f5b]">
              <AlertCircle className="h-5 w-5 text-amber-500" />
              Insufficient Cash Balance
            </AlertDialogTitle>
            <AlertDialogDescription className="space-y-2 px-4 pb-4 pt-3 text-sm text-[#355676]">
              <p>
                Your current cash balance (<strong>{money(cashBalance)}</strong>) is less than the payment amount (<strong>{money(txnAmount)}</strong>).
              </p>
              <p className="text-red-600 font-medium">
                Deficit: {money(txnAmount - cashBalance)}
              </p>
              <p>
                Do you want to proceed with this transaction anyway?
              </p>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="border-t border-[#9db8cf] bg-[#d7e6f3] px-4 py-3">
            <AlertDialogCancel className={`${desktopButtonClass} mt-0 h-8 px-4`} onClick={handleCancelPayment}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction onClick={handleContinuePayment} className={`${desktopButtonClass} h-8 px-4`}>
              Continue Anyway
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </DefaultLayout>
  );
}
