"use client";

import * as React from "react";
import Link from "next/link";
import { useMemo, useState, useEffect } from "react";
import DefaultLayout from "@/components/Layouts/DefaultLaout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { X as XIcon, Check, ChevronsUpDown } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem } from "@/components/ui/command";

type ProductRow = {
  status: "Active" | "Inactive";
  item: string;
  description?: string;
  category: string;
  normalPrice: number;
  salePrice: number;
};

type ProductApiRow = {
  item_status?: number | boolean | string;
  item_name?: string;
  category?: string;
  normal_price?: number | string | null;
  sale_price?: number | string | null;
};

type Option = { value: string; label: string };

const desktopWindowClass =
  "overflow-hidden rounded-sm border border-[#6e94b6] bg-[linear-gradient(180deg,#f8fbfe_0%,#dceaf6_100%)] shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_2px_6px_rgba(15,54,88,0.14)]";
const desktopHeaderClass =
  "border-b border-[#6f94b3] bg-[linear-gradient(180deg,#d8ebfb_0%,#91b6d7_100%)] shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]";
const desktopButtonClass =
  "rounded-sm border border-[#7ca1bf] bg-[linear-gradient(180deg,#fefefe,#d8e6f2)] text-[#234a68] shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] hover:border-[#6489aa] hover:bg-[linear-gradient(180deg,#ffffff,#cddfed)]";
const desktopInputClass =
  "h-9 rounded-sm border border-[#7ca1bf] bg-white px-3 text-sm text-[#1f3f5b] shadow-[inset_0_1px_2px_rgba(15,54,88,0.08)] focus-visible:ring-1 focus-visible:ring-[#7da5c4]";

