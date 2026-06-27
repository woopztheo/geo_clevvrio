import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createBillingPortalSession } from "@/lib/stripe";
import { requireOrgAccess } from "@/lib/auth";

const bodySchema = z.object({
  org: z.string(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = bodySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }
    const { org } = parsed.data;
    const { org: orgRow } = await requireOrgAccess(org, "owner");

    if (!orgRow.billingCustomerId) {
      return NextResponse.json({ error: "No billing account found. Please contact support." }, { status: 400 });
    }

    const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
    const url = await createBillingPortalSession(
      orgRow.billingCustomerId,
      `${appUrl}/app/${org}/billing`
    );

    return NextResponse.json({ url });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
