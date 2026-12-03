// Auth for the uploads, deletes, request actions and notebook saves in
// lib/actions.ts (ODY-510). Pattern: testing/requests/droplet-auth.test.ts.
import {
  uploadImage,
  deleteImage,
  uploadDataset,
  deleteDataset,
  saveNotebookContent,
  deleteAccessRequest,
  deleteCreationRequest,
  createCreationRequest,
  createAccessRequest,
  createBugReport,
  createAuthorizedUserWithState,
  fetchCreationRequests,
  fetchCreationRequestByUser,
} from "@/lib/actions";
import { requireRole } from "@/lib/auth/require-role";
import { checkDropletContentWrite } from "@/lib/auth/review-freeze";
import { storeImage, removeImage, s3 } from "@/lib/storage/image-store";
import { createAuthorizedUser } from "@/lib/requests/authorized-user";
import { fetchAPI } from "@/lib/utils";
import { revalidateTag } from "next/cache";
import { headers } from "next/headers";
import { checkRateLimit } from "@/lib/import/rate-limiter";
import { AuthorizedUserRoleTitle as Role } from "@/lib/globals";
import {
  authFixtures,
  describeServerActionAuth,
} from "@/testing/helpers/server-action-auth";
import {
  makeEmptyResponse,
  makeFetchResponse,
  mockGlobalFetch,
} from "@/lib/testing/mock-helpers";

jest.mock("@/lib/auth/require-role", () => ({ requireRole: jest.fn() }));
jest.mock("@/lib/auth/review-freeze", () => ({
  checkDropletContentWrite: jest.fn(),
}));
jest.mock("@/lib/storage/image-store", () => ({
  isLocal: false,
  LOCAL_UPLOADS_DIR: "/tmp/none",
  s3: { send: jest.fn() },
  storeImage: jest.fn(),
  removeImage: jest.fn(),
}));
jest.mock("@/lib/requests/authorized-user", () => ({
  createAuthorizedUser: jest.fn(),
}));
jest.mock("@/lib/utils", () => ({
  ...jest.requireActual("@/lib/utils"),
  fetchAPI: jest.fn(),
}));
jest.mock("next/cache", () => ({
  revalidateTag: jest.fn(),
  revalidatePath: jest.fn(),
}));
jest.mock("@/lib/import/rate-limiter", () => {
  const actual = jest.requireActual("@/lib/import/rate-limiter");
  return { ...actual, checkRateLimit: jest.fn(actual.checkRateLimit) };
});
jest.mock("next/navigation", () => ({ redirect: jest.fn() }));
jest.mock("next/headers", () => ({ headers: jest.fn() }));
jest.mock("@anthropic-ai/sdk", () =>
  jest.fn().mockImplementation(() => ({
    messages: { create: jest.fn().mockRejectedValue(new Error("no ai")) },
  })),
);

const mockedRequireRole = jest.mocked(requireRole);
const mockedCheck = jest.mocked(checkDropletContentWrite);
const mockedStore = jest.mocked(storeImage);
const mockedRemove = jest.mocked(removeImage);
const mockedFetchAPI = jest.mocked(fetchAPI);
const mockedRevalidate = jest.mocked(revalidateTag);
const mockedSend = jest.mocked(s3.send);

const AUTHOR_ROLES = [
  Role.SysAdmin,
  Role.ContentCreator,
  Role.ContentEditor,
  Role.Faculty,
];
const ADMIN = [Role.SysAdmin];
const creator = authFixtures.as({ id: 7, roles: [Role.ContentCreator] });

let fetchMock: jest.MockedFunction<typeof fetch>;

beforeEach(() => {
  jest.clearAllMocks();
  fetchMock = mockGlobalFetch();
  process.env.AWS_S3_BUCKET_NAME = "bucket";
  process.env.AWS_S3_BUCKET_ROOT = "root";
  process.env.AWS_S3_BUCKET_URL = "https://cdn.test";
  mockedCheck.mockResolvedValue({ ok: true });
  mockedStore.mockResolvedValue({ ok: true, error: null, url: "https://u" });
  mockedRemove.mockResolvedValue({ ok: true, error: null });
  mockedFetchAPI.mockResolvedValue([]);
  mockedSend.mockResolvedValue({ $metadata: { httpStatusCode: 200 } } as never);
  jest.mocked(headers).mockResolvedValue(new Headers() as never);
});

