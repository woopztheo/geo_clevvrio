"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart2, Building2, CreditCard, Globe, LayoutDashboard,
  Settings, Users, Zap, TrendingUp, MessageSquare, Search,
  Map, LineChart, Database, ExternalLink, Target,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface SidebarProps {
  org: string;
  brandId?: string;
}

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  exact?: boolean;
}

function NavLink({ item, isActive }: { item: NavItem; isActive: boolean }) {
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      className={cn(
        "flex items-center gap-2.5 px-3 py-2 text-xs rounded transition-colors",
        isActive
          ? "bg-[#1E2426] text-white"
          : "text-[#6E7775] hover:text-[#1E2426] hover:bg-[#E8E4DF]"
      )}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" />
      {item.label}
    </Link>
  );
}

export function Sidebar({ org, brandId }: SidebarProps) {
  const pathname = usePathname();

  const orgNav: NavItem[] = [
    { label: "Dashboard", href: `/app/${org}/dashboard`, icon: LayoutDashboard },
    { label: "Brands", href: `/app/${org}/brands`, icon: Building2 },
  ];

  const brandNav: NavItem[] = brandId
    ? [
        { label: "Overview",           href: `/app/${org}/brands/${brandId}`,              icon: BarChart2,    exact: true },
        { label: "Prompts",            href: `/app/${org}/brands/${brandId}/prompts`,       icon: MessageSquare },
        { label: "Competitors",        href: `/app/${org}/brands/${brandId}/competitors`,   icon: TrendingUp   },
        { label: "Sources",            href: `/app/${org}/brands/${brandId}/sources`,       icon: Globe        },
        { label: "URLs",               href: `/app/${org}/brands/${brandId}/urls`,          icon: ExternalLink },
        { label: "Google AI Overview", href: `/app/${org}/brands/${brandId}/google-aio`,   icon: Search       },
        { label: "Models",             href: `/app/${org}/brands/${brandId}/models`,        icon: Database     },
        { label: "Locations",          href: `/app/${org}/brands/${brandId}/locations`,     icon: Map          },
        { label: "Trends",             href: `/app/${org}/brands/${brandId}/trends`,        icon: LineChart    },
        { label: "Gaps / Opportunities",href: `/app/${org}/brands/${brandId}/gaps`,         icon: Target       },
        { label: "Runs / Evidence",    href: `/app/${org}/brands/${brandId}/runs`,          icon: Zap          },
      ]
    : [];

  const settingsNav: NavItem[] = [
    { label: "Members",  href: `/app/${org}/members`,  icon: Users     },
    { label: "Settings", href: `/app/${org}/settings`, icon: Settings  },
    { label: "Billing",  href: `/app/${org}/billing`,  icon: CreditCard },
  ];

  function isActive(item: NavItem): boolean {
    if (item.exact) return pathname === item.href;
    return pathname.startsWith(item.href);
  }

  return (
    <aside className="flex flex-col w-56 shrink-0 border-r border-[#D8D3CD] bg-[#EFEBE6] h-full overflow-y-auto">
      <div className="flex items-center h-12 px-4 border-b border-[#D8D3CD] shrink-0">
        <Link href={`/app/${org}/dashboard`} className="font-semibold text-sm text-[#1E2426] tracking-tight">
          clevvr.io
        </Link>
      </div>

      <nav className="flex flex-col flex-1 p-3 gap-4">
        <div className="flex flex-col gap-0.5">
          {orgNav.map((item) => (
            <NavLink key={item.href} item={item} isActive={isActive(item)} />
          ))}
        </div>

        {brandNav.length > 0 && (
          <div className="flex flex-col gap-0.5">
            <p className="px-3 pb-1 text-[10px] font-semibold text-[#6E7775] uppercase tracking-widest">
              Analytics
            </p>
            {brandNav.map((item) => (
              <NavLink key={item.href} item={item} isActive={isActive(item)} />
            ))}
          </div>
        )}

        <div className="flex flex-col gap-0.5 mt-auto">
          <p className="px-3 pb-1 text-[10px] font-semibold text-[#6E7775] uppercase tracking-widest">
            Workspace
          </p>
          {settingsNav.map((item) => (
            <NavLink key={item.href} item={item} isActive={isActive(item)} />
          ))}
        </div>
      </nav>
    </aside>
  );
}
