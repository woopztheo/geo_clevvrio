import { test, expect } from "@playwright/test";

// These tests verify API endpoints return 403 for unauthenticated requests
// rather than leaking data. Run against a live server.

const ORG_SLUG = "test-org";
const BRAND_ID = "00000000-0000-0000-0000-000000000001";

test.describe("API security — unauthenticated access", () => {
  test("GET /api/organizations returns 401", async ({ request }) => {
    const res = await request.get("/api/organizations");
    expect([401, 403]).toContain(res.status());
  });

  test("GET /api/organizations/[org]/brands returns 401", async ({ request }) => {
    const res = await request.get(`/api/organizations/${ORG_SLUG}/brands`);
    expect([401, 403]).toContain(res.status());
  });

  test("GET /api/organizations/[org]/brands/[id]/prompts returns 401", async ({ request }) => {
    const res = await request.get(`/api/organizations/${ORG_SLUG}/brands/${BRAND_ID}/prompts`);
    expect([401, 403]).toContain(res.status());
  });

  test("GET /api/organizations/[org]/members returns 401", async ({ request }) => {
    const res = await request.get(`/api/organizations/${ORG_SLUG}/members`);
    expect([401, 403]).toContain(res.status());
  });

  test("POST /api/organizations returns 401", async ({ request }) => {
    const res = await request.post("/api/organizations", {
      data: { name: "Hacked Org", slug: "hacked" },
    });
    expect([401, 403]).toContain(res.status());
  });

  test("POST /api/billing/portal returns 401", async ({ request }) => {
    const res = await request.post("/api/billing/portal", {
      data: { org: ORG_SLUG },
    });
    expect([401, 403, 500]).toContain(res.status());
  });
});
