import {
  addLesson,
  deleteLesson,
  markLessonAsComplete,
  getLessonBySlug,
  updateLesson,
  revalidateLesson,
  duplicateLessonToDroplet,
} from "@/lib/requests/lesson";
import { revalidateTag } from "next/cache";
import { CACHE_TAGS } from "@/lib/cache-tags";
import { LESSON_BLOCKS_POPULATE } from "@/lib/requests/lesson-populates";
import { makeEmptyResponse, mockGlobalFetch } from "@/lib/testing/mock-helpers";
import {
  resolveDocumentId,
  resolveDocumentIds,
  strapiEntryUrl,
  StrapiEntryNotFoundError,
} from "@/lib/strapi-document-id";

jest.mock("@/lib/auth/require-role", () => ({
  requireRole: jest.fn().mockResolvedValue({
    ok: true,
    user: { id: 1, email: "a@example.invalid", roles: ["System Admin"] },
  }),
}));

jest.mock("@/lib/auth/review-freeze", () => ({
  checkLessonWrite: jest.fn().mockResolvedValue({ ok: true }),
  checkDropletContentWrite: jest.fn().mockResolvedValue({ ok: true }),
}));

jest.mock("@/lib/auth/droplet-read", () => ({
  checkLessonRead: jest.fn().mockResolvedValue({ ok: true }),
}));

jest.mock("@/lib/utils", () => ({
  fetchAPI: jest.fn(),
  stripHtmlTags: jest.fn((str) => str),
}));

jest.mock("next/cache", () => ({
  revalidatePath: jest.fn(),
  revalidateTag: jest.fn(),
}));

jest.mock("@/lib/auth/session", () => ({
  getCurrentUser: jest.fn(),
}));

jest.mock("@/lib/requests/authorized-user", () => ({
  getAuthorizedUserByEmail: jest.fn(),
}));

