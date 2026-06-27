"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2, CheckCircle, Circle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";

const STEPS = [
  { id: 1, label: "Create workspace" },
  { id: 2, label: "Add your brand" },
  { id: 3, label: "Configure tracking" },
];

// Step 1: Org creation
const step1Schema = z.object({
  orgName: z.string().min(2, "Workspace name must be at least 2 characters"),
});

// Step 2: Brand
const step2Schema = z.object({
  brandName: z.string().min(1, "Brand name is required"),
  websiteUrl: z.string().url("Please enter a valid URL (include https://)"),
  primaryCategory: z.string().min(1, "Category is required"),
});

// Step 3: Language + location
const step3Schema = z.object({
  defaultLanguage: z.string().min(1),
  defaultLocation: z.string(),
});

type Step1Form = z.infer<typeof step1Schema>;
type Step2Form = z.infer<typeof step2Schema>;
type Step3Form = z.infer<typeof step3Schema>;

function StepIndicator({ step, current }: { step: typeof STEPS[0]; current: number }) {
  const done = current > step.id;
  const active = current === step.id;

  return (
    <div className="flex items-center gap-2">
      {done ? (
        <CheckCircle className="h-4 w-4 text-[#1A7F5A]" />
      ) : (
        <div className={`h-4 w-4 rounded-full border-2 flex items-center justify-center ${
          active ? "border-[#1E2426]" : "border-[#D8D3CD]"
        }`}>
          {active && <div className="h-2 w-2 rounded-full bg-[#1E2426]" />}
        </div>
      )}
      <span className={`text-xs ${active ? "text-[#1E2426] font-medium" : done ? "text-[#1A7F5A]" : "text-[#6E7775]"}`}>
        {step.label}
      </span>
    </div>
  );
}

export default function OnboardingPage() {
  const router = useRouter();
  const [step, setStep] = React.useState(1);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [orgSlug, setOrgSlug] = React.useState<string | null>(null);

  const form1 = useForm<Step1Form>({ resolver: zodResolver(step1Schema) });
  const form2 = useForm<Step2Form>({ resolver: zodResolver(step2Schema) });
  const form3 = useForm<Step3Form>({
    resolver: zodResolver(step3Schema),
    defaultValues: { defaultLanguage: "en", defaultLocation: "" },
  });

  async function handleStep1(data: Step1Form) {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/organizations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: data.orgName }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error?.message ?? "Failed to create workspace");
      setOrgSlug(json.data.slug);
      setStep(2);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  async function handleStep2(data: Step2Form) {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/organizations/${orgSlug}/brands`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error?.message ?? "Failed to create brand");
      setStep(3);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  async function handleStep3(data: Step3Form) {
    setLoading(true);
    setError(null);
    try {
      // Save preferences then redirect to dashboard
      await fetch(`/api/organizations/${orgSlug}/settings`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      router.push(`/app/${orgSlug}/dashboard`);
    } catch {
      // Non-critical — redirect anyway
      router.push(`/app/${orgSlug}/dashboard`);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-dvh bg-[#EFEBE6] flex items-center justify-center px-4">
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="mb-8 text-center">
          <p className="text-xl font-semibold text-[#1E2426]">clevvr.io</p>
          <p className="text-xs text-[#6E7775] mt-1">Let&apos;s get you set up</p>
        </div>

        {/* Step indicators */}
        <div className="flex justify-center gap-8 mb-8">
          {STEPS.map((s) => (
            <StepIndicator key={s.id} step={s} current={step} />
          ))}
        </div>

        {/* Step 1 */}
        {step === 1 && (
          <Card>
            <CardHeader>
              <CardTitle>Create your workspace</CardTitle>
              <CardDescription>This is your organization on clevvr.io</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={form1.handleSubmit(handleStep1)} className="flex flex-col gap-4">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="orgName">Workspace name</Label>
                  <Input id="orgName" placeholder="Acme Corp" {...form1.register("orgName")} />
                  {form1.formState.errors.orgName && (
                    <p className="text-xs text-[#C0392B]">{form1.formState.errors.orgName.message}</p>
                  )}
                </div>
                {error && (
                  <p className="text-xs text-[#C0392B] bg-[#F8D7DA] px-3 py-2 rounded">{error}</p>
                )}
                <Button type="submit" disabled={loading}>
                  {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Continue →"}
                </Button>
              </form>
            </CardContent>
          </Card>
        )}

        {/* Step 2 */}
        {step === 2 && (
          <Card>
            <CardHeader>
              <CardTitle>Add your brand</CardTitle>
              <CardDescription>We&apos;ll crawl your website to build your brand profile</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={form2.handleSubmit(handleStep2)} className="flex flex-col gap-4">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="brandName">Brand name</Label>
                  <Input id="brandName" placeholder="Acme" {...form2.register("brandName")} />
                  {form2.formState.errors.brandName && (
                    <p className="text-xs text-[#C0392B]">{form2.formState.errors.brandName.message}</p>
                  )}
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="websiteUrl">Website URL</Label>
                  <Input id="websiteUrl" placeholder="https://acme.com" type="url" {...form2.register("websiteUrl")} />
                  {form2.formState.errors.websiteUrl && (
                    <p className="text-xs text-[#C0392B]">{form2.formState.errors.websiteUrl.message}</p>
                  )}
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="primaryCategory">Primary category</Label>
                  <Input id="primaryCategory" placeholder="e.g. B2B SaaS, CRM, E-commerce" {...form2.register("primaryCategory")} />
                  {form2.formState.errors.primaryCategory && (
                    <p className="text-xs text-[#C0392B]">{form2.formState.errors.primaryCategory.message}</p>
                  )}
                </div>

                {error && (
                  <p className="text-xs text-[#C0392B] bg-[#F8D7DA] px-3 py-2 rounded">{error}</p>
                )}
                <div className="flex gap-2">
                  <Button type="button" variant="outline" onClick={() => setStep(1)} className="flex-1">
                    Back
                  </Button>
                  <Button type="submit" disabled={loading} className="flex-1">
                    {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Continue →"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        )}

        {/* Step 3 */}
        {step === 3 && (
          <Card>
            <CardHeader>
              <CardTitle>Configure tracking</CardTitle>
              <CardDescription>Set your default language and market</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={form3.handleSubmit(handleStep3)} className="flex flex-col gap-4">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="defaultLanguage">Primary language</Label>
                  <select
                    id="defaultLanguage"
                    {...form3.register("defaultLanguage")}
                    className="flex h-9 w-full border border-[#D8D3CD] bg-white px-3 py-2 text-sm font-mono text-[#1E2426] rounded focus:outline-none focus:border-[#1E2426]"
                  >
                    <option value="en">English</option>
                    <option value="no">Norwegian</option>
                    <option value="de">German</option>
                    <option value="fr">French</option>
                    <option value="es">Spanish</option>
                    <option value="sv">Swedish</option>
                    <option value="da">Danish</option>
                  </select>
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="defaultLocation">Primary market (optional)</Label>
                  <Input id="defaultLocation" placeholder="e.g. United States, Norway, Germany" {...form3.register("defaultLocation")} />
                </div>

                {error && (
                  <p className="text-xs text-[#C0392B] bg-[#F8D7DA] px-3 py-2 rounded">{error}</p>
                )}
                <div className="flex gap-2">
                  <Button type="button" variant="outline" onClick={() => setStep(2)} className="flex-1">
                    Back
                  </Button>
                  <Button type="submit" disabled={loading} className="flex-1">
                    {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Go to dashboard →"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
