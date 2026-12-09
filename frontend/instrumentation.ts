/** Exits `next start` on a bad test-sign-in config instead of failing at the first sign-in. */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { exitOnBadTestSignIn } = await import("@/lib/auth/test-signin");
    exitOnBadTestSignIn(process.env);
  }
}
