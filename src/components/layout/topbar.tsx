"use client";

import * as React from "react";
import Link from "next/link";
import { Bell, ChevronDown, LogOut, Settings, User } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { getInitials } from "@/lib/utils";

interface TopbarProps {
  user?: {
    name: string;
    email: string;
    avatarUrl?: string;
  };
  org?: string;
  breadcrumbs?: { label: string; href?: string }[];
}

export function Topbar({ user, org, breadcrumbs = [] }: TopbarProps) {
  return (
    <header className="flex items-center h-12 px-4 border-b border-[#D8D3CD] bg-white shrink-0">
      {/* Breadcrumbs */}
      <div className="flex items-center gap-1.5 text-xs text-[#6E7775] flex-1 min-w-0">
        {breadcrumbs.map((crumb, i) => (
          <React.Fragment key={i}>
            {i > 0 && <span className="text-[#D8D3CD]">/</span>}
            {crumb.href ? (
              <Link
                href={crumb.href}
                className="hover:text-[#1E2426] transition-colors truncate"
              >
                {crumb.label}
              </Link>
            ) : (
              <span className="text-[#1E2426] font-medium truncate">{crumb.label}</span>
            )}
          </React.Fragment>
        ))}
      </div>

      {/* Right side */}
      <div className="flex items-center gap-2 shrink-0">
        <Button variant="ghost" size="icon-sm" className="text-[#6E7775]">
          <Bell className="h-3.5 w-3.5" />
        </Button>

        {user && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="flex items-center gap-2 rounded px-2 py-1 hover:bg-[#F5F2EE] transition-colors outline-none">
                <Avatar className="h-6 w-6">
                  <AvatarImage src={user.avatarUrl} />
                  <AvatarFallback className="text-[10px]">
                    {getInitials(user.name)}
                  </AvatarFallback>
                </Avatar>
                <span className="text-xs text-[#1E2426] hidden sm:block">{user.name}</span>
                <ChevronDown className="h-3 w-3 text-[#6E7775]" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuLabel className="font-normal">
                <p className="text-xs font-medium text-[#1E2426]">{user.name}</p>
                <p className="text-xs text-[#6E7775] truncate">{user.email}</p>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <Link href={org ? `/app/${org}/settings` : "/app"} className="cursor-pointer">
                  <Settings className="h-3.5 w-3.5" />
                  Settings
                </Link>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <Link href="/api/auth/signout" className="cursor-pointer text-[#C0392B] focus:text-[#C0392B]">
                  <LogOut className="h-3.5 w-3.5" />
                  Sign out
                </Link>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
    </header>
  );
}
