"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AuthSplitLayout } from "@/components/auth/auth-split-layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { useAuth } from "@/lib/auth/auth-context";

export default function SignupPage() {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("+91 ");
  const [password, setPassword] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const { register } = useAuth();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (password.length < 8) { setError("Password must be at least 8 characters."); return; }
    if (!agreed) { setError("Please accept the Terms of Service and Privacy Policy."); return; }
    const cleanPhone = phone.trim() === "+91" ? "" : phone.trim();
    setSubmitting(true);
    try {
      await register({
        companyName: businessName.trim(),
        fullName: fullName.trim(),
        email: email.trim(),
        phone: cleanPhone,
        password,
      });
      router.replace("/dashboard");
    } catch (err) {
      setError(err?.errors ? Object.values(err.errors).join(" ") : err?.message || "Could not create your workspace. Try again.");
      setSubmitting(false);
    }
  };

  return (
    <AuthSplitLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="space-y-2">
          {/* Mobile brand header */}
          <div className="flex items-center gap-2.5 lg:hidden mb-2">
            <div className="w-8 h-8 rounded-lg overflow-hidden border border-border shadow-xs shrink-0">
              <img
                src="/images/smoothsales-logo.jpg"
                alt="SmoothSales Logo"
                className="w-full h-full object-cover"
              />
            </div>
            <span className="font-heading font-extrabold text-base tracking-tight text-foreground">
              SmoothSales<span className="text-primary font-normal">.ai</span>
            </span>
          </div>
          <h2 className="font-heading text-2xl font-extrabold text-foreground tracking-tight">
            Start your free trial
          </h2>
          <p className="text-xs text-muted-foreground">
            14 days full access. No credit card required.
          </p>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
          <div className="space-y-1">
            <Label htmlFor="full-name" className="text-xs font-semibold">
              Full Name
            </Label>
            <Input
              id="full-name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g. Aarav Sharma"
              required
              className="h-8 text-xs bg-background"
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor="business-name" className="text-xs font-semibold">
              Business Name
            </Label>
            <Input
              id="business-name"
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              placeholder="e.g. Jaipur Interiors Pvt Ltd"
              required
              className="h-8 text-xs bg-background"
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor="email" className="text-xs font-semibold">
              Work Email
            </Label>
            <Input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@company.com"
              autoComplete="email"
              required
              className="h-8 text-xs bg-background"
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor="phone" className="text-xs font-semibold">
              Mobile Number (+91)
            </Label>
            <Input
              id="phone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98765 43210"
              autoComplete="tel"
              className="h-8 text-xs bg-background font-mono tabular-nums"
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor="password" className="text-xs font-semibold">
              Create Password
            </Label>
            <Input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 characters"
              minLength={8}
              autoComplete="new-password"
              required
              className="h-8 text-xs bg-background"
            />
          </div>

          {/* Terms Checkbox */}
          <div className="flex items-start space-x-2 pt-1">
            <Checkbox
              id="terms"
              checked={agreed}
              onCheckedChange={setAgreed}
              className="mt-0.5"
            />
            <Label
              htmlFor="terms"
              className="text-[11px] text-muted-foreground leading-tight cursor-pointer font-normal"
            >
              I agree to the{" "}
              <Link href="/terms" target="_blank" className="text-primary underline-offset-2 hover:underline">Terms of Service</Link>{" "}
              and{" "}
              <Link href="/privacy" target="_blank" className="text-primary underline-offset-2 hover:underline">Privacy Policy</Link>.
            </Label>
          </div>

          {error && (
            <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/5 px-3 py-2 text-xs text-destructive">
              {error}
            </p>
          )}

          <Button
            type="submit"
            disabled={submitting}
            className="w-full h-9 text-xs bg-primary text-primary-foreground hover:bg-primary/90 font-medium mt-2"
          >
            {submitting ? "Creating your workspace…" : "Start Free Trial"}
          </Button>
        </form>

        {/* Bottom Line */}
        <div className="text-center text-xs text-muted-foreground pt-1">
          Already have an account?{" "}
          <Link href="/login" className="text-primary font-bold hover:underline">
            Log in
          </Link>
        </div>
      </div>
    </AuthSplitLayout>
  );
}
