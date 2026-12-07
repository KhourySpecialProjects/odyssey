import { LESSON_PANEL } from "@/lib/lesson-panel";

const px = (cls: string) => Number(/\[(\d+)px\]/.exec(cls)![1]);

describe("LESSON_PANEL", () => {
  it("keeps the toggle column clear of the panel and the text clear of the column", () => {
    const width = px(LESSON_PANEL.width.split(" ")[0]);
    const right = px(LESSON_PANEL.toggleRight);

    expect(right).toBeGreaterThan(width + 8);
    // The column is 40px wide
    expect(px(LESSON_PANEL.contentPad)).toBeGreaterThan(right + 40);
  });

  it("pads and moves the column from sm up only", () => {
    expect(LESSON_PANEL.contentPad.startsWith("sm:")).toBe(true);
    expect(LESSON_PANEL.toggleRight.startsWith("sm:")).toBe(true);
  });
});
