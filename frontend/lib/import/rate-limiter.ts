import { AuthorizedUserRoleTitle } from "@/lib/globals";

export type AIAction =
  | "split"
  | "expand"
  | "custom-prompt"
  | "auto-format"
  | "bug-report"
  | "fun-fact"
  | "ai-scoring"
  | "overview-scan"
  | "mentor"
  | "mentor-saved"
<<<<<<< HEAD
  | "access-request";
=======
  | "badge";
>>>>>>> origin/develop

export type RoleTier =
  | "system-admin"
  | "faculty"
  | "creator-editor"
  | "student";

export const RATE_LIMITS: Record<AIAction, Record<RoleTier, number>> = {
  split: {
    "system-admin": 1000,
    faculty: 20,
    "creator-editor": 15,
    student: 15,
  },
  expand: {
    "system-admin": 1000,
    faculty: 50,
    "creator-editor": 30,
    student: 30,
  },
  "custom-prompt": {
    "system-admin": 1000,
    faculty: 50,
    "creator-editor": 30,
    student: 30,
  },
  "auto-format": {
    "system-admin": 1000,
    faculty: 20,
    "creator-editor": 15,
    student: 15,
  },
  "bug-report": {
    "system-admin": 1000,
    faculty: 10,
    "creator-editor": 5,
    student: 5,
  },
  "fun-fact": {
    "system-admin": 1000,
    faculty: 20,
    "creator-editor": 10,
    student: 10,
  },
  // A whole droplet per call, so far lower. ODY-815 adds a cost cap.
  "ai-scoring": {
    "system-admin": 30,
    faculty: 10,
    "creator-editor": 10,
    student: 10,
  },
  // Not AI: each run fetches every URL in the droplet. Per ECS task.
  "overview-scan": {
    "system-admin": 10,
    faculty: 10,
    "creator-editor": 10,
    student: 10,
  },
  // Burst guard per ECS task. The daily limit and monthly cap are in Strapi
  // (ODY-884).
  mentor: {
    "system-admin": 1000,
    faculty: 20,
    "creator-editor": 20,
    student: 20,
  },
  // Saved Mentor replies (ODY-967) skip the live burst guard, but each one
  // writes a chat row. Per ECS task.
  "mentor-saved": {
    "system-admin": 1000,
    faculty: 60,
    "creator-editor": 60,
    student: 60,
  },
<<<<<<< HEAD
  // Public form, so keyed by caller address instead of email (ODY-510).
  "access-request": {
    "system-admin": 5,
    faculty: 5,
=======
  // One Claude generation (about 4 calls) per slot, ODY-989. Per ECS task.
  badge: {
    "system-admin": 30,
    faculty: 10,
>>>>>>> origin/develop
    "creator-editor": 5,
    student: 5,
  },
};

const WINDOW_MS = 60 * 60 * 1000; // 1 hour in ms

/** Keyed by `${email}:${action}` → timestamps of calls within the window */
const usageStore = new Map<string, number[]>();

export function getRoleTier(roles: AuthorizedUserRoleTitle[]): RoleTier {
  if (roles.includes(AuthorizedUserRoleTitle.SysAdmin)) return "system-admin";
  if (roles.includes(AuthorizedUserRoleTitle.Faculty)) return "faculty";
  if (
    roles.includes(AuthorizedUserRoleTitle.ContentCreator) ||
    roles.includes(AuthorizedUserRoleTitle.ContentEditor)
  ) {
    return "creator-editor";
  }
  // `User` and no role at all land here.
  return "student";
}

/**
 * Sliding-window rate limiter.
 * Prunes entries older than 1 hour on every call.
 * Returns { allowed: true } when under limit, or { allowed: false, retryAfterMs } when over.
 */
export function checkRateLimit(
  email: string,
  roles: AuthorizedUserRoleTitle[],
  action: AIAction,
): { allowed: boolean; retryAfterMs?: number } {
  const now = Date.now();
  const key = `${email}:${action}`;

  // Retrieve and prune stale entries
  const timestamps = (usageStore.get(key) ?? []).filter(
    (ts) => now - ts < WINDOW_MS,
  );

  const tier = getRoleTier(roles);
  const limit = RATE_LIMITS[action][tier];

  if (timestamps.length >= limit) {
    const oldestTs = timestamps[0];
    const retryAfterMs = WINDOW_MS - (now - oldestTs);
    usageStore.set(key, timestamps);
    return { allowed: false, retryAfterMs };
  }

  timestamps.push(now);
  usageStore.set(key, timestamps);

  // Clean up empty entries to prevent unbounded memory growth
  if (timestamps.length === 0) {
    usageStore.delete(key);
  }

  return { allowed: true };
}

/** Format a rate limit rejection into a user-facing error message. */
export function formatRateLimitError(retryAfterMs: number): string {
  const minutes = Math.ceil(retryAfterMs / 60_000);
  return `Rate limit reached. Try again in ${minutes} minute${minutes !== 1 ? "s" : ""}.`;
}
