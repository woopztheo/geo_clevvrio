import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { recommendations } from "@/lib/db/schema";
import { requireBrandAccess, AuthError } from "@/lib/auth";
import { eq, and } from "drizzle-orm";

const patchSchema = z.object({
  status: z.enum(["pending", "in_progress", "done", "dismissed"]).optional(),
  ownerUserId: z.string().uuid().optional(),
});

interface RouteContext {
  params: Promise<{ org: string; brandId: string; recId: string }>;
}

export async function PATCH(request: Request, { params }: RouteContext) {
  try {
    const { org, brandId, recId } = await params;
    await requireBrandAccess(org, brandId, "member");

    const body = await request.json();
    const data = patchSchema.parse(body);

    await db.update(recommendations)
      .set({ ...data, updatedAt: new Date() })
      .where(and(
        eq(recommendations.id, recId),
        eq(recommendations.brandId, brandId)
      ));

    return NextResponse.json({ success: true });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: { message: err.message } }, { status: err.status });
    }
    if (err instanceof z.ZodError) {
      return NextResponse.json({ error: { message: err.issues[0]?.message ?? "Validation error" } }, { status: 400 });
    }
    return NextResponse.json({ error: { message: "Internal server error" } }, { status: 500 });
  }
}
