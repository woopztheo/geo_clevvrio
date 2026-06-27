import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db, organizationMembers } from "@/lib/db";
import { requireOrgAccess } from "@/lib/auth";
import { eq, and } from "drizzle-orm";

const patchSchema = z.object({
  role: z.enum(["admin", "member", "viewer"]),
});

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ org: string; memberId: string }> }
) {
  const { org, memberId } = await params;
  try {
    const { org: orgRow } = await requireOrgAccess(org, "admin");
    const body = await req.json();
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Validation error" }, { status: 400 });
    }
    await db.update(organizationMembers)
      .set({ role: parsed.data.role })
      .where(and(eq(organizationMembers.id, memberId), eq(organizationMembers.organizationId, orgRow.id)));
    return NextResponse.json({ success: true });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 403 });
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ org: string; memberId: string }> }
) {
  const { org, memberId } = await params;
  try {
    const { org: orgRow, user } = await requireOrgAccess(org, "admin");

    // Prevent self-removal
    const member = await db.query.organizationMembers.findFirst({
      where: and(eq(organizationMembers.id, memberId), eq(organizationMembers.organizationId, orgRow.id)),
    });
    if (member?.userId === user.id) {
      return NextResponse.json({ error: "Cannot remove yourself" }, { status: 400 });
    }

    await db.delete(organizationMembers).where(
      and(eq(organizationMembers.id, memberId), eq(organizationMembers.organizationId, orgRow.id))
    );
    return NextResponse.json({ success: true });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 403 });
  }
}
