"use client";

import * as React from "react";
import { useParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Plus, Loader2, Mail, Calendar } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";

interface Report {
  id: string;
  frequency: string;
  recipientsJson: string[];
  active: boolean;
  lastSentAt: string | null;
  nextSendAt: string | null;
  createdAt: string;
}

const addSchema = z.object({
  frequency: z.enum(["daily", "weekly", "monthly"]),
  recipientsRaw: z.string().min(1, "Enter at least one email address"),
});

type AddForm = z.infer<typeof addSchema>;

export default function ReportsPage() {
  const params = useParams();
  const org = params.org as string;
  const brandId = params.brandId as string;

  const [reports, setReports] = React.useState<Report[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [open, setOpen] = React.useState(false);
  const [serverError, setServerError] = React.useState<string | null>(null);

  const form = useForm<AddForm>({
    resolver: zodResolver(addSchema),
    defaultValues: { frequency: "weekly", recipientsRaw: "" },
  });

  async function fetch_() {
    const res = await fetch(`/api/organizations/${org}/brands/${brandId}/reports`);
    const json = await res.json();
    setReports(json.data ?? []);
    setLoading(false);
  }

  React.useEffect(() => { fetch_(); }, [brandId]);

  async function onAdd(data: AddForm) {
    setServerError(null);
    const emails = data.recipientsRaw
      .split(/[\s,;]+/)
      .map((e) => e.trim())
      .filter(Boolean);

    const res = await fetch(`/api/organizations/${org}/brands/${brandId}/reports`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ frequency: data.frequency, recipientsJson: emails }),
    });

    const json = await res.json();
    if (!res.ok) { setServerError(json.error); return; }
    setOpen(false);
    form.reset();
    fetch_();
  }

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-xs text-[#6E7775] py-8">
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
        Loading reports…
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 max-w-3xl">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-lg font-semibold text-[#1E2426]">Email reports</h1>
          <p className="text-xs text-[#6E7775] mt-0.5">
            Scheduled AI Visibility reports delivered to your inbox
          </p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button size="sm">
              <Plus className="h-3.5 w-3.5" />
              Create report
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create email report</DialogTitle>
            </DialogHeader>
            <form onSubmit={form.handleSubmit(onAdd)} className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <Label>Frequency</Label>
                <select
                  {...form.register("frequency")}
                  className="h-9 w-full border border-[#D8D3CD] bg-white px-3 text-xs font-mono text-[#1E2426] rounded focus:outline-none focus:border-[#1E2426]"
                >
                  <option value="daily">Daily</option>
                  <option value="weekly">Weekly</option>
                  <option value="monthly">Monthly</option>
                </select>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>Recipients</Label>
                <Input
                  placeholder="alice@company.com, bob@company.com"
                  {...form.register("recipientsRaw")}
                />
                <p className="text-[10px] text-[#6E7775]">Separate multiple emails with commas or spaces</p>
                {form.formState.errors.recipientsRaw && (
                  <p className="text-xs text-[#C0392B]">{form.formState.errors.recipientsRaw.message}</p>
                )}
              </div>
              {serverError && (
                <p className="text-xs text-[#C0392B] bg-[#F8D7DA] px-3 py-2 rounded">{serverError}</p>
              )}
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
                <Button type="submit" disabled={form.formState.isSubmitting}>
                  {form.formState.isSubmitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Create"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {reports.length === 0 ? (
        <div className="border border-dashed border-[#D8D3CD] rounded p-12 text-center">
          <Mail className="h-8 w-8 text-[#D8D3CD] mx-auto mb-3" />
          <p className="text-sm font-medium text-[#1E2426]">No reports configured</p>
          <p className="text-xs text-[#6E7775] mt-1 mb-4">
            Schedule AI Visibility reports to be delivered automatically to your team.
          </p>
          <Button size="sm" onClick={() => setOpen(true)}>
            <Plus className="h-3.5 w-3.5" />
            Create first report
          </Button>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {reports.map((report) => (
            <div
              key={report.id}
              className="bg-white border border-[#D8D3CD] rounded p-4 flex items-start justify-between gap-4 hover:border-[#1E2426] transition-colors"
            >
              <div className="flex flex-col gap-2">
                <div className="flex items-center gap-2">
                  <Badge variant={report.active ? "success" : "muted"} className="text-[10px]">
                    {report.active ? "Active" : "Paused"}
                  </Badge>
                  <div className="flex items-center gap-1 text-xs text-[#1E2426]">
                    <Calendar className="h-3 w-3" />
                    <span className="capitalize">{report.frequency}</span>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1">
                  {report.recipientsJson.map((email) => (
                    <span
                      key={email}
                      className="text-[10px] bg-[#F5F2EE] text-[#6E7775] rounded px-2 py-0.5 flex items-center gap-1"
                    >
                      <Mail className="h-2.5 w-2.5" />
                      {email}
                    </span>
                  ))}
                </div>
                <div className="flex items-center gap-4 text-[11px] text-[#6E7775]">
                  {report.lastSentAt && (
                    <span>Last sent: {new Date(report.lastSentAt).toLocaleDateString()}</span>
                  )}
                  {report.nextSendAt && (
                    <span>Next: {new Date(report.nextSendAt).toLocaleDateString()}</span>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
