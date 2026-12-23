// Calls the Better Auth routes from the browser. Returns null on success, otherwise the error code.
export const postAuth = async (path: string, body: Record<string, unknown> = {}): Promise<string | null> => {
  try {
    const response = await fetch(`/api/auth/${path}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    if (response.ok) return null;
    const { code } = (await response.json()) as { code?: string };
    return code ?? "UNKNOWN";
  } catch {
    return "UNKNOWN";
  }
};

const MESSAGES: Record<string, string> = {
  INVALID_NAME: "Enter a name of 1 to 100 characters.",
  INVALID_EMAIL: "Enter a valid email address.",
  PASSWORD_TOO_SHORT: "Use at least 12 characters.",
  PASSWORD_TOO_LONG: "Use at most 128 characters.",
  USER_ALREADY_EXISTS: "An account with this email already exists.",
  INVALID_EMAIL_OR_PASSWORD: "Incorrect email or password.",
  EMAIL_NOT_VERIFIED: "Verify your email before signing in. Check your inbox.",
};

export const errorMessage = (code: string): string => MESSAGES[code] ?? "Something went wrong. Try again.";