describe("Lesson API Functions", () => {
  let fetchMock: jest.MockedFunction<typeof fetch>;

  beforeEach(() => {
    jest.clearAllMocks();
    fetchMock = mockGlobalFetch();
  });

  describe("addLesson", () => {
    it("successfully creates a lesson and revalidates enrollment caches", async () => {
      fetchMock.mockResolvedValueOnce({
        ok: true,
        json: () =>
          Promise.resolve({
            data: {
              id: 1,
              attributes: {
                name: "Test Lesson",
                slug: "test-lesson",
              },
            },
          }),
      } as Response);

      jest.mocked(resolveDocumentId).mockResolvedValueOnce("docDroplet1");

      const result = await addLesson({
        name: "Test Lesson",
        dropletId: 1,
        orderIndex: 0,
      });

      expect(resolveDocumentId).toHaveBeenCalledWith("droplets", 1);
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringMatching("/api/lessons"),
        expect.objectContaining({
          method: "POST",
          body: JSON.stringify({
            data: {
              name: "Test Lesson",
              slug: "random",
              blocks: [],
              droplets: {
                connect: ["docDroplet1"],
              },
              orderIndex: 0,
            },
          }),
        }),
      );
      expect(result).toEqual({
        ok: true,
        error: null,
        data: expect.objectContaining({ id: 1 }),
      });
      expect(revalidateTag).toHaveBeenCalledWith("droplets");
      expect(revalidateTag).toHaveBeenCalledWith("enrollments");
    });

    it("creates lesson with blocksV2", async () => {
      const mockBlocks = [
        {
          id: "test-id",
          type: "heading",
          props: { level: 1 },
          content: [{ text: "Test", type: "text", styles: {} }],
          children: [],
        },
      ];

      fetchMock.mockResolvedValueOnce({
        ok: true,
        json: () =>
          Promise.resolve({
            data: {
              id: 1,
              attributes: {
                name: "Test Lesson",
                slug: "test-lesson",
              },
            },
          }),
      } as Response);

      jest.mocked(resolveDocumentId).mockResolvedValueOnce("docDroplet1");

      const result = await addLesson({
        name: "Test Lesson",
        dropletId: 1,
        orderIndex: 0,
        blocksV2: mockBlocks,
        blocksVersion: "v2",
      });

      // Check that fetch was called
      expect(fetchMock).toHaveBeenCalledTimes(1);

      // Parse the actual body that was sent
      const callArgs = fetchMock.mock.calls[0];
      const actualBody = JSON.parse(callArgs[1]?.body as string);

      // Check the structure instead of exact match
      expect(actualBody.data).toMatchObject({
        name: "Test Lesson",
        slug: "random",
        blocks: [],
        blocksV2: mockBlocks,
        blocksVersion: "v2",
        droplets: {
          connect: ["docDroplet1"],
        },
        orderIndex: 0,
      });

      expect(result.ok).toBe(true);
    });

    it("defaults to v2 when blocksV2 provided without version", async () => {
      const mockBlocks = [
        { id: "1", type: "paragraph", props: {}, children: [] },
      ];

      fetchMock.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ data: { id: 1 } }),
      } as Response);

      await addLesson({
        name: "Test",
        dropletId: 1,
        orderIndex: 0,
        blocksV2: mockBlocks,
      });

      const callArgs = fetchMock.mock.calls[0];
      const actualBody = JSON.parse(callArgs[1]?.body as string);

      expect(actualBody.data.blocksVersion).toBe("v2");
      expect(actualBody.data.blocksV2).toEqual(mockBlocks);
    });

    it("creates lesson with empty blocks array when no blocksV2", async () => {
      fetchMock.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ data: { id: 1 } }),
      } as Response);

      await addLesson({
        name: "Test",
        dropletId: 1,
        orderIndex: 0,
      });

      const callArgs = fetchMock.mock.calls[0];
      const actualBody = JSON.parse(callArgs[1]?.body as string);

      expect(actualBody.data.blocks).toEqual([]);
      expect(actualBody.data).not.toHaveProperty("blocksV2");
    });

    it("defaults to v2 when blocksV2 provided without version", async () => {
      const mockBlocks = [
        { id: "1", type: "paragraph", props: {}, children: [] },
      ];

      fetchMock.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ data: { id: 1 } }),
      } as Response);

      await addLesson({
        name: "Test",
        dropletId: 1,
        orderIndex: 0,
        blocksV2: mockBlocks,
      });

      expect(fetchMock).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({
          body: expect.stringContaining('"blocksVersion":"v2"'),
        }),
      );
    });

    it("handles lesson creation failure", async () => {
      fetchMock.mockResolvedValueOnce({
        ok: false,
        json: () => Promise.resolve({ error: { message: "Creation failed" } }),
      } as Response);

      const result = await addLesson({
        name: "Test Lesson",
        dropletId: 1,
        orderIndex: 1,
      });

      expect(result).toEqual({
        ok: false,
        error: "Creation failed",
        data: null,
      });
      expect(revalidateTag).not.toHaveBeenCalled();
    });

    it("handles network errors", async () => {
      fetchMock.mockRejectedValueOnce(new Error("Network error"));

      const result = await addLesson({
        name: "Test Lesson",
        dropletId: 1,
        orderIndex: 1,
      });

      expect(result).toEqual({
        error: "Database Error: Failed to create lesson.",
      });
      expect(revalidateTag).not.toHaveBeenCalled();
    });

    it("creates lesson with empty blocks array when no blocksV2", async () => {
      fetchMock.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ data: { id: 1 } }),
      } as Response);

      await addLesson({
        name: "Test",
        dropletId: 1,
        orderIndex: 0,
      });

      expect(fetchMock).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({
          body: expect.stringContaining('"blocks":[]'),
        }),
      );
    });
  });

  describe("addLesson - droplet not found", () => {
    it("returns ok:false without calling Strapi", async () => {
      jest
        .mocked(resolveDocumentId)
        .mockRejectedValueOnce(new StrapiEntryNotFoundError("no droplet"));

      const result = await addLesson({
        name: "L",
        dropletId: 99,
        orderIndex: 0,
      });

      expect(result).toEqual({ ok: false, error: "no droplet", data: null });
      expect(fetchMock).not.toHaveBeenCalled();
    });
  });

  describe("updateLesson", () => {
    it("successfully updates lesson with blocksV2", async () => {
      const mockBlocks = [
        { id: "1", type: "heading", props: {}, children: [] },
      ];

      fetchMock.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ data: { id: 123 } }),
      } as Response);

      const result = await updateLesson(123, {
        name: "Updated",
        blocksV2: mockBlocks,
        blocksVersion: "v2",
      });

      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringMatching("/api/lessons/doc123"),
        expect.objectContaining({
          method: "PUT",
          body: expect.stringContaining('"blocksVersion":"v2"'),
        }),
      );
      expect(result.ok).toBe(true);
      expect(revalidateTag).toHaveBeenCalledWith("droplets");
      expect(revalidateTag).toHaveBeenCalledWith("lesson");
    });

    it("strips IDs from blocks when updating", async () => {
      const blocksWithIds: {
        __component: "droplets.generic";
        id?: number;
        content: string;
      }[] = [
        {
          __component: "droplets.generic" as const,
          id: 1,
          content: "test",
        },
      ];

      fetchMock.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ data: { id: 123 } }),
      } as Response);

      await updateLesson(123, { blocks: blocksWithIds });

      const callBody = JSON.parse(fetchMock.mock.calls[0][1]?.body as string);
      expect(callBody.data.blocks[0]).not.toHaveProperty("id");
    });

    it("handles update failure", async () => {
      fetchMock.mockResolvedValueOnce({
        ok: true,
        json: () =>
          Promise.resolve({
            error: {
              message: "Validation failed",
              details: { errors: [{ path: ["name"] }] },
            },
          }),
      } as Response);

      const result = await updateLesson(123, { name: "Invalid Name" });
      expect(result).toEqual({
        ok: false,
        error: "Validation failed (name)",
        data: null,
      });
      expect(revalidateTag).not.toHaveBeenCalled();
    });

    it("revalidates paths when reload option is true", async () => {
      fetchMock.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ data: { id: 1 } }),
      } as Response);

      await updateLesson(123, { name: "Test" }, { reload: true });

      expect(revalidateTag).toHaveBeenCalledWith("droplets");
      expect(revalidateTag).toHaveBeenCalledWith("lesson");
    });

    it("supports regenerateSlug option", async () => {
      fetchMock.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ data: { id: 123 } }),
      } as Response);

      await updateLesson(123, { name: "New Name" }, { regenerateSlug: true });

      const callBody = JSON.parse(fetchMock.mock.calls[0][1]?.body as string);
      expect(callBody.data.regenerateSlug).toBe(true);
    });
  });

  describe("getLessonBySlug", () => {
    it("bypasses the data cache when fresh is set (draft editor)", async () => {
      const { fetchAPI } = require("@/lib/utils");
      fetchAPI.mockResolvedValue([{ id: 1, slug: "draft-lesson" }]);

      await getLessonBySlug("draft-lesson", {}, { fresh: true });

      const config = fetchAPI.mock.calls.at(-1)[1];
      expect(config.cache).toBe("no-store");
      expect(config.next).toBeUndefined();
    });

    it("successfully fetches a lesson by slug", async () => {
      const mockLesson = {
        id: 1,
        name: "Test Lesson",
        slug: "test-lesson",
        blocks: [],
      };

      const { fetchAPI } = require("@/lib/utils");
      fetchAPI.mockResolvedValue([mockLesson]);

      const result = await getLessonBySlug("test-lesson");

      expect(fetchAPI).toHaveBeenCalledWith("/lessons", {
        urlParams: expect.objectContaining({
          filters: { slug: "test-lesson" },
          populate: LESSON_BLOCKS_POPULATE,
        }),
        // lesson only: droplet-level mutations must not flush lesson pages
        next: { tags: [CACHE_TAGS.lesson], revalidate: 900 },
      });
      expect(result).toEqual(mockLesson);
    });

    it("returns undefined when no lesson is found", async () => {
      const { fetchAPI } = require("@/lib/utils");
      fetchAPI.mockResolvedValue([]);

      const result = await getLessonBySlug("non-existent");
      expect(result).toBeUndefined();
    });
  });

  describe("markLessonAsComplete", () => {
    it("successfully marks a lesson as complete", async () => {
      const { getCurrentUser } = require("@/lib/auth/session");
      const {
        getAuthorizedUserByEmail,
      } = require("@/lib/requests/authorized-user");
      getCurrentUser.mockResolvedValue({ email: "test@test.com" });
      getAuthorizedUserByEmail.mockResolvedValue({ id: 1 });
      require("@/lib/utils").fetchAPI.mockResolvedValue([{ id: 1 }]);

      fetchMock.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ data: { id: 1 } }),
      } as Response);

      const result = await markLessonAsComplete("enrollment-1", [1, 2], 3);

      expect(result).toBe(true);
      expect(revalidateTag).toHaveBeenCalledWith("enrollments-1");
    });

    it("sends the enrollment documentId URL and lesson documentIds", async () => {
      const { getCurrentUser } = require("@/lib/auth/session");
      const {
        getAuthorizedUserByEmail,
      } = require("@/lib/requests/authorized-user");
      getCurrentUser.mockResolvedValue({ email: "test@test.com" });
      getAuthorizedUserByEmail.mockResolvedValue({ id: 1 });
      require("@/lib/utils").fetchAPI.mockResolvedValue([{ id: 9 }]);
      jest
        .mocked(strapiEntryUrl)
        .mockResolvedValueOnce("http://strapi/api/enrollments/docE9");
      jest
        .mocked(resolveDocumentIds)
        .mockImplementationOnce(async (_c, refs) =>
          refs.map((r) => "doc" + String(r)),
        );
      fetchMock.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ data: { id: 9 } }),
      } as Response);

      await markLessonAsComplete("9", [1, 2], 3);

      expect(strapiEntryUrl).toHaveBeenCalledWith("enrollments", "9");
      expect(resolveDocumentIds).toHaveBeenCalledWith("lessons", [1, 2, 3]);
      expect(fetchMock).toHaveBeenCalledWith(
        "http://strapi/api/enrollments/docE9",
        expect.objectContaining({
          body: JSON.stringify({
            data: { viewedLessons: ["doc1", "doc2", "doc3"] },
          }),
        }),
      );
    });

    it("returns false when the enrollment cannot be resolved", async () => {
      const { getCurrentUser } = require("@/lib/auth/session");
      const {
        getAuthorizedUserByEmail,
      } = require("@/lib/requests/authorized-user");
      getCurrentUser.mockResolvedValue({ email: "test@test.com" });
      getAuthorizedUserByEmail.mockResolvedValue({ id: 1 });
      require("@/lib/utils").fetchAPI.mockResolvedValue([{ id: 9 }]);
      jest
        .mocked(strapiEntryUrl)
        .mockRejectedValueOnce(new StrapiEntryNotFoundError("missing"));
      jest.spyOn(console, "error").mockImplementation(() => {});

      const result = await markLessonAsComplete("9", [1], 2);

      expect(result).toBe(false);
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it("handles errors when marking as complete", async () => {
      require("@/lib/utils").fetchAPI.mockResolvedValue([{ id: 1 }]);
      fetchMock.mockResolvedValueOnce({
        ok: false,
        json: () => Promise.resolve({ error: "Failed" }),
      } as Response);

      const result = await markLessonAsComplete("enrollment-1", [1, 2], 3);
      expect(result).toBe(false);
      expect(revalidateTag).not.toHaveBeenCalled();
    });
  });

