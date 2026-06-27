"use client";

import * as React from "react";
import { useParams, useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const schema = z.object({
  brandName: z.string().min(2, "Brand name must be at least 2 characters"),
  websiteUrl: z.string().url("Must be a valid URL (include https://)"),
  primaryCategory: z.string().min(1, "Category is required"),
  description: z.string().optional(),
});

type Form = z.infer<typeof schema>;

export default function NewBrandPage() {
  const params = useParams();
  const router = useRouter();
  const org = params.org as string;

  const form = useForm<Form>({
    resolver: zodResolver(schema),
    defaultValues: { brandName: "", websiteUrl: "https://", primaryCategory: "", description: "" },
  });

  const [error, setError] = React.useState<string | null>(null);

  async function onSubmit(data: Form) {
    setError(null);
    const res = await fetch(`/api/organizations/${org}/brands`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json?.error?.message ?? "Failed to create brand");
      return;
    }
    router.push(`/app/${org}/brands/${json.data.id}`);
  }

  return (
    <div className="flex flex-col gap-6 max-w-xl">
      <div>
        <h1 className="text-lg font-semibold text-[#1E2426]">Add brand</h1>
        <p className="text-xs text-[#6E7775] mt-0.5">Track AI visibility for a new brand</p>
      </div>

      <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <Label>Brand name</Label>
          <Input placeholder="Acme CRM" {...form.register("brandName")} />
          {form.formState.errors.brandName && (
            <p className="text-xs text-[#C0392B]">{form.formState.errors.brandName.message}</p>
          )}
        </div>

        <div className="flex flex-col gap-1.5">
          <Label>Website URL</Label>
          <Input placeholder="https://acmecrm.com" {...form.register("websiteUrl")} />
          {form.formState.errors.websiteUrl && (
            <p className="text-xs text-[#C0392B]">{form.formState.errors.websiteUrl.message}</p>
          )}
        </div>

        <div className="flex flex-col gap-1.5">
          <Label>Primary category</Label>
          <Input placeholder="CRM software" {...form.register("primaryCategory")} />
          {form.formState.errors.primaryCategory && (
            <p className="text-xs text-[#C0392B]">{form.formState.errors.primaryCategory.message}</p>
          )}
        </div>

        <div className="flex flex-col gap-1.5">
          <Label>Description <span className="text-[#6E7775]">(optional)</span></Label>
          <Textarea placeholder="Brief description of the brand…" {...form.register("description")} />
        </div>

        {error && (
          <p className="text-xs text-[#C0392B] bg-[#F8D7DA] border border-[#F5C2C7] rounded px-3 py-2">{error}</p>
        )}

        <div className="flex gap-2">
          <Button type="submit" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Create brand"}
          </Button>
          <Button type="button" variant="outline" onClick={() => router.push(`/app/${org}/brands`)}>
            Cancel
          </Button>
        </div>
      </form>
    </div>
  );
}
