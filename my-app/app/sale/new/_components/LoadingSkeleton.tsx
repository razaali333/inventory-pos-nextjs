"use client";

import { qbWindowClass } from "./shared";

export function LoadingSkeleton() {
  return (
    <div className="flex h-full flex-col bg-[#e9f1f7] p-3">
      <div className={`${qbWindowClass} space-y-3 rounded-sm p-3 animate-pulse`}>
        <div className="h-8 w-1/4 rounded bg-gray-200"></div>
        <div className="grid grid-cols-3 gap-4">
          <div className="h-10 rounded bg-gray-200"></div>
          <div className="h-10 rounded bg-gray-200"></div>
          <div className="h-10 rounded bg-gray-200"></div>
        </div>
        <div className="space-y-2">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-12 rounded bg-gray-200"></div>
          ))}
        </div>
      </div>
    </div>
  );
}
