import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { db } from "@/lib/db";
import { brands, organizations, users } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Plus, ArrowRight, Globe } from "lucide-react";

interface PageProps {
  params: Promise<{ org: string }>;
}

export default async function BrandsPage({ params }: PageProps) {
  const { org } = await params;

  const supabase = await createClient();
  const { data: { user: su } } = await supabase.auth.getUser();
  if (!su) redirect("/login");

  const organization = await db.query.organizations.findFirst({
    where: eq(organizations.slug, org),
    with: {
      brands: {
        with: { profile: true, competitors: true, prompts: true },
      },
    },
  });

  if (!organization) redirect("/app");

  return (
    <div className="flex flex-col gap-6 max-w-4xl">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-lg font-semibold text-[#1E2426]">Brands</h1>
          <p className="text-xs text-[#6E7775] mt-0.5">
            {organization.brands.length} brand{organization.brands.length !== 1 ? "s" : ""} tracked
          </p>
        </div>
        <Button asChild size="sm">
          <Link href={`/app/${org}/brands/new`}>
            <Plus className="h-3.5 w-3.5" />
            Add brand
          </Link>
        </Button>
      </div>

      {organization.brands.length === 0 ? (
        <div className="border border-dashed border-[#D8D3CD] rounded p-12 text-center flex flex-col items-center gap-4">
          <Globe className="h-8 w-8 text-[#D8D3CD]" />
          <div>
            <p className="text-sm font-medium text-[#1E2426]">No brands yet</p>
            <p className="text-xs text-[#6E7775] mt-1">Add your first brand to start tracking AI visibility.</p>
          </div>
          <Button asChild size="sm">
            <Link href={`/app/${org}/brands/new`}>
              <Plus className="h-3.5 w-3.5" />
              Add first brand
            </Link>
          </Button>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {organization.brands.map((brand) => (
            <Link
              key={brand.id}
              href={`/app/${org}/brands/${brand.id}`}
              className="bg-white border border-[#D8D3CD] rounded p-5 flex items-start justify-between hover:border-[#1E2426] transition-colors group"
            >
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-semibold text-[#1E2426]">{brand.name}</p>
                  {brand.profile?.crawlStatus === "done" ? (
                    <Badge variant="success">Profile ready</Badge>
                  ) : brand.profile?.crawlStatus === "running" ? (
                    <Badge variant="info">Crawling…</Badge>
                  ) : (
                    <Badge variant="muted">Pending</Badge>
                  )}
                </div>
                <p className="text-xs text-[#6E7775]">{brand.websiteUrl}</p>
                <div className="flex items-center gap-3 mt-1">
                  <span className="text-[10px] text-[#6E7775]">
                    {brand.competitors.length} competitors
                  </span>
                  <span className="text-[10px] text-[#D8D3CD]">·</span>
                  <span className="text-[10px] text-[#6E7775]">
                    {brand.prompts.length} prompts
                  </span>
                  {brand.primaryCategory && (
                    <>
                      <span className="text-[10px] text-[#D8D3CD]">·</span>
                      <Badge variant="muted" className="text-[10px]">{brand.primaryCategory}</Badge>
                    </>
                  )}
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-[#D8D3CD] group-hover:text-[#1E2426] transition-colors shrink-0 mt-1" />
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
