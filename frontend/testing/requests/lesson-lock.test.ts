import {
  acquireLessonLock,
  releaseLessonLock,
  heartbeatLessonLock,
  getLessonLockStatus,
  getCurrentAuthorizedUserId,
} from "@/lib/requests/lesson-lock";
import { getCurrentUser } from "@/lib/auth/session";
import { requireRole } from "@/lib/auth/require-role";

global.fetch = jest.fn();

jest.mock("@/lib/auth/session", () => ({
  getCurrentUser: jest.fn(() =>
    Promise.resolve({ email: "test@northeastern.edu" }),
  ),
}));

jest.mock("@/lib/requests/authorized-user-server", () => ({
  getAuthorizedUserByEmail: jest.fn(() =>
    Promise.resolve({ id: 42, firstName: "Test", lastName: "User" }),
  ),
}));

jest.mock("@/lib/requests/cached", () => ({
  getCachedUser: jest.fn(() => Promise.resolve({ id: 42, roles: [] })),
}));

jest.mock("@/lib/auth/require-role", () => ({
  requireRole: jest.fn(() =>
    Promise.resolve({
      ok: true,
      user: { id: 42, email: "test@northeastern.edu", roles: [] },
    }),
  ),
}));

jest.mock("@/lib/auth/review-freeze", () => ({
  checkLessonWrite: jest.fn(() => Promise.resolve({ ok: true })),
  getLessonReviewState: jest.fn(() =>
    Promise.resolve({ inReview: false, isReviewer: false }),
  ),
}));

jest.mock("next/cache", () => ({
  revalidateTag: jest.fn(),
}));

import {
  checkLessonWrite,
  getLessonReviewState,
} from "@/lib/auth/review-freeze";

const mockedCheckLessonWrite = jest.mocked(checkLessonWrite);
const mockedGetLessonReviewState = jest.mocked(getLessonReviewState);
const mockedRequireRole = jest.mocked(requireRole);
const mockedGetCurrentUser = jest.mocked(getCurrentUser);

