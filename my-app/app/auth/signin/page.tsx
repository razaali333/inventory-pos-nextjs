// app/(auth)/login/page.tsx  (or wherever your login route lives)
import Link from "next/link";
import Image from "next/image";
import type { Metadata } from "next";

import DefaultLayout from "@/components/Layouts/DefaultLaout";
import Signin from "@/components/Auth/Signin";

// shadcn/ui
import {
  Breadcrumb,
  BreadcrumbList,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbSeparator,
  BreadcrumbPage,
} from "@/components/ui/breadcrumb";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";

export const metadata: Metadata = {
  title: "Next.js Login Page | NextAdmin - Next.js Dashboard Kit",
  description: "This is Next.js Login Page NextAdmin Dashboard Kit",
};

export default function SignIn() {
  return (
    <DefaultLayout>
      {/* Breadcrumb (shadcn) */}
      <div className="mb-4">
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink asChild>
                <Link href="/">Dashboard</Link>
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>Sign In</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </div>

      {/* Auth Card */}
      <Card className="overflow-hidden rounded-[10px]">
        <CardContent className="p-0">
          <div className="flex flex-wrap items-stretch">
            {/* Left: form */}
            <div className="w-full xl:w-1/2">
              <div className="p-6 sm:p-10 xl:p-12">
                {/* Your existing form component */}
                <Signin />
              </div>
            </div>

            {/* Right: brand / art */}
            <div className="hidden w-full xl:block xl:w-1/2">
              <div className="h-full bg-card">
                <div className="relative flex h-full flex-col justify-between rounded-l-none bg-gradient-to-br from-primary/10 via-primary/5 to-transparent px-10 py-10 dark:from-primary/15">
                  <Link href="/" className="mb-10 inline-flex items-center gap-2">
                    {/* Light / Dark logos */}
                    <Image
                      className="hidden dark:block"
                      src="/images/logo/logo.svg"
                      alt="Logo"
                      width={176}
                      height={32}
                      priority
                    />
                    <Image
                      className="dark:hidden"
                      src="/images/logo/logo-dark.svg"
                      alt="Logo"
                      width={176}
                      height={32}
                      priority
                    />
                  </Link>

                  <div>
                    <p className="mb-2 text-lg font-medium text-foreground/90">
                      Sign in to your account
                    </p>
                    <h1 className="mb-3 text-2xl font-bold tracking-tight sm:text-3xl">
                      Welcome Back!
                    </h1>
                    <p className="max-w-[380px] text-sm text-muted-foreground">
                      Please sign in to your account by completing the necessary fields below.
                    </p>
                    <Separator className="my-6" />
                    <div className="mt-4 flex justify-center">
                      <Image
                        src="/images/grids/grid-02.svg"
                        alt="Illustration"
                        width={405}
                        height={325}
                        className="mx-auto opacity-80 dark:opacity-40"
                      />
                    </div>
                  </div>

                  <div className="mt-8 text-xs text-muted-foreground">
                    © {new Date().getFullYear()} Fujtech. All rights reserved.
                  </div>
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </DefaultLayout>
  );
}
