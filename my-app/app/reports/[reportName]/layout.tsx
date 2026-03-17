// app/reports/[reportName]/layout.tsx
"use client";

import { ReactNode, use } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ArrowLeft, X as XIcon, Printer, FileDown } from "lucide-react";

export default function ReportLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ reportName: string }>;
}) {
  const { reportName: reportSlug } = use(params);
  // Convert slug back to readable report name
  const reportName = reportSlug
    .split('-')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');

  return (
    <div className="flex h-svh flex-col bg-background">
      {/* Top title bar with Close */}
      <div className="border-b bg-gradient-to-b from-muted/50 to-background px-3 py-2">
        <div className="flex items-center justify-between">
          <h1 className="text-sm font-semibold">Reports</h1>
          <Button variant="ghost" size="icon" className="bg-gray-200" asChild aria-label="Close and go home">
            <Link href="/"><XIcon className="h-4 w-4" /></Link>
          </Button>
        </div>
      </div>

      {/* Body: Left nav + Right canvas */}
      <div className="flex min-h-0 flex-1">
        {/* Left panel - simplified for individual reports */}
        <aside className="w-[230px] border-r bg-muted/10 p-2">
          <div className="space-y-2">
            <Link href="/reports" className="block">
              <Button variant="ghost" className="w-full justify-start">
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back to Reports
              </Button>
            </Link>
            <div className="pt-4">
              <div className="text-xs font-semibold text-muted-foreground px-2 mb-1">
                CURRENT REPORT
              </div>
              <div className="bg-primary/10 border border-primary rounded-sm px-3 py-2 text-sm font-medium">
                {reportName}
              </div>
            </div>
          </div>
        </aside>

        {/* Right canvas */}
        <main className="flex-1 min-w-0">
          {/* Toolbar */}
          <div className="flex items-center gap-2 px-3 py-2 border-b bg-gradient-to-b from-muted/40 to-background">
            <Button
              variant="outline"
              size="icon"
              onClick={() => window.print()}
              aria-label="Print"
              className="h-7 w-7"
            >
              <Printer className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => {
                // Placeholder for export functionality
                alert(`Export functionality for ${reportName} would be implemented here`);
              }}
              aria-label="Export"
              className="h-7 w-7"
            >
              <FileDown className="h-4 w-4" />
            </Button>

            <div className="ml-2 text-[13px] text-muted-foreground">
              {reportName}
            </div>
          </div>

          {/* Content area */}
          {children}
        </main>
      </div>
    </div>
  );
}
