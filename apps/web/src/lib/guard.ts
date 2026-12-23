// The default-deny routing table of S010a. Pure, so proxy.ts only has to look up the session.
export type Decision =
  | { kind: "next" }
  | { kind: "redirect"; to: string }
  | { kind: "refuse"; status: number; code: string };

const next: Decision = { kind: "next" };
const redirect = (to: string): Decision => ({ kind: "redirect", to });

// Reachable by everyone, without looking at the session. /api/auth/* has its own allow-list (lib/auth-routes.ts).
export const isPublic = (pathname: string): boolean =>
  pathname === "/check-email" || pathname === "/verify-email" || pathname.startsWith("/api/auth/");

// `status` is the account's status read from the database, or null without a valid session.
export const decide = (pathname: string, status: string | null): Decision => {
  if (isPublic(pathname)) return next;

  if (pathname === "/api" || pathname.startsWith("/api/")) {
    if (status === null) return { kind: "refuse", status: 401, code: "unauthenticated" };
    return status === "active" ? next : { kind: "refuse", status: 403, code: "account_pending" };
  }

  if (status === null) return ["/", "/sign-up", "/sign-in"].includes(pathname) ? next : redirect("/sign-in");
  if (status !== "active") return pathname === "/pending" ? next : redirect("/pending");
  return ["/pending", "/sign-in", "/sign-up"].includes(pathname) ? redirect("/") : next;
};