const image = (fields: Record<string, string> = {}, type = "image/png") => {
  const fd = new FormData();
  fd.set("image", new File(["x"], "a.png", { type }));
  Object.entries(fields).forEach(([k, v]) => fd.set(k, v));
  return fd;
};
const dataset = () => {
  const fd = new FormData();
  const file = new File(["a,b"], "d.csv", { type: "text/csv" });
  // jsdom's File has no arrayBuffer().
  file.arrayBuffer = async () => new ArrayBuffer(3);
  fd.set("file", file);
  fd.set("dropletId", "5");
  return fd;
};
const ownedDenial = {
  kind: "owner" as const,
  nonOwner: authFixtures.as({ id: 99, roles: [Role.ContentCreator] }),
  roles: AUTHOR_ROLES,
  arrange: () => {
    mockedCheck.mockResolvedValue({ ok: false, error: "forbidden" });
  },
};
const denied = (code: string) => (r: unknown, got: string) =>
  expect(r).toMatchObject({ ok: false, error: got || code });

describeServerActionAuth("uploadImage", {
  requireRole: mockedRequireRole,
  invoke: () => uploadImage(image()),
  mutations: () => [mockedStore],
  denial: { kind: "role", roles: AUTHOR_ROLES },
  authorized: {
    as: creator,
    expect: (r) => expect(r.ok).toBe(true),
  },
  expectDenied: denied("forbidden"),
});

describeServerActionAuth("uploadImage into a droplet", {
  requireRole: mockedRequireRole,
  invoke: () => uploadImage(image({ dropletId: "5" })),
  mutations: () => [mockedStore],
  denial: ownedDenial,
  authorized: { as: creator, expect: (r) => expect(r.ok).toBe(true) },
  expectDenied: denied("forbidden"),
});

describe("uploadImage avatars", () => {
  it("lets any signed-in user upload an avatar, but only an image", async () => {
    mockedRequireRole.mockResolvedValue(authFixtures.as({ id: 3 }));
    expect((await uploadImage(image({ purpose: "avatar" }))).ok).toBe(true);
    expect(mockedRequireRole).toHaveBeenCalledWith([]);

    const bad = await uploadImage(image({ purpose: "avatar" }, "text/html"));
    expect(bad.ok).toBe(false);
    expect(mockedStore).toHaveBeenCalledTimes(1);
  });

  it("refuses a malformed dropletId without storing", async () => {
    mockedRequireRole.mockResolvedValue(creator);
    const r = await uploadImage(image({ dropletId: "1; DROP" }));
    expect(r).toMatchObject({ ok: false, error: "forbidden" });
    expect(mockedStore).not.toHaveBeenCalled();
  });
});

describeServerActionAuth("deleteImage", {
  requireRole: mockedRequireRole,
  invoke: () => deleteImage("a.png"),
  mutations: () => [mockedRemove],
  denial: { kind: "role", roles: ADMIN },
  authorized: {
    as: authFixtures.admin(),
    expect: (r) => expect(r.ok).toBe(true),
  },
  expectDenied: denied("forbidden"),
});

describeServerActionAuth("uploadDataset", {
  requireRole: mockedRequireRole,
  invoke: () => uploadDataset(dataset()),
  mutations: () => [mockedSend],
  denial: ownedDenial,
  authorized: { as: creator, expect: (r) => expect(r.ok).toBe(true) },
  expectDenied: denied("forbidden"),
});

describeServerActionAuth("deleteDataset", {
  requireRole: mockedRequireRole,
  invoke: () => deleteDataset("https://cdn.test/root/f.csv", 5),
  mutations: () => [mockedSend, mockedRevalidate],
  denial: ownedDenial,
  authorized: { as: creator, expect: (r) => expect(r.ok).toBe(true) },
  expectDenied: denied("forbidden"),
});

