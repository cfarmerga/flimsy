// @vitest-environment node
import { describe, expect, it } from "vitest";
import { handleAuth } from "./auth-routes";

describe("handleAuth", () => {
  it("answers 404 for every Better Auth endpoint that is not on the allow-list", async () => {
    const hidden = [
      "POST send-verification-email",
      "POST update-user",
      "POST change-password",
      "POST change-email",
      "POST delete-user",
      "POST sign-in/social",
      "GET list-sessions",
      "GET sign-out",
    ];
    for (const route of hidden) {
      const [method, path] = route.split(" ");
      const request = new Request(`http://localhost:3000/api/auth/${path}`, { method });
      expect((await handleAuth(request)).status, route).toBe(404);
    }
  });
});
