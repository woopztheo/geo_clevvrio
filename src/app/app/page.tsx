import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { db } from "@/lib/db";
import { organizationMembers, users, organizations } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export default async function AppRootPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  // Find the user's first organization
  const dbUser = await db.query.users.findFirst({
    where: eq(users.supabaseUserId, user.id),
    with: {
      memberships: {
        with: { organization: true },
        limit: 1,
      },
    },
  });

  if (!dbUser || dbUser.memberships.length === 0) {
    redirect("/app/onboarding");
  }

  const firstOrg = dbUser.memberships[0].organization;
  redirect(`/app/${firstOrg.slug}/dashboard`);
}
