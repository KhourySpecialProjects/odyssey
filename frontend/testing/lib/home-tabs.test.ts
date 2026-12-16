import { parseHomeTab } from "@/lib/home/tabs";

describe("parseHomeTab", () => {
  it.each([
    ["for-you", "for-you"],
    ["activity", "activity"],
    ["mentor-chats", "mentor-chats"],
    [null, "for-you"],
    [undefined, "for-you"],
    ["", "for-you"],
    ["bogus", "for-you"],
    ["droplets", "for-you"],
    ["archived", "for-you"],
  ])("%s -> %s", (raw, expected) => {
    expect(parseHomeTab(raw)).toBe(expected);
  });
});
