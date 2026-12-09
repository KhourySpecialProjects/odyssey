jest.mock("server-only", () => ({}));
import { authOptions } from "@/lib/auth/options";
import { fetchIsAuthorizedUser } from "@/lib/requests/authorized-user-server";
import { fetchAPI } from "@/lib/utils";
import { getUserPhoto, getUserProfile } from "@/lib/auth/azure";
import { storeImage, removeImage } from "@/lib/storage/image-store";
import {
  strapiEntryUrl,
  StrapiEntryNotFoundError,
} from "@/lib/strapi-document-id";
import { CACHE_TAGS } from "@/lib/cache-tags";

jest.mock("@/lib/utils", () => ({
  fetchAPI: jest
    .fn()
    .mockResolvedValue([
      { id: 7, documentId: "abc123", roles: [{ title: "User" }] },
    ]),
}));

jest.mock("@/lib/auth/azure", () => ({
  getUserProfile: jest.fn().mockResolvedValue({
    nuid: "12345",
    isActive: true,
  }),
  getUserPhoto: jest.fn().mockResolvedValue(null),
}));

jest.mock("@/lib/storage/image-store", () => ({
  storeImage: jest.fn(),
  removeImage: jest.fn().mockResolvedValue({ ok: true }),
}));

jest.mock("@/lib/requests/authorized-user-server", () => ({
  fetchIsAuthorizedUser: jest.fn(),
  getAuthorizedUserByEmail: jest.fn().mockResolvedValue({
    roles: [{ title: "User" }],
  }),
}));

