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
  Printer,
  Image as ImageIcon,
  ChevronsLeft,
  ChevronsRight,
  ChevronDown,
  ChevronRight,
  Search,
  Check,
  ChevronsUpDown,
  Sparkles,
  Loader2,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem } from "@/components/ui/command";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

/* ====================================================== */
/* Helpers                                                */
/* ====================================================== */

const toNum = (v: string | number | null | undefined) => {
  const n = typeof v === "number" ? v : parseFloat(String(v ?? ""));
  return Number.isFinite(n) ? n : 0;
};
const fmt2 = (n: number) => (Number.isFinite(n) ? n.toFixed(2) : "0.00");

const desktopWindowClass =
  "overflow-hidden rounded-sm border border-[#6e94b6] bg-[linear-gradient(180deg,#f8fbfe_0%,#dceaf6_100%)] shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_2px_6px_rgba(15,54,88,0.14)]";
const desktopHeaderClass =
  "border-b border-[#6f94b3] bg-[linear-gradient(180deg,#d8ebfb_0%,#91b6d7_100%)] shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]";
const desktopButtonClass =
  "rounded-sm border border-[#7ca1bf] bg-[linear-gradient(180deg,#fefefe,#d8e6f2)] text-[#234a68] shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] hover:border-[#6489aa] hover:bg-[linear-gradient(180deg,#ffffff,#cddfed)]";
const desktopInputClass =
  "h-8 rounded-sm border border-[#7ca1bf] bg-white px-3 text-sm text-[#1f3f5b] shadow-[inset_0_1px_2px_rgba(15,54,88,0.08)] focus-visible:ring-1 focus-visible:ring-[#7da5c4]";
const desktopSectionClass =
  "rounded-sm border border-[#9db8cf] bg-white p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.88)]";

/* ====================================================== */
/* Generic searchable select (combobox)                   */
/* ====================================================== */

type Option = { value: string; label: string };
type ItemSearchFilters = {
  type?: string;
  category?: string;
  status?: string;
  search?: string;
};
type ProductListItem = {
  id: string | number;
  item_name: string;
  category_id: string | number;
  type_id: string | number;
  item_status: string | number;
  item_code?: string | null;
};
type UnitMapping = {
  uom_id?: string | number | null;
  conv_from?: string | number | null;
  sale_price?: string | number | null;
  avg_cost?: string | number | null;
};

function SearchableSelect({
  value,
  onValueChange,
  options,
  placeholder = "Select…",
  className = "h-8 w-full justify-between",
}: {
  value: string;
  onValueChange: (v: string) => void;
  options: Option[];
  placeholder?: string;
  className?: string;
}) {
  const [open, setOpen] = React.useState(false);
  const selected = options.find((o) => o.value === value)?.label;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className={`${desktopInputClass} justify-between font-normal ${className}`}
        >
          <span className="truncate">
            {selected ?? <span className="text-muted-foreground">{placeholder}</span>}
          </span>
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-60" />
        </Button>
      </PopoverTrigger>

      <PopoverContent className="w-[var(--radix-popover-trigger-width)] border-[#7ca1bf] bg-white p-0 text-[#1f3f5b] shadow-[0_10px_30px_rgba(15,54,88,0.18)]">
        <Command>
          <CommandInput placeholder={`Search ${placeholder.toLowerCase()}…`} />
          <CommandEmpty>No results found.</CommandEmpty>
          <CommandGroup>
            {options.map((opt) => (
              <CommandItem
                key={opt.value}
                value={opt.label}
                onSelect={() => {
                  onValueChange(opt.value);
                  setOpen(false);
                }}
                className="cursor-pointer"
              >
                <Check className={`mr-2 h-4 w-4 ${value === opt.value ? "opacity-100" : "opacity-0"}`} />
                {opt.label}
              </CommandItem>
            ))}
          </CommandGroup>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

/* ====================================================== */
/* CategorySelect with "Add New Category" in dropdown     */
/* ====================================================== */

function CategorySelect({
  value,
  onValueChange,
  options,
  onAddClick,
  placeholder = "Select category…",
}: {
  value: string;
  onValueChange: (v: string) => void;
  options: Option[];
  onAddClick: () => void;
  placeholder?: string;
}) {
  const [open, setOpen] = React.useState(false);
  const selected = options.find((o) => o.value === value)?.label;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className={`${desktopInputClass} w-full justify-between font-normal`}
        >
          <span className="truncate">
            {selected ?? <span className="text-muted-foreground">{placeholder}</span>}
          </span>
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-60" />
        </Button>
      </PopoverTrigger>

      <PopoverContent className="w-[var(--radix-popover-trigger-width)] border-[#7ca1bf] bg-white p-0 text-[#1f3f5b] shadow-[0_10px_30px_rgba(15,54,88,0.18)]">
        <div className="flex items-center justify-between border-b border-[#9db8cf] bg-[linear-gradient(180deg,#eef5fb_0%,#d7e6f2_100%)] px-2 py-1">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setOpen(false);
              onAddClick();
            }}
            className={`${desktopButtonClass} h-7`}
          >
            <Plus className="mr-1.5 h-4 w-4" />
            Add New Category
          </Button>
        </div>

        <Command>
          <CommandInput placeholder="Search category…" />
          <CommandEmpty>No results found.</CommandEmpty>
          <CommandGroup>
            {options.map((opt) => (
              <CommandItem
                key={opt.value}
                value={opt.label}
                onSelect={() => {
                  onValueChange(opt.value);
                  setOpen(false);
                }}
                className="cursor-pointer"
              >
                <Check className={`mr-2 h-4 w-4 ${value === opt.value ? "opacity-100" : "opacity-0"}`} />
                {opt.label}
              </CommandItem>
            ))}
          </CommandGroup>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

/* ====================================================== */
/* Loading Skeleton Component                             */
/* ====================================================== */