export default function ProductListPage(): React.JSX.Element {
  const [products, setProducts] = useState<ProductRow[]>([]);
  const [codeOrNameInput, setCodeOrNameInput] = useState("");
  const [descInput, setDescInput] = useState("");
  const [categoryInput, setCategoryInput] = useState<string>("all");
  const [categories, setCategories] = useState<Option[]>([{ value: "all", label: "All" }]);
  const [q, setQ] = useState<{ name: string; desc: string; cat: string }>({ name: "", desc: "", cat: "all" });

  useEffect(() => {
    const fetchProducts = async () => {
      try {
        const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE}/products`, {
          headers: {
            Accept: "application/json",
            "X-Requested-With": "XMLHttpRequest",
          },
        });
        if (response.ok) {
          const data: ProductApiRow[] = await response.json();
          const formattedProducts: ProductRow[] = data.map((item) => ({
            status: Number(item.item_status ?? 0) === 1 ? "Active" : "Inactive",
            item: item.item_name ?? "",
            category: item.category ?? "",
            normalPrice: Number(item.normal_price ?? 0),
            salePrice: Number(item.sale_price ?? 0),
          }));
          setProducts(formattedProducts);
          const uniqueCategories = [...new Set(formattedProducts.map((product) => product.category))].map((category) => ({
            value: category,
            label: category,
          }));
          setCategories([{ value: "all", label: "All" }, ...uniqueCategories]);
        }
      } catch (error) {
        console.error("Error fetching products:", error);
      }
    };

    fetchProducts();
  }, []);

  const filtered = useMemo(() => {
    const n = q.name.trim().toLowerCase();
    const d = q.desc.trim().toLowerCase();
    const c = q.cat;

    return products.filter((row) => {
      const okN = !n || row.item.toLowerCase().includes(n);
      const okD = !d || (row.description ?? "").toLowerCase().includes(d);
      const okC = c === "all" || row.category === c;
      return okN && okD && okC;
    });
  }, [products, q]);

  const doSearch = () => setQ({ name: codeOrNameInput, desc: descInput, cat: categoryInput });
  const showAll = () => {
    setCodeOrNameInput("");
    setDescInput("");
    setCategoryInput("all");
    setQ({ name: "", desc: "", cat: "all" });
  };

  const CategorySelect = ({ value, onValueChange, options, placeholder = "Select category..." }: { value: string; onValueChange: (v: string) => void; options: Option[]; placeholder?: string }) => {
    const [open, setOpen] = useState(false);
    const selected = options.find((option) => option.value === value)?.label;

    return (
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button variant="outline" role="combobox" aria-expanded={open} className="h-9 w-full justify-between rounded-sm border-[#7ca1bf] bg-white text-[#234a68]">
            <span className="truncate">
              {selected ?? <span className="text-muted-foreground">{placeholder}</span>}
            </span>
            <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-60" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[var(--radix-popover-trigger-width)] border-[#aac2d8] p-0">
          <Command>
            <CommandInput placeholder={`Search ${placeholder.toLowerCase()}...`} />
            <CommandEmpty>No results found.</CommandEmpty>
            <CommandGroup>
              {options.map((option) => (
                <CommandItem
                  key={option.value}
                  value={option.label}
                  onSelect={() => {
                    onValueChange(option.value);
                    setOpen(false);
                  }}
                  className="cursor-pointer"
                >
                  <Check className={`mr-2 h-4 w-4 ${value === option.value ? "opacity-100" : "opacity-0"}`} />
                  {option.label}
                </CommandItem>
              ))}
            </CommandGroup>
          </Command>
        </PopoverContent>
      </Popover>
    );
  };

  return (
    <DefaultLayout>
      <div className="space-y-4 text-sm text-[#24435c]">
        <div className={desktopWindowClass}>
          <div className={`${desktopHeaderClass} flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between`}>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#31597b]">Inventory Center</p>
              <h1 className="text-xl font-semibold text-[#1f3f5b]">Product List</h1>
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
            <h2 className="text-sm font-semibold text-[#1f3f5b]">Item Filters</h2>
          </div>
          <div className="grid gap-4 p-4 lg:grid-cols-[minmax(0,1.5fr)_220px]">
            <div className="rounded-sm border border-[#9db8cf] bg-[#eef5fb] p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]">
              <div className="grid grid-cols-12 gap-2 items-end">
                <div className="col-span-12">
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-[0.14em] text-[#496b88]">Item Code/Name</label>
                  <Input value={codeOrNameInput} onChange={(e) => setCodeOrNameInput(e.target.value)} className={desktopInputClass} />
                </div>
                <div className="col-span-12">
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-[0.14em] text-[#496b88]">Category</label>
                  <CategorySelect value={categoryInput} onValueChange={setCategoryInput} options={categories} />
                </div>
                <div className="col-span-12 flex gap-2 md:justify-end">
                  <Button className={`${desktopButtonClass} h-8 px-4`} onClick={doSearch}>Search</Button>
                  <Button className={`${desktopButtonClass} h-8 px-4`} onClick={showAll}>Show All</Button>
                </div>
              </div>
            </div>

            <div className="rounded-sm border border-[#9db8cf] bg-[linear-gradient(180deg,#edf4fb_0%,#dde9f4_100%)] p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]">
              <div className="text-xs font-semibold uppercase tracking-[0.14em] text-[#496b88]">Snapshot</div>
              <div className="mt-3 grid gap-2">
                <div className="rounded-sm border border-[#b3c8db] bg-white px-3 py-2">
                  <div className="text-[11px] uppercase tracking-[0.14em] text-[#607f99]">Filtered</div>
                  <div className="text-lg font-semibold text-[#20415d]">{filtered.length}</div>
                </div>
                <div className="rounded-sm border border-[#b3c8db] bg-white px-3 py-2">
                  <div className="text-[11px] uppercase tracking-[0.14em] text-[#607f99]">Active</div>
                  <div className="text-lg font-semibold text-[#2f6b2b]">{filtered.filter((row) => row.status === "Active").length}</div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className={desktopWindowClass}>
          <div className={`${desktopHeaderClass} flex items-center justify-between px-4 py-2`}>
            <h2 className="text-sm font-semibold text-[#1f3f5b]">Inventory Directory</h2>
          </div>
          <div className="p-3">
            <div className="rounded-sm border border-[#9db8cf] bg-white">
              <ScrollArea className="h-[calc(100vh-20rem)] min-h-[360px]">
                <div className="min-w-[1050px]">
                  <table className="w-full border-collapse text-sm">
                    <thead className="bg-[linear-gradient(180deg,#eef5fb_0%,#d7e6f2_100%)] text-[#21425f]">
                      <tr className="border-b border-[#9db8cf] [&>th]:px-3 [&>th]:py-2 [&>th]:text-left">
                        <th className="w-28">Status</th>
                        <th>Item</th>
                        <th className="w-40">Category</th>
                        <th className="w-36 text-right">Normal Price</th>
                        <th className="w-36 text-right">Sale Price</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filtered.map((row) => (
                        <tr key={row.item} className="border-b border-[#d6e2ec] hover:bg-[#eef5fb]">
                          <td className="px-3 py-2">
                            <span className={`inline-flex rounded-sm border px-2 py-0.5 text-xs font-semibold ${row.status === "Active" ? "border-[#8ab084] bg-[#edf7eb] text-[#2f6b2b]" : "border-[#d3a2a0] bg-[#fdf0ef] text-[#b33b2e]"}`}>
                              {row.status}
                            </span>
                          </td>
                          <td className="px-3 py-2 font-medium text-[#234a68]">{row.item}</td>
                          <td className="px-3 py-2 text-[#355676]">{categories.find((category) => category.value === row.category)?.label || row.category}</td>
                          <td className="px-3 py-2 text-right text-[#355676]">{row.normalPrice}</td>
                          <td className="px-3 py-2 text-right text-[#355676]">{row.salePrice}</td>
                        </tr>
                      ))}
                      {filtered.length === 0 && (
                        <tr>
                          <td colSpan={5} className="px-3 py-10 text-center text-[#607f99]">No products found.</td>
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
    </DefaultLayout>
  );
}
