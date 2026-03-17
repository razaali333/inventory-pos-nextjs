// app/inventory/adjust-stock/page.tsx
"use client";

import * as React from "react";
import Link from "next/link";
import DefaultLayout from "@/components/Layouts/DefaultLaout";
import { useMemo, useState, useEffect, useCallback } from "react";
import { Plus, X as XIcon, Search as SearchIcon } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE || "";

type Product = {
  id: string;
  item_name: string;
  category_id: number;
  category_name: string;
  normal_price: number;
  sale_price: number;
  item_code: string;
  type_id: number;
  type_name: string;
  item_status: string;
  unit_id: number;
  unit_name: string;
  sale_unit_id: number;
  sale_unit_name: string;
  purchase_unit_id: number;
  purchase_unit_name: string;
  quantity: number;
  opening_cost: number;
  avg_cost: number;
  reorder_point: number;
  part_number: string;
  picture: string;
  cogs_acc: string;
  income_acc: string;
  asset_acc: string;
  unit_mappings: unknown[];
};

type Category = { id: number; name: string };

type Row = {
  id: string;
  item: string;
  category: string;
  purchasePrice: number;
  salePrice: number;
  uom: string;
  currentQty: number;
  newQty: number;
  newValue?: number;
};

const desktopWindowClass =
  "overflow-hidden rounded-sm border border-[#6e94b6] bg-[linear-gradient(180deg,#f8fbfe_0%,#dceaf6_100%)] shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_2px_6px_rgba(15,54,88,0.14)]";
const desktopHeaderClass =
  "border-b border-[#6f94b3] bg-[linear-gradient(180deg,#d8ebfb_0%,#91b6d7_100%)] shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]";
const desktopButtonClass =
  "rounded-sm border border-[#7ca1bf] bg-[linear-gradient(180deg,#fefefe,#d8e6f2)] text-[#234a68] shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] hover:border-[#6489aa] hover:bg-[linear-gradient(180deg,#ffffff,#cddfed)]";
const desktopInputClass =
  "h-9 rounded-sm border border-[#7ca1bf] bg-white px-3 text-sm text-[#1f3f5b] shadow-[inset_0_1px_2px_rgba(15,54,88,0.08)] focus-visible:ring-1 focus-visible:ring-[#7da5c4]";

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

