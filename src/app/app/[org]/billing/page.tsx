"use client";

import * as React from "react";
import { useParams } from "next/navigation";
import { Loader2, ExternalLink, CheckCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

const PLAN_DETAILS: Record<string, { label: string; price: string; color: string }> = {
  starter: { label: "Starter", price: "$49/mo", color: "muted" },
  growth: { label: "Growth", price: "$149/mo", color: "info" },
  agency: { label: "Agency", price: "$499/mo", color: "warning" },
  enterprise: { label: "Enterprise", price: "Custom", color: "success" },
};

const PLAN_FEATURES: Record<string, string[]> = {
  starter: ["1 brand", "500 prompt runs/mo", "3 AI providers", "Weekly reports"],
  growth: ["5 brands", "5,000 prompt runs/mo", "All AI providers", "Daily reports", "Competitor tracking"],
  agency: ["Unlimited brands", "25,000 prompt runs/mo", "All AI providers", "White-label reports", "Priority support"],
  enterprise: ["Custom limits", "Dedicated infrastructure", "SLA guarantee", "Custom AI providers", "SSO/SAML"],
};

export default function BillingPage() {
  const params = useParams();
  const org = params.org as string;

  const [orgData, setOrgData] = React.useState<{ plan: string; billingCustomerId: string | null } | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [portalLoading, setPortalLoading] = React.useState(false);

  React.useEffect(() => {
    fetch(`/api/organizations/${org}/settings`)
      .then((r) => r.json())
      .then((j) => { setOrgData(j.data); setLoading(false); });
  }, [org]);

  async function openBillingPortal() {
    setPortalLoading(true);
    try {
      const res = await fetch("/api/billing/portal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ org }),
      });
      const json = await res.json();
      if (json.url) window.location.href = json.url;
    } finally {
      setPortalLoading(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-xs text-[#6E7775] py-8">
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
        Loading billing…
      </div>
    );
  }

  const plan = orgData?.plan ?? "starter";
  const planDetails = PLAN_DETAILS[plan] ?? PLAN_DETAILS.starter;
  const features = PLAN_FEATURES[plan] ?? [];
  const hasBilling = !!orgData?.billingCustomerId;

  return (
    <div className="flex flex-col gap-6 max-w-2xl">
      <div>
        <h1 className="text-lg font-semibold text-[#1E2426]">Billing</h1>
        <p className="text-xs text-[#6E7775] mt-0.5">Manage your subscription and invoices</p>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-start justify-between">
            <div>
              <CardTitle>Current plan</CardTitle>
              <CardDescription>Your active subscription</CardDescription>
            </div>
            <Badge variant={planDetails.color as any} className="text-xs">
              {planDetails.label}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex items-baseline gap-1">
            <span className="text-2xl font-bold text-[#1E2426]">{planDetails.price}</span>
            {planDetails.price !== "Custom" && (
              <span className="text-xs text-[#6E7775]">billed monthly</span>
            )}
          </div>

          <ul className="flex flex-col gap-2">
            {features.map((f) => (
              <li key={f} className="flex items-center gap-2 text-xs text-[#1E2426]">
                <CheckCircle className="h-3.5 w-3.5 text-[#1A7F5A] shrink-0" />
                {f}
              </li>
            ))}
          </ul>

          <div className="border-t border-[#F5F2EE] pt-4 flex flex-col gap-3">
            {hasBilling ? (
              <Button
                onClick={openBillingPortal}
                disabled={portalLoading}
                size="sm"
                className="w-fit"
              >
                {portalLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ExternalLink className="h-3.5 w-3.5" />}
                Manage subscription
              </Button>
            ) : (
              <div className="flex flex-col gap-2">
                <p className="text-xs text-[#6E7775]">
                  You're on the free tier. Upgrade to unlock more prompt runs, brands, and features.
                </p>
                <Button size="sm" className="w-fit" onClick={() => window.open("/pricing", "_blank")}>
                  View plans
                  <ExternalLink className="h-3.5 w-3.5" />
                </Button>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Invoices</CardTitle>
          <CardDescription>Download past invoices from the billing portal</CardDescription>
        </CardHeader>
        <CardContent>
          {hasBilling ? (
            <Button variant="outline" size="sm" onClick={openBillingPortal} disabled={portalLoading}>
              {portalLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
              Open billing portal
            </Button>
          ) : (
            <p className="text-xs text-[#6E7775]">No invoices yet. Subscribe to a paid plan to receive invoices.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
