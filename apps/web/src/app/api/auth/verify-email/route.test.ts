// @vitest-environment node
import { NextRequest } from "next/server";
import { describe, expect, it, vi } from "vitest";
import { GET, HEAD } from "./route";

// Stands in for the database: one outstanding single-use link.
const account = vi.hoisted(() => ({ token: "the-token" as string | null, verified: false }));

vi.mock("@/lib/verification", () => ({
  consumeVerificationToken: async (token: string) => {
    if (token !== account.token) return false;
    account.token = null;
    account.verified = true;
    return true;
  },
}));

describe("verify-email route", () => {
  it("refuses HEAD without using up the link, so a later GET still verifies", async () => {
    // Next runs GET for HEAD unless the route exports its own HEAD.
    const head = HEAD();
    expect(head.status).toBe(405);
    expect(head.headers.get("allow")).toBe("GET");
    expect(account).toEqual({ token: "the-token", verified: false });

    const response = await GET(new NextRequest("http://localhost:3000/api/auth/verify-email?token=the-token"));
    expect(response.headers.get("location")).toBe("http://localhost:3000/verify-email?status=verified");
  });
});
