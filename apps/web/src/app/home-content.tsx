import { headers } from "next/headers";
import Link from "next/link";
import { getAuth } from "@/lib/auth";

// proxy.ts lets only anonymous visitors and active accounts reach `/`, so a session here means an active account.
export const HomeContent = async () => {
  // Awaited first: it stops prerendering before getAuth() needs any configuration.
  const requestHeaders = await headers();
  const session = await getAuth().api.getSession({ headers: requestHeaders, query: { disableRefresh: true } });
  if (session) return <p>Compound registration and container inventory. Nothing to register yet.</p>;
  return (
    <nav>
      <Link href="/sign-in">Sign in</Link> <Link href="/sign-up">Create account</Link>
    </nav>
  );
};
