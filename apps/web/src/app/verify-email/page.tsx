import Link from "next/link";
import { Suspense } from "react";

const Result = async ({ searchParams }: Pick<PageProps<"/verify-email">, "searchParams">) => {
  const { status } = await searchParams;
  if (status !== "verified") return <h1>This link is invalid or has expired</h1>;
  return (
    <>
      <h1>Email verified</h1>
      <p>Your email is verified. Sign in to continue. An administrator must approve your account before you can use Flimsy.</p>
    </>
  );
};

const VerifyEmail = ({ searchParams }: PageProps<"/verify-email">) => (
  <main className="home">
    <Suspense>
      <Result searchParams={searchParams} />
    </Suspense>
    <Link href="/sign-in">Sign in</Link>
  </main>
);

export default VerifyEmail;