describe("Lesson Lock API Functions", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(global.fetch).mockReset();
    // Restore the default authenticated mock after clearAllMocks
    mockedRequireRole.mockResolvedValue({
      ok: true,
      user: { id: 42, email: "test@northeastern.edu", roles: [] },
    });
  });

  describe("getCurrentAuthorizedUserId", () => {
    it("returns user id when authenticated", async () => {
      const id = await getCurrentAuthorizedUserId();
      expect(id).toBe(42);
    });

    it("returns null when not authenticated", async () => {
      jest
        .mocked(requireRole)
        .mockResolvedValueOnce({ ok: false, error: "unauthenticated" });

      const id = await getCurrentAuthorizedUserId();
      expect(id).toBeNull();
    });
  });

  describe("acquireLessonLock: review freeze", () => {
    it("refuses a frozen caller without calling the lock route", async () => {
      mockedCheckLessonWrite.mockResolvedValueOnce({
        ok: false,
        error: "in_review",
      });

      const result = await acquireLessonLock(1);

      expect(result).toEqual({ success: false, error: "in_review" });
      expect(global.fetch).not.toHaveBeenCalled();
    });

    it("refuses a caller without write rights", async () => {
      mockedCheckLessonWrite.mockResolvedValueOnce({
        ok: false,
        error: "forbidden",
      });

      const result = await acquireLessonLock(1);

      expect(result).toEqual({ success: false, error: "forbidden" });
      expect(global.fetch).not.toHaveBeenCalled();
    });
  });

  describe("acquireLessonLock", () => {
    it("returns success when lock is acquired", async () => {
      jest.mocked(global.fetch).mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ locked: true, lockedBy: 42 }),
      } as unknown as Response);

      const result = await acquireLessonLock(1);

      expect(result.success).toBe(true);
      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining("/lessons/1/lock"),
        expect.objectContaining({
          method: "POST",
          body: JSON.stringify({ userId: 42 }),
        }),
      );
    });

    it("resolves userId from session (not from caller)", async () => {
      jest.mocked(global.fetch).mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({}),
      } as unknown as Response);

      await acquireLessonLock(1);

      // Wire format still sends userId to Strapi — but it must be the session user's id (42)
      expect(global.fetch).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          body: JSON.stringify({ userId: 42 }),
        }),
      );
    });

    it("returns lockedBy info on 409 conflict", async () => {
      jest.mocked(global.fetch).mockResolvedValueOnce({
        ok: false,
        status: 409,
        json: () =>
          Promise.resolve({
            error: "Lesson is locked",
            lockedBy: { id: 99, firstName: "Other", lastName: "User" },
          }),
      } as unknown as Response);

      const result = await acquireLessonLock(1);

      expect(result.success).toBe(false);
      expect(result.error).toBe("Lesson is locked");
      expect(result.lockedBy).toEqual({
        id: 99,
        firstName: "Other",
        lastName: "User",
      });
    });

    it("returns generic error on non-409 failure", async () => {
      jest.mocked(global.fetch).mockResolvedValueOnce({
        ok: false,
        status: 500,
      } as unknown as Response);

      const result = await acquireLessonLock(1);

      expect(result.success).toBe(false);
      expect(result.error).toBe("Failed to acquire lock");
    });

    it("returns { success: false, error: 'unauthenticated' } when not authenticated", async () => {
      mockedRequireRole.mockResolvedValueOnce({
        ok: false,
        error: "unauthenticated",
      });

      const result = await acquireLessonLock(1);

      expect(result.success).toBe(false);
      expect(result.error).toBe("unauthenticated");
      expect(global.fetch).not.toHaveBeenCalled();
    });
  });

  describe("releaseLessonLock", () => {
    it("calls DELETE with userId query param from session", async () => {
      jest.mocked(global.fetch).mockResolvedValueOnce({
        ok: true,
      } as unknown as Response);

      await releaseLessonLock(1);

      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining("/lessons/1/lock?userId=42"),
        expect.objectContaining({ method: "DELETE" }),
      );
    });

    it("does not call fetch when not authenticated", async () => {
      mockedRequireRole.mockResolvedValueOnce({
        ok: false,
        error: "unauthenticated",
      });

      await releaseLessonLock(1);

      expect(global.fetch).not.toHaveBeenCalled();
    });
  });

  describe("heartbeatLessonLock", () => {
    it("returns true on success", async () => {
      jest.mocked(global.fetch).mockResolvedValueOnce({
        ok: true,
      } as unknown as Response);

      const result = await heartbeatLessonLock(1);

      expect(result).toBe(true);
      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining("/lessons/1/lock/heartbeat"),
        expect.objectContaining({
          method: "PUT",
          body: JSON.stringify({ userId: 42 }),
        }),
      );
    });

    it("returns false on failure", async () => {
      jest.mocked(global.fetch).mockResolvedValueOnce({
        ok: false,
        status: 500,
        statusText: "Server Error",
      } as unknown as Response);

      const result = await heartbeatLessonLock(1);

      expect(result).toBe(false);
    });

    it("returns false when not authenticated", async () => {
      mockedRequireRole.mockResolvedValueOnce({
        ok: false,
        error: "unauthenticated",
      });

      const result = await heartbeatLessonLock(1);

      expect(result).toBe(false);
      expect(global.fetch).not.toHaveBeenCalled();
    });
  });

  describe("ids that are not plain integers", () => {
    it("acquire and status refuse an object id with no fetch", async () => {
      const sneaky = { id: 1, documentId: "frozendoc" } as never;
      mockedCheckLessonWrite.mockResolvedValueOnce({
        ok: false,
        error: "forbidden",
      });

      expect(await acquireLessonLock(sneaky)).toEqual({
        success: false,
        error: "forbidden",
      });
      expect((await getLessonLockStatus(sneaky)).review).toBeNull();
      expect(global.fetch).not.toHaveBeenCalled();
    });
  });

  describe("getLessonLockStatus: review state", () => {
    const unlockedResponse = {
      ok: true,
      json: () =>
        Promise.resolve({ isLocked: false, lockedBy: null, lockedAt: null }),
    } as unknown as Response;

    it("adds the review state to the lock status", async () => {
      jest.mocked(global.fetch).mockResolvedValueOnce(unlockedResponse);
      mockedGetLessonReviewState.mockResolvedValueOnce({
        inReview: true,
        isReviewer: false,
      });

      const result = await getLessonLockStatus(1);

      expect(result.review).toEqual({ inReview: true, isReviewer: false });
      expect(mockedGetLessonReviewState).toHaveBeenCalledWith(
        expect.objectContaining({ id: 42 }),
        1,
      );
    });

    it("returns review null when the lookup fails", async () => {
      jest.mocked(global.fetch).mockResolvedValueOnce(unlockedResponse);
      mockedGetLessonReviewState.mockResolvedValueOnce(null);

      const result = await getLessonLockStatus(1);

      expect(result.review).toBeNull();
    });

    it("returns the unlocked default with review null when logged out", async () => {
      mockedRequireRole.mockResolvedValueOnce({
        ok: false,
        error: "unauthenticated",
      });

      const result = await getLessonLockStatus(1);

      expect(result).toEqual({
        isLocked: false,
        lockedBy: null,
        lockedAt: null,
        review: null,
      });
      expect(global.fetch).not.toHaveBeenCalled();
    });

    it("keeps review null on a failed status fetch", async () => {
      jest.mocked(global.fetch).mockResolvedValueOnce({
        ok: false,
      } as unknown as Response);

      const result = await getLessonLockStatus(1);

      expect(result.review).toBeNull();
    });
  });

  describe("getLessonLockStatus", () => {
    it("returns lock status when locked", async () => {
      jest.mocked(global.fetch).mockResolvedValueOnce({
        ok: true,
        json: () =>
          Promise.resolve({
            isLocked: true,
            lockedBy: { id: 99, firstName: "Other", lastName: "User" },
            lockedAt: "2026-04-08T12:00:00.000Z",
          }),
      } as unknown as Response);

      const result = await getLessonLockStatus(1);

      expect(result.isLocked).toBe(true);
      expect(result.lockedBy?.id).toBe(99);
    });

    it("returns unlocked status when not locked", async () => {
      jest.mocked(global.fetch).mockResolvedValueOnce({
        ok: true,
        json: () =>
          Promise.resolve({
            isLocked: false,
            lockedBy: null,
            lockedAt: null,
          }),
      } as unknown as Response);

      const result = await getLessonLockStatus(1);

      expect(result.isLocked).toBe(false);
      expect(result.lockedBy).toBeNull();
    });

    it("returns default unlocked on fetch failure", async () => {
      jest.mocked(global.fetch).mockResolvedValueOnce({
        ok: false,
      } as unknown as Response);

      const result = await getLessonLockStatus(1);

      expect(result.isLocked).toBe(false);
      expect(result.lockedBy).toBeNull();
    });
  });
});
