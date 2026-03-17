"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

// shadcn/ui
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

// icons
import { Eye, EyeOff, Loader2 } from "lucide-react";

export default function SigninWithPassword() {
  const router = useRouter();
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [showPass, setShowPass] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const handleLogin = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    if (!email || !password) {
      setError("Please enter a valid email and password.");
      return;
    }

    try {
      setLoading(true);
      // TODO: replace with real API call
      localStorage.setItem("auth", "true");
      router.push("/");
    } catch (err) {
      setError("Login failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-container">
      <form onSubmit={handleLogin} className="auth-form space-y-6">
        <h2 className="auth-title">Sign In to Your Account</h2>

        {/* Email */}
        <div className="space-y-2">
          <Label htmlFor="email" className="font-medium text-gray-700">
            Email
          </Label>
          <div className="relative">
            <Input
              id="email"
              type="email"
              placeholder="you@example.com"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="auth-input"
            />
          </div>
        </div>

        {/* Password */}
        <div className="space-y-2">
          <Label htmlFor="password" className="font-medium text-gray-700">
            Password
          </Label>
          <div className="relative">
            <Input
              id="password"
              type={showPass ? "text" : "password"}
              placeholder="Enter your password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="auth-input"
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="auth-toggle-pass"
              aria-label={showPass ? "Hide password" : "Show password"}
              onClick={() => setShowPass((s) => !s)}
            >
              {showPass ? (
                <EyeOff className="h-4 w-4 text-gray-500" />
              ) : (
                <Eye className="h-4 w-4 text-gray-500" />
              )}
            </Button>
          </div>
        </div>

        {/* Error */}
        {error ? (
          <div className="auth-error" role="alert">
            <svg
              className="h-5 w-5 text-red-500 inline-block mr-2"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
            <span className="text-sm text-red-500">{error}</span>
          </div>
        ) : null}

        {/* Footer actions */}
        <div className="flex items-center justify-between gap-2 py-2">
          <div />
          <Link
            href="/auth/forgot-password"
            className="text-sm font-medium text-blue-600 hover:text-blue-800 underline underline-offset-4 transition-colors"
          >
            Forgot Password?
          </Link>
        </div>

        {/* Submit */}
        <div>
          <Button
            type="submit"
            className="auth-button w-full"
            disabled={loading}
          >
            {loading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Signing in…
              </>
            ) : (
              "Sign In"
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}