import { createClient } from "@/lib/supabase/server";
import { db } from "@/lib/db";
import { users, organizationMembers, organizations } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";
import type { UserRole } from "@/types";

export class AuthError extends Error {
  constructor(
    message: string,
    public readonly status: number = 401
  ) {
    super(message);
    this.name = "AuthError";
  }
}

export async function getAuthUser() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();

  if (error || !user) {
    throw new AuthError("Unauthorized", 401);
  }

  // Upsert on first login — creates the DB user record if it doesn't exist yet
  const name =
    (user.user_metadata?.full_name as string | undefined) ??
    (user.user_metadata?.name as string | undefined) ??
    user.email?.split("@")[0] ??
    "User";

  const [dbUser] = await db
    .insert(users)
    .values({ supabaseUserId: user.id, email: user.email!, name })
    .onConflictDoUpdate({
      target: users.supabaseUserId,
      set: { email: user.email! },
    })
    .returning();

  return dbUser;
}

export async function requireOrgAccess(
  orgSlug: string,
  minRole: UserRole = "viewer"
) {
  const user = await getAuthUser();

  const org = await db.query.organizations.findFirst({
    where: eq(organizations.slug, orgSlug),
  });

  if (!org) {
    throw new AuthError("Organization not found", 404);
  }

  const membership = await db.query.organizationMembers.findFirst({
    where: and(
      eq(organizationMembers.organizationId, org.id),
      eq(organizationMembers.userId, user.id)
    ),
  });

  if (!membership) {
    throw new AuthError("Forbidden", 403);
  }

  const ROLE_LEVELS: Record<UserRole, number> = {
    owner: 4,
    admin: 3,
    member: 2,
    viewer: 1,
  };

  if (ROLE_LEVELS[membership.role] < ROLE_LEVELS[minRole]) {
    throw new AuthError("Insufficient permissions", 403);
  }

  return { user, org, membership };
}

export async function requireBrandAccess(orgSlug: string, brandId: string, minRole: UserRole = "viewer") {
  const { user, org, membership } = await requireOrgAccess(orgSlug, minRole);

  const { brands } = await import("@/lib/db/schema");

  const brand = await db.query.brands.findFirst({
    where: and(
      eq(brands.id, brandId),
      eq(brands.organizationId, org.id)
    ),
  });

  if (!brand) {
    throw new AuthError("Brand not found or access denied", 404);
  }

  return { user, org, membership, brand };
}
