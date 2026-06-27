import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { prompts } from "@/lib/db/schema";
import { requireBrandAccess, AuthError } from "@/lib/auth";
import { eq, and } from "drizzle-orm";

interface RouteContext {
  params: Promise<{ org: string; brandId: string; promptId: string }>;
}

export async function DELETE(_req: Request, { params }: RouteContext) {
  try {
    const { org, brandId, promptId } = await params;
    await requireBrandAccess(org, brandId, "member");

    await db.delete(prompts).where(
      and(eq(prompts.id, promptId), eq(prompts.brandId, brandId))
    );

    return NextResponse.json({ success: true });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: { message: err.message } }, { status: err.status });
    }
    return NextResponse.json({ error: { message: "Internal server error" } }, { status: 500 });
  }
}
