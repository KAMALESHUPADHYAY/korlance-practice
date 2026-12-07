"use client";

import React, { Suspense, useEffect, useState } from "react";
import { signIn, useSession } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Building2,
  CheckCircle2,
  KeyRound,
  Loader2,
  Mail,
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
    smtpEnabled: false,
    adminPasscodeEnabled: false,
  });

  const [mode, setMode] = useState<"student" | "admin">("student");
  const [step, setStep] = useState<"email" | "otp">("email");
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [name, setName] = useState("");
  const [collegeName, setCollegeName] = useState("");
  const [isExistingUser, setIsExistingUser] = useState(false);
  const [devOtpHint, setDevOtpHint] = useState<string | null>(null);
  const [adminPasscode, setAdminPasscode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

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

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setDevOtpHint(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/otp/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not send OTP");
      } else {
        setIsExistingUser(Boolean(data.isExistingUser));
        if (data.existingName) setName(data.existingName);
        if (data.existingCollege) setCollegeName(data.existingCollege);
        if (data.devOtp) setDevOtpHint(data.devOtp);
        setInfo(data.message);
        setStep("otp");
      }
    } catch {
      setError("Network error while sending OTP.");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!isExistingUser && (!name.trim() || !collegeName.trim())) {
      setError("Please enter your full name and college name.");
      return;
    }

    setLoading(true);
    const res = await signIn("email-otp", {
      email: email.trim().toLowerCase(),
      otp: otp.trim(),
      name: name.trim(),
      collegeName: collegeName.trim(),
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
                    <span>OR GMAIL + OTP</span>
                    <div className="h-px flex-1 bg-slate-200" />
                  </div>
                </>
              )}

              {step === "email" ? (
                <form onSubmit={handleSendOtp} className="space-y-4">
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
                        placeholder="you@gmail.com"
                        className="pl-10"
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
                        <span>Sending Code...</span>
                      </>
                    ) : (
                      <span>Send 6-Digit Verification Code</span>
                    )}
                  </Button>
                </form>
              ) : (
                <form onSubmit={handleVerifyOtp} className="space-y-4">
                  {info && (
                    <div className="flex items-start gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2.5 text-xs text-indigo-800">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
                      <span>{info}</span>
                    </div>
                  )}

                  {devOtpHint && (
                    <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs text-amber-900">
                      <strong>Local Dev OTP:</strong>{" "}
                      <span className="font-mono font-bold tracking-wider">{devOtpHint}</span>
                    </div>
                  )}

                  <div>
                    <label className="text-xs font-bold text-slate-700">
                      6-Digit OTP Code
                    </label>
                    <div className="relative mt-1.5">
                      <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <Input
                        type="text"
                        required
                        maxLength={6}
                        value={otp}
                        onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                        placeholder="123456"
                        className="pl-10 font-mono tracking-widest"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-700">
                      Full Name
                    </label>
                    <div className="relative mt-1.5">
                      <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <Input
                        type="text"
                        required={!isExistingUser}
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Your full name"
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
                        required={!isExistingUser}
                        value={collegeName}
                        onChange={(e) => setCollegeName(e.target.value)}
                        placeholder="e.g. RV College of Engineering"
                        className="pl-10"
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
                        <span>Verifying...</span>
                      </>
                    ) : (
                      <span>Verify &amp; Start Practicing</span>
                    )}
                  </Button>

                  <button
                    type="button"
                    onClick={() => {
                      setStep("email");
                      setOtp("");
                      setError(null);
                    }}
                    className="w-full text-center text-xs font-semibold text-indigo-600 hover:underline"
                  >
                    Use a different Gmail address
                  </button>
                </form>
              )}
            </>
          ) : (
            <div className="space-y-4">
              <div className="flex items-start gap-2.5 rounded-xl border border-indigo-100 bg-indigo-50/70 p-3 text-xs text-indigo-900">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
                <span>
                  Admin access is restricted to the configured{" "}
                  <strong>ADMIN_EMAIL</strong>. You can sign in via Google, Gmail OTP, or Admin Passcode.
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
                  Use Student Login with your admin Gmail (Google or OTP) to access the Admin Panel automatically.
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
