import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db, reports, organizations } from "@/lib/db";
import { requireBrandAccess } from "@/lib/auth";
import { eq } from "drizzle-orm";

const createReportSchema = z.object({
  frequency: z.enum(["daily", "weekly", "monthly"]),
  recipientsJson: z.array(z.string().email()).min(1),
});

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ org: string; brandId: string }> }
) {
  const { org, brandId } = await params;
  try {
    const { brand } = await requireBrandAccess(org, brandId, "viewer");
    const rows = await db.query.reports.findMany({
      where: eq(reports.brandId, brand.id),
      orderBy: (t, { desc }) => desc(t.createdAt),
    });
    return NextResponse.json({ data: rows });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 403 });
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ org: string; brandId: string }> }
) {
  const { org, brandId } = await params;
  try {
    const { brand, org: orgRow } = await requireBrandAccess(org, brandId, "admin");
    const body = await req.json();
    const parsed = createReportSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Validation error" }, { status: 400 });
    }
    const { frequency, recipientsJson } = parsed.data;

    const nextSendAt = new Date();
    if (frequency === "daily") nextSendAt.setDate(nextSendAt.getDate() + 1);
    else if (frequency === "weekly") nextSendAt.setDate(nextSendAt.getDate() + 7);
    else nextSendAt.setMonth(nextSendAt.getMonth() + 1);

    const [row] = await db.insert(reports).values({
      organizationId: orgRow.id,
      brandId: brand.id,
      frequency,
      recipientsJson,
      nextSendAt,
    }).returning();

    return NextResponse.json({ data: row }, { status: 201 });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 403 });
  }
}
