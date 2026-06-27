import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { brands, brandProfiles } from "@/lib/db/schema";
import { requireOrgAccess, AuthError } from "@/lib/auth";

const createBrandSchema = z.object({
  brandName: z.string().min(1).max(255),
  websiteUrl: z.string().url(),
  primaryCategory: z.string().min(1).max(255),
  description: z.string().optional(),
});

interface RouteContext {
  params: Promise<{ org: string }>;
}

export async function GET(_req: Request, { params }: RouteContext) {
  try {
    const { org } = await params;
    const { org: organization } = await requireOrgAccess(org);

    const orgBrands = await db.query.brands.findMany({
      where: (b, { eq }) => eq(b.organizationId, organization.id),
      with: { profile: true },
    });

    return NextResponse.json({ data: orgBrands });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: { message: err.message } }, { status: err.status });
    }
    return NextResponse.json({ error: { message: "Internal server error" } }, { status: 500 });
  }
}

export async function POST(request: Request, { params }: RouteContext) {
  try {
    const { org } = await params;
    const { org: organization } = await requireOrgAccess(org, "member");

    const body = await request.json();
    const data = createBrandSchema.parse(body);

    const [brand] = await db.insert(brands).values({
      organizationId: organization.id,
      name: data.brandName,
      websiteUrl: data.websiteUrl,
      primaryCategory: data.primaryCategory,
      description: data.description,
      defaultLanguage: "en",
    }).returning();

    // Create empty brand profile, trigger crawl via job
    await db.insert(brandProfiles).values({
      brandId: brand.id,
      crawlStatus: "pending",
    });

    // TODO: trigger crawl job via Inngest
    // await inngest.send({ name: "brand/crawl", data: { brandId: brand.id } });

    return NextResponse.json({ data: brand }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: { message: err.message } }, { status: err.status });
    }
    if (err instanceof z.ZodError) {
      return NextResponse.json({ error: { message: err.issues[0]?.message ?? "Validation error" } }, { status: 400 });
    }
    console.error("[POST /api/organizations/[org]/brands]", err);
    return NextResponse.json({ error: { message: "Internal server error" } }, { status: 500 });
  }
}
