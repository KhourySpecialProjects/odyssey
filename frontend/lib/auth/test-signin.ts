import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";

/** Id of the credentials provider; the login page never lists it. */
export const TEST_SIGNIN_PROVIDER_ID = "e2e-test";

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1"]);
const URL_VARS = [
  "NEXTAUTH_URL",
  "APP_URL",
  "STRAPI_API_URL",
  "NEXT_PUBLIC_STRAPI_API_URL",
] as const;
const MIN_SECRET_LENGTH = 32;

export type TestSignInState =
  | { enabled: false }
  | { enabled: true; secret: string; emails: ReadonlySet<string> };

type Env = Record<string, string | undefined>;

/** Throws unless the value is an http URL whose parsed host is exactly local. */
function assertLocalUrl(name: string, value: string | undefined): void {
  let url: URL;
  try {
    url = new URL(value ?? "");
  } catch {
    throw new Error(`E2E_TEST_SIGNIN=1 needs ${name} set to a local URL`);
  }
  if (
    url.protocol !== "http:" ||
    url.username ||
    url.password ||
    !LOCAL_HOSTS.has(url.hostname)
  ) {
    throw new Error(
      `E2E_TEST_SIGNIN=1 is only allowed when ${name} is http://localhost or http://127.0.0.1 (got ${url.origin})`,
    );
  }
}

/** The seeded emails: scripts/verify/seed-users.json is their only source. */
function readSeededEmails(): ReadonlySet<string> {
  const file = path.join(
    process.cwd(),
    "..",
    "scripts",
    "verify",
    "seed-users.json",
  );
  let users: unknown;
  try {
    users = JSON.parse(readFileSync(file, "utf8"));
  } catch {
    throw new Error(
      "E2E_TEST_SIGNIN=1: cannot read scripts/verify/seed-users.json",
    );
  }
  const emails = Array.isArray(users)
    ? users.flatMap((u: { email?: unknown }) =>
        typeof u?.email === "string" ? [u.email.trim().toLowerCase()] : [],
      )
    : [];
  if (emails.length === 0)
    throw new Error("E2E_TEST_SIGNIN=1: no seeded users");
  return new Set(emails);
}

/**
 * Whether the test-only sign-in is on. Only the exact flag "1" enables it, and
 * then every URL must be local and the secret long enough, or this throws.
 */
export function testSignInState(env: Env): TestSignInState {
  if (env.E2E_TEST_SIGNIN !== "1") return { enabled: false };
  for (const name of URL_VARS) assertLocalUrl(name, env[name]);
  const secret = env.E2E_TEST_SIGNIN_SECRET;
  if (!secret || secret.length < MIN_SECRET_LENGTH) {
    throw new Error(
      `E2E_TEST_SIGNIN=1 needs E2E_TEST_SIGNIN_SECRET of at least ${MIN_SECRET_LENGTH} characters`,
    );
  }
  return { enabled: true, secret, emails: readSeededEmails() };
}

const sha256 = (value: string) => createHash("sha256").update(value).digest();

/** The normalized email when it is seeded and the secret matches, else null. */
export function checkTestSignIn(
  state: Extract<TestSignInState, { enabled: true }>,
  email: unknown,
  secret: unknown,
): string | null {
  if (typeof email !== "string" || typeof secret !== "string") return null;
  const normalized = email.trim().toLowerCase();
  // Hashing first gives equal-length buffers, so length never leaks.
  const secretOk = timingSafeEqual(sha256(secret), sha256(state.secret));
  return secretOk && state.emails.has(normalized) ? normalized : null;
}

/** Startup check: a bad config exits the process, so the server never listens. */
export function exitOnBadTestSignIn(env: Env): void {
  try {
    testSignInState(env);
  } catch (err) {
    console.error(
      err instanceof Error ? err.message : "Bad E2E test sign-in config",
    );
    process.exit(1);
  }
}