describe("deleteDataset ownership of the file", () => {
  it("refuses a file that another droplet's dataset points at", async () => {
    mockedRequireRole.mockResolvedValue(creator);
    mockedFetchAPI.mockResolvedValue([{ id: 1, droplet: { id: 6 } }]);
    const r = await deleteDataset("https://cdn.test/root/f.csv", 5);
    expect(r).toEqual({ ok: false, error: "forbidden" });
    expect(mockedSend).not.toHaveBeenCalled();
  });

  it.each([
    "https://cdn.test/root/uuid-photo.png",
    "https://cdn.test/root/notebooks/11111111-1111-1111-1111-111111111111.ipynb",
    "/uploads/uuid-photo.jpg",
  ])("refuses a non-dataset file: %s", async (url) => {
    mockedRequireRole.mockResolvedValue(creator);
    const r = await deleteDataset(url, 5);
    expect(r).toEqual({ ok: false, error: "forbidden" });
    expect(mockedSend).not.toHaveBeenCalled();
  });

  it("fails closed when the lookup throws", async () => {
    jest.spyOn(console, "error").mockImplementation(() => {});
    mockedRequireRole.mockResolvedValue(creator);
    mockedFetchAPI.mockRejectedValue(new Error("down"));
    const r = await deleteDataset("https://cdn.test/root/f.csv", 5);
    expect(r.ok).toBe(false);
    expect(mockedSend).not.toHaveBeenCalled();
  });
});

const NOTEBOOK = JSON.stringify({ cells: [], metadata: {} });
describeServerActionAuth("saveNotebookContent", {
  requireRole: mockedRequireRole,
  invoke: () => saveNotebookContent(NOTEBOOK),
  mutations: () => [mockedSend],
  denial: { kind: "role", roles: AUTHOR_ROLES },
  authorized: { as: creator, expect: (r) => expect(r.ok).toBe(true) },
  expectDenied: denied("forbidden"),
});

describe("saveNotebookContent overwrite target", () => {
  it.each([
    "https://cdn.test/root/other-file.csv",
    "https://cdn.test/root/notebooks/../secret.ipynb",
    "root/notebooks/not-a-uuid.ipynb",
  ])("refuses to overwrite %s", async (url) => {
    mockedRequireRole.mockResolvedValue(creator);
    const r = await saveNotebookContent(NOTEBOOK, url);
    expect(r).toMatchObject({ ok: false, error: "Invalid notebook URL." });
    expect(mockedSend).not.toHaveBeenCalled();
  });
});

describeServerActionAuth("deleteAccessRequest", {
  requireRole: mockedRequireRole,
  invoke: () => {
    const fd = new FormData();
    fd.set("id", "3");
    return deleteAccessRequest(fd);
  },
  mutations: () => [fetchMock, mockedRevalidate],
  denial: { kind: "role", roles: ADMIN },
  authorized: {
    as: authFixtures.admin(),
    arrange: () => {
      fetchMock.mockResolvedValue(makeEmptyResponse(204));
    },
    expect: (r) => expect(r?.ok ?? true).toBe(true),
  },
  expectDenied: denied("forbidden"),
});

describeServerActionAuth("deleteCreationRequest", {
  requireRole: mockedRequireRole,
  invoke: () => deleteCreationRequest("3"),
  mutations: () => [fetchMock, mockedRevalidate],
  denial: { kind: "role", roles: ADMIN },
  authorized: {
    as: authFixtures.admin(),
    arrange: () => {
      fetchMock.mockResolvedValue(makeEmptyResponse(204));
    },
    expect: (r) => expect(r.ok).toBe(true),
  },
  expectDenied: denied("forbidden"),
});

describeServerActionAuth("createCreationRequest", {
  requireRole: mockedRequireRole,
  invoke: () => createCreationRequest({ motivation: "m", dropletIdea: "d" }),
  mutations: () => [fetchMock, mockedRevalidate],
  denial: { kind: "role", roles: [] },
  authorized: {
    as: authFixtures.as({ id: 7 }),
    arrange: () => {
      fetchMock.mockResolvedValue(makeFetchResponse({ data: { id: 1 } }));
    },
    expect: (r) => expect(r.ok).toBe(true),
  },
  expectDenied: denied("forbidden"),
});

describe("createCreationRequest requester", () => {
  it("files the request for the caller, ignoring a user id in the body", async () => {
    mockedRequireRole.mockResolvedValue(authFixtures.as({ id: 7 }));
    fetchMock.mockResolvedValue(makeFetchResponse({ data: { id: 1 } }));
    await createCreationRequest({
      motivation: "m",
      dropletIdea: "d",
      user: 99,
    } as never);
    const body = JSON.parse(String(fetchMock.mock.calls[0][1]?.body));
    expect(body.data.user).toBe("doc7");
  });
});