describe("options", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("callbacks", () => {
    it("should handle JWT callback", async () => {
      const mockToken = {
        user: { email: "test@test.com", roles: [], isActive: true },
      };
      const result = await authOptions.callbacks?.jwt?.({
        token: mockToken,
        user: { email: "test@test.com", id: "1", emailVerified: new Date() },
        account: null,
        profile: undefined,
      });
      expect(result).toEqual(mockToken);
    });
  });

  describe("auth options", () => {
    describe("signIn callback", () => {
      it("allows authorized users to sign in", async () => {
        (fetchIsAuthorizedUser as jest.Mock).mockResolvedValue(true);

        const result = await authOptions.callbacks!.signIn!({
          user: { email: "test@test.com", id: "1", emailVerified: new Date() },
          account: null,
          profile: undefined,
          credentials: undefined,
        });

        expect(result).toBe(true);
      });

      it("redirects unauthorized users", async () => {
        (fetchIsAuthorizedUser as jest.Mock).mockResolvedValue(false);

        const result = await authOptions.callbacks!.signIn!({
          user: { email: "test@test.com", id: "1", emailVerified: new Date() },
          account: null,
          profile: undefined,
          credentials: undefined,
        });

        expect(result).toBe(`/unauthorized`);
      });

      it("rejects users without email", async () => {
        const result = await authOptions.callbacks!.signIn!({
          user: { email: null, id: "1", emailVerified: new Date() },
          account: null,
          profile: undefined,
          credentials: undefined,
        });

        expect(result).toBe(false);
      });
    });

    describe("jwt callback", () => {
      it("enriches token with user details", async () => {
        const token = {};
        const user = {
          name: "Test User",
          email: "test@test.com",
          image: "test.jpg",
          id: "1",
          emailVerified: new Date(),
        };
        const account = {
          access_token: "test-token",
          providerAccountId: "1",
          provider: "azure-ad" as const,
          type: "oauth" as const,
        };

        const result = await authOptions.callbacks!.jwt!({
          token,
          user,
          account,
          profile: undefined,
          trigger: "signIn",
        });

        expect(result).toEqual({
          user: {
            id: 7,
            documentId: "abc123",
            name: "Test User",
            email: "test@test.com",
            image: "test.jpg",
            nuid: "12345",
            isActive: true,
            roles: ["User"],
          },
          userIdCheckedAt: expect.any(Number),
        });
      });

      describe("GH-1046 session cookie size", () => {
        const DATA_URI = "data:image/jpeg;base64, /9j/4AAQ";
        const GITHUB_URL = "https://avatars.githubusercontent.com/u/1";
        const azureAccount = {
          access_token: "test-token",
          providerAccountId: "1",
          provider: "azure-ad" as const,
          type: "oauth" as const,
        };
        const githubAccount = {
          access_token: "gh-token",
          providerAccountId: "2",
          provider: "github" as const,
          type: "oauth" as const,
        };
        const baseUser = {
          name: "Test User",
          email: "test@test.com",
          id: "1",
          emailVerified: new Date(),
        };

        it("(a) strips picture and uses the Strapi photo on Azure sign-in", async () => {
          (fetchAPI as jest.Mock).mockResolvedValueOnce([
            {
              id: 1,
              profilePhoto: "https://cdn/x.jpg",
              roles: [{ title: "User" }],
            },
          ]);

          const result: any = await authOptions.callbacks!.jwt!({
            token: { name: "Test User", picture: DATA_URI, sub: "1" },
            user: { ...baseUser, image: DATA_URI },
            account: azureAccount,
            profile: undefined,
            trigger: "signIn",
          });

          expect("picture" in result).toBe(false);
          expect(result.user.image).toBe("https://cdn/x.jpg");
          expect(getUserPhoto).not.toHaveBeenCalled();
        });

        it("(b) drops the data URI when the photo sync fails", async () => {
          (fetchAPI as jest.Mock).mockResolvedValueOnce([
            { id: 1, profilePhoto: null, roles: [{ title: "User" }] },
          ]);
          (getUserPhoto as jest.Mock).mockResolvedValueOnce(null);

          const result: any = await authOptions.callbacks!.jwt!({
            token: { name: "Test User", picture: DATA_URI, sub: "1" },
            user: { ...baseUser, image: DATA_URI },
            account: azureAccount,
            profile: undefined,
            trigger: "signIn",
          });

          expect(getUserPhoto).toHaveBeenCalled();
          expect(result.user.image).toBeNull();
          expect("picture" in result).toBe(false);
        });

        it("(c) shrinks an existing token without a user arg", async () => {
          const result: any = await authOptions.callbacks!.jwt!({
            token: {
              picture: DATA_URI,
              user: { email: "test@test.com", image: DATA_URI, roles: [] },
              userIdCheckedAt: Date.now(),
            },
          } as any);

          expect("picture" in result).toBe(false);
          expect(result.user.image).toBeNull();
          expect(fetchAPI).not.toHaveBeenCalled();
        });

        it("(d) keeps the GitHub avatar on GitHub sign-in", async () => {
          (fetchAPI as jest.Mock).mockResolvedValueOnce([
            { id: 1, profilePhoto: null, roles: [{ title: "User" }] },
          ]);

          const result: any = await authOptions.callbacks!.jwt!({
            token: { picture: GITHUB_URL },
            user: { ...baseUser, image: GITHUB_URL },
            account: githubAccount,
            profile: undefined,
            trigger: "signIn",
          });

          expect(result.user.image).toBe(GITHUB_URL);
          expect("picture" in result).toBe(false);
          expect(getUserProfile).not.toHaveBeenCalled();
          expect(getUserPhoto).not.toHaveBeenCalled();
        });

        it("(d) keeps a GitHub URL on an existing token", async () => {
          const result: any = await authOptions.callbacks!.jwt!({
            token: {
              picture: GITHUB_URL,
              user: { email: "test@test.com", image: GITHUB_URL, roles: [] },
              userIdCheckedAt: Date.now(),
            },
          } as any);

          expect("picture" in result).toBe(false);
          expect(result.user.image).toBe(GITHUB_URL);
          expect(fetchAPI).not.toHaveBeenCalled();
        });
      });
    });

    describe("jwt callback account id re-check", () => {
      const NOW = new Date("2026-01-01T00:00:00Z").getTime();
      const INTERVAL = 5 * 60 * 1000;
      const mockFetchAPI = fetchAPI as jest.Mock;
      const baseUser = {
        id: 7,
        documentId: "abc123",
        email: "test@test.com",
        roles: ["User"],
        isActive: true,
      };
      const callJwt = (token: Record<string, unknown>) =>
        authOptions.callbacks!.jwt!({
          token,
          trigger: "update",
        } as Parameters<
          NonNullable<NonNullable<typeof authOptions.callbacks>["jwt"]>
        >[0]);

      beforeEach(() => {
        jest.useFakeTimers().setSystemTime(NOW);
      });

      afterEach(() => {
        jest.useRealTimers();
      });

      it("records the check time on the top-level token at sign-in", async () => {
        const result = await authOptions.callbacks!.jwt!({
          token: {},
          user: {
            name: "T",
            email: "test@test.com",
            id: "1",
            emailVerified: new Date(),
          },
          account: null,
          profile: undefined,
          trigger: "signIn",
        });

        expect(result.user).toEqual(expect.objectContaining({ id: 7 }));
        expect(result.user).not.toHaveProperty("userIdCheckedAt");
        expect(result.userIdCheckedAt).toBe(NOW);
      });

      it("makes no lookup within the interval", async () => {
        const token = { user: baseUser, userIdCheckedAt: NOW - INTERVAL + 1 };

        const result = await callJwt({ ...token });

        expect(mockFetchAPI).not.toHaveBeenCalled();
        expect(result).toEqual(token);
      });

      it("keeps the id and updates the check time when unchanged", async () => {
        mockFetchAPI.mockResolvedValueOnce([{ id: 7, documentId: "abc123" }]);

        const result = await callJwt({
          user: baseUser,
          userIdCheckedAt: NOW - INTERVAL - 1,
        });

        expect(mockFetchAPI).toHaveBeenCalledTimes(1);
        expect(result.user).toEqual(baseUser);
        expect(result.userIdCheckedAt).toBe(NOW);
      });

      it("updates the id and documentId when the account was re-created", async () => {
        mockFetchAPI.mockResolvedValueOnce([{ id: 99, documentId: "new99" }]);

        const result = await callJwt({
          user: baseUser,
          userIdCheckedAt: NOW - INTERVAL - 1,
        });

        expect(result.user).toEqual({
          ...baseUser,
          id: 99,
          documentId: "new99",
        });
        expect(result.userIdCheckedAt).toBe(NOW);
      });

      it("removes the id when the account no longer exists", async () => {
        mockFetchAPI.mockResolvedValueOnce([]);

        const result = await callJwt({
          user: baseUser,
          userIdCheckedAt: NOW - INTERVAL - 1,
        });

        expect((result.user as { id?: number }).id).toBeUndefined();
        expect(
          (result.user as { documentId?: string }).documentId,
        ).toBeUndefined();
        expect((result.user as { email?: string }).email).toBe("test@test.com");
        expect(result.userIdCheckedAt).toBe(NOW);
      });

      it("adds an id to pre-ODY-555 tokens", async () => {
        mockFetchAPI.mockResolvedValueOnce([{ id: 12, documentId: "doc12" }]);
        const { id: _omit, documentId: _omitDoc, ...noId } = baseUser;

        const result = await callJwt({ user: noId });

        expect(result.user).toEqual({ ...noId, id: 12, documentId: "doc12" });
        expect(result.userIdCheckedAt).toBe(NOW);
      });

      it("leaves the token unchanged when the lookup throws", async () => {
        const errorSpy = jest
          .spyOn(console, "error")
          .mockImplementation(() => {});
        mockFetchAPI.mockRejectedValueOnce(new Error("Strapi down"));
        const checkedAt = NOW - INTERVAL - 1;

        const result = await callJwt({
          user: baseUser,
          userIdCheckedAt: checkedAt,
        });

        expect(result.user).toEqual(baseUser);
        expect(result.userIdCheckedAt).toBe(checkedAt);
        expect(errorSpy).toHaveBeenCalled();
        errorSpy.mockRestore();
      });

      it("looks up by email with data-cache tags and no cache option", async () => {
        mockFetchAPI.mockResolvedValueOnce([{ id: 7 }]);

        await callJwt({ user: baseUser, userIdCheckedAt: NOW - INTERVAL - 1 });

        expect(mockFetchAPI).toHaveBeenCalledWith("/authorized-users", {
          urlParams: {
            filters: { email: { $eq: "test@test.com" } },
            fields: ["id"],
            pagination: { pageSize: 1, page: 1 },
          },
          next: { revalidate: 900, tags: [CACHE_TAGS.users] },
        });
        expect(mockFetchAPI.mock.calls[0][1]).not.toHaveProperty("cache");
      });
    });

    describe("old (pre-documentId) tokens", () => {
      const oldToken = {
        user: {
          id: 7,
          email: "test@test.com",
          roles: ["User"],
          isActive: true,
        },
      };

      it("returns an old token unchanged within the re-check interval", async () => {
        const token = { ...oldToken, userIdCheckedAt: Date.now() };
        const before = JSON.parse(JSON.stringify(token));

        const result = await authOptions.callbacks!.jwt!({ token } as any);

        // Only the cookie-size image normalisation runs on every call.
        expect(result).toEqual({
          ...before,
          user: { ...before.user, image: null },
        });
        expect(result).toBe(token);
        expect(fetchAPI).not.toHaveBeenCalled();
      });

      it("adds the documentId to an old token at its next re-check", async () => {
        (fetchAPI as jest.Mock).mockResolvedValueOnce([
          { id: 7, documentId: "abc123" },
        ]);

        const result = await authOptions.callbacks!.jwt!({
          token: { ...oldToken },
        } as any);

        expect(fetchAPI).toHaveBeenCalledTimes(1);
        expect(result.user).toEqual({ ...oldToken.user, documentId: "abc123" });
      });

      it("session callback passes documentId through to session.user", async () => {
        const token = { user: { ...oldToken.user, documentId: "abc123" } };

        const result = await authOptions.callbacks!.session!({
          session: { expires: "" },
          token,
        } as any);

        expect(result.user).toEqual(token.user);
      });

      it("session callback accepts an old token without documentId", async () => {
        const result = await authOptions.callbacks!.session!({
          session: { expires: "" },
          token: oldToken,
        } as any);

        expect(result.user).toEqual(oldToken.user);
      });
    });

    describe("Azure profile photo sync (Strapi v5 documentIds)", () => {
      const azureAccount = {
        access_token: "test-token",
        providerAccountId: "1",
        provider: "azure-ad" as const,
        type: "oauth" as const,
      };
      const signedInUser = {
        name: "Test User",
        email: "test@test.com",
        image: "test.jpg",
        id: "1",
        emailVerified: new Date(),
      };

      beforeEach(() => {
        (fetchAPI as jest.Mock).mockResolvedValueOnce([
          {
            id: 7,
            documentId: "abc123",
            profilePhoto: null,
            roles: [{ title: "User" }],
          },
        ]);
        (getUserPhoto as jest.Mock).mockResolvedValueOnce(Buffer.from("img"));
        (storeImage as jest.Mock).mockResolvedValueOnce({
          ok: true,
          url: "/uploads/uuid-photo.jpg",
        });
      });

      it("saves the photo with a PUT to the user's documentId, using the fetched entity (no lookup)", async () => {
        (strapiEntryUrl as jest.Mock).mockImplementationOnce(
          async (collection: string, ref: { documentId: string }) =>
            `http://strapi/api/${collection}/${ref.documentId}`,
        );
        (global.fetch as jest.Mock).mockResolvedValueOnce({ ok: true });

        const result = await authOptions.callbacks!.jwt!({
          token: {},
          user: signedInUser,
          account: azureAccount,
          profile: undefined,
          trigger: "signIn",
        });

        expect(strapiEntryUrl).toHaveBeenCalledWith(
          "authorized-users",
          expect.objectContaining({ id: 7, documentId: "abc123" }),
        );
        expect(global.fetch).toHaveBeenCalledWith(
          "http://strapi/api/authorized-users/abc123",
          expect.objectContaining({ method: "PUT" }),
        );
        expect((result as any).user.image).toBe("/uploads/uuid-photo.jpg");
      });

      it("treats a missing user like the old 404: cleans up the upload and keeps the provider image", async () => {
        const consoleError = jest
          .spyOn(console, "error")
          .mockImplementation(() => {});
        (strapiEntryUrl as jest.Mock).mockRejectedValueOnce(
          new StrapiEntryNotFoundError("gone"),
        );

        const result = await authOptions.callbacks!.jwt!({
          token: {},
          user: signedInUser,
          account: azureAccount,
          profile: undefined,
          trigger: "signIn",
        });

        expect(global.fetch).not.toHaveBeenCalled();
        expect(removeImage).toHaveBeenCalledWith("uuid-photo.jpg");
        expect(consoleError).toHaveBeenCalledWith(
          "Strapi profile photo save failed:",
          404,
        );
        expect((result as any).user.image).toBe("test.jpg");
        consoleError.mockRestore();
      });
    });

    it("throws error when token has no user data", async () => {
      const token = {};
      const session = {
        user: { roles: [], isActive: true },
        expires: new Date().toISOString(),
      };

      await expect(
        authOptions.callbacks!.session!({
          session,
          token,
          user: { id: "1", email: "test@test.com", emailVerified: new Date() },
          trigger: "update",
          newSession: undefined,
        }),
      ).rejects.toThrow("No user data");
    });
  });
});