export default function AdjustStockPage(): React.JSX.Element {
  const [adjType, setAdjType] = useState<"Quantity" | "Value">("Quantity");
  const [adjDate, setAdjDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [refNo, setRefNo] = useState("");
  const [account, setAccount] = useState("Opening Balance Equity");
  const [memo, setMemo] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [loadingCategories, setLoadingCategories] = useState(false);
  const [rows, setRows] = useState<Row[]>([]);
  const [searchItem, setSearchItem] = useState("");

  const fetchProducts = useCallback(async () => {
    try {
      setLoadingProducts(true);
      const res = await fetch(`${API_BASE}/products`, { cache: "no-store" });
      if (!res.ok) throw new Error(`Failed to load products (${res.status})`);
      const data = await res.json();
      setProducts(Array.isArray(data) ? data : []);
    } catch (e: unknown) {
      toast.error(getErrorMessage(e, "Failed to load products"));
      console.error("Error fetching products:", e);
    } finally {
      setLoadingProducts(false);
    }
  }, []);

  const fetchCategories = useCallback(async () => {
    try {
      setLoadingCategories(true);
      const res = await fetch(`${API_BASE}/product-categories`, { cache: "no-store" });
      if (!res.ok) throw new Error(`Failed to load categories (${res.status})`);
      const data = await res.json();
      setCategories(Array.isArray(data) ? data : []);
    } catch (e: unknown) {
      toast.error(getErrorMessage(e, "Failed to load categories"));
      console.error("Error fetching categories:", e);
    } finally {
      setLoadingCategories(false);
    }
  }, []);

  useEffect(() => {
    fetchProducts();
    fetchCategories();
  }, [fetchProducts, fetchCategories]);

  const onNew = () => {
    setAdjType("Quantity");
    setAdjDate(new Date().toISOString().slice(0, 10));
    setRefNo("");
    setAccount("Opening Balance Equity");
    setMemo("");
    setSelectedCategory("All");
    setRows([]);
    setSearchItem("");
  };

  const addItem = (product: Product) => {
    setRows((prev) => {
      const exists = prev.find((row) => row.id === product.id.toString());
      if (exists) return prev;
      return [
        ...prev,
        {
          id: product.id.toString(),
          item: product.item_name,
          category: product.category_name || "Default",
          purchasePrice: product.opening_cost || 0,
          salePrice: product.sale_price || 0,
          uom: product.unit_name || "ea",
          currentQty: product.quantity || 0,
          newQty: product.quantity || 0,
        },
      ];
    });
  };

  const onSearchEnter = () => {
    const q = searchItem.trim().toLowerCase();
    if (!q) return;
    const found = products.find(
      (product) =>
        product.item_name.toLowerCase().includes(q) ||
        product.item_code?.toLowerCase() === q ||
        product.part_number?.toLowerCase() === q
    );
    if (found) {
      addItem(found);
      setSearchItem("");
    }
  };

  const filteredProducts = useMemo(() => {
    const q = searchItem.trim().toLowerCase();
    if (q.length < 1) return [];
    return products
      .filter(
        (product) =>
          product.item_name.toLowerCase().includes(q) ||
          product.item_code?.toLowerCase().includes(q) ||
          product.part_number?.toLowerCase().includes(q)
      )
      .slice(0, 6);
  }, [searchItem, products]);

  const onChangeNewQty = (id: string, value: string) => {
    const numberValue = Number(value);
    setRows((prev) => prev.map((row) => (row.id === id ? { ...row, newQty: isFinite(numberValue) ? numberValue : row.newQty } : row)));
  };

  const onChangeNewValue = (id: string, value: string) => {
    const numberValue = Number(value);
    setRows((prev) => prev.map((row) => (row.id === id ? { ...row, newValue: isFinite(numberValue) ? numberValue : row.newValue } : row)));
  };

  const qtyDiff = (row: Row) => row.newQty - row.currentQty;

  const totals = useMemo(() => {
    const qtyBefore = rows.reduce((sum, row) => sum + row.currentQty, 0);
    const qtyOnHand = qtyBefore;
    const adjustQty = rows.reduce((sum, row) => sum + (row.newQty - row.currentQty), 0);
    const totalValue = rows.reduce((sum, row) => sum + row.newQty * row.purchasePrice, 0);
    const avgCost = rows.reduce((sum, row) => sum + row.newQty * row.purchasePrice, 0) / Math.max(1, rows.reduce((sum, row) => sum + row.newQty, 0));
    const adjustQtyValue = rows.reduce((sum, row) => sum + (row.newQty - row.currentQty) * row.purchasePrice, 0);
    return { qtyBefore, qtyOnHand, adjustQty, totalValue, avgCost, adjustQtyValue, count: rows.length };
  }, [rows]);

  const number = (value: number) => new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);
  const wholeNumber = (value: number) => new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(value);

  const bulkAdjust = () => {
    setRows((prev) => prev.map((row) => (selectedCategory === "All" || row.category === selectedCategory ? { ...row, newQty: 0 } : row)));
  };

  const saveAdjustment = async () => {
    try {
      if (rows.length === 0) {
        toast.error("No items to adjust");
        return;
      }

      const items = rows.map((row) => {
        const baseItem = {
          product_id: row.id,
          item_name: row.item,
          current_qty: row.currentQty,
          new_qty: row.newQty,
          qty_difference: row.newQty - row.currentQty,
          purchase_price: row.purchasePrice,
          conv_from: 1,
          adjust_id: 0,
        };
        return adjType === "Value"
          ? { ...baseItem, new_value: row.newQty * row.purchasePrice, adjustment_value: 0 }
          : { ...baseItem, adjustment_value: (row.newQty - row.currentQty) * row.purchasePrice };
      });

      const adjustmentData = {
        adjustment_type: adjType,
        adjustment_date: adjDate,
        ref_no: refNo || null,
        adjustment_account: account,
        memo: memo || "",
        warehouse_id: 1,
        items,
      };

      const res = await fetch(`${API_BASE}/inventory/adjust-stock`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(adjustmentData),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.message || `Save failed (${res.status})`);
      }

      const result = await res.json();
      toast.success(result.message || "Stock adjustment saved successfully");
      onNew();
      fetchProducts();
    } catch (e: unknown) {
      toast.error(getErrorMessage(e, "Failed to save adjustment"));
      console.error("Save adjustment error:", e);
    }
  };

  return (
    <DefaultLayout>
      <div className="space-y-4 text-sm text-[#24435c]">
        <div className={desktopWindowClass}>
          <div className={`${desktopHeaderClass} flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between`}>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#31597b]">Inventory Center</p>
              <h1 className="text-xl font-semibold text-[#1f3f5b]">Adjust Stock</h1>
            </div>
            <div className="flex gap-2">
              <Button size="sm" className={`${desktopButtonClass} h-8 px-3`} onClick={onNew}><Plus className="mr-2 h-4 w-4" />New</Button>
              <Button size="sm" className={`${desktopButtonClass} h-8 px-3`} onClick={saveAdjustment} disabled={rows.length === 0}>Save Adjustment</Button>
              <Button asChild size="sm" className={`${desktopButtonClass} h-8 px-3`}><Link href="/inventory/list"><XIcon className="mr-2 h-4 w-4" />Close</Link></Button>
            </div>
          </div>
        </div>

        <div className="grid gap-4 xl:grid-cols-[minmax(0,1.7fr)_minmax(280px,0.8fr)]">
          <div className={desktopWindowClass}>
            <div className={`${desktopHeaderClass} px-4 py-2`}>
              <h2 className="text-sm font-semibold text-[#1f3f5b]">Adjustment Snapshot</h2>
            </div>
            <div className="grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-4">
              {[
                { label: "Items In Grid", value: wholeNumber(totals.count) },
                { label: "Selected Category", value: selectedCategory },
                { label: "Adjustment Type", value: adjType },
                { label: "Adjustment Date", value: adjDate || "--" },
              ].map((card) => (
                <div
                  key={card.label}
                  className="rounded-sm border border-[#a8c0d6] bg-white px-3 py-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.88)]"
                >
                  <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#587892]">{card.label}</p>
                  <p className="mt-1 text-sm font-semibold text-[#1f3f5b]">{card.value}</p>
                </div>
              ))}
            </div>
          </div>

          <div className={desktopWindowClass}>
            <div className={`${desktopHeaderClass} px-4 py-2`}>
              <h2 className="text-sm font-semibold text-[#1f3f5b]">Adjustment Notes</h2>
            </div>
            <div className="space-y-3 p-4 text-xs text-[#456684]">
              <div className="rounded-sm border border-[#a8c0d6] bg-white px-3 py-2">
                Quantity mode updates on-hand quantities directly for each selected item.
              </div>
              <div className="rounded-sm border border-[#a8c0d6] bg-white px-3 py-2">
                Value mode lets you review replacement value changes before posting the adjustment.
              </div>
            </div>
          </div>
        </div>

        <div className={desktopWindowClass}>
          <div className={`${desktopHeaderClass} px-4 py-2`}><h2 className="text-sm font-semibold text-[#1f3f5b]">Adjustment Details</h2></div>
          <div className="grid gap-4 p-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(280px,0.9fr)]">
            <div className="rounded-sm border border-[#9db8cf] bg-[#eef5fb] p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]">
              <div className="grid grid-cols-12 items-center gap-2">
                <label className="col-span-12 text-xs font-semibold uppercase tracking-[0.14em] text-[#496b88] sm:col-span-3">Adjustment Type</label>
                <div className="col-span-12 sm:col-span-9"><select value={adjType} onChange={(e) => setAdjType(e.target.value as "Quantity" | "Value")} className={`${desktopInputClass} w-full px-2`}><option value="Quantity">Quantity</option><option value="Value">Value</option></select></div>
                <label className="col-span-12 text-xs font-semibold uppercase tracking-[0.14em] text-[#496b88] sm:col-span-3">Adjustment Date</label>
                <div className="col-span-12 sm:col-span-9"><Input type="date" value={adjDate} onChange={(e) => setAdjDate(e.target.value)} className={desktopInputClass} /></div>
                <label className="col-span-12 text-xs font-semibold uppercase tracking-[0.14em] text-[#496b88] sm:col-span-3">Ref. No.</label>
                <div className="col-span-12 sm:col-span-9"><Input value={refNo} onChange={(e) => setRefNo(e.target.value)} className={desktopInputClass} /></div>
                <label className="col-span-12 text-xs font-semibold uppercase tracking-[0.14em] text-[#496b88] sm:col-span-3">Adjustment Account</label>
                <div className="col-span-12 sm:col-span-9"><select value={account} onChange={(e) => setAccount(e.target.value)} className={`${desktopInputClass} w-full px-2`}><option>Opening Balance Equity</option><option>Inventory Adjustments</option><option>Inventory Shrinkage</option></select></div>
              </div>
            </div>

            <div className="rounded-sm border border-[#9db8cf] bg-white p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]">
              <div className="grid grid-cols-12 items-center gap-2">
                <label className="col-span-12 text-xs font-semibold uppercase tracking-[0.14em] text-[#496b88] sm:col-span-4">Memo</label>
                <div className="col-span-12 sm:col-span-8"><Input value={memo} onChange={(e) => setMemo(e.target.value)} className={desktopInputClass} /></div>
                <label className="col-span-12 text-xs font-semibold uppercase tracking-[0.14em] text-[#496b88] sm:col-span-4">Select Category</label>
                <div className="col-span-8 sm:col-span-5"><select value={selectedCategory} onChange={(e) => setSelectedCategory(e.target.value)} className={`${desktopInputClass} w-full px-2`} disabled={loadingCategories}><option value="All">All</option>{categories.map((cat) => <option key={cat.id} value={cat.name}>{cat.name}</option>)}</select></div>
                <div className="col-span-4 sm:col-span-3"><Button className={`${desktopButtonClass} h-9 w-full`} onClick={bulkAdjust}>Adjust</Button></div>
              </div>
            </div>
          </div>
        </div>

        <div className={desktopWindowClass}>
          <div className={`${desktopHeaderClass} px-4 py-2`}><h2 className="text-sm font-semibold text-[#1f3f5b]">Add Inventory Items</h2></div>
          <div className="p-4">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-[0.14em] text-[#496b88]">Search Item</span>
              <div className="relative w-full max-w-lg">
                <Input className={`${desktopInputClass} pl-8`} value={searchItem} onChange={(e) => setSearchItem(e.target.value)} onKeyDown={(e) => e.key === "Enter" && onSearchEnter()} placeholder="Type item name, code, or part number..." disabled={loadingProducts} />
                <SearchIcon className="pointer-events-none absolute left-2 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5e7e9a]" />
                {filteredProducts.length > 0 && (
                  <div className="absolute z-10 mt-1 w-full rounded-sm border border-[#9db8cf] bg-white shadow">
                    {filteredProducts.map((product) => (
                      <button key={product.id} className="block w-full truncate px-2 py-1.5 text-left text-sm hover:bg-[#eef5fb]" onClick={() => { addItem(product); setSearchItem(""); }}>
                        <div className="flex justify-between"><span>{product.item_name}</span><span className="text-xs text-[#6b879e]">{product.item_code && `[${product.item_code}]`}</span></div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
              {loadingProducts && <span className="text-xs text-[#6b879e]">Loading products...</span>}
            </div>
          </div>
        </div>

        <div className={desktopWindowClass}>
          <div className={`${desktopHeaderClass} flex items-center justify-between px-4 py-2`}>
            <h2 className="text-sm font-semibold text-[#1f3f5b]">Adjustment Grid</h2>
            <div className="text-xs text-[#456684]">{adjType} adjustment mode</div>
          </div>
          <div className="p-3">
            <div className="rounded-sm border border-[#9db8cf] bg-white">
              <ScrollArea className="h-[calc(100vh-25rem)] min-h-[320px]">
                <div className="min-w-[1100px]">
                  <table className="w-full border-collapse text-sm">
                    <thead className="bg-[linear-gradient(180deg,#eef5fb_0%,#d7e6f2_100%)] text-[#21425f]">
                      <tr className="border-b border-[#9db8cf] [&>th]:px-3 [&>th]:py-2 [&>th]:text-left">
                        <th>Item</th><th className="w-40">Category</th><th className="w-36 text-right">Purchase Price</th><th className="w-36 text-right">Sale Price</th><th className="w-24">UOM</th><th className="w-28 text-right">Current Qty</th><th className="w-28 text-right">{adjType === "Quantity" ? "New Qty" : "New Value"}</th><th className="w-32 text-right">{adjType === "Quantity" ? "Qty Difference" : "Value Difference"}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((row) => (
                        <tr key={row.id} className="border-b border-[#d6e2ec] hover:bg-[#eef5fb]">
                          <td className="px-3 py-2 font-medium text-[#234a68]">{row.item}</td>
                          <td className="px-3 py-2 text-[#355676]">{row.category}</td>
                          <td className="px-3 py-2 text-right text-[#355676]">{number(row.purchasePrice)}</td>
                          <td className="px-3 py-2 text-right text-[#355676]">{number(row.salePrice)}</td>
                          <td className="px-3 py-2 text-[#355676]">{row.uom}</td>
                          <td className="px-3 py-2 text-right text-[#355676]">{number(row.currentQty)}</td>
                          <td className="px-3 py-2 text-right"><Input className={`${desktopInputClass} h-8 w-24 text-right`} type="number" value={adjType === "Quantity" ? row.newQty : (row.newValue ?? row.currentQty * row.purchasePrice)} onChange={(e) => { if (adjType === "Quantity") onChangeNewQty(row.id, e.target.value); else onChangeNewValue(row.id, e.target.value); }} step={adjType === "Value" ? "0.01" : "1"} /></td>
                          <td className="px-3 py-2 text-right text-[#355676]">{adjType === "Quantity" ? number(qtyDiff(row)) : number((row.newValue ?? row.currentQty * row.purchasePrice) - row.currentQty * row.purchasePrice)}</td>
                        </tr>
                      ))}
                      {rows.length === 0 && <tr><td colSpan={8} className="px-3 py-10 text-center text-[#607f99]">No items yet. Search and press Enter to add.</td></tr>}
                    </tbody>
                  </table>
                </div>
              </ScrollArea>
            </div>
          </div>
        </div>

        <div className={desktopWindowClass}>
          <div className={`${desktopHeaderClass} px-4 py-2`}><h2 className="text-sm font-semibold text-[#1f3f5b]">Adjustment Totals</h2></div>
          <div className="grid grid-cols-12 gap-2 p-3 text-xs sm:text-sm">
            <div className="col-span-12 lg:col-span-8">
              <div className="grid grid-cols-12 gap-2">
                {[
                  ["Qty Before Adjustment", totals.qtyBefore],
                  ["Qty On Hand", totals.qtyOnHand],
                  ["Adjust Qty Value", totals.adjustQtyValue],
                  ["Adjust Qty", totals.adjustQty],
                  ["Avg Cost Per Item", totals.avgCost || 0],
                  ["Total Value", totals.totalValue],
                ].map(([label, value]) => (
                  <div key={String(label)} className="col-span-6 md:col-span-3 flex items-center justify-between rounded-sm border border-[#b3c8db] bg-white px-2 py-1">
                    <span>{label}</span>
                    <strong>{number(Number(value))}</strong>
                  </div>
                ))}
              </div>
            </div>
            <div className="col-span-12 lg:col-span-4 flex items-center justify-between rounded-sm border border-[#b3c8db] bg-white px-3 py-1">
              <span>Number Of Adjustment Items</span>
              <strong>{wholeNumber(totals.count)}</strong>
            </div>
          </div>
        </div>
      </div>
    </DefaultLayout>
  );
}
