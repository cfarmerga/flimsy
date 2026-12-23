"use client";

import { useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { errorMessage, postAuth } from "./auth-client";

type Props = { action: string; button: string; then: string; children: ReactNode };

// method="post" so that a submit before hydration never puts the password in the URL. noValidate so that the server
// decides what is valid and the messages are Flimsy's.
export const AuthForm = ({ action, button, then, children }: Props) => {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError(null);
    const code = await postAuth(action, fields);
    if (code === null) {
      // A full navigation, so the server guard decides where the browser ends up.
      window.location.assign(then);
      return;
    }
    setError(errorMessage(code));
    setBusy(false);
  };

  return (
    <form method="post" noValidate onSubmit={submit}>
      {children}
      {error && <p role="alert">{error}</p>}
      <button type="submit" disabled={busy}>
        {button}
      </button>
    </form>
  );
};
