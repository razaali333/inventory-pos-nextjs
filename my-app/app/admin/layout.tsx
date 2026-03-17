// app/admin/layout.tsx
"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  Wrench,
  LifeBuoy,
  ChevronDown,
} from "lucide-react";

type Section = {
  key: string;
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  items: { label: string; href: string; match: RegExp }[];
};

const SIDEBAR: Section[] = [
  {
    key: "dashboard",
    title: "Dashboard",
    icon: LayoutDashboard,
    items: [{ label: "Dashboard", href: "/admin", match: /^\/admin\/?$/ }],
  },
  {
    key: "users",
    title: "All site Users",
    icon: Users,
    items: [
      { label: "Site user", href: "/admin/users/new", match: /^\/admin\/users\/new/ },
      { label: "Admin Users", href: "/admin/users/admin", match: /^\/admin\/users\/admin/ },
      { label: "Admin User Groups", href: "/admin/users/groups", match: /^\/admin\/users\/groups/ },
    ],
  },
  {
    key: "system",
    title: "System",
    icon: Wrench,
    items: [
      { label: "Settings", href: "/admin/settings", match: /^\/admin\/settings/ },
      { label: "Custom seo url", href: "/admin/seo", match: /^\/admin\/seo/ },
      { label: "Error Logs", href: "/admin/errors", match: /^\/admin\/errors/ },
      { label: "Backup / Resite", href: "/admin/backup", match: /^\/admin\/backup/ },
    ],
  },
  { key: "help", title: "Help", icon: LifeBuoy, items: [{ label: "Help", href: "/admin/help", match: /^\/admin\/help/ }] },
];

function titleFromPath(path: string): string {
  if (/^\/admin\/users\/new/.test(path)) return "Site users";
  if (/^\/admin\/users\/admin/.test(path)) return "Admin Users";
  if (/^\/admin\/users\/groups/.test(path)) return "Admin User Groups";
  if (/^\/admin\/settings/.test(path)) return "Settings";
  if (/^\/admin\/seo/.test(path)) return "Custom seo url";
  if (/^\/admin\/errors/.test(path)) return "Error Logs";
  if (/^\/admin\/backup/.test(path)) return "Backup / Resite";
  if (/^\/admin\/help/.test(path)) return "Help";
  return "Dashboard";
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  // Which section should be open by default?
  const defaultOpen = React.useMemo(() => {
    for (const sec of SIDEBAR) {
      if (sec.items.some((it) => it.match.test(pathname))) return sec.key;
    }
    return "dashboard";
  }, [pathname]);

  const [openKey, setOpenKey] = React.useState<string | null>(defaultOpen);
  React.useEffect(() => setOpenKey(defaultOpen), [defaultOpen]);

  const toggle = (k: string) => setOpenKey((cur) => (cur === k ? null : k));
  const pageTitle = titleFromPath(pathname);

  return (
    <div className="flex min-h-svh flex-col bg-[#f7f8f9] text-gray-800">
      {/* Top login strip */}
      <div className="h-8 w-full bg-gradient-to-b from-white to-gray-100">
        <div className="mx-auto flex h-full max-w-[1280px] items-center justify-end px-3 text-[12px] text-gray-600">
          <span className="hidden sm:inline">You are logged in as <b>umair</b></span>
          <span className="mx-2 hidden sm:inline">|</span>
          <Link href="/" className="underline hover:text-gray-900">Logout</Link>
        </div>
      </div>

      {/* Dark ribbon + raised tab */}
      <div className="relative w-full border-b border-black/10 bg-gradient-to-b from-gray-700 to-gray-800">
        <div className="mx-auto max-w-[1280px] px-3">
          <div className="inline-block translate-y-3 rounded-t bg-gradient-to-b from-white to-gray-50 px-4 py-2 text-sm font-semibold text-gray-800 shadow-sm ring-1 ring-black/10">
            {pageTitle}
          </div>
        </div>
      </div>

      {/* Main area */}
      <div className="mx-auto flex w-full max-w-[1280px] flex-1 flex-col gap-4 px-3 pb-8 pt-5 md:flex-row">
        {/* Sidebar (accordion) */}
        <aside className="w-full shrink-0 overflow-hidden rounded border border-gray-200 bg-white md:w-[240px]">
          {SIDEBAR.map((section) => {
            const Icon = section.icon;
            const expanded = openKey === section.key;
            const panelId = `${section.key}-panel`;
            return (
              <div key={section.key} className="border-b last:border-b-0">
                <button
                  type="button"
                  onClick={() => toggle(section.key)}
                  aria-expanded={expanded}
                  aria-controls={panelId}
                  className="flex w-full items-center justify-between bg-gradient-to-b from-gray-100 to-gray-50 px-3 py-3 font-medium"
                >
                  <span className="flex items-center gap-2">
                    <Icon className="h-4 w-4 text-gray-600" />
                    <span>{section.title}</span>
                  </span>
                  <ChevronDown className={`h-4 w-4 text-gray-600 transition-transform ${expanded ? "rotate-180" : ""}`} />
                </button>

                <div
                  id={panelId}
                  className={`grid transition-[grid-template-rows] duration-200 ease-in-out ${expanded ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}
                >
                  <nav className="min-h-0 overflow-hidden">
                    {section.items.map((it) => {
                      const active = it.match.test(pathname);
                      const base = "block px-4 py-2 text-sm border-b last:border-b-0 border-dotted border-gray-300";
                      const state = active ? "bg-white/60 font-medium text-gray-900" : "text-gray-700 hover:bg-gray-50";
                      return (
                        <Link key={it.href} href={it.href} className={`${base} ${state}`}>
                          {it.label}
                        </Link>
                      );
                    })}
                  </nav>
                </div>
              </div>
            );
          })}
        </aside>

        {/* Content panel */}
        <main className="min-h-[420px] flex-1 overflow-hidden rounded border border-gray-200 bg-white">
          {children}
        </main>
      </div>

      {/* Footer */}
      <footer className="w-full border-t bg-gradient-to-b from-white to-gray-50 py-6 text-center text-[12px] text-gray-600">
        <div className="mx-auto max-w-[1280px] px-3">
          <div>
            Copy – AurSoft 2011 – All Rights Reserved. Developed By{" "}
            <a href="https://aursoft.com" className="underline decoration-dotted hover:text-gray-900">AURSoft.com</a>
          </div>
          <div className="mt-1">Version 1.0.0</div>
        </div>
      </footer>
    </div>
  );
}
