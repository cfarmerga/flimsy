import { SignOutButton } from "@/components/sign-out-button";

// proxy.ts lets only a signed-in account that isn't active reach this page.
const Pending = () => (
  <main className="home">
    <h1>Waiting for approval</h1>
    <p>An administrator needs to approve your account before you can use Flimsy.</p>
    <SignOutButton />
  </main>
);

export default Pending;
