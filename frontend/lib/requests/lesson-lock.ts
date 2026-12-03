"use server";

import { requireRole } from "@/lib/auth/require-role";
import { getCurrentUser } from "@/lib/auth/session";
import { getAuthorizedUserByEmail } from "@/lib/requests/authorized-user-server";
import {
  checkLessonWrite,
  getLessonReviewState,
} from "@/lib/auth/review-freeze";
import { isValidId } from "@/lib/auth/valid-id";
import type { LessonReviewState } from "@/lib/review-roles";
import { STRAPI_RESPONSE_FORMAT_HEADER } from "@/lib/utils";

const STRAPI_BASE_URL = process.env.NEXT_PUBLIC_STRAPI_API_URL;
const STRAPI_API_URL = `${STRAPI_BASE_URL}/api`;
const STRAPI_ACCESS_TOKEN = process.env.STRAPI_ACCESS_TOKEN;

function strapiHeaders(): HeadersInit {
  return {
    "Content-Type": "application/json",
    Authorization: `Bearer ${STRAPI_ACCESS_TOKEN}`,
    ...STRAPI_RESPONSE_FORMAT_HEADER,
  };
}

export type LockStatus = {
  isLocked: boolean;
  lockedBy: { id: number; firstName: string; lastName: string } | null;
  lockedAt: string | null;
  /** The review state of the lesson's droplets, or null when unknown. */
  review: LessonReviewState | null;
};

/** Resolve the current user's authorized-user ID. Called once on mount. */
export async function getCurrentAuthorizedUserId(): Promise<number | null> {
  const user = await getCurrentUser();
  if (!user?.email) {
    console.warn(
      "[lesson-lock] No session user or email — cannot acquire lock",
    );
    return null;
  }
  const authorizedUser = await getAuthorizedUserByEmail(user.email);
  if (!authorizedUser?.id) {
    console.warn(
      `[lesson-lock] No authorized user found for email: ${user.email}`,
    );
    return null;
  }
  return authorizedUser.id;
}

export async function acquireLessonLock(lessonId: number): Promise<{
  success: boolean;
  error?: string;
  lockedBy?: LockStatus["lockedBy"];
}> {
  const auth = await requireRole([]);
  if (!auth.ok) {
    return { success: false, error: auth.error };
  }
  const userId = auth.user.id;

  const check = await checkLessonWrite(auth.user, lessonId);
  if (!check.ok) {
    return { success: false, error: check.error };
  }

  const res = await fetch(`${STRAPI_API_URL}/lessons/${lessonId}/lock`, {
    method: "POST",
    headers: strapiHeaders(),
    body: JSON.stringify({ userId }),
  });

  if (res.ok) return { success: true };

  if (res.status === 409) {
    const data = await res.json();
    return {
      success: false,
      error: "Lesson is locked",
      lockedBy: data.lockedBy ?? data.error?.details?.lockedBy,
    };
  }

  console.error(
    `[lesson-lock] Failed to acquire lock: ${res.status} ${res.statusText}`,
  );
  return { success: false, error: "Failed to acquire lock" };
}

export async function releaseLessonLock(lessonId: number): Promise<void> {
  const auth = await requireRole([]);
  if (!auth.ok) return;
  const userId = auth.user.id;

  await fetch(`${STRAPI_API_URL}/lessons/${lessonId}/lock?userId=${userId}`, {
    method: "DELETE",
    headers: strapiHeaders(),
  });
}

export async function heartbeatLessonLock(lessonId: number): Promise<boolean> {
  const auth = await requireRole([]);
  if (!auth.ok) return false;
  const userId = auth.user.id;

  const res = await fetch(
    `${STRAPI_API_URL}/lessons/${lessonId}/lock/heartbeat`,
    {
      method: "PUT",
      headers: strapiHeaders(),
      body: JSON.stringify({ userId }),
    },
  );

  if (!res.ok) {
    console.error(
      `[lesson-lock] Heartbeat failed: ${res.status} ${res.statusText}`,
    );
  }
  return res.ok;
}

export async function getLessonLockStatus(
  lessonId: number,
): Promise<LockStatus> {
  const unlocked: LockStatus = {
    isLocked: false,
    lockedBy: null,
    lockedAt: null,
    review: null,
  };
  const auth = await requireRole([]);
  if (!auth.ok) return unlocked;
  if (!isValidId(lessonId)) return unlocked;

  try {
    const res = await fetch(
      `${STRAPI_API_URL}/lessons/${lessonId}/lock-status`,
      { method: "GET", headers: strapiHeaders() },
    );

    if (!res.ok) {
      return unlocked;
    }

    const status = await res.json();
    return {
      ...status,
      review: await getLessonReviewState(auth.user, lessonId),
    };
  } catch {
    return unlocked;
  }
}
