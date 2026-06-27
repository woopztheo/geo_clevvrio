import { NextRequest, NextResponse } from "next/server";
import { db, organizationMembers, users } from "@/lib/db";
import { requireOrgAccess } from "@/lib/auth";
import { eq } from "drizzle-orm";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ org: string }> }
) {
  const { org } = await params;
  try {
    const { org: orgRow } = await requireOrgAccess(org, "viewer");
    const members = await db.query.organizationMembers.findMany({
      where: eq(organizationMembers.organizationId, orgRow.id),
      with: { user: true },
      orderBy: (t, { asc }) => asc(t.createdAt),
    });
    return NextResponse.json({ data: members });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 403 });
  }
}
