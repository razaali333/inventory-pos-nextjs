// components/DataStatsOne.tsx
"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { ChevronDown, Loader2 } from "lucide-react";
import { dataStatsList } from "@/components/dataStatsList/dataStatsList";

// ---- Types ----
export interface DataStatSubItem {
  id: string;
  label: string;
  link: string;
  description?: string;
}

export interface DataStatItem {
  id: string;
  title: string;
  color: string;
  icon: React.ReactNode;
  meta?: string;
  subList?: DataStatSubItem[];
}

export interface DataStatsOneProps {
  items?: DataStatItem[];
  defaultExpandedId?: string | null;
  allowMultipleExpanded?: boolean;
}

interface LoadingContextType {
  loadingSub: string | null;
  setLoadingSub: (id: string | null) => void;
}

const LoadingContext = React.createContext<LoadingContextType | undefined>(undefined);

export { LoadingContext };

const desktopWindowClass =
  "overflow-hidden rounded-sm border border-[#6e94b6] bg-[linear-gradient(180deg,#f8fbfe_0%,#dceaf6_100%)] shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_2px_6px_rgba(15,54,88,0.14)]";

const desktopHeaderClass =
  "border-b border-[#6f94b3] bg-[linear-gradient(180deg,#d8ebfb_0%,#91b6d7_100%)] shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]";

