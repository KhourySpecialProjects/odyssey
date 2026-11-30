import { learnerFor } from "@/lib/mentor/learner-for";
import {
  getLearnerContext,
  studentAllowsPersonalization,
} from "@/lib/mentor/learner-source";
import { getMentorSetting } from "@/lib/requests/mentor-setting";
import { learnerContextData } from "@/testing/mocks/mentorLearnerMock";

jest.mock("@/lib/mentor/learner-source", () => ({
  studentAllowsPersonalization: jest.fn(),
  getLearnerContext: jest.fn(),
}));
jest.mock("@/lib/requests/mentor-setting", () => ({
  getMentorSetting: jest.fn(),
}));

const setting = jest.mocked(getMentorSetting);
const allows = jest.mocked(studentAllowsPersonalization);
const learnerOf = jest.mocked(getLearnerContext);
const never = () => new Promise<never>(() => {});
const droplet = { id: 1, name: "Databases 101" } as Parameters<
  typeof learnerFor
>[1];

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(console, "warn").mockImplementation(() => {});
  setting.mockResolvedValue({
    enabled: true,
    personalize: true,
    pilotGroupIds: [],
  });
  allows.mockResolvedValue(true);
  learnerOf.mockResolvedValue(learnerContextData());
});

describe("learnerFor", () => {
  it("returns the block when both switches are on", async () => {
    expect(await learnerFor(7, droplet, 50)).toContain("SQL Basics");
  });

  it.each([
    ["the consent lookup", () => allows.mockReturnValue(never())],
    ["the learner context", () => learnerOf.mockReturnValue(never())],
  ])("goes without the block when %s stalls", async (_, stall) => {
    stall();
    expect(await learnerFor(7, droplet, 20)).toBeUndefined();
    expect(console.warn).toHaveBeenCalledWith(
      "[mentor] learner block timed out",
    );
  });
});
