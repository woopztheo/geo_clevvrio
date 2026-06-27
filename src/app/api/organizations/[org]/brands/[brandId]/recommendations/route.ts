import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { recommendations } from "@/lib/db/schema";
import { requireBrandAccess, AuthError } from "@/lib/auth";
import { eq, desc } from "drizzle-orm";

interface RouteContext {
  params: Promise<{ org: string; brandId: string }>;
}

export async function GET(_req: Request, { params }: RouteContext) {
  try {
    const { org, brandId } = await params;
    await requireBrandAccess(org, brandId);

    const data = await db.query.recommendations.findMany({
      where: eq(recommendations.brandId, brandId),
      orderBy: [desc(recommendations.createdAt)],
    });

    return NextResponse.json({ data });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: { message: err.message } }, { status: err.status });
    }
    return NextResponse.json({ error: { message: "Internal server error" } }, { status: 500 });
  }
}
