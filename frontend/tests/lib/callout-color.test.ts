import { calloutColor, INFO_CALLOUT } from "@/lib/callout-color";

describe("calloutColor", () => {
  it.each([
    ["bg-purple-300", INFO_CALLOUT],
    ["bg-sky-50", INFO_CALLOUT],
    ["bg-sky-50 dark:bg-sky-200", INFO_CALLOUT],
    ["bg-red-300", "bg-red-300"],
    [undefined, undefined],
    [null, null],
  ])("maps %s", (input, expected) => {
    expect(calloutColor(input)).toBe(expected);
  });
});
