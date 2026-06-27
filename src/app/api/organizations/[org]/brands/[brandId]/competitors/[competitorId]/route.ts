import { NextRequest, NextResponse } from "next/server";
import { db, competitors } from "@/lib/db";
import { requireBrandAccess } from "@/lib/auth";
import { eq, and } from "drizzle-orm";

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ org: string; brandId: string; competitorId: string }> }
) {
  const { org, brandId, competitorId } = await params;
  try {
    const { brand } = await requireBrandAccess(org, brandId, "member");
    await db.delete(competitors).where(
      and(eq(competitors.id, competitorId), eq(competitors.brandId, brand.id))
    );
    return NextResponse.json({ success: true });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 403 });
  }
}
