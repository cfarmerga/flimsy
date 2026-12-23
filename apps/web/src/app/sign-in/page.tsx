import Link from "next/link";
import { AuthForm } from "@/components/auth-form";

const SignIn = () => (
  <main className="home">
    <h1>Sign in</h1>
    <AuthForm action="sign-in/email" button="Sign in" then="/">
      <label>
        Email
        <input name="email" type="email" autoComplete="email" />
      </label>
      <label>
        Password
        <input name="password" type="password" autoComplete="current-password" />
      </label>
    </AuthForm>
    <Link href="/sign-up">Create account</Link>
  </main>
);

export default SignIn;
