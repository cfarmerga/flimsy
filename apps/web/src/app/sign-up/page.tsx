import Link from "next/link";
import { AuthForm } from "@/components/auth-form";

const SignUp = () => (
  <main className="home">
    <h1>Create account</h1>
    <AuthForm action="sign-up/email" button="Create account" then="/check-email">
      <label>
        Name
        <input name="name" autoComplete="name" />
      </label>
      <label>
        Email
        <input name="email" type="email" autoComplete="email" />
      </label>
      <label>
        Password
        <input name="password" type="password" autoComplete="new-password" />
      </label>
    </AuthForm>
    <Link href="/sign-in">Sign in</Link>
  </main>
);

export default SignUp;
