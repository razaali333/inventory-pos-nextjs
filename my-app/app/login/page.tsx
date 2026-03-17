// app/auth/page.tsx
"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE || "http://localhost:8000"; // Laravel base URL

const Icons = {
  logo: (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="mr-2 h-6 w-6 shrink-0"
      aria-hidden="true"
    >
      <path d="M15 6v12a3 3 0 1 0 3-3H6a3 3 0 1 0 3 3V6a3 3 0 1 0-3 3h12a3 3 0 1 0-3-3" />
    </svg>
  ),
};

export default function AuthenticationPage() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);

    if (!email || !password) {
      setErr("Please enter valid credentials.");
      return;
    }

    setSaving(true);
    try {
      // Manual token login against Laravel 11 API
      const res = await fetch(`${API_BASE}/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({ email, password }),
      });

      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.ok || !json?.token) {
        throw new Error(json?.message || "Login failed");
      }

      // Persist token + user (Bearer token auth)
      localStorage.setItem("authToken", json.token as string);
      if (json.user) localStorage.setItem("authUser", JSON.stringify(json.user));
      localStorage.setItem("auth", "true");

      router.replace("/");
    } catch (e: unknown) {
      setErr(getErrorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="relative min-h-dvh grid lg:max-w-none lg:grid-cols-2 lg:px-0">
      {/* LEFT: Hero / Branding */}
      <div className="relative flex h-[42vh] sm:h-[50vh] lg:h-full flex-col bg-muted text-white">
        <Image
          src="/images/login-bg.png"
          alt="Abstract architectural structure"
          fill
          priority
          sizes="(min-width: 1024px) 50vw, 100vw"
          className="object-cover"
        />
        <div className="absolute inset-0 z-10 bg-zinc-900/60 lg:bg-zinc-900/70" />
        <div className="relative z-20 px-6 pt-6 sm:px-8 lg:px-10 lg:pt-10">
          <div className="flex items-center text-base sm:text-lg font-semibold">
            {Icons.logo}
            <span className="truncate">Inventory POS</span>
          </div>
        </div>
        <div className="relative z-20 mt-auto px-6 pb-6 sm:px-8 sm:pb-8 lg:px-10 lg:pb-10">
          <blockquote className="space-y-2 max-w-xl">
            <p className="text-sm sm:text-base lg:text-lg leading-relaxed">
              &ldquo;This POS system has streamlined our inventory management and boosted our operational
              efficiency significantly.&rdquo;
            </p>
          </blockquote>
        </div>
      </div>

      {/* RIGHT: Auth form */}
      <div className="flex items-center justify-center px-6 py-10 sm:px-10 lg:p-8">
        <div className="w-full max-w-[420px] mx-auto">
          <div className="flex flex-col space-y-2 text-center sm:text-left">
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight">
              Enter your credentials to sign in
            </h1>
            <p className="text-sm text-muted-foreground">
              Use your email and password to continue
            </p>
          </div>

          <div className="mt-6">
            <form className="grid gap-5" onSubmit={handleLogin}>
              <div className="grid gap-4">
                <div className="grid gap-2">
                  <label htmlFor="email" className="text-sm font-medium">
                    Email
                  </label>
                  <Input
                    id="email"
                    placeholder="name@example.com"
                    type="email"
                    autoCapitalize="none"
                    autoComplete="email"
                    autoCorrect="off"
                    className="w-full"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>

                <div className="grid gap-2">
                  <label htmlFor="password" className="text-sm font-medium">
                    Password
                  </label>
                  <Input
                    id="password"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    type="password"
                    autoCapitalize="none"
                    autoComplete="current-password"
                    autoCorrect="off"
                    className="w-full"
                  />
                </div>

                {err && (
                  <div className="text-sm text-red-600 bg-red-50 border border-red-200 rounded p-2">
                    {err}
                  </div>
                )}

                <div className="flex items-center justify-between">
                  <div />
                  <Link
                    href="/forgot-password"
                    className="text-sm text-muted-foreground hover:text-foreground"
                  >
                    Forgot password?
                  </Link>
                </div>

                <Button
                  type="submit"
                  disabled={saving}
                  className="w-full bg-black hover:bg-gray-800 text-white cursor-pointer"
                >
                  {saving ? "Signing in…" : "Sign In"}
                </Button>
              </div>
            </form>

            {/* Dev note for using token in future API calls */}
            <div className="mt-4 text-xs text-muted-foreground">
              The app stores a Bearer token in <code>localStorage.authToken</code>.
              Include it on API calls:
              <pre className="mt-2 rounded bg-muted p-2 overflow-x-auto">
{`const token = localStorage.getItem("authToken");
fetch(\`\${API_BASE}/api/me\`, {
  headers: { Authorization: \`Bearer \${token}\` }
});`}
              </pre>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
  const getErrorMessage = (error: unknown) =>
    error instanceof Error ? error.message : "Unable to sign in.";
