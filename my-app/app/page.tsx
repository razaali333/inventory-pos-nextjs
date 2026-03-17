// app/page.tsx
"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

import DefaultLayout from "@/components/Layouts/DefaultLaout";
import ECommerce from "@/components/Dashboard/E-commerce";

export default function Home() {
  const router = useRouter();

  useEffect(() => {
    // Run only on client: check auth flag
    const isAuthenticated = typeof window !== "undefined" && localStorage.getItem("auth");
    if (!isAuthenticated) {
      router.push("/login");
    }
  }, [router]);

  return (
    <DefaultLayout>
      <ECommerce />
    </DefaultLayout>
  );
}
