"use client";

import React, { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { Building2, Camera, CheckCircle2, Loader2, Mail, Phone, User } from "lucide-react";
import { Badge, Button, Card, Input } from "@/components/ui/primitives";

export default function ProfilePage() {
  const { update } = useSession();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [collegeName, setCollegeName] = useState("");
  const [phone, setPhone] = useState("");
  const [image, setImage] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/profile")
      .then((r) => r.json())
      .then((data) => {
        if (data.user) {
          setName(data.user.name || "");
          setEmail(data.user.email || "");
          setCollegeName(data.user.collegeName || "");
          setPhone(data.user.phone || "");
          setImage(data.user.image || null);
        }
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const size = 256;
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.82);
        setImage(dataUrl);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedMsg(null);
    setError(null);

    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, collegeName, phone, image }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to update profile");
      } else {
        await update({
          name: data.user.name,
          collegeName: data.user.collegeName,
          phone: data.user.phone,
          image: data.user.image,
        });
        setPhone(data.user.phone || "");
        setSavedMsg("Profile updated successfully!");
      }
    } catch {
      setError("Network error while updating profile.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
      </div>
    );
  }

  return (
    <div className="korlance-gradient-soft min-h-[calc(100vh-140px)] py-10">
      <div className="mx-auto max-w-2xl px-4">
        <Badge variant="purple">Student Profile</Badge>
        <h1 className="mt-2 font-display text-3xl font-extrabold text-slate-900">
          Your Korlance Profile
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Keep your name, college, phone number, and profile photo up to date.
        </p>

        <Card className="mt-6 p-6 sm:p-8">
          <form onSubmit={handleSave} className="space-y-6">
            {/* Avatar Upload */}
            <div className="flex flex-wrap items-center gap-5">
              <div className="relative">
                {image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={image}
                    alt={name}
                    className="h-24 w-24 rounded-full border-4 border-indigo-100 object-cover shadow-md"
                  />
                ) : (
                  <div className="korlance-gradient flex h-24 w-24 items-center justify-center rounded-full text-3xl font-extrabold text-white shadow-md">
                    {(name || "K").charAt(0).toUpperCase()}
                  </div>
                )}
                <label className="absolute bottom-0 right-0 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-indigo-600 text-white shadow-md hover:bg-indigo-700">
                  <Camera className="h-4 w-4" />
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleImageUpload}
                    className="hidden"
                  />
                </label>
              </div>
              <div>
                <h2 className="font-bold text-slate-900">Profile Picture</h2>
                <p className="text-xs text-slate-500">
                  Upload a square photo (automatically resized &amp; compressed).
                </p>
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700">Gmail Address</label>
              <div className="relative mt-1.5">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <Input value={email} disabled className="pl-10" />
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700">Full Name</label>
              <div className="relative mt-1.5">
                <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <Input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700">College Name</label>
              <div className="relative mt-1.5">
                <Building2 className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <Input
                  required
                  value={collegeName}
                  onChange={(e) => setCollegeName(e.target.value)}
                  placeholder="Enter your college or university name"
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

            {savedMsg && (
              <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-800">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                <span>{savedMsg}</span>
              </div>
            )}

            <Button type="submit" disabled={saving}>
              {saving ? "Saving Changes..." : "Save Profile"}
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
