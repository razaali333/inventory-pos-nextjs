// app/admin/settings/page.tsx
"use client";

import * as React from "react";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
import { Command, CommandGroup, CommandItem, CommandInput, CommandEmpty } from "@/components/ui/command";
import { Check, ChevronsUpDown } from "lucide-react";

/* ================= API helpers (Laravel-first, Next fallback) ================= */
const API_BASE = process.env.NEXT_PUBLIC_API_BASE || ""; // e.g. http://localhost:8000/api

type SettingsPayload = Record<string, unknown>;
type SettingSetter = (value: unknown) => void;
type SetterMap = Record<string, SettingSetter>;

const getErrorMessage = (error: unknown) =>
  error instanceof Error ? error.message : "Failed to load settings";

async function _get(url: string) {
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) throw new Error(`${url} failed (${res.status})`);
  return res.json();
}
async function _put(url: string, data: SettingsPayload) {
  const res = await fetch(url, {
    method: "PUT",
    headers: { "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error(`${url} failed (${res.status})`);
  return res.json().catch(() => ({}));
}

async function apiGet(group: string) {
  // Try Laravel first
  if (API_BASE) {
    try {
      const j = await _get(`${API_BASE}/settings/${group}`);
      if (j?.data) return j.data;
    } catch (e) {
      console.warn("Laravel GET failed, falling back to Next /api:", e);
    }
  }
  // Fallback Next.js route
  const j2 = await _get(`/api/settings/${group}`);
  return j2?.data ?? {};
}

async function apiPut(group: string, data: SettingsPayload) {
  // Try Laravel first
  if (API_BASE) {
    try {
      await _put(`${API_BASE}/settings/${group}`, data);
      return;
    } catch (e) {
      console.warn("Laravel PUT failed, falling back to Next /api:", e);
    }
  }
  // Fallback Next.js route
  await _put(`/api/settings/${group}`, data);
}

/* ================= Searchable Select ================= */
type SelectOption = { value: string; label: string };
function SearchableSelect({
  value,
  onValueChange,
  options,
  placeholder = "Select…",
  className = "",
}: {
  value: string;
  onValueChange: (v: string) => void;
  options: SelectOption[];
  placeholder?: string;
  className?: string;
}) {
  const [open, setOpen] = React.useState(false);
  const label = options.find((o) => o.value === value)?.label ?? placeholder;
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          className={`h-9 w-full justify-between text-left ${className}`}
        >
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
              >
                <Check
                  className={`mr-2 h-4 w-4 ${value === o.value ? "opacity-100" : "opacity-0"}`}
                />
                {o.label}
              </CommandItem>
            ))}
          </CommandGroup>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

/* ================= Small layout helpers ================= */
function Row({
  label,
  required,
  children,
  help,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
  help?: React.ReactNode;
}) {
  return (
    <div className="grid grid-cols-1 items-start gap-2 border-b px-3 py-3 sm:grid-cols-[220px_1fr]">
      <div className="text-xs text-gray-700 sm:text-right sm:pr-4 pt-1">
        <span className="font-medium">
          {required ? <span className="text-red-600">*</span> : null} {label}:
        </span>
        {help ? (
          <div className="mt-1 text-[11px] text-muted-foreground sm:mt-2">{help}</div>
        ) : null}
      </div>
      <div>{children}</div>
    </div>
  );
}
function YesNo({ value, onChange }: { value: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center gap-5 text-sm">
      <label className="inline-flex items-center gap-2">
        <input type="radio" checked={value} onChange={() => onChange(true)} />
        <span>Yes</span>
      </label>
      <label className="inline-flex items-center gap-2">
        <input type="radio" checked={!value} onChange={() => onChange(false)} />
        <span>No</span>
      </label>
    </div>
  );
}

/* ================= Options ================= */
const currencyOptions: SelectOption[] = [
  { value: "USD", label: "USD — US Dollar" },
  { value: "AED", label: "AED — UAE Dirham" },
  { value: "PKR", label: "PKR — Pakistani Rupee" },
  { value: "EUR", label: "EUR — Euro" },
];
const tzOptions: SelectOption[] = [
  { value: "Asia/Dubai", label: "Asia/Dubai (GMT+4)" },
  { value: "Asia/Karachi", label: "Asia/Karachi (GMT+5)" },
  { value: "Europe/Berlin", label: "Europe/Berlin" },
  { value: "UTC", label: "UTC" },
];
const smtpSecOptions: SelectOption[] = [
  { value: "none", label: "None" },
  { value: "ssl", label: "SSL" },
  { value: "tls", label: "TLS" },
];
const smsProviders: SelectOption[] = [
  { value: "twilio", label: "Twilio" },
  { value: "nexmo", label: "Nexmo / Vonage" },
  { value: "custom", label: "Custom HTTP API" },
];
const templateOptions: SelectOption[] = [
  { value: "aursoft", label: "aursoft" },
  { value: "classic", label: "classic" },
  { value: "modern", label: "modern" },
];
const homeMsgBlockOptions: SelectOption[] = [
  { value: "none", label: "--- None ---" },
  { value: "top_banner", label: "Top banner" },
  { value: "offers", label: "Offers block" },
  { value: "news", label: "News ticker" },
];

/* ================= Page ================= */
export default function SettingsPage(): React.JSX.Element {
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  /* ----- General ----- */
  const [siteName, setSiteName] = React.useState("AurSoft");
  const [siteUrl, setSiteUrl] = React.useState("http://localhost/inventory/");
  const [storeName, setStoreName] = React.useState("Green Pharmacy & Surgical");
  const [storeDesc, setStoreDesc] = React.useState("");
  const [address, setAddress] = React.useState(
    'Main Bazar Thana Road Near Category "D" Hospital Wari, Distt: Dir Upper'
  );
  const [email, setEmail] = React.useState("umair.shahid@aursoft.com");
  const [telephone, setTelephone] = React.useState("");
  const [mobile1, setMobile1] = React.useState("Faheem 03108839388");
  const [mobile2, setMobile2] = React.useState("Taj Ali 03028825984");
  const [fax, setFax] = React.useState("");
  const [receiptTitle, setReceiptTitle] = React.useState("");
  const [thanksNote, setThanksNote] = React.useState("umair");

  /* ----- Site (per screenshot 1) ----- */
  const [siteTitle, setSiteTitle] = React.useState("AURSoft");
  const [metaDescription, setMetaDescription] = React.useState("");
  const [template, setTemplate] = React.useState("aursoft");
  const [policy, setPolicy] = React.useState("");

  /* ----- Local ----- */
  const [currency, setCurrency] = React.useState("AED");
  const [timezone, setTimezone] = React.useState("Asia/Dubai");
  const [dateFmt, setDateFmt] = React.useState("dd-MM-yyyy");
  const [timeFmt, setTimeFmt] = React.useState("HH:mm");
  const [thousandSep, setThousandSep] = React.useState(",");
  const [decimalSep, setDecimalSep] = React.useState(".");
  const [decimals, setDecimals] = React.useState(2);

  /* ----- Image ----- */
  const [logoUrl, setLogoUrl] = React.useState("");

  /* ----- Mail ----- */
  const [smtpHost, setSmtpHost] = React.useState("");
  const [smtpPort, setSmtpPort] = React.useState(587);
  const [smtpUser, setSmtpUser] = React.useState("");
  const [smtpPass, setSmtpPass] = React.useState("");
  const [smtpSec, setSmtpSec] = React.useState<"none" | "ssl" | "tls">("tls");

  /* ----- SMS ----- */
  const [smsProvider, setSmsProvider] = React.useState("twilio");
  const [smsKey, setSmsKey] = React.useState("");
  const [smsFrom, setSmsFrom] = React.useState("");

  /* ----- Options (per screenshot 2) ----- */
  const [printSize, setPrintSize] = React.useState<"small" | "large">("small");
  const [barcodeDigits, setBarcodeDigits] = React.useState<11 | 5>(11);

  const [enableCustomReports, setEnableCustomReports] = React.useState(false);
  const [showCustomerRegions, setShowCustomerRegions] = React.useState(false);
  const [showWarehouse, setShowWarehouse] = React.useState(false);
  const [showUOM, setShowUOM] = React.useState(true);
  const [enableAvgQty, setEnableAvgQty] = React.useState(false);
  const [enableRegisterTooltip, setEnableRegisterTooltip] = React.useState(true);
  const [enableInvoiceRegister, setEnableInvoiceRegister] = React.useState(false);
  const [enableBonusQty, setEnableBonusQty] = React.useState(false);
  const [requiredWarehouse, setRequiredWarehouse] = React.useState(false);
  const [displayPricesWithTax, setDisplayPricesWithTax] = React.useState(false);

  const [invoiceStartNo, setInvoiceStartNo] = React.useState("");
  const [invoicePrefix, setInvoicePrefix] = React.useState("IN/");
  const [referFriendMsg, setReferFriendMsg] = React.useState("Refer friends and get Exciting");
  const [homeMsgBlock, setHomeMsgBlock] = React.useState("none");

  /* ---------- Hydration maps ---------- */
  const settersGeneral = {
    siteName: setSiteName,
    siteUrl: setSiteUrl,
    storeName: setStoreName,
    storeDesc: setStoreDesc,
    address: setAddress,
    email: setEmail,
    telephone: setTelephone,
    mobile1: setMobile1,
    mobile2: setMobile2,
    fax: setFax,
    receiptTitle: setReceiptTitle,
    thanksNote: setThanksNote,
  } as const;

  const settersSite = {
    siteTitle: setSiteTitle,
    metaDescription: setMetaDescription,
    template: setTemplate,
    policy: setPolicy,
  } as const;

  const settersLocal = {
    currency: setCurrency,
    timezone: setTimezone,
    dateFmt: setDateFmt,
    timeFmt: setTimeFmt,
    thousandSep: setThousandSep,
    decimalSep: setDecimalSep,
    decimals: (v: unknown) => setDecimals(Number(v) || 0),
  } as const;

  const settersImage = { logoUrl: setLogoUrl } as const;

  const settersMail = {
    smtpHost: setSmtpHost,
    smtpPort: (v: unknown) => setSmtpPort(Number(v) || 0),
    smtpUser: setSmtpUser,
    smtpPass: setSmtpPass,
    smtpSec: (v: "none" | "ssl" | "tls") => setSmtpSec(v),
  } as const;

  const settersSms = {
    smsProvider: setSmsProvider,
    smsKey: setSmsKey,
    smsFrom: setSmsFrom,
  } as const;

  const settersOption = {
    printSize: (v: "small" | "large") => setPrintSize(v),
    barcodeDigits: (v: 11 | 5) => setBarcodeDigits(Number(v) === 5 ? 5 : 11),
    enableCustomReports: setEnableCustomReports,
    showCustomerRegions: setShowCustomerRegions,
    showWarehouse: setShowWarehouse,
    showUOM: setShowUOM,
    enableAvgQty: setEnableAvgQty,
    enableRegisterTooltip: setEnableRegisterTooltip,
    enableInvoiceRegister: setEnableInvoiceRegister,
    enableBonusQty: setEnableBonusQty,
    requiredWarehouse: setRequiredWarehouse,
    displayPricesWithTax: setDisplayPricesWithTax,
    invoiceStartNo: setInvoiceStartNo,
    invoicePrefix: setInvoicePrefix,
    referFriendMsg: setReferFriendMsg,
    homeMsgBlock: setHomeMsgBlock,
  } as const;

  function hydrate(
    data: Record<string, unknown>,
    setters: SetterMap
  ) {
    Object.entries(setters).forEach(([k, set]) => {
      if (data[k] !== undefined) set(data[k]);
    });
  }

  /* ---------- Load on mount ---------- */
  React.useEffect(() => {
    let mounted = true;
    setLoading(true);
    setError(null);

    (async () => {
      try {
        const [g, s, l, i, m, sm, o] = await Promise.all([
          apiGet("general"),
          apiGet("site"),
          apiGet("local"),
          apiGet("image"),
          apiGet("mail"),
          apiGet("sms"),
          apiGet("option"),
        ]);

        if (!mounted) return;

        hydrate(g, settersGeneral);
        hydrate(s, settersSite);
        hydrate(l, settersLocal);
        hydrate(i, settersImage);
        hydrate(m, settersMail);
        hydrate(sm, settersSms);
        hydrate(o, settersOption);
      } catch (e: unknown) {
        setError(getErrorMessage(e));
      } finally {
        if (mounted) setLoading(false);
      }
    })();

    return () => {
      mounted = false;
    };
  }, []);

  /* ---------- Save ---------- */
  const save = async () => {
    setSaving(true);
    setError(null);

    const payload = {
      general: {
        siteName,
        siteUrl,
        storeName,
        storeDesc,
        address,
        email,
        telephone,
        mobile1,
        mobile2,
        fax,
        receiptTitle,
        thanksNote,
      },
      site: { siteTitle, metaDescription, template, policy },
      local: { currency, timezone, dateFmt, timeFmt, thousandSep, decimalSep, decimals },
      image: { logoUrl },
      mail: { smtpHost, smtpPort, smtpUser, smtpPass, smtpSec },
      sms: { smsProvider, smsKey, smsFrom },
      option: {
        printSize,
        barcodeDigits,
        enableCustomReports,
        showCustomerRegions,
        showWarehouse,
        showUOM,
        enableAvgQty,
        enableRegisterTooltip,
        enableInvoiceRegister,
        enableBonusQty,
        requiredWarehouse,
        displayPricesWithTax,
        invoiceStartNo,
        invoicePrefix,
        referFriendMsg,
        homeMsgBlock,
      },
    } as const;

    try {
      await Promise.all([
        apiPut("general", payload.general),
        apiPut("site", payload.site),
        apiPut("local", payload.local),
        apiPut("image", payload.image),
        apiPut("mail", payload.mail),
        apiPut("sms", payload.sms),
        apiPut("option", payload.option),
      ]);
      alert("Settings saved.");
    } catch (e: unknown) {
      const message = getErrorMessage(e);
      setError(message);
      alert(`Save failed: ${message}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      {/* Toolbar */}
      <div className="flex items-center justify-between border-b px-4 py-3">
        <h2 className="text-lg font-semibold text-gray-800">Settings</h2>
        <div className="flex items-center gap-3">
          {loading && <span className="text-xs text-muted-foreground">Loading…</span>}
          {error && <span className="text-xs text-red-600">{error}</span>}
          <Button onClick={save} disabled={saving || loading} className="h-8 px-3 text-xs">
            {saving ? "Saving…" : "Save"}
          </Button>
          <Button variant="outline" className="h-8 px-3 text-xs" onClick={() => history.back()}>
            Cancel
          </Button>
        </div>
      </div>

      {/* Tabs + Forms */}
      <div className="p-3">
        <div className="overflow-hidden rounded border">
          <Tabs defaultValue="general" className="w-full">
            <div className="border-b bg-red-50 px-3">
              <TabsList className="h-9 gap-1 bg-transparent p-0 ">
                {[
                  ["general", "General"],
                  ["site", "Site"],
                  ["local", "Local"],
                  ["option", "Option"],
                  ["image", "Image"],
                  ["mail", "Mail"],
                  ["server", "Server"],
                  ["others", "Others"],
                  ["sms", "SMS"],
                  ["barcode", "Barcode Label"],
                ].map(([v, lbl]) => (
                  <TabsTrigger
                    key={v}
                    value={v}
                    className="rounded-none border-x border-t bg-white px-3 text-xs data-[state=active]:bg-white data-[state=active]:shadow-sm"
                  >
                    {lbl}
                  </TabsTrigger>
                ))}
              </TabsList>
            </div>

            {/* ---------- General ---------- */}
            <TabsContent value="general" className="m-0">
              <div className="divide-y">
                <Row label="Site Name" required>
                  <Input value={siteName} onChange={(e) => setSiteName(e.target.value)} />
                </Row>
                <Row
                  label="Site URL"
                  required
                  help={
                    <>
                      Include full URL and end with “/”. Example:{" "}
                      <span className="font-mono">http://www.yourdomain.com/path/</span>
                    </>
                  }
                >
                  <Input value={siteUrl} onChange={(e) => setSiteUrl(e.target.value)} />
                </Row>
                <Row label="Store Name" required>
                  <Input value={storeName} onChange={(e) => setStoreName(e.target.value)} />
                </Row>
                <Row label="Store Description">
                  <Input value={storeDesc} onChange={(e) => setStoreDesc(e.target.value)} />
                </Row>
                <Row label="Address" required>
                  <Textarea rows={6} value={address} onChange={(e) => setAddress(e.target.value)} />
                </Row>
                <Row label="E-Mail" required>
                  <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
                </Row>
                <Row label="Telephone" required>
                  <Input value={telephone} onChange={(e) => setTelephone(e.target.value)} />
                </Row>
                <Row label="Mobile 1">
                  <Input value={mobile1} onChange={(e) => setMobile1(e.target.value)} />
                </Row>
                <Row label="Mobile 2">
                  <Input value={mobile2} onChange={(e) => setMobile2(e.target.value)} />
                </Row>
                <Row label="Fax">
                  <Input value={fax} onChange={(e) => setFax(e.target.value)} />
                </Row>
                <Row label="Receipt Title">
                  <Input value={receiptTitle} onChange={(e) => setReceiptTitle(e.target.value)} />
                </Row>
                <Row label="Thanks Note">
                  <Input value={thanksNote} onChange={(e) => setThanksNote(e.target.value)} />
                </Row>
              </div>
            </TabsContent>

            {/* ---------- Site ---------- */}
            <TabsContent value="site" className="m-0">
              <div className="divide-y">
                <Row label="Title" required>
                  <Input value={siteTitle} onChange={(e) => setSiteTitle(e.target.value)} />
                </Row>
                <Row label="Meta Tag Description">
                  <Textarea
                    rows={10}
                    value={metaDescription}
                    onChange={(e) => setMetaDescription(e.target.value)}
                  />
                </Row>
                <Row label="Template">
                  <SearchableSelect
                    value={template}
                    onValueChange={setTemplate}
                    options={templateOptions}
                  />
                </Row>
                <Row label="Policy">
                  <Textarea rows={10} value={policy} onChange={(e) => setPolicy(e.target.value)} />
                </Row>
              </div>
            </TabsContent>

            {/* ---------- Local ---------- */}
            <TabsContent value="local" className="m-0">
              <div className="divide-y">
                <Row label="Currency" required>
                  <SearchableSelect value={currency} onValueChange={setCurrency} options={currencyOptions} />
                </Row>
                <Row label="Timezone" required>
                  <SearchableSelect value={timezone} onValueChange={setTimezone} options={tzOptions} />
                </Row>
                <Row label="Date Format" required>
                  <Input value={dateFmt} onChange={(e) => setDateFmt(e.target.value)} />
                </Row>
                <Row label="Time Format" required>
                  <Input value={timeFmt} onChange={(e) => setTimeFmt(e.target.value)} />
                </Row>
                <Row label="Thousand Separator">
                  <Input className="w-24" value={thousandSep} onChange={(e) => setThousandSep(e.target.value)} />
                </Row>
                <Row label="Decimal Separator">
                  <Input className="w-24" value={decimalSep} onChange={(e) => setDecimalSep(e.target.value)} />
                </Row>
                <Row label="Decimals">
                  <Input
                    className="w-24"
                    type="number"
                    value={decimals}
                    onChange={(e) => setDecimals(Math.max(0, Number(e.target.value) || 0))}
                  />
                </Row>
              </div>
            </TabsContent>

            {/* ---------- Option ---------- */}
            <TabsContent value="option" className="m-0">
              <div className="divide-y">
                <Row label="Invoice Print Size" help="Select your invoice printing option">
                  <div className="flex flex-wrap items-center gap-6 text-sm">
                    <label className="inline-flex items-center gap-2">
                      <input
                        type="radio"
                        checked={printSize === "small"}
                        onChange={() => setPrintSize("small")}
                      />
                      <span>Small Invoice (Thermal Printer)</span>
                    </label>
                    <label className="inline-flex items-center gap-2">
                      <input
                        type="radio"
                        checked={printSize === "large"}
                        onChange={() => setPrintSize("large")}
                      />
                      <span>Large Invoice (A4 Size)</span>
                    </label>
                  </div>
                </Row>

                <Row label="Barcode Settings" help="Barcode Digits">
                  <div className="flex items-center gap-6 text-sm">
                    <label className="inline-flex items-center gap-2">
                      <input
                        type="radio"
                        checked={barcodeDigits === 11}
                        onChange={() => setBarcodeDigits(11)}
                      />
                      <span>11 Digits</span>
                    </label>
                    <label className="inline-flex items-center gap-2">
                      <input
                        type="radio"
                        checked={barcodeDigits === 5}
                        onChange={() => setBarcodeDigits(5)}
                      />
                      <span>5 Digits</span>
                    </label>
                  </div>
                </Row>

                <Row label="Enable Custom Reports">
                  <YesNo value={enableCustomReports} onChange={setEnableCustomReports} />
                </Row>
                <Row label="Show Customer Regions">
                  <YesNo value={showCustomerRegions} onChange={setShowCustomerRegions} />
                </Row>
                <Row label="Show Warehouse">
                  <YesNo value={showWarehouse} onChange={setShowWarehouse} />
                </Row>
                <Row label="Show UOM">
                  <YesNo value={showUOM} onChange={setShowUOM} />
                </Row>
                <Row label="Enable Avg & Qty">
                  <YesNo value={enableAvgQty} onChange={setEnableAvgQty} />
                </Row>
                <Row label="Enable Register Tooltip">
                  <YesNo value={enableRegisterTooltip} onChange={setEnableRegisterTooltip} />
                </Row>
                <Row label="Enable Invoice Register">
                  <YesNo value={enableInvoiceRegister} onChange={setEnableInvoiceRegister} />
                </Row>
                <Row label="Enable Bonus Quantity">
                  <YesNo value={enableBonusQty} onChange={setEnableBonusQty} />
                </Row>
                <Row label="Required Warehouse In Invoice">
                  <YesNo value={requiredWarehouse} onChange={setRequiredWarehouse} />
                </Row>
                <Row label="Display Prices With Tax">
                  <YesNo value={displayPricesWithTax} onChange={setDisplayPricesWithTax} />
                </Row>

                <Row label="Invoice Start No." help="Set the starting number the invoices will begin from.">
                  <Input className="w-40" value={invoiceStartNo} onChange={(e) => setInvoiceStartNo(e.target.value)} />
                </Row>
                <Row label="Invoice Prefix" help="Set the invoice prefix e.g. IN/001">
                  <Input className="w-40" value={invoicePrefix} onChange={(e) => setInvoicePrefix(e.target.value)} />
                </Row>
                <Row label="Refer friend message">
                  <Input value={referFriendMsg} onChange={(e) => setReferFriendMsg(e.target.value)} />
                </Row>
                <Row label="Home page message block">
                  <SearchableSelect
                    value={homeMsgBlock}
                    onValueChange={setHomeMsgBlock}
                    options={homeMsgBlockOptions}
                  />
                </Row>
              </div>
            </TabsContent>

            {/* ---------- Image ---------- */}
            <TabsContent value="image" className="m-0">
              <div className="divide-y">
                <Row label="Logo URL">
                  <Input value={logoUrl} onChange={(e) => setLogoUrl(e.target.value)} placeholder="https://…" />
                </Row>
              </div>
            </TabsContent>

            {/* ---------- Mail ---------- */}
            <TabsContent value="mail" className="m-0">
              <div className="divide-y">
                <Row label="SMTP Host" required>
                  <Input value={smtpHost} onChange={(e) => setSmtpHost(e.target.value)} />
                </Row>
                <Row label="SMTP Port" required>
                  <Input
                    type="number"
                    className="w-32"
                    value={smtpPort}
                    onChange={(e) => setSmtpPort(Number(e.target.value) || 0)}
                  />
                </Row>
                <Row label="SMTP User">
                  <Input value={smtpUser} onChange={(e) => setSmtpUser(e.target.value)} />
                </Row>
                <Row label="SMTP Password">
                  <Input type="password" value={smtpPass} onChange={(e) => setSmtpPass(e.target.value)} />
                </Row>
                <Row label="Security">
                  <SearchableSelect
                    value={smtpSec}
                    onValueChange={(v) => setSmtpSec(v as "none" | "ssl" | "tls")}
                    options={smtpSecOptions}
                  />
                </Row>
              </div>
            </TabsContent>

            {/* ---------- Placeholders retained ---------- */}
            <TabsContent value="server" className="m-0">
              <div className="px-3 py-4 text-sm text-muted-foreground">
                Server-side options (coming soon).
              </div>
            </TabsContent>
            <TabsContent value="others" className="m-0">
              <div className="px-3 py-4 text-sm text-muted-foreground">Other settings (coming soon).</div>
            </TabsContent>
            <TabsContent value="sms" className="m-0">
              <div className="divide-y">
                <Row label="Provider">
                  <SearchableSelect value={smsProvider} onValueChange={setSmsProvider} options={smsProviders} />
                </Row>
                <Row label="API Key / Token">
                  <Input value={smsKey} onChange={(e) => setSmsKey(e.target.value)} />
                </Row>
                <Row label="From / Sender ID">
                  <Input value={smsFrom} onChange={(e) => setSmsFrom(e.target.value)} />
                </Row>
              </div>
            </TabsContent>
            <TabsContent value="barcode" className="m-0">
              <div className="px-3 py-4 text-sm text-muted-foreground">
                Barcode label settings (coming soon).
              </div>
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </>
  );
}
