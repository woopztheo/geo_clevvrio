import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db, products } from "@/lib/db";
import { requireBrandAccess } from "@/lib/auth";
import { eq } from "drizzle-orm";

const addProductSchema = z.object({
  name: z.string().min(1).max(255),
  url: z.string().url().optional().or(z.literal("")),
  description: z.string().optional(),
  category: z.string().optional(),
  priceRange: z.string().optional(),
  featuresJson: z.array(z.string()).optional(),
});

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ org: string; brandId: string }> }
) {
  const { org, brandId } = await params;
  try {
    const { brand } = await requireBrandAccess(org, brandId, "viewer");
    const rows = await db.query.products.findMany({
      where: eq(products.brandId, brand.id),
      orderBy: (t, { asc }) => asc(t.name),
    });
    return NextResponse.json({ data: rows });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 403 });
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ org: string; brandId: string }> }
) {
  const { org, brandId } = await params;
  try {
    const { brand } = await requireBrandAccess(org, brandId, "member");
    const body = await req.json();
    const parsed = addProductSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Validation error" }, { status: 400 });
    }
    const { name, url, description, category, priceRange, featuresJson } = parsed.data;
    const [row] = await db.insert(products).values({
      brandId: brand.id,
      name,
      url: url || undefined,
      description: description || undefined,
      category: category || undefined,
      priceRange: priceRange || undefined,
      featuresJson: featuresJson ?? [],
    }).returning();
    return NextResponse.json({ data: row }, { status: 201 });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 403 });
  }
}
