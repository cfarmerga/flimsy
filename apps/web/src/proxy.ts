// Runs before routing, on the Node.js runtime, so it reads the session and account status from Postgres on every
// request (ADR 0010). It does not replace the per-handler permission check that S012 adds.
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getAuth } from "./lib/auth";
import { readConfig } from "./lib/config";
import { decide, isPublic } from "./lib/guard";
import type { Decision } from "./lib/guard";

const respond = (decision: Decision): NextResponse => {
  if (decision.kind === "redirect") return NextResponse.redirect(new URL(decision.to, readConfig().baseUrl), 307);
  if (decision.kind === "refuse") return NextResponse.json({ code: decision.code }, { status: decision.status });
  return NextResponse.next();
};

export const proxy = async (request: NextRequest) => {
  const { pathname } = request.nextUrl;
  if (isPublic(pathname)) return NextResponse.next();

  // Also extends a session older than a day; the re-issued cookie has to travel on whatever we answer.
  const { headers, response: session } = await getAuth().api.getSession({
    headers: request.headers,
    returnHeaders: true,
  });
  const response = respond(decide(pathname, session ? (session.user.status ?? "") : null));
  headers.getSetCookie().forEach((cookie) => response.headers.append("set-cookie", cookie));
  return response;
};

export const config = {
  // Everything except Next.js's own assets and development endpoints.
  matcher: ["/((?!_next/static|_next/image|_next/webpack-hmr|_next/hmr|__nextjs|favicon\\.ico$).*)"],
};
