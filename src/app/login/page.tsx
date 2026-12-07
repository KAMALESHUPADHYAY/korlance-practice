"use client";

import React, { Suspense, useEffect, useState } from "react";
import { signIn, useSession } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Building2,
  Loader2,
  Mail,
  Phone,
  ShieldCheck,
  User,
} from "lucide-react";
import { KorlanceLogo } from "@/components/korlance-logo";
import { Button, Card, Input } from "@/components/ui/primitives";

function LoginContent() {
  const { status } = useSession();
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get("callbackUrl") || "/dashboard";

  const [providersStatus, setProvidersStatus] = useState({
    googleEnabled: false,
    adminPasscodeEnabled: false,
  });

  const [mode, setMode] = useState<"student" | "admin">("student");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [collegeName, setCollegeName] = useState("");
  const [phone, setPhone] = useState("");
  const [adminPasscode, setAdminPasscode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (status === "authenticated") {
      router.replace(callbackUrl);
    }
  }, [status, router, callbackUrl]);

  useEffect(() => {
    fetch("/api/auth/providers-status")
      .then((r) => r.json())
      .then((d) => setProvidersStatus(d))
      .catch(() => {});
  }, []);

  const handleStudentLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedName = name.trim();
    const normalizedEmail = email.trim().toLowerCase();
    const trimmedCollege = collegeName.trim();
    const normalizedPhone = phone.replace(/\D/g, "").replace(/^(91|0)(?=\d{10}$)/, "");

    if (trimmedName.length < 2) {
      setError("Please enter your full name (at least 2 characters).");
      return;
    }
    if (!/^[a-z0-9._%+-]+@gmail\.com$/.test(normalizedEmail)) {
      setError("Please enter a valid @gmail.com address.");
      return;
    }
    if (trimmedCollege.length < 2) {
      setError("Please enter your college name.");
      return;
    }
    if (!/^[6-9]\d{9}$/.test(normalizedPhone)) {
      setError("Please enter a valid 10-digit Indian mobile number.");
      return;
    }

    setLoading(true);
    const res = await signIn("student-login", {
      name: trimmedName,
      email: normalizedEmail,
      collegeName: trimmedCollege,
      phone: normalizedPhone,
      redirect: false,
    });

    if (res?.error) {
      setError(res.error);
      setLoading(false);
      return;
    }

    router.push(callbackUrl);
    router.refresh();
  };

  const handleAdminPasscodeLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const res = await signIn("admin-passcode", {
      email: email.trim().toLowerCase(),
      passcode: adminPasscode,
      redirect: false,
    });
    if (res?.error) {
      setError(res.error);
      setLoading(false);
      return;
    }
    router.push("/admin");
    router.refresh();
  };

  return (
    <div className="korlance-gradient-soft flex min-h-[calc(100vh-140px)] items-center justify-center px-4 py-12">
      <Card className="w-full max-w-md overflow-hidden border-indigo-100 shadow-xl shadow-indigo-500/10">
        <div className="korlance-gradient px-6 py-7 text-center text-white">
          <div className="inline-flex rounded-2xl bg-white px-4 py-2 shadow-sm">
            <KorlanceLogo size="sm" showSubtext={false} />
          </div>
          <h1 className="mt-4 font-display text-2xl font-extrabold">
            {mode === "student" ? "Welcome to Korlance Practice" : "Admin Portal Sign In"}
          </h1>
          <p className="mt-1 text-xs text-indigo-100">
            Practice Daily. Become Unstoppable.
          </p>
        </div>

        <div className="p-6 sm:p-7">
          {/* Student / Admin toggle */}
          <div className="mb-5 grid grid-cols-2 rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => {
                setMode("student");
                setError(null);
              }}
              className={`rounded-lg py-2 text-xs font-bold transition-colors ${
                mode === "student"
                  ? "bg-white text-indigo-700 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Student Login
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("admin");
                setError(null);
              }}
              className={`rounded-lg py-2 text-xs font-bold transition-colors ${
                mode === "admin"
                  ? "bg-white text-indigo-700 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Admin Login
            </button>
          </div>

          {mode === "student" ? (
            <>
              {providersStatus.googleEnabled && (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full py-5 border-slate-200 hover:bg-slate-50"
                    onClick={() => signIn("google", { callbackUrl })}
                  >
                    <svg className="h-4 w-4" viewBox="0 0 24 24">
                      <path
                        fill="#4285F4"
                        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                      />
                    </svg>
                    <span>Continue with Google</span>
                  </Button>

                  <div className="my-5 flex items-center gap-3 text-xs text-slate-400">
                    <div className="h-px flex-1 bg-slate-200" />
                    <span>OR ENTER DETAILS</span>
                    <div className="h-px flex-1 bg-slate-200" />
                  </div>
                </>
              )}

              <form onSubmit={handleStudentLogin} className="space-y-4">
                <div>
                  <label className="text-xs font-bold text-slate-700">
                    Full Name
                  </label>
                  <div className="relative mt-1.5">
                    <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <Input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Your full name"
                      className="pl-10"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700">
                    Gmail Address
                  </label>
                  <div className="relative mt-1.5">
                    <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <Input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="yourname@gmail.com"
                      className="pl-10"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700">
                    College Name
                  </label>
                  <div className="relative mt-1.5">
                    <Building2 className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <Input
                      type="text"
                      required
                      value={collegeName}
                      onChange={(e) => setCollegeName(e.target.value)}
                      placeholder="e.g. RV College of Engineering"
                      className="pl-10"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700">
                    Phone Number (10-digit Indian mobile)
                  </label>
                  <div className="relative mt-1.5 flex items-center">
                    <Phone className="pointer-events-none absolute left-3.5 h-4 w-4 text-slate-400" />
                    <span className="pointer-events-none absolute left-9 text-xs font-bold text-slate-500">
                      +91
                    </span>
                    <Input
                      type="tel"
                      required
                      inputMode="numeric"
                      maxLength={14}
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="9876543210"
                      className="pl-16"
                    />
                  </div>
                </div>

                {error && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
                    {error}
                  </div>
                )}

                <Button type="submit" className="w-full" disabled={loading}>
                  {loading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Signing In...</span>
                    </>
                  ) : (
                    <span>Start Practicing</span>
                  )}
                </Button>

                <p className="text-center text-[11px] text-slate-500">
                  Returning with the same Gmail restores your full practice history and scores.
                </p>
              </form>
            </>
          ) : (
            <div className="space-y-4">
              <div className="flex items-start gap-2.5 rounded-xl border border-indigo-100 bg-indigo-50/70 p-3 text-xs text-indigo-900">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
                <span>
                  Admin access is restricted to the configured{" "}
                  <strong>ADMIN_EMAIL</strong>. Sign in with your Admin Email and Passcode.
                </span>
              </div>

              {providersStatus.adminPasscodeEnabled ? (
                <form onSubmit={handleAdminPasscodeLogin} className="space-y-4">
                  <div>
                    <label className="text-xs font-bold text-slate-700">
                      Admin Email
                    </label>
                    <Input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="korlance256@gmail.com"
                      className="mt-1.5"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-700">
                      Admin Passcode
                    </label>
                    <Input
                      type="password"
                      required
                      value={adminPasscode}
                      onChange={(e) => setAdminPasscode(e.target.value)}
                      placeholder="Enter admin passcode"
                      className="mt-1.5"
                    />
                  </div>

                  {error && (
                    <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
                      {error}
                    </div>
                  )}

                  <Button type="submit" className="w-full" disabled={loading}>
                    {loading ? "Signing in..." : "Sign In to Admin Panel"}
                  </Button>
                </form>
              ) : (
                <p className="text-xs text-slate-600">
                  Set <code>ADMIN_PASSCODE</code> in your environment variables to sign in as Admin.
                </p>
              )}
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[60vh] items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
        </div>
      }
    >
      <LoginContent />
    </Suspense>
  );
}
