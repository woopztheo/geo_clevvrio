"use client";

import * as React from "react";
import { useParams } from "next/navigation";
import { Loader2, Trash2, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { getInitials } from "@/lib/utils";

const ROLES = ["admin", "member", "viewer"] as const;

const ROLE_LABELS: Record<string, string> = {
  owner: "Owner",
  admin: "Admin",
  member: "Member",
  viewer: "Viewer",
};

const ROLE_BADGE: Record<string, string> = {
  owner: "info",
  admin: "warning",
  member: "muted",
  viewer: "outline",
};

interface Member {
  id: string;
  role: string;
  createdAt: string;
  user: {
    id: string;
    name: string;
    email: string;
    avatarUrl: string | null;
  };
}

export default function MembersPage() {
  const params = useParams();
  const org = params.org as string;

  const [members, setMembers] = React.useState<Member[]>([]);
  const [loading, setLoading] = React.useState(true);

  async function fetch_() {
    const res = await fetch(`/api/organizations/${org}/members`);
    const json = await res.json();
    setMembers(json.data ?? []);
    setLoading(false);
  }

  React.useEffect(() => { fetch_(); }, [org]);

  async function changeRole(memberId: string, role: string) {
    await fetch(`/api/organizations/${org}/members/${memberId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role }),
    });
    fetch_();
  }

  async function removeMember(memberId: string) {
    const res = await fetch(`/api/organizations/${org}/members/${memberId}`, { method: "DELETE" });
    if (res.ok) fetch_();
  }

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-xs text-[#6E7775] py-8">
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
        Loading members…
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 max-w-3xl">
      <div>
        <h1 className="text-lg font-semibold text-[#1E2426]">Members</h1>
        <p className="text-xs text-[#6E7775] mt-0.5">
          {members.length} workspace member{members.length !== 1 ? "s" : ""}
        </p>
      </div>

      <div className="bg-white border border-[#D8D3CD] rounded divide-y divide-[#F5F2EE]">
        {members.map((m) => (
          <div key={m.id} className="flex items-center gap-3 px-4 py-3">
            <Avatar className="h-8 w-8 shrink-0">
              <AvatarFallback className="text-[10px] bg-[#F5F2EE] text-[#6E7775]">
                {getInitials(m.user.name)}
              </AvatarFallback>
            </Avatar>
            <div className="flex flex-col flex-1 min-w-0">
              <p className="text-xs font-medium text-[#1E2426] truncate">{m.user.name}</p>
              <p className="text-[11px] text-[#6E7775] truncate">{m.user.email}</p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {m.role === "owner" ? (
                <Badge variant={ROLE_BADGE[m.role] as any} className="text-[10px]">
                  {ROLE_LABELS[m.role]}
                </Badge>
              ) : (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" size="sm" className="gap-1 text-xs h-7">
                      {ROLE_LABELS[m.role]}
                      <ChevronDown className="h-3 w-3" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    {ROLES.map((role) => (
                      <DropdownMenuItem
                        key={role}
                        onClick={() => changeRole(m.id, role)}
                        className={m.role === role ? "font-medium" : ""}
                      >
                        {ROLE_LABELS[role]}
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
              {m.role !== "owner" && (
                <Button
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => removeMember(m.id)}
                  className="text-[#C0392B] hover:bg-[#F8D7DA]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              )}
            </div>
          </div>
        ))}
      </div>

      <div className="rounded border border-[#D8D3CD] bg-[#F5F2EE] p-4 text-xs text-[#6E7775]">
        <p className="font-medium text-[#1E2426] mb-1">Invite team members</p>
        <p>To invite new members, send them your organization invite link or have them sign up and contact your workspace owner.</p>
      </div>
    </div>
  );
}
