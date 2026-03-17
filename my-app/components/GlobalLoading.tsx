// components/GlobalLoading.tsx
"use client";

import * as React from "react";
import { Loader2 } from "lucide-react";
import { useLoading } from "@/contexts/LoadingContext";

export function GlobalLoading() {
  const { isLoading, loadingText } = useLoading();

  if (!isLoading) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/20 backdrop-blur-sm">
      <div className="flex flex-col items-center gap-3 p-6 bg-background rounded-lg shadow-xl border">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <p className="text-sm font-medium">
          {loadingText || "Loading..."}
        </p>
      </div>
    </div>
  );
}