const SIGN_IN_FAILED = "Sign-in didn't finish. Try again.";

const MESSAGES: Record<string, string> = {
  AccessDenied: "This account doesn't have access to Odyssey.",
  Configuration: "Sign-in isn't working right now. Try again later.",
};

/**
 * A short line for the `error` code next-auth puts on the login URL after a
 * failed or cancelled sign-in, or undefined when there's no error. The raw
 * value is never shown: unknown codes get the generic line.
 */
export function loginErrorMessage(error: unknown): string | undefined {
  const code = Array.isArray(error) ? error[0] : error;
  if (typeof code !== "string" || code === "") return undefined;
  return Object.hasOwn(MESSAGES, code) ? MESSAGES[code] : SIGN_IN_FAILED;
}
