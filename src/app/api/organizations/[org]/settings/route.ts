import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db, organizations } from "@/lib/db";
import { requireOrgAccess } from "@/lib/auth";
import { eq } from "drizzle-orm";

const patchSchema = z.object({
  name: z.string().min(1).max(255),
});

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ org: string }> }
) {
  const { org } = await params;
  try {
    const { org: orgRow } = await requireOrgAccess(org, "viewer");
    return NextResponse.json({ data: orgRow });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 403 });
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ org: string }> }
) {
  const { org } = await params;
  try {
    const { org: orgRow } = await requireOrgAccess(org, "admin");
    const body = await req.json();
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Validation error" }, { status: 400 });
    }
    const [updated] = await db.update(organizations)
      .set({ name: parsed.data.name, updatedAt: new Date() })
      .where(eq(organizations.id, orgRow.id))
      .returning();
    return NextResponse.json({ data: updated });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 403 });
  }
}
