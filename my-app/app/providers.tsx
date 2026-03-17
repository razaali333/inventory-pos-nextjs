// app/providers.tsx
"use client";

import { ReactNode } from "react";
// Example: next-themes, analytics, any client wrappers
// import { ThemeProvider } from "next-themes";
// import LoaderWrapper from "@/components/LoaderWrapper";

export default function Providers({ children }: { children: ReactNode }) {
  // If using next-themes:
  // return (
  //   <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
  //     <LoaderWrapper>{children}</LoaderWrapper>
  //   </ThemeProvider>
  // );

  return (
    // If you had a LoaderWrapper or any client component, wrap it here:
    // <LoaderWrapper>{children}</LoaderWrapper>
    <>{children}</>
  );
}