describe("createBugReport (public)", () => {
  const report = {
    type: "bug",
    fullName: "Ada Lovelace",
    email: "a@northeastern.edu",
    path: "/x",
    description: "Something is broken here",
  } as const;

  beforeEach(() => {
    jest.spyOn(console, "error").mockImplementation(() => {});
    fetchMock.mockResolvedValue(makeFetchResponse({ data: { id: 1 } }));
  });

  it("still works signed out and limits by address at the lowest tier", async () => {
    mockedRequireRole.mockResolvedValue(authFixtures.loggedOut());
    jest
      .mocked(headers)
      .mockResolvedValue(
        new Headers({ "x-forwarded-for": "10.0.0.9" }) as never,
      );
    expect((await createBugReport(report)).ok).toBe(true);
    expect(checkRateLimit).toHaveBeenCalledWith(
      "ip:10.0.0.9",
      [],
      "bug-report",
    );
  });

  it("takes the tier from the roles requireRole loaded, not the session", async () => {
    mockedRequireRole.mockResolvedValue(authFixtures.admin(4));
    await createBugReport(report);
    expect(checkRateLimit).toHaveBeenCalledWith(
      "user4@northeastern.edu",
      [Role.SysAdmin],
      "bug-report",
    );
  });

  it("rejects an invalid report before calling Strapi", async () => {
    mockedRequireRole.mockResolvedValue(authFixtures.loggedOut());
    const r = await createBugReport({ ...report, description: "short" });
    expect(r.ok).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describeServerActionAuth("createAuthorizedUserWithState", {
  requireRole: mockedRequireRole,
  invoke: () => createAuthorizedUserWithState(null, new FormData()),
  mutations: () => [jest.mocked(createAuthorizedUser)],
  denial: { kind: "role", roles: [] },
  authorized: {
    as: authFixtures.admin(),
    arrange: () => {
      jest
        .mocked(createAuthorizedUser)
        .mockResolvedValue({ ok: true, error: null, data: null } as never);
    },
    expect: (r) => expect(r.ok).toBe(true),
  },
  expectDenied: denied("forbidden"),
});

describe("creation request reads", () => {
  it("lists every request for a System Admin only", async () => {
    mockedRequireRole.mockResolvedValue(authFixtures.wrongRole());
    expect(await fetchCreationRequests()).toEqual([]);
    expect(mockedRequireRole).toHaveBeenCalledWith(ADMIN);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("looks up the signed-in user's own request, never one passed in", async () => {
    mockedRequireRole.mockResolvedValue(authFixtures.as({ id: 7 }));
    fetchMock.mockResolvedValue(makeFetchResponse({ data: [] }));
    await fetchCreationRequestByUser();
    expect(String(fetchMock.mock.calls[0][0])).toContain(
      encodeURIComponent("[id][$eq]") + "=7",
    );
  });

  it("returns null when signed out", async () => {
    mockedRequireRole.mockResolvedValue(authFixtures.loggedOut());
    expect(await fetchCreationRequestByUser()).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("createAccessRequest (public)", () => {
  const form = {
    givenName: "Ada",
    familyName: "Lovelace",
    email: "ada@northeastern.edu",
    affiliation: "faculty",
    college: "KCCS",
  } as const;

  it("works signed out, strips unknown fields and never calls requireRole", async () => {
    jest
      .mocked(headers)
      .mockResolvedValue(
        new Headers({ "x-forwarded-for": "10.0.0.1" }) as never,
      );
    fetchMock.mockResolvedValue(makeFetchResponse({ data: { id: 1 } }));
    await createAccessRequest({ ...form, admin: true } as never);
    const body = JSON.parse(String(fetchMock.mock.calls[0][1]?.body));
    expect(body.data).toEqual(form);
    expect(mockedRequireRole).not.toHaveBeenCalled();
  });

  it("rejects an invalid form before calling Strapi", async () => {
    const r = await createAccessRequest({ ...form, email: "nope" });
    expect(r).toMatchObject({ ok: false });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("limits one address to a few requests an hour", async () => {
    jest
      .mocked(headers)
      .mockResolvedValue(
        new Headers({ "x-forwarded-for": "10.0.0.2" }) as never,
      );
    fetchMock.mockResolvedValue(makeFetchResponse({ data: { id: 1 } }));
    for (let i = 0; i < 5; i++) await createAccessRequest(form);
    fetchMock.mockClear();
    const r = await createAccessRequest(form);
    expect(r).toMatchObject({ ok: false });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
