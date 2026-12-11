import { HeaderWrapper } from "@/components/header/header-wrapper";
import { getCurrentUser } from "@/lib/auth/session";
import { AuthorizedUserRoleTitle as Role } from "@/lib/globals";
import { getCachedUser } from "@/lib/requests/cached";
import { getReviewQueueCount } from "@/lib/requests/review-queue";
import { getStreakFor } from "@/lib/streak-days";
import { makeStreak } from "@/testing/mocks/streakMock";

jest.mock("@/lib/auth/session", () => ({ getCurrentUser: jest.fn() }));
jest.mock("@/lib/requests/cached", () => ({ getCachedUser: jest.fn() }));
jest.mock("@/lib/requests/review-queue", () => ({
  getReviewQueueCount: jest.fn(),
}));
jest.mock("@/lib/streak-days", () => ({ getStreakFor: jest.fn() }));
jest.mock("@/components/header/index", () => ({ Header: () => null }));

const mockedGetStreakFor = jest.mocked(getStreakFor);
const mockedCount = jest.mocked(getReviewQueueCount);
const propsOf = async () => (await HeaderWrapper()).props;
const signInAs = (...roles: Role[]) =>
  jest
    .mocked(getCurrentUser)
    .mockResolvedValue({ email: "g@example.edu", roles } as never);

beforeEach(() => {
  jest.clearAllMocks();
  signInAs(Role.User);
  jest
    .mocked(getCachedUser)
    .mockResolvedValue({ id: 7, timeZone: "America/Chicago" } as never);
});

describe("HeaderWrapper", () => {
  it("passes the learner's streak, read in their time zone", async () => {
    const streak = makeStreak();
    mockedGetStreakFor.mockResolvedValue(streak);

    expect((await propsOf()).streak).toBe(streak);
    expect(mockedGetStreakFor).toHaveBeenCalledWith({
      id: 7,
      timeZone: "America/Chicago",
    });
  });

  it("hides the pill, not the header, when the streak can't be read", async () => {
    mockedGetStreakFor.mockRejectedValue(new Error("Strapi is down"));

    expect((await propsOf()).streak).toBeNull();
  });

  it("reads no streak when signed out", async () => {
    jest.mocked(getCurrentUser).mockResolvedValue(undefined as never);

    expect((await propsOf()).streak).toBeNull();
    expect(mockedGetStreakFor).not.toHaveBeenCalled();
  });

  describe("Review count (ODY-1001)", () => {
    it.each([Role.ContentEditor, Role.SysAdmin])(
      "passes the queue count to a %s",
      async (role) => {
        signInAs(role);
        mockedCount.mockResolvedValue(3);

        expect((await propsOf()).reviewCount).toBe(3);
      },
    );

    it("doesn't read the queue for someone who can't review", async () => {
      expect((await propsOf()).reviewCount).toBeNull();
      expect(mockedCount).not.toHaveBeenCalled();
    });

    it("hides the count, not the header, when the queue can't be read", async () => {
      signInAs(Role.ContentEditor);
      mockedCount.mockRejectedValue(new Error("Strapi is down"));

      expect((await propsOf()).reviewCount).toBeNull();
    });
  });
});
