// Takes the place of Better Auth's endpoint of the same path (see lib/verification.ts). Never sets a cookie.
import type { NextRequest } from "next/server";
import { readConfig } from "@/lib/config";
import { consumeVerificationToken } from "@/lib/verification";

// Without this, Next answers HEAD by running GET, and a link checker would use up the link.
export const HEAD = () => new Response(null, { status: 405, headers: { allow: "GET" } });

export const GET = async (request: NextRequest) => {
  const token = request.nextUrl.searchParams.get("token");
  const verified = token ? await consumeVerificationToken(token) : false;
  return Response.redirect(
    new URL(`/verify-email?status=${verified ? "verified" : "invalid"}`, readConfig().baseUrl),
    302,
  );
};
