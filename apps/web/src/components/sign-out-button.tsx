"use client";

import { useState } from "react";
import { errorMessage, postAuth } from "./auth-client";

export const SignOutButton = () => {
  const [error, setError] = useState<string | null>(null);

  const signOut = async () => {
    const code = await postAuth("sign-out");
    // A full navigation, so nothing from the signed-in session stays in the client router.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    if (code === null) window.location.assign("/sign-in");
    else setError(errorMessage(code));
  };

  return (
    <>
      {error && <p role="alert">{error}</p>}
      <button type="button" onClick={signOut}>
        Sign out
      </button>
    </>
  );
};
