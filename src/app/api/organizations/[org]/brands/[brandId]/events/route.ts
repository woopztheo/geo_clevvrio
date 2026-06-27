import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { visibilityEvents } from "@/lib/db/schema";
import { requireBrandAccess, AuthError } from "@/lib/auth";
import { eq, desc } from "drizzle-orm";

interface RouteContext {
  params: Promise<{ org: string; brandId: string }>;
}

export async function GET(_req: Request, { params }: RouteContext) {
  try {
    const { org, brandId } = await params;
    await requireBrandAccess(org, brandId);

    const events = await db.query.visibilityEvents.findMany({
      where: eq(visibilityEvents.brandId, brandId),
      orderBy: [desc(visibilityEvents.createdAt)],
      limit: 50,
    });

    return NextResponse.json({ data: events });
  } catch (err) {
    if (err instanceof AuthError) return NextResponse.json({ error: { message: err.message } }, { status: err.status });
    return NextResponse.json({ error: { message: "Internal server error" } }, { status: 500 });
  }
}
