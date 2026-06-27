import { describe, it, expect } from "vitest";

// Test the ROLE_LEVELS hierarchy logic in isolation
const ROLE_LEVELS: Record<string, number> = {
  owner: 4,
  admin: 3,
  member: 2,
  viewer: 1,
};

function hasPermission(userRole: string, minRole: string): boolean {
  return (ROLE_LEVELS[userRole] ?? 0) >= (ROLE_LEVELS[minRole] ?? 0);
}

describe("RBAC role hierarchy", () => {
  it("owner has access to everything", () => {
    expect(hasPermission("owner", "viewer")).toBe(true);
    expect(hasPermission("owner", "member")).toBe(true);
    expect(hasPermission("owner", "admin")).toBe(true);
    expect(hasPermission("owner", "owner")).toBe(true);
  });

  it("admin cannot access owner-only routes", () => {
    expect(hasPermission("admin", "owner")).toBe(false);
  });

  it("admin can access member and viewer routes", () => {
    expect(hasPermission("admin", "member")).toBe(true);
    expect(hasPermission("admin", "viewer")).toBe(true);
  });

  it("member cannot access admin-only routes", () => {
    expect(hasPermission("member", "admin")).toBe(false);
    expect(hasPermission("member", "owner")).toBe(false);
  });

  it("member can access viewer routes", () => {
    expect(hasPermission("member", "viewer")).toBe(true);
    expect(hasPermission("member", "member")).toBe(true);
  });

  it("viewer can only access viewer routes", () => {
    expect(hasPermission("viewer", "viewer")).toBe(true);
    expect(hasPermission("viewer", "member")).toBe(false);
    expect(hasPermission("viewer", "admin")).toBe(false);
    expect(hasPermission("viewer", "owner")).toBe(false);
  });

  it("unknown role has no access", () => {
    expect(hasPermission("unknown", "viewer")).toBe(false);
  });

  it("hierarchy is strictly ordered: owner > admin > member > viewer", () => {
    const roles = ["owner", "admin", "member", "viewer"];
    for (let i = 0; i < roles.length - 1; i++) {
      expect(ROLE_LEVELS[roles[i]]).toBeGreaterThan(ROLE_LEVELS[roles[i + 1]]);
    }
  });
});

describe("RBAC route access matrix", () => {
  const routes: Array<{ route: string; minRole: string }> = [
    { route: "GET /brands", minRole: "viewer" },
    { route: "POST /brands", minRole: "member" },
    { route: "DELETE /brands", minRole: "admin" },
    { route: "PATCH /settings", minRole: "admin" },
    { route: "DELETE /members", minRole: "admin" },
  ];

  it("viewer cannot write", () => {
    const writableRoutes = routes.filter((r) => r.minRole !== "viewer");
    writableRoutes.forEach((r) => {
      expect(hasPermission("viewer", r.minRole)).toBe(false);
    });
  });

  it("admin can access all non-owner routes", () => {
    routes.filter((r) => r.minRole !== "owner").forEach((r) => {
      expect(hasPermission("admin", r.minRole)).toBe(true);
    });
  });
});
