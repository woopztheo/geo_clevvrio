import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { db } from "@/lib/db";
import { users, organizations, organizationMembers } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";
import { Sidebar } from "@/components/layout/sidebar";
import { Topbar } from "@/components/layout/topbar";

interface OrgLayoutProps {
  children: React.ReactNode;
  params: Promise<{ org: string }>;
}

export default async function OrgLayout({ children, params }: OrgLayoutProps) {
  const { org } = await params;
  const supabase = await createClient();
  const { data: { user: supabaseUser } } = await supabase.auth.getUser();

  if (!supabaseUser) redirect("/login");

  // Load DB user and verify org membership
  const dbUser = await db.query.users.findFirst({
    where: eq(users.supabaseUserId, supabaseUser.id),
  });

  if (!dbUser) redirect("/app/onboarding");

  const organization = await db.query.organizations.findFirst({
    where: eq(organizations.slug, org),
  });

  if (!organization) redirect("/app");

  const membership = await db.query.organizationMembers.findFirst({
    where: and(
      eq(organizationMembers.organizationId, organization.id),
      eq(organizationMembers.userId, dbUser.id)
    ),
  });

  if (!membership) redirect("/app");

  return (
    <div className="flex h-dvh overflow-hidden">
      <Sidebar org={org} />
      <div className="flex flex-col flex-1 min-w-0">
        <Topbar
          user={{ name: dbUser.name, email: dbUser.email, avatarUrl: dbUser.avatarUrl ?? undefined }}
          org={org}
        />
        <main className="flex-1 overflow-y-auto p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
