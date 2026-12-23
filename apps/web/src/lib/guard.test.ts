// @vitest-environment node
import { describe, expect, it } from "vitest";
import { decide } from "./guard";

describe("decide", () => {
  it("refuses API routes without a session or with a status other than active", () => {
    expect(decide("/api/compounds", null)).toEqual({ kind: "refuse", status: 401, code: "unauthenticated" });
    for (const status of ["pending", "rejected", "deactivated", "", "something-new"]) {
      expect(decide("/api", status)).toEqual({ kind: "refuse", status: 403, code: "account_pending" });
      expect(decide("/anything", status)).toEqual({ kind: "redirect", to: "/pending" });
    }
  });

  it("does not treat look-alike paths as public", () => {
    for (const path of ["/api/auth", "/api/authx", "/check-email/more", "/verify-emails"]) {
      expect(decide(path, null).kind).not.toBe("next");
    }
  });

  it("lets an active account through to normal routing", () => {
    expect(decide("/compounds", "active")).toEqual({ kind: "next" });
    expect(decide("/api/compounds", "active")).toEqual({ kind: "next" });
    expect(decide("/sign-in", "active")).toEqual({ kind: "redirect", to: "/" });
  });
});