<<<<<<< HEAD
  describe("completeLesson", () => {
    it("successfully completes a lesson", async () => {
      const { getCurrentUser } = require("@/lib/auth/session");
      const {
        getAuthorizedUserByEmail,
      } = require("@/lib/requests/authorized-user");
      getCurrentUser.mockResolvedValue({ email: "test@test.com" });
      getAuthorizedUserByEmail.mockResolvedValue({ id: 1 });
      require("@/lib/utils").fetchAPI.mockResolvedValue([{ id: 1 }]);

      fetchMock.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ data: { id: 1 } }),
      } as Response);

      const result = await completeLesson(1, [1, 2, 3]);
      expect(result).toEqual({ success: true });
      expect(revalidateTag).toHaveBeenCalledWith("enrollments-1");
    });

    it("handles errors", async () => {
      require("@/lib/utils").fetchAPI.mockResolvedValue([{ id: 1 }]);
      fetchMock.mockRejectedValueOnce(new Error("Network error"));

      const result = await completeLesson(1, [1, 2, 3]);
      expect(result).toEqual({
        success: false,
        error: expect.any(Error),
      });
      expect(revalidateTag).not.toHaveBeenCalled();
    });
  });

=======
>>>>>>> origin/develop
  describe("deleteLesson", () => {
    it("successfully deletes a lesson", async () => {
      fetchMock.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ data: { id: 1 } }),
      } as Response);

      const result = await deleteLesson(123);
      expect(result).toEqual({ ok: true, error: null, data: { id: 1 } });
      expect(revalidateTag).toHaveBeenCalledWith("droplets");
    });

    it("treats an empty 204 as success (Strapi v5)", async () => {
      fetchMock.mockResolvedValueOnce(makeEmptyResponse(204));

      const result = await deleteLesson(123);

      expect(result).toEqual({ ok: true, error: null, data: null });
      expect(revalidateTag).toHaveBeenCalledWith(CACHE_TAGS.droplets);
      expect(revalidateTag).toHaveBeenCalledWith(CACHE_TAGS.allEnrollments);
      expect(revalidateTag).toHaveBeenCalledWith(CACHE_TAGS.lesson);
    });

    it("deletes via the lesson documentId", async () => {
      jest
        .mocked(strapiEntryUrl)
        .mockResolvedValueOnce("http://strapi/api/lessons/docL123");
      fetchMock.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ data: { id: 123 } }),
      } as Response);

      await deleteLesson(123);

      expect(strapiEntryUrl).toHaveBeenCalledWith("lessons", 123);
      expect(fetchMock).toHaveBeenCalledWith(
        "http://strapi/api/lessons/docL123",
        expect.objectContaining({ method: "DELETE" }),
      );
    });

    it("returns the not-found result when the lesson cannot be resolved", async () => {
      jest
        .mocked(strapiEntryUrl)
        .mockRejectedValueOnce(new StrapiEntryNotFoundError("missing"));

      const result = await deleteLesson(123);

      expect(result).toEqual({ ok: false, error: "Not Found", data: null });
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it("skips revalidation when revalidate is false", async () => {
      fetchMock.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ data: { id: 1 } }),
      } as Response);

      await deleteLesson(123, false);
      expect(revalidateTag).not.toHaveBeenCalled();
    });
  });

  describe("revalidateLesson", () => {
    it("calls revalidation functions", async () => {
      await revalidateLesson();

      expect(revalidateTag).toHaveBeenCalledWith("lesson");
    });
  });

  describe("updateLesson - documentId URL", () => {
    it("updates via the lesson documentId and handles a missing lesson", async () => {
      jest
        .mocked(strapiEntryUrl)
        .mockResolvedValueOnce("http://strapi/api/lessons/docL5");
      fetchMock.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ data: { id: 5 } }),
      } as Response);

      await updateLesson(5, { name: "x" });

      expect(strapiEntryUrl).toHaveBeenCalledWith("lessons", 5);
      expect(fetchMock).toHaveBeenCalledWith(
        "http://strapi/api/lessons/docL5",
        expect.objectContaining({ method: "PUT" }),
      );

      fetchMock.mockClear();
      jest
        .mocked(strapiEntryUrl)
        .mockRejectedValueOnce(new StrapiEntryNotFoundError("missing"));

      const result = await updateLesson(6, { name: "x" });

      expect(result).toEqual({ ok: false, error: "Not Found", data: null });
      expect(fetchMock).not.toHaveBeenCalled();
    });
  });

  describe("duplicateLessonToDroplet", () => {
    it("reads the source via its documentId and connects the target documentId", async () => {
      jest
        .mocked(strapiEntryUrl)
        .mockResolvedValueOnce("http://strapi/api/lessons/docSrc?q=1");
      jest.mocked(resolveDocumentId).mockResolvedValueOnce("docTarget");
      fetchMock
        .mockResolvedValueOnce({
          ok: true,
          json: () =>
            Promise.resolve({
              data: {
                id: 1,
                attributes: { name: "O", slug: "o", blocks: [] },
              },
            }),
        } as Response)
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ data: { id: 2 } }),
        } as Response);

      await duplicateLessonToDroplet(1, 2, 0);

      expect(strapiEntryUrl).toHaveBeenCalledWith(
        "lessons",
        1,
        expect.stringContaining("populate[blocks]"),
      );
      expect(resolveDocumentId).toHaveBeenCalledWith("droplets", 2);
      expect(fetchMock.mock.calls[0][0]).toBe(
        "http://strapi/api/lessons/docSrc?q=1",
      );
      const body = JSON.parse(fetchMock.mock.calls[1][1]?.body as string);
      expect(body.data.droplets).toEqual({ connect: ["docTarget"] });
    });

    it("reports a failed source fetch when the source lesson is missing", async () => {
      jest
        .mocked(strapiEntryUrl)
        .mockRejectedValueOnce(new StrapiEntryNotFoundError("missing"));
      jest.spyOn(console, "error").mockImplementation(() => {});

      const result = await duplicateLessonToDroplet(1, 2, 0);

      expect(result).toEqual({
        ok: false,
        error: "Failed to fetch source lesson",
        data: null,
      });
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it("duplicates v2 lesson correctly and revalidates enrollments", async () => {
      const mockV2Lesson = {
        data: {
          id: 1,
          attributes: {
            name: "Original",
            slug: "original",
            blocksVersion: "v2",
            blocksV2: [{ id: "1", type: "paragraph", props: {}, children: [] }],
            type: "general",
          },
        },
      };

      fetchMock
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve(mockV2Lesson),
        } as Response)
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ data: { id: 2 } }),
        } as Response);

      const result = await duplicateLessonToDroplet(1, 2, 0);

      expect(result.ok).toBe(true);
      expect(revalidateTag).toHaveBeenCalledWith("droplets");
      expect(revalidateTag).toHaveBeenCalledWith("enrollments");
      // Source GET scopes the quiz populate per component with `on`
      expect(fetchMock.mock.calls[0][0]).toContain(
        "populate[blocks][on][droplets.quiz][populate][questions][populate][0]=answerOptions",
      );
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringMatching("/api/lessons"),
        expect.objectContaining({
          method: "POST",
          body: expect.stringContaining('"blocksVersion":"v2"'),
        }),
      );
    });
  });
});
