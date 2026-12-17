import { getHomeHero } from "@/lib/home/get-home-hero";
import { getEnrollmentsByAuthorizedUser } from "@/lib/requests/enrollment-server";
import { getCachedVoyageEnrollmentsByUser } from "@/lib/requests/cached";
import {
  getExploreVoyages,
  getUserCompletedVoyageNodeIds,
} from "@/lib/requests/voyage-explore-server";
import { getLearnerProfile } from "@/lib/learner-profile";
import { getCoCompletion } from "@/lib/recommendations/co-completion";

jest.mock("server-only", () => ({}));
jest.mock("@/lib/requests/enrollment-server");
jest.mock("@/lib/requests/cached");
jest.mock("@/lib/requests/voyage-explore-server");
jest.mock("@/lib/learner-profile");
jest.mock("@/lib/recommendations/co-completion");

const voyage = {
  id: 1,
  name: "V",
  slug: "v",
  voyage_nodes: [
    {
      id: 10,
      isMainPath: true,
      branchType: "required",
      nodeType: "droplet",
      orderIndex: 0,
      label: "I",
      droplet: {
        id: 7,
        slug: "d",
        name: "D",
        status: "published",
        focusArea: "technical",
      },
    },
  ],
};

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(console, "error").mockImplementation(() => {});
  (getEnrollmentsByAuthorizedUser as jest.Mock).mockResolvedValue([]);
  (getCachedVoyageEnrollmentsByUser as jest.Mock).mockResolvedValue([]);
  (getUserCompletedVoyageNodeIds as jest.Mock).mockResolvedValue([]);
  (getExploreVoyages as jest.Mock).mockResolvedValue([voyage]);
  (getLearnerProfile as jest.Mock).mockResolvedValue({
    focusAreas: ["technical"],
  });
  (getCoCompletion as jest.Mock).mockResolvedValue({
    pairs: new Map(),
    completions: new Map(),
  });
});

describe("getHomeHero", () => {
  it("asks for the 50 most recently touched, unarchived enrollments", async () => {
    await getHomeHero(42);
    expect(getEnrollmentsByAuthorizedUser).toHaveBeenCalledWith(
      42,
      expect.objectContaining({
        filters: {
          isArchived: { $eq: false },
          lastProgressDate: { $notNull: true },
        },
        sort: ["lastProgressDate:desc"],
        pagination: { pageSize: 50, page: 1 },
      }),
    );
  });

  it("skips the profile and popularity reads while a voyage is in progress", async () => {
    (getCachedVoyageEnrollmentsByUser as jest.Mock).mockResolvedValue([
      { enrolledAt: "2026-12-01", voyage: { id: 1 } },
    ]);
    const hero = await getHomeHero(42);
    expect(hero?.kind).toBe("voyage");
    expect(getLearnerProfile).not.toHaveBeenCalled();
    expect(getCoCompletion).not.toHaveBeenCalled();
  });

  it("suggests a voyage using the profile when nothing is in progress", async () => {
    const hero = await getHomeHero(42);
    expect(hero).toMatchObject({ kind: "suggested", matched: true });
  });

  it("skips the profile and popularity reads when no voyage could be suggested", async () => {
    (getExploreVoyages as jest.Mock).mockResolvedValue([]);
    await expect(getHomeHero(42)).resolves.toBeNull();
    expect(getLearnerProfile).not.toHaveBeenCalled();
    expect(getCoCompletion).not.toHaveBeenCalled();
  });

  it("resolves null when a read fails", async () => {
    (getExploreVoyages as jest.Mock).mockRejectedValue(new Error("boom"));
    await expect(getHomeHero(42)).resolves.toBeNull();
  });
});
