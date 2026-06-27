import { NextRequest, NextResponse } from "next/server";
import { db, products } from "@/lib/db";
import { requireBrandAccess } from "@/lib/auth";
import { eq, and } from "drizzle-orm";

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ org: string; brandId: string; productId: string }> }
) {
  const { org, brandId, productId } = await params;
  try {
    const { brand } = await requireBrandAccess(org, brandId, "member");
    await db.delete(products).where(
      and(eq(products.id, productId), eq(products.brandId, brand.id))
    );
    return NextResponse.json({ success: true });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 403 });
  }
}
