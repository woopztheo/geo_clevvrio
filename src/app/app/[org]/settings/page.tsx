"use client";

import * as React from "react";
import { useParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";

interface OrgData {
  id: string;
  name: string;
  slug: string;
  plan: string;
  promptRunsLimit: number;
  brandsLimit: number;
  seatsLimit: number;
  createdAt: string;
}

const settingsSchema = z.object({
  name: z.string().min(1, "Name is required").max(255),
});

type SettingsForm = z.infer<typeof settingsSchema>;

export default function SettingsPage() {
  const params = useParams();
  const org = params.org as string;

  const [orgData, setOrgData] = React.useState<OrgData | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [saved, setSaved] = React.useState(false);
  const [serverError, setServerError] = React.useState<string | null>(null);

  const form = useForm<SettingsForm>({
    resolver: zodResolver(settingsSchema),
    defaultValues: { name: "" },
  });

  React.useEffect(() => {
    fetch(`/api/organizations/${org}/settings`)
      .then((r) => r.json())
      .then((j) => {
        setOrgData(j.data);
        form.reset({ name: j.data?.name ?? "" });
        setLoading(false);
      });
  }, [org]);

  async function onSubmit(data: SettingsForm) {
    setServerError(null);
    setSaved(false);
    const res = await fetch(`/api/organizations/${org}/settings`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    const json = await res.json();
    if (!res.ok) { setServerError(json.error); return; }
    setOrgData(json.data);
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  }

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-xs text-[#6E7775] py-8">
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
        Loading settings…
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 max-w-2xl">
      <div>
        <h1 className="text-lg font-semibold text-[#1E2426]">Workspace settings</h1>
        <p className="text-xs text-[#6E7775] mt-0.5">Manage your workspace configuration</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>General</CardTitle>
          <CardDescription>Basic workspace information</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label>Workspace name</Label>
              <Input {...form.register("name")} />
              {form.formState.errors.name && (
                <p className="text-xs text-[#C0392B]">{form.formState.errors.name.message}</p>
              )}
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>Workspace slug</Label>
              <Input value={orgData?.slug ?? ""} disabled className="opacity-60 cursor-not-allowed" />
              <p className="text-[11px] text-[#6E7775]">The slug is part of your URL and cannot be changed.</p>
            </div>
            {serverError && (
              <p className="text-xs text-[#C0392B] bg-[#F8D7DA] px-3 py-2 rounded">{serverError}</p>
            )}
            <div className="flex items-center gap-3">
              <Button type="submit" disabled={form.formState.isSubmitting} size="sm">
                {form.formState.isSubmitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Save changes"}
              </Button>
              {saved && (
                <span className="text-xs text-[#1A7F5A] flex items-center gap-1">
                  <Check className="h-3.5 w-3.5" /> Saved
                </span>
              )}
            </div>
          </form>
        </CardContent>
      </Card>

      {orgData && (
        <Card>
          <CardHeader>
            <CardTitle>Plan & limits</CardTitle>
            <CardDescription>Your current plan and usage limits</CardDescription>
          </CardHeader>
          <CardContent>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
              <div>
                <dt className="text-[11px] text-[#6E7775]">Current plan</dt>
                <dd className="text-xs font-semibold text-[#1E2426] capitalize mt-0.5">{orgData.plan}</dd>
              </div>
              <div>
                <dt className="text-[11px] text-[#6E7775]">Prompt runs / month</dt>
                <dd className="text-xs font-semibold text-[#1E2426] mt-0.5">{orgData.promptRunsLimit.toLocaleString()}</dd>
              </div>
              <div>
                <dt className="text-[11px] text-[#6E7775]">Max brands</dt>
                <dd className="text-xs font-semibold text-[#1E2426] mt-0.5">{orgData.brandsLimit}</dd>
              </div>
              <div>
                <dt className="text-[11px] text-[#6E7775]">Max seats</dt>
                <dd className="text-xs font-semibold text-[#1E2426] mt-0.5">{orgData.seatsLimit}</dd>
              </div>
            </dl>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-[#C0392B]">Danger zone</CardTitle>
          <CardDescription>Irreversible workspace actions</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-[#1E2426]">Delete workspace</p>
              <p className="text-[11px] text-[#6E7775] mt-0.5">
                Permanently delete this workspace and all its data. This cannot be undone.
              </p>
            </div>
            <Button variant="destructive" size="sm" disabled>
              Delete workspace
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
