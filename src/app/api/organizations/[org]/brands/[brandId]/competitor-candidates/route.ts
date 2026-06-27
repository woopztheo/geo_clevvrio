import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { competitorCandidates, competitors } from "@/lib/db/schema";
import { requireBrandAccess, AuthError } from "@/lib/auth";
import { eq, and, desc } from "drizzle-orm";

interface RouteContext {
  params: Promise<{ org: string; brandId: string }>;
}

export async function GET(_req: Request, { params }: RouteContext) {
  try {
    const { org, brandId } = await params;
    await requireBrandAccess(org, brandId);

    const candidates = await db.select().from(competitorCandidates)
      .where(eq(competitorCandidates.brandId, brandId))
      .orderBy(desc(competitorCandidates.appearanceCount));

    return NextResponse.json({ data: candidates });
  } catch (err) {
    if (err instanceof AuthError) return NextResponse.json({ error: { message: err.message } }, { status: err.status });
    return NextResponse.json({ error: { message: "Internal server error" } }, { status: 500 });
  }
}

export async function PATCH(req: Request, { params }: RouteContext) {
  try {
    const { org, brandId } = await params;
    await requireBrandAccess(org, brandId, "member");

    const { candidateId, action } = await req.json() as { candidateId: string; action: "approve" | "reject" };
    if (!candidateId || !["approve", "reject"].includes(action)) {
      return NextResponse.json({ error: { message: "Invalid request" } }, { status: 400 });
    }

    const [candidate] = await db.select().from(competitorCandidates)
      .where(and(eq(competitorCandidates.id, candidateId), eq(competitorCandidates.brandId, brandId)))
      .limit(1);

    if (!candidate) {
      return NextResponse.json({ error: { message: "Candidate not found" } }, { status: 404 });
    }

    await db.update(competitorCandidates)
      .set({ status: action === "approve" ? "approved" : "rejected", updatedAt: new Date() })
      .where(eq(competitorCandidates.id, candidateId));

    if (action === "approve") {
      await db.insert(competitors).values({
        brandId,
        name: candidate.name,
        websiteUrl: candidate.domain ? `https://${candidate.domain}` : undefined,
        active: true,
      }).onConflictDoNothing();
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    if (err instanceof AuthError) return NextResponse.json({ error: { message: err.message } }, { status: err.status });
    return NextResponse.json({ error: { message: "Internal server error" } }, { status: 500 });
  }
}
