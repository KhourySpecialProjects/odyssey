import { checkDropletRead, checkLessonRead } from "@/lib/auth/droplet-read";
import {
  loadDropletForWrite,
  loadLessonDroplets,
  type DropletForWrite,
} from "@/lib/auth/review-freeze";
import type { AuthUser } from "@/lib/auth/guards";
import { AuthorizedUserRoleTitle as Role } from "@/lib/globals";

jest.mock("@/lib/auth/review-freeze", () => ({
  loadDropletForWrite: jest.fn(),
  loadLessonDroplets: jest.fn(),
}));

const mockedLoadDroplet = jest.mocked(loadDropletForWrite);
const mockedLoadLesson = jest.mocked(loadLessonDroplets);

const user = (id: number, ...roles: Role[]): AuthUser => ({
  id,
  email: `u${id}@x.edu`,
  roles,
});
const droplet = (over: Partial<DropletForWrite> = {}): DropletForWrite => ({
  id: 1,
  documentId: "doc1",
  name: "D",
  inReview: false,
  status: "published",
  originalDropletId: null,
  ownerIds: [7],
  ...over,
});

const DRAFT = droplet({ status: "draft" });
const IN_REVIEW = droplet({ status: "published", inReview: true });
const OK = { ok: true };
const DENIED = { ok: false, error: "forbidden" };

beforeEach(() => jest.resetAllMocks());

describe("checkDropletRead", () => {
  it.each([
    ["anyone reads a published droplet", droplet(), user(99), OK],
    ["an author reads a draft", DRAFT, user(7), OK],
    ["an author reads an in-review droplet", IN_REVIEW, user(7), OK],
    ["a System Admin reads a draft", DRAFT, user(99, Role.SysAdmin), OK],
    ["a Content Editor reads a draft", DRAFT, user(99, Role.ContentEditor), OK],
    ["a non-author reads no draft", DRAFT, user(99), DENIED],
    ["Faculty read no one else's draft", DRAFT, user(99, Role.Faculty), DENIED],
    [
      "a Content Creator reads no one else's draft",
      DRAFT,
      user(99, Role.ContentCreator),
      DENIED,
    ],
    ["a non-author reads no in-review droplet", IN_REVIEW, user(99), DENIED],
  ])("%s", async (_, found, caller, expected) => {
    mockedLoadDroplet.mockResolvedValue(found);
    expect(await checkDropletRead(caller, 1)).toEqual(expected);
  });

  it("fails closed on a bad id, a missing droplet and a failed lookup", async () => {
    expect(await checkDropletRead(user(7), -1)).toEqual(DENIED);
    expect(mockedLoadDroplet).not.toHaveBeenCalled();

    mockedLoadDroplet.mockResolvedValueOnce(null);
    expect(await checkDropletRead(user(7), 1)).toEqual(DENIED);

    mockedLoadDroplet.mockRejectedValueOnce(new Error("down"));
    expect(await checkDropletRead(user(7), 1)).toEqual(DENIED);
  });
});

describe("checkLessonRead", () => {
  it.each([
    ["every droplet readable", [droplet(), DRAFT], user(7), OK],
    ["one droplet unreadable", [droplet(), DRAFT], user(99), DENIED],
    ["only published droplets", [droplet()], user(99), OK],
    ["no droplet, System Admin", [], user(1, Role.SysAdmin), OK],
    ["no droplet, Content Editor", [], user(1, Role.ContentEditor), DENIED],
  ])("%s", async (_, droplets, caller, expected) => {
    mockedLoadLesson.mockResolvedValue(droplets);
    expect(await checkLessonRead(caller, 3)).toEqual(expected);
  });

  it("fails closed on a bad id, a missing lesson and a failed lookup", async () => {
    expect(await checkLessonRead(user(7), 0)).toEqual(DENIED);
    expect(mockedLoadLesson).not.toHaveBeenCalled();

    mockedLoadLesson.mockResolvedValueOnce(null);
    expect(await checkLessonRead(user(7), 3)).toEqual(DENIED);

    mockedLoadLesson.mockRejectedValueOnce(new Error("down"));
    expect(await checkLessonRead(user(7), 3)).toEqual(DENIED);
  });
});
