import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { organizations, organizationMembers, users, brands, aiProviders } from "@/lib/db/schema";
import { getAuthUser, AuthError } from "@/lib/auth";
import { slugify } from "@/lib/utils";
import { eq } from "drizzle-orm";

const createOrgSchema = z.object({
  name: z.string().min(2).max(255),
});

export async function POST(request: Request) {
  try {
    const user = await getAuthUser();
    const body = await request.json();
    const { name } = createOrgSchema.parse(body);

    const baseSlug = slugify(name);
    // Ensure unique slug
    let slug = baseSlug;
    let suffix = 0;
    while (true) {
      const existing = await db.query.organizations.findFirst({
        where: eq(organizations.slug, slug),
      });
      if (!existing) break;
      suffix += 1;
      slug = `${baseSlug}-${suffix}`;
    }

    const [org] = await db.insert(organizations).values({
      name,
      slug,
      plan: "starter",
    }).returning();

    // Add creator as owner
    await db.insert(organizationMembers).values({
      organizationId: org.id,
      userId: user.id,
      role: "owner",
    });

    // Seed default AI provider
    await db.insert(aiProviders).values({
      name: "Mock Provider",
      providerKey: "mock",
      active: true,
      defaultModel: "mock-v1",
    }).onConflictDoNothing();

    return NextResponse.json({ data: org }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: { message: err.message } }, { status: err.status });
    }
    if (err instanceof z.ZodError) {
      return NextResponse.json({ error: { message: err.issues[0]?.message ?? "Validation error" } }, { status: 400 });
    }
    console.error("[POST /api/organizations]", err);
    return NextResponse.json({ error: { message: "Internal server error" } }, { status: 500 });
  }
}
