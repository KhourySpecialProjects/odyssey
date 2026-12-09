/** Fails `next start` on a bad test-sign-in config instead of the first sign-in. */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { testSignInState } = await import("@/lib/auth/test-signin");
    testSignInState(process.env);
  }
}