function LoadingSkeleton() {
  return (
    <div className="p-2 md:p-3 2xl:p-4">
      <Card className={desktopWindowClass}>
        <CardHeader className={`${desktopHeaderClass} pb-1.5`}>
          <div className="h-8 w-48 bg-muted animate-pulse rounded" />
        </CardHeader>
        <CardContent className="bg-[#eef5fb]">
          <div className="space-y-4">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
              <div key={i} className="grid grid-cols-12 gap-2">
                <div className="col-span-3 h-8 bg-muted animate-pulse rounded" />
                <div className="col-span-9 h-8 bg-muted animate-pulse rounded" />
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

/* ====================================================== */
/* Sidebar helpers & data                                 */
/* ====================================================== */

const ITEM_STATUS: Option[] = [
  { value: "activated", label: "Activated" },
  { value: "deactivated", label: "Deactivated" },
  { value: "all", label: "All" },
];

type ItemRow = {
  id: string;
  item: string;
  category: string;
  type: string;
  status: string;
  barCode: string;
};

function SidebarContent({
  categories,
  itemTypes,
  items,
  onSelectItem,
  showCollapseButton,
  onCollapse,
  isLoadingItems,
  hasMore,
  onLoadMore,
  isLoadingMore,
  onSearch,
}: {
  categories: Option[];
  itemTypes: Option[];
  items: ItemRow[];
  onSelectItem: (row: ItemRow) => void;
  showCollapseButton?: boolean;
  onCollapse?: () => void;
  isLoadingItems?: boolean;
  hasMore?: boolean;
  onLoadMore?: () => void;
  isLoadingMore?: boolean;
  onSearch?: (filters: ItemSearchFilters) => void;
}) {
  const [fType, setFType] = React.useState<string>("");
  const [fName, setFName] = React.useState<string>("");
  const [fBar, setFBar] = React.useState<string>("");
  const [fCat, setFCat] = React.useState<string>("all");
  const [fStatus, setFStatus] = React.useState<string>("all");

  const scrollContainerRef = React.useRef<HTMLDivElement>(null);

  const sidebarCats = React.useMemo<Option[]>(
    () => [{ value: "all", label: "All" }, ...categories],
    [categories]
  );

  const categoryLabel = React.useCallback(
    (val: string) => sidebarCats.find((c) => c.value === val)?.label ?? val,
    [sidebarCats]
  );

  // Client-side filtering for already loaded items
  const filtered = React.useMemo(() => {
    return items.filter((r) => {
      if (fName && !r.item.toLowerCase().includes(fName.toLowerCase())) return false;
      if (fBar && !r.barCode.includes(fBar)) return false;
      return true;
    });
  }, [items, fName, fBar]);

  const handleSearch = () => {
    if (onSearch) {
      onSearch({
        type: fType || undefined,
        category: fCat !== "all" ? fCat : undefined,
        status: fStatus !== "all" ? fStatus : undefined,
        search: fName || undefined,
      });
    }
  };

  const onShowAll = () => {
    setFType("");
    setFName("");
    setFBar("");
    setFCat("all");
    setFStatus("all");
    if (onSearch) {
      onSearch({});
    }
  };

  // Infinite scroll detection
  const handleScroll = React.useCallback(() => {
    if (!scrollContainerRef.current || !hasMore || isLoadingMore) return;

    const { scrollTop, scrollHeight, clientHeight } = scrollContainerRef.current;
    const scrollPercentage = (scrollTop + clientHeight) / scrollHeight;

    // Load more when scrolled 80% down
    if (scrollPercentage > 0.8 && onLoadMore) {
      onLoadMore();
    }
  }, [hasMore, isLoadingMore, onLoadMore]);

  React.useEffect(() => {
    const container = scrollContainerRef.current;
    if (container) {
      container.addEventListener("scroll", handleScroll);
      return () => container.removeEventListener("scroll", handleScroll);
    }
  }, [handleScroll]);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className={`${desktopHeaderClass} flex items-center justify-between px-2 py-1.5`}>
        <span className="text-sm font-semibold text-[#1f3f5b]">Item Search</span>
        {showCollapseButton && (
          <Button variant="ghost" size="icon" onClick={onCollapse} aria-label="Collapse" className="h-7 w-7 text-[#234a68] hover:bg-white/50">
            <ChevronsLeft className="h-4 w-4" />
          </Button>
        )}
      </div>

      {/* Filters */}
      <div className="space-y-2 bg-[#eef5fb] p-2">
        <div className="grid grid-cols-3 items-center gap-2">
          <label className="col-span-1 text-xs font-semibold uppercase tracking-[0.12em] text-[#496b88]">Type:</label>
          <div className="col-span-2">
            <SearchableSelect
              value={fType}
              onValueChange={setFType}
              options={itemTypes}
              className="h-8 w-full justify-between"
            />
          </div>
        </div>

        <div className="grid grid-cols-3 items-center gap-2">
          <label className="col-span-1 text-xs font-semibold uppercase tracking-[0.12em] text-[#496b88]">Name:</label>
          <Input 
            value={fName} 
            onChange={(e) => setFName(e.target.value)} 
            className={`col-span-2 ${desktopInputClass}`}
            placeholder="Search..."
            onKeyDown={(e) => e.key === "Enter" && handleSearch()}
          />
        </div>

        <div className="grid grid-cols-3 items-center gap-2">
          <label className="col-span-1 text-xs font-semibold uppercase tracking-[0.12em] text-[#496b88]">Barcode:</label>
          <Input 
            value={fBar} 
            onChange={(e) => setFBar(e.target.value)} 
            className={`col-span-2 ${desktopInputClass}`}
            placeholder="Filter by barcode..."
          />
        </div>

        <div className="grid grid-cols-3 items-center gap-2">
          <label className="col-span-1 text-xs font-semibold uppercase tracking-[0.12em] text-[#496b88]">Category:</label>
          <div className="col-span-2">
            <SearchableSelect
              value={fCat}
              onValueChange={setFCat}
              options={sidebarCats}
              className="h-8 w-full justify-between"
            />
          </div>
        </div>

        <div className="grid grid-cols-3 items-center gap-2">
          <label className="col-span-1 text-xs font-semibold uppercase tracking-[0.12em] text-[#496b88]">Status:</label>
          <div className="col-span-2">
            <SearchableSelect
              value={fStatus}
              onValueChange={setFStatus}
              options={ITEM_STATUS}
              className="h-8 w-full justify-between"
            />
          </div>
        </div>

        <div className="flex gap-2 pt-1">
          <Button className={`${desktopButtonClass} h-8 flex-1`} size="sm" onClick={handleSearch}>
            <Search className="mr-1.5 h-3.5 w-3.5" />
            Search
          </Button>
          <Button variant="outline" className={`${desktopButtonClass} h-8 flex-1`} size="sm" onClick={onShowAll}>
            Show All
          </Button>
        </div>
      </div>

      <Separator className="bg-[#9db8cf]" />

      <div className="grid grid-cols-2 gap-2 border-b border-[#9db8cf] bg-[linear-gradient(180deg,#eef5fb_0%,#d7e6f2_100%)] px-2 py-1 text-xs font-semibold text-[#21425f]">
        <div>Category</div>
        <div>Item</div>
      </div>

      <div ref={scrollContainerRef} className="min-h-0 flex-1 overflow-y-auto bg-white">
        {isLoadingItems ? (
          <div className="px-2 py-8 text-center">
            <div className="inline-block h-6 w-6 animate-spin rounded-full border-2 border-solid border-current border-r-transparent" />
            <p className="mt-2 text-xs text-muted-foreground">Loading items...</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="px-2 py-2 text-xs text-muted-foreground">
            {items.length === 0 ? "No items found." : "No results matching your search."}
          </div>
        ) : (
          <>
            <ul className="px-1.5 py-1">
              {filtered.map((row) => (
                <li key={row.id}>
                  <button
                    type="button"
                    onClick={() => onSelectItem(row)}
                    className="grid w-full grid-cols-2 gap-2 rounded-sm px-2 py-1.5 text-left text-xs text-[#24435c] hover:bg-[#eef5fb]"
                  >
                    <span className="truncate">{categoryLabel(row.category)}</span>
                    <span className="truncate">{row.item}</span>
                  </button>
                </li>
              ))}
            </ul>

            {/* Load More / Infinite Scroll Indicator */}
            {hasMore && (
              <div className="border-t border-[#d6e2ec] px-2 py-3 text-center">
                {isLoadingMore ? (
                  <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Loading more...
                  </div>
                ) : (
                  <Button
                    variant="ghost"
                    size="sm"
                    className={`${desktopButtonClass} h-8 w-full`}
                    onClick={onLoadMore}
                  >
                    Load More Items
                  </Button>
                )}
              </div>
            )}

            {!hasMore && items.length > 0 && (
              <div className="px-2 py-2 text-center text-xs text-muted-foreground">
                All items loaded ({items.length} total)
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

/* Desktop collapsible wrapper */
function ItemSidebar({
  isOpen,
  onToggle,
  onSelectItem,
  categories,
  itemTypes,
  items,
  isLoadingItems,
  hasMore,
  onLoadMore,
  isLoadingMore,
  onSearch,
}: {
  isOpen: boolean;
  onToggle: () => void;
  onSelectItem: (row: ItemRow) => void;
  categories: Option[];
  itemTypes: Option[];
  items: ItemRow[];
  isLoadingItems?: boolean;
  hasMore?: boolean;
  onLoadMore?: () => void;
  isLoadingMore?: boolean;
  onSearch?: (filters: ItemSearchFilters) => void;
}) {
  return (
    <aside
      className={[
        "relative hidden min-h-[calc(100vh-12rem)] border-r border-[#6e94b6] bg-[linear-gradient(180deg,#f8fbfe_0%,#dceaf6_100%)] transition-all duration-300 ease-in-out md:block",
        isOpen ? "w-72" : "w-10",
      ].join(" ")}
    >
      {!isOpen ? (
        <div className="absolute inset-0 flex items-center justify-center">
          <Button
            variant="ghost"
            size="icon"
            className="h-full w-full rounded-none text-[#234a68] hover:bg-white/40"
            onClick={onToggle}
            aria-label="Open item search"
          >
            <Search className="h-5 w-5" />
          </Button>
        </div>
      ) : (
        <SidebarContent
          categories={categories}
          itemTypes={itemTypes}
          items={items}
          onSelectItem={onSelectItem}
          showCollapseButton
          onCollapse={onToggle}
          isLoadingItems={isLoadingItems}
          hasMore={hasMore}
          onLoadMore={onLoadMore}
          isLoadingMore={isLoadingMore}
          onSearch={onSearch}
        />
      )}

      {!isOpen && (
        <div className="absolute bottom-2 left-1/2 -translate-x-1/2">
          <Button variant="secondary" size="icon" onClick={onToggle} aria-label="Expand" className={`${desktopButtonClass} h-8 w-8`}>
            <ChevronsRight className="h-4 w-4" />
          </Button>
        </div>
      )}
    </aside>
  );
}

/* ====================================================== */
/* Static options                                         */
/* ====================================================== */

const ACCOUNTS: Option[] = [
  { value: "asset", label: "Inventory Asset" },
  { value: "cogs", label: "Cost of Goods Sold" },
  { value: "sales", label: "Sales" },
];

const VENDORS: Option[] = [
  { value: "none", label: "Select preferred vendor" },
  { value: "v-albadar", label: "AL BADAR MEDICOSE" },
  { value: "v-taj", label: "AL TAJ MEDICINE COMPANY" },
];

/* ====================================================== */
/* Main Page                                              */
/* ====================================================== */

export default function ItemFormPage(): React.JSX.Element {
  // Loading states
  const [isLoadingOptions, setIsLoadingOptions] = React.useState(true);
  const [isLoadingItems, setIsLoadingItems] = React.useState(false);
  const [isLoadingMore, setIsLoadingMore] = React.useState(false);

  const [sidebarOpen, setSidebarOpen] = React.useState(false);
  const [mobileSheetOpen, setMobileSheetOpen] = React.useState(false);
  const [items, setItems] = React.useState<ItemRow[]>([]);
  const [hasMoreItems, setHasMoreItems] = React.useState(true);
  const [currentPage, setCurrentPage] = React.useState(1);
  const [currentFilters, setCurrentFilters] = React.useState<ItemSearchFilters>({});

  // Product Info state
  const [itemName, setItemName] = React.useState("");
  const [partNo, setPartNo] = React.useState("");
  const [qtyOnHand, setQtyOnHand] = React.useState<number>(0);
  const [avgCost, setAvgCost] = React.useState<number>(0);
  const [barCode, setBarCode] = React.useState("");
  const [purchasePrice, setPurchasePrice] = React.useState<string>("");
  const [cogsAccount, setCogsAccount] = React.useState("cogs");
  const [preferredVendor, setPreferredVendor] = React.useState("none");
  const [salesPrice, setSalesPrice] = React.useState<string>("");
  const [normalPrice, setNormalPrice] = React.useState<string>("");
  const [incomeAccount, setIncomeAccount] = React.useState("sales");
  const [assetAccount, setAssetAccount] = React.useState("asset");
  const [reorderPoint, setReorderPoint] = React.useState<string>("");
  const [itemUnit, setItemUnit] = React.useState("1");
  const [color, setColor] = React.useState("");
  const [size, setSize] = React.useState("");
  const [weight, setWeight] = React.useState("");
  const [previewUrl, setPreviewUrl] = React.useState<string | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const [tab, setTab] = React.useState<"product" | "extra" | "history">("product");
  const [addCatOpen, setAddCatOpen] = React.useState(false);
  const [newCatName, setNewCatName] = React.useState("");
  const [newCatDesc, setNewCatDesc] = React.useState("");
  const [categories, setCategories] = React.useState<Option[]>([]);
  const [category, setCategory] = React.useState("1");
  const [itemTypes, setItemTypes] = React.useState<Option[]>([]);
  const [itemType, setItemType] = React.useState("1");
  const [itemUnits, setItemUnits] = React.useState<Option[]>([]);

  const [baseSalePrice, setBaseSalePrice] = React.useState("");
  React.useEffect(() => {
    setBaseSalePrice(salesPrice || "");
  }, [salesPrice]);

  // Extra Info state
  const [baseUPC, setBaseUPC] = React.useState("");
  const [baseLookups, setBaseLookups] = React.useState("");
  const [baseAvgCost, setBaseAvgCost] = React.useState("0.00");
  const [saleUnit, setSaleUnit] = React.useState("1");
  const [purchaseUnit, setPurchaseUnit] = React.useState("1");
  type Uom = {
    unit: string;
    upc: string;
    lookups: string;
    convFrom: string;
    salePrice: string;
    purchasePrice: string;
    avgCost: string;
  };

  const [uom1, setUom1] = React.useState<Uom>({ unit: "", upc: "", lookups: "", convFrom: "", salePrice: "", purchasePrice: "", avgCost: "" });
  const [uom2, setUom2] = React.useState<Uom>({ unit: "", upc: "", lookups: "", convFrom: "", salePrice: "", purchasePrice: "", avgCost: "" });
  const [uom3, setUom3] = React.useState<Uom>({ unit: "", upc: "", lookups: "", convFrom: "", salePrice: "", purchasePrice: "", avgCost: "" });
  const [openUom, setOpenUom] = React.useState<{ 1: boolean; 2: boolean; 3: boolean }>({ 1: false, 2: false, 3: false });

  const unitOptionsFiltered = React.useCallback(
    (currentKey: "base" | "uom1" | "uom2" | "uom3"): Option[] => {
      const currentVal = { base: itemUnit, uom1: uom1.unit, uom2: uom2.unit, uom3: uom3.unit }[currentKey];
      const selectedOthers = new Set(
        Object.entries({ base: itemUnit, uom1: uom1.unit, uom2: uom2.unit, uom3: uom3.unit })
          .filter(([k]) => k !== currentKey)
          .map(([, v]) => v)
          .filter(Boolean)
      );
      return itemUnits.filter((opt) => !selectedOthers.has(opt.value) || opt.value === currentVal);
    },
    [itemUnit, uom1.unit, uom2.unit, uom3.unit, itemUnits]
  );

  React.useEffect(() => {
    const order = ["base", "uom1", "uom2", "uom3"] as const;
    const values = { base: itemUnit, uom1: uom1.unit, uom2: uom2.unit, uom3: uom3.unit };
    const seen = new Set<string>();

    for (const key of order) {
      const val = values[key];
      if (!val) continue;
      if (seen.has(val)) {
        if (key === "uom1") setUom1((p) => (p.unit ? { ...p, unit: "" } : p));
        if (key === "uom2") setUom2((p) => (p.unit ? { ...p, unit: "" } : p));
        if (key === "uom3") setUom3((p) => (p.unit ? { ...p, unit: "" } : p));
      } else {
        seen.add(val);
      }
    }
  }, [itemUnit, uom1.unit, uom2.unit, uom3.unit]);

  const recalcUomPrices = React.useCallback(
    (which: 1 | 2 | 3, convStr: string) => {
      const factor = toNum(convStr);
      const baseSale = toNum(baseSalePrice || salesPrice);
      const basePurch = toNum(purchasePrice);

      const sale = fmt2(baseSale * factor);
      const purch = fmt2(basePurch * factor);

      if (which === 1) setUom1((p) => ({ ...p, salePrice: sale, purchasePrice: purch }));
      if (which === 2) setUom2((p) => ({ ...p, salePrice: sale, purchasePrice: purch }));
      if (which === 3) setUom3((p) => ({ ...p, salePrice: sale, purchasePrice: purch }));
    },
    [baseSalePrice, salesPrice, purchasePrice]
  );

  React.useEffect(() => recalcUomPrices(1, uom1.convFrom), [uom1.convFrom, recalcUomPrices]);
  React.useEffect(() => recalcUomPrices(2, uom2.convFrom), [uom2.convFrom, recalcUomPrices]);
  React.useEffect(() => recalcUomPrices(3, uom3.convFrom), [uom3.convFrom, recalcUomPrices]);

  // Fetch items list with pagination
  const fetchItems = React.useCallback(async (page = 1, filters: ItemSearchFilters = {}, append = false) => {
    if (page === 1) {
      setIsLoadingItems(true);
    } else {
      setIsLoadingMore(true);
    }

    try {
      const params = new URLSearchParams({
        minimal: "true",
        limit: "50",
      });
      Object.entries(filters).forEach(([key, value]) => {
        if (value) params.set(key, value);
      });

      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE}/products?${params}`,
        {
          headers: { Accept: "application/json", "X-Requested-With": "XMLHttpRequest" },
        }
      );
      
      if (!response.ok) return;
      const data = (await response.json()) as ProductListItem[];
      if (!Array.isArray(data)) return;
      
      const formattedItems: ItemRow[] = data.map((it) => ({
        id: String(it.id),
        item: it.item_name,
        category: String(it.category_id),
        type: String(it.type_id),
        status: String(it.item_status),
        barCode: it.item_code ?? "",
      }));

      if (append) {
        setItems((prev) => [...prev, ...formattedItems]);
      } else {
        setItems(formattedItems);
      }

      // Check if there are more items (if we got less than limit, no more)
      setHasMoreItems(formattedItems.length >= 50);
      setCurrentPage(page);
    } catch (error) {
      console.error("Error fetching items:", error);
    } finally {
      setIsLoadingItems(false);
      setIsLoadingMore(false);
    }
  }, []);

  // Load more items (pagination)
  const handleLoadMore = React.useCallback(() => {
    if (!isLoadingMore && hasMoreItems) {
      const nextPage = currentPage + 1;
      fetchItems(nextPage, currentFilters, true);
    }
  }, [currentPage, currentFilters, hasMoreItems, isLoadingMore]);

  // Handle search with filters
  const handleSearch = React.useCallback((filters: ItemSearchFilters) => {
    setCurrentFilters(filters);
    setCurrentPage(1);
    fetchItems(1, filters, false);
  }, [fetchItems]);

  // Load critical dropdown options first
  React.useEffect(() => {
    const fetchOptions = async () => {
      setIsLoadingOptions(true);
      try {
        const [productCatResponse, productTypeResponse, productUnitsResponse] = await Promise.all([
          fetch(`${process.env.NEXT_PUBLIC_API_BASE}/product-categories`),
          fetch(`${process.env.NEXT_PUBLIC_API_BASE}/product-types`),
          fetch(`${process.env.NEXT_PUBLIC_API_BASE}/get-units`),
        ]);

        if (productCatResponse.ok) {
          const catsData = await productCatResponse.json();
          setCategories(
            catsData.map((item: { id: string | number; name: string }) => ({
              value: String(item.id),
              label: item.name,
            }))
          );
        }

        if (productTypeResponse.ok) {
          const typesData = await productTypeResponse.json();
          setItemTypes(
            typesData.map((item: { id: string | number; name: string }) => ({
              value: String(item.id),
              label: item.name,
            }))
          );
        }

        if (productUnitsResponse.ok) {
          const unitsData = await productUnitsResponse.json();
          setItemUnits(
            unitsData.map((item: { id: string | number; name: string }) => ({
              value: String(item.id),
              label: item.name,
            }))
          );
        }
      } catch (error) {
        console.error("Error fetching options:", error);
      } finally {
        setIsLoadingOptions(false);
      }
    };

    fetchOptions();
  }, []);

  // Load items lazily when sidebar opens
  React.useEffect(() => {
    if ((sidebarOpen || mobileSheetOpen) && items.length === 0 && !isLoadingItems) {
      fetchItems(1, {}, false);
    }
  }, [fetchItems, isLoadingItems, items.length, mobileSheetOpen, sidebarOpen]);

  function openAddCategory() {
    setNewCatName("");
    setNewCatDesc("");
    setAddCatOpen(true);
  }

  function saveNewCategory() {
    const name = newCatName.trim();
    if (!name) return;
    const value = name.toLowerCase().replace(/\s+/g, "-");
    if (!categories.some((c) => c.value === value)) {
      setCategories((prev) => [...prev, { value, label: name }]);
    }
    setCategory(value);
    setAddCatOpen(false);
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    setPreviewUrl(f ? URL.createObjectURL(f) : null);
  }

  function reset() {
    setItemType("1");
    setItemUnit("1");
    setItemName("");
    setCategory("1");
    setPartNo("");
    setQtyOnHand(0);
    setBarCode("");
    setPurchasePrice("");
    setCogsAccount("cogs");
    setPreferredVendor("none");
    setSalesPrice("");
    setNormalPrice("");
    setIncomeAccount("sales");
    setAssetAccount("asset");
    setReorderPoint("");
    setColor("");
    setSize("");
    setWeight("");
    setPreviewUrl(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
    setTab("product");

    setBaseUPC("");
    setBaseLookups("");
    setBaseSalePrice("");
    setBaseAvgCost("0.00");
    setSaleUnit("1");
    setPurchaseUnit("1");
    setUom1({ unit: "", upc: "", lookups: "", convFrom: "", salePrice: "", purchasePrice: "", avgCost: "" });
    setUom2({ unit: "", upc: "", lookups: "", convFrom: "", salePrice: "", purchasePrice: "", avgCost: "" });
    setUom3({ unit: "", upc: "", lookups: "", convFrom: "", salePrice: "", purchasePrice: "", avgCost: "" });
  }

  function generateBarcode() {
    const code = "9" + Math.random().toString().slice(2, 13);
    setBarCode(code);
  }

  const onNew = () => reset();
  const onSave = async () => {
    const formData = new FormData();
    formData.append("item_name", itemName);
    formData.append("item_code", barCode);
    formData.append("category_id", category);
    formData.append("sort_order", "0");
    formData.append("type_id", itemType);
    formData.append("quantity", qtyOnHand.toString());
    formData.append("part_number", partNo);
    formData.append("markup", "0");
    if (fileInputRef.current?.files?.[0]) {
      formData.append("picture", fileInputRef.current.files[0]);
    }
    formData.append("opening_cost", purchasePrice || "0");
    formData.append("avg_cost", String(avgCost));
    formData.append("normal_price", normalPrice || "0");
    formData.append("sale_price", salesPrice || "0");

    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE}/products`, {
        method: "POST",
        headers: { Accept: "application/json", "X-Requested-With": "XMLHttpRequest" },
        body: formData,
      });
      if (!response.ok) throw new Error("Failed to save item");
      await response.json();
      // Refresh items list
      fetchItems(1, currentFilters, false);
    } catch (error) {
      console.error("Error saving item:", error);
    }
  };
  const onSaveNew = async () => {
    await onSave();
    reset();
  };
  const onPrintLabel = () => console.log("Print label");
  const onCopy = () => console.log("Copy item");
  const onDeactivate = () => console.log("Deactivate item");

  // Fetch single item detail using the show endpoint
  const fetchItemDetail = async (id: string) => {
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE}/products/${id}`, {
        headers: { Accept: "application/json" },
      });
      if (!res.ok) throw new Error("Failed to fetch item");
      const d = await res.json();

      setItemName(d.item_name ?? "");
      setBarCode(d.item_code ?? "");
      setCategory(String(d.category_id ?? ""));
      setItemType(String(d.type_id ?? ""));
      setQtyOnHand(Number(d.quantity ?? 0));
      setPartNo(d.part_number ?? "");
      setPurchasePrice(String(d.opening_cost ?? "0"));
      setAvgCost(Number(d.avg_cost ?? 0));
      setReorderPoint(String(d.reorder_point ?? ""));
      setSalesPrice(String(d.sale_price ?? ""));
      setNormalPrice(String(d.normal_price ?? ""));
      if (d.picture) setPreviewUrl(d.picture);

      setItemUnit(String(d.unit_id ?? "1"));
      setSaleUnit(String(d.sale_unit_id ?? "1"));
      setPurchaseUnit(String(d.purchase_unit_id ?? "1"));
      setBaseAvgCost(String(d.avg_cost != null ? d.avg_cost : "0.00"));
      setBaseSalePrice(String(d.sale_price ?? ""));

      const maps: UnitMapping[] = Array.isArray(d.unit_mappings) ? d.unit_mappings : [];
      const m = (i: number): UnitMapping => maps[i] ?? {};
      const fill = (mm: UnitMapping): Uom => ({
        unit: mm.uom_id ? String(mm.uom_id) : "",
        upc: "",
        lookups: "",
        convFrom: mm.conv_from != null ? String(mm.conv_from) : "",
        salePrice: mm.sale_price != null ? String(mm.sale_price) : "",
        purchasePrice: "",
        avgCost: mm.avg_cost != null ? String(mm.avg_cost) : "",
      });
      setUom1(fill(m(0)));
      setUom2(fill(m(1)));
      setUom3(fill(m(2)));

      setTimeout(() => {
        recalcUomPrices(1, (m(0).conv_from ?? "").toString());
        recalcUomPrices(2, (m(1).conv_from ?? "").toString());
        recalcUomPrices(3, (m(2).conv_from ?? "").toString());
      }, 0);
    } catch (e) {
      console.error(e);
    }
  };

  const handleSidebarSelect = (row: ItemRow) => {
    fetchItemDetail(row.id);
    setMobileSheetOpen(false);
  };

  const UomSection = ({
    idx,
    state,
    setState,
    currentKey,
  }: {
    idx: 1 | 2 | 3;
    state: Uom;
    setState: (u: Uom) => void;
    currentKey: "uom1" | "uom2" | "uom3";
  }) => {
    const isOpen = openUom[idx];
    return (
      <div className="overflow-hidden rounded-sm border border-[#9db8cf] bg-white shadow-[inset_0_1px_0_rgba(255,255,255,0.88)]">
        <button
          type="button"
          onClick={() => setOpenUom((p) => ({ ...p, [idx]: !p[idx] }))}
          className="flex w-full items-center justify-between bg-[linear-gradient(180deg,#eef5fb_0%,#d7e6f2_100%)] px-3 py-2 text-left text-sm font-semibold text-[#21425f]"
        >
          <span>{`Unit of Measure ${idx}`}</span>
          {isOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
        </button>
        {isOpen && (
          <div className="border-t border-[#d6e2ec] bg-[#f8fbfe] p-2.5">
            <div className="grid grid-cols-12 gap-3">
              <div className="col-span-12 lg:col-span-8 space-y-2.5">
                <div className="grid grid-cols-12 items-center gap-2">
                  <label className="col-span-12 sm:col-span-3 text-sm">Unit:</label>
                  <div className="col-span-12 sm:col-span-9">
                    <SearchableSelect
                      value={state.unit}
                      onValueChange={(v) => setState({ ...state, unit: v })}
                      options={unitOptionsFiltered(currentKey)}
                      placeholder="Select a Unit…"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-12 items-center gap-2">
                  <label className="col-span-12 sm:col-span-3 text-sm">{`Conv. ${idx}:`}</label>
                  <div className="col-span-5 sm:col-span-4">
                    <Input
                      value={state.convFrom}
                      onChange={(e) => setState({ ...state, convFrom: e.target.value })}
                      className="h-8"
                      placeholder="e.g. 6"
                    />
                  </div>
                  <div className="col-span-2 text-center text-muted-foreground">— : —</div>
                  <div className="col-span-3 sm:col-span-2">
                    <Input value="1" readOnly className={desktopInputClass} />
                  </div>
                  <div className="col-span-4 sm:col-span-3">
                    <Button
                      variant="outline"
                      size="sm"
                      className={`${desktopButtonClass} h-8 w-full`}
                      onClick={() => setState({ ...state, convFrom: "" })}
                    >
                      Reset
                    </Button>
                  </div>
                </div>

                <div className="grid grid-cols-12 items-start gap-2">
                  <label className="col-span-12 sm:col-span-3 text-sm">UPC:</label>
                  <div className="col-span-12 sm:col-span-9">
                    <Input value={state.upc} onChange={(e) => setState({ ...state, upc: e.target.value })} className={desktopInputClass} />
                  </div>
                </div>

                <div className="grid grid-cols-12 items-start gap-2">
                  <label className="col-span-12 sm:col-span-3 text-sm">Lookups:</label>
                  <div className="col-span-12 sm:col-span-9 space-y-1.5">
                    <Textarea rows={3} value={state.lookups} onChange={(e) => setState({ ...state, lookups: e.target.value })} className="rounded-sm border border-[#7ca1bf] bg-white text-sm text-[#1f3f5b] shadow-[inset_0_1px_2px_rgba(15,54,88,0.08)] focus-visible:ring-1 focus-visible:ring-[#7da5c4]" />
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="secondary"
                        className={`${desktopButtonClass} h-7`}
                        onClick={() => setState({ ...state, lookups: state.lookups ? state.lookups + "\n" : state.lookups })}
                      >
                        + Add
                      </Button>
                      <Button size="sm" variant="outline" className={`${desktopButtonClass} h-7`} onClick={() => setState({ ...state, lookups: "" })}>
                        Clear
                      </Button>
                    </div>
                  </div>
                </div>
              </div>

              <div className="col-span-12 lg:col-span-4 space-y-2.5">
                <div className="grid grid-cols-12 items-center gap-2">
                  <label className="col-span-6 text-sm">Qty on Hand:</label>
                  <div className="col-span-6">
                    <Input value="0" readOnly className={desktopInputClass} />
                  </div>
                </div>
                <div className="grid grid-cols-12 items-center gap-2">
                  <label className="col-span-5 text-sm">Sale Price:</label>
                  <div className="col-span-7">
                    <Input value={state.salePrice} onChange={(e) => setState({ ...state, salePrice: e.target.value })} className={desktopInputClass} />
                  </div>
                </div>
                <div className="grid grid-cols-12 items-center gap-2">
                  <label className="col-span-5 text-sm">Purchase Price:</label>
                  <div className="col-span-7">
                    <Input value={state.purchasePrice} onChange={(e) => setState({ ...state, purchasePrice: e.target.value })} className={desktopInputClass} />
                  </div>
                </div>
                <div className="grid grid-cols-12 items-center gap-2">
                  <label className="col-span-5 text-sm">Avg Cost.:</label>
                  <div className="col-span-7">
                    <Input value={state.avgCost || ""} onChange={(e) => setState({ ...state, avgCost: e.target.value })} className={desktopInputClass} />
                  </div>
                </div>
                <div>
                  <Button className={`${desktopButtonClass} h-8 w-full`} size="sm" variant="outline">
                    Save Unit Price
                  </Button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  };

  const ProductInfoBody = (
    <CardContent className="bg-[#eef5fb]">
      <div className="grid grid-cols-12 gap-3">
        <div className="col-span-12 lg:col-span-7 space-y-2.5">
          <div className="grid grid-cols-12 items-center gap-2">
            <label className="col-span-12 sm:col-span-3 text-sm">Item Type:</label>
            <div className="col-span-12 sm:col-span-9">
              <SearchableSelect value={itemType} onValueChange={setItemType} options={itemTypes} />
            </div>
          </div>

          <div className="grid grid-cols-12 items-center gap-2">
            <label className="col-span-12 sm:col-span-3 text-sm">Item Name:</label>
            <div className="col-span-12 sm:col-span-9">
              <Input
                value={itemName}
                onChange={(e) => setItemName(e.target.value)}
                placeholder="Type Item Code Or Name here…"
                className={desktopInputClass}
              />
            </div>
          </div>

          <div className="grid grid-cols-12 items-center gap-2">
            <label className="col-span-12 sm:col-span-3 text-sm">Category:</label>
            <div className="col-span-12 sm:col-span-9">
              <CategorySelect value={category} onValueChange={setCategory} options={categories} onAddClick={openAddCategory} />
            </div>
          </div>

          <Separator className="my-1.5 bg-[#9db8cf]" />

          <p className="text-sm font-semibold">Inventory</p>
          <div className="grid grid-cols-12 items-center gap-2">
            <label className="col-span-12 sm:col-span-3 text-sm">Part No.:</label>
            <div className="col-span-12 sm:col-span-9">
              <Input value={partNo} onChange={(e) => setPartNo(e.target.value)} className={desktopInputClass} />
            </div>
          </div>
          <div className="grid grid-cols-12 items-center gap-2">
            <label className="col-span-6 sm:col-span-3 text-sm">Quantity On Hand:</label>
            <div className="col-span-6 sm:col-span-3">
              <Input value={qtyOnHand.toString()} onChange={(e) => setQtyOnHand(parseFloat(e.target.value) || 0)} className={desktopInputClass} />
            </div>
            <label className="col-span-6 sm:col-span-3 text-sm">Avg. Cost:</label>
            <div className="col-span-6 sm:col-span-3">
              <Input value={avgCost.toFixed(2)} onChange={(e) => setAvgCost(parseFloat(e.target.value) || 0)} className={desktopInputClass} />
            </div>
          </div>

          <p className="mt-1 text-sm font-semibold">Bar Code</p>
          <div className="grid grid-cols-12 items-center gap-2">
            <label className="col-span-12 sm:col-span-3 text-sm">Bar Code:</label>
            <div className="col-span-8 sm:col-span-7">
              <Input value={barCode} onChange={(e) => setBarCode(e.target.value)} className={desktopInputClass} />
            </div>
            <div className="col-span-4 sm:col-span-2">
              <Button className={`${desktopButtonClass} h-8 w-full`} variant="outline" size="sm" onClick={generateBarcode}>
                Generate
              </Button>
            </div>
          </div>

          <p className="mt-1 text-sm font-semibold">Buying &amp; Selling</p>
          <div className="grid grid-cols-12 items-center gap-2">
            <label className="col-span-12 sm:col-span-3 text-sm">Purchase Price:</label>
            <div className="col-span-12 sm:col-span-9">
              <Input value={purchasePrice} onChange={(e) => setPurchasePrice(e.target.value)} className={desktopInputClass} />
            </div>
          </div>
          <div className="grid grid-cols-12 items-center gap-2">
            <label className="col-span-12 sm:col-span-3 text-sm">COGS Account:</label>
            <div className="col-span-12 sm:col-span-9">
              <SearchableSelect value={cogsAccount} onValueChange={setCogsAccount} options={ACCOUNTS} />
            </div>
          </div>
          <div className="grid grid-cols-12 items-center gap-2">
            <label className="col-span-12 sm:col-span-3 text-sm">Preferred Vendor:</label>
            <div className="col-span-12 sm:col-span-9">
              <SearchableSelect value={preferredVendor} onValueChange={setPreferredVendor} options={VENDORS} />
            </div>
          </div>

          <div className="grid grid-cols-12 items-center gap-2">
            <label className="col-span-12 sm:col-span-3 text-sm">Normal Price:</label>
            <div className="col-span-12 sm:col-span-9">
              <Input value={normalPrice} onChange={(e) => setNormalPrice(e.target.value)} className={desktopInputClass} />
            </div>
          </div>
          <div className="grid grid-cols-12 items-center gap-2">
            <label className="col-span-12 sm:col-span-3 text-sm">Sale Price (Base):</label>
            <div className="col-span-12 sm:col-span-9">
              <Input value={salesPrice} onChange={(e) => setSalesPrice(e.target.value)} className={desktopInputClass} />
            </div>
          </div>

          <div className="grid grid-cols-12 items-center gap-2">
            <label className="col-span-12 sm:col-span-3 text-sm">Income Account:</label>
            <div className="col-span-12 sm:col-span-9">
              <SearchableSelect value={incomeAccount} onValueChange={setIncomeAccount} options={ACCOUNTS} />
            </div>
          </div>
        </div>

        <div className="col-span-12 lg:col-span-5 space-y-3">
          <div className="flex items-start gap-3">
            <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-sm border border-[#9db8cf] bg-white">
              {previewUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={previewUrl} alt="Preview" className="h-full w-full object-cover" />
              ) : (
                <ImageIcon className="h-7 w-7 opacity-40" />
              )}
            </div>
            <div className="flex-1 space-y-1.5">
              <label className="block text-sm font-medium">Upload Picture:</label>
              <Input ref={fileInputRef} type="file" accept="image/*" onChange={handleFileChange} className={desktopInputClass} />
            </div>
          </div>

          <div>
            <p className="mb-1 text-sm font-semibold">Inventory Information</p>
            <div className="grid grid-cols-12 items-center gap-2">
              <label className="col-span-4 text-sm">Asset Account:</label>
              <div className="col-span-8">
                <SearchableSelect value={assetAccount} onValueChange={setAssetAccount} options={ACCOUNTS} />
              </div>
            </div>
          </div>

          <div>
            <p className="mb-1 mt-1 text-sm font-semibold">Storage Info</p>
            <div className="grid grid-cols-12 items-center gap-2">
              <label className="col-span-4 text-sm">Reorder Point:</label>
              <div className="col-span-8">
                <Input value={reorderPoint} onChange={(e) => setReorderPoint(e.target.value)} className={desktopInputClass} />
              </div>
            </div>
          </div>

          <div>
            <p className="mb-1 mt-1 text-sm font-semibold">Measurement</p>
            <div className="grid grid-cols-12 items-center gap-2">
              <label className="col-span-4 text-sm">Unit (Base):</label>
              <div className="col-span-8">
                <SearchableSelect value={itemUnit} onValueChange={setItemUnit} options={unitOptionsFiltered("base")} />
              </div>
            </div>
          </div>

          <div>
            <p className="mb-1 mt-1 text-sm font-semibold">Custom Field</p>
            <div className="grid grid-cols-12 items-center gap-2">
              <label className="col-span-4 text-sm">Color:</label>
              <div className="col-span-6">
                <Input value={color} onChange={(e) => setColor(e.target.value)} className={desktopInputClass} />
              </div>
              <div className="col-span-2">
                <Button variant="outline" size="sm" className={`${desktopButtonClass} h-8 w-full`}>
                  <Sparkles className="mr-1 h-4 w-4" />
                  Style
                </Button>
              </div>
            </div>
            <div className="mt-2 grid grid-cols-12 items-center gap-2">
              <label className="col-span-4 text-sm">Size:</label>
              <div className="col-span-8">
                  <Input value={size} onChange={(e) => setSize(e.target.value)} className={desktopInputClass} />
              </div>
            </div>
            <div className="mt-2 grid grid-cols-12 items-center gap-2">
              <label className="col-span-4 text-sm">Weight:</label>
              <div className="col-span-8">
                  <Input value={weight} onChange={(e) => setWeight(e.target.value)} className={desktopInputClass} />
              </div>
            </div>
          </div>
        </div>
      </div>
    </CardContent>
  );

  const ExtraInfoBody = (
    <CardContent className="bg-[#eef5fb]">
      <div className="grid grid-cols-12 gap-3">
        <div className="col-span-12 lg:col-span-8 space-y-3">
          <div className={desktopSectionClass}>
            <p className="mb-1.5 text-sm font-semibold">Basic Unit of Measure</p>
            <div className="grid grid-cols-12 gap-3">
              <div className="col-span-12 lg:col-span-8 space-y-2.5">
                <div className="grid grid-cols-12 items-center gap-2">
                  <label className="col-span-12 sm:col-span-3 text-sm">Unit:</label>
                  <div className="col-span-12 sm:col-span-9">
                    <SearchableSelect value={itemUnit} onValueChange={setItemUnit} options={unitOptionsFiltered("base")} />
                  </div>
                </div>

                <div className="grid grid-cols-12 items-center gap-2">
                  <label className="col-span-12 sm:col-span-3 text-sm">UPC:</label>
                  <div className="col-span-12 sm:col-span-9">
                    <Input value={baseUPC} onChange={(e) => setBaseUPC(e.target.value)} className={desktopInputClass} />
                  </div>
                </div>

                <div className="grid grid-cols-12 items-start gap-2">
                  <label className="col-span-12 sm:col-span-3 text-sm">Lookups:</label>
                  <div className="col-span-12 sm:col-span-9 space-y-1.5">
                    <Textarea rows={3} value={baseLookups} onChange={(e) => setBaseLookups(e.target.value)} className="rounded-sm border border-[#7ca1bf] bg-white text-sm text-[#1f3f5b] shadow-[inset_0_1px_2px_rgba(15,54,88,0.08)] focus-visible:ring-1 focus-visible:ring-[#7da5c4]" />
                    <div className="flex gap-2">
                      <Button size="sm" variant="secondary" className={`${desktopButtonClass} h-7`} onClick={() => setBaseLookups(baseLookups ? baseLookups + "\n" : baseLookups)}>
                        + Add
                      </Button>
                      <Button size="sm" variant="outline" className={`${desktopButtonClass} h-7`} onClick={() => setBaseLookups("")}>
                        Clear
                      </Button>
                    </div>
                  </div>
                </div>
              </div>

              <div className="col-span-12 lg:col-span-4 space-y-2.5">
                <div className="grid grid-cols-12 items-center gap-2">
                  <label className="col-span-6 text-sm">Qty on Hand:</label>
                  <div className="col-span-6">
                    <Input value={String(qtyOnHand)} readOnly className={desktopInputClass} />
                  </div>
                </div>
                <div className="grid grid-cols-12 items-center gap-2">
                  <label className="col-span-5 text-sm">Sale Price (Base):</label>
                  <div className="col-span-7">
                    <Input value={baseSalePrice} onChange={(e) => setBaseSalePrice(e.target.value)} className={desktopInputClass} />
                  </div>
                </div>
                <div className="grid grid-cols-12 items-center gap-2">
                  <label className="col-span-5 text-sm">Avg Cost.:</label>
                  <div className="col-span-7">
                    <Input value={baseAvgCost} onChange={(e) => setBaseAvgCost(e.target.value)} className={desktopInputClass} />
                  </div>
                </div>
              </div>
            </div>
          </div>

          <UomSection idx={1} state={uom1} setState={setUom1} currentKey="uom1" />
          <UomSection idx={2} state={uom2} setState={setUom2} currentKey="uom2" />
          <UomSection idx={3} state={uom3} setState={setUom3} currentKey="uom3" />
        </div>

        <div className="col-span-12 lg:col-span-4">
          <div className={desktopSectionClass}>
            <p className="mb-1.5 text-sm font-semibold">Ordering &amp; Selling</p>
            <div className="space-y-2.5">
              <div className="grid grid-cols-12 items-center gap-2">
                <label className="col-span-5 text-sm">Sale Unit:</label>
                <div className="col-span-7">
                  <SearchableSelect value={saleUnit} onValueChange={setSaleUnit} options={itemUnits} />
                </div>
              </div>
              <div className="grid grid-cols-12 items-center gap-2">
                <label className="col-span-5 text-sm">Purchase Unit:</label>
                <div className="col-span-7">
                  <SearchableSelect value={purchaseUnit} onValueChange={setPurchaseUnit} options={itemUnits} />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </CardContent>
  );

  const HistoryBody = (
    <CardContent>
      <div className="rounded-sm border border-[#9db8cf] bg-white p-3 text-sm text-[#607f99] shadow-[inset_0_1px_0_rgba(255,255,255,0.88)]">Order history will appear here.</div>
    </CardContent>
  );

  return (
    <DefaultLayout>
      <div className="space-y-4 text-sm text-[#24435c]">
        <div className={desktopWindowClass}>
          <div className={`${desktopHeaderClass} flex flex-col gap-3 px-4 py-3 xl:flex-row xl:items-center xl:justify-between`}>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#31597b]">Inventory Center</p>
              <h1 className="text-xl font-semibold text-[#1f3f5b]">New Inventory Item</h1>
            </div>
            <div className="grid gap-2 sm:grid-cols-3 xl:flex">
              <Button size="sm" className={`${desktopButtonClass} h-8 px-3`} onClick={onNew}><Plus className="mr-2 h-4 w-4" />New</Button>
              <Button size="sm" variant="outline" className={`${desktopButtonClass} h-8 px-3`} onClick={onSave}><Save className="mr-2 h-4 w-4" />Save</Button>
              <Button size="sm" variant="outline" className={`${desktopButtonClass} h-8 px-3`} onClick={onSaveNew}><Save className="mr-2 h-4 w-4" />Save &amp; New</Button>
              <Button size="sm" variant="outline" className={`${desktopButtonClass} h-8 px-3`} onClick={onPrintLabel}><Printer className="mr-2 h-4 w-4" />Print Label</Button>
              <Button size="sm" variant="outline" className={`${desktopButtonClass} h-8 px-3`} onClick={onCopy}><Copy className="mr-2 h-4 w-4" />Copy</Button>
              <Button size="sm" variant="outline" className={`${desktopButtonClass} h-8 px-3`} onClick={onDeactivate}><Ban className="mr-2 h-4 w-4" />Deactivate</Button>
              <Button asChild size="sm" className={`${desktopButtonClass} h-8 px-3`}>
                <Link href="/inventory/list"><XIcon className="mr-2 h-4 w-4" />Close</Link>
              </Button>
            </div>
          </div>
        </div>

        <div className="grid gap-4 xl:grid-cols-[280px_minmax(0,1fr)]">
          <ItemSidebar
            isOpen={sidebarOpen}
            onToggle={() => setSidebarOpen((v) => !v)}
            onSelectItem={handleSidebarSelect}
            categories={categories}
            itemTypes={itemTypes}
            items={items}
            isLoadingItems={isLoadingItems}
            hasMore={hasMoreItems}
            onLoadMore={handleLoadMore}
            isLoadingMore={isLoadingMore}
            onSearch={handleSearch}
          />

          <div className={desktopWindowClass}>
            <div className={`${desktopHeaderClass} px-3 py-2`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-[#1f3f5b]">{tab === "product" ? "Product Info" : tab === "extra" ? "Extra Info" : "Order History"}</h2>
                  <p className="text-xs text-[#456684]">Maintain item setup, UOM, and pricing details from one desktop-style form.</p>
                </div>
                <div className="rounded-sm border border-[#8fb0ca] bg-white/70 px-2 py-1 text-xs font-semibold uppercase tracking-[0.14em] text-[#496b88]">
                  {items.length} loaded item{items.length === 1 ? "" : "s"}
                </div>
              </div>
            </div>

            <div className="border-b border-[#9db8cf] bg-[#eef5fb] px-2 py-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Sheet open={mobileSheetOpen} onOpenChange={setMobileSheetOpen}>
                  <SheetTrigger asChild>
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-[#234a68] hover:bg-white/60 md:hidden" aria-label="Open item search">
                      <Search className="h-5 w-5" />
                    </Button>
                  </SheetTrigger>
                  <SheetContent side="left" className="w-[90vw] border-[#6e94b6] bg-[linear-gradient(180deg,#f8fbfe_0%,#dceaf6_100%)] p-0 sm:w-[420px]">
                    <SheetHeader className={`${desktopHeaderClass} px-4 py-2`}>
                      <SheetTitle className="text-base text-[#1f3f5b]">Search Items</SheetTitle>
                    </SheetHeader>
                    <SidebarContent
                      categories={categories}
                      itemTypes={itemTypes}
                      items={items}
                      onSelectItem={handleSidebarSelect}
                      isLoadingItems={isLoadingItems}
                      hasMore={hasMoreItems}
                      onLoadMore={handleLoadMore}
                      isLoadingMore={isLoadingMore}
                      onSearch={handleSearch}
                    />
                  </SheetContent>
                </Sheet>

                <div className="rounded-sm border border-[#8fb0ca] bg-white px-2 py-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]">
                  <Tabs value={tab} onValueChange={(v) => setTab(v as typeof tab)}>
                    <TabsList className="h-auto gap-1 bg-transparent p-0">
                      <TabsTrigger value="product" className="rounded-sm border border-[#7ca1bf] px-3 py-1 text-xs data-[state=active]:bg-[linear-gradient(180deg,#ffffff,#d8e6f2)] data-[state=active]:text-[#21425f]">Product Info</TabsTrigger>
                      <TabsTrigger value="extra" className="rounded-sm border border-[#7ca1bf] px-3 py-1 text-xs data-[state=active]:bg-[linear-gradient(180deg,#ffffff,#d8e6f2)] data-[state=active]:text-[#21425f]">Extra Info</TabsTrigger>
                      <TabsTrigger value="history" className="rounded-sm border border-[#7ca1bf] px-3 py-1 text-xs data-[state=active]:bg-[linear-gradient(180deg,#ffffff,#d8e6f2)] data-[state=active]:text-[#21425f]">Order History</TabsTrigger>
                    </TabsList>
                  </Tabs>
                </div>
              </div>
            </div>

            <div className="bg-[#eef5fb]">
              {isLoadingOptions ? (
                <LoadingSkeleton />
              ) : (
                <div className="p-2 md:p-3 2xl:p-4">
                  <Card className={desktopWindowClass}>
                    <CardHeader className={`${desktopHeaderClass} pb-1.5`}>
                      <CardTitle className="text-base text-[#1f3f5b]">{tab === "product" ? "Product Info" : tab === "extra" ? "Extra Info" : "Order History"}</CardTitle>
                    </CardHeader>
                    {tab === "product" && ProductInfoBody}
                    {tab === "extra" && ExtraInfoBody}
                    {tab === "history" && HistoryBody}
                  </Card>
                </div>
              )}
            </div>
          </div>
        </div>

        <Dialog open={addCatOpen} onOpenChange={setAddCatOpen}>
          <DialogContent className="overflow-hidden border-[#6e94b6] bg-[linear-gradient(180deg,#f8fbfe_0%,#dceaf6_100%)] p-0 text-[#24435c] shadow-[0_20px_60px_rgba(15,54,88,0.24)] sm:max-w-md">
            <DialogHeader className={`${desktopHeaderClass} px-4 py-3`}>
              <DialogTitle className="text-base text-[#1f3f5b]">Add New Category</DialogTitle>
            </DialogHeader>
            <div className="space-y-3 p-4">
              <div>
                <label className="mb-1 block text-sm font-medium">Category Name:</label>
                <Input value={newCatName} onChange={(e) => setNewCatName(e.target.value)} placeholder="Enter category name" className={desktopInputClass} />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium">Description:</label>
                <Textarea value={newCatDesc} onChange={(e) => setNewCatDesc(e.target.value)} placeholder="Enter description (optional)" rows={3} className="rounded-sm border border-[#7ca1bf] bg-white text-sm text-[#1f3f5b] shadow-[inset_0_1px_2px_rgba(15,54,88,0.08)] focus-visible:ring-1 focus-visible:ring-[#7da5c4]" />
              </div>
            </div>
            <DialogFooter className="gap-2 border-t border-[#9db8cf] bg-[#eef5fb] px-4 py-3">
              <Button variant="outline" onClick={() => setAddCatOpen(false)} className={desktopButtonClass}>Cancel</Button>
              <Button onClick={saveNewCategory} className={desktopButtonClass}>Save Category</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </DefaultLayout>
  );
}