// ---- Memoized Card Component ----
const StatCard = React.memo(function StatCard({
  item,
  isExpanded,
  onToggle,
}: {
  item: DataStatItem;
  isExpanded: boolean;
  onToggle: (id: string) => void;
}) {
  const loadingContext = React.useContext(LoadingContext);
  if (!loadingContext) {
    throw new Error("StatCard must be used within a LoadingContext Provider");
  }
  const { loadingSub, setLoadingSub } = loadingContext;

  const handleClick = React.useCallback(() => {
    onToggle(item.id);
  }, [item.id, onToggle]);

  const handleKeyDown = React.useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        onToggle(item.id);
      }
    },
    [item.id, onToggle]
  );

  const subItems = item.subList ?? [];
  const hasSubList = subItems.length > 0;

  return (
    <Card
      role="button"
      tabIndex={0}
      aria-expanded={isExpanded}
      aria-controls={hasSubList ? `stat-panel-${item.id}` : undefined}
      aria-label={`${item.title}${item.meta ? ` - ${item.meta}` : ""}${
        hasSubList ? ". Click to expand" : ""
      }`}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      className={`min-h-[180px] cursor-pointer rounded-sm border transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563a6]
        ${desktopWindowClass}
        ${
          isExpanded
            ? "border-[#466b92] shadow-[inset_0_1px_0_rgba(255,255,255,0.92),0_0_0_2px_rgba(56,115,170,0.18),0_4px_10px_rgba(15,54,88,0.18)]"
            : "hover:border-[#5c85ab] hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.92),0_4px_10px_rgba(15,54,88,0.16)]"
        }
      `}
    >
      <CardHeader className={`flex flex-row items-center gap-4 p-4 ${desktopHeaderClass}`}>
        <div
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-sm border border-[#6d8aa4] shadow-[inset_0_1px_0_rgba(255,255,255,0.7)]"
          style={{
            background: `linear-gradient(180deg, ${item.color}, ${item.color}CC)`,
          }}
          aria-hidden="true"
        >
          {item.icon}
        </div>

        <div className="min-w-0 flex-1">
          <CardTitle className="truncate text-base font-bold uppercase tracking-[0.08em] text-[#193b5b]">
            {item.title}
          </CardTitle>

          {item.meta && (
            <div className="mt-1.5">
              <Badge
                variant="secondary"
                className="rounded-sm border border-[#7ca1bf] bg-[linear-gradient(180deg,#fefefe,#d8e6f2)] px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.08em] text-[#234a68]"
              >
                {item.meta}
              </Badge>
            </div>
          )}
        </div>

        {hasSubList && (
          <ChevronDown
            className={`h-5 w-5 shrink-0 text-[#355a7c] transition-transform duration-200 ${
              isExpanded ? "rotate-180" : ""
            }`}
            aria-hidden="true"
          />
        )}
      </CardHeader>

      {isExpanded && hasSubList && (
        <CardContent id={`stat-panel-${item.id}`} className="bg-[linear-gradient(180deg,#fefefe_0%,#eef5fb_100%)] px-4 pb-4 pt-0">
          <Separator className="mb-3 bg-[#c1d4e5]" />
          <nav aria-label={`${item.title} links`}>
            <ul className="space-y-2" role="list">
              {subItems.map((sub) => {
                const uniqueSubId = `${item.id}-${sub.id}`;
                return (
                  <li
                    key={sub.id}
                    className="flex items-start gap-3 rounded-sm border border-[#c3d5e5] bg-[linear-gradient(180deg,#ffffff_0%,#eef4fa_100%)] p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] transition-colors hover:border-[#91b2cf] hover:bg-[linear-gradient(180deg,#ffffff_0%,#e4eef8_100%)]"
                  >
                    <span
                      className="mt-1 inline-block h-2.5 w-2.5 shrink-0 rounded-full border border-[#36618a] bg-[#4a7eb1]"
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <Link
                        href={sub.link}
                        className="break-words text-sm font-semibold text-[#1d4f7a] underline-offset-4 hover:underline focus-visible:outline-none focus-visible:underline"
                        onClick={(e) => {
                          e.stopPropagation();
                          setLoadingSub(uniqueSubId);
                        }}
                      >
                        {loadingSub === uniqueSubId ? (
                          <span className="flex items-center gap-2">
                            <Loader2 className="h-4 w-4 animate-spin" />
                            Loading...
                          </span>
                        ) : (
                          sub.label
                        )}
                      </Link>
                      {sub.description && (
                        <p className="mt-1 break-words text-xs leading-5 text-[#536b82]">
                          {sub.description}
                        </p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </nav>
        </CardContent>
      )}
    </Card>
  );
});

// ---- Main Component ----
export default function DataStatsOne({
  items,
  defaultExpandedId = "purchase-order",
  allowMultipleExpanded = false,
}: DataStatsOneProps) {
  const list = React.useMemo(
    () => (items ?? dataStatsList) as DataStatItem[],
    [items]
  );

  const [expandedIds, setExpandedIds] = React.useState<Set<string>>(() => {
    return defaultExpandedId ? new Set([defaultExpandedId]) : new Set();
  });

  const [loadingSub, setLoadingSub] = React.useState<string | null>(null);

  const pathname = usePathname();

  React.useEffect(() => {
    const stored = localStorage.getItem("dataStatsLoadingSub");
    if (stored) {
      setLoadingSub(stored);
    }
  }, []);

  React.useEffect(() => {
    if (loadingSub) {
      localStorage.setItem("dataStatsLoadingSub", loadingSub);
    } else {
      localStorage.removeItem("dataStatsLoadingSub");
    }
  }, [loadingSub]);

  React.useEffect(() => {
    setLoadingSub(null);
  }, [pathname]);

  const toggleCard = React.useCallback(
    (id: string) => {
      setExpandedIds((prev) => {
        const next = new Set(prev);

        if (next.has(id)) {
          next.delete(id);
        } else {
          if (!allowMultipleExpanded) {
            next.clear();
          }
          next.add(id);
        }

        return next;
      });
    },
    [allowMultipleExpanded]
  );

  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && expandedIds.size > 0) {
        setExpandedIds(new Set());
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [expandedIds]);

  if (list.length === 0) {
    return (
      <div className="mt-8 text-center py-12">
        <p className="text-muted-foreground">No statistics available</p>
      </div>
    );
  }

  return (
    <LoadingContext.Provider value={{ loadingSub, setLoadingSub }}>
      <section className={`mt-8 ${desktopWindowClass}`}>
        <div className={`flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between ${desktopHeaderClass}`}>
          <div>
            <div className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#315979]">Home Page Insights</div>
            <h2 className="mt-1 text-lg font-bold text-[#153a58]">Company Snapshot</h2>
          </div>
          <div className="rounded-sm border border-[#7ca1bf] bg-[linear-gradient(180deg,#fefefe,#d8e6f2)] px-3 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-[#234a68]">
            Quick View
          </div>
        </div>

        <div className="p-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {list.map((item) => (
              <StatCard
                key={item.id}
                item={item}
                isExpanded={expandedIds.has(item.id)}
                onToggle={toggleCard}
              />
            ))}
          </div>

          {expandedIds.size > 0 && (
            <div className="mt-6 text-center">
              <button
                onClick={() => setExpandedIds(new Set())}
                className="rounded-sm border border-[#7ca1bf] bg-[linear-gradient(180deg,#fefefe,#d8e6f2)] px-3 py-1 text-xs font-bold uppercase tracking-[0.08em] text-[#234a68] shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] hover:border-[#6489aa]"
              >
                Collapse all (ESC)
              </button>
            </div>
          )}
        </div>
      </section>
    </LoadingContext.Provider>
  );
}
